import SwiftUI

/// Birth date and the two required switches — the same questions at
/// signup and when an existing account is asked to confirm. The screen
/// never names the age threshold; the server decides.
struct AgeAndConsentFields: View {
    @Binding var birthDate: Date
    @Binding var birthDateSelected: Bool
    @Binding var birthDateConfirmed: Bool
    @Binding var specialCategoryConsent: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(L("Data nașterii"))
                .font(.poppins(size: 13))
                .foregroundStyle(Color.spocoiMuted)
            DatePicker(
                L("Data nașterii"),
                selection: $birthDate,
                in: ...Date(),
                displayedComponents: .date
            )
            .labelsHidden()
            .datePickerStyle(.compact)
            .onChange(of: birthDate) { _, _ in birthDateSelected = true }

            Text(L("O folosim o singură dată, ca să confirmăm vârsta. Păstrăm doar anul."))
                .font(.poppins(size: 12))
                .foregroundStyle(Color.spocoiMuted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 12)
        .spocoiField()

        // Kept apart from the data consent below: the person vouches for
        // the birth date they entered.
        Toggle(isOn: $birthDateConfirmed) {
            Text(L("Confirm că data nașterii introdusă mai sus este cea reală și îmi asum răspunderea pentru corectitudinea ei."))
                .font(.poppins(size: 13))
                .foregroundStyle(Color.spocoiInk)
        }
        .tint(Color.spocoiBrand)

        // Explicit Art. 9(2)(a) consent for health-adjacent data. See
        // CONSENT_POLICY_VERSION in src/lib/adult-confirmation.ts.
        Toggle(isOn: $specialCategoryConsent) {
            Text(L("Sunt de acord ca spocoi să proceseze date despre starea mea emoțională, conform Politicii de Confidențialitate."))
                .font(.poppins(size: 13))
                .foregroundStyle(Color.spocoiInk)
        }
        .tint(Color.spocoiBrand)
    }
}

struct AdultsOnlyNotice: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(L("spocoi este doar pentru adulți"))
                .font(.poppins(.light, size: 30))
                .foregroundStyle(Color.spocoiInk)
            Text(L("Nu îți putem oferi un cont. Dacă ai nevoie să vorbești cu cineva acum, Telefonul Copilului răspunde gratuit la 116 111, în România și în Moldova."))
                .font(.poppins(size: 15))
                .foregroundStyle(Color.spocoiMuted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(24)
        .spocoiCanvas()
    }
}
