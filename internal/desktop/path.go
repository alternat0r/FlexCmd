package desktop

// "flexcmd" typed in cmd.exe or PowerShell: the folder holding this FlexCmd is
// put on the user's own PATH, in the registry, which needs no administrator
// rights. Only shells started afterwards see it.

import (
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows/registry"
)

const environmentKey = `Environment`

// hasDir reports whether a PATH lists the folder; case and a closing backslash
// make no difference to Windows.
func hasDir(path, dir string) bool {
	for _, entry := range strings.Split(path, ";") {
		if sameDir(entry, dir) {
			return true
		}
	}
	return false
}

func sameDir(a, b string) bool {
	clean := func(s string) string { return strings.ToLower(strings.TrimRight(strings.Trim(s, `" `), `\/`)) }
	return clean(a) != "" && clean(a) == clean(b)
}

// withDir gives the PATH with the folder at its end, if it is not there.
func withDir(path, dir string) string {
	if hasDir(path, dir) {
		return path
	}
	if strings.TrimSpace(path) == "" {
		return dir
	}
	return strings.TrimRight(path, ";") + ";" + dir
}

// withoutDir gives the PATH without the folder, the rest as it was.
func withoutDir(path, dir string) string {
	var kept []string
	for _, entry := range strings.Split(path, ";") {
		if !sameDir(entry, dir) {
			kept = append(kept, entry)
		}
	}
	return strings.Join(kept, ";")
}

func exeDir() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	return filepath.Dir(exe), nil
}

// OnPath reports whether this FlexCmd's folder is on the user's PATH.
func OnPath() bool {
	dir, err := exeDir()
	if err != nil {
		return false
	}
	key, err := registry.OpenKey(registry.CURRENT_USER, environmentKey, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer key.Close()
	value, _, err := key.GetStringValue("Path")
	return err == nil && hasDir(value, dir)
}

// SetOnPath adds this FlexCmd's folder to the user's PATH, or takes it out.
func SetOnPath(on bool) error {
	dir, err := exeDir()
	if err != nil {
		return err
	}
	key, err := registry.OpenKey(registry.CURRENT_USER, environmentKey, registry.QUERY_VALUE|registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer key.Close()
	value, kind, err := key.GetStringValue("Path")
	if err != nil && err != registry.ErrNotExist {
		return err
	}
	changed := withoutDir(value, dir)
	if on {
		changed = withDir(value, dir)
	}
	if changed != value {
		// Other programs' %VARIABLES% must stay unexpanded.
		if kind == registry.SZ {
			err = key.SetStringValue("Path", changed)
		} else {
			err = key.SetExpandStringValue("Path", changed)
		}
		if err != nil {
			return err
		}
	}
	announceEnvironment()
	return nil
}

// announceEnvironment tells Explorer, and so the programs it starts, that the
// environment changed.
func announceEnvironment() {
	const broadcast, settingChange, abortIfHung = 0xffff, 0x1a, 0x2
	text, _ := syscall.UTF16PtrFromString("Environment")
	send := syscall.NewLazyDLL("user32.dll").NewProc("SendMessageTimeoutW")
	var result uintptr
	send.Call(broadcast, settingChange, 0, uintptr(unsafe.Pointer(text)), abortIfHung, 2000, uintptr(unsafe.Pointer(&result)))
}
