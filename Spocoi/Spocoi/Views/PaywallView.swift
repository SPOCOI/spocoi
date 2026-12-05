import SwiftUI
import StoreKit

/// Native plan picker. Lists only what each tier actually changes today —
/// the daily message cap (src/lib/rate-limit.ts DAILY_MESSAGE_CAP). Voice
/// sessions aren't built yet, so they're deliberately not promised here.
struct PaywallView: View {
    @Environment(SubscriptionStore.self) private var subscriptionStore
    @Environment(\.dismiss) private var dismiss
    @State private var legalScreen: LegalDocument?

    private static let tierByProduct: [String: (tier: String, name: String, messages: Int)] = [
        "com.spocoi.app.simplu.monthly": ("simplu", "Simplu", 150),
        "com.spocoi.app.plus.monthly": ("plus", "Plus", 400),
        "com.spocoi.app.avansat.monthly": ("avansat", "Avansat", 1000),
    ]

    private var hasWebSubscription: Bool {
        guard let status = subscriptionStore.status else { return false }
        return status.source == "stripe" && status.isActive
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Alege un plan")
                            .font(.poppins(.semibold, size: 26))
                            .foregroundStyle(Color.spocoiInk)
                        Text("Gratuit ai 30 de mesaje pe zi. Planurile plătite îți dau mai mult spațiu să vorbești.")
                            .font(.poppins(size: 14))
                            .foregroundStyle(.secondary)
                    }

                    if hasWebSubscription {
                        notice("Ai deja un abonament activ, gestionat pe spocoi.com.")
                    } else if subscriptionStore.isLoadingProducts {
                        ProgressView().frame(maxWidth: .infinity).padding(.vertical, 40)
                    } else if subscriptionStore.products.isEmpty {
                        notice("Planurile nu sunt disponibile momentan. Încearcă mai târziu.")
                    } else {
                        ForEach(subscriptionStore.products, id: \.id) { product in
                            planCard(product)
                        }
                    }

                    if let error = subscriptionStore.errorMessage {
                        Text(error)
                            .font(.poppins(size: 13))
                            .foregroundStyle(.red)
                    }

                    disclosure

                    Button("Restaurează achizițiile") {
                        Task { await subscriptionStore.restore() }
                    }
                    .font(.poppins(.medium, size: 14))
                    .foregroundStyle(Color.spocoiInk)
                    .frame(maxWidth: .infinity)

                    HStack(spacing: 16) {
                        Button("Termeni") { legalScreen = .terms }
                        Button("Confidențialitate") { legalScreen = .privacy }
                    }
                    .font(.poppins(size: 13))
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity)
                }
                .padding()
                .padding(.bottom, 24)
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Închide") { dismiss() }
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
        let isCurrent = subscriptionStore.status?.isActive == true
            && subscriptionStore.status?.source == "apple"
            && subscriptionStore.status?.tier == info?.tier

        return VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(info?.name ?? product.displayName)
                    .font(.poppins(.semibold, size: 18))
                    .foregroundStyle(Color.spocoiInk)
                Spacer()
                Text("\(product.displayPrice) / lună")
                    .font(.poppins(.medium, size: 15))
                    .foregroundStyle(Color.spocoiInk)
            }
            if let messages = info?.messages {
                Text("\(messages) de mesaje pe zi")
                    .font(.poppins(size: 14))
                    .foregroundStyle(.secondary)
            }
            Button {
                Task { await subscriptionStore.purchase(product) }
            } label: {
                Text(isCurrent ? "Planul tău" : "Alege \(info?.name ?? "")")
                    .font(.poppins(.semibold, size: 15))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 12)
            }
            .background(isCurrent ? Color.spocoiBrandSecondary : Color.spocoiBrand, in: RoundedRectangle(cornerRadius: 12))
            .foregroundStyle(Color.spocoiInk)
            .disabled(isCurrent || subscriptionStore.isPurchasing)
        }
        .padding(16)
        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
    }

    private func notice(_ text: String) -> some View {
        Text(text)
            .font(.poppins(size: 14))
            .foregroundStyle(Color.spocoiInk)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(16)
            .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
    }

    /// Required by App Review for auto-renewable subscriptions.
    private var disclosure: some View {
        Text("Abonamentul se reînnoiește automat în fiecare lună, la prețul afișat, până îl anulezi. Plata se face prin contul tău Apple. Îl poți anula oricând din Setări → numele tău → Abonamente, cu cel puțin 24 de ore înainte de reînnoire.")
            .font(.poppins(size: 12))
            .foregroundStyle(.secondary)
    }
}

#Preview {
    let authStore = AuthStore()
    PaywallView()
        .environment(SubscriptionStore(authStore: authStore))
}
