import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const adminDb = createAdminSupabase();
    const { data: team } = await adminDb
      .from("teams")
      .select("id, leader_id")
      .eq("id", id)
      .single();

    if (!team) {
      return NextResponse.json({ error: "Tim tidak ditemukan." }, { status: 404 });
    }

    if (team.leader_id !== user.id) {
      return NextResponse.json(
        { error: "Hanya ketua tim yang dapat menghapus tim ini." },
        { status: 403 }
      );
    }

    const { error } = await adminDb.from("teams").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/teams/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus tim." }, { status: 500 });
  }
}
