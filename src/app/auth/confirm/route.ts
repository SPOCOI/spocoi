import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/** Only a path on this site: "//host" and "/\\host" are read by browsers
 * as another site, so a link in a confirmation email could otherwise send
 * a freshly signed-in person anywhere. */
function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/home";
  return next;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"));

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) redirect(next);
  }

  // A link from Supabase's own verify page arrives with a one-time code
  // instead of the token.
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) redirect(next);
  }

  // A password link that no longer works goes back to where a new one
  // is asked for, in the same language.
  if (next.endsWith("/reset-password")) {
    redirect(`${next.slice(0, -"/reset-password".length)}/forgot-password?error=expired`);
  }

  redirect("/login?error=confirm");
}
