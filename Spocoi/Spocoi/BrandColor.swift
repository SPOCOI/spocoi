import SwiftUI
import UIKit

private extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: alpha
        )
    }
}

private func adaptive(_ light: UIColor, _ dark: UIColor) -> Color {
    Color(UIColor { $0.userInterfaceStyle == .dark ? dark : light })
}

/// Brandbook palette. Yellow is the moon's light, so it's spent on the moon
/// and on the one primary action per screen — everything else stays in the
/// navy/near-white pair the brandbook defines for light and dark themes.
extension Color {
    static let spocoiBrand = Color(UIColor(hex: 0xFFC700))
    static let spocoiBrandSecondary = Color(UIColor(hex: 0xFDE882))
    static let spocoiBrandTertiary = Color(UIColor(hex: 0xFFFABF))

    /// Text and icons: navy on light, near-white on dark (brandbook pair).
    static let spocoiInk = adaptive(UIColor(hex: 0x202836), UIColor(hex: 0xFAFAFC))
    /// Text on a yellow fill — always navy, in both themes.
    static let spocoiOnBrand = Color(UIColor(hex: 0x202836))
    static let spocoiMuted = adaptive(UIColor(hex: 0x202836, alpha: 0.58), UIColor(hex: 0xFAFAFC, alpha: 0.6))

    static let spocoiCanvas = adaptive(UIColor(hex: 0xFAFAFC), UIColor(hex: 0x10151F))
    static let spocoiSurface = adaptive(UIColor(hex: 0xFFFFFF), UIColor(hex: 0x1A2130))
    static let spocoiHairline = adaptive(UIColor(hex: 0x202836, alpha: 0.09), UIColor(hex: 0xFAFAFC, alpha: 0.1))
    /// What you wrote, in the chat: a pale moonlit yellow rather than the
    /// full brand yellow, which stays with the moon and the send button.
    static let spocoiUserBubble = adaptive(UIColor(hex: 0xFFF1B0), UIColor(hex: 0x443F29))
    static let spocoiOnUserBubble = adaptive(UIColor(hex: 0x202836), UIColor(hex: 0xFAFAFC))

    /// The chat backdrops: quiet enough that text reads over all of them.
    static let spocoiBackdropStar = adaptive(UIColor(hex: 0x202836), UIColor(hex: 0xFAFAFC))
    static let spocoiBackdropHillFar = adaptive(UIColor(hex: 0xEDF0F6), UIColor(hex: 0x182031))
    static let spocoiBackdropHillNear = adaptive(UIColor(hex: 0xE2E6EF), UIColor(hex: 0x1F2739))
    static let spocoiBackdropDawn = adaptive(UIColor(hex: 0xFFE7AE), UIColor(hex: 0x3B2E2A))
    static let spocoiBackdropDusk = adaptive(UIColor(hex: 0xDDD9F3), UIColor(hex: 0x2B2547))
    static let spocoiBackdropPaper = adaptive(UIColor(hex: 0xF7F1E3), UIColor(hex: 0x17181D))

    /// Yellow has too little contrast on a white tab bar, so controls tint
    /// navy in light and yellow in dark.
    static let spocoiTint = adaptive(UIColor(hex: 0x202836), UIColor(hex: 0xFFC700))

    /// The night sky behind the moon — dark in both themes.
    static let spocoiNightTop = Color(UIColor(hex: 0x2A3550))
    static let spocoiNightBottom = Color(UIColor(hex: 0x141925))
    /// The moon's unlit side: a touch lighter than the sky, like earthshine.
    static let spocoiMoonShade = Color(UIColor(hex: 0x323E5C))
    /// The moon's surface: lighter where the light lands, deeper at the
    /// limb, with faint darker seas so it reads as a body, not a sticker.
    static let spocoiMoonLight = Color(UIColor(hex: 0xFFE895))
    static let spocoiMoonDeep = Color(UIColor(hex: 0xEFAF00))
    static let spocoiMoonSea = Color(UIColor(hex: 0xB07200))

    /// Hills under the night sky, far to near.
    static let spocoiHillFar = Color(UIColor(hex: 0x232C44))
    static let spocoiHillMid = Color(UIColor(hex: 0x1A2134))
    static let spocoiHouse = Color(UIColor(hex: 0x0E121C))
}
