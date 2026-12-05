import SwiftUI

// MARK: - Buttons

/// The one primary action on a screen: a yellow capsule.
struct SpocoiPrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.poppins(.semibold, size: 16))
            .foregroundStyle(Color.spocoiOnBrand)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(Color.spocoiBrand, in: Capsule())
            .opacity(isEnabled ? 1 : 0.4)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}

/// Secondary actions: an outlined capsule that stays out of the way.
struct SpocoiQuietButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.poppins(.medium, size: 15))
            .foregroundStyle(Color.spocoiInk)
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(Color.spocoiSurface, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.spocoiHairline))
            .opacity(isEnabled ? 1 : 0.4)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}

/// Any tappable surface that should give under the finger.
struct SpocoiPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .opacity(configuration.isPressed ? 0.85 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == SpocoiPrimaryButtonStyle {
    static var spocoiPrimary: SpocoiPrimaryButtonStyle { .init() }
}

extension ButtonStyle where Self == SpocoiQuietButtonStyle {
    static var spocoiQuiet: SpocoiQuietButtonStyle { .init() }
}

extension ButtonStyle where Self == SpocoiPressStyle {
    static var spocoiPress: SpocoiPressStyle { .init() }
}

// MARK: - Surfaces

extension View {
    /// A raised panel: surface fill and a hairline edge, no heavy shadow.
    func spocoiSurface(radius: CGFloat = 22) -> some View {
        background(Color.spocoiSurface, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .strokeBorder(Color.spocoiHairline)
            )
    }

    /// Text inputs across login, signup and the email-code flow.
    func spocoiField() -> some View {
        font(.poppins(size: 16))
            .foregroundStyle(Color.spocoiInk)
            .padding(.horizontal, 18)
            .frame(minHeight: 54)
            .spocoiSurface(radius: 16)
    }

    func spocoiCanvas() -> some View {
        background(Color.spocoiCanvas.ignoresSafeArea())
    }
}

// MARK: - Night scene

/// A ridge line: heights (0 = top of the frame, 1 = bottom) at evenly
/// spaced points, joined into one soft curve.
struct HillShape: Shape {
    let crest: [CGFloat]

    func path(in rect: CGRect) -> Path {
        let points = crest.enumerated().map { index, value in
            CGPoint(
                x: rect.minX + rect.width * CGFloat(index) / CGFloat(crest.count - 1),
                y: rect.minY + rect.height * value
            )
        }
        var path = Path()
        path.move(to: points[0])
        for index in 1..<points.count {
            let previous = points[index - 1]
            let current = points[index]
            let middle = CGPoint(x: (previous.x + current.x) / 2, y: (previous.y + current.y) / 2)
            path.addQuadCurve(to: middle, control: previous)
            if index == points.count - 1 {
                path.addQuadCurve(to: current, control: current)
            }
        }
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        path.closeSubpath()
        return path
    }
}

/// The picture at the top of Home: the moon coming up over quiet hills,
/// and one house with its light still on. The lit window is the point of
/// the whole scene — somebody is awake, and you are not alone with the
/// night. Dark in both themes.
struct NightScene: View {
    let phase: Int
    /// Smaller on the shorter bands (Account), full size on Home and Login.
    var moonSize: CGFloat = 108
    /// Off where text sits across the middle of the sky (Account band),
    /// so no star shows through a line of type.
    var showsLowStars = true
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var isBreathing = false

    // Fixed positions (unit coordinates) so the sky never reshuffles.
    private static let stars: [(x: CGFloat, y: CGFloat, r: CGFloat, o: Double)] = [
        (0.07, 0.50, 1.1, 0.75), (0.16, 0.52, 0.7, 0.45), (0.27, 0.46, 0.9, 0.55),
        (0.36, 0.60, 0.6, 0.4), (0.44, 0.44, 1.2, 0.8), (0.53, 0.50, 0.7, 0.45),
        (0.74, 0.10, 0.8, 0.5), (0.93, 0.16, 1.0, 0.6), (0.82, 0.06, 0.6, 0.4),
        (0.12, 0.70, 0.7, 0.35), (0.31, 0.74, 0.6, 0.3), (0.95, 0.60, 0.8, 0.45),
        (0.48, 0.68, 0.6, 0.3), (0.20, 0.62, 0.5, 0.35), (0.40, 0.47, 0.5, 0.3),
    ]

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let height = proxy.size.height

            ZStack(alignment: .bottom) {
                LinearGradient(
                    colors: [Color.spocoiNightTop, Color.spocoiHillFar],
                    startPoint: .top,
                    endPoint: .bottom
                )

                TimelineView(.animation(minimumInterval: 1.0 / 20, paused: reduceMotion)) { timeline in
                    Canvas { context, size in
                        let time = timeline.date.timeIntervalSinceReferenceDate
                        for (index, star) in Self.stars.enumerated() {
                            if !showsLowStars && star.y > 0.3 { continue }
                            // Each star keeps its own slow rhythm.
                            let speed = 0.45 + Double(index % 5) * 0.16
                            let twinkle = reduceMotion ? 1 : 0.6 + 0.4 * sin(time * speed + Double(index) * 1.9)
                            let rect = CGRect(
                                x: star.x * size.width - star.r,
                                y: star.y * size.height * 0.8 - star.r,
                                width: star.r * 2,
                                height: star.r * 2
                            )
                            context.fill(Path(ellipseIn: rect), with: .color(.white.opacity(star.o * twinkle)))
                        }
                    }
                }

                // The moon rises from behind the far ridge.
                ZStack {
                    Circle()
                        .fill(Color.spocoiBrand.opacity(0.28))
                        .frame(width: moonSize * 1.57, height: moonSize * 1.57)
                        .blur(radius: moonSize * 0.39)
                        .scaleEffect(isBreathing ? 1.12 : 0.92)
                    MoonPhaseView(phase: phase, size: moonSize)
                }
                .position(x: width - moonSize * 0.81, y: height * 0.60)

                HillShape(crest: [0.62, 0.30, 0.48, 0.20, 0.34, 0.58, 0.44])
                    .fill(Color.spocoiHillFar)
                    .frame(height: height * 0.36)

                HillShape(crest: [0.40, 0.58, 0.30, 0.22, 0.46, 0.60, 0.50])
                    .fill(Color.spocoiHillMid)
                    .frame(height: height * 0.27)

                homestead
                    .scaleEffect(1.3, anchor: .bottom)
                    .position(x: width * 0.30, y: height - height * 0.27 * 0.78)

                HillShape(crest: [0.70, 0.40, 0.55, 0.75, 0.50, 0.30, 0.45])
                    .fill(Color.spocoiNightBottom)
                    .frame(height: height * 0.15)
            }
        }
        .onAppear {
            guard !reduceMotion else { return }
            withAnimation(.easeInOut(duration: 4.5).repeatForever(autoreverses: true)) {
                isBreathing = true
            }
        }
    }

    /// A small house beside a poplar, with one window lit.
    private var homestead: some View {
        HStack(alignment: .bottom, spacing: 3) {
            Ellipse()
                .fill(Color.spocoiHouse)
                .frame(width: 8, height: 32)
            ZStack(alignment: .bottom) {
                Path { path in
                    path.move(to: CGPoint(x: 0, y: 9))
                    path.addLine(to: CGPoint(x: 11, y: 0))
                    path.addLine(to: CGPoint(x: 22, y: 9))
                    path.addLine(to: CGPoint(x: 20, y: 9))
                    path.addLine(to: CGPoint(x: 20, y: 21))
                    path.addLine(to: CGPoint(x: 2, y: 21))
                    path.addLine(to: CGPoint(x: 2, y: 9))
                    path.closeSubpath()
                }
                .fill(Color.spocoiHouse)
                RoundedRectangle(cornerRadius: 0.5)
                    .fill(Color.spocoiBrandSecondary)
                    .frame(width: 4, height: 5)
                    .shadow(color: Color.spocoiBrand.opacity(0.9), radius: 5)
                    .offset(x: 3, y: -5)
            }
            .frame(width: 22, height: 21)
        }
    }
}
