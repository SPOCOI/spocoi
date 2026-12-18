import "server-only";
import { getResend } from "@/lib/resend";
import type { Locale } from "@/i18n/config";
import { bonusMonthsForPosition } from "@/lib/waitlist-bonus";

const FROM_ADDRESS = process.env.WAITLIST_FROM_EMAIL ?? "spocoi <hello@mail.spocoi.com>";

// Where the team is told about each new signup.
const NOTIFY_ADDRESS = process.env.WAITLIST_NOTIFY_EMAIL ?? "hello@spocoi.com";

/** French uses "vous"; German and Italian the informal form, like the site. */
const TEXT: Record<
  Locale,
  { subject: string; heading: string; intro: string; position: string; bonus: (months: number) => string; signature: string }
> = {
  ro: {
    subject: "Ești pe waitlist-ul spocoi",
    heading: "Ești pe listă.",
    intro:
      "Mulțumim că te-ai înscris. spocoi se deschide în ziua în care 150 de oameni sunt pe listă, iar atunci îți scriem.",
    position: "Poziția ta",
    bonus: (months) => months === 1 ? "La deschidere primești <strong>o lună de PLUS gratuit</strong>." : `La deschidere primești <strong>${months} luni de PLUS gratuit</strong>.`,
    signature: "— echipa spocoi",
  },
  en: {
    subject: "You're on the spocoi waitlist",
    heading: "You're on the list.",
    intro: "Thanks for signing up. spocoi opens the day 150 people are on the list, and we will write to you that day.",
    position: "Your position",
    bonus: (months) => months === 1 ? "At opening you get <strong>1 month of PLUS free</strong>." : `At opening you get <strong>${months} months of PLUS free</strong>.`,
    signature: "— the spocoi team",
  },
  fr: {
    subject: "Vous êtes sur la liste d'attente de spocoi",
    heading: "Vous êtes sur la liste.",
    intro:
      "Merci de votre inscription. spocoi ouvrira le jour où 150 personnes seront sur la liste, et nous vous écrirons ce jour-là.",
    position: "Votre position",
    bonus: (months) => `À l'ouverture, vous recevrez <strong>${months} mois de PLUS offert${months === 1 ? "" : "s"}</strong>.`,
    signature: "— l'équipe spocoi",
  },
  de: {
    subject: "Du stehst auf der Warteliste von spocoi",
    heading: "Du stehst auf der Liste.",
    intro:
      "Danke, dass du dich eingetragen hast. spocoi öffnet an dem Tag, an dem 150 Menschen auf der Liste stehen, und dann schreiben wir dir.",
    position: "Deine Position",
    bonus: (months) => months === 1 ? "Zur Eröffnung bekommst du <strong>1 Monat PLUS gratis</strong>." : `Zur Eröffnung bekommst du <strong>${months} Monate PLUS gratis</strong>.`,
    signature: "– das spocoi-Team",
  },
  it: {
    subject: "Sei nella lista d'attesa di spocoi",
    heading: "Sei nella lista.",
    intro:
      "Grazie per la tua iscrizione. spocoi apre il giorno in cui nella lista ci saranno 150 persone, e quel giorno ti scriviamo.",
    position: "La tua posizione",
    bonus: (months) => months === 1 ? "All'apertura ricevi <strong>1 mese di PLUS gratis</strong>." : `All'apertura ricevi <strong>${months} mesi di PLUS gratis</strong>.`,
    signature: "— il team di spocoi",
  },
};

function buildSubject(locale: Locale): string {
  return TEXT[locale].subject;
}

function buildHtml(locale: Locale, position: number): string {
  const text = TEXT[locale];
  const months = bonusMonthsForPosition(position);

  const heading = text.heading;
  const intro = text.intro;
  const positionLabel = text.position;
  const tierIntro = months ? text.bonus(months) : "";
  const signature = text.signature;

  return `<!DOCTYPE html>
<html lang="${locale}">
  <body style="margin:0;padding:0;background-color:#FAFAFC;font-family:'Poppins',Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAFAFC;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:32px 32px 8px 32px;">
                <span style="font-size:20px;font-weight:700;color:#202836;">spocoi</span>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 0 32px;">
                <h1 style="margin:0;font-size:22px;font-weight:600;color:#202836;">${heading}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 32px 0 32px;">
                <p style="margin:0;font-size:15px;line-height:1.6;color:#4B5563;">${intro}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFABF;border-radius:12px;">
                  <tr>
                    <td style="padding:16px 20px;">
                      <p style="margin:0;font-size:13px;color:#5C4F00;text-transform:uppercase;letter-spacing:0.04em;">${positionLabel}</p>
                      <p style="margin:4px 0 0 0;font-size:28px;font-weight:700;color:#202836;">#${position}</p>
                      ${
                        months
                          ? `<p style="margin:8px 0 0 0;font-size:14px;color:#202836;">${tierIntro}</p>`
                          : ""
                      }
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 32px 32px;">
                <p style="margin:0;font-size:14px;color:#4B5563;">${signature}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendWaitlistConfirmationEmail(
  email: string,
  locale: Locale,
  position: number,
): Promise<void> {
  await getResend().emails.send({
    from: FROM_ADDRESS,
    to: email,
    subject: buildSubject(locale),
    html: buildHtml(locale, position),
  });
}

/** Tells the team about a new signup; plain text, no user-facing copy. */
export async function sendWaitlistNotification(email: string, locale: Locale, position: number): Promise<void> {
  await getResend().emails.send({
    from: FROM_ADDRESS,
    to: NOTIFY_ADDRESS,
    subject: `Waitlist #${position}: ${email}`,
    text: `New waitlist signup\nEmail: ${email}\nLanguage: ${locale}\nPosition: ${position}\nBonus months: ${bonusMonthsForPosition(position)}`,
  });
}
