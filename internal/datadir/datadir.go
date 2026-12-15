// Package datadir says where FlexCmd keeps its files: in the user's own settings
// folder, or, for a portable copy, beside the program.
package datadir

import (
	"os"
	"path/filepath"

	"flexcmd/internal/legacy"
)

// PortableName is the folder that, found beside the program, makes it portable.
const PortableName = "flexcmd-data"

// executable is a variable so that tests can put the program elsewhere.
var executable = os.Executable

// Portable gives the folder beside the program, if there is one. One made
// under the old name still counts.
func Portable() (string, bool) {
	exe, err := executable()
	if err != nil {
		return "", false
	}
	for _, name := range []string{PortableName, legacy.Portable} {
		if dir := filepath.Join(filepath.Dir(exe), name); isFolder(dir) {
			return dir, true
		}
	}
	return "", false
}

func isFolder(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.IsDir()
}

// Dir is where settings, history and the rest are kept.
func Dir() (string, error) {
	if dir, ok := Portable(); ok {
		return dir, nil
	}
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return carriedOver(filepath.Join(dir, "FlexCmd"), filepath.Join(dir, legacy.Name)), nil
}

// carriedOver gives the folder to use: the one now named, after moving what was
// kept under the old name into it. The old one is used as it is while Recli is
// still installed, or if it cannot be moved just now.
func carriedOver(now, before string) string {
	if isFolder(now) || !isFolder(before) {
		return now
	}
	if legacy.Installed() || os.Rename(before, now) != nil && !isFolder(now) {
		return before
	}
	return now
}
