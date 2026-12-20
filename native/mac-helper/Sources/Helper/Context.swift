import AppKit
import ApplicationServices

/// Remembers which apps were in front, most recent first. When Quick Capture
/// takes focus, AmbientMind itself is frontmost; the window worth reading is
/// the one that was in front just before.
final class Activation {
  static let shared = Activation()
  private let lock = NSLock()
  private var history: [NSRunningApplication] = []

  func start() {
    if let app = NSWorkspace.shared.frontmostApplication { remember(app) }
    NSWorkspace.shared.notificationCenter.addObserver(
      forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main
    ) { [weak self] note in
      if let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication {
        self?.remember(app)
      }
    }
  }

  private func remember(_ app: NSRunningApplication) {
    lock.lock()
    defer { lock.unlock() }
    history.removeAll { $0.processIdentifier == app.processIdentifier }
    history.insert(app, at: 0)
    if history.count > 12 { history.removeLast() }
  }

  func frontmost(excluding pids: Set<pid_t>) -> NSRunningApplication? {
    if let current = NSWorkspace.shared.frontmostApplication, !pids.contains(current.processIdentifier) {
      return current
    }
    lock.lock()
    defer { lock.unlock() }
    return history.first { !pids.contains($0.processIdentifier) && !$0.isTerminated }
  }
}

enum AX {
  static func value(_ element: AXUIElement, _ attribute: String) -> AnyObject? {
    var value: AnyObject?
    return AXUIElementCopyAttributeValue(element, attribute as CFString, &value) == .success ? value : nil
  }

  static func string(_ element: AXUIElement, _ attribute: String) -> String? {
    guard let text = value(element, attribute) as? String else { return nil }
    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
  }

  static func element(_ element: AXUIElement, _ attribute: String) -> AXUIElement? {
    guard let raw = value(element, attribute), CFGetTypeID(raw) == AXUIElementGetTypeID() else { return nil }
    return (raw as! AXUIElement)
  }

  static func children(_ element: AXUIElement) -> [AXUIElement] {
    (value(element, kAXChildrenAttribute) as? [AXUIElement]) ?? []
  }

  static func url(_ element: AXUIElement, _ attribute: String) -> String? {
    if let url = value(element, attribute) as? URL { return url.absoluteString }
    return string(element, attribute)
  }

  static func bool(_ element: AXUIElement, _ attribute: String) -> Bool {
    if let flag = value(element, attribute) as? Bool { return flag }
    if let number = value(element, attribute) as? NSNumber { return number.boolValue }
    return false
  }

  /// Cocoa coordinates (origin at the bottom-left of the main display).
  static func cocoaFrame(_ element: AXUIElement) -> CGRect? {
    guard let posRaw = value(element, kAXPositionAttribute),
      let sizeRaw = value(element, kAXSizeAttribute)
    else { return nil }
    var position = CGPoint.zero
    var size = CGSize.zero
    guard AXValueGetValue(posRaw as! AXValue, .cgPoint, &position),
      AXValueGetValue(sizeRaw as! AXValue, .cgSize, &size),
      size.width >= 4,
      size.height >= 4
    else { return nil }
    return CGRect(origin: position, size: size)
  }

  /// Quartz / Electron coordinates: origin at the top-left of the main display.
  static func quartz(_ cocoa: CGRect) -> [String: Double] {
    let height =
      NSScreen.screens.first(where: { $0.frame.origin == .zero })?.frame.height
      ?? NSScreen.main?.frame.height
      ?? 0
    return [
      "x": cocoa.minX,
      "y": height - cocoa.maxY,
      "width": cocoa.width,
      "height": cocoa.height,
    ]
  }

  /// A short name the pointer can show. Long field values are content, not labels.
  static func label(_ element: AXUIElement) -> String? {
    for attribute in [kAXTitleAttribute, kAXDescriptionAttribute, "AXHelp"] {
      if let text = string(element, attribute) { return text }
    }
    if let text = string(element, kAXValueAttribute), text.count <= 80 { return text }
    return nil
  }
}

/// Visible text from the focused window, read the way VoiceOver would: cheap,
/// exact, and with no pixels involved.
struct TextWalk {
  static let readable: Set<String> = ["AXStaticText", "AXTextArea", "AXTextField", "AXHeading", "AXCell"]
  /// Chrome around the content, not the content.
  static let skipped: Set<String> = ["AXMenuBar", "AXMenu", "AXToolbar", "AXScrollBar", "AXTabGroup"]

  let deadline: Date
  let maxChars: Int
  var lines: [String] = []
  var chars = 0
  var visited = 0
  var webURL: String?

