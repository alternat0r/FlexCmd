# FlexCmd user guide

FlexCmd (Flexible Cmd) is a retro-looking terminal for Windows. It puts PowerShell, Command Prompt, Git Bash and WSL in one window, split into panes and tabs, with labels, colours, a CRT screen effect and a set of conveniences around them.

![FlexCmd with three labelled panes over a night-lake wallpaper](screenshots/main.png)

This guide covers everything FlexCmd does. For a quick tour, see the [README](../README.md); for how it was designed, see the [original design](design.md); for what it keeps and sends, see the [Privacy Policy](../PRIVACY.md).

## Contents

1. [Getting started](#1-getting-started)
2. [The window](#2-the-window)
3. [Panes](#3-panes)
4. [Labels](#4-labels)
5. [Tabs](#5-tabs)
6. [Shells](#6-shells)
7. [Typing, suggestions and output](#7-typing-suggestions-and-output)
8. [Look and feel](#8-look-and-feel)
9. [The status bar](#9-the-status-bar)
10. [AI](#10-ai)
11. [Layouts, sessions and history](#11-layouts-sessions-and-history)
12. [Windows integration](#12-windows-integration)
13. [Protecting your work from a restart](#13-protecting-your-work-from-a-restart)
14. [Administrator windows](#14-administrator-windows)
15. [Settings reference](#15-settings-reference)
16. [Keyboard shortcuts](#16-keyboard-shortcuts)
17. [Command line](#17-command-line)
18. [Files and folders](#18-files-and-folders)
19. [Updating and uninstalling](#19-updating-and-uninstalling)
20. [Limits and troubleshooting](#20-limits-and-troubleshooting)

---

## 1. Getting started

### Requirements

- 64-bit Windows 10 (version 1809 or later) or Windows 11.
- Microsoft's WebView2 runtime. Windows 11 has it already; if it is missing, FlexCmd offers to fetch it.

The program is not code-signed, so Windows SmartScreen may warn you the first time.

### Install

In PowerShell:

```powershell
irm https://raw.githubusercontent.com/alternat0r/FlexCmd/main/install.ps1 | iex
```

[The script](../install.ps1) downloads the latest release, checks it against GitHub's SHA-256 fingerprint and has FlexCmd install itself. Windows asks before anything is installed. Close FlexCmd first if it is open. Running a script straight from the internet means trusting it, so read it first if you like.

Or download `flexcmd.exe` from the [latest release](https://github.com/alternat0r/FlexCmd/releases/latest). It is the whole program; there is no separate installer.

| To | Do this |
|---|---|
| Use it without installing | Run `flexcmd.exe` from any folder |
| Install it for everyone | `flexcmd.exe --install` |
| Remove it | `flexcmd.exe --uninstall`, or from Windows' list of installed apps |
| Make it portable | `flexcmd.exe --portable` once; settings and history are then kept in `flexcmd-data` beside it |

Installing puts FlexCmd in the Start menu and on the desktop.

### First start

The first time you open FlexCmd, a short tutorial walks through the main ideas. You can replay it any time from **Settings → Startup → Show tutorial**.

A new window has one tab with one pane, running your chosen shell (PowerShell by default). Type as you would in any terminal.

### Coming from Recli

FlexCmd was called Recli up to version 0.39.2. Installing FlexCmd over Recli with the command above carries your settings, history, saved layouts and Explorer menu entry over to the new name. Recli itself cannot update to FlexCmd, because its releases are no longer at the address it looks at.

---

## 2. The window

FlexCmd draws its own title bar. From left to right:

| Part | What it does |
|---|---|
| Icon and name | The icon opens **About**: the version, what is new, privacy and licence |
| Tabs | One for each tab; `+` adds another. See [Tabs](#5-tabs) |
| Shield | Restarts the window as administrator, after Windows asks you to agree |
| ▶ | Opens the tab slideshow menu: choose how often to switch, and start |
| Layouts | Saves the current layout under a name, and opens saved ones |
| Clock | Command history |
| Gear | Settings |
| Minimise, maximise, close | As usual |

Dragging the title bar moves the window, and double-clicking it maximises or restores it. Press **F11** for full screen.

Under **Settings → Startup** you can choose whether the window opens windowed, maximised or full screen, and its size: small (800 × 600), normal (1024 × 768), large (1280 × 900) or very large (1600 × 1000). On a small screen the chosen size is reduced to fit.

---

## 3. Panes

Each tab is divided into panes, and each pane runs its own shell. Every pane has a header with its labels, a shell menu on the left, and small buttons on the right: a colour square, a menu for colour, label, duplicate and settings, buttons to split, zoom and move the pane to its own window, and a close button. Hover over any of them to see what it does and its key.

![A tab split into three panes, each with its own label, colour and shell](screenshots/main.png)

- **Split** the focused pane right (`Alt+Shift+Plus`) or down (`Alt+Shift+Minus`), as often as you like. FlexCmd asks before a split that would leave too little room to type.
- **Resize** by dragging a divider, or with `Alt+Shift+Arrow` (wider, narrower, taller, shorter).
- **Move focus** with the mouse or `Alt+Arrow`.
- **Zoom** the focused pane to fill the window and back with `Alt+Shift+Z`.
- **Close** a pane with `Ctrl+Shift+W`. Its neighbour takes the space. Closing the last pane of the last tab closes the window. With **Ask before closing** on, FlexCmd asks first, because what is running in the pane will end.
- **Colour:** each pane has its own phosphor colour. Click the colour square in its header: green, amber, white, or any colour you choose.
- **Text size** is per pane: `Ctrl+Plus`, `Ctrl+Minus` and `Ctrl+0` make it bigger, smaller and normal again.
- **Move to its own window** (`Ctrl+Shift+O`): the pane becomes a window of its own, with its shell still running. Use the same key, or close that window, to merge it back.
- **Duplicate** a terminal (`Ctrl+Shift+D`) to make another with the same shell, folder, colour and labels. There is also a variant that opens the copy in a new window; it has no default key, so give it one under **Settings → Keys**.
- **Broadcast:** `Ctrl+Shift+B` types into every terminal you can see at once.
- **Find:** `Ctrl+Shift+F` searches a terminal and its scrollback.

### When a shell ends

When the program in a pane exits, FlexCmd does what **Settings → Terminal → When a shell ends** says: ask (close the pane or restart the shell), close the pane, or keep it.

---

## 4. Labels

A pane can carry up to three labels. They sit in its header, and you can drag each one left or right.

- **Rename a label:** double-click it, or press `F2`. Enter or clicking away keeps the text, Esc drops it, and an empty box removes the label. Programs that set the terminal title never overwrite a label.
- **Style a label:** right-click it. Each label has its own font, background colour and animation: *blink*, *marquee*, *pulse* or *flicker*, at a speed you set. Speeds are limited to three flashes a second at most, because faster flashing can trigger seizures.
- **Where new labels go:** **Settings → Appearance → Label position**: top left, top centre or top right.

Labels are saved with your layout and session, together with each pane's shell, colour and folder.

---

## 5. Tabs

Each tab has its own split panes. Shells in other tabs keep running while you work in one.

- **New tab:** the `+` beside the tabs, or `Ctrl+Shift+T`.
- **Switch:** click a tab, or `Ctrl+Tab` and `Ctrl+Shift+Tab`.
- **Rename:** double-click the tab. The box starts with the tab's current name, selected, so you can type a new one or edit the old. Leave it empty, or unchanged on a numbered tab, to go back to "Tab 1", "Tab 2" and so on.
- **Move:** drag a tab.
- **Colour:** right-click a tab to give it a colour.
- **Close:** the tab's close button, or give *Close tab* a key under **Settings → Keys**.

### Slideshow

For a screen or projector, the slideshow switches tabs on a timer, from 3 seconds to an hour. Start it from the ▶ button in the title bar, which also lets you choose the interval, or with `Ctrl+Shift+S`. The interval you choose is remembered. Any other key, or a click on a terminal, stops it. `F11` gives full screen. It needs at least two tabs.

---

## 6. Shells

FlexCmd offers **PowerShell** (the default), **Command Prompt**, **Git Bash** and **WSL**, in the menu at the left of each pane header. Pick the shell for new windows under **Settings → Startup → Shell at start**.

- Git Bash and WSL appear in the menu when installed. If one is missing, the menu offers to install it, with `winget` or `wsl --install`, after asking you.
- The **starting folder** for new shells is your home folder unless you set another under **Settings → Startup**. A folder passed on the command line wins over it.
- History, suggestions and folder tracking work with the usual prompts of each shell.
- Command Prompt reports less than PowerShell, so its history has no success or failure, and only approximate times.

FlexCmd uses its own copy of Microsoft's newer console component (ConPTY), so lines stay whole when a window changes size. An administrator window of a copy that is not installed uses the one in Windows instead.

---

## 7. Typing, suggestions and output

### Suggestions

FlexCmd suggests the rest of a command from your history as you type. Press **Tab**, **Right** or **End** to accept it. Suggestions need the standard prompt. Turn them off with **Settings → Interaction → Suggest from history**.

### Multi-colour output

With **Settings → Appearance → Multi-colour output** on, folders, kinds of file, errors and warnings in `dir` and `ls` listings are coloured, and the colours programs send are shown even on a one-colour screen. Colouring works on full listings, not bare names. While Claude Code, Codex, Gemini, aider, opencode or Copilot runs, the pane keeps to its own colour, so those programs' own colours are not disturbed.

### Output animation

**Settings → Appearance → Output animation** animates what commands print: **Typing**, which writes it out as if typed, or **Hacker decode**, which resolves it from random characters. Off by default.

### Typing effect

The **Shooting** typing effect fires a shot at the cursor for each key, with muzzle flash, sparks and bullet holes. **Gunfire sound** and **Gunfire volume** control the sound.

![The shooting typing effect](screenshots/shooting.gif)

### Copy, paste and links

- **Copy highlighted text** copies a selection as soon as you make it.
- **Right-click pastes** when nothing is selected.
- **Warn: several lines** and **Warn: large paste** (over 5 KB) ask before a risky paste.
- **Ctrl+click** opens web addresses in your browser, folders in Explorer and text files in Visual Studio Code if you have it, else Notepad. Other files are only shown where they are; nothing is run.
- **Ctrl+Shift+click** chooses a file or folder without opening it, and again lets it go. A chip at the foot of the pane counts those chosen; **Open all** opens them together and **Clear** drops them. Up to 50 can be chosen. With two or three chosen, **Compare** shows them side by side in a window of their own: the lines are matched up, lines that differ are shaded, missing lines are hatched, and **Next** and **Previous** (or F3) jump between differences. Files over 2 MB, folders and non-text files cannot be compared; FlexCmd asks first about files over 512 KB. FlexCmd asks first if a file is over 10 MB or if 8 or more are being opened at once, and the same warning applies to a single Ctrl+click on a large file.
- **Focus follows mouse** moves keyboard focus to the pane under the pointer.

### Banner

New terminals print a banner: lettering, then the version, time, user and local IP address. Under **Settings → Startup**:

- **Banner in new terminals** turns it on or off.
- **Random banner style** picks one of seven ASCII lettering styles each time.
- **Your own banner** replaces it with your text. These words are filled in: `{version}`, `{user}`, `{computer}`, `{ip}`, `{date}`, `{time}` and `{shell}`. Up to 40 lines of 160 columns. A pane too small for the banner gets only the version.

---

## 8. Look and feel

![Appearance settings: colour scheme, font, size, retro effect and more](screenshots/settings-appearance.png)

Everything here is under **Settings → Appearance** and **Settings → Terminal**.

| Setting | Choices |
|---|---|
| Colour scheme | Phosphor (the pane's own colour), or one of Windows Terminal's: Campbell, One Half Dark, Solarized Dark, Tango Dark, Vintage |
| Colour | Green, amber, white or any colour |
| Font | Cascadia Mono (default), the built-in retro VT323, or any installed font |
| Font size, weight, line height, letter spacing, padding | Sliders |
| Bold text is brighter | Bold text also uses the bright colours |
| Raise low contrast | Lifts text that is hard to read |
| Retro effect | A glow on the text |
| CRT screen | Looks like an old tube screen |
| Wallpaper | None, your desktop picture, or your own file, with an opacity from 5 to 90 percent |
| Cursor shape, blink | Block, bar or underline; blinking or steady |
| Lines of scrollback | 1,000 to 50,000 |
| Scroll down on typing, Scrollbar | On or off |
| Bell | Off, flash the pane, sound, or both |

The retro effect and CRT screen are on by default; turn either off for a plain look.

---

## 9. The status bar

![Status bar settings](screenshots/settings-status-bar.png)

An optional bar of facts, either **one for the window** (the default) or **on every terminal**. Choose what it shows and how it is aligned:

- Time (12- or 24-hour, with or without seconds) and date
- Processor (CPU) and graphics card (GPU) use
- Free memory
- Characters typed (this session and all time)
- Time since Windows started
- Current folder
- FlexCmd version

Under **Settings → Statistics** FlexCmd also shows when you started using it, time open and typing, longest run, times started, terminals opened, commands run and characters typed. These are counts and times only, kept on your PC and never sent anywhere.

![Statistics](screenshots/settings-statistics.png)

---

## 10. AI

![AI settings](screenshots/settings-ai.png)

The AI is **off until you turn it on**, and it can only answer; it cannot run anything.

1. Open **Settings → AI** and turn on **Use AI**.
2. Enter the **server address**: any OpenAI-style address, ending in `/v1`.
3. Enter the **API key**. The key is encrypted by Windows and kept apart from the settings file.
4. Choose or type the **model**; **List models** asks the server for its models.
5. Optionally change the **name**, 1 to 10 letters (`ai` by default), and turn on **Send screen text**.

At a prompt, type `@`, press **Tab** to fill in the name, then your question. The answer is printed in the terminal on a shaded background. **Esc** or **Ctrl+C** stops it.

With **Send screen text** on, the end of the terminal's text goes with your question, so the AI can explain the error in front of you. Anything that looks like a password or key is hidden first, but not all can be found, so leave it off if the screen may hold secrets.

The AI is off in administrator windows. To allow it, open an administrator window and turn it on under **Settings → AI** there.

---

## 11. Layouts, sessions and history

### Saved layouts

Use the layouts button in the title bar to save the current tab arrangement (panes, labels, colours, shells and folders) under a name, and to open it later.

### Last session

With **Offer to restore session** on, FlexCmd offers your last layout back when it starts: panes, labels, colours and folders. Programs that were running are not started again.

### Command history

The clock button (or `Ctrl+Shift+H`) opens the history: each command with its time, folder, shell, pane label, duration and whether it failed. History is plain text in `history.jsonl`. Start a command with a space to leave it out of the history, and do not type passwords into commands. Turn history off with **Settings → Interaction → Keep command history**.

### Export and import

**Settings → Startup → Settings and layouts** exports your settings, banner and layouts to a file and imports one. The close password, history and statistics are not included.

---

## 12. Windows integration

- **Start with Windows:** **Settings → Startup**.
- **Open in FlexCmd:** adds a menu entry to folders in Explorer. You can also type `flexcmd` in the Run box.
- **Minimise to tray:** a minimised window hides, leaving an icon by the clock. Click it to bring the window back; right-click it for *Show FlexCmd* and *Quit FlexCmd*.
- **Allow one FlexCmd at a time:** starting FlexCmd again brings the window that is already open to the front, restoring it if it is minimised or in the tray, and the new copy ends. It is off by default and takes effect from the next start. A portable copy, a copy in another folder and an administrator window each count as a separate FlexCmd. Anything given to the new copy, such as a folder from **Open in FlexCmd**, is not passed on.
- **Always on top** keeps the window above others.
- **Close password:** **Settings → Interaction → Close password** asks for a password before FlexCmd closes. It stops accidents and passers-by, not a determined person. If you forget it, delete the `closePassword` line from the settings file.
- **Updates:** with **Check for updates** on, FlexCmd looks at GitHub when it starts and once a day, and installs a new version when you agree. **Check now** does it at once.

---

## 13. Protecting your work from a restart

Windows can restart on its own, most often after an update. Everything running in your panes would end. FlexCmd has two guards, both on by default, under **Settings → Startup**.

### Warn of a pending Windows update

When Windows Update has installed something that needs a restart to finish, Windows may restart at any time. FlexCmd checks a few minutes after starting and every five minutes after that. The first time it finds a restart waiting, it shows a notice at the bottom of the window:

> A Windows update is waiting for a restart, and Windows may restart without asking. Save your work and restart when it suits you.

Click the notice to dismiss it. It appears once for each pending update.

### Hold off Windows restart

When Windows is about to restart, shut down or sign out, FlexCmd refuses and shows a notice. Windows then displays its own screen, naming FlexCmd as the program in the way with the reason *"FlexCmd is open. Everything running in its panes will end."*, and lets you cancel, or go on regardless. The choice is yours.

- Windows cannot tell FlexCmd whether it is a restart, a shutdown or a sign-out, so all three are held off.
- It holds even when no shell is running.
- Windows may ignore the hold after a long wait, and for a forced restart. That includes some Windows Update restarts.

Turn either guard off with its toggle.

---

## 14. Administrator windows

The shield button restarts the window as administrator, after Windows asks you to agree. An administrator window:

- is marked "(Administrator)" in its title,
- keeps its saved session and layouts apart, in the registry under `HKEY_LOCAL_MACHINE\SOFTWARE\FlexCmd`, where only administrators can change them,
- keeps its web view data out of a portable copy's folder,
- has the AI off unless you allow it from an administrator window.

---

## 15. Settings reference

Settings are behind the gear in the title bar and are kept in `%APPDATA%\FlexCmd\settings.json`. **Apply** applies without closing, **Save** applies and closes, **Cancel** discards, and **Reset to defaults** restores the defaults for you to review before saving.

### Startup

![Startup settings](screenshots/settings-startup.png)

Shell at start · Starting folder · Start with Windows · Settings and layouts (export and import) · Open in FlexCmd menu · Window opens · Window size · Always on top · Minimise to tray · Allow one FlexCmd at a time · Warn of a pending Windows update · Hold off Windows restart · Offer to restore session · Check for updates (and **Check now**) · About · Show tutorial · Banner in new terminals · Random banner style · Your own banner

### Interaction

![Interaction settings](screenshots/settings-interaction.png)

Copy highlighted text · Right-click pastes · Warn: several lines · Warn: large paste · Word separators · Focus follows mouse · Ctrl+click opens links · Ask before closing · Close password · Keep command history · Suggest from history

### Appearance

Colour scheme · Colour · Font · Font size · Font weight · Line height · Letter spacing · Padding · Bold text is brighter · Raise low contrast · Retro effect · CRT screen · Multi-colour output · Wallpaper and opacity · Typing effect, gunfire sound and volume · Output animation · Label position

### Terminal

![Terminal settings](screenshots/settings-terminal.png)

Cursor shape · Cursor blinks · Lines of scrollback · Scroll down on typing · Scrollbar · Bell · When a shell ends

### Status bar, AI, Statistics, Keys

See [The status bar](#9-the-status-bar), [AI](#10-ai) and [Keyboard shortcuts](#16-keyboard-shortcuts).

---

## 16. Keyboard shortcuts

![Keys settings](screenshots/settings-keys.png)

All of these can be changed under **Settings → Keys**, except accepting a suggestion. An action can also be turned off by clearing its key.

| Action | Keys |
|---|---|
| Command palette: find and run any action | `Ctrl+Shift+P` |
| Split right / down | `Alt+Shift+Plus` / `Alt+Shift+Minus` |
| Move between panes | `Alt+Arrow` |
| Wider / narrower pane | `Alt+Shift+Right` / `Alt+Shift+Left` |
| Taller / shorter pane | `Alt+Shift+Down` / `Alt+Shift+Up` |
| Zoom pane | `Alt+Shift+Z` |
| Rename label | `F2` |
| Move pane to its own window, or back | `Ctrl+Shift+O` |
| Duplicate terminal | `Ctrl+Shift+D` |
| Close pane | `Ctrl+Shift+W` |
| New tab | `Ctrl+Shift+T` |
| Next / previous tab | `Ctrl+Tab` / `Ctrl+Shift+Tab` |
| Start / stop slideshow | `Ctrl+Shift+S` |
| History | `Ctrl+Shift+H` |
| Find text | `Ctrl+Shift+F` |
| Type into all terminals | `Ctrl+Shift+B` |
| Text bigger / smaller / normal | `Ctrl+Plus` / `Ctrl+Minus` / `Ctrl+0` |
| Full screen | `F11` |
| Accept a suggestion | `Tab`, `Right` or `End` (fixed) |

*Duplicate to new window* and *Close tab* have no default key.

---

## 17. Command line

```
flexcmd                  open FlexCmd
flexcmd <folder>         open a terminal there
flexcmd --install        install for everyone on this computer
flexcmd --uninstall      remove it; settings and history are kept
flexcmd --portable       keep settings beside the program, from now on
flexcmd --version        say which version this is
flexcmd --licences       print the licences of what is built in
```

Add `--quiet` to `--install` or `--uninstall` to be asked nothing. `flexcmd --help` prints this list.

Installing and removing ask Windows for administrator rights. A **portable** copy keeps its settings, history and layouts in `flexcmd-data` beside the program, and its web view data in `flexcmd-data\webview`.

---

## 18. Files and folders

Everything FlexCmd keeps is in `%APPDATA%\FlexCmd`, or in `flexcmd-data` beside the program for a portable copy.

| File | Holds |
|---|---|
| `settings.json` | Your settings, your own banner, a salted hash of the close password, the AI address and its encrypted key |
| `history.jsonl` | Command history |
| `layouts.json` | Saved layouts |
| `session.json` | The last session |
| `stats.json` | Statistics: counts and times only |

Web view data is kept in `%APPDATA%\flexcmd.exe` and `%LOCALAPPDATA%\FlexCmd`. All files are plain text, readable by anyone with access to your Windows account. See the [Privacy Policy](../PRIVACY.md) for the full list of what is kept and what goes over the network.

---

## 19. Updating and uninstalling

- **Update:** with **Check for updates** on, FlexCmd offers new versions when it finds them, and installs one when you agree. Re-running the `irm` install line also updates.
- **Verify a download:** releases built by GitHub carry a signed record of the commit and workflow that made them:

  ```
  gh attestation verify flexcmd.exe --repo alternat0r/FlexCmd
  ```

- **Uninstall:** `flexcmd.exe --uninstall`, or remove it from Windows' list of installed apps. Settings and history are kept; delete `%APPDATA%\FlexCmd` to remove them too.

---

## 20. Limits and troubleshooting

- FlexCmd cannot be the Windows default terminal, and has no custom shell profiles or see-through window.
- Suggestions need the standard prompt.
- Colouring works on full `dir` and `ls` listings, not bare names.
- Command Prompt history has no success or failure, and only approximate times.
- If the window never appears or looks blank, WebView2 may be missing or broken. Install it from Microsoft and start FlexCmd again.
- If a settings file is damaged, FlexCmd uses the defaults for what it cannot read, tells you what was wrong, and does not overwrite the file.
- If the page stops responding to a close request, FlexCmd falls back to Windows' own dialog; Task Manager always ends it.
- Forgot the close password: delete the `closePassword` line from `settings.json`.

To report a problem, open an issue at <https://github.com/alternat0r/FlexCmd/issues>. Please do not paste anything private, such as history or keys.
