import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function GET() {
  try {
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
      return NextResponse.json({ reports: [] });
    }

    const { data: reports, error } = await adminDb
      .from("competition_reports")
      .select("*")
      .eq("target_hmps", profile.hmps_code || "HIMSI")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json({ reports: reports || [] });
  } catch (err) {
    console.error("GET /api/reports error:", err);
    return NextResponse.json({ error: "Gagal memuat laporan." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { competition_id, reason, custom_reason, detail } = await req.json();
    const isOther = reason === "Yang lainnya:";
    const cleanCustom = String(custom_reason || "").trim();

    // Restrict: "Yang lainnya:" wajib minimal 5 karakter
    if (isOther && cleanCustom.length < 5) {
      return NextResponse.json(
        {
          error:
            "Mohon tuliskan minimal 5 karakter agar pengelola memahami kendala yang dimaksud.",
        },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabase();
    const { data: comp } = await adminDb
      .from("competitions")
      .select("id, title, uploaded_by")
      .eq("id", competition_id)
      .single();

    if (!comp) {
      return NextResponse.json({ error: "Lomba tidak ditemukan." }, { status: 404 });
    }

    const finalReason = isOther ? `Lainnya: ${cleanCustom}` : String(reason || "").trim();
    const rawDetail = String(detail || "").trim();
    const friendlyDetail =
      rawDetail ||
      `Mahasiswa melaporkan "${finalReason.toLowerCase()}" pada lomba ${comp.title}. Silakan periksa kembali data lomba melalui tombol Perbaiki Data.`;

    const { data: report, error } = await adminDb
      .from("competition_reports")
      .insert({
        competition_id: comp.id,
        competition_title: comp.title,
        target_hmps: comp.uploaded_by,
        reporter_id: user.id,
        reason: finalReason,
        detail: friendlyDetail,
        audit_status: `Tercatat untuk ${comp.uploaded_by} & Audit Prodi`,
        resolved: false,
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("POST /api/reports error:", err);
    return NextResponse.json({ error: "Gagal mengirim laporan." }, { status: 500 });
  }
}
