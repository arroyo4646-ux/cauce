import Foundation

/// Errors surfaced by `CauceAPI`, already worded in Spanish for direct display.
enum CauceAPIError: LocalizedError, Equatable {
    case invalidURL
    case unauthorized
    case server(String)
    case decoding
    case transport(String)
    case timeout
    case health(String)

    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "La dirección del bridge no es válida. Usa algo como http://192.168.1.42:8787."
        case .unauthorized:
            return "El token de acceso no es válido. Revisa el valor de CAUCE_TOKEN en el bridge."
        case .server(let message):
            return message
        case .decoding:
            return "El bridge devolvió una respuesta inesperada."
        case .transport(let message):
            return message
        case .timeout:
            return "El bridge tardó demasiado en responder. Comprueba que siga encendido y en la misma red."
        case .health(let message):
            return message
        }
    }
}

private struct CauceAPIErrorPayload: Decodable {
    let error: String?
}

/// Thin async client for the Cauce bridge (`docs/API.md`). No third-party dependencies.
struct CauceAPI {
    private static let connectionMessage = "No se pudo conectar con el bridge. Comprueba que esté encendido y en la misma red."

    /// Percent-encodes a single path segment (session ids), keeping unreserved characters intact.
    private static let pathSegmentAllowed: CharacterSet = {
        var set = CharacterSet.urlPathAllowed
        set.remove(charactersIn: "/;?#%")
        return set
    }()

    // MARK: - Public endpoints

    /// Trims, adds `http://` when no scheme is present and validates the result.
    /// Accepts `localhost:8787`, `192.168.1.42:8787`, `cauce.local:8787`, `https://…`.
    static func normalizeBaseURL(_ raw: String) -> URL? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        guard trimmed.rangeOfCharacter(from: .whitespacesAndNewlines) == nil else { return nil }

        let hasScheme = trimmed.range(of: "^[A-Za-z][A-Za-z0-9+.-]*://", options: .regularExpression) != nil
        let candidate = hasScheme ? trimmed : "http://" + trimmed
        guard var components = URLComponents(string: candidate) else { return nil }
        guard let scheme = components.scheme?.lowercased(), scheme == "http" || scheme == "https" else { return nil }
        guard let host = components.host, !host.isEmpty else { return nil }
        components.scheme = scheme
        components.query = nil
        components.fragment = nil

