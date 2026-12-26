import Foundation

/// Why the native side could not answer.
struct WebViewSnapshotError: Error {
  let code: String
  let message: String
  let details: Int?
}
