# Windows helper

PowerShell UI Automation process. Speaks the same JSON-lines protocol as `native/mac-helper`.

Started by Electron on `win32` via `powershell.exe -File native/win-helper/helper.ps1`.

Observe (`ax.frames`), press, type, and scroll the foreground window. Password fields (`IsPassword`) are refused.
