import SwiftUI
import UIKit

/// The brand mark alone on the app's canvas: what the app shows while it
/// opens, and what covers it in the app switcher.
struct BrandCover: View {
    var body: some View {
        Image("BrandMark")
            .resizable()
            .aspectRatio(contentMode: .fit)
            .frame(width: 49, height: 56)
            .shadow(color: Color.spocoiBrand.opacity(0.45), radius: 20)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .spocoiCanvas()
    }
}

/// Hides the conversation whenever the app is not in front, so the app
/// switcher's snapshot shows the logo instead of what was written.
///
/// A window of its own rather than an overlay on the root view: sheets
/// (the list of conversations, for one) are drawn above the root view and
/// an overlay would leave them readable.
@MainActor
enum PrivacyCover {
    private static var window: UIWindow?

    static func setVisible(_ visible: Bool) {
        guard visible else {
            window?.isHidden = true
            window = nil
            return
        }
        guard window == nil,
              let scene = UIApplication.shared.connectedScenes
                .compactMap({ $0 as? UIWindowScene })
                .first
        else { return }

        let cover = UIWindow(windowScene: scene)
        cover.windowLevel = .alert + 1
        cover.isUserInteractionEnabled = false
        // The app's own light/dark choice, which a separate window would
        // not otherwise inherit.
        let mode = AppearanceMode(rawValue: UserDefaults.standard.string(forKey: AppearanceMode.storageKey) ?? "") ?? .system
        switch mode {
        case .system: cover.overrideUserInterfaceStyle = .unspecified
        case .light: cover.overrideUserInterfaceStyle = .light
        case .dark: cover.overrideUserInterfaceStyle = .dark
        }
        cover.rootViewController = UIHostingController(rootView: BrandCover())
        cover.isHidden = false
        window = cover
    }
}
