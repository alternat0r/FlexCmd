package app

import "testing"

func TestWhatTheCommandLineAsksFor(t *testing.T) {
	for _, c := range []struct {
		exe  string
		args []string
		want commandLine
	}{
		{`C:\x\flexcmd.exe`, nil, commandLine{}},
		{`C:\x\flexcmd.exe`, []string{`C:\work`}, commandLine{}},
		{`C:\x\flexcmd.exe`, []string{"--shell=cmd"}, commandLine{}},
		{`C:\x\flexcmd.exe`, []string{"--install", "--quiet"}, commandLine{action: "install", quiet: true}},
		{`C:\x\flexcmd.exe`, []string{"--uninstall"}, commandLine{action: "uninstall"}},
		{`C:\x\flexcmd.exe`, []string{"--install", "--update", "--waiting=42"}, commandLine{action: "install", update: true, waiting: 42}},
		// What 0.34.0 and earlier do with what they download.
		{`C:\Temp\flexcmd-update-1\flexcmd-installer.exe`, nil, commandLine{action: "install"}},
		{`C:\Downloads\flexcmd-amd64-installer (1).exe`, nil, commandLine{action: "install"}},
		{`C:\Downloads\flexcmd-amd64-installer.exe`, []string{"--version"}, commandLine{action: "version"}},
	} {
		if got := parseCommand(c.exe, c.args); got != c.want {
			t.Errorf("%s %q: got %+v", c.exe, c.args, got)
		}
	}
}
