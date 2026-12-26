import AppKit
import ApplicationServices
import CoreGraphics
import Darwin

/// Named Accessibility actions. Guide never calls these; Drive does after the gate.
enum Drive {
  static func press(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let label = (params["label"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !label.isEmpty else {
      return .failure(HelperError("bad_request", "label is required"))
    }
    let role = params["role"] as? String
    guard let element = find(label: label, role: role) else {
      return .failure(HelperError("not_found", "I can’t see “\(label)” on this window."))
    }
    if isSecure(element) {
      return .failure(HelperError("refused", "I never press a password field."))
    }
    let err = AXUIElementPerformAction(element, kAXPressAction as CFString)
    if err != .success {
      return .failure(HelperError("ax_failed", "The control did not accept a press."))
    }
    return .success(["pressed": true, "label": label])
  }

  static func type(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let label = (params["label"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !label.isEmpty else {
      return .failure(HelperError("bad_request", "label is required"))
    }
    guard let text = params["text"] as? String else {
      return .failure(HelperError("bad_request", "text is required"))
    }
    let role = params["role"] as? String
    guard let element = find(label: label, role: role) else {
      return .failure(HelperError("not_found", "I can’t see “\(label)” on this window."))
    }
    if isSecure(element) {
      return .failure(HelperError("refused", "I never type into a password field."))
    }
    let err = AXUIElementSetAttributeValue(element, kAXValueAttribute as CFString, text as CFTypeRef)
    if err != .success {
      return .failure(HelperError("ax_failed", "The field did not accept that text."))
    }
    return .success(["typed": true, "label": label])
  }

  static func scroll(_ params: [String: Any]) -> Result<Any, HelperError> {
    let dy = (params["dy"] as? NSNumber)?.int32Value ?? 3
    let steps = max(-30, min(30, dy == 0 ? 3 : dy))
    guard let app = Activation.shared.frontmost(excluding: [getppid()]) else {
      return .failure(HelperError("no_window", "No app is in front"))
    }
    app.activate()
    let source = CGEventSource(stateID: .hidSystemState)
    // Negative wheel1 is down in Quartz; our dy > 0 means scroll down.
    guard let event = CGEvent(scrollWheelEvent2Source: source, units: .line, wheelCount: 1, wheel1: -steps, wheel2: 0, wheel3: 0) else {
      return .failure(HelperError("ax_failed", "Could not build a scroll event."))
    }
    event.post(tap: .cghidEventTap)
    return .success(["scrolled": true])
  }

  /// Moves the real pointer. Drive only; Guide never calls this.
  static func move(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let x = (params["x"] as? NSNumber)?.doubleValue, let y = (params["y"] as? NSNumber)?.doubleValue else {
      return .failure(HelperError("bad_request", "x and y are required"))
    }
    let point = CGPoint(x: x, y: y)
    CGWarpMouseCursorPosition(point)
    CGAssociateMouseAndMouseCursorPosition(1)
    return .success(["moved": true, "x": x, "y": y])
  }

  /// Click at a point, or at the current pointer. Drive and Background only.
  static func click(_ params: [String: Any]) -> Result<Any, HelperError> {
    let button: CGMouseButton = (params["button"] as? String) == "right" ? .right : .left
    let count = max(1, min(2, (params["count"] as? NSNumber)?.intValue ?? 1))
    var point = CGEvent(source: nil)?.location ?? .zero
    if let x = (params["x"] as? NSNumber)?.doubleValue, let y = (params["y"] as? NSNumber)?.doubleValue {
      point = CGPoint(x: x, y: y)
      CGWarpMouseCursorPosition(point)
    }
    let source = CGEventSource(stateID: .hidSystemState)
    let downType: CGEventType = button == .right ? .rightMouseDown : .leftMouseDown
    let upType: CGEventType = button == .right ? .rightMouseUp : .leftMouseUp
    for step in 1...count {
      guard let down = CGEvent(mouseEventSource: source, mouseType: downType, mouseCursorPosition: point, mouseButton: button),
            let up = CGEvent(mouseEventSource: source, mouseType: upType, mouseCursorPosition: point, mouseButton: button)
      else {
        return .failure(HelperError("ax_failed", "Could not build a click."))
      }
      down.setIntegerValueField(.mouseEventClickState, value: Int64(step))
      up.setIntegerValueField(.mouseEventClickState, value: Int64(step))
      down.post(tap: .cghidEventTap)
      up.post(tap: .cghidEventTap)
    }
    return .success(["clicked": true])
  }

  /// Type into whatever field has focus. Never types into a password field.
  static func typeText(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let text = params["text"] as? String, !text.isEmpty else {
      return .failure(HelperError("bad_request", "text is required"))
    }
    if let focused = focusedElement(), isSecure(focused) {
      return .failure(HelperError("refused", "I never type into a password field."))
    }
    guard let app = Activation.shared.frontmost(excluding: [getppid()]) else {
      return .failure(HelperError("no_window", "No app is in front"))
    }
    app.activate()
    typeUnicode(text, source: CGEventSource(stateID: .hidSystemState))
    return .success(["typed": true])
  }

  /// Named shortcut such as new tab. Drive only.
  static func hotkey(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let key = (params["key"] as? String)?.lowercased(), !key.isEmpty else {
      return .failure(HelperError("bad_request", "key is required"))
    }
    let mods = (params["mods"] as? [String]) ?? []
    guard let code = keyCode(key) else {
      return .failure(HelperError("bad_request", "unsupported key"))
    }
    var flags: CGEventFlags = []
    if mods.contains("cmd") || mods.contains("command") { flags.insert(.maskCommand) }
    if mods.contains("ctrl") || mods.contains("control") { flags.insert(.maskControl) }
    if mods.contains("shift") { flags.insert(.maskShift) }
    if mods.contains("option") || mods.contains("alt") { flags.insert(.maskAlternate) }
    guard let app = Activation.shared.frontmost(excluding: [getppid()]) else {
      return .failure(HelperError("no_window", "No app is in front"))
    }
    app.activate()
    usleep(50_000)
    let source = CGEventSource(stateID: .hidSystemState)
    guard let down = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: true),
          let up = CGEvent(keyboardEventSource: source, virtualKey: code, keyDown: false)
    else {
      return .failure(HelperError("ax_failed", "Could not build that shortcut."))
    }
    down.flags = flags
    up.flags = flags
    down.post(tap: .cghidEventTap)
    up.post(tap: .cghidEventTap)
    return .success(["pressed": true])
  }

  /// Built-in find: Cmd+F, then the query. Does not press Return.
  static func findInWindow(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let query = (params["query"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !query.isEmpty else {
      return .failure(HelperError("bad_request", "query is required"))
    }
    guard let app = Activation.shared.frontmost(excluding: [getppid()]) else {
      return .failure(HelperError("no_window", "No app is in front"))
    }
    app.activate()
    let source = CGEventSource(stateID: .hidSystemState)
    guard let down = CGEvent(keyboardEventSource: source, virtualKey: 0x03, keyDown: true),
          let up = CGEvent(keyboardEventSource: source, virtualKey: 0x03, keyDown: false) else {
      return .failure(HelperError("ax_failed", "Could not open Find."))
    }
    down.flags = .maskCommand
    up.flags = .maskCommand
    down.post(tap: .cghidEventTap)
    up.post(tap: .cghidEventTap)
    usleep(80_000)
    typeUnicode(query, source: source)
    return .success(["found": true, "query": query])
  }

  private static func typeUnicode(_ text: String, source: CGEventSource?) {
    for unit in text.utf16 {
      var chars = [UniChar(unit)]
      let down = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: true)
      down?.keyboardSetUnicodeString(stringLength: 1, unicodeString: &chars)
      down?.post(tap: .cghidEventTap)
      let up = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: false)
      up?.keyboardSetUnicodeString(stringLength: 1, unicodeString: &chars)
      up?.post(tap: .cghidEventTap)
    }
  }

  private static func keyCode(_ key: String) -> CGKeyCode? {
    let codes: [String: CGKeyCode] = [
      "a": 0x00, "s": 0x01, "d": 0x02, "f": 0x03, "h": 0x04, "g": 0x05, "z": 0x06, "x": 0x07,
      "c": 0x08, "v": 0x09, "b": 0x0B, "q": 0x0C, "w": 0x0D, "e": 0x0E, "r": 0x0F, "y": 0x10,
      "t": 0x11, "1": 0x12, "2": 0x13, "3": 0x14, "4": 0x15, "6": 0x16, "5": 0x17, "=": 0x18,
      "9": 0x19, "7": 0x1A, "-": 0x1B, "8": 0x1C, "0": 0x1D, "]": 0x1E, "o": 0x1F, "u": 0x20,
      "[": 0x21, "i": 0x22, "p": 0x23, "return": 0x24, "l": 0x25, "j": 0x26, "'": 0x27, "k": 0x28,
      ";": 0x29, "\\": 0x2A, ",": 0x2B, "/": 0x2C, "n": 0x2D, "m": 0x2E, ".": 0x2F, "tab": 0x30,
      "space": 0x31, "`": 0x32, "delete": 0x33, "escape": 0x35, "left": 0x7B, "right": 0x7C,
      "down": 0x7D, "up": 0x7E, "home": 0x73, "end": 0x77, "pageup": 0x74, "pagedown": 0x79,
      "f1": 0x7A, "f2": 0x78, "f3": 0x63, "f4": 0x76, "f5": 0x60, "f6": 0x61, "f7": 0x62,
      "f8": 0x64, "f9": 0x65, "f10": 0x6D, "f11": 0x67, "f12": 0x6F
    ]
    return codes[key]
  }

  private static func focusedElement() -> AXUIElement? {
    guard AXIsProcessTrusted() else { return nil }
    guard let app = Activation.shared.frontmost(excluding: [getppid()]) else { return nil }
    let appElement = AXUIElementCreateApplication(app.processIdentifier)
    return AX.element(appElement, kAXFocusedUIElementAttribute)
  }

  private static func isSecure(_ element: AXUIElement) -> Bool {
    let role = AX.string(element, kAXRoleAttribute) ?? ""
    let sub = AX.string(element, kAXSubroleAttribute) ?? ""
    return role == "AXSecureTextField" || sub == "AXSecureTextField"
  }

  private static func find(label: String, role: String?) -> AXUIElement? {
    guard AXIsProcessTrusted() else { return nil }
    guard let app = Activation.shared.frontmost(excluding: [getppid()]) else { return nil }
    let appElement = AXUIElementCreateApplication(app.processIdentifier)
    AXUIElementSetMessagingTimeout(appElement, 1.0)
    AXUIElementSetAttributeValue(appElement, "AXManualAccessibility" as CFString, kCFBooleanTrue)
    guard let window = AX.element(appElement, kAXFocusedWindowAttribute) ?? AX.element(appElement, kAXMainWindowAttribute) else {
      return nil
    }
    var hit: AXUIElement?
    walk(window, label: label, role: role, into: &hit, depth: 0, visited: 0)
    return hit
  }

  private static func walk(
    _ element: AXUIElement,
    label: String,
    role: String?,
    into hit: inout AXUIElement?,
    depth: Int,
    visited: Int
  ) {
    if hit != nil || depth > 60 || visited > 6000 { return }
    let seen = visited + 1
    let name = AX.label(element) ?? ""
    let elementRole = AX.string(element, kAXRoleAttribute) ?? ""
    if name.caseInsensitiveCompare(label) == .orderedSame, role == nil || role == elementRole {
      hit = element
      return
    }
    for child in AX.children(element) {
      walk(child, label: label, role: role, into: &hit, depth: depth + 1, visited: seen)
      if hit != nil { return }
    }
  }
}
