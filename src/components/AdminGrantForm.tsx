"use client";

import { useState, useTransition } from "react";
import { grantTier, revokeGrant, listGrants, type AdminTier, type AdminGrant } from "@/app/actions/admin";
import type { Region } from "@/lib/region";

const PLAN: Record<string, string> = { simplu: "Simplu", plus: "Plus", avansat: "Avansat" };
const COUNTRY: Record<string, string> = { MD: "Moldova", RO: "România", UE: "UE" };

const ring = { boxShadow: "inset 0 0 0 1px var(--color-line)" };
const field =
  "mt-1 w-full rounded-xl bg-paper px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus-visible:ring-2 focus-visible:ring-brand";

export function AdminGrantForm({ initialGrants }: { initialGrants: AdminGrant[] }) {
  const [email, setEmail] = useState("");
  const [tier, setTier] = useState<AdminTier>("plus");
  const [region, setRegion] = useState<Region>("MD");
  const [expiresAt, setExpiresAt] = useState("");
  const [grants, setGrants] = useState(initialGrants);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function refresh() {
    startTransition(async () => {
      const fresh = await listGrants();
      if (fresh) setGrants(fresh);
    });
  }

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await grantTier(email, tier, region, expiresAt ? new Date(expiresAt).toISOString() : null);
      if (result.status === "ok") {
        setMessage(`${email} are acum planul ${PLAN[tier]}.`);
        setEmail("");
        setExpiresAt("");
        refresh();
      } else if (result.status === "user-not-found") {
        setMessage(`Nu există niciun cont cu adresa ${email}.`);
      } else if (result.status === "not-authorized") {
        setMessage("Nu mai ești autentificat ca admin.");
      } else if (result.status === "has-subscription") {
        setMessage(`${email} are deja un abonament plătit. Un plan dăruit l-ar suprascrie, așa că nu a fost schimbat nimic.`);
      } else if (result.status === "invalid-expiry") {
        setMessage("Data de expirare trebuie să fie în viitor.");
      } else {
        setMessage("Planul nu a putut fi dăruit. Mai încearcă o dată.");
      }
    });
  }

  async function handleRevoke(targetEmail: string) {
    if (!window.confirm(`Retragi planul dăruit pentru ${targetEmail}? Contul revine la Free.`)) return;
    setMessage(null);
    startTransition(async () => {
      const result = await revokeGrant(targetEmail);
      if (result.status === "ok") {
        setMessage(`Plan retras pentru ${targetEmail}.`);
        refresh();
      } else if (result.status === "no-grant") {
        setMessage(`${targetEmail} nu are un plan dăruit de retras.`);
        refresh();
      } else {
        setMessage("Planul nu a putut fi retras. Mai încearcă o dată.");
      }
    });
  }

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-10 border-b border-line py-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <h2 className="text-lg font-semibold text-ink">Planuri dăruite de tine</h2>
        {grants.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">Încă n-ai dăruit niciun plan.</p>
        ) : (
          <ul className="mt-4">
            {grants.map((grant) => (
              <li
                key={grant.email}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 text-sm first:border-t-0"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{grant.email}</p>
                  <p className="text-xs text-ink-soft">
                    {PLAN[grant.tier] ?? grant.tier}, {COUNTRY[grant.region] ?? grant.region},{" "}
                    {grant.status !== "active"
                      ? "retras"
                      : grant.expiresAt
                        ? `până la ${new Date(grant.expiresAt).toLocaleDateString("ro-RO")}`
                        : "fără termen"}
                  </p>
                </div>
                {grant.status === "active" && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(grant.email)}
                    disabled={isPending}
                    className="rounded-full px-4 py-1.5 text-sm font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
                    style={ring}
                  >
                    Retrage planul
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={handleGrant} className="self-start rounded-3xl bg-surface p-6" style={ring}>
        <h3 className="font-semibold text-ink">Dăruiește un plan</h3>
        <div className="mt-4 space-y-3 text-sm">
          <label className="block">
            <span className="text-ink-soft">Emailul contului</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nume@exemplu.com"
              className={field}
              style={ring}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-ink-soft">Plan</span>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as AdminTier)}
                className={field}
                style={ring}
              >
                <option value="simplu">Simplu</option>
                <option value="plus">Plus</option>
                <option value="avansat">Avansat</option>
              </select>
            </label>
            <label className="block">
              <span className="text-ink-soft">Țară</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as Region)}
                className={field}
                style={ring}
              >
                <option value="MD">Moldova</option>
                <option value="RO">România</option>
                <option value="UE">Restul UE</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-ink-soft">Până la (gol înseamnă fără termen)</span>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={field}
              style={ring}
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="mt-5 rounded-full bg-brand px-5 py-2 text-sm font-medium text-on-brand outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-60"
        >
          {isPending ? "Se dăruiește…" : "Dăruiește planul"}
        </button>
        {message && (
          <p role="status" className="mt-3 text-sm text-ink-soft">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}
