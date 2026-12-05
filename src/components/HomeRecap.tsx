"use client";

import { useState } from "react";
import { dismissDailyRecap, type DailyRecap } from "@/app/actions/recap";

export function HomeRecap({ recap, title, dismissLabel }: { recap: DailyRecap; title: string; dismissLabel: string }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <section className="rounded-3xl bg-surface p-5" style={{ boxShadow: "inset 0 0 0 1px var(--color-line)" }}>
      <h2 className="text-[13px] font-medium text-ink-soft">{title}</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink">{recap.summary}</p>
      <button
        type="button"
        onClick={() => {
          setDismissed(true);
          dismissDailyRecap(recap.id);
        }}
        className="mt-3 text-sm font-medium text-ink underline"
      >
        {dismissLabel}
      </button>
    </section>
  );
}
