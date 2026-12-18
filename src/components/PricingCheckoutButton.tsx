"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createCheckoutSession } from "@/app/actions/billing";
import { localizedHref, type Locale } from "@/i18n/config";
import type { PaidTier } from "@/lib/stripe";
import { START_PATH } from "@/lib/signups";

export function PricingCheckoutButton({
  tier,
  locale,
  label,
  redirectingLabel,
  errorLabel,
  className,
}: {
  tier: PaidTier;
  locale: Locale;
  label: string;
  redirectingLabel: string;
  errorLabel: string;
  className?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  async function handleClick() {
    setStatus("loading");
    const result = await createCheckoutSession(tier, locale).catch(() => ({ status: "error" as const, message: undefined }));

    if (result.status === "ok") {
      window.location.href = result.url;
      return;
    }

    if (result.message === "not-authenticated") {
      router.push(localizedHref(START_PATH, locale));
      return;
    }

    // The plan they already pay for is changed from the account page.
    if (result.message === "already-subscribed") {
      router.push(localizedHref("/account", locale));
      return;
    }

    setStatus("error");
  }

  return (
    <div>
      <button type="button" onClick={handleClick} disabled={status === "loading"} className={className}>
        {status === "loading" ? redirectingLabel : label}
      </button>
      {status === "error" && <p className="mt-2 text-xs text-red-600">{errorLabel}</p>}
    </div>
  );
}
