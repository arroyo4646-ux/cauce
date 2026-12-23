import Foundation
import Security

/// Minimal Keychain wrapper for the bridge bearer token.
///
/// Service `dev.cauce.app`, account `bridge-token`. Every call fails soft: a Keychain
/// error simply means "no token", never a crash or a blocked connection.
enum KeychainStore {
    static let service = "dev.cauce.app"
    static let account = "bridge-token"

    private static var baseQuery: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
    }

    /// Stores (or replaces) the token. Empty strings delete the stored token instead.
    @discardableResult
    static func save(_ value: String) -> Bool {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            return delete()
        }
        guard let data = trimmed.data(using: .utf8) else { return false }
        // Delete-then-add keeps the operation idempotent and avoids attribute-update edge cases.
        SecItemDelete(baseQuery as CFDictionary)
        var query = baseQuery
        query[kSecValueData as String] = data
        query[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        let status = SecItemAdd(query as CFDictionary, nil)
        return status == errSecSuccess
    }

    /// Returns the stored token, or nil when absent or unreadable.
    static func read() -> String? {
        var query = baseQuery
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        guard status == errSecSuccess, let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    /// Removes the stored token. Missing items count as success.
    @discardableResult
    static func delete() -> Bool {
        let status = SecItemDelete(baseQuery as CFDictionary)
        return status == errSecSuccess || status == errSecItemNotFound
    }
}
