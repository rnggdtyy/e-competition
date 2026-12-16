import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { ARCHIVE_TTL_MS, formatDateID } from "@/lib/constants";

export async function GET() {
  try {
    const adminDb = createAdminSupabase();

    // Auto-hapus lomba di Arsip yang sudah lewat 7 hari (retensi 7 hari)
    const cutoffIso = new Date(Date.now() - ARCHIVE_TTL_MS).toISOString();
    await adminDb
      .from("competitions")
      .delete()
      .eq("status", "arsip")
      .lt("archived_at", cutoffIso);

    const { data: competitions, error } = await adminDb
      .from("competitions")
      .select("*, teams(*), comments:competition_comments(*)")
      .order("created_at", { ascending: false });

    if (error) throw error;

    // Sort nested comments chronologically
    const normalized = (competitions || []).map((c) => ({
      ...c,
      teams: (c.teams || []).sort(
        (a: { created_at: string }, b: { created_at: string }) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
      comments: (c.comments || []).sort(
        (a: { created_at: string }, b: { created_at: string }) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    }));

    return NextResponse.json({ competitions: normalized });
  } catch (err) {
    console.error("GET /api/competitions error:", err);
    return NextResponse.json(
      { error: "Gagal memuat daftar lomba dari database." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
    }

    const adminDb = createAdminSupabase();
    const { data: profile } = await adminDb
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") {
      return NextResponse.json(
        { error: "Hanya akun Pengelola HMPS yang dapat mengunggah lomba." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const asDraft = Boolean(body.asDraft);
    const title = String(body.title || "").trim() || (asDraft ? "Draft Lomba" : "");
    const organizer = String(body.organizer || "").trim() || (asDraft ? profile.full_name : "");
    const description = String(body.description || "").trim() || (asDraft ? "Deskripsi sedang disusun." : "");
    const categories: string[] = Array.isArray(body.categories) && body.categories.length
      ? body.categories
      : asDraft
      ? ["Teknologi & Coding"]
      : [];
    const scale = ["Daerah", "Nasional", "Internasional"].includes(body.scale)
      ? body.scale
      : "Nasional";
    const fee = Number(body.fee ?? 0);
    const deadline = String(body.deadline || (asDraft ? "2027-01-15" : "")).trim();
    const quota = String(body.quota || "1 - 3 orang").trim();
    const pic = String(body.pic || (asDraft ? "https://instagram.com/himsiuinjkt" : "")).trim();
    const link = String(body.link || (asDraft ? "https://himsiuinjkt.org" : "")).trim();
    const posterUrl = String(body.poster_url || "").trim();

    if (!asDraft) {
      if (title.length < 4) {
        return NextResponse.json(
          { error: "Mohon tuliskan nama lomba minimal 4 karakter agar mudah dikenali mahasiswa." },
          { status: 400 }
        );
      }
      if (organizer.length < 2) {
        return NextResponse.json(
          { error: "Mohon lengkapi nama instansi atau penyelenggara lomba." },
          { status: 400 }
        );
      }
      if (description.length < 15) {
        return NextResponse.json(
          { error: "Mohon tambahkan deskripsi singkat minimal 15 karakter agar syarat lomba mudah dipahami." },
          { status: 400 }
        );
      }
      if (!categories.length) {
        return NextResponse.json(
          { error: "Silakan pilih minimal satu kategori agar lomba muncul saat disaring mahasiswa." },
          { status: 400 }
        );
      }
      if (isNaN(fee) || fee < 0) {
        return NextResponse.json(
          { error: "Silakan masukkan nominal biaya dalam angka (isi 0 apabila lomba gratis)." },
          { status: 400 }
        );
      }
      if (!deadline) {
        return NextResponse.json(
          { error: "Silakan tentukan tanggal tenggat pendaftaran lomba terlebih dahulu." },
          { status: 400 }
        );
      }
      if (pic.length < 4) {
        return NextResponse.json(
          { error: "Mohon cantumkan tautan Instagram atau WhatsApp PIC yang dapat dihubungi." },
          { status: 400 }
        );
      }
      if (!/^https?:\/\/.+/i.test(link)) {
        return NextResponse.json(
          {
            error:
              "Tautan pendaftaran belum dapat dikenali. Silakan awali dengan https:// agar halaman pendaftaran dapat langsung dibuka mahasiswa.",
          },
          { status: 400 }
        );
      }

      // Deteksi duplikasi judul / tautan lintas himpunan (kecuali admin sudah konfirmasi "Lomba Berbeda")
      if (!body.forceDuplicate) {
        const { data: activeList } = await adminDb
          .from("competitions")
          .select("id, title, organizer, uploaded_by, deadline, link")
          .eq("status", "tayang");

        const tLow = title.toLowerCase();
        const uLow = link.toLowerCase();
        const dup = (activeList || []).find((c) => {
          if (c.link.toLowerCase() === uLow) return true;
          const ex = c.title.toLowerCase();
          return tLow.length >= 5 && (ex.includes(tLow) || tLow.includes(ex));
        });

        if (dup) {
          return NextResponse.json({ duplicate: dup }, { status: 409 });
        }
      }
    }

    const { data: inserted, error } = await adminDb
      .from("competitions")
      .insert({
        title,
        organizer,
        uploaded_by: profile.hmps_code || "HIMSI",
        uploaded_by_user_id: user.id,
        categories,
        scale,
        fee: Math.max(0, Math.round(fee)),
        deadline,
        date_label: asDraft ? "Draft" : formatDateID(deadline),
        quota,
        pic,
        link: /^https?:\/\/.+/i.test(link) ? link : "https://himsiuinjkt.org",
        description,
        status: asDraft ? "draft" : "tayang",
        poster_url: posterUrl,
      })
      .select("*, teams(*), comments:competition_comments(*)")
      .single();

    if (error) throw error;
    return NextResponse.json({ competition: inserted }, { status: 201 });
  } catch (err) {
    console.error("POST /api/competitions error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan lomba ke database." },
      { status: 500 }
    );
  }
}
