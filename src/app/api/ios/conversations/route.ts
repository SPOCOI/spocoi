import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { putAwayOpenConversation } from "@/lib/conversation-switch";

const HISTORY_LIMIT = 60;
const PREVIEW_LENGTH = 140;

type Row = {
  id: string;
  started_at: string;
  ended_at: string | null;
  messages: { content: string; created_at: string }[];
};

/**
 * The conversations a person can go back to: every one that still has
 * something they wrote in it. Messages are removed after 30 days (see
 * 20260914175313_message_retention_job.sql), so older ones drop out of
 * this list on their own.
 */
export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;

  const { data, error } = await supabase
    .from("conversations")
    .select("id, started_at, ended_at, messages!inner(content, created_at)")
    .eq("user_id", user.id)
    .eq("messages.role", "user")
    .order("started_at", { ascending: false })
    .order("created_at", { referencedTable: "messages", ascending: true })
    .limit(1, { referencedTable: "messages" })
    .limit(HISTORY_LIMIT);

  if (error) {
    console.error("ios/conversations GET failed:", error);
    return NextResponse.json({ error: "db-error" }, { status: 500 });
  }

  const conversations = ((data as Row[] | null) ?? [])
    .filter((row) => row.messages.length > 0)
    .map((row) => {
      const first = row.messages[0];
      const text = first.content.replace(/\s+/g, " ").trim();
      return {
        id: row.id,
        startedAt: first.created_at,
        preview: text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH).trimEnd()}…` : text,
        isOpen: row.ended_at === null,
      };
    });

  return NextResponse.json({ conversations });
}

/** Starts a fresh conversation and makes it the open one. */
export async function POST(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;

  const putAway = await putAwayOpenConversation(supabase, user.id);
  if (!putAway.ok) return NextResponse.json({ status: "error" }, { status: 500 });

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({ user_id: user.id })
    .select("id")
    .single();

  if (error) {
    console.error("ios/conversations POST failed:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
  return NextResponse.json({ status: "ok", conversationId: created.id });
}
