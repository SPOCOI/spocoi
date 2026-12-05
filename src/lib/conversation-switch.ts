import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A person has one open conversation at a time (see the unique index in
 * 20260914162520_one_open_conversation.sql). Before another one becomes
 * the open one, the current one is put away: closed if anything was said
 * in it, removed if it is still empty, so the history never fills with
 * blank entries.
 */
export async function putAwayOpenConversation(
  supabase: SupabaseClient,
  userId: string,
  keepId?: string,
): Promise<{ ok: boolean }> {
  const { data: open, error } = await supabase
    .from("conversations")
    .select("id")
    .eq("user_id", userId)
    .is("ended_at", null);
  if (error) return { ok: false };

  for (const conversation of open ?? []) {
    if (conversation.id === keepId) continue;
    const { count } = await supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversation.id);

    const result =
      (count ?? 0) === 0
        ? await supabase.from("conversations").delete().eq("id", conversation.id).eq("user_id", userId)
        : await supabase
            .from("conversations")
            .update({ ended_at: new Date().toISOString() })
            .eq("id", conversation.id)
            .eq("user_id", userId);
    if (result.error) return { ok: false };
  }
  return { ok: true };
}
