package setup

import (
	"os"
	"path/filepath"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"

	"flexcmd/internal/conpty"
	"flexcmd/internal/legacy"
)

// What Recli's installation was listed under.
const oldUninstallKey = `SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\RecliRecli`

// removeOldInstall takes off the installed copy of Recli, which this replaces.
// Its settings and history are left, to be carried over. Nothing here is worth
// stopping an installation for.
func removeOldInstall() {
	for _, folder := range []*windows.KNOWNFOLDERID{windows.FOLDERID_CommonPrograms, windows.FOLDERID_PublicDesktop} {
		if dir, err := windows.KnownFolderPath(folder, 0); err == nil {
			os.Remove(filepath.Join(dir, legacy.Name+".lnk"))
		}
	}
	registry.DeleteKey(registry.LOCAL_MACHINE, oldUninstallKey)
	if dir, err := legacy.Folder(); err == nil {
		removeOldFiles(dir)
	}
	// Caches only, of the web view and the console component.
	if data, err := os.UserConfigDir(); err == nil {
		os.RemoveAll(filepath.Join(data, legacy.Exe))
	}
	if local, err := os.UserCacheDir(); err == nil {
		os.RemoveAll(filepath.Join(local, legacy.Name))
	}
}

// removeOldFiles takes Recli's own files out of dir. What is still in use goes
// when the computer next starts.
func removeOldFiles(dir string) {
	if _, err := os.Stat(dir); err != nil {
		return
	}
	removeProgram(dir, legacy.Exe, "")
	later := func(path string) {
		if name, err := windows.UTF16PtrFromString(path); err == nil {
			windows.MoveFileEx(name, nil, windows.MOVEFILE_DELAY_UNTIL_REBOOT)
		}
	}
	left, _ := filepath.Glob(filepath.Join(dir, "*.old"))
	for _, name := range append(conpty.Names(), legacy.Exe) {
		left = append(left, filepath.Join(dir, name))
	}
	waiting := false
	for _, path := range left {
		if _, err := os.Stat(path); err == nil {
			later(path)
			waiting = true
		}
	}
	if waiting {
		later(dir) // after its files, and only if it is then empty
	}
}
