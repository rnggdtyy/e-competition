import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { formatDateID } from "@/lib/constants";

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

    const adminDb = createAdminSupabase();
    const { data: profile } = await adminDb
      .from("profiles")
      .select("role, hmps_code")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") {
      return NextResponse.json({ error: "Akses khusus Pengelola HMPS." }, { status: 403 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.action === "archive") {
      updates.status = "arsip";
      updates.archived_at = new Date().toISOString();
    } else if (body.action === "unarchive") {
      updates.status = body.previousStatus || "tayang";
      updates.archived_at = null;
    } else if (body.action === "publish") {
      updates.status = "tayang";
      updates.archived_at = null;
      if (body.deadline) updates.date_label = formatDateID(body.deadline);
    } else if (body.action === "republish") {
      if (!body.deadline) {
        return NextResponse.json({ error: "Tentukan tanggal tenggat terbaru." }, { status: 400 });
      }
      updates.status = "tayang";
      updates.deadline = body.deadline;
      updates.date_label = formatDateID(body.deadline);
      updates.archived_at = null;
    } else {
      const asDraft = Boolean(body.asDraft);
      if (!asDraft && body.link && !/^https?:\/\/.+/i.test(String(body.link))) {
        return NextResponse.json(
          {
            error:
              "Tautan pendaftaran belum dapat dikenali. Silakan awali dengan https:// agar halaman pendaftaran dapat langsung dibuka mahasiswa.",
          },
          { status: 400 }
        );
      }

      if (body.title !== undefined) updates.title = String(body.title).trim();
      if (body.organizer !== undefined) updates.organizer = String(body.organizer).trim();
      if (body.description !== undefined) updates.description = String(body.description).trim();
      if (body.categories !== undefined) updates.categories = body.categories;
      if (body.scale !== undefined) updates.scale = body.scale;
      if (body.fee !== undefined) updates.fee = Math.max(0, Number(body.fee) || 0);
      if (body.deadline !== undefined) {
        updates.deadline = body.deadline;
        updates.date_label = asDraft ? "Draft" : formatDateID(body.deadline);
      }
      if (body.quota !== undefined) updates.quota = String(body.quota).trim();
      if (body.pic !== undefined) updates.pic = String(body.pic).trim();
      if (body.link !== undefined) updates.link = String(body.link).trim();
      if (body.poster_url !== undefined) updates.poster_url = String(body.poster_url).trim();
      updates.status = asDraft ? "draft" : "tayang";
      updates.archived_at = null;
    }

    const { data: updated, error } = await adminDb
      .from("competitions")
      .update(updates)
      .eq("id", id)
      .select("*, teams(*), comments:competition_comments(*)")
      .single();

    if (error) throw error;

    // Jika sedang memperbaiki data dari banner Laporan Mahasiswa, otomatis tandai selesai
    let resolvedReport = false;
    if (body.fixingReportId && !body.asDraft) {
      await adminDb
        .from("competition_reports")
        .update({ resolved: true })
        .eq("id", body.fixingReportId);
      resolvedReport = true;
    }

    return NextResponse.json({ competition: updated, resolvedReport });
  } catch (err) {
    console.error("PATCH /api/competitions/[id] error:", err);
    return NextResponse.json({ error: "Gagal memperbarui lomba." }, { status: 500 });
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
    const { data: profile } = await adminDb
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") {
      return NextResponse.json({ error: "Akses khusus Pengelola HMPS." }, { status: 403 });
    }

    const { error } = await adminDb.from("competitions").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/competitions/[id] error:", err);
    return NextResponse.json({ error: "Gagal menghapus lomba." }, { status: 500 });
  }
}
