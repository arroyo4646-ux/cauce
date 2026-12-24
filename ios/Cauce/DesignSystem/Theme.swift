import CoreText
import SwiftUI
import UIKit

// MARK: - Colour plumbing

/// sRGB colour from a 0xRRGGBB literal.
private func cauceHexColor(_ hex: UInt32, alpha: CGFloat = 1) -> UIColor {
    let red = CGFloat((hex >> 16) & 0xFF) / 255
    let green = CGFloat((hex >> 8) & 0xFF) / 255
    let blue = CGFloat(hex & 0xFF) / 255
    return UIColor(red: red, green: green, blue: blue, alpha: alpha)
}

/// Blends two translucent sRGB layers (premultiplied alpha) into a single colour.
private func cauceBlend(_ first: (hex: UInt32, alpha: CGFloat), _ second: (hex: UInt32, alpha: CGFloat)) -> UIColor {
    let alpha = first.alpha + second.alpha
    guard alpha > 0 else { return .clear }
    let a = cauceHexColor(first.hex)
    let b = cauceHexColor(second.hex)
    var ar: CGFloat = 0, ag: CGFloat = 0, ab: CGFloat = 0, aa: CGFloat = 0
    var br: CGFloat = 0, bg: CGFloat = 0, bb: CGFloat = 0, ba: CGFloat = 0
    a.getRed(&ar, green: &ag, blue: &ab, alpha: &aa)
    b.getRed(&br, green: &bg, blue: &bb, alpha: &ba)
    let red = (ar * first.alpha + br * second.alpha) / alpha
    let green = (ag * first.alpha + bg * second.alpha) / alpha
    let blue = (ab * first.alpha + bb * second.alpha) / alpha
    return UIColor(red: red, green: green, blue: blue, alpha: alpha)
}

private func cauceDynamic(light: UIColor, dark: UIColor) -> Color {
    Color(uiColor: UIColor { traits in
        traits.userInterfaceStyle == .dark ? dark : light
    })
}

private func cauceDynamic(
    light: UInt32,
    dark: UInt32,
    lightAlpha: CGFloat = 1,
    darkAlpha: CGFloat = 1
) -> Color {
    cauceDynamic(
        light: cauceHexColor(light, alpha: lightAlpha),
        dark: cauceHexColor(dark, alpha: darkAlpha)
    )
}

/// Dynamic colour tokens from DESIGN.md. Dark values are "Marea" (night estuary);
/// light values are "Amanecer" (sea mist and coral dawn).
extension Color {
    // Ground
    static let cauceBackdropTop = cauceDynamic(light: 0xF7FBF7, dark: 0x03161C)
    static let cauceBackdropMid = cauceDynamic(light: 0xDCEFEB, dark: 0x062A33)
    static let cauceBackdropBottom = cauceDynamic(light: 0xE8F1EA, dark: 0x031015)
    static let cauceBackdropGlow = cauceDynamic(light: 0xC7E8E1, dark: 0x0B3C44)

    // Text
    static let cauceInk = cauceDynamic(light: 0x0B2A30, dark: 0xF4FBF7)
    static let cauceMuted = cauceDynamic(light: 0x4E6E73, dark: 0xA6C4C6)
    // Light values are tuned for WCAG AA on white/mist glass (>= 4.5:1 for small text).
    static let cauceFaint = cauceDynamic(light: 0x5C7476, dark: 0x76989B)

    // Hairline: white 10% (dark) / ink 10% (light)
    static let cauceLine = cauceDynamic(
        light: cauceHexColor(0x0B2A30, alpha: 0.10),
        dark: cauceHexColor(0xFFFFFF, alpha: 0.10)
    )

    // Signal & water
    static let cauceCoral = cauceDynamic(light: 0xC24122, dark: 0xFF6B47)
    static let cauceCoralSoft = cauceDynamic(
        light: cauceHexColor(0xC24122, alpha: 0.14),
        dark: cauceHexColor(0xFF6B47, alpha: 0.22)
    )
    static let cauceAqua = cauceDynamic(light: 0x0B7D74, dark: 0x63E6D4)
    static let cauceAquaSoft = cauceDynamic(
        light: cauceHexColor(0x0B7D74, alpha: 0.14),
        dark: cauceHexColor(0x63E6D4, alpha: 0.18)
    )
    static let cauceTeal = cauceDynamic(light: 0x1F7F79, dark: 0x1E8C86)
    static let cauceTealSoft = cauceDynamic(
        light: cauceHexColor(0x1F7F79, alpha: 0.18),
        dark: cauceHexColor(0x1E8C86, alpha: 0.30)
    )
    static let cauceAmber = cauceDynamic(light: 0x8A5D0E, dark: 0xF6C56A)
    static let cauceAmberSoft = cauceDynamic(
        light: cauceHexColor(0x8A5D0E, alpha: 0.16),
        dark: cauceHexColor(0xF6C56A, alpha: 0.20)
    )
    static let cauceSky = cauceDynamic(light: 0x356F85, dark: 0x9DD7EC)

