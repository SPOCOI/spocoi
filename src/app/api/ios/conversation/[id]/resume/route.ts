import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";
import { putAwayOpenConversation } from "@/lib/conversation-switch";

/** Goes back to an earlier conversation: it becomes the open one again. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;
  const { id } = await params;

  const { data: target } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!target) return NextResponse.json({ status: "not-found" }, { status: 404 });

  const putAway = await putAwayOpenConversation(supabase, user.id, id);
  if (!putAway.ok) return NextResponse.json({ status: "error" }, { status: 500 });

  const { error } = await supabase
    .from("conversations")
    .update({ ended_at: null })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    console.error("ios/conversation/[id]/resume failed:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
  return NextResponse.json({ status: "ok", conversationId: id });
}
