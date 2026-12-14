import CryptoKit
import ExpoModulesCore
import Foundation
import Security

public final class PrivateJournalModule: Module {
  private enum JournalError: Error {
    case invalidFile, missingKey, keychain(OSStatus), backupExclusionFailed
  }

  private let lock = NSLock()
  private let fileVersion: UInt8 = 1

  public func definition() -> ModuleDefinition {
    Name("SatsangPrivateJournal")

    AsyncFunction("read") { () -> String? in
      try self.withJournalLock {
        let file = try self.journalFile()
        guard let sealed = try self.readSealed(file) else { return nil }
        let plain = try self.decrypt(sealed, key: self.journalKey(create: false))
        guard let text = String(data: plain, encoding: .utf8) else { throw JournalError.invalidFile }
        return text
      }
    }

    AsyncFunction("write") { (document: String) in
      try self.withJournalLock {
        let file = try self.journalFile()
        let previous = try self.readSealed(file)
        let key = try self.journalKey(create: previous == nil)
        // Authenticate the existing journal before replacing it.
        if let previous { _ = try self.decrypt(previous, key: key) }
        let sealed = try AES.GCM.seal(Data(document.utf8), using: key)
        guard let combined = sealed.combined else { throw JournalError.invalidFile }
        try (Data([self.fileVersion]) + combined).write(to: file, options: [.atomic, .completeFileProtection])
      }
    }
  }

  private func withJournalLock<T>(_ operation: () throws -> T) rethrows -> T {
    lock.lock()
    defer { lock.unlock() }
    return try operation()
  }

  private func journalFile() throws -> URL {
    let manager = FileManager.default
    var directory = try manager.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                    appropriateFor: nil, create: true)
      .appendingPathComponent("SatsangPrivateJournal", isDirectory: true)
    try manager.createDirectory(at: directory, withIntermediateDirectories: true)
    var flags = URLResourceValues()
    flags.isExcludedFromBackup = true
    try directory.setResourceValues(flags)
    guard try directory.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true else {
      throw JournalError.backupExclusionFailed
    }
    return directory.appendingPathComponent("journal.v1")
  }

  private func readSealed(_ file: URL) throws -> Data? {
    do {
      return try Data(contentsOf: file)
    } catch let error as CocoaError where error.code == .fileReadNoSuchFile || error.code == .fileNoSuchFile {
      return nil
    }
  }

  private func decrypt(_ data: Data, key: SymmetricKey) throws -> Data {
    guard data.first == fileVersion else { throw JournalError.invalidFile }
    let box = try AES.GCM.SealedBox(combined: data.dropFirst())
    return try AES.GCM.open(box, using: key)
  }

  private func journalKey(create: Bool) throws -> SymmetricKey {
    let identity: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "org.satsang.private-journal",
      kSecAttrAccount as String: "aes-key.v1",
      kSecAttrSynchronizable as String: false,
    ]
    var query = identity
    query[kSecReturnData as String] = true
    var item: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &item)
    if status == errSecSuccess {
      guard let data = item as? Data, data.count == 32 else { throw JournalError.missingKey }
      return SymmetricKey(data: data)
    }
    guard status == errSecItemNotFound else { throw JournalError.keychain(status) }
    guard create else { throw JournalError.missingKey }

    let key = SymmetricKey(size: .bits256)
    var attributes = identity
    attributes[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    attributes[kSecValueData as String] = key.withUnsafeBytes { Data($0) }
    let saved = SecItemAdd(attributes as CFDictionary, nil)
    guard saved == errSecSuccess else { throw JournalError.keychain(saved) }
    return key
  }
}
