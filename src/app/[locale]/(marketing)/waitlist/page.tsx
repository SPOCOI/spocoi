import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { WaitlistForm } from "@/components/WaitlistForm";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, localizedHref, defaultLocale, type Locale } from "@/i18n/config";
import { REGION_HEADER, resolveRegion, type Region } from "@/lib/region";
import { pageAlternates } from "@/lib/site";
import { SIGNUPS_OPEN } from "@/lib/signups";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const t = getDictionary(locale).waitlist;
  return { alternates: pageAlternates("/waitlist", locale), title: t.metaTitle, description: t.metaDescription };
}

export default async function WaitlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  // Once signups reopen, old waitlist links lead to account creation.
  if (SIGNUPS_OPEN) redirect(localizedHref("/signup", locale));
  const t = getDictionary(locale).waitlist;

  const headersList = await headers();
  const region = (headersList.get(REGION_HEADER) as Region | null) ?? resolveRegion(undefined);

  return (
    <section className="mx-auto max-w-3xl px-5 pb-24 pt-20 text-center md:pt-28">
      <h1 className="text-balance text-[clamp(1.75rem,1.2rem+3vw,3rem)] font-semibold leading-tight tracking-tight">
        {t.title}
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-balance text-lg text-ink-soft">{t.sub}</p>
      <div className="mx-auto mt-9 max-w-md">
        <WaitlistForm locale={locale} region={region} />
        <p className="mt-4 text-xs text-ink-faint">{t.formHint}</p>
      </div>
      <p className="mx-auto mt-10 max-w-xl rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-soft">
        {t.bonus}
      </p>
    </section>
  );
}
