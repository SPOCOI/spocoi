"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { submitMoodCheckin, type MoodState, type MoodValue } from "@/app/actions/mood";
import { Hill } from "@/components/HeroHorizon";
import { HOME_MESSAGE_KEY } from "@/components/HomeTalk";

// The night sky of the iOS home screen: dark in both themes.
const NIGHT_TOP = "#2a3550";
const NIGHT_BOTTOM = "#141925";
const HILL_FAR = "#232c44";
const HILL_MID = "#1a2134";
const HOUSE = "#0e121c";
const MOON_SHADE = "#323e5c";

// Fixed positions so the sky never reshuffles.
const STARS: { x: number; y: number; r: number; o: number }[] = [
  { x: 7, y: 40, r: 1.1, o: 0.75 }, { x: 16, y: 42, r: 0.7, o: 0.45 }, { x: 27, y: 37, r: 0.9, o: 0.55 },
  { x: 36, y: 48, r: 0.6, o: 0.4 }, { x: 44, y: 35, r: 1.2, o: 0.8 }, { x: 53, y: 40, r: 0.7, o: 0.45 },
  { x: 74, y: 8, r: 0.8, o: 0.5 }, { x: 93, y: 13, r: 1, o: 0.6 }, { x: 82, y: 5, r: 0.6, o: 0.4 },
  { x: 12, y: 56, r: 0.7, o: 0.35 }, { x: 31, y: 59, r: 0.6, o: 0.3 }, { x: 95, y: 48, r: 0.8, o: 0.45 },
  { x: 48, y: 54, r: 0.6, o: 0.3 }, { x: 20, y: 50, r: 0.5, o: 0.35 }, { x: 60, y: 22, r: 0.5, o: 0.3 },
];

// How far the shadow has slid off the disc, per phase (0 = new, 6 = full).
const SHADOW_X = [50, 62, 74, 86, 98, 112, 150];

type Period = { line: string; answers: string[]; messages: string[] };

export type HomeNightLabels = {
  greetingMorning: string;
  greetingDay: string;
  greetingEvening: string;
  periods: { morning: Period; day: Period; evening: Period; night: Period };
  moonPhase: string;
  trendBetter: string;
  trendWorse: string;
  trendSame: string;
};

// An answer, in the order the labels list them: hard, in between, good.
const MOOD: MoodValue[] = ["worse", "same", "better"];

const noSubscription = () => () => {};

