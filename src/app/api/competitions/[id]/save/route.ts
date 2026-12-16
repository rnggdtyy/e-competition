import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminDb = createAdminSupabase();
    const { data: existing } = await adminDb
      .from("saved_competitions")
      .select("competition_id")
      .eq("user_id", user.id)
      .eq("competition_id", id)
      .maybeSingle();

    if (existing) {
      await adminDb
        .from("saved_competitions")
        .delete()
        .eq("user_id", user.id)
        .eq("competition_id", id);
      return NextResponse.json({ saved: false });
    } else {
      await adminDb
        .from("saved_competitions")
        .insert({ user_id: user.id, competition_id: id });
      return NextResponse.json({ saved: true });
    }
  } catch (err) {
    console.error("POST /api/competitions/[id]/save error:", err);
    return NextResponse.json({ error: "Gagal mengubah status simpan." }, { status: 500 });
  }
}
