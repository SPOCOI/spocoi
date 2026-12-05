import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminGrantForm } from "@/components/AdminGrantForm";
import { AdminStripeEvents } from "@/components/AdminStripeEvents";
import { AdminPricingTest } from "@/components/AdminPricingTest";
import { AdminCampaignStats } from "@/components/AdminCampaignStats";
import { AdminSiteVisits } from "@/components/AdminSiteVisits";
import { Village, SECTIONS, type SectionKey } from "@/components/admin/Village";
import { People, type Person } from "@/components/admin/People";
import { byLastMessage } from "@/lib/admin-people";
import {
  isCurrentUserAdmin,
  listGrants,
  getOverviewStats,
  getActivityStats,
  getRecentStripeEvents,
  getUserDetail,
  listUsers,
  getPricingTestResults,
  getCampaignStats,
  getCampaignDailyStats,
  getSiteVisitStats,
  getSiteVisitDailyTrend,
  getSiteVisitBreakdown,
  type AdminGrant,
  type CampaignStats,
} from "@/app/actions/admin";
import { priceTable } from "@/lib/pricing";
import type { Region } from "@/lib/region";
import { isLocale, localizedHref, defaultLocale, type Locale } from "@/i18n/config";

export const metadata: Metadata = {
  title: "Admin — spocoi",
  robots: { index: false, follow: false },
};

const COUNT_WORDS = [
  "Niciun om nu are",
  "Un om are",
  "Doi oameni au",
  "Trei oameni au",
  "Patru oameni au",
  "Cinci oameni au",
  "Șase oameni au",
  "Șapte oameni au",
  "Opt oameni au",
  "Nouă oameni au",
];

function count(value: number): string {
  return value.toLocaleString("ro-RO");
}

function money(value: number): string {
  return `$${value.toLocaleString("ro-RO", { maximumFractionDigits: 2 })}`;
}

function share(part: number, whole: number): string {
  if (!whole) return "";
  const value = (100 * part) / whole;
  return `${value > 0 && value < 1 ? value.toFixed(1).replace(".", ",") : Math.round(value)}%`;
}

/** The way here, drawn as the sequence it is. */
function Road({ steps }: { steps: { value: string; label: string; note: string }[] }) {
  return (
    <section className="grid grid-cols-2 gap-y-8 border-b border-line py-10 md:grid-cols-4">
      {steps.map((step, index) => (
        <div key={step.label} className="relative pr-6">
          {index > 0 && (
            <span
              aria-hidden="true"
              className="absolute -left-6 top-6 hidden w-4 border-t-2 border-dotted md:block"
              style={{ borderColor: "var(--color-hill-near)" }}
            />
          )}
          <p className="text-5xl font-light tabular-nums tracking-tight text-ink">{step.value}</p>
          <p className="mt-1 text-sm font-medium text-ink">{step.label}</p>
          <p className="text-xs text-ink-soft">{step.note}</p>
        </div>
      ))}
    </section>
  );
}