function Moon({ phase }: { phase: number }) {
  const shadowX = SHADOW_X[Math.max(0, Math.min(6, phase))];
  return (
    <svg viewBox="0 0 100 100" className="relative h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="home-moon-light" cx="38%" cy="34%" r="75%">
          <stop offset="0%" stopColor="#ffe895" />
          <stop offset="100%" stopColor="#efaf00" />
        </radialGradient>
        <clipPath id="home-moon-disc">
          <circle cx="50" cy="50" r="48" />
        </clipPath>
      </defs>
      <g clipPath="url(#home-moon-disc)">
        <rect width="100" height="100" fill="url(#home-moon-light)" />
        <circle cx="34" cy="38" r="9" fill="#b07200" opacity="0.14" />
        <circle cx="52" cy="66" r="12" fill="#b07200" opacity="0.1" />
        <circle
          cx={shadowX}
          cy="50"
          r="48"
          fill={MOON_SHADE}
          style={{ transition: "cx 900ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </g>
    </svg>
  );
}

function Homestead() {
  return (
    <svg viewBox="0 0 33 32" className="h-full w-full" aria-hidden="true">
      <ellipse cx="4" cy="16" rx="4" ry="16" fill={HOUSE} />
      <path d="M11 20 L22 11 L33 20 L31 20 L31 32 L13 32 L13 20 Z" fill={HOUSE} />
      <rect x="23" y="22" width="4" height="5" rx="0.5" fill="#fde882" style={{ filter: "drop-shadow(0 0 3px #ffc700)" }} />
    </svg>
  );
}

export function HomeNight({
  initialMood,
  labels: t,
  chatHref,
}: {
  initialMood: MoodState;
  labels: HomeNightLabels;
  chatHref: string;
}) {
  const router = useRouter();
  const [mood, setMood] = useState(initialMood);
  const [picked, setPicked] = useState<number | null>(null);
  // The visitor's own clock; unknown while the server renders.
  const hour = useSyncExternalStore(
    noSubscription,
    () => new Date().getHours(),
    () => null,
  );

  const greeting =
    hour === null ? "" : hour >= 5 && hour < 12 ? t.greetingMorning : hour >= 12 && hour < 18 ? t.greetingDay : t.greetingEvening;
  const period =
    hour === null
      ? null
      : hour >= 5 && hour < 12
        ? t.periods.morning
        : hour >= 12 && hour < 18
          ? t.periods.day
          : hour >= 18 && hour < 23
            ? t.periods.evening
            : t.periods.night;

  /** The answer counts as today's check-in (once a day; later answers
   * leave the moon where it is), then opens the chat already said. */
  async function pick(index: number) {
    if (picked !== null || !period) return;
    setPicked(index);
    window.sessionStorage.setItem(HOME_MESSAGE_KEY, period.messages[index]);
    const next = await submitMoodCheckin(MOOD[index]);
    const moved = !!next && next.phase !== mood.phase;
    if (next) setMood(next);
    // Long enough to see the moon move before the page changes.
    window.setTimeout(() => router.push(chatHref), moved ? 900 : 150);
  }

  const trendWord = mood.trend === "better" ? t.trendBetter : mood.trend === "worse" ? t.trendWorse : t.trendSame;

  return (
    <section className="overflow-hidden rounded-[2rem] text-white" style={{ background: NIGHT_BOTTOM }}>
      <div
        className="relative h-[290px] sm:h-[340px]"
        style={{ background: `linear-gradient(to bottom, ${NIGHT_TOP}, ${HILL_FAR})` }}
      >
        <div aria-hidden="true" className="absolute inset-0">
          {STARS.map((star, index) => (
            <span
              key={index}
              className="hero-star absolute rounded-full bg-white"
              style={{
                left: `${star.x}%`,
                top: `${star.y}%`,
                width: star.r * 2,
                height: star.r * 2,
                opacity: star.o,
                animationDuration: `${5 + (index % 5) * 1.3}s`,
                animationDelay: `${-(index * 1.9)}s`,
              }}
            />
          ))}

          {/* The moon rises from behind the far ridge. */}
          <div className="absolute right-[8%] top-[60%] h-[108px] w-[108px] -translate-y-1/2">
            <div
              className="hero-glow absolute -inset-8 rounded-full blur-2xl"
              style={{ background: "rgb(255 199 0 / 0.28)" }}
            />
            <Moon phase={mood.phase} />
          </div>

          <Hill crest={[0.62, 0.3, 0.48, 0.2, 0.34, 0.58, 0.44]} fill={HILL_FAR} height="36%" />
          <Hill crest={[0.4, 0.58, 0.3, 0.22, 0.46, 0.6, 0.5]} fill={HILL_MID} height="27%" />
          <div className="absolute bottom-[20%] left-[26%] h-[42px] w-[43px]">
            <Homestead />
          </div>
          <Hill crest={[0.7, 0.4, 0.55, 0.75, 0.5, 0.3, 0.45]} fill={NIGHT_BOTTOM} height="15%" />
        </div>

        <div className="relative px-6 pt-6">
          <h1 className="min-h-[2.4rem] text-3xl font-light tracking-tight">{greeting}</h1>
          <p className="mt-1 min-h-[1.5rem] text-[15px] text-white/70">{period?.line}</p>
        </div>
      </div>

      <div className="px-6 pb-6 pt-2">
        <div className="grid min-h-[46px] grid-cols-3 gap-2">
          {period?.answers.map((label, index) => (
            <button
              key={label}
              type="button"
              disabled={picked !== null}
              aria-pressed={picked === index}
              onClick={() => pick(index)}
              className={`min-h-[46px] rounded-full px-2 text-sm font-medium outline-none ring-1 ring-inset transition-colors focus-visible:ring-2 focus-visible:ring-[#ffc700] active:scale-[0.97] ${
                picked === index
                  ? "bg-[#ffc700] text-[#202836] ring-transparent"
                  : "bg-white/[0.12] ring-white/[0.16] hover:bg-white/20 disabled:opacity-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-white/50">
          {t.moonPhase.replace("{phase}", String(mood.phase))}
          {mood.trend ? `, ${trendWord}` : ""}
        </p>
      </div>
    </section>
  );
}
