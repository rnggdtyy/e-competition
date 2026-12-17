import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { status } = await req.json();
    if (!["accepted", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Status tidak dikenali." }, { status: 400 });
    }

    const adminDb = createAdminSupabase();
    const { data: cand } = await adminDb
      .from("team_candidates")
      .select("*, team:teams(*), applicant:profiles(full_name)")
      .eq("id", id)
      .single();

    if (!cand) {
      return NextResponse.json({ error: "Permintaan kandidat tidak ditemukan." }, { status: 404 });
    }

    if (cand.team?.leader_id && cand.team.leader_id !== user.id) {
      return NextResponse.json(
        { error: "Hanya ketua tim yang dapat memproses permintaan ini." },
        { status: 403 }
      );
    }

    if (status === "accepted" && cand.team) {
      const currentMembers: string[] = Array.isArray(cand.team.members) ? cand.team.members : [];
      if (currentMembers.length >= (cand.team.max_members || 3)) {
        return NextResponse.json(
          { error: "Kuota tim sudah penuh!" },
          { status: 400 }
        );
      }
      await adminDb.from("team_candidates").update({ status }).eq("id", id);

      const applicantName = cand.applicant?.full_name || "Mahasiswa";
      const memberLabel = `${applicantName} (${cand.role_applied})`;
      const nextMembers = currentMembers.includes(memberLabel)
        ? currentMembers
        : [...currentMembers, memberLabel];
      if (!currentMembers.includes(memberLabel)) {
        await adminDb
          .from("teams")
          .update({ members: nextMembers })
          .eq("id", cand.team_id);
      }
      return NextResponse.json({
        ok: true,
        status,
        isFull: nextMembers.length >= (cand.team.max_members || 3),
      });
    }

    await adminDb.from("team_candidates").update({ status }).eq("id", id);
    return NextResponse.json({ ok: true, status, isFull: false });
  } catch (err) {
    console.error("PATCH /api/candidates/[id] error:", err);
    return NextResponse.json({ error: "Gagal memproses permintaan kandidat." }, { status: 500 });
  }
}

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

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminDb = createAdminSupabase();
    const { data: cand } = await adminDb
      .from("team_candidates")
      .select("id, applicant_id, status")
      .eq("id", id)
      .single();

    if (!cand) {
      return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
    }

    if (cand.applicant_id !== user.id) {
      return NextResponse.json(
        { error: "Hanya pelamar yang dapat membatalkan pengajuan ini." },
        { status: 403 }
      );
    }

    if (cand.status !== "pending") {
      return NextResponse.json(
        { error: "Pengajuan yang sudah diproses tidak dapat dibatalkan." },
        { status: 400 }
      );
    }

    await adminDb.from("team_candidates").delete().eq("id", id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/candidates/[id] error:", err);
    return NextResponse.json({ error: "Gagal membatalkan pengajuan." }, { status: 500 });
  }
}
