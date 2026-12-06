import PhotosUI
import SwiftUI

/// What sits behind the conversation: twelve drawn in the app's own hand,
/// or a photo of the person's choosing. Every one keeps the text readable
/// in both themes — the drawn ones by staying quiet, the photo by sitting
/// under a veil of the canvas colour.
enum ChatBackdrop: String, CaseIterable, Identifiable {
    case plain, stars, moon, hills, forest, sea, dawn, dusk, mist, rain, fireflies, paper
    case photo

    static let storageKey = "spocoi.chatBackdrop"
    /// The drawn ones, each named after a month, in the order of the year.
    static let gallery: [ChatBackdrop] = [
        .paper, .mist, .dawn, .rain, .hills, .fireflies,
        .sea, .stars, .dusk, .forest, .moon, .plain,
    ]

    var id: String { rawValue }

    var label: String {
        switch self {
        case .plain: L("Decembrie")
        case .stars: L("August")
        case .moon: L("Noiembrie")
        case .hills: L("Mai")
        case .forest: L("Octombrie")
        case .sea: L("Iulie")
        case .dawn: L("Martie")
        case .dusk: L("Septembrie")
        case .mist: L("Februarie")
        case .rain: L("Aprilie")
        case .fireflies: L("Iunie")
        case .paper: L("Ianuarie")
        case .photo: L("Poza ta")
        }
    }
}

// MARK: - The person's own photo

/// The photo someone picked for their conversation. It lives in a file on
/// this phone and nowhere else: it is never sent to the server.
@Observable
final class ChatBackdropPhoto {
    static let shared = ChatBackdropPhoto()

    private(set) var image: UIImage?

    private static var fileURL: URL {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        return folder.appendingPathComponent("chat-backdrop.jpg")
    }

    private init() {
        if let data = try? Data(contentsOf: Self.fileURL) {
            image = UIImage(data: data)
        }
    }

    /// Keeps a copy no larger than a phone screen needs.
    @discardableResult
    func store(_ data: Data) -> Bool {
        guard let original = UIImage(data: data) else { return false }
        let longest = max(original.size.width, original.size.height)
        let scale = min(1, 1600 / longest)
        let size = CGSize(width: original.size.width * scale, height: original.size.height * scale)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let resized = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            original.draw(in: CGRect(origin: .zero, size: size))
        }
        guard let jpeg = resized.jpegData(compressionQuality: 0.82) else { return false }
        do {
            let url = Self.fileURL
            try FileManager.default.createDirectory(
                at: url.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            try jpeg.write(to: url, options: .atomic)
        } catch {
            return false
        }
        image = resized
        return true
    }

    func remove() {
        try? FileManager.default.removeItem(at: Self.fileURL)
        image = nil
        if UserDefaults.standard.string(forKey: ChatBackdrop.storageKey) == ChatBackdrop.photo.rawValue {
            UserDefaults.standard.set(ChatBackdrop.plain.rawValue, forKey: ChatBackdrop.storageKey)
        }
    }
}

// MARK: - Drawing

struct ChatBackdropView: View {
    let backdrop: ChatBackdrop
    /// Off in the small previews, so a dozen skies don't move at once.
    var animated = true
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var isStill: Bool { !animated || reduceMotion }

    // Unit coordinates; kept to the upper part, away from the composer.
    private static let stars: [(x: CGFloat, y: CGFloat, r: CGFloat, o: Double)] = [
        (0.08, 0.16, 1.2, 0.55), (0.19, 0.27, 0.8, 0.35), (0.31, 0.13, 1.0, 0.45),
        (0.44, 0.22, 0.7, 0.3), (0.56, 0.15, 1.3, 0.6), (0.68, 0.29, 0.8, 0.35),
        (0.79, 0.18, 1.0, 0.5), (0.91, 0.25, 0.7, 0.3), (0.13, 0.38, 0.7, 0.28),
        (0.37, 0.35, 0.9, 0.32), (0.62, 0.41, 0.7, 0.25), (0.86, 0.37, 1.0, 0.38),
        (0.25, 0.47, 0.6, 0.2), (0.74, 0.50, 0.6, 0.2), (0.49, 0.53, 0.7, 0.18),
    ]

    // Fir trees along the bottom edge: where each stands and how tall
    // (as a share of the band they grow in).
    private static let firs: [(x: CGFloat, h: CGFloat, far: Bool)] = [
        (0.03, 0.62, true), (0.12, 0.85, true), (0.24, 0.55, true), (0.35, 0.78, true),
        (0.47, 0.60, true), (0.58, 0.90, true), (0.70, 0.66, true), (0.82, 0.82, true),
        (0.94, 0.58, true),
        (0.07, 0.50, false), (0.18, 0.66, false), (0.30, 0.44, false), (0.41, 0.58, false),
        (0.53, 0.40, false), (0.64, 0.62, false), (0.76, 0.46, false), (0.88, 0.64, false),
        (0.98, 0.42, false),
    ]

