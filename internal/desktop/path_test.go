package desktop

import "testing"

func TestPathEdits(t *testing.T) {
	dir := `C:\Tools\FlexCmd`
	if got := withDir(`C:\Windows;C:\Bin`, dir); got != `C:\Windows;C:\Bin;`+dir {
		t.Errorf("add: %q", got)
	}
	if got := withDir(``, dir); got != dir {
		t.Errorf("add to empty: %q", got)
	}
	if got := withDir(`C:\Windows;c:\tools\flexcmd\`, dir); got != `C:\Windows;c:\tools\flexcmd\` {
		t.Errorf("already there, differently written: %q", got)
	}
	if got := withoutDir(`C:\Windows;"c:\tools\flexcmd\";%USERPROFILE%\bin`, dir); got != `C:\Windows;%USERPROFILE%\bin` {
		t.Errorf("remove: %q", got)
	}
	if got := withoutDir(`C:\Windows`, dir); got != `C:\Windows` {
		t.Errorf("remove absent: %q", got)
	}
	if hasDir(`;;`, ``) {
		t.Error("an empty folder is never on the path")
	}
}
