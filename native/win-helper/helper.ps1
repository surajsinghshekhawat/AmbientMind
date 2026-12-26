# AmbientMind Windows helper. Same JSON-lines protocol as the Mac Swift helper.
# UI Automation observe / press / type. MIT mapping from Freefall uia.rs lives in shared/uiaRoles.ts.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Web.Extensions

$Protocol = 1
$Features = @('ax', 'drive', 'system')
$Excluded = @('1password', 'bitwarden', 'keepass', 'keepassxc', 'lastpass', 'dashlane', 'enpass')
$Json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$Json.MaxJsonLength = 8MB
$LastHwnd = [IntPtr]::Zero

function Write-Reply($id, $ok, $result, $error) {
  $msg = @{ id = $id; ok = $ok }
  if ($ok) { $msg.result = $result } else { $msg.error = $error }
  [Console]::Out.WriteLine($Json.Serialize($msg))
  [Console]::Out.Flush()
}

function Role-Of([int]$id) {
  switch ($id) {
    50000 { 'AXButton' }
    50002 { 'AXCheckBox' }
    50003 { 'AXComboBox' }
    50004 { 'AXTextField' }
    50005 { 'AXLink' }
    50006 { 'AXImage' }
    50007 { 'AXCell' }
    50011 { 'AXMenuItem' }
    50013 { 'AXRadioButton' }
    50015 { 'AXSlider' }
    50019 { 'AXTab' }
    50020 { 'AXStaticText' }
    50024 { 'AXRow' }
    50029 { 'AXCell' }
    50030 { 'AXTextArea' }
    50031 { 'AXButton' }
    50032 { 'AXGroup' }
    default { 'AXUnknown' }
  }
}

function Front-Info {
  $hwnd = [AmbientWin]::GetForegroundWindow()
  if ($hwnd -eq [IntPtr]::Zero) { return $null }
  $pid = 0
  [void][AmbientWin]::GetWindowThreadProcessId($hwnd, [ref]$pid)
  $procName = $null
  try { $procName = [string](Get-Process -Id $pid -ErrorAction Stop).ProcessName } catch { }
  $root = [System.Windows.Automation.AutomationElement]::FromHandle($hwnd)
  return @{ hwnd = $hwnd; pid = $pid; process = $procName; root = $root }
}

function Is-Excluded($info, $params) {
  $name = ''
  if ($info -and $info.process) { $name = $info.process.ToLower() }
  foreach ($entry in $Excluded) {
    if ($name -eq $entry -or $name.Contains($entry)) { return $true }
  }
  $listed = $null
  if ($params -is [System.Collections.IDictionary] -and $params.Contains('excludeBundleIds')) { $listed = $params['excludeBundleIds'] }
  elseif ($params -and $params.excludeBundleIds) { $listed = $params.excludeBundleIds }
  if ($listed) {
    foreach ($entry in @($listed)) {
      $wanted = ([string]$entry).ToLower()
      if ($wanted -and ($name -eq $wanted -or $name.Contains($wanted) -or $wanted.Contains($name))) { return $true }
    }
  }
  return $false
}

function Frames-Of($root, $max) {
  $frames = New-Object System.Collections.ArrayList
  if (-not $root) { return @() }
  $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $stack = New-Object System.Collections.Stack
  $stack.Push($root)
  $visited = 0
  while ($stack.Count -gt 0 -and $frames.Count -lt $max -and $visited -lt 4000) {
    $el = $stack.Pop()
    $visited++
    try {
      $name = [string]$el.Current.Name
      $ct = [int]$el.Current.ControlType.Id
      $rect = $el.Current.BoundingRectangle
      if ($name -and $rect.Width -gt 1 -and $rect.Height -gt 1) {
        [void]$frames.Add(@{
          role = (Role-Of $ct)
          label = $name
          title = $name
          frame = @{ x = [double]$rect.X; y = [double]$rect.Y; width = [double]$rect.Width; height = [double]$rect.Height }
        })
      }
      $child = $walker.GetFirstChild($el)
      while ($child) {
        $stack.Push($child)
        $child = $walker.GetNextSibling($child)
      }
    } catch { }
  }
  return @($frames)
}

function Find-Named($root, $label, $role) {
  $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $stack = New-Object System.Collections.Stack
  $stack.Push($root)
  $visited = 0
  while ($stack.Count -gt 0 -and $visited -lt 4000) {
    $el = $stack.Pop()
    $visited++
    try {
      $name = [string]$el.Current.Name
      $mapped = Role-Of ([int]$el.Current.ControlType.Id)
      if ($name -and ($name.ToLower() -eq $label.ToLower()) -and (-not $role -or $mapped -eq $role)) {
        return $el
      }
      $child = $walker.GetFirstChild($el)
      while ($child) {
        $stack.Push($child)
        $child = $walker.GetNextSibling($child)
      }
    } catch { }
  }
  return $null
}

