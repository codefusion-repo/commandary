# Commandary Desktop

## Install the Windows x64 pilot

The private build includes Desktop, Quick Launcher, both CLI names and
Electron's embedded Node runtime. No checkout, system Node, package
manager or web server is needed on the target computer.

1. Copy `Commandary-Setup-x64.exe` to a local folder. Compare
   `Get-FileHash .\Commandary-Setup-x64.exe -Algorithm SHA256` in PowerShell
   with the digest from the build record. This pilot is unsigned. A matching
   digest checks the bytes, not the publisher. Respect Windows policy.
2. Run the installer as the current user. It installs into
   `%LOCALAPPDATA%\Programs\Commandary` and adds a Start menu shortcut.
   It does not register a file association, change PATH or start on login.
3. Open Commandary from Start. The first launch creates an empty local
   library at `%APPDATA%\Commandary\library.json` in the packaged Windows
   app. It is outside the installation folder and survives uninstall.
   The host copies a blank CLI-generated library only when the destination
   is absent. The reader remains read-only. If the file is invalid or
   inaccessible, Commandary leaves it alone and offers **Open library**.
4. To use an existing CLI library, choose **Open library** or pass its
   path when launching the app. An explicit path never initializes a file.
   Opening another file does not change the next launch's default.

Optional example after first launch, with Desktop closed. The command is
stored as text in the default library. Choose a different ID if it exists.

```powershell
$root = Join-Path $env:LOCALAPPDATA 'Programs\Commandary'
$library = Join-Path $env:APPDATA 'Commandary\library.json'
& "$root\bin\commandary.cmd" add $library command:status 'Working tree status' 'git status --short'
if ($LASTEXITCODE -ne 0) { throw 'Could not add the command.' }
& "$root\Commandary.exe"
```

Both CLI entry points work while Desktop is closed. The sample stores a
command as text. Previewing it does not require Git. Reopen a library in
Desktop after CLI edits. Use the shortcut displayed in Desktop to open
Quick Launcher from another application.

To remove the pilot, close Commandary and use **Installed apps** in Windows
or `Uninstall.exe` in the installation directory. The uninstaller lists the
packaged files explicitly. It leaves personal libraries in place, removes
the Start shortcut only if it matches the installation copy, and leaves
unrelated uninstall values alone. Uninstall before upgrading. Setup stops
if the destination is occupied, the shortcut already exists, or the
per-user uninstall key is present or inaccessible.

## Build and check the installer

For maintainers only. Use Node 24, Corepack and NSIS 3 with `makensis`
on PATH. The first build downloads the Windows x64 archive verified against
the checksum from the locked Electron package. From the repository root:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm --filter @commandary/desktop run package:win
```

The output is `apps/desktop/out/Commandary-Setup-x64.exe` plus its
`.sha256` file. Keep generated binaries out of Git. To inspect a build
with 7-Zip from `apps/desktop`, use a new extraction directory:

```sh
7z t out/Commandary-Setup-x64.exe
7z x out/Commandary-Setup-x64.exe -oout/inspect
node test/windows-package.cjs out/inspect
```

The check inspects the x64 application and runs the extracted CLI and
reader with an empty PATH. On non-Windows hosts it uses the local Electron
runtime of the same version. Check the actual Windows installer, both
CLI wrappers, offline start, global shortcut and uninstall on Windows
before treating this as a validated Windows distribution.

In a **disposable Windows x64 profile**, run the following from
`apps/desktop` to exercise the actual setup and removal. The test creates
a conflicting shortcut and registry entry, verifies refusal, installs the
app, exercises the two CLI entry points, then checks that uninstall preserves
a user library, replacement shortcut and extra registry value. Discard the
profile afterward. Do not run it in a personal profile.

```powershell
.\test\windows-install.ps1 -Setup .\out\Commandary-Setup-x64.exe
```

## Open the native window from source

Use Node 24, the repository's pnpm version via Corepack and a graphical
desktop session. From the repository root:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm --filter @commandary/desktop exec install-electron
corepack pnpm --filter @commandary/desktop run build
corepack pnpm --filter @commandary/desktop run window
```

The first setup downloads Electron. On Linux the host needs its normal
runtime libraries (including GTK, NSS, NSPR and ALSA) and a display. Do not
disable sandboxing. Rebuild after changing the UI. No web server is needed.

Choose **Open library** or press `Ctrl+O` to open a local CLI JSON file.
To open one on launch, append its quoted absolute path to `run window`.
Press `Ctrl+K` to search, use the arrow keys to move through results and
press Enter to preview a command. Use the workspace list to narrow results.
Escape returns focus to search or clears the query in the search field.
Reopen the file to refresh changes made by the CLI. A failed open clears
the previous view. Cancelling the file picker preserves it.

This development window uses Electron as a candidate host. It loads bundled
React assets from disk in an isolated, sandboxed renderer. The native host
owns file selection and the reader process, which runs with Electron's Node
runtime. Only the selected file name, command summaries and requested preview
go to the UI. The development command runs from source without installing the app.

## Measure startup separately from the resident launcher

After building, run `node test/startup.cjs` from `apps/desktop` with a
graphical session. On headless Linux use
`dbus-run-session -- node test/startup.cjs --ozone-platform=headless --disable-gpu`.
Each case launches a fresh Electron process in a temporary profile.
`createdMs` ends at the first native window creation event. `readyMs`
includes startup, window initialization and the expected UI state.
These are process timings with OS caches potentially warm.

To measure the installed Windows app, close Commandary first. Run this in
PowerShell from a regular user session. It starts the app once and leaves
it open. Record the first run separately from subsequent runs.

