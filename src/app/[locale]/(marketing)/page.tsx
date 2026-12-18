import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { HeroHorizon } from "@/components/HeroHorizon";
import { LogoMark } from "@/components/Logo";
import { CRISIS_ZONE_HEADER, getCrisisResources, resolveCrisisZoneHeader } from "@/lib/crisis";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, localizedHref, defaultLocale, type Locale } from "@/i18n/config";
import { SITE_URL, pageAlternates } from "@/lib/site";
import { SIGNUPS_OPEN, START_PATH } from "@/lib/signups";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  return { alternates: pageAlternates("/", locale) };
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const t = getDictionary(locale).home;
  const w = getDictionary(locale).waitlist;

  const headersList = await headers();
  const crisisZone = resolveCrisisZoneHeader(headersList.get(CRISIS_ZONE_HEADER));
  const crisis = getCrisisResources(crisisZone, locale);
  const crisisLine = crisis.lines[0];

  // Tells search engines who runs the site, so the brand name resolves to
  // one entity instead of a guess.
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "spocoi",
        legalName: "SPOKOI SRL",
        url: SITE_URL,
        logo: `${SITE_URL}/icon.svg`,
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "spocoi",
        url: SITE_URL,
        inLanguage: ["ro", "en"],
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "FAQPage",
        inLanguage: locale,
        mainEntity: t.faq.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <section className="relative overflow-hidden">
        <HeroHorizon />
        <div className="relative mx-auto max-w-4xl px-5 pb-[clamp(11rem,24vw,18rem)] pt-20 text-center md:pt-28">
        <div className="mb-8 flex justify-center">
          <LogoMark className="h-14 w-14" />
        </div>
        <h1 className="text-balance text-[clamp(1.875rem,1rem+4vw,3.75rem)] font-semibold leading-tight tracking-tight">
          {t.heroTitle1}
          <br />
          <span className="text-brand-deep">{t.heroTitle2}</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-balance text-lg text-ink-soft">
          {t.heroSub}
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={localizedHref(START_PATH, locale)}
            className="w-full rounded-full bg-brand px-7 py-3.5 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.03] sm:w-auto"
          >
            {SIGNUPS_OPEN ? t.ctaStart : w.cta}
          </Link>
          <Link
            href={localizedHref("/pricing", locale)}
            className="w-full rounded-full border border-line px-7 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-surface sm:w-auto"
          >
            {t.ctaPricing}
          </Link>
        </div>
        <p className="mt-6 text-xs text-ink-faint">{SIGNUPS_OPEN ? t.heroNote : w.note}</p>
        </div>
      </section>

      <section id="features" className="border-y border-line bg-surface/60">
        <div className="mx-auto max-w-5xl px-5 py-20">
          <h2 className="mx-auto max-w-2xl text-balance text-center text-[clamp(1.5rem,0.6rem+2.2vw,2.25rem)] font-semibold tracking-tight">
            {t.featuresTitle}
          </h2>

          {/* Each idea is shown, not just claimed: a moment in someone's
              week, what they wrote, and how spocoi answers. */}
          <div className="mt-14 flex flex-col gap-14 md:gap-20">
            {t.moments.map((moment, index) => (
              <article key={moment.title} className="grid items-center gap-7 md:grid-cols-2 md:gap-14">
                <div className={index % 2 === 1 ? "md:order-2" : undefined}>
                  <h3 className="text-balance text-xl font-semibold tracking-tight md:text-2xl">
                    {moment.title}
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-ink-soft">{moment.body}</p>
                </div>
                <figure className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
                  <figcaption className="text-center text-xs text-ink-faint">{moment.when}</figcaption>
                  <div className="mt-4 flex flex-col gap-3 text-[15px] leading-relaxed">
                    <p className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-user-bubble px-4 py-3">
                      <span className="sr-only">{t.momentsYou}: </span>
                      {moment.user}
                    </p>
                    <p className="mr-auto max-w-[88%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
                      <span className="sr-only">spocoi: </span>
                      {moment.reply}
                    </p>
                  </div>
                </figure>
              </article>
            ))}
          </div>
          <p className="mt-8 text-center text-xs text-ink-faint">{t.momentsNote}</p>

          <div className="mx-auto mt-14 max-w-2xl border-t border-line pt-10 text-center">
            <h3 className="text-xl font-semibold tracking-tight md:text-2xl">{t.privacyTitle}</h3>
            <p className="mt-3 text-base leading-relaxed text-ink-soft">{t.privacyBody}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pt-20">
        <h2 className="text-balance text-[clamp(1.5rem,0.6rem+2.2vw,2.25rem)] font-semibold tracking-tight">
          {t.faqTitle}
        </h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {t.faq.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-ink-faint transition-transform group-open:rotate-180"
                >
                  <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <p className="pb-5 pr-8 text-base leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-16">
        <div className="rounded-2xl border border-line bg-surface p-7 text-sm leading-relaxed text-ink-soft">
          <strong className="text-ink">{t.disclaimerStrong}</strong> {t.disclaimerBody}{" "}
          {crisis.emergency}
          {crisisLine ? (
            <>
              {" "}
              {t.disclaimerOr} {/* Only Romania's line is a common-noun phrase; the others are names. */}
              {crisisZone === "RO"
                ? crisisLine.label.charAt(0).toLowerCase() + crisisLine.label.slice(1)
                : crisisLine.label} ({crisisLine.number}{crisisLine.hours ? `, ${crisisLine.hours}` : ""})
            </>
          ) : null}
          {t.disclaimerElse}{" "}
          <Link href={localizedHref("/legal/ai-disclaimer", locale)} className="underline hover:text-ink">
            {t.disclaimerLink}
          </Link>
          .
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-24 text-center">
        <h2 className="text-balance text-[clamp(1.5rem,0.9rem+2.5vw,2.25rem)] font-semibold tracking-tight">
          {t.closingTitle}
        </h2>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">{t.closingSub}</p>
        <Link
          href={localizedHref(START_PATH, locale)}
          className="mt-8 inline-block rounded-full bg-brand px-7 py-3.5 text-sm font-semibold text-on-brand transition-transform hover:scale-[1.03]"
        >
          {SIGNUPS_OPEN ? t.ctaCreate : w.cta}
        </Link>
      </section>
    </>
  );
}