function Window-Text($root, $maxChars) {
  $parts = New-Object System.Collections.ArrayList
  $len = 0
  foreach ($frame in (Frames-Of $root 200)) {
    $label = [string]$frame.label
    if (-not $label) { continue }
    [void]$parts.Add($label)
    $len += $label.Length + 1
    if ($len -ge $maxChars) { break }
  }
  return [string]::Join("`n", @($parts))
}

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class AmbientWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out int pid);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@

[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  $hwnd = [AmbientWin]::GetForegroundWindow()
  $frontPid = 0
  if ($hwnd -ne [IntPtr]::Zero) {
    [void][AmbientWin]::GetWindowThreadProcessId($hwnd, [ref]$frontPid)
    $procName = ''
    try { $procName = [string](Get-Process -Id $frontPid -ErrorAction Stop).ProcessName } catch { $procName = '' }
    if ($frontPid -ne $PID -and $procName -notmatch '^(electron|AmbientMind|powershell)$') { $LastHwnd = $hwnd }
  }
  try {
    $req = $Json.DeserializeObject($line)
  } catch {
    Write-Reply $null $false $null @{ code = 'bad_request'; message = 'Each line must be one JSON object' }
    continue
  }
  $id = $req['id']
  $method = [string]$req['method']
  $params = $req['params']
  try {
    switch ($method) {
      'hello' {
        Write-Reply $id $true @{
          version = '0.2.0'
          protocol = $Protocol
          macOS = [Environment]::OSVersion.VersionString
          pid = $PID
          responsibleApp = 'AmbientMind'
          responsiblePid = $PID
          parentApp = $null
          features = $Features
        } $null
      }
      'context.focused' {
        $info = Front-Info
        $excluded = Is-Excluded $info $params
        $title = $null
        $text = ''
        if ($info -and $info.root -and -not $excluded) {
          $title = [string]$info.root.Current.Name
          $max = 12000
          if ($params -and $params['maxChars']) { $max = [int]$params['maxChars'] }
          $text = Window-Text $info.root $max
        }
        Write-Reply $id $true @{
          app = $(if ($info) { $info.process } else { $null })
          bundleId = $(if ($info) { $info.process } else { $null })
          pid = $(if ($info) { $info.pid } else { 0 })
          excluded = $excluded
          axTrusted = $true
          windowId = 0
          bounds = $null
          title = $title
          text = $text
        } $null
      }
      'ax.frames' {
        $max = 200
        if ($params -and $params['maxFrames']) { $max = [int]$params['maxFrames'] }
        $info = Front-Info
        $excluded = Is-Excluded $info $params
        $title = $null
        $frames = @()
        if ($info -and $info.root) { $title = [string]$info.root.Current.Name }
        if (-not $excluded -and $info) { $frames = @(Frames-Of $info.root $max) }
        Write-Reply $id $true @{
          app = $(if ($info) { $info.process } else { $title })
          bundleId = $(if ($info) { $info.process } else { $null })
          pid = $(if ($info) { $info.pid } else { 0 })
          excluded = $excluded
          axTrusted = $true
          quiet = $false
          windowId = 0
          bounds = $null
          title = $title
          frames = $frames
        } $null
      }
      'ui.press' {
        $info = Front-Info
        if (Is-Excluded $info $params) { throw 'I never act in a password manager.' }
        $label = [string]$params['label']
        $role = $params['role']
        $el = Find-Named $info.root $label $role
        if (-not $el) { throw "I can't see `"$label`" on this window." }
        if ($el.Current.IsPassword) { throw 'I never press a password field.' }
        $pattern = $null
        if ($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
          $pattern.Invoke()
        } elseif ($el.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pattern)) {
          $pattern.Toggle()
        } else { throw 'The control did not accept a press.' }
        Write-Reply $id $true @{ pressed = $true; label = $label } $null
      }
      'ui.type' {
        $info = Front-Info
        if (Is-Excluded $info $params) { throw 'I never act in a password manager.' }
        $label = [string]$params['label']
        $text = [string]$params['text']
        $role = $params['role']
        $el = Find-Named $info.root $label $role
        if (-not $el) { throw "I can't see `"$label`" on this window." }
        if ($el.Current.IsPassword) { throw 'I never type into a password field.' }
        $pattern = $null
        if (-not $el.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$pattern)) {
          throw 'The field did not accept that text.'
        }
        $pattern.SetValue($text)
        Write-Reply $id $true @{ typed = $true; label = $label } $null
      }
      'ui.scroll' {
        $dy = 3
        if ($params -and $params['dy']) { $dy = [int]$params['dy'] }
        $n = [Math]::Max(1, [Math]::Min(30, [Math]::Abs($dy)))
        $key = if ($dy -lt 0) { '{UP}' } else { '{DOWN}' }
        for ($i = 0; $i -lt $n; $i++) { [System.Windows.Forms.SendKeys]::SendWait($key) }
        Write-Reply $id $true @{ scrolled = $true } $null
      }
      'ui.find' {
        $query = [string]$params['query']
        if (-not $query) { throw 'query is required' }
        [System.Windows.Forms.SendKeys]::SendWait('^f')
        Start-Sleep -Milliseconds 80
        $escaped = $query.Replace('+','{+}').Replace('^','{^}').Replace('%','{%}').Replace('~','{~}').Replace('(','{(}').Replace(')','{)}')
        [System.Windows.Forms.SendKeys]::SendWait($escaped)
        Write-Reply $id $true @{ found = $true; query = $query } $null
      }
      'ui.move' {
        if (-not ('AmbientMind.Cursor' -as [type])) {
          Add-Type -Namespace AmbientMind -Name Cursor -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);'
        }
        $x = [int]$params['x']
        $y = [int]$params['y']
        [void][AmbientMind.Cursor]::SetCursorPos($x, $y)
        Write-Reply $id $true @{ moved = $true; x = $x; y = $y } $null
      }
      'ui.hotkey' {
        $key = [string]$params['key']
        $mods = @($params['mods'])
        if (-not $key) { throw 'key is required' }
        if ($LastHwnd -ne [IntPtr]::Zero) { [void][AmbientWin]::SetForegroundWindow($LastHwnd) }
        Start-Sleep -Milliseconds 50
        $named = @{
          return = '{ENTER}'; tab = '{TAB}'; space = ' '; delete = '{BACKSPACE}'; escape = '{ESC}'
          left = '{LEFT}'; right = '{RIGHT}'; up = '{UP}'; down = '{DOWN}'
          home = '{HOME}'; end = '{END}'; pageup = '{PGUP}'; pagedown = '{PGDN}'
          '[' = '{[}'; ']' = '{]}'; '=' = '='; '-' = '-'
        }
        $send = if ($named.ContainsKey($key.ToLower())) { $named[$key.ToLower()] } else { $key }
        $prefix = ''
        if ($mods -contains 'ctrl' -or $mods -contains 'control' -or $mods -contains 'cmd' -or $mods -contains 'command') { $prefix += '^' }
        if ($mods -contains 'shift') { $prefix += '+' }
        if ($mods -contains 'option' -or $mods -contains 'alt') { $prefix += '%' }
        [System.Windows.Forms.SendKeys]::SendWait($prefix + $send)
        Write-Reply $id $true @{ pressed = $true } $null
      }
      'ui.click' {
        if (-not ('AmbientMind.Mouse' -as [type])) {
          Add-Type -Namespace AmbientMind -Name Mouse -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
[DllImport("user32.dll")] public static extern void mouse_event(int dwFlags, int dx, int dy, int dwData, int dwExtraInfo);
'@
        }
        if ($null -ne $params['x'] -and $null -ne $params['y']) {
          [void][AmbientMind.Mouse]::SetCursorPos([int]$params['x'], [int]$params['y'])
        }
        $right = [string]$params['button'] -eq 'right'
        $down = if ($right) { 0x0008 } else { 0x0002 }
        $up = if ($right) { 0x0010 } else { 0x0004 }
        $count = 1
        if ($params['count']) { $count = [Math]::Max(1, [Math]::Min(2, [int]$params['count'])) }
        for ($i = 0; $i -lt $count; $i++) {
          [AmbientMind.Mouse]::mouse_event($down, 0, 0, 0, 0)
          [AmbientMind.Mouse]::mouse_event($up, 0, 0, 0, 0)
        }
        Write-Reply $id $true @{ clicked = $true } $null
      }
      'system.bluetooth' {
        $on = $null
        if ($params -and $params.ContainsKey('on')) { $on = [bool]$params['on'] }
        try {
          [Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime] | Out-Null
          $radios = [Windows.Devices.Radios.Radio]::GetRadiosAsync().GetAwaiter().GetResult()
          $bt = $radios | Where-Object { $_.Kind -eq 'Bluetooth' } | Select-Object -First 1
          if ($bt -and $null -ne $on) {
            $state = if ($on) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
            [void]$bt.SetStateAsync($state).GetAwaiter().GetResult()
          }
          $now = $false
          if ($bt) { $now = $bt.State -eq [Windows.Devices.Radios.RadioState]::On }
          Write-Reply $id $true @{ on = $now } $null
        } catch {
          throw 'I could not change Bluetooth.'
        }
      }
      'ui.typeText' {
        $text = [string]$params['text']
        if (-not $text) { throw 'text is required' }
        $escaped = $text.Replace('+','{+}').Replace('^','{^}').Replace('%','{%}').Replace('~','{~}').Replace('(','{(}').Replace(')','{)}')
        [System.Windows.Forms.SendKeys]::SendWait($escaped)
        Write-Reply $id $true @{ typed = $true } $null
      }
      default {
        Write-Reply $id $false $null @{ code = 'unknown_method'; message = "No method $method" }
      }
    }
  } catch {
    Write-Reply $id $false $null @{ code = 'failed'; message = $_.Exception.Message }
  }
}
