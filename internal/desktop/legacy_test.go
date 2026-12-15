package desktop

import (
	"testing"

	"golang.org/x/sys/windows/registry"
)

func TestSavedValuesMoveToTheNewName(t *testing.T) {
	const root = `Software\FlexCmdTest-legacy`
	before := SessionStore{Root: registry.CURRENT_USER, Path: root + `\before`}
	after := SessionStore{Root: registry.CURRENT_USER, Path: root + `\after`}
	t.Cleanup(func() {
		for _, path := range []string{before.Path, after.Path, root} {
			registry.DeleteKey(registry.CURRENT_USER, path)
		}
	})
	if err := before.Save("kept"); err != nil {
		t.Fatal(err)
	}
	if err := move(before, after); err != nil {
		t.Fatal(err)
	}
	if after.Load() != "kept" || before.Load() != "" {
		t.Errorf("after %q, before %q", after.Load(), before.Load())
	}
	// A newer value is not written over.
	if err := before.Save("older"); err != nil {
		t.Fatal(err)
	}
	if err := move(before, after); err != nil || after.Load() != "kept" {
		t.Errorf("got %q, %v", after.Load(), err)
	}
}

func TestOnlyThisProgramsOrLostEntriesAreTakenOver(t *testing.T) {
	if !stale(`"C:\no such folder\recli.exe"`) {
		t.Error("an entry for a program that has gone")
	}
	if stale(`"C:\Windows\notepad.exe" -d "%V\."`) || stale("") {
		t.Error("another program's entry is not ours")
	}
}
