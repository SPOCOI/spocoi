import { redirect } from "next/navigation";
import { isLocale, localizedHref, defaultLocale, type Locale } from "@/i18n/config";

// The waitlist closed when signups opened (5 December 2026). Old links —
// emails, social posts — still land here, so send them to account creation.
export default async function WaitlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  redirect(localizedHref("/signup", locale));
}
