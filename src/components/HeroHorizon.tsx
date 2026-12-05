// What sits behind the home hero: a sky that warms toward the ground, the
// moon's glow behind the mark, a few stars in the margins, and soft ridges
// with one small house, its light on — the same house the app opens on.
// It takes its colours from the theme, so it sits in the page, not on it.

/** A ridge line: heights (0 = top, 1 = bottom) at evenly spaced points,
 *  joined into one soft curve. Mirrors HillShape in the iOS app. */
export function ridge(crest: number[]): string {
  const points = crest.map((value, index) => ({
    x: (100 * index) / (crest.length - 1),
    y: 100 * value,
  }));
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    d += ` Q${prev.x},${prev.y} ${(prev.x + cur.x) / 2},${(prev.y + cur.y) / 2}`;
    if (i === points.length - 1) d += ` L${cur.x},${cur.y}`;
  }
  return `${d} L100,100 L0,100 Z`;
}

export function Hill({ crest, fill, height }: { crest: number[]; fill: string; height: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-x-0 bottom-0 w-full"
      style={{ height }}
    >
      <path d={ridge(crest)} style={{ fill }} />
    </svg>
  );
}

// Kept to the margins and the strip above the moon, clear of the type.
const STARS: { x: number; y: number; r: number; o: number; wide?: boolean }[] = [
  { x: 30, y: 5, r: 1.2, o: 0.6 }, { x: 44, y: 9, r: 0.9, o: 0.4 },
  { x: 61, y: 4, r: 1.1, o: 0.5 }, { x: 72, y: 10, r: 0.9, o: 0.4 },
  { x: 5, y: 12, r: 1.4, o: 0.7, wide: true }, { x: 11, y: 30, r: 1, o: 0.45, wide: true },
  { x: 3, y: 47, r: 1.1, o: 0.5, wide: true }, { x: 15, y: 56, r: 0.9, o: 0.35, wide: true },
  { x: 8, y: 66, r: 1.2, o: 0.5, wide: true }, { x: 18, y: 16, r: 0.9, o: 0.4, wide: true },
  { x: 95, y: 9, r: 1.3, o: 0.65, wide: true }, { x: 88, y: 24, r: 1, o: 0.45, wide: true },
  { x: 97, y: 40, r: 1.1, o: 0.5, wide: true }, { x: 85, y: 52, r: 0.9, o: 0.35, wide: true },
  { x: 92, y: 63, r: 1.2, o: 0.5, wide: true }, { x: 82, y: 13, r: 0.9, o: 0.4, wide: true },
];

export function HeroHorizon() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ background: "linear-gradient(to bottom, var(--color-paper) 30%, var(--color-sky-low))" }}
    >
      {/* The moon's light, behind the mark at the top of the hero. */}
      <div
        className="hero-glow absolute left-1/2 top-[1.5rem] h-[14rem] w-[14rem] -translate-x-1/2 rounded-full blur-3xl md:top-[3.5rem]"
        style={{ background: "var(--color-moon-glow)" }}
      />

      {STARS.map((star, index) => (
        <span
          key={index}
          className={`hero-star absolute rounded-full ${star.wide ? "hidden md:block" : ""}`}
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.r * 2,
            height: star.r * 2,
            opacity: star.o,
            background: "var(--color-star)",
            animationDuration: `${5 + (index % 5) * 1.3}s`,
            animationDelay: `${-(index * 1.9)}s`,
          }}
        />
      ))}

      <div className="absolute inset-x-0 bottom-0 h-[clamp(8rem,20vw,15rem)]">
        <Hill crest={[0.62, 0.3, 0.48, 0.2, 0.34, 0.58, 0.44]} fill="var(--color-hill-far)" height="100%" />
        <Hill crest={[0.4, 0.58, 0.3, 0.22, 0.46, 0.6, 0.5]} fill="var(--color-hill-mid)" height="72%" />
        <svg
          viewBox="0 0 36 34"
          className="absolute bottom-[45%] left-[26%] w-[clamp(2.25rem,3.6vw,3.25rem)] overflow-visible"
        >
          <defs>
            <filter id="horizon-window" x="-300%" y="-300%" width="700%" height="700%">
              <feGaussianBlur stdDeviation="2.4" />
            </filter>
          </defs>
          <ellipse cx="4" cy="18" rx="4" ry="16" style={{ fill: "var(--color-hill-house)" }} />
          <path
            d="M11,22 L22,13 L33,22 L31,22 L31,34 L13,34 L13,22 Z"
            style={{ fill: "var(--color-hill-house)" }}
          />
          <rect x="23" y="24" width="4" height="5" rx="0.5" fill="#ffc700" filter="url(#horizon-window)" />
          <rect x="23" y="24" width="4" height="5" rx="0.5" fill="#ffe27a" />
        </svg>
        <Hill crest={[0.7, 0.4, 0.55, 0.75, 0.5, 0.3, 0.45]} fill="var(--color-hill-near)" height="40%" />
      </div>
    </div>
  );
}
