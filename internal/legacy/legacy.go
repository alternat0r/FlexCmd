// Package legacy names what FlexCmd was called before, Recli, so that what an
// earlier copy left behind is carried over rather than lost.
package legacy

import (
	"os"
	"path/filepath"

	"golang.org/x/sys/windows"
)

const (
	Name     = "Recli"      // the folders and the entries in Windows
	Exe      = "recli.exe"  // the program
	Portable = "recli-data" // the folder that made a copy portable
)

// Folder is where Recli was installed.
func Folder() (string, error) {
	programs, err := windows.KnownFolderPath(windows.FOLDERID_ProgramFilesX64, 0)
	if err != nil {
		return "", err
	}
	return filepath.Join(programs, Name), nil
}

// Installed says whether Recli is still installed. While it is, what it keeps is
// left where it is, for it to find. It is a variable so that tests can say.
var Installed = func() bool {
	dir, err := Folder()
	if err != nil {
		return false
	}
	_, err = os.Stat(filepath.Join(dir, Exe))
	return err == nil
}
