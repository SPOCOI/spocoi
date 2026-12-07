import SwiftUI

/// The language the app's own screens are written in: Romanian, English,
/// French, German or Italian.
///
/// It starts from what iOS picked for the app (the phone's language, or the
/// per-app choice under Settings → spocoi → Language). The picker in the
/// Account tab writes that same per-app preference, so both places always
/// show the same answer.
@Observable
final class LanguageStore {
    static let shared = LanguageStore()
    static let supported = ["ro", "en", "fr", "de", "it"]

    private(set) var code: String

    private init() {
        // The first of the phone's languages that the app speaks. If none
        // is, English rather than Romanian: the same choice the website
        // makes for a browser in a language it does not have.
        let wanted = Locale.preferredLanguages.map { String($0.prefix(2)).lowercased() }
        code = wanted.first { Self.supported.contains($0) } ?? "en"
    }

    /// Dates and numbers follow the screen's language, not the phone's.
    var locale: Locale {
        switch code {
        case "en": Locale(identifier: "en_GB")
        case "fr": Locale(identifier: "fr_FR")
        case "de": Locale(identifier: "de_DE")
        case "it": Locale(identifier: "it_IT")
        default: Locale(identifier: "ro_RO")
        }
    }

    func select(_ newCode: String) {
        guard Self.supported.contains(newCode), newCode != code else { return }
        code = newCode
        // The key iOS itself uses for the per-app language in Settings.
        UserDefaults.standard.set([newCode], forKey: "AppleLanguages")
    }

    /// Each language is listed under its own name, so it can be found by
    /// someone who cannot read the current one.
    static func name(of code: String) -> String {
        switch code {
        case "en": "English"
        case "fr": "Français"
        case "de": "Deutsch"
        case "it": "Italiano"
        default: "Română"
        }
    }

    fileprivate func translated(_ key: String) -> String {
        guard code != "ro" else { return key }
        if bundles[code] == nil, let path = Bundle.main.path(forResource: code, ofType: "lproj") {
            bundles[code] = Bundle(path: path)
        }
        return bundles[code]?.localizedString(forKey: key, value: key, table: nil) ?? key
    }

    @ObservationIgnored private var bundles: [String: Bundle] = [:]
}

/// Text for the screen, in the chosen language. The Romanian sentence is
/// the key; `%@` marks where the arguments go.
func L(_ key: String, _ arguments: CVarArg...) -> String {
    let format = LanguageStore.shared.translated(key)
    return arguments.isEmpty ? format : String(format: format, arguments: arguments)
}