    var body: some View {
        ZStack(alignment: .bottom) {
            Color.spocoiCanvas

            switch backdrop {
            case .plain:
                EmptyView()
            case .stars:
                starField
            case .moon:
                moon
            case .hills:
                hills
            case .forest:
                forest
            case .sea:
                sea
            case .dawn:
                wash(Color.spocoiBackdropDawn, from: .top, clearUntil: 0.3)
            case .dusk:
                wash(Color.spocoiBackdropDusk, from: .bottom, clearUntil: 0.35)
            case .mist:
                mist
            case .rain:
                rain
            case .fireflies:
                fireflies
            case .paper:
                paper
            case .photo:
                photo
            }
        }
    }

    /// A colour that gathers at one edge and is gone by the middle.
    private func wash(_ color: Color, from edge: UnitPoint, clearUntil: CGFloat) -> some View {
        LinearGradient(
            stops: [
                .init(color: color.opacity(0), location: clearUntil),
                .init(color: color, location: 1),
            ],
            startPoint: edge,
            endPoint: edge == .top ? .bottom : .top
        )
    }

    private var starField: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 15, paused: isStill)) { timeline in
            Canvas { context, size in
                let time = timeline.date.timeIntervalSinceReferenceDate
                for (index, star) in Self.stars.enumerated() {
                    let speed = 0.4 + Double(index % 5) * 0.14
                    let twinkle = isStill ? 1 : 0.55 + 0.45 * sin(time * speed + Double(index) * 1.7)
                    // Larger in the previews, where a one-point star would vanish.
                    let radius = star.r * (animated ? 1 : 0.8)
                    let rect = CGRect(
                        x: star.x * size.width - radius,
                        y: star.y * size.height - radius,
                        width: radius * 2,
                        height: radius * 2
                    )
                    context.fill(Path(ellipseIn: rect), with: .color(Color.spocoiBackdropStar.opacity(star.o * twinkle)))
                }
            }
        }
    }

    /// A thin crescent high in the corner, and the light it gives off.
    private var moon: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let radius = width * 0.11
            let centre = CGPoint(x: width * 0.78, y: proxy.size.height * 0.2)
            ZStack {
                RadialGradient(
                    colors: [Color.spocoiBrand.opacity(0.16), Color.spocoiBrand.opacity(0)],
                    center: UnitPoint(x: 0.78, y: 0.2),
                    startRadius: 0,
                    endRadius: width * 0.75
                )
                Path(ellipseIn: CGRect(
                    x: centre.x - radius, y: centre.y - radius,
                    width: radius * 2, height: radius * 2
                ))
                .subtracting(Path(ellipseIn: CGRect(
                    x: centre.x - radius * 0.55, y: centre.y - radius * 1.12,
                    width: radius * 2, height: radius * 2
                )))
                .fill(Color.spocoiBrand.opacity(0.42))
            }
        }
    }

    /// Low ridges that stay behind the field you write in, so no line of
    /// the conversation ever has to be read across them.
    private var hills: some View {
        GeometryReader { proxy in
            let height = proxy.size.height
            ZStack(alignment: .bottom) {
                HillShape(crest: [0.55, 0.28, 0.46, 0.18, 0.36, 0.60, 0.42])
                    .fill(Color.spocoiBackdropHillFar)
                    .frame(height: height * 0.24)
                HillShape(crest: [0.42, 0.60, 0.32, 0.26, 0.50, 0.30, 0.48])
                    .fill(Color.spocoiBackdropHillNear)
                    .frame(height: height * 0.17)
            }
            .frame(width: proxy.size.width, height: height, alignment: .bottom)
        }
    }

    /// Two rows of firs along the bottom edge.
    private var forest: some View {
        Canvas { context, size in
            let band = size.height * 0.2
            for fir in Self.firs.sorted(by: { $0.far && !$1.far }) {
                let height = band * fir.h
                let half = height * 0.27
                let x = fir.x * size.width
                var tree = Path()
                tree.move(to: CGPoint(x: x, y: size.height - height))
                tree.addLine(to: CGPoint(x: x + half, y: size.height))
                tree.addLine(to: CGPoint(x: x - half, y: size.height))
                tree.closeSubpath()
                context.fill(
                    tree,
                    with: .color(fir.far ? Color.spocoiBackdropHillFar : Color.spocoiBackdropHillNear)
                )
            }
        }
    }

    /// Three slow swells below the field you write in.
    private var sea: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 15, paused: isStill)) { timeline in
            Canvas { context, size in
                let time = isStill ? 0 : timeline.date.timeIntervalSinceReferenceDate
                let layers: [(top: CGFloat, swell: CGFloat, length: CGFloat, speed: Double, color: Color)] = [
                    (0.80, 0.012, 0.9, 0.22, .spocoiBackdropHillFar),
                    (0.86, 0.010, 0.6, -0.3, .spocoiBackdropHillNear),
                    (0.92, 0.008, 0.45, 0.38, .spocoiBackdropHillFar),
                ]
                for layer in layers {
                    var wave = Path()
                    wave.move(to: CGPoint(x: 0, y: size.height))
                    var x: CGFloat = 0
                    while x <= size.width + 4 {
                        let angle = Double(x / (size.width * layer.length)) * 2 * .pi + time * layer.speed
                        let y = size.height * (layer.top + layer.swell * CGFloat(sin(angle)))
                        wave.addLine(to: CGPoint(x: x, y: y))
                        x += 4
                    }
                    wave.addLine(to: CGPoint(x: size.width, y: size.height))
                    wave.closeSubpath()
                    context.fill(wave, with: .color(layer.color))
                }
            }
        }
    }

    /// Soft bands of fog lying across the screen.
    private var mist: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let height = proxy.size.height
            ZStack {
                ForEach(0..<4, id: \.self) { index in
                    Ellipse()
                        .fill(Color.spocoiBackdropStar.opacity(0.07))
                        .frame(width: width * 1.3, height: height * 0.12)
                        .blur(radius: height * 0.04)
                        .position(
                            x: width * (index.isMultiple(of: 2) ? 0.3 : 0.75),
                            y: height * (0.22 + 0.2 * CGFloat(index))
                        )
                }
            }
        }
        .clipped()
    }

    /// Thin rain, falling slowly enough to read through.
    private var rain: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 20, paused: isStill)) { timeline in
            Canvas { context, size in
                let time = isStill ? 0 : timeline.date.timeIntervalSinceReferenceDate
                for index in 0..<46 {
                    // A fixed scatter: each drop keeps its own lane and pace.
                    let lane = CGFloat((index * 73) % 100) / 100
                    let start = Double((index * 37) % 100) / 100
                    let pace = 0.10 + Double(index % 5) * 0.025
                    let fall = (start + time * pace).truncatingRemainder(dividingBy: 1)
                    let length = size.height * (0.018 + CGFloat(index % 3) * 0.006)
                    let x = lane * size.width * 1.1
                    let y = CGFloat(fall) * (size.height + length) - length
                    var drop = Path()
                    drop.move(to: CGPoint(x: x, y: y))
                    drop.addLine(to: CGPoint(x: x - length * 0.22, y: y + length))
                    context.stroke(
                        drop,
                        with: .color(Color.spocoiBackdropStar.opacity(0.10 + Double(index % 4) * 0.03)),
                        lineWidth: 1
                    )
                }
            }
        }
    }

    /// A few warm lights drifting low in the dark.
    private var fireflies: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 20, paused: isStill)) { timeline in
            Canvas { context, size in
                let time = isStill ? 0 : timeline.date.timeIntervalSinceReferenceDate
                for index in 0..<11 {
                    let seed = Double(index)
                    let homeX = CGFloat((index * 59 + 13) % 100) / 100
                    let homeY = 0.42 + CGFloat((index * 31 + 7) % 50) / 100
                    let x = (homeX + 0.05 * CGFloat(sin(time * 0.17 + seed * 2.1))) * size.width
                    let y = (homeY + 0.035 * CGFloat(cos(time * 0.13 + seed * 1.3))) * size.height
                    let glow = isStill ? 0.8 : 0.45 + 0.55 * (0.5 + 0.5 * sin(time * 0.6 + seed * 2.7))
                    let halo: CGFloat = animated ? 9 : 4
                    let core: CGFloat = animated ? 1.6 : 1.1
                    context.fill(
                        Path(ellipseIn: CGRect(x: x - halo, y: y - halo, width: halo * 2, height: halo * 2)),
                        with: .radialGradient(
                            Gradient(colors: [
                                Color.spocoiBrand.opacity(0.22 * glow),
                                Color.spocoiBrand.opacity(0),
                            ]),
                            center: CGPoint(x: x, y: y),
                            startRadius: 0,
                            endRadius: halo
                        )
                    )
                    context.fill(
                        Path(ellipseIn: CGRect(x: x - core, y: y - core, width: core * 2, height: core * 2)),
                        with: .color(Color.spocoiBrandSecondary.opacity(0.75 * glow))
                    )
                }
            }
        }
    }

    /// A page from a notebook: a warm sheet with a fine dot grid.
    private var paper: some View {
        ZStack {
            Color.spocoiBackdropPaper
            Canvas { context, size in
                let step: CGFloat = animated ? 22 : 9
                let radius: CGFloat = animated ? 0.9 : 0.6
                var y = step
                while y < size.height {
                    var x = step
                    while x < size.width {
                        context.fill(
                            Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2)),
                            with: .color(Color.spocoiBackdropStar.opacity(0.09))
                        )
                        x += step
                    }
                    y += step
                }
            }
        }
    }

    /// Their own picture, under a veil of the canvas colour so that the
    /// conversation still reads over a bright or busy photo.
    @ViewBuilder
    private var photo: some View {
        if let image = ChatBackdropPhoto.shared.image {
            Color.clear
                .overlay(
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                )
                .clipped()
                .overlay(Color.spocoiCanvas.opacity(animated ? 0.62 : 0.25))
        }
    }
}

