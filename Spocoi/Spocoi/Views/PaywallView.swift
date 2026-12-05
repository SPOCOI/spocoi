import SwiftUI
import StoreKit

/// Native plan picker. Lists only what each tier actually changes today —
/// the daily message cap (src/lib/rate-limit.ts DAILY_MESSAGE_CAP). Voice
/// sessions aren't built yet, so they're deliberately not promised here.
struct PaywallView: View {
    @Environment(SubscriptionStore.self) private var subscriptionStore
    @Environment(\.dismiss) private var dismiss
    @State private var legalScreen: LegalDocument?

    @State private var selectedId: String?

    /// `moon` is the phase drawn beside each plan: the moon fills as the
    /// plans grow.
    private static let tierByProduct: [String: (tier: String, name: String, messages: Int, moon: Int)] = [
        "com.spocoi.app.simplu.monthly": ("simplu", "Simplu", 150, 0),
        "com.spocoi.app.plus.monthly": ("plus", "Plus", 400, 3),
        "com.spocoi.app.avansat.monthly": ("avansat", "Avansat", 1000, 6),
    ]

    private var currentAppleTier: String? {
        guard let status = subscriptionStore.status, status.isActive, status.source == "apple" else { return nil }
        return status.tier
    }

    private var selectedProduct: Product? {
        let products = subscriptionStore.products
        if let selectedId, let match = products.first(where: { $0.id == selectedId }) { return match }
        return products.first { Self.tierByProduct[$0.id]?.tier == "plus" } ?? products.first
    }

    private var selectedIsCurrent: Bool {
        guard let selectedProduct, let currentAppleTier else { return false }
        return Self.tierByProduct[selectedProduct.id]?.tier == currentAppleTier
    }

    private var hasWebSubscription: Bool {
        guard let status = subscriptionStore.status else { return false }
        return status.source == "stripe" && status.isActive
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(L("Mai mult spațiu să vorbești"))
                            .font(.poppins(.light, size: 30))
                            .foregroundStyle(Color.spocoiInk)
                        Text(L("Gratuit ai 30 de mesaje pe zi. Un plan plătit îți ridică limita."))
                            .font(.poppins(size: 14))
                            .lineSpacing(3)
                            .foregroundStyle(Color.spocoiMuted)
                    }
                    .padding(.bottom, 4)

                    if hasWebSubscription {
                        notice(L("Ai deja un abonament activ, gestionat pe spocoi.com."))
                    } else if subscriptionStore.isLoadingProducts {
                        ProgressView().tint(Color.spocoiMuted).frame(maxWidth: .infinity).padding(.vertical, 40)
                    } else if subscriptionStore.products.isEmpty {
                        notice(L("Planurile nu sunt disponibile momentan. Încearcă mai târziu."))
                    } else {
                        VStack(spacing: 12) {
                            ForEach(subscriptionStore.products, id: \.id) { product in
                                planCard(product)
                            }
                        }
                    }

                    if let error = subscriptionStore.errorMessage {
                        Text(error)
                            .font(.poppins(size: 13))
                            .foregroundStyle(.red)
                    }

                    disclosure

                    HStack(spacing: 20) {
                        Button(L("Restaurează achizițiile")) {
                            Task { await subscriptionStore.restore() }
                        }
                        Button(L("Termeni")) { legalScreen = .terms }
                        Button(L("Confidențialitate")) { legalScreen = .privacy }
                    }
                    .font(.poppins(.medium, size: 13))
                    .foregroundStyle(Color.spocoiMuted)
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 24)
            }
            .spocoiCanvas()
            .safeAreaInset(edge: .bottom) {
                if !hasWebSubscription, let selectedProduct {
                    Button {
                        Task { await subscriptionStore.purchase(selectedProduct) }
                    } label: {
                        if subscriptionStore.isPurchasing {
                            ProgressView().tint(Color.spocoiOnBrand)
                        } else if selectedIsCurrent {
                            Text(L("Acesta e planul tău"))
                        } else {
                            Text(L("Alege %@, %@ pe lună", Self.tierByProduct[selectedProduct.id]?.name ?? selectedProduct.displayName, selectedProduct.displayPrice))
                        }
                    }
                    .buttonStyle(.spocoiPrimary)
                    .disabled(selectedIsCurrent || subscriptionStore.isPurchasing)
                    .padding(.horizontal, 20)
                    .padding(.top, 12)
                    .padding(.bottom, 8)
                    .background(Color.spocoiCanvas)
                }
            }
            .sensoryFeedback(.selection, trigger: selectedProduct?.id)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(L("Închide")) { dismiss() }
                }
            }
            .sheet(item: $legalScreen) { document in
                LegalWebScreen(title: document.title, url: document.url)
            }
            .task {
                await subscriptionStore.loadProducts()
                await subscriptionStore.refreshStatus()
            }
        }
    }

    private func planCard(_ product: Product) -> some View {
        let info = Self.tierByProduct[product.id]
        let isSelected = selectedProduct?.id == product.id
        let isCurrent = info?.tier != nil && info?.tier == currentAppleTier

        return Button {
            withAnimation(.spring(duration: 0.35)) { selectedId = product.id }
        } label: {
            HStack(spacing: 16) {
                MoonPhaseView(phase: info?.moon ?? 0, size: 40)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) {
                    Text(info?.name ?? product.displayName)
                        .font(.poppins(.semibold, size: 17))
                        .foregroundStyle(Color.spocoiInk)
                    if let messages = info?.messages {
                        Text(isCurrent ? L("Planul tău acum") : L("%@ de mesaje pe zi", messages.formatted(.number.locale(LanguageStore.shared.locale))))
                            .font(.poppins(size: 13))
                            .foregroundStyle(Color.spocoiMuted)
                    }
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    Text(product.displayPrice)
                        .font(.poppins(.semibold, size: 16))
                        .foregroundStyle(Color.spocoiInk)
                    Text(L("pe lună"))
                        .font(.poppins(size: 12))
                        .foregroundStyle(Color.spocoiMuted)
                }
            }
            .padding(18)
            .background(Color.spocoiSurface, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 22, style: .continuous)
                    .strokeBorder(isSelected ? Color.spocoiBrand : Color.spocoiHairline, lineWidth: isSelected ? 2 : 1)
            )
        }
        .buttonStyle(.spocoiPress)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }

    private func notice(_ text: String) -> some View {
        Text(text)
            .font(.poppins(size: 14))
            .foregroundStyle(Color.spocoiInk)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(18)
            .spocoiSurface()
    }

    /// Required by App Review for auto-renewable subscriptions.
    private var disclosure: some View {
        Text(L("Abonamentul se reînnoiește automat în fiecare lună, la prețul afișat, până îl anulezi. Plata se face prin contul tău Apple. Îl poți anula oricând din Setări → numele tău → Abonamente, cu cel puțin 24 de ore înainte de reînnoire."))
            .font(.poppins(size: 12))
            .lineSpacing(3)
            .foregroundStyle(Color.spocoiMuted)
    }
}

#Preview {
    let authStore = AuthStore()
    PaywallView()
        .environment(SubscriptionStore(authStore: authStore))
}