    // Glass: dark = coral 6% + teal 4%, light = white 35% + aqua 6%
    static let cauceGlassTint = cauceDynamic(
        light: cauceBlend((hex: 0xFFFFFF, alpha: 0.35), (hex: 0x63E6D4, alpha: 0.06)),
        dark: cauceBlend((hex: 0xFF6B47, alpha: 0.06), (hex: 0x1E8C86, alpha: 0.04))
    )
    /// Opaque-ish panel fill used when Reduce Transparency is on.
    static let cauceGlassFill = cauceDynamic(
        light: cauceHexColor(0xFFFFFF, alpha: 0.84),
        dark: cauceHexColor(0x0B2C34, alpha: 0.86)
    )
    /// Subtle inset fill for data modules inside a glass panel (ink 5–7%).
    static let caucePanelFill = cauceDynamic(
        light: cauceHexColor(0x0B2A30, alpha: 0.055),
        dark: cauceHexColor(0xF4FBF7, alpha: 0.065)
    )

    // Semantic
    static let caucePositive = cauceDynamic(light: 0x0B7D74, dark: 0x63E6D4)
    static let cauceNegative = cauceDynamic(light: 0xB83A1C, dark: 0xFF6B47)
    /// Text/icon colour placed on top of the coral accent: white on Amanecer, ink on Marea.
    static let cauceOnAccent = cauceDynamic(light: 0xFFFFFF, dark: 0x0B2A30)

    // Data aliases (single source of truth for token colours)
    static let cauceTokenCache: Color = .cauceTeal
    static let cauceTokenInput: Color = .cauceAqua
    static let cauceTokenOutput: Color = .cauceCoral
    static let cauceTokenReasoning: Color = .cauceAmber
    static let cauceTokenCacheWrite: Color = .cauceSky
}

// MARK: - Gradients

enum CauceMetrics {
    /// Simple vertical fallback ground (OceanBackdrop is the real thing).
    static let backdropGradient = LinearGradient(
        colors: [Color.cauceBackdropTop, Color.cauceBackdropMid, Color.cauceBackdropBottom],
        startPoint: .top,
        endPoint: .bottom
    )

    /// Warm signal gradient for the brand bead and accent moments.
    static let coralGradient = LinearGradient(
        colors: [Color.cauceCoral, Color.cauceAmber],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    /// Cool water gradient for brand currents and positive flows.
    static let currentGradient = LinearGradient(
        colors: [Color.cauceAqua, Color.cauceTeal],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    /// Range-tinted gradient accent (today = coral, longer windows = water tones).
    static func cauceGradient(for range: SnapshotRange) -> LinearGradient {
        let colors: [Color]
        switch range {
        case .today: colors = [.cauceCoral, .cauceAmber]
        case .sevenDays: colors = [.cauceAqua, .cauceTeal]
        case .thirtyDays: colors = [.cauceTeal, .cauceSky]
        case .all: colors = [.cauceSky, .cauceAqua]
        }
        return LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

// MARK: - Typography

extension Font {
    /// Rounded display face at a custom base size, scaled with Dynamic Type relative to `style`.
    /// Prefer `.cauceRounded` for ordinary text and keep this for oversized brand figures.
    static func cauceDisplay(
        _ size: CGFloat,
        relativeTo style: Font.TextStyle = .largeTitle,
        weight: Font.Weight = .bold
    ) -> Font {
        let base = UIFont.systemFont(ofSize: size, weight: UIFont.Weight.from(weight))
        let rounded: UIFont
        if let descriptor = base.fontDescriptor.withDesign(.rounded) {
            rounded = UIFont(descriptor: descriptor, size: size)
        } else {
            rounded = base
        }
        let metrics = UIFontMetrics(forTextStyle: style.uiTextStyle)
        let scaled = metrics.scaledFont(for: rounded)
        // UIFont is toll-free bridged to CTFont, which is the documented input of Font.init(_:).
        return Font(scaled as CTFont)
    }

    /// SF Rounded tied to a system text style: `.font(.cauceRounded(.title3, weight: .bold))`.
    static func cauceRounded(_ style: Font.TextStyle, weight: Font.Weight = .semibold) -> Font {
        .system(style, design: .rounded, weight: weight)
    }

    /// SF Pro tied to a system text style: `.font(.cauceBody(.subheadline))`.
    static func cauceBody(_ style: Font.TextStyle = .body, weight: Font.Weight = .regular) -> Font {
        .system(style, design: .default, weight: weight)
    }
}

private extension UIFont.Weight {
    static func from(_ weight: Font.Weight) -> UIFont.Weight {
        switch weight {
        case .ultraLight: return .ultraLight
        case .thin: return .thin
        case .light: return .light
        case .medium: return .medium
        case .semibold: return .semibold
        case .bold: return .bold
        case .heavy: return .heavy
        case .black: return .black
        default: return .regular
        }
    }
}

private extension Font.TextStyle {
    var uiTextStyle: UIFont.TextStyle {
        switch self {
        case .largeTitle: return .largeTitle
        case .title: return .title1
        case .title2: return .title2
        case .title3: return .title3
        case .headline: return .headline
        case .subheadline: return .subheadline
        case .body: return .body
        case .callout: return .callout
        case .footnote: return .footnote
        case .caption: return .caption1
        case .caption2: return .caption2
        default: return .body
        }
    }
}

// MARK: - Motion

extension Animation {
    /// Primary spring for continuity (phase changes, hero moments).
    static let cauceSpring: Animation = .snappy(duration: 0.45, extraBounce: 0.06)
    /// Quick, quiet feedback for controls and value changes.
    static let cauceSoft: Animation = .snappy(duration: 0.26, extraBounce: 0.02)
    /// Pure opacity crossfade used when Reduce Motion is on.
    static let cauceFade: Animation = .easeOut(duration: 0.2)
}
