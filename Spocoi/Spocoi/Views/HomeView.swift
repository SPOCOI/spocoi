import SwiftUI

/// The authenticated app's actual landing screen — mirrors the web app's
/// /chat header area (mood check-in "luna" + trend), not a marketing
/// homepage (that only exists for logged-out visitors on spocoi.com).
struct HomeView: View {
    @Environment(AuthStore.self) private var authStore
    @Binding var selectedTab: Int
    @State private var moodState: MoodState?
    @State private var recap: DailyRecap?
    @State private var isSubmitting = false
    @State private var isDismissingRecap = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    SpocoiHeader()

                    nightPanel

                    Button(L("Continuă conversația")) {
                        selectedTab = 1
                    }
                    .buttonStyle(.spocoiPrimary)

                    if let recap {
                        recapCard(recap)
                            .transition(.opacity.combined(with: .scale(scale: 0.97)))
                    }

                    Text(L("Oricât de greu ar fi azi, poți vorbi despre asta aici. Fără liste de așteptare, fără grabă."))
                        .font(.poppins(size: 13))
                        .lineSpacing(3)
                        .foregroundStyle(Color.spocoiMuted)
                        .padding(.horizontal, 4)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 32)
            }
            .spocoiCanvas()
            .navigationBarHidden(true)
            .task { await load() }
            .sensoryFeedback(.success, trigger: moodState?.checkedInToday == true)
        }
    }

    /// The moon and today's check-in share one night scene: answering the
    /// question moves the moon itself, so the result is seen, not read.
    private var nightPanel: some View {
        VStack(spacing: 0) {
            NightScene(phase: moodState?.phase ?? 0)
                .frame(height: 290)
                .overlay(alignment: .topLeading) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(greeting)
                            .font(.poppins(.light, size: 30))
                            .foregroundStyle(.white)
                        Text(greetingLine)
                            .font(.poppins(size: 15))
                            .foregroundStyle(.white.opacity(0.7))
                    }
                    .padding(.horizontal, 24)
                    .padding(.top, 24)
                }
                .accessibilityElement(children: .combine)

            if let moodState {
                VStack(spacing: 16) {
                    if moodState.checkedInToday {
                        Text(trendLabel(moodState.trend))
                            .font(.poppins(size: 15))
                            .lineSpacing(3)
                            .foregroundStyle(.white.opacity(0.92))
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .transition(.opacity)
                    } else {
                        moodCheckin
                            .transition(.opacity)
                    }
                    Text(L("Luna ta, faza %@ din 6", String(moodState.phase)) + (moodState.trend != nil ? ", \(trendWord(moodState.trend))" : ""))
                        .font(.poppins(size: 12))
                        .foregroundStyle(.white.opacity(0.5))
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .contentTransition(.numericText())
                }
                .padding(.horizontal, 24)
                .padding(.top, 6)
                .padding(.bottom, 24)
            }
        }
        .frame(maxWidth: .infinity)
        .background(Color.spocoiNightBottom)
        .clipShape(RoundedRectangle(cornerRadius: 32, style: .continuous))
    }

    /// One quiet line under the greeting, matched to the hour.
    private var greetingLine: String {
        let hour = Calendar.current.component(.hour, from: Date())
        switch hour {
        case 5..<12: return L("O zi nouă. Ia-o încet.")
        case 12..<18: return L("Ia-ți un minut pentru tine.")
        case 18..<23: return L("Ziua s-a dus. Cum a fost?")
        default: return L("E târziu. Sunt aici.")
        }
    }

    private var moodCheckin: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(L("Cum te simți azi, față de ieri?"))
                .font(.poppins(.medium, size: 16))
                .foregroundStyle(.white)
            HStack(spacing: 8) {
                moodButton(L("Mai greu"), value: "worse")
                moodButton(L("La fel"), value: "same")
                moodButton(L("Mai bine"), value: "better")
            }
        }
    }

    private func moodButton(_ title: String, value: String) -> some View {
        Button {
            Task { await submit(value) }
        } label: {
            Text(title)
                .font(.poppins(.medium, size: 14))
                .foregroundStyle(.white)
                .frame(maxWidth: .infinity, minHeight: 46)
                .background(.white.opacity(0.12), in: Capsule())
                .overlay(Capsule().strokeBorder(.white.opacity(0.16)))
        }
        .buttonStyle(.spocoiPress)
        .disabled(isSubmitting)
    }

    private func recapCard(_ recap: DailyRecap) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(L("Ieri, pe scurt"))
                .font(.poppins(.medium, size: 13))
                .foregroundStyle(Color.spocoiMuted)
            Text(recap.summary)
                .font(.poppins(size: 15))
                .lineSpacing(4)
                .foregroundStyle(Color.spocoiInk)
            Button(L("Am văzut")) {
                Task { await dismissRecap(recap) }
            }
            .font(.poppins(.medium, size: 14))
            .foregroundStyle(Color.spocoiInk)
            .padding(.top, 2)
            .disabled(isDismissingRecap)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(20)
        .spocoiSurface()
    }

    private var greeting: String {
        let hour = Calendar.current.component(.hour, from: Date())
        switch hour {
        case 5..<12: return L("Bună dimineața")
        case 12..<18: return L("Bună ziua")
        default: return L("Bună seara")
        }
    }

    private func trendWord(_ trend: String?) -> String {
        switch trend {
        case "better": L("în creștere")
        case "worse": L("în scădere")
        default: L("stabil")
        }
    }

    private func trendLabel(_ trend: String?) -> String {
        switch trend {
        case "better": L("Azi te simți mai bine. Luna crește odată cu tine.")
        case "worse": L("Azi e mai greu. Sunt aici, oricând vrei să vorbești.")
        default: L("Ai notat deja cum te simți azi.")
        }
    }

    private func load() async {
        async let moodResult: MoodState? = try? await authStore.authorizedGet("mood")
        async let recapResult: RecapResponse? = try? await authStore.authorizedGet("recap/daily")
        let loadedMood = await moodResult
        let loadedRecap = await recapResult?.recap
        withAnimation(.spring(duration: 0.6)) {
            moodState = loadedMood
            recap = loadedRecap
        }
    }

    private func dismissRecap(_ recap: DailyRecap) async {
        isDismissingRecap = true
        withAnimation(.spring(duration: 0.4)) { self.recap = nil }
        let _: EmptyResponse? = try? await authStore.authorizedPost("recap/daily", body: DismissRecapBody(id: recap.id))
        isDismissingRecap = false
    }

    private func submit(_ value: String) async {
        isSubmitting = true
        if let updated: MoodState = try? await authStore.authorizedPost("mood", body: MoodCheckinBody(value: value)) {
            withAnimation(.spring(duration: 0.6)) { moodState = updated }
        }
        isSubmitting = false
    }
}

#Preview {
    HomeView(selectedTab: .constant(0)).environment(AuthStore())
}
