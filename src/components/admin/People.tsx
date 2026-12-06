"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  listUsers,
  getUserDetail,
  grantTier,
  revokeGrant,
  type AdminTier,
  type AdminUserRow,
} from "@/app/actions/admin";
import type { Region } from "@/lib/region";
import { House } from "@/components/admin/Village";
import { byLastMessage, type Person } from "@/lib/admin-people";

export type { Person };

const PAGE_SIZE = 12;
const WEEK = 7 * 24 * 60 * 60 * 1000;

const PLAN: Record<string, string> = { free: "Free", simplu: "Simplu", plus: "Plus", avansat: "Avansat" };
const COUNTRY: Record<string, string> = { MD: "Moldova", RO: "România", UE: "UE" };

function day(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
}

function isAwake(person: Person, now: number): boolean {
  const last = person.detail?.lastActivity;
  return !!last && now - new Date(last).getTime() < WEEK;
}

function planNote(person: Person): string {
  if (person.detail?.subscriptionSource === "admin") return "dăruit";
  if (person.tier === "free") return "";
  if (person.detail?.subscriptionSource === "apple") return "App Store";
  return "plătit";
}

async function withDetails(rows: AdminUserRow[]): Promise<Person[]> {
  const people = await Promise.all(rows.map(async (row) => ({ ...row, detail: await getUserDetail(row.email) })));
  return byLastMessage(people);
}


const ring = { boxShadow: "inset 0 0 0 1px var(--color-line)" };

