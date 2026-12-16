import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: teamId } = await context.params;
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { role_applied, note } = await req.json();
    const adminDb = createAdminSupabase();

    const { data: team } = await adminDb
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .single();

    if (!team) {
      return NextResponse.json({ error: "Tim tidak ditemukan." }, { status: 404 });
    }
    if (team.leader_id === user.id) {
      return NextResponse.json(
        { error: "Anda adalah ketua dari tim ini." },
        { status: 400 }
      );
    }

    const { data: existing } = await adminDb
      .from("team_candidates")
      .select("id")
      .eq("team_id", teamId)
      .eq("applicant_id", user.id)
      .eq("status", "pending")
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "Anda sudah mengirim permintaan bergabung ke tim ini. Mohon tunggu konfirmasi ketua tim." },
        { status: 409 }
      );
    }

    const { data: candidate, error } = await adminDb
      .from("team_candidates")
      .insert({
        team_id: teamId,
        competition_id: team.competition_id,
        applicant_id: user.id,
        role_applied: String(role_applied || team.roles_needed?.[0] || "Anggota"),
        note: String(note || "").trim() || "Halo Kak, saya tertarik bergabung bersama tim ini.",
        status: "pending",
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ candidate }, { status: 201 });
  } catch (err) {
    console.error("POST /api/teams/[id]/apply error:", err);
    return NextResponse.json({ error: "Gagal mengirim permintaan bergabung." }, { status: 500 });
  }
}
