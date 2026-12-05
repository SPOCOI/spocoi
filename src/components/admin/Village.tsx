import Link from "next/link";
import { LogoMark } from "@/components/Logo";

// The top of the admin: the same ridges as the home page, with one house
// for each account. It is the only illustrated place in the panel; the
// sections below it stay plain.

function ridge(crest: number[]): string {
  const points = crest.map((value, index) => ({ x: (100 * index) / (crest.length - 1), y: 100 * value }));
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    d += ` Q${prev.x},${prev.y} ${(prev.x + cur.x) / 2},${(prev.y + cur.y) / 2}`;
    if (i === points.length - 1) d += ` L${cur.x},${cur.y}`;
  }
  return `${d} L100,100 L0,100 Z`;
}

function Hill({ crest, fill, height }: { crest: number[]; fill: string; height: string }) {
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

/** One account, drawn as a house. The window is lit when its person wrote
 *  something in the last seven days. */
export function House({
  awake,
  className = "",
  style,
}: {
  awake: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg viewBox="0 0 24 24" className={`overflow-visible ${className}`} style={style} aria-hidden="true">
      <path d="M1,11 L12,2 L23,11 L21,11 L21,24 L3,24 L3,11 Z" style={{ fill: "var(--color-hill-house)" }} />
      {awake ? (
        <>
          <rect x="13" y="14" width="4.5" height="5.5" rx="0.6" fill="#ffc700" opacity="0.55" style={{ filter: "blur(2.5px)" }} />
          <rect x="13" y="14" width="4.5" height="5.5" rx="0.6" fill="#ffe27a" />
        </>
      ) : (
        <rect x="13" y="14" width="4.5" height="5.5" rx="0.6" style={{ fill: "var(--color-hill-near)" }} opacity="0.35" />
      )}
    </svg>
  );
}

// Where each house stands: left offset and height on the ridge, in %.
const PLOTS: [number, number][] = [
  [14, 18], [31, 30], [47, 24], [62, 34], [76, 20], [88, 28], [22, 26], [39, 21],
  [55, 31], [69, 25], [82, 32], [8, 24], [27, 33], [43, 29], [58, 22], [72, 31],
  [93, 22], [18, 31], [35, 23], [51, 33], [66, 21], [79, 27], [4, 30], [97, 30],
];

export const SECTIONS = [
  { key: "oameni", label: "Oameni" },
  { key: "campanie", label: "Campanie" },
  { key: "trafic", label: "Trafic" },
  { key: "bani", label: "Bani" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];

export function Village({
  basePath,
  accountPath,
  section,
  headline,
  subline,
  total,
  awake,
}: {
  basePath: string;
  accountPath: string;
  section: SectionKey;
  headline: string;
  subline: string;
  /** Accounts in all, and how many of them wrote in the last seven days. */
  total: number;
  awake: number;
}) {
  // Past the plots there are, the hill shows the same share of lit windows
  // rather than every account.
  const houses = Math.min(total, PLOTS.length);
  const lit = total > 0 ? Math.min(houses, Math.max(awake > 0 ? 1 : 0, Math.round((awake / total) * houses))) : 0;
  const compact = section !== "oameni";

  return (
    <header
      className="relative overflow-hidden"
      style={{ background: "linear-gradient(to bottom, var(--color-paper) 25%, var(--color-sky-low))" }}
    >
      <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 pt-6 md:px-10">
        <Link href={accountPath} className="flex items-center gap-2 text-sm font-semibold text-ink">
          <LogoMark className="h-5 w-5" />
          spocoi
        </Link>
        <nav aria-label="Secțiuni admin" className="flex gap-1 text-sm">
          {SECTIONS.map((item) => (
            <Link
              key={item.key}
              href={item.key === "oameni" ? basePath : `${basePath}?s=${item.key}`}
              aria-current={item.key === section ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 transition-colors ${
                item.key === section ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <div
        className={`relative z-10 mx-auto max-w-6xl px-5 md:px-10 ${
          compact ? "pb-32 pt-8 md:pb-36" : "pb-44 pt-12 md:pb-52 md:pt-16"
        }`}
      >
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink md:text-[2.75rem]">{headline}</h1>
        <p className="mt-2 text-lg font-light text-ink-soft md:text-xl">{subline}</p>
      </div>

      <div className={`absolute inset-x-0 bottom-0 ${compact ? "h-28 md:h-32" : "h-44 md:h-52"}`} aria-hidden="true">
        <Hill crest={[0.62, 0.3, 0.48, 0.2, 0.34, 0.58, 0.44]} fill="var(--color-hill-far)" height="100%" />
        <Hill crest={[0.4, 0.58, 0.3, 0.22, 0.46, 0.6, 0.5]} fill="var(--color-hill-mid)" height="72%" />
        {PLOTS.slice(0, houses).map(([left, bottom], index) => (
          <House
            key={index}
            awake={index < lit}
            className={`absolute ${houses > 12 ? "w-5 md:w-6" : "w-7 md:w-9"}`}
            style={{ left: `${left}%`, bottom: `${bottom}%` }}
          />
        ))}
        <Hill crest={[0.7, 0.4, 0.55, 0.75, 0.5, 0.3, 0.45]} fill="var(--color-hill-near)" height="40%" />
      </div>

      {!compact && (
        <p className="absolute bottom-3 right-5 z-10 hidden max-w-md text-right text-xs text-ink-soft sm:block md:right-10">
          {total > PLOTS.length
            ? "Casele arată ce parte din conturi a scris în ultimele 7 zile: fereastră aprinsă, om activ."
            : "O casă pentru fiecare cont. Fereastra e aprinsă dacă omul a scris în ultimele 7 zile."}
        </p>
      )}
    </header>
  );
}
