import type { Metadata } from "next";
import { LogoMark } from "@/components/Logo";
import { redirect } from "next/navigation";
import { unsubscribeByToken } from "@/app/actions/campaign";

export const metadata: Metadata = {
  title: "Dezabonare — spocoi",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; rezultat?: string }>;
}) {
  const { token, rezultat } = await searchParams;

  // Opening the link only shows the question. Mail scanners open every
  // link in a message, so unsubscribing on a plain visit would remove
  // people who never asked.
  async function confirm(formData: FormData) {
    "use server";
    const value = formData.get("token");
    const outcome = typeof value === "string" && value ? await unsubscribeByToken(value) : "not-found";
    redirect(`/dezabonare?rezultat=${outcome}`);
  }

  const result =
    rezultat === "ok" || rezultat === "error" || rezultat === "not-found"
      ? rezultat
      : token
        ? "ask"
        : "not-found";

  return (
    <div className="min-h-screen bg-paper px-5 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center gap-2 text-ink">
          <LogoMark className="h-5 w-5" />
          <span className="font-semibold">spocoi</span>
        </div>

        {result === "ask" && (
          <>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Te dezabonezi?</h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Dacă confirmi, nu vei mai primi niciun email de la spocoi pe această adresă.
            </p>
            <form action={confirm} className="mt-5">
              <input type="hidden" name="token" value={token} />
              <button
                type="submit"
                className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
              >
                Da, dezabonează-mă
              </button>
            </form>
          </>
        )}

        {result === "ok" && (
          <>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Te-am dezabonat.</h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Nu vei mai primi niciun email de la spocoi pe această adresă. Ne pare bine dacă ne
              vom întâlni altă dată.
            </p>
          </>
        )}

        {result === "not-found" && (
          <>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Link invalid.</h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Acest link de dezabonare nu (mai) e valabil. Dacă tot primești email-uri nedorite,
              scrie-ne la contact@spocoi.com.
            </p>
          </>
        )}

        {result === "error" && (
          <>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">A apărut o eroare.</h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Nu am putut procesa cererea acum. Încearcă din nou în câteva minute sau scrie-ne la
              contact@spocoi.com.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
