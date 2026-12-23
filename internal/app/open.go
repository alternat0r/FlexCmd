package app

import (
	"bytes"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"

	"golang.org/x/sys/windows"

	"flexcmd/internal/links"
)

// FindPaths says which of these pieces of a line begin with a file or folder
// that is there, from the folder the shell is in. For each it gives that
// beginning, or "".
func (a *App) FindPaths(folder string, pieces []string) []string {
	if len(pieces) > 20 {
		pieces = pieces[:20]
	}
	found := make([]string, len(pieces))
	for i, piece := range pieces {
		found[i], _, _ = links.Find(piece, folder)
	}
	return found
}

// PathSize gives the size in bytes of what FindPaths found, or -1 for a folder
// or something no longer there.
func (a *App) PathSize(folder, written string) int64 {
	_, target, ok := links.Find(written, folder)
	if !ok || target.Folder {
		return -1
	}
	info, err := os.Stat(target.Path)
	if err != nil {
		return -1
	}
	return info.Size()
}

// MostToCompare is the largest file that is read to be shown beside another.
const MostToCompare = 2 << 20

// ReadText gives what FindPaths found, as text, to be compared with another. A
// folder, a file that is too large and one that is not text are refused.
func (a *App) ReadText(folder, written string) (string, error) {
	_, target, ok := links.Find(written, folder)
	if !ok {
		return "", errors.New("it is not there any more")
	}
	if target.Folder {
		return "", errors.New("it is a folder")
	}
	file, err := os.Open(target.Path)
	if err != nil {
		return "", err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return "", err
	}
	if info.Size() > MostToCompare {
		return "", errors.New("it is too large to compare here; open it in an editor")
	}
	data, err := io.ReadAll(io.LimitReader(file, MostToCompare+1))
	if err != nil {
		return "", err
	}
	if bytes.IndexByte(data[:min(len(data), 8000)], 0) >= 0 {
		return "", errors.New("it is not a text file")
	}
	return strings.ToValidUTF8(string(data), "\uFFFD"), nil
}

// OpenPath shows what FindPaths found: a folder in Explorer, a text file in an
// editor, and anything else selected where it is. Nothing is run.
func (a *App) OpenPath(folder, written string) error {
	_, target, ok := links.Find(written, folder)
	if !ok {
		return errors.New("it is not there any more")
	}
	root, err := windows.GetSystemWindowsDirectory()
	if err != nil {
		return err
	}
	system, err := windows.GetSystemDirectory()
	if err != nil {
		return err
	}
	program, line := links.Command(target, editor(isAdmin()), root, system)
	command := exec.Command(program)
	command.SysProcAttr = &syscall.SysProcAttr{CmdLine: syscall.EscapeArg(program) + " " + line}
	command.Dir = system
	if err := command.Start(); err != nil {
		return err
	}
	go command.Wait()
	return nil
}

// editor finds Visual Studio Code. An administrator window does without: where
// it is installed for one user, any program could have replaced it.
func editor(admin bool) string {
	if admin {
		return ""
	}
	var folders []string
	if local, err := os.UserCacheDir(); err == nil {
		folders = append(folders, filepath.Join(local, "Programs"))
	}
	if programs, err := windows.KnownFolderPath(windows.FOLDERID_ProgramFiles, 0); err == nil {
		folders = append(folders, programs)
	}
	for _, folder := range folders {
		path := filepath.Join(folder, "Microsoft VS Code", "Code.exe")
		if _, err := os.Stat(path); err == nil {
			return path
		}
	}
	return ""
}
