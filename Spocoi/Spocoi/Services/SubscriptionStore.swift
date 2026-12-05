import Foundation
import Observation
import StoreKit

/// StoreKit 2 subscriptions. The server is the source of truth for the
/// tier (`profiles.tier`, also fed by Stripe and admin grants), so every
/// verified transaction is sent there and only finished once the server
/// has recorded it — an unfinished transaction is redelivered by StoreKit.
@Observable
final class SubscriptionStore {
    /// Must match src/lib/apple/app-store.ts and Spocoi.storekit.
    static let productIds = [
        "com.spocoi.app.simplu.monthly",
        "com.spocoi.app.plus.monthly",
        "com.spocoi.app.avansat.monthly",
    ]

    private(set) var products: [Product] = []
    private(set) var status: SubscriptionStatus?
    private(set) var isLoadingProducts = false
    private(set) var isPurchasing = false
    var errorMessage: String?

    private let authStore: AuthStore
    private var updatesTask: Task<Void, Never>?

    init(authStore: AuthStore) {
        self.authStore = authStore
    }

    /// Call once per launch, after auth bootstrap. Picks up renewals,
    /// purchases made on another device, and anything left unfinished.
    func start() {
        guard updatesTask == nil else { return }
        updatesTask = Task {
            for await result in Transaction.unfinished {
                await self.handle(result)
            }
            for await result in Transaction.updates {
                await self.handle(result)
            }
        }
    }

    func loadProducts() async {
        guard products.isEmpty else { return }
        isLoadingProducts = true
        defer { isLoadingProducts = false }
        do {
            products = try await Product.products(for: Self.productIds).sorted { $0.price < $1.price }
        } catch {
            errorMessage = L("Planurile nu s-au putut încărca. Încearcă din nou.")
        }
    }

    func refreshStatus() async {
        status = try? await authStore.authorizedGet("subscription")
    }

    func purchase(_ product: Product) async {
        guard let userId = authStore.userId else {
            errorMessage = L("Sesiune expirată. Intră din nou în cont.")
            return
        }
        isPurchasing = true
        errorMessage = nil
        defer { isPurchasing = false }

        do {
            let result = try await product.purchase(options: [.appAccountToken(userId)])
            switch result {
            case .success(let verification):
                await handle(verification)
            case .pending:
                errorMessage = L("Plata așteaptă aprobare. Abonamentul se activează imediat ce e confirmată.")
            case .userCancelled:
                break
            @unknown default:
                break
            }
        } catch {
            errorMessage = L("Cumpărarea nu a reușit. Încearcă din nou.")
        }
        await refreshStatus()
    }

    func restore() async {
        errorMessage = nil
        do {
            try await AppStore.sync()
        } catch {
            errorMessage = L("Achizițiile nu au putut fi restaurate.")
            return
        }
        for await result in Transaction.currentEntitlements {
            await handle(result)
        }
        await refreshStatus()
    }

    private func handle(_ result: VerificationResult<Transaction>) async {
        guard case .verified(let transaction) = result else { return }
        do {
            let response: EmptyResponse = try await authStore.authorizedPost(
                "subscription/apple",
                body: AppleTransactionBody(signedTransaction: result.jwsRepresentation)
            )
            if response.status == "conflict" {
                errorMessage = L("Ai deja un abonament activ pe spocoi.com. Scrie-ne și rezolvăm.")
            }
            await transaction.finish()
            await refreshStatus()
        } catch {
            // Left unfinished on purpose: StoreKit redelivers it, so the
            // purchase reaches the server once the network is back.
        }
    }
}
