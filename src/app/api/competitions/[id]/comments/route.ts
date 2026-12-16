import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(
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

    const { content } = await req.json();
    const text = String(content || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Komentar tidak boleh kosong." }, { status: 400 });
    }

    const adminDb = createAdminSupabase();
    const { data: profile } = await adminDb
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    const { data: comment, error } = await adminDb
      .from("competition_comments")
      .insert({
        competition_id: id,
        user_id: user.id,
        author_name: profile?.full_name || "Mahasiswa UIN",
        author_role: profile?.role === "admin" ? "Pengelola HMPS" : "Mahasiswa",
        content: text,
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    console.error("POST /api/competitions/[id]/comments error:", err);
    return NextResponse.json({ error: "Gagal mengirim komentar." }, { status: 500 });
  }
}
