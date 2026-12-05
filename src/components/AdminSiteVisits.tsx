import type { SiteVisitStats, SiteVisitBreakdown } from "@/app/actions/admin";
import { Figures, Tally } from "@/components/admin/Figures";

const DEVICE_LABELS: Record<string, string> = {
  mobile: "Mobil",
  desktop: "Calculator",
  tablet: "Tabletă",
  necunoscut: "Necunoscut",
};

export function AdminSiteVisits({
  stats,
  daily,
  breakdown,
}: {
  stats: SiteVisitStats | null;
  daily: number[] | null;
  breakdown: SiteVisitBreakdown | null;
}) {
  if (!stats) return <p className="text-sm text-ink-soft">Vizitele nu au putut fi citite acum.</p>;

  const week = daily ?? [];
  const tallest = Math.max(1, ...week);

  return (
    <div>
      <section className="border-b border-line pb-10">
        <Figures
          items={[
            { value: stats.today, label: "azi" },
            { value: stats.last7d, label: "în 7 zile" },
            { value: stats.last30d, label: "în 30 de zile" },
            { value: stats.total, label: "de la început" },
          ]}
        />
      </section>

      {week.length > 1 && (
        <section className="border-b border-line py-10">
          <h2 className="text-lg font-semibold text-ink">Ultimele {week.length} zile</h2>
          <div className="mt-6 flex h-32 items-end gap-3" role="img" aria-label={`Vizite pe zi: ${week.join(", ")}`}>
            {week.map((visits, index) => (
              <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-xs tabular-nums text-ink-soft">{visits}</span>
                <div
                  className="w-full rounded-t-lg"
                  style={{
                    height: `${Math.max(3, (80 * visits) / tallest)}%`,
                    background: index === week.length - 1 ? "var(--color-brand)" : "var(--color-hill-near)",
                  }}
                />
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-soft">Ultima coloană e ziua de azi.</p>
        </section>
      )}

      {breakdown && (
        <section className="grid gap-10 py-10 sm:grid-cols-3">
          <Tally
            title="Pagini, 30 de zile"
            rows={breakdown.topPages.map((row) => ({ name: row.path, count: row.count }))}
          />
          <Tally
            title="Țări, 30 de zile"
            rows={breakdown.topCountries.map((row) => ({ name: row.country, count: row.count }))}
          />
          <Tally
            title="Dispozitive, 30 de zile"
            rows={Object.entries(breakdown.deviceCounts).map(([device, visits]) => ({
              name: DEVICE_LABELS[device] ?? device,
              count: visits,
            }))}
          />
        </section>
      )}

      <p className="text-xs text-ink-soft">
        Numărăm singuri, fără cookie-uri. Pentru browsere și rata de părăsire, vezi{" "}
        <a
          href="https://vercel.com/spocoi/spocoi/analytics"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-ink"
        >
          Vercel Analytics
        </a>
        .
      </p>
    </div>
  );
}
