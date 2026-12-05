import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getMobileUser } from "@/lib/supabase/mobile";

/**
 * Deletes one conversation and, through the foreign key, every message in
 * it. Things spocoi remembered from it stay (memory_entries only loses the
 * link back) — those are managed separately.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getMobileUser(request);
  if (!auth) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { user, supabase } = auth;
  const { id } = await params;

  const { data, error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    console.error("ios/conversation/[id]/delete failed:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
  if (!data || data.length === 0) return NextResponse.json({ status: "not-found" }, { status: 404 });
  return NextResponse.json({ status: "ok" });
}
