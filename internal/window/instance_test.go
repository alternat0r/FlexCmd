//go:build windows && amd64

package window

import "testing"

func TestInstanceNames(t *testing.T) {
	a := instanceName(`C:\Tools\FlexCmd\flexcmd.exe`, false)
	if a != instanceName(`c:\tools\flexcmd\FLEXCMD.EXE`, false) {
		t.Error("the case of a path makes no difference")
	}
	if a == instanceName(`D:\Portable\flexcmd.exe`, false) {
		t.Error("another copy has another name")
	}
	if a == instanceName(`C:\Tools\FlexCmd\flexcmd.exe`, true) {
		t.Error("an administrator window has a name of its own")
	}
}

func TestClaimInstanceOnce(t *testing.T) {
	path := `C:\Test\claim-once.exe`
	if !ClaimInstance(path, false) {
		t.Fatal("the first should have it")
	}
	if ClaimInstance(path, false) {
		t.Error("the second should find it taken")
	}
}
