import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const adminDb = createAdminSupabase();

    const { data: views, error } = await adminDb.rpc("increment_competition_views", {
      comp_id: id,
    });

    if (error) throw error;
    return NextResponse.json({ views });
  } catch (err) {
    console.error("POST /api/competitions/[id]/view error:", err);
    return NextResponse.json({ error: "Gagal menambah hitungan dilihat." }, { status: 500 });
  }
}
