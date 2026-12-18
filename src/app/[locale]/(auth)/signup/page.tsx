import type { Metadata } from "next";
import { SignupForm } from "@/components/SignupForm";
import { getDictionary } from "@/i18n/dictionaries";
import { redirect } from "next/navigation";
import { isLocale, localizedHref, defaultLocale, type Locale } from "@/i18n/config";
import { SIGNUPS_OPEN } from "@/lib/signups";
import { pageAlternates } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  return { alternates: pageAlternates("/signup", locale), title: getDictionary(locale).auth.signUpMetaTitle, description: getDictionary(locale).auth.signUpMetaDescription };
}

export default async function SignupPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;

  if (!SIGNUPS_OPEN) redirect(localizedHref("/waitlist", locale));
  return <SignupForm locale={locale} />;
}
