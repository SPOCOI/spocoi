import type { SupabaseClient } from "@supabase/supabase-js";

/** How the person asked to be addressed where the language marks gender.
 * Null: they did not say, so the chat stays neutral until their own
 * words show it. */
export type AddressForm = "feminine" | "masculine";

export function parseAddressForm(value: unknown): AddressForm | null {
  return value === "feminine" || value === "masculine" ? value : null;
}

/** Read on its own, and forgiving, so that the chat keeps working if the
 * column is not in the database yet. */
export async function readAddressForm(supabase: SupabaseClient, userId: string): Promise<AddressForm | null> {
  const { data, error } = await supabase.from("profiles").select("address_form").eq("id", userId).maybeSingle();
  if (error) return null;
  return parseAddressForm((data as { address_form?: unknown } | null)?.address_form);
}

export async function writeAddressForm(
  supabase: SupabaseClient,
  userId: string,
  form: AddressForm | null,
): Promise<boolean> {
  const { error } = await supabase.from("profiles").update({ address_form: form }).eq("id", userId);
  if (error) console.error("writeAddressForm failed:", error);
  return !error;
}
