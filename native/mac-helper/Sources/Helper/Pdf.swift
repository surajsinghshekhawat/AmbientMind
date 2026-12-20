import Foundation
import PDFKit

enum PdfText {
  static func extract(_ params: [String: Any]) -> Result<Any, HelperError> {
    guard let path = params["path"] as? String, !path.isEmpty else {
      return .failure(HelperError("bad_request", "path is required"))
    }
    guard path.hasPrefix("/"), !path.contains("\0") else {
      return .failure(HelperError("bad_request", "path must be an absolute file path"))
    }
    let url = URL(fileURLWithPath: path)
    var isDir: ObjCBool = false
    guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isDir), !isDir.boolValue else {
      return .failure(HelperError("not_found", "No PDF at that path"))
    }
    guard let document = PDFDocument(url: url) else {
      return .failure(HelperError("unsupported", "That file is not a readable PDF"))
    }
    var pages: [String] = []
    for index in 0..<document.pageCount {
      pages.append(document.page(at: index)?.string ?? "")
    }
    let text = pages.joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
    return .success(["text": text, "pages": document.pageCount])
  }
}
