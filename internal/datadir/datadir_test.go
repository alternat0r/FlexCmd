package datadir

import (
	"os"
	"path/filepath"
	"testing"

	"flexcmd/internal/legacy"
)

func TestWhatWasKeptUnderTheOldNameIsCarriedOver(t *testing.T) {
	home, program := t.TempDir(), t.TempDir()
	t.Setenv("AppData", home)
	was, installed := executable, legacy.Installed
	executable = func() (string, error) { return filepath.Join(program, "flexcmd.exe"), nil }
	t.Cleanup(func() { executable, legacy.Installed = was, installed })

	before, now := filepath.Join(home, "Recli"), filepath.Join(home, "FlexCmd")
	if err := os.Mkdir(before, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(before, "settings.json"), []byte("mine"), 0o644); err != nil {
		t.Fatal(err)
	}
	legacy.Installed = func() bool { return true }
	if dir, err := Dir(); err != nil || dir != before {
		t.Errorf("while Recli is installed: %q, %v", dir, err)
	}
	legacy.Installed = func() bool { return false }
	if dir, err := Dir(); err != nil || dir != now {
		t.Errorf("got %q, %v", dir, err)
	}
	if data, err := os.ReadFile(filepath.Join(now, "settings.json")); err != nil || string(data) != "mine" {
		t.Errorf("the settings did not come along: %q, %v", data, err)
	}

	old := filepath.Join(program, "recli-data")
	if err := os.Mkdir(old, 0o755); err != nil {
		t.Fatal(err)
	}
	if dir, err := Dir(); err != nil || dir != old {
		t.Errorf("a copy made portable before: %q, %v", dir, err)
	}
}

func TestAFolderBesideTheProgramMakesItPortable(t *testing.T) {
	home, program := t.TempDir(), t.TempDir()
	t.Setenv("AppData", home)
	was := executable
	executable = func() (string, error) { return filepath.Join(program, "flexcmd.exe"), nil }
	t.Cleanup(func() { executable = was })

	if dir, err := Dir(); err != nil || dir != filepath.Join(home, "FlexCmd") {
		t.Errorf("got %q, %v", dir, err)
	}
	portable := filepath.Join(program, PortableName)
	if err := os.Mkdir(portable, 0o755); err != nil {
		t.Fatal(err)
	}
	if dir, err := Dir(); err != nil || dir != portable {
		t.Errorf("got %q, %v", dir, err)
	}
}