  init(maxChars: Int, seconds: Double) {
    self.maxChars = maxChars
    deadline = Date().addingTimeInterval(seconds)
  }

  mutating func walk(_ element: AXUIElement, depth: Int = 0) {
    if depth > 60 || visited > 6000 || chars >= maxChars || Date() > deadline { return }
    visited += 1
    let role = AX.string(element, kAXRoleAttribute) ?? ""
    if TextWalk.skipped.contains(role) { return }
    if role == "AXWebArea", webURL == nil { webURL = AX.url(element, "AXURL") }
    if TextWalk.readable.contains(role), let text = AX.string(element, kAXValueAttribute) ?? AX.string(element, kAXTitleAttribute) {
      if lines.last != text {
        lines.append(text)
        chars += text.count + 1
      }
    }
    for child in AX.children(element) { walk(child, depth: depth + 1) }
  }
}

/// On-screen controls in the front window, for Guide pointing. Same budget as
/// the text walk: a stuck tree must not hang the helper.
struct FrameWalk {
  static let skipped: Set<String> = [
    "AXScrollBar", "AXSplitter", "AXHandle", "AXGrowArea", "AXBusyIndicator",
    "AXProgressIndicator", "AXLayoutArea", "AXLayoutItem", "AXUnknown",
  ]
  static let named: Set<String> = [
    "AXButton", "AXCheckBox", "AXRadioButton", "AXPopUpButton", "AXMenuButton",
    "AXLink", "AXTab", "AXTextField", "AXTextArea", "AXComboBox", "AXSearchField",
    "AXSlider", "AXIncrementor", "AXDisclosureTriangle", "AXMenuItem",
    "AXStaticText", "AXImage", "AXHeading", "AXColorWell", "AXSwitch",
    "AXCell", "AXRow", "AXGroup",
  ]

  let deadline: Date
  let maxFrames: Int
  var frames: [[String: Any]] = []
  var visited = 0

  init(maxFrames: Int, seconds: Double) {
    self.maxFrames = maxFrames
    deadline = Date().addingTimeInterval(seconds)
  }

  mutating func walk(_ element: AXUIElement, depth: Int = 0) {
    if depth > 60 || visited > 6000 || frames.count >= maxFrames || Date() > deadline { return }
    visited += 1
    if AX.bool(element, kAXHiddenAttribute) { return }
    let role = AX.string(element, kAXRoleAttribute) ?? ""
    if FrameWalk.skipped.contains(role) { return }
    if FrameWalk.named.contains(role), let label = AX.label(element), let cocoa = AX.cocoaFrame(element) {
      let frame = AX.quartz(cocoa)
      let duplicate = frames.contains { existing in
        (existing["role"] as? String) == role
          && (existing["label"] as? String) == label
          && abs(((existing["frame"] as? [String: Double])?["x"] ?? 0) - (frame["x"] ?? 0)) < 1
          && abs(((existing["frame"] as? [String: Double])?["y"] ?? 0) - (frame["y"] ?? 0)) < 1
      }
      if !duplicate {
        frames.append(["role": role, "label": label, "title": label, "frame": frame])
      }
    }
    for child in AX.children(element) { walk(child, depth: depth + 1) }
  }
}

enum Context {
  /// Password managers and the like are never read, whatever is asked.
  static func focused(_ params: [String: Any]) -> Result<Any, HelperError> {
    var excludedPids: Set<pid_t> = [getppid()]
    for pid in (params["excludePids"] as? [NSNumber]) ?? [] { excludedPids.insert(pid.int32Value) }
    let excludedApps = Set((params["excludeBundleIds"] as? [String]) ?? [])
    let maxChars = (params["maxChars"] as? NSNumber)?.intValue ?? 12_000

    guard let app = Activation.shared.frontmost(excluding: excludedPids) else {
      return .failure(HelperError("no_window", "No app is in front"))
    }
    let pid = app.processIdentifier
    var result: [String: Any] = [
      "app": json(app.localizedName),
      "bundleId": json(app.bundleIdentifier),
      "pid": Int(pid),
      "excluded": false,
      "axTrusted": AXIsProcessTrusted(),
    ]
    if let id = app.bundleIdentifier, excludedApps.contains(id) {
      result["excluded"] = true
      return .success(result)
    }

    let window = frontWindow(of: pid)
    result["windowId"] = json(window?.id)
    result["bounds"] = json(window?.bounds)

    var title = window?.title
    var url: String?
    var selected: String?
    var text = ""
    if AXIsProcessTrusted() {
      let appElement = AXUIElementCreateApplication(pid)
      AXUIElementSetMessagingTimeout(appElement, 1.0)
      // Chromium and Electron apps build their accessibility tree only on request.
      AXUIElementSetAttributeValue(appElement, "AXManualAccessibility" as CFString, kCFBooleanTrue)
      if let focusedWindow = AX.element(appElement, kAXFocusedWindowAttribute) ?? AX.element(appElement, kAXMainWindowAttribute) {
        title = AX.string(focusedWindow, kAXTitleAttribute) ?? title
        url = AX.url(focusedWindow, kAXDocumentAttribute)
        var walk = TextWalk(maxChars: maxChars, seconds: 1.5)
        walk.walk(focusedWindow)
        text = String(walk.lines.joined(separator: "\n").prefix(maxChars))
        url = walk.webURL ?? url
      }
      if let focusedElement = AX.element(appElement, kAXFocusedUIElementAttribute) {
        selected = AX.string(focusedElement, kAXSelectedTextAttribute)
      }
    }
    result["title"] = json(title)
    result["url"] = json(url)
    result["selectedText"] = json(selected)
    result["text"] = text
    result["source"] = text.isEmpty ? "none" : "ax"
    return .success(result)
  }

