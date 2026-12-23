import SwiftUI

/// SF Symbol + tint mapping for OpenCode tool identifiers.
/// Colour is category-coded (never the sole carrier of meaning; names and rates are written).
enum SessionToolVisual {
    static func systemImage(for name: String) -> String {
        let key = name.lowercased()
        if key.contains("shell") || key.contains("bash") || key.contains("terminal") {
            return "terminal"
        }
        if key.contains("web") || key.contains("fetch") {
            return "globe"
        }
        if key.contains("subagent") || key.contains("task") || key.contains("agent") {
            return "point.3.connected.trianglepath.dotted"
        }
        if key.contains("grep") || key.contains("glob") || key.contains("search") || key.contains("find") {
            return "magnifyingglass"
        }
        if key.contains("execute") || key.contains("code") {
            return "chevron.left.forwardslash.chevron.right"
        }
        if key.contains("read") {
            return "doc.text"
        }
        if key.contains("write") || key.contains("edit") || key.contains("patch") {
            return "square.and.pencil"
        }
        if key.contains("list") {
            return "list.bullet"
        }
        if key.contains("skill") {
            return "sparkles"
        }
        if key.contains("question") {
            return "questionmark.bubble"
        }
        return "wrench.and.screwdriver"
    }

    static func tint(for name: String) -> Color {
        let key = name.lowercased()
        if key.contains("shell") || key.contains("execute") || key.contains("bash") {
            return .cauceCoral
        }
        if key.contains("web") || key.contains("fetch") {
            return .cauceSky
        }
        if key.contains("subagent") || key.contains("task") || key.contains("agent") {
            return .cauceAmber
        }
        return .cauceAqua
    }
}

/// Human-readable finish reasons for a step ("finish" in the API contract).
enum SessionStepVisual {
    static func finishLabel(_ finish: String) -> String {
        switch finish.lowercased() {
        case "tool-calls", "tool_calls", "toolcalls":
            return "Llamó herramientas"
        case "stop":
            return "Terminó"
        case "error":
            return "Error"
        case "length":
            return "Límite de longitud"
        case "content-filter", "content_filter":
            return "Filtro de contenido"
        default:
            return "Sin datos"
        }
    }

    static func finishColor(_ finish: String) -> Color {
        switch finish.lowercased() {
        case "error":
            return .cauceCoral
        case "stop":
            return .cauceAqua
        case "length":
            return .cauceAmber
        default:
            return .cauceMuted
        }
    }
}