export function People({ initialPeople, initialTotal }: { initialPeople: Person[]; initialTotal: number }) {
  const [people, setPeople] = useState(initialPeople);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [openEmail, setOpenEmail] = useState<string | null>(initialPeople[0]?.email ?? null);
  const [loading, startLoading] = useTransition();
  // Read once: a house does not flip between renders.
  const [now] = useState(() => Date.now());
  const firstRun = useRef(true);

  function load(nextSearch: string, nextPage: number) {
    startLoading(async () => {
      const result = await listUsers({ search: nextSearch, limit: PAGE_SIZE, offset: nextPage * PAGE_SIZE });
      const rows = await withDetails(result?.users ?? []);
      setPeople(rows);
      setTotal(result?.total ?? 0);
      setOpenEmail((current) => (rows.some((row) => row.email === current) ? current : (rows[0]?.email ?? null)));
    });
  }

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => load(search, 0), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const open = people.find((person) => person.email === openEmail) ?? null;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-10 pt-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Oamenii</h2>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Caută după email</span>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="nume@exemplu.com"
              className="w-full rounded-full bg-surface px-4 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus-visible:ring-2 focus-visible:ring-brand"
              style={ring}
            />
          </label>
        </div>

        {people.length === 0 ? (
          <p className="mt-8 text-sm text-ink-soft">
            {search ? "Niciun cont nu se potrivește cu căutarea." : "Încă nu și-a făcut nimeni cont."}
          </p>
        ) : (
          <ul className={`mt-4 transition-opacity ${loading ? "opacity-50" : ""}`}>
            {people.map((person) => {
              const selected = person.email === openEmail;
              const last = day(person.detail?.lastActivity);
              return (
                <li key={person.email}>
                  <button
                    type="button"
                    onClick={() => setOpenEmail(person.email)}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand ${
                      selected ? "bg-surface" : "hover:bg-surface/60"
                    }`}
                    style={selected ? ring : undefined}
                  >
                    <House awake={isAwake(person, now)} className="w-6 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{person.email}</span>
                      <span className="block text-xs text-ink-soft">
                        {COUNTRY[person.region ?? ""] ?? "țară necunoscută"}, din {day(person.createdAt)}
                      </span>
                    </span>
                    <span className="hidden text-right sm:block">
                      <span className="block text-sm text-ink">{PLAN[person.tier] ?? person.tier}</span>
                      <span className="block text-xs text-ink-soft">{planNote(person)}</span>
                    </span>
                    <span className="w-24 shrink-0 text-right sm:w-28">
                      <span className="block text-sm tabular-nums text-ink">{person.detail?.messages ?? 0} mesaje</span>
                      <span className="block text-xs text-ink-soft">{last ? `ultimul, ${last}` : "n-a scris încă"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm text-ink-soft">
            <button
              type="button"
              disabled={page === 0 || loading}
              onClick={() => {
                setPage(page - 1);
                load(search, page - 1);
              }}
              className="rounded-full px-4 py-2 font-medium text-ink disabled:opacity-40"
              style={ring}
            >
              Înapoi
            </button>
            <span>
              Pagina {page + 1} din {pages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= pages || loading}
              onClick={() => {
                setPage(page + 1);
                load(search, page + 1);
              }}
              className="rounded-full px-4 py-2 font-medium text-ink disabled:opacity-40"
              style={ring}
            >
              Înainte
            </button>
          </div>
        )}
      </div>

      {open && (
        <PersonCard
          key={open.email}
          person={open}
          awake={isAwake(open, now)}
          onChanged={() => load(search, page)}
        />
      )}
    </section>
  );
}

function PersonCard({ person, awake, onChanged }: { person: Person; awake: boolean; onChanged: () => void }) {
  const gifted = person.detail?.subscriptionSource === "admin" && person.detail.subscriptionStatus === "active";
  const paid = person.tier !== "free" && !gifted;
  const [editing, setEditing] = useState(false);
  const [tier, setTier] = useState<AdminTier>(person.tier === "free" ? "simplu" : (person.tier as AdminTier));
  const [expires, setExpires] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  const region: Region = person.region === "RO" || person.region === "UE" ? person.region : "MD";

  function finish(status: string, done: string) {
    if (status === "ok") {
      setMessage(done);
      setEditing(false);
      onChanged();
    } else if (status === "not-authorized") {
      setMessage("Nu mai ești autentificat ca admin.");
    } else if (status === "has-subscription") {
      setMessage("Are deja un abonament plătit. Nu a fost schimbat nimic.");
    } else if (status === "invalid-expiry") {
      setMessage("Data de expirare trebuie să fie în viitor.");
    } else if (status === "no-grant") {
      setMessage("Nu are un plan dăruit de retras.");
    } else {
      setMessage("Nu a mers. Mai încearcă o dată.");
    }
  }

  function gift() {
    startBusy(async () => {
      const result = await grantTier(person.email, tier, region, expires ? new Date(expires).toISOString() : null);
      finish(result.status, `Plan ${PLAN[tier]} dăruit.`);
    });
  }

  function takeBack() {
    if (!window.confirm(`Retragi planul dăruit pentru ${person.email}? Contul revine la Free.`)) return;
    startBusy(async () => {
      const result = await revokeGrant(person.email);
      finish(result.status, "Plan retras.");
    });
  }

  const facts: [string, string][] = [
    [
      "Plan",
      `${PLAN[person.tier] ?? person.tier}${
        gifted
          ? `, dăruit${person.detail?.expiresAt ? ` până la ${day(person.detail.expiresAt)}` : ", fără termen"}`
          : ""
      }`,
    ],
    ["Țară", COUNTRY[person.region ?? ""] ?? "necunoscută"],
    ["Cont din", day(person.createdAt) ?? ""],
    ["Conversații", String(person.detail?.conversations ?? 0)],
    ["Mesaje", String(person.detail?.messages ?? 0)],
    ["Ultimul mesaj", day(person.detail?.lastActivity) ?? "n-a scris încă"],
  ];

  return (
    <aside className="self-start rounded-3xl bg-surface p-6 lg:sticky lg:top-6" style={ring}>
      <div className="flex items-start gap-3">
        <House awake={awake} className="mt-1 w-9 shrink-0" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{person.email}</p>
          <p className="text-sm text-ink-soft">{awake ? "A scris săptămâna asta." : "N-a scris în ultimele 7 zile."}</p>
        </div>
      </div>

      <dl className="mt-6 space-y-3 text-sm">
        {facts.map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4">
            <dt className="text-ink-soft">{term}</dt>
            <dd className="text-right font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      {paid ? (
        <p className="mt-6 text-xs leading-relaxed text-ink-soft">
          Are un abonament plătit. Un plan dăruit l-ar înlocui, așa că de aici nu se poate schimba.
        </p>
      ) : editing ? (
        <div className="mt-6 space-y-3">
          <label className="block text-sm">
            <span className="text-ink-soft">Plan</span>
            <select
              value={tier}
              onChange={(event) => setTier(event.target.value as AdminTier)}
              className="mt-1 w-full rounded-xl bg-paper px-3 py-2 text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand"
              style={ring}
            >
              <option value="simplu">Simplu</option>
              <option value="plus">Plus</option>
              <option value="avansat">Avansat</option>
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-ink-soft">Până la (gol înseamnă fără termen)</span>
            <input
              type="date"
              value={expires}
              onChange={(event) => setExpires(event.target.value)}
              className="mt-1 w-full rounded-xl bg-paper px-3 py-2 text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand"
              style={ring}
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={gift}
              disabled={busy}
              className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-on-brand disabled:opacity-60"
            >
              Dăruiește planul
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink"
              style={ring}
            >
              Renunță
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setMessage(null);
            }}
            className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-on-brand"
          >
            {gifted ? "Schimbă planul" : "Dăruiește un plan"}
          </button>
          {gifted && (
            <button
              type="button"
              onClick={takeBack}
              disabled={busy}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink disabled:opacity-60"
              style={ring}
            >
              Retrage planul
            </button>
          )}
        </div>
      )}

      {message && (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {message}
        </p>
      )}

      <p className="mt-6 text-xs leading-relaxed text-ink-soft">
        Aici se văd doar cifre. Ce scrie omul în conversații nu apare nicăieri în panou.
      </p>
    </aside>
  );
}
