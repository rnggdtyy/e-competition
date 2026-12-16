import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { competition_id, name, roles_needed, max_members } = await req.json();
    const cleanName = String(name || "").trim();
    const roles: string[] = Array.isArray(roles_needed)
      ? roles_needed.map((s) => String(s).trim()).filter(Boolean)
      : String(roles_needed || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    if (!competition_id || !cleanName || !roles.length) {
      return NextResponse.json(
        { error: "Mohon lengkapi nama tim dan peran yang dibutuhkan." },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabase();
    const { data: profile } = await adminDb
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .single();

    const leaderName = profile?.full_name || "Mahasiswa UIN";
    const { data: team, error } = await adminDb
      .from("teams")
      .insert({
        competition_id,
        name: cleanName,
        leader_id: user.id,
        leader_name: leaderName,
        roles_needed: roles,
        max_members: Math.min(10, Math.max(2, Number(max_members) || 3)),
        members: [`${leaderName} (Ketua)`],
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ team }, { status: 201 });
  } catch (err) {
    console.error("POST /api/teams error:", err);
    return NextResponse.json({ error: "Gagal membuat tim baru." }, { status: 500 });
  }
}
