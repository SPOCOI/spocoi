/**
 * An admin grant replaces the account's subscriptions row. If that row is a
 * subscription the person pays for, replacing it would lose track of it
 * while Stripe or the App Store keeps charging, so the grant is refused.
 */
export function blocksGrant(existing: { source: string | null; status: string | null } | null): boolean {
  if (!existing) return false;
  if (existing.source === "stripe") {
    return existing.status === "active" || existing.status === "trialing" || existing.status === "past_due";
  }
  if (existing.source === "apple") {
    return existing.status === "active" || existing.status === "past_due";
  }
  return false;
}