// MARK: - Choosing

/// The backdrops as small pictures to choose from, and below them a place
/// to bring a photo of one's own.
struct ChatBackdropPicker: View {
    @Binding var selection: String
    @State private var pickedItem: PhotosPickerItem?
    @State private var photoFailed = false

    private let columns = Array(repeating: GridItem(.flexible(), spacing: 10), count: 4)
    private var photoStore: ChatBackdropPhoto { .shared }

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            LazyVGrid(columns: columns, spacing: 14) {
                ForEach(ChatBackdrop.gallery) { backdrop in
                    Button {
                        select(backdrop)
                    } label: {
                        tile(backdrop, height: 84)
                    }
                    .buttonStyle(.spocoiPress)
                    .accessibilityAddTraits(backdrop.rawValue == selection ? .isSelected : [])
                }
            }

            Rectangle()
                .fill(Color.spocoiHairline)
                .frame(height: 1)

            ownPhoto
        }
        .sensoryFeedback(.selection, trigger: selection)
        .onChange(of: pickedItem) { _, item in
            guard let item else { return }
            Task {
                let data = try? await item.loadTransferable(type: Data.self)
                await MainActor.run {
                    if let data, photoStore.store(data) {
                        photoFailed = false
                        select(.photo)
                    } else {
                        photoFailed = true
                    }
                    pickedItem = nil
                }
            }
        }
    }

    private var ownPhoto: some View {
        HStack(alignment: .center, spacing: 14) {
            if photoStore.image != nil {
                Button {
                    select(.photo)
                } label: {
                    preview(.photo, height: 84)
                        .frame(width: 62)
                }
                .buttonStyle(.spocoiPress)
                .accessibilityLabel(L("Poza ta"))
                .accessibilityAddTraits(selection == ChatBackdrop.photo.rawValue ? .isSelected : [])
            }

            VStack(alignment: .leading, spacing: 6) {
                Text(L("Poza ta"))
                    .font(.poppins(.medium, size: 15))
                    .foregroundStyle(Color.spocoiInk)
                Text(photoFailed
                    ? L("Poza asta nu a putut fi deschisă. Încearcă alta.")
                    : L("Un loc drag, cineva apropiat. Rămâne doar pe telefonul tău."))
                    .font(.poppins(size: 13))
                    .foregroundStyle(Color.spocoiMuted)
                    .fixedSize(horizontal: false, vertical: true)

                HStack(spacing: 18) {
                    PhotosPicker(selection: $pickedItem, matching: .images) {
                        Text(photoStore.image == nil ? L("Alege din galerie") : L("Schimbă poza"))
                            .font(.poppins(.medium, size: 14))
                            .foregroundStyle(Color.spocoiTint)
                    }
                    if photoStore.image != nil {
                        Button {
                            withAnimation(.spring(duration: 0.3)) {
                                photoStore.remove()
                                if selection == ChatBackdrop.photo.rawValue {
                                    selection = ChatBackdrop.plain.rawValue
                                }
                            }
                        } label: {
                            Text(L("Scoate poza"))
                                .font(.poppins(size: 14))
                                .foregroundStyle(Color.spocoiMuted)
                        }
                    }
                }
                .padding(.top, 4)
            }
            Spacer(minLength: 0)
        }
    }

    private func select(_ backdrop: ChatBackdrop) {
        withAnimation(.spring(duration: 0.3)) { selection = backdrop.rawValue }
    }

    private func tile(_ backdrop: ChatBackdrop, height: CGFloat) -> some View {
        let isSelected = backdrop.rawValue == selection
        return VStack(spacing: 7) {
            preview(backdrop, height: height)
            Text(backdrop.label)
                .font(.poppins(isSelected ? .medium : .regular, size: 12))
                .foregroundStyle(isSelected ? Color.spocoiInk : Color.spocoiMuted)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
    }

    private func preview(_ backdrop: ChatBackdrop, height: CGFloat) -> some View {
        let isSelected = backdrop.rawValue == selection
        return ChatBackdropView(backdrop: backdrop, animated: false)
            .frame(height: height)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .strokeBorder(
                        isSelected ? Color.spocoiInk : Color.spocoiHairline,
                        lineWidth: isSelected ? 1.5 : 1
                    )
            )
    }
}
