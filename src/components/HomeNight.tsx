"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { submitMoodCheckin, type MoodState, type MoodValue } from "@/app/actions/mood";
import { HOME_MESSAGE_KEY } from "@/components/HomeTalk";

// The unlit side of the moon: a shade of the sky it hangs in, in either theme.
const MOON_SHADE = "color-mix(in srgb, var(--color-ink) 14%, var(--color-paper))";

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
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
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
          style={{ fill: MOON_SHADE, transition: "cx 900ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </g>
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
    <section className="text-center">
      {/* The moon sits in the glow the backdrop paints at the top of the page. */}
      <div className="mx-auto mt-6 h-24 w-24 md:mt-14">
        <Moon phase={mood.phase} />
      </div>

      <h1 className="mt-8 min-h-[2.75rem] text-balance text-4xl font-semibold tracking-tight">{greeting}</h1>
      <p className="mt-2 min-h-[1.75rem] text-lg text-ink-soft">{period?.line}</p>

      <div className="mt-7 grid min-h-[48px] grid-cols-3 gap-2">
        {period?.answers.map((label, index) => (
          <button
            key={label}
            type="button"
            disabled={picked !== null}
            aria-pressed={picked === index}
            onClick={() => pick(index)}
            className={`min-h-[48px] rounded-full border px-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand active:scale-[0.97] ${
              picked === index
                ? "border-transparent bg-brand text-on-brand"
                : "border-line bg-surface/70 text-ink hover:bg-surface disabled:opacity-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-ink-faint">
        {t.moonPhase.replace("{phase}", String(mood.phase))}
        {mood.trend ? `, ${trendWord}` : ""}
      </p>
    </section>
  );
}
