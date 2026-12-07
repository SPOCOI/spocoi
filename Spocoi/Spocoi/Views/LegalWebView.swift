import SwiftUI
import WebKit

/// Terms/Privacy stay single-sourced on the website (still "draft, pending
/// legal review" per CLAUDE.md and subject to change) — this renders that
/// same page inside the app instead of duplicating the legal text in Swift,
/// so it never drifts out of sync, while never leaving the app into Safari.
///
/// The app shows the website's menu-free copies (`/app/legal/...`) and
/// follows links only between those: the rest of the site has pricing and
/// sign-up, which inside the app would be a way to pay outside the store.
private struct WebViewRepresentable: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let webView = WKWebView()
        webView.navigationDelegate = context.coordinator
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction
        ) async -> WKNavigationActionPolicy {
            guard let target = navigationAction.request.url else { return .cancel }

            // An e-mail address or a phone number in the text opens the
            // phone's own app for it.
            if let scheme = target.scheme, ["mailto", "tel"].contains(scheme) {
                await UIApplication.shared.open(target)
                return .cancel
            }
            if LegalDocument.isInAppPage(target) { return .allow }

            // A link to the website's own copy of a legal page opens the
            // menu-free copy instead.
            if navigationAction.navigationType == .linkActivated,
               let page = LegalDocument.inAppCopy(of: target) {
                webView.load(URLRequest(url: page))
            }
            return .cancel
        }
    }
}

struct LegalWebScreen: View {
    let title: String
    let url: URL
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            WebViewRepresentable(url: url)
                .navigationTitle(title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button(L("Închide")) { dismiss() }
                    }
                }
        }
    }
}
