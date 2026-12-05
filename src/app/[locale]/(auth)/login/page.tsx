import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, defaultLocale, type Locale } from "@/i18n/config";
import { pageAlternates } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  return { alternates: pageAlternates("/login", locale), title: getDictionary(locale).auth.signInMetaTitle, description: getDictionary(locale).auth.signInMetaDescription };
}

export default async function LoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;

  return <LoginForm locale={locale} />;
}
