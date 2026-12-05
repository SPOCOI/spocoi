import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { putAwayOpenConversation } from "@/lib/conversation-switch";
import { listConversationHistory } from "@/lib/conversation-history";

/** The conversations a person can go back to — see listConversationHistory. */
export async function GET(request: NextRequest) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;

  const conversations = await listConversationHistory(supabase, user.id);
  if (!conversations) return NextResponse.json({ error: "db-error" }, { status: 500 });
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
