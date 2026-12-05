import type { StripeEventSummary } from "@/app/actions/admin";

export function AdminStripeEvents({ events }: { events: StripeEventSummary[] }) {
  return (
    <section className="border-b border-line pb-10">
      <h2 className="text-lg font-semibold text-ink">Ce s-a întâmplat în Stripe</h2>
      {events.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">Nicio plată și niciun abonament nou în ultima vreme.</p>
      ) : (
        <ul className="mt-4">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-line py-3 text-sm first:border-t-0"
            >
              <span className="text-ink">{event.description}</span>
              <span className="text-xs text-ink-soft">{new Date(event.created * 1000).toLocaleString("ro-RO")}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