```powershell
$exe = Join-Path $env:LOCALAPPDATA 'Programs\Commandary\Commandary.exe'
if (Get-Process Commandary -ErrorAction SilentlyContinue) { throw 'Close Commandary first.' }
$timer = [Diagnostics.Stopwatch]::StartNew()
$p = Start-Process -FilePath $exe -PassThru
do {
    Start-Sleep -Milliseconds 20
    $p.Refresh()
    if ($p.HasExited) { throw 'Commandary exited before showing a window.' }
    if ($timer.Elapsed.TotalSeconds -gt 60) { throw 'Window timeout.' }
} until ($p.MainWindowHandle -ne 0)
"Window handle (ms): $($timer.ElapsedMilliseconds)"
```

This approximates time to a visible window from process launch, excluding
Start menu resolution. Also record when search becomes usable. A window
handle alone does not establish first paint or input readiness.

## Measure the resident launcher

From `apps/desktop`, run `corepack pnpm run build` followed by
`corepack pnpm run test:pilot` in an isolated desktop session. This opens
the real launcher repeatedly with the global shortcut disabled. On Linux
without a desktop, use this after the build:

```sh
dbus-run-session -- node_modules/.bin/electron --ozone-platform=headless --disable-gpu test/launcher-pilot.cjs
```

The script seeds 1,000 temporary commands from a CLI-created library. It
measures 30 launches via Desktop and 30 exact searches near the end of the
catalog. Times include IPC and polling (4 ms interval). Percentiles use
nearest rank. Launch ends at an active input with results in the DOM,
search at the expected result. `focused` separately counts how often
Electron reported window focus. Keyboard navigation and Show more must
reach the next page. The script checks file bytes and modification time.

Compare runs on the same host. `startupMs` starts at openWindow inside an
existing process. `electronKiB` sums Electron working sets when available,
can double-count shared pages and excludes the separate reader. Measure
cold start, total memory, physical shortcut and focus separately on an
installed Windows build. The pilot script is excluded from the installer.

## Quick Launcher

Keep Desktop running with a library open. Press **Ctrl+Shift+Space**
(Command+Shift+Space on macOS) or click **Quick Launcher**. If registration
fails, Commandary tries Ctrl+Alt+K (Command+Option+K on macOS). The button
shows the registered shortcut or its unavailable/off status. The button works
even if neither shortcut can be registered. With no active library the global
shortcut brings Desktop forward so you can choose a file.

Set `COMMANDARY_LAUNCHER_SHORTCUT` before starting Desktop to `alternate`
to request only the second shortcut, or `off` to skip registration. Leave
it unset for the default behavior. This setting does not change the library.
Global key handling depends on the desktop session. Registration inside
WSL does not guarantee key delivery from Windows applications.

The compact window shares Desktop's current reader but starts each session
with an empty query and no selected workspace. Search for words, optionally
choose a workspace, use the arrow keys and press Enter to preview a result.
When there is only one match, Enter in the search box also selects it.
Check the workspace and command ID before relying on a preview.
Escape, closing the compact window or moving focus elsewhere hides it and
clears its contents. Changing files in Desktop also dismisses it. Closing
Desktop releases the shortcut, window and reader. No copying or execution
is triggered by opening the Launcher or pressing Enter.

## Verify the windows

With a display available, run `corepack pnpm --filter @commandary/desktop run test:window`
after building. The Electron check uses a temporary CLI-created
library and a hidden Desktop window. It briefly displays Quick Launcher
and checks search, keyboard navigation, independent previews, dismissal,
reopening, a missing file and cleanup. It checks registration when available
and opens the Launcher through Desktop. To verify physical key delivery,
focus another app and press the shortcut shown in Desktop. It substitutes a failed path
for the native picker and verifies the original bytes before cleanup.
The regular `pnpm test` suite does not need a display.

## Desktop library service

The desktop host can start this local Node process with one explicit library
path. It loads a single validated CLI snapshot through @commandary/storage-node.
Restart the process to pick up changes from another client. There is no server,
watcher, shell, clipboard access or write operation.

### Run from the repository root

Use Node 24 and the workspace dependencies installed with `corepack pnpm install --frozen-lockfile`.
Replace the path and IDs with values from your own library.

```sh
printf '%s\n' \
  '{"op":"search"}' \
  '{"op":"search","query":"logs api","workspaceId":"workspace:beta"}' \
  '{"op":"preview","commandId":"command:beta"}' \
  | node apps/desktop/src/main.ts ./library.json
```

### Private host protocol

Use private pipes. Send one JSON object per line. Read one JSON response per
line in request order. Closing stdin ends the session. A missing or extra
argument exits with code 2. An unavailable or invalid library exits with code 1.
Startup errors go to stderr without the path or library contents.

- `search` returns `{"commands":[{"id":"command:beta","title":"View API logs","workspaceId":"workspace:beta"}]}`.
  Omit `query` to list all commands. Each whitespace-separated term must match
  part of the ID or title, ignoring case and order. Results keep library order.
  The optional `workspaceId` is an exact filter. Unassigned commands have a null
  workspace ID. This does not change CLI search behavior.
- `preview` requires an exact `commandId` from a selected result. Only
  `preview-available` includes `text` from the core redacted preview.
  `unresolved-prompts` and `blocked` return just `status`. Never execute the text.
- Invalid JSON, unknown operations and extra fields return
  `{"error":"invalid-request"}`. Unknown command IDs return
  `{"error":"command-not-found"}`. Both allow the next request.

Treat every response as private data. Display as plain text and never log
payloads. Redaction follows the library's sensitivity metadata. It cannot identify
credentials embedded as ordinary text in titles, templates or literal defaults.
The protocol is for a trusted local host, not a network or agent API.
