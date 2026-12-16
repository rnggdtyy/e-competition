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

    const { type, title, org, image_url } = await req.json();
    const cleanTitle = String(title || "").trim();
    const cleanOrg = String(org || "").trim();
    if (!cleanTitle || !cleanOrg) {
      return NextResponse.json(
        { error: "Mohon lengkapi judul pengalaman dan penyelenggara/tahun." },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabase();
    const { data: achievement, error } = await adminDb
      .from("achievements")
      .insert({
        user_id: user.id,
        type: String(type || "Achievement Lomba"),
        title: cleanTitle,
        org: cleanOrg,
        image_url: String(image_url || ""),
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ achievement }, { status: 201 });
  } catch (err) {
    console.error("POST /api/profile/achievements error:", err);
    return NextResponse.json({ error: "Gagal menambahkan pengalaman." }, { status: 500 });
  }
}
