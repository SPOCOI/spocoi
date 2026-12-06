import type { Metadata } from "next";
import { AppConfirmed } from "@/components/AppConfirmed";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, defaultLocale, type Locale } from "@/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  return { title: getDictionary(locale).auth.appConfirmedMetaTitle, robots: { index: false, follow: false } };
}

/** Where the confirmation email sent after signing up in the phone app ends. */
export default async function AppConfirmedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  return <AppConfirmed locale={locale} />;
}