        var path = components.path
        while path.hasSuffix("/") {
            path.removeLast()
        }
        components.path = path
        return components.url
    }

    /// `GET /api/health` (public, 10 s timeout). Throws `.health` when the bridge is up but
    /// cannot read the OpenCode database.
    static func health(baseURL: URL, token: String? = nil) async throws -> HealthResponse {
        let response: HealthResponse = try await get(
            HealthResponse.self,
            baseURL: baseURL,
            rawPath: "/api/health",
            token: token,
            timeout: 10
        )
        if !response.ok {
            let message = trimmed(response.error)
            throw CauceAPIError.health(message ?? "El bridge está encendido, pero no pudo leer la base de datos de OpenCode.")
        }
        if !response.opencode.connected {
            let message = trimmed(response.error)
            throw CauceAPIError.health(message ?? "El bridge no encuentra la base de datos de OpenCode. Comprueba que OpenCode se haya ejecutado en ese equipo.")
        }
        return response
    }

    /// `GET /api/system` (12 s timeout). Host observability of the machine running the bridge.
    static func fetchSystemInfo(baseURL: URL, token: String? = nil) async throws -> SystemInfo {
        try await get(
            SystemInfo.self,
            baseURL: baseURL,
            rawPath: "/api/system",
            token: token,
            timeout: 12
        )
    }

    /// `GET /api/snapshot?range=&tz=` (20 s timeout).
    static func snapshot(
        baseURL: URL,
        token: String? = nil,
        range: SnapshotRange,
        timezone: String = TimeZone.current.identifier
    ) async throws -> Snapshot {
        let query = [
            URLQueryItem(name: "range", value: range.rawValue),
            URLQueryItem(name: "tz", value: timezone)
        ]
        return try await get(
            Snapshot.self,
            baseURL: baseURL,
            rawPath: "/api/snapshot",
            queryItems: query,
            token: token,
            timeout: 20
        )
    }

    /// `GET /api/sessions/:id` (20 s timeout, id percent-encoded as one path segment).
    static func sessionDetail(baseURL: URL, token: String? = nil, id: String) async throws -> SessionDetail {
        let encoded = id.addingPercentEncoding(withAllowedCharacters: pathSegmentAllowed) ?? id
        return try await get(
            SessionDetail.self,
            baseURL: baseURL,
            rawPath: "/api/sessions/" + encoded,
            token: token,
            timeout: 20
        )
    }

    /// Health round trip in milliseconds, or nil when the bridge cannot be reached.
    static func pingLatencyMs(baseURL: URL, token: String? = nil) async -> Int? {
        let start = Date()
        do {
            _ = try await health(baseURL: baseURL, token: token)
            return Int(max(0, Date().timeIntervalSince(start) * 1000))
        } catch {
            return nil
        }
    }

    // MARK: - Internals

    private static func trimmed(_ value: String?) -> String? {
        guard let value else { return nil }
        let text = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return text.isEmpty ? nil : text
    }

    private static func makeURL(baseURL: URL, rawPath: String, queryItems: [URLQueryItem]) throws -> URL {
        guard var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false) else {
            throw CauceAPIError.invalidURL
        }
        var basePath = components.percentEncodedPath
        while basePath.hasSuffix("/") {
            basePath.removeLast()
        }
        components.percentEncodedPath = basePath + rawPath
        if !queryItems.isEmpty {
            components.queryItems = queryItems
        }
        guard let url = components.url else { throw CauceAPIError.invalidURL }
        return url
    }

    private static func mapURLError(_ error: URLError) -> CauceAPIError {
        switch error.code {
        case .timedOut:
            return .timeout
        case .badURL, .unsupportedURL:
            return .invalidURL
        default:
            // cannotConnectToHost, networkConnectionLost, cannotFindHost, dnsLookupFailed,
            // notConnectedToInternet and friends all mean the same thing to the user.
            return .transport(connectionMessage)
        }
    }

    private static func get<T: Decodable>(
        _ type: T.Type,
        baseURL: URL,
        rawPath: String,
        queryItems: [URLQueryItem] = [],
        token: String?,
        timeout: TimeInterval
    ) async throws -> T {
        let url = try makeURL(baseURL: baseURL, rawPath: rawPath, queryItems: queryItems)
        var request = URLRequest(url: url)
        request.httpMethod = "GET"
        request.timeoutInterval = timeout
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token = trimmed(token) {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = timeout
        configuration.timeoutIntervalForResource = timeout
        configuration.waitsForConnectivity = false
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.urlCache = nil
        configuration.httpShouldSetCookies = false
        configuration.httpCookieAcceptPolicy = .never
        let session = URLSession(configuration: configuration)
        defer { session.finishTasksAndInvalidate() }

        let result: (data: Data, response: URLResponse)
        do {
            result = try await session.data(for: request)
        } catch is CancellationError {
            throw CancellationError()
        } catch let urlError as URLError {
            if urlError.code == .cancelled {
                throw CancellationError()
            }
            throw mapURLError(urlError)
        } catch {
            throw CauceAPIError.transport(connectionMessage)
        }

        let data = result.data
        let response = result.response
        guard let http = response as? HTTPURLResponse else {
            throw CauceAPIError.transport(connectionMessage)
        }
        if http.statusCode == 401 {
            throw CauceAPIError.unauthorized
        }
        guard (200...299).contains(http.statusCode) else {
            if let payload = try? JSONDecoder().decode(CauceAPIErrorPayload.self, from: data),
               let message = trimmed(payload.error) {
                throw CauceAPIError.server(message)
            }
            throw CauceAPIError.server("El bridge respondió \(http.statusCode).")
        }

        do {
            return try JSONDecoder().decode(T.self, from: data)
        } catch {
            throw CauceAPIError.decoding
        }
    }
}
