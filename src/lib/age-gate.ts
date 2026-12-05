import "server-only";
import { cookies } from "next/headers";

// Someone who entered an under-18 birth date can't simply go back and
// type a different one: the browser is remembered for a month. It is a
// speed bump, not a lock — clearing cookies gets around it — and it is
// one of several layers, none of which asks for an identity document.
const AGE_GATE_COOKIE = "spocoi-age-gate";
const AGE_GATE_MAX_AGE = 60 * 60 * 24 * 30;

export async function isAgeGateClosed(): Promise<boolean> {
  return (await cookies()).get(AGE_GATE_COOKIE)?.value === "1";
}

export async function closeAgeGate(): Promise<void> {
  (await cookies()).set(AGE_GATE_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: AGE_GATE_MAX_AGE,
    path: "/",
  });
}