  /// Roles, labels and frames of controls in the front window. Never clicks.
  static func frames(_ params: [String: Any]) -> Result<Any, HelperError> {
    var excludedPids: Set<pid_t> = [getppid()]
    for pid in (params["excludePids"] as? [NSNumber]) ?? [] { excludedPids.insert(pid.int32Value) }
    let excludedApps = Set((params["excludeBundleIds"] as? [String]) ?? [])
    let maxFrames = (params["maxFrames"] as? NSNumber)?.intValue ?? 200

    guard let app = Activation.shared.frontmost(excluding: excludedPids) else {
      return .failure(HelperError("no_window", "No app is in front"))
    }
    let pid = app.processIdentifier
    var result: [String: Any] = [
      "app": json(app.localizedName),
      "bundleId": json(app.bundleIdentifier),
      "pid": Int(pid),
      "excluded": false,
      "axTrusted": AXIsProcessTrusted(),
      "quiet": false,
      "frames": [] as [[String: Any]],
    ]
    if let id = app.bundleIdentifier, excludedApps.contains(id) {
      result["excluded"] = true
      return .success(result)
    }
    // Full-screen presentations keep the pointer and the AX walk off the display.
    if SystemState.fullscreenApp() != nil {
      result["quiet"] = true
      return .success(result)
    }

    let window = frontWindow(of: pid)
    result["windowId"] = json(window?.id)
    result["bounds"] = json(window?.bounds)
    var title = window?.title
    if AXIsProcessTrusted() {
      let appElement = AXUIElementCreateApplication(pid)
      AXUIElementSetMessagingTimeout(appElement, 1.0)
      AXUIElementSetAttributeValue(appElement, "AXManualAccessibility" as CFString, kCFBooleanTrue)
      if let focusedWindow = AX.element(appElement, kAXFocusedWindowAttribute) ?? AX.element(appElement, kAXMainWindowAttribute) {
        title = AX.string(focusedWindow, kAXTitleAttribute) ?? title
        var walk = FrameWalk(maxFrames: maxFrames, seconds: 1.5)
        walk.walk(focusedWindow)
        result["frames"] = walk.frames
      }
    }
    result["title"] = json(title)
    return .success(result)
  }

  struct Window {
    let id: Int
    let title: String?
    let bounds: [String: Double]
  }

  /// The app's frontmost normal window. Titles here need Screen Recording;
  /// Accessibility supplies them otherwise.
  static func frontWindow(of pid: pid_t) -> Window? {
    guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
      return nil
    }
    for info in list {
      guard (info[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value == pid,
        (info[kCGWindowLayer as String] as? NSNumber)?.intValue == 0,
        let id = (info[kCGWindowNumber as String] as? NSNumber)?.intValue
      else { continue }
      let rect = info[kCGWindowBounds as String] as? [String: Double] ?? [:]
      if (rect["Width"] ?? 0) < 50 || (rect["Height"] ?? 0) < 50 { continue }
      let name = (info[kCGWindowName as String] as? String).flatMap { $0.isEmpty ? nil : $0 }
      return Window(
        id: id,
        title: name,
        bounds: ["x": rect["X"] ?? 0, "y": rect["Y"] ?? 0, "width": rect["Width"] ?? 0, "height": rect["Height"] ?? 0]
      )
    }
    return nil
  }
}
