package window

// One FlexCmd at a time, if the user wants it. Every copy takes a name, held for
// as long as it runs. A copy started while another has it, and with the setting
// on, asks the other to show its window and ends. The ask is a message to the
// other's hidden tray window, which knows whether the main one is minimised, in
// the tray, or only behind others.

import (
	"hash/fnv"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	findWindowEx    = user32.NewProc("FindWindowExW")
	isIconic        = user32.NewProc("IsIconic")
	isVisible       = user32.NewProc("IsWindowVisible")
	allowForeground = user32.NewProc("AllowSetForegroundWindow")
	threadProcess   = user32.NewProc("GetWindowThreadProcessId")
)

var held windows.Handle // the name, kept until the process ends

// instanceName is the name for a copy at this path. Copies elsewhere, such as a
// portable one beside its own settings, are other programs, and so are
// administrator windows, which a normal one could not command.
func instanceName(exe string, admin bool) string {
	hash := fnv.New64a()
	hash.Write([]byte(strings.ToLower(exe)))
	name := `Local\FlexCmd-` + hexOf(hash.Sum64())
	if admin {
		name += "-admin"
	}
	return name
}

func hexOf(n uint64) string {
	const digits = "0123456789abcdef"
	out := make([]byte, 16)
	for i := 15; i >= 0; i-- {
		out[i] = digits[n&15]
		n >>= 4
	}
	return string(out)
}

// ClaimInstance takes this copy's name. It says whether it was free: false means
// another copy of the same program is running.
func ClaimInstance(exe string, admin bool) bool {
	name, err := windows.UTF16PtrFromString(instanceName(exe, admin))
	if err != nil {
		return true
	}
	handle, err := windows.CreateMutex(nil, false, name)
	if handle == 0 {
		return true // cannot tell, so nothing is held back
	}
	if err == windows.ERROR_ALREADY_EXISTS {
		windows.CloseHandle(handle)
		return false
	}
	held = handle
	return true
}

// restoreMessage is what one copy sends another.
func restoreMessage() uintptr {
	id, _, _ := registerMessage.Call(uintptr(unsafe.Pointer(windows.StringToUTF16Ptr("FlexCmdRestore"))))
	return id
}

// imageOf gives the program a process is running.
func imageOf(process uint32) string {
	handle, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, process)
	if err != nil {
		return ""
	}
	defer windows.CloseHandle(handle)
	buffer := make([]uint16, windows.MAX_PATH*2)
	size := uint32(len(buffer))
	if windows.QueryFullProcessImageName(handle, 0, &buffer[0], &size) != nil {
		return ""
	}
	return windows.UTF16ToString(buffer[:size])
}

// windowsOf lists the top-level windows of a class or title that belong to a
// program, with the process each is in. It looks at hidden ones too.
func windowsOf(class, title *uint16, exe string) (found []uintptr, process []uint32) {
	var previous uintptr
	for {
		next, _, _ := findWindowEx.Call(0, previous, uintptr(unsafe.Pointer(class)), uintptr(unsafe.Pointer(title)))
		if next == 0 {
			return
		}
		previous = next
		var id uint32
		threadProcess.Call(next, uintptr(unsafe.Pointer(&id)))
		if id != windows.GetCurrentProcessId() && strings.EqualFold(imageOf(id), exe) {
			found = append(found, next)
			process = append(process, id)
		}
	}
}

// RestoreOther asks the other copy of this program to bring its window forward.
// It waits a little for one that is only starting. False if it could not be
// found, in which case this copy should carry on.
func RestoreOther(exe string) bool {
	class := windows.StringToUTF16Ptr(trayClass)
	message := restoreMessage()
	for try := 0; try < 20; try++ {
		if found, process := windowsOf(class, nil, exe); len(found) > 0 {
			allowForeground.Call(uintptr(process[0])) // so that it may come to the front
			posted, _, _ := postMessage.Call(found[0], message, 0, 0)
			return posted != 0
		}
		time.Sleep(150 * time.Millisecond)
	}
	return false
}

// bringForward shows the main window, from the tray, minimised or behind others.
func bringForward() {
	if tray.main != 0 {
		showFromTray()
		return
	}
	title := windows.StringToUTF16Ptr(tray.title)
	var previous uintptr
	for {
		next, _, _ := findWindowEx.Call(0, previous, 0, uintptr(unsafe.Pointer(title)))
		if next == 0 {
			return
		}
		previous = next
		var id uint32
		threadProcess.Call(next, uintptr(unsafe.Pointer(&id)))
		if id != windows.GetCurrentProcessId() {
			continue
		}
		if visible, _, _ := isVisible.Call(next); visible == 0 {
			showWindow.Call(next, 5) // SW_SHOW
		}
		if iconic, _, _ := isIconic.Call(next); iconic != 0 {
			showWindow.Call(next, 9) // SW_RESTORE
		}
		setForeground.Call(next)
		return
	}
}
