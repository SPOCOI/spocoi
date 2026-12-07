import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HeroHorizon } from "@/components/HeroHorizon";
import { HomeNight } from "@/components/HomeNight";
import { HomeRecap } from "@/components/HomeRecap";
import { HomeTalk } from "@/components/HomeTalk";
import { isAdultConfirmed } from "@/lib/adult-confirmation";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, localizedHref, defaultLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { listConversations } from "@/app/actions/conversations";
import { getMoodState, type MoodState } from "@/app/actions/mood";
import { getOrCreateDailyRecap } from "@/app/actions/recap";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  return { title: getDictionary(locale).appHome.metaTitle, robots: { index: false, follow: false } };
}

/** Where a signed-in person lands: the same screen the iOS app opens on. */
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const t = getDictionary(locale).appHome;
  const tChat = getDictionary(locale).chat;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(localizedHref("/login", locale));

  // The age check lives on the chat page; nothing here loads before it.
  if (!(await isAdultConfirmed(supabase, user.id))) redirect(localizedHref("/chat", locale));

  const [mood, conversations] = await Promise.all([getMoodState(), listConversations()]);
  const moodState: MoodState = mood ?? { phase: 0, checkedInToday: true, trend: null };
  // The recap is an extra: if it can't be made, the page opens without it.
  const recap = moodState.checkedInToday
    ? await getOrCreateDailyRecap(locale).catch((error) => {
        console.error("home: daily recap failed:", error);
        return null;
      })
    : null;

  return (
    <div className="relative min-h-dvh overflow-hidden">
      {/* The open sky of the site's first page, not a framed panel. */}
      <HeroHorizon />
      <div className="relative mx-auto flex w-full max-w-xl flex-col gap-5 px-5 pb-[clamp(10rem,22vw,17rem)] pt-4">
        <header className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <Link
              href={localizedHref("/account", locale)}
              aria-label={t.accountLabel}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink-soft hover:text-ink"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
                <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.6" />
                <path
                  d="M4.5 20c1.2-3.8 4.3-6 7.5-6s6.3 2.2 7.5 6"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <HomeNight initialMood={moodState} labels={t} chatHref={localizedHref("/chat", locale)} />

        <Link
          href={localizedHref("/chat", locale)}
          className="block rounded-full bg-brand px-6 py-3.5 text-center font-semibold text-on-brand transition-transform hover:scale-[1.01] active:scale-[0.98]"
        >
          {conversations.length > 0 ? t.continueChat : t.startChat}
        </Link>

        <HomeTalk chatHref={localizedHref("/chat", locale)} placeholder={t.orWrite} sendLabel={tChat.sendLabel} />

        {recap && <HomeRecap recap={recap} title={t.recapTitle} dismissLabel={t.recapDismiss} />}

        <p className="px-1 text-center text-[13px] leading-relaxed text-ink-soft">{t.closing}</p>
      </div>
    </div>
  );
}
