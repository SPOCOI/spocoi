"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { CampaignStats, CampaignDayStats, CampaignRecipientRow } from "@/app/actions/admin";
import { getCampaignRecipientsForDay } from "@/app/actions/admin";
import { Figures } from "@/components/admin/Figures";

const STATUS_FILTERS = [
  { key: "all", label: "Toate" },
  { key: "delivered", label: "Livrate" },
  { key: "opened", label: "Deschise" },
  { key: "clicked", label: "Cu click" },
  { key: "bounced", label: "Respinse" },
  { key: "complained", label: "Marcate spam" },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]["key"];

// A recipient's delivery_status only ever holds their LATEST event (e.g. "clicked"
// implies delivered+opened already happened) — filtering by an earlier stage in
// this chain must therefore match every status that supersedes it.
const STATUS_INCLUDES: Record<Exclude<StatusFilter, "all">, string[]> = {
  delivered: ["delivered", "opened", "clicked"],
  opened: ["opened", "clicked"],
  clicked: ["clicked"],
  bounced: ["bounced"],
  complained: ["complained"],
};

const STATUS: Record<string, { label: string; dot: string }> = {
  clicked: { label: "a dat click", dot: "var(--color-brand)" },
  opened: { label: "a deschis", dot: "var(--color-hill-house)" },
  delivered: { label: "livrat", dot: "var(--color-hill-near)" },
  sent: { label: "trimis", dot: "var(--color-line)" },
  bounced: { label: "respins", dot: "#c2410c" },
  complained: { label: "marcat spam", dot: "#c2410c" },
};

const ring = { boxShadow: "inset 0 0 0 1px var(--color-line)" };

function dayLabel(day: string): string {
  const date = new Date(day);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" });
}

export function AdminCampaignStats({
  stats,
  dailyStats,
}: {
  stats: CampaignStats | null;
  dailyStats: CampaignDayStats[] | null;
}) {
  const days = dailyStats ?? [];
  const [selectedDay, setSelectedDay] = useState<string | null>(days[0]?.day ?? null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [recipients, setRecipients] = useState<CampaignRecipientRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isPending, startTransition] = useTransition();

  const selectedDayStats = days.find((d) => d.day === selectedDay) ?? null;

  useEffect(() => {
    if (selectedDay) loadDay(selectedDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function loadDay(day: string) {
    setSelectedDay(day);
    setLoaded(false);
    startTransition(async () => {
      const rows = await getCampaignRecipientsForDay(day);
      setRecipients(rows ?? []);
      setLoaded(true);
    });
  }

  const filteredRecipients = useMemo(() => {
    if (statusFilter === "all") return recipients;
    const allowed = STATUS_INCLUDES[statusFilter];
    return recipients.filter((r) => r.deliveryStatus && allowed.includes(r.deliveryStatus));
  }, [recipients, statusFilter]);

  if (!stats) return <p className="text-sm text-ink-soft">Campania nu a putut fi citită acum.</p>;

  return (
    <div>
      <section className="border-b border-line pb-10">
        <Figures
          items={[
            { value: stats.total, label: "contacte" },
            { value: stats.sent, label: "trimise" },
            { value: stats.pending, label: "în așteptare" },
            { value: stats.unsubscribed, label: "dezabonați" },
            { value: stats.failed, label: "eșuate" },
          ]}
        />
      </section>

      {days.length > 0 && (
        <section className="py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">O zi de trimitere</h2>
            <label>
              <span className="sr-only">Alege ziua</span>
              <select
                value={selectedDay ?? ""}
                onChange={(e) => loadDay(e.target.value)}
                className="rounded-full bg-surface px-4 py-2 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand"
                style={ring}
              >
                {days.map((d) => (
                  <option key={d.day} value={d.day}>
                    {dayLabel(d.day)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedDayStats && (
            <div className="mt-8">
              <Figures
                size="md"
                items={[
                  { value: selectedDayStats.sent, label: "trimise" },
                  { value: selectedDayStats.delivered, label: "livrate" },
                  { value: selectedDayStats.opened, label: "deschise" },
                  { value: selectedDayStats.clicked, label: "cu click" },
                  { value: selectedDayStats.bounced, label: "respinse" },
                  { value: selectedDayStats.complained, label: "marcate spam" },
                ]}
              />
            </div>
          )}

          <div className="mt-10 flex flex-wrap gap-2">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(f.key)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand ${
                    active ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
                  }`}
                  style={active ? undefined : ring}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 max-h-[28rem] overflow-y-auto">
            {!loaded || isPending ? (
              <p className="py-4 text-sm text-ink-soft">Se încarcă…</p>
            ) : filteredRecipients.length === 0 ? (
              <p className="py-4 text-sm text-ink-soft">Nimeni din ziua asta nu se potrivește cu filtrul.</p>
            ) : (
              <ul>
                {filteredRecipients.map((r) => {
                  const status = STATUS[r.deliveryStatus ?? ""];
                  return (
                    <li
                      key={r.email}
                      className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-line py-3 text-sm first:border-t-0"
                    >
                      <span className="min-w-0 flex-1 truncate text-ink">{r.email}</span>
                      <span className="flex w-32 items-center gap-2 text-ink-soft">
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: status?.dot ?? "var(--color-line)" }}
                        />
                        {status?.label ?? "fără stare"}
                      </span>
                      <span className="w-40 text-right text-xs tabular-nums text-ink-soft">
                        {r.sentAt ? new Date(r.sentAt).toLocaleString("ro-RO") : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      <p className="text-xs text-ink-soft">
        Scrisorile pleacă eșalonat de pe mail.spocoi.com. Detaliile fiecărui email sunt în{" "}
        <a href="https://resend.com/emails" target="_blank" rel="noreferrer" className="underline hover:text-ink">
          Resend
        </a>
        .
      </p>
    </div>
  );
}
