import SwiftUI

/// Feminine, masculine or no preference: only for the chat's grammar.
struct AddressFormPicker: View {
    @Binding var selection: String?

    var body: some View {
        Picker(L("Cum să ți se adreseze spocoi"), selection: Binding(
            get: { selection ?? "" },
            set: { selection = $0.isEmpty ? nil : $0 }
        )) {
            Text(L("La feminin")).tag("feminine")
            Text(L("La masculin")).tag("masculine")
            Text(L("Nu contează")).tag("")
        }
        .pickerStyle(.segmented)
    }
}
