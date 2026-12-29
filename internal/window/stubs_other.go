//go:build !amd64

package window

import "context"

// FlexCmd's own pane windows are written for x64 only. Elsewhere panes move to the
// web view's ordinary windows.

func EnablePopouts(context.Context) bool { return false }
func PopoutControl(int, string)          {}
func PopoutMaximised(int) bool           { return false }
func PopoutTitle(int, string)            {}

// Nor is there minimising to the system tray.
func StartTray(string, []byte, func() bool) {}
func StopTray()                             {}

// Nor is there one copy at a time: any may start.
func ClaimInstance(string, bool) bool { return true }
func RestoreOther(string) bool        { return false }

// Nor does it hold off Windows restarting.
func GuardSession(func() bool, func(), func()) {}

// Nor a loading window of Windows' own, before the web view is up.
func StartSplash([]byte) {}
func StopSplash()        {}

// And the window is left at the size chosen.
func ScreenRoom() (int, int)        { return 0, 0 }
func Fit(w, h, _, _ int) (int, int) { return w, h }
