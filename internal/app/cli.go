package app

import (
	_ "embed"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"golang.org/x/sys/windows"

	"flexcmd/internal/conpty"
	"flexcmd/internal/datadir"
	"flexcmd/internal/desktop"
	"flexcmd/internal/legacy"
	"flexcmd/internal/setup"
)

const usage = `FlexCmd %s

  flexcmd                  open FlexCmd
  flexcmd <folder>         open a terminal there
  flexcmd --install        install for everyone on this computer
  flexcmd --uninstall      remove it; settings and history are kept
  flexcmd --portable       keep settings beside the program, from now on
  flexcmd --version        say which version this is
  flexcmd --licences       print the licences of what is built in

Add --quiet to --install or --uninstall to be asked nothing.`

// What a command line asks for, apart from opening the window.
type commandLine struct {
	action  string // "install", "uninstall", "version", "help", "licences" or ""
	update  bool   // install over the copy that asked for it, then start that
	quiet   bool
	waiting uint32 // the FlexCmd that started this one
}

// parseCommand reads the arguments. A copy named like an installer, started with
// none, installs: that is how earlier versions update, and run what they fetch.
func parseCommand(exe string, args []string) commandLine {
	var c commandLine
	for _, arg := range args {
		switch name, value, _ := strings.Cut(arg, "="); name {
		case "--install", "--uninstall", "--version", "--help", "--licences":
			c.action = strings.TrimPrefix(name, "--")
		case "-h", "/?":
			c.action = "help"
		case "--update":
			c.update = true
		case "--quiet":
			c.quiet = true
		case "--waiting":
			id, _ := strconv.ParseUint(value, 10, 32)
			c.waiting = uint32(id)
		}
	}
	if len(args) == 0 && strings.Contains(strings.ToLower(filepath.Base(exe)), "installer") {
		c.action = "install"
	}
	return c
}

// HandleArguments does what the command line asks for in place of opening the window.
// handled is false when the window is to be opened.
func HandleArguments(files Files, args []string) (handled bool, code int) {
	projectFile = files.Project
	// Run by Command Prompt to show an AI's answer: nothing else is wanted of it.
	if len(args) == 3 && args[0] == printAnswer {
		if !printToParent(args[1], args[2]) {
			return true, 1
		}
		return true, 0
	}
	exe, err := os.Executable()
	if err != nil {
		return false, 0
	}
	c := parseCommand(exe, args)
	for _, arg := range args {
		if _, already := datadir.Portable(); arg == "--portable" && !already {
			dir := filepath.Join(filepath.Dir(exe), datadir.PortableName)
			if err := os.MkdirAll(dir, 0o755); err != nil {
				show("A portable folder could not be made here:\n"+err.Error(), iconError)
				return true, 1
			}
		}
	}
	switch c.action {
	case "":
		return false, 0
	case "version":
		print(version())
	case "help":
		print(fmt.Sprintf(usage, version()))
	case "licences":
		print(string(files.Licence) + "\n\nMicrosoft's console component (ConPTY):\n\n" + string(conpty.Licence))
	default:
		return true, c.change(exe, files)
	}
	return true, 0
}

// change installs or uninstalls, first getting leave to do so.
func (c commandLine) change(exe string, files Files) int {
	if !isAdmin() {
		args := append(os.Args[1:], "--waiting="+strconv.Itoa(os.Getpid()))
		if c.action == "install" && len(os.Args) == 1 {
			args = []string{"--install", "--waiting=" + strconv.Itoa(os.Getpid())}
		}
		code, err := setup.Elevate(exe, args...)
		if errors.Is(err, windows.ERROR_CANCELLED) {
			return int(windows.ERROR_CANCELLED) // the user said no; they know
		}
		if err != nil {
			c.tell("Windows would not run it as administrator:\n"+err.Error(), iconError)
		}
		return code
	}
	if c.action == "uninstall" {
		return c.uninstall(exe)
	}
	if c.update {
		setup.Wait(c.waiting, 30_000) // so that it is not running when started again
	}
	if err := setup.Install(exe, version(), files.Licence); err != nil {
		c.tell("FlexCmd was not installed:\n"+err.Error(), iconError)
		return 1
	}
	// What administrator windows saved under the old name, while there is the
	// leave to move it.
	if !legacy.Installed() {
		desktop.MigrateAdmin()
	}
	dir, err := setup.Folder()
	if err != nil {
		return 1
	}
	if c.update || (!c.quiet && ask("FlexCmd "+version()+" is installed, in the Start menu and on the desktop.\n\nOpen it now?")) {
		if err := setup.StartAsUser(filepath.Join(dir, "flexcmd.exe")); err != nil {
			c.tell("It could not be started: "+err.Error(), iconError)
		}
	}
	return 0
}

func (c commandLine) uninstall(exe string) int {
	if !c.quiet && !ask("Remove FlexCmd from this computer?\n\nSettings and history are kept.") {
		return int(windows.ERROR_CANCELLED)
	}
	dir, err := setup.Folder()
	if err != nil {
		return 1
	}
	if setup.Running(filepath.Join(dir, "flexcmd.exe"), c.waiting) {
		c.tell("Close FlexCmd, then remove it again.", iconError)
		return 1
	}
	finish, err := setup.Uninstall(exe)
	if err != nil {
		c.tell("FlexCmd was not removed:\n"+err.Error(), iconError)
		return 1
	}
	// Told before the program is deleted, which cannot be while this waits.
	c.tell("FlexCmd was removed.", iconInformation)
	if err := finish(); err != nil {
		return 1
	}
	return 0
}

const (
	iconError       = 0x10
	iconQuestion    = 0x20
	iconInformation = 0x40
)

// tell says something in a box, or to the console when asked to be quiet.
func (c commandLine) tell(text string, icon uint32) {
	if c.quiet {
		print(text)
		return
	}
	show(text, icon)
}

func show(text string, icon uint32) int32 {
	const foreground = 0x10000
	body, _ := windows.UTF16PtrFromString(text)
	title, _ := windows.UTF16PtrFromString("FlexCmd")
	answer, _ := windows.MessageBox(0, body, title, icon|foreground)
	return answer
}

func ask(question string) bool {
	const yesNo, yes = 0x4, 6
	return show(question, iconQuestion|yesNo) == yes
}

var attachConsole = windows.NewLazySystemDLL("kernel32.dll").NewProc("AttachConsole")

// print writes to whatever the program was started from. A program with a window
// of its own has no console until it joins its parent's.
func print(text string) {
	if handle, err := windows.GetStdHandle(windows.STD_OUTPUT_HANDLE); err == nil && handle != 0 {
		fmt.Fprintln(os.Stdout, text)
		return
	}
	const parent = ^uintptr(0)
	attachConsole.Call(parent)
	if console, err := os.OpenFile("CONOUT$", os.O_WRONLY, 0); err == nil {
		defer console.Close()
		fmt.Fprintln(console, "\n"+text)
	}
}
