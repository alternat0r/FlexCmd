package desktop

// Carries what Windows holds under the old name, Recli, over to the new one.

import (
	"errors"
	"os"
	"strings"

	"golang.org/x/sys/windows/registry"

	"flexcmd/internal/legacy"
)

var (
	oldStartName   = legacy.Name // the tests use others
	oldVerbName    = legacy.Name
	oldAppPathName = legacy.Exe
)

// stale says whether an entry's command is one to take over: it starts this
// program, or one that is no longer there. Another copy's entry is left alone.
func stale(command string) bool {
	path := strings.TrimPrefix(command, `"`)
	path, _, _ = strings.Cut(path, `"`)
	exe, err := os.Executable()
	if err != nil || path == "" {
		return false
	}
	if strings.EqualFold(path, exe) {
		return true
	}
	_, err = os.Stat(path)
	return errors.Is(err, os.ErrNotExist)
}

func value(path, name string) (string, bool) {
	key, err := registry.OpenKey(registry.CURRENT_USER, path, registry.QUERY_VALUE)
	if err != nil {
		return "", false
	}
	defer key.Close()
	text, _, err := key.GetStringValue(name)
	return text, err == nil
}

// MigrateEntries moves starting with Windows and "Open in ..." to the new name.
// What cannot be moved is left for the next start.
func MigrateEntries() {
	migrateAutoStart()
	migrateExplorer()
}

func migrateAutoStart() {
	command, found := value(runKey, oldStartName)
	if !found || !stale(command) {
		return
	}
	run, err := registry.OpenKey(registry.CURRENT_USER, runKey, registry.SET_VALUE)
	if err != nil {
		return
	}
	defer run.Close()
	now, err := startCommand()
	if err != nil || run.SetStringValue(startName, now) != nil {
		return
	}
	// Whether Task Manager had it switched off.
	if approved, err := registry.OpenKey(registry.CURRENT_USER, approvedKey, registry.QUERY_VALUE|registry.SET_VALUE); err == nil {
		defer approved.Close()
		if mark, _, err := approved.GetBinaryValue(oldStartName); err == nil {
			approved.SetBinaryValue(startName, mark)
			approved.DeleteValue(oldStartName)
		}
	}
	run.DeleteValue(oldStartName)
}

func migrateExplorer() {
	oldKey := func(place string) string { return classesKey + place + `\shell\` + oldVerbName }
	command, found := value(oldKey(menuPlaces[0])+`\command`, "")
	if !found || !stale(command) || SetInExplorer(true) != nil {
		return
	}
	for _, place := range menuPlaces {
		remove(oldKey(place) + `\command`)
		remove(oldKey(place))
	}
	remove(appPathKey + oldAppPathName)
}

// MigrateAdmin moves what administrator windows saved. It needs to be run as
// administrator.
func MigrateAdmin() {
	for _, store := range []SessionStore{AdminSessions, AdminLayouts, AdminAI} {
		before := store
		before.Path = `SOFTWARE\` + legacy.Name + store.Path[strings.LastIndex(store.Path, `\`):]
		move(before, store)
	}
	registry.DeleteKey(registry.LOCAL_MACHINE, `SOFTWARE\`+legacy.Name) // if empty
}

// move puts each user's value of before into after, and removes before once all
// of them are there. A value already in after is newer, and stays.
func move(before, after SessionStore) error {
	from, err := registry.OpenKey(before.Root, before.Path, registry.QUERY_VALUE)
	if err != nil {
		return err
	}
	defer from.Close()
	names, err := from.ReadValueNames(-1)
	if err != nil {
		return err
	}
	to, _, err := registry.CreateKey(after.Root, after.Path, registry.QUERY_VALUE|registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer to.Close()
	// Before anything is written into it.
	if after.AdminsOnly {
		if err := after.restrict(); err != nil {
			return err
		}
	}
	for _, name := range names {
		if _, _, err := to.GetStringValue(name); err == nil {
			continue
		}
		text, _, err := from.GetStringValue(name)
		if err != nil {
			return err
		}
		if err := to.SetStringValue(name, text); err != nil {
			return err
		}
	}
	return registry.DeleteKey(before.Root, before.Path)
}