export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ s?: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;

  if (!(await isCurrentUserAdmin())) redirect(localizedHref("/login", locale));

  const { s } = await searchParams;
  const section: SectionKey = SECTIONS.find((item) => item.key === s)?.key ?? "oameni";

  const [overview, activity, grants, campaignStats] = await Promise.all([
    getOverviewStats(),
    getActivityStats(),
    listGrants(),
    getCampaignStats(),
  ]);

  const total = overview?.totalUsers ?? 0;
  const awake = activity?.wau ?? 0;
  const activeGrants = (grants ?? []).filter((grant) => grant.status === "active");
  // The stored estimate counts every paid plan; plans given by hand bring
  // in nothing, so they come off.
  const giftedValue = activeGrants.reduce(
    (sum, grant) => sum + (priceTable[grant.tier]?.[grant.region as Region] ?? 0),
    0,
  );
  const income = Math.max(0, (overview?.mrrEstimate ?? 0) - giftedValue);
  const paidPlans = Object.entries(overview?.tierCounts ?? {})
    .filter(([tier]) => tier !== "free")
    .reduce((sum, [, plans]) => sum + plans, 0);
  const paying = Math.max(0, paidPlans - activeGrants.length);

  const headlines: Record<SectionKey, [string, string]> = {
    oameni: [
      `${COUNT_WORDS[total] ?? `${count(total)} oameni au`} un cont.`,
      awake === 0
        ? "Săptămâna asta n-a scris nimeni."
        : awake === 1
          ? "Unul dintre ei a scris săptămâna asta."
          : `${count(awake)} dintre ei au scris săptămâna asta.`,
    ],
    campanie: [
      `${count(campaignStats?.sent ?? 0)} scrisori trimise.`,
      `${count(campaignStats?.unsubscribed ?? 0)} oameni s-au dezabonat, ${count(campaignStats?.pending ?? 0)} mai așteaptă.`,
    ],
    trafic: ["Cine trece pe la spocoi.", "Vizite numărate de noi, fără cookie-uri."],
    bani: [
      income > 0 ? `${money(income)} pe lună din abonamente.` : "Nimic încasat încă.",
      activeGrants.length === 0
        ? "Niciun plan dăruit."
        : activeGrants.length === 1
          ? "Un plan e dăruit de tine și nu aduce venit."
          : `${count(activeGrants.length)} planuri sunt dăruite de tine și nu aduc venit.`,
    ],
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Village
        basePath={localizedHref("/admin", locale)}
        accountPath={localizedHref("/account", locale)}
        section={section}
        headline={headlines[section][0]}
        subline={headlines[section][1]}
        total={total}
        awake={awake}
      />

      <main className="mx-auto max-w-6xl px-5 pb-20 md:px-10">
        {section === "oameni" && (
          <PeopleSection
            sent={campaignStats?.sent ?? 0}
            total={total}
            awake={awake}
            paying={paying}
            gifted={activeGrants.length}
          />
        )}
        {section === "campanie" && <CampaignSection stats={campaignStats} />}
        {section === "trafic" && <VisitsSection />}
        {section === "bani" && <MoneySection grants={grants ?? []} />}
      </main>
    </div>
  );
}

async function PeopleSection({
  sent,
  total,
  awake,
  paying,
  gifted,
}: {
  sent: number;
  total: number;
  awake: number;
  paying: number;
  gifted: number;
}) {
  const usersPage = await listUsers({ limit: 12, offset: 0 });
  const people: Person[] = byLastMessage(
    await Promise.all(
      (usersPage?.users ?? []).map(async (row) => ({ ...row, detail: await getUserDetail(row.email) })),
    ),
  );

  return (
    <>
      <Road
        steps={[
          { value: count(sent), label: "scrisori trimise", note: "campania de email" },
          {
            value: count(total),
            label: total === 1 ? "cont" : "conturi",
            note: sent ? `${share(total, sent)} din cei contactați` : "",
          },
          { value: count(awake), label: "au scris în 7 zile", note: total ? `${share(awake, total)} din conturi` : "" },
          {
            value: count(paying),
            label: "plătesc",
            note:
              gifted === 0
                ? ""
                : gifted === 1
                  ? "un plan e dăruit de tine"
                  : `${count(gifted)} planuri sunt dăruite de tine`,
          },
        ]}
      />
      <People initialPeople={people} initialTotal={usersPage?.total ?? 0} />
    </>
  );
}

async function CampaignSection({ stats }: { stats: CampaignStats | null }) {
  const dailyStats = await getCampaignDailyStats();
  return (
    <div className="pt-10">
      <AdminCampaignStats stats={stats} dailyStats={dailyStats} />
    </div>
  );
}

async function VisitsSection() {
  const [stats, daily, breakdown] = await Promise.all([
    getSiteVisitStats(),
    getSiteVisitDailyTrend(),
    getSiteVisitBreakdown(),
  ]);
  return (
    <div className="pt-10">
      <AdminSiteVisits stats={stats} daily={daily} breakdown={breakdown} />
    </div>
  );
}

async function MoneySection({ grants }: { grants: AdminGrant[] }) {
  const [stripeEvents, pricingTest] = await Promise.all([getRecentStripeEvents(), getPricingTestResults()]);
  return (
    <div className="space-y-4 pt-10">
      <AdminStripeEvents events={stripeEvents ?? []} />
      <AdminGrantForm initialGrants={grants} />
      <AdminPricingTest responses={pricingTest ?? []} />
    </div>
  );
}
