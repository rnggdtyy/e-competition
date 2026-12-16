import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function PATCH(req: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminDb = createAdminSupabase();
    const { data: existing } = await adminDb
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 404 });
    }

    const body = await req.json();
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (existing.role === "mahasiswa") {
      // Mahasiswa hanya bisa ubah field non-SSO (NIM, email, nama SSO tetap terkunci)
      if (body.no_handphone !== undefined) updates.no_handphone = String(body.no_handphone).trim();
      if (body.hobi !== undefined) updates.hobi = String(body.hobi).trim();
      if (Array.isArray(body.hard_skills)) updates.hard_skills = body.hard_skills;
      if (Array.isArray(body.soft_skills)) updates.soft_skills = body.soft_skills;
      if (Array.isArray(body.minat)) updates.minat = body.minat;
    } else {
      // Admin HMPS dapat ubah identitas himpunan & avatar_url
      if (body.full_name !== undefined) updates.full_name = String(body.full_name).trim();
      if (body.prodi !== undefined) updates.prodi = String(body.prodi).trim();
      if (body.kampus !== undefined) updates.kampus = String(body.kampus).trim();
      if (body.kontak !== undefined) updates.kontak = String(body.kontak).trim();
      if (body.bio !== undefined) updates.bio = String(body.bio).trim();
      if (body.website !== undefined) updates.website = String(body.website).trim();
      if (body.instagram !== undefined) updates.instagram = String(body.instagram).trim();
      if (body.avatar_url !== undefined) updates.avatar_url = String(body.avatar_url).trim();
    }

    const { data: profile, error } = await adminDb
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("*, achievements(*)")
      .single();

    if (error) throw error;
    return NextResponse.json({ profile });
  } catch (err) {
    console.error("PATCH /api/profile error:", err);
    return NextResponse.json({ error: "Gagal menyimpan profil." }, { status: 500 });
  }
}
