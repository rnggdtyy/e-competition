import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ user: null, profile: null });
    }

    const adminDb = createAdminSupabase();
    const { data: profile, error: profileError } = await adminDb
      .from("profiles")
      .select("*, achievements(*)")
      .eq("id", user.id)
      .single();

    if (profileError) {
      return NextResponse.json(
        {
          user: null,
          profile: null,
          error:
            profileError.code === "PGRST205"
              ? "Tabel database Supabase (public.profiles) belum dibuat. Jalankan supabase/schema.sql di Supabase Dashboard -> SQL Editor."
              : profileError.message,
        },
        { status: 500 }
      );
    }

    const { data: savedRows } = await adminDb
      .from("saved_competitions")
      .select("competition_id")
      .eq("user_id", user.id);

    // Ambil permintaan gabung tim untuk tim yang diketuai user ini
    const { data: myTeams } = await adminDb
      .from("teams")
      .select("id")
      .eq("leader_id", user.id);

    const myTeamIds = (myTeams || []).map((t) => t.id);
    let candidates: unknown[] = [];
    if (myTeamIds.length > 0) {
      const { data: candRows } = await adminDb
        .from("team_candidates")
        .select(
          "*, team:teams(*), competition:competitions(id, title), applicant:profiles(*, achievements(*))"
        )
        .in("team_id", myTeamIds)
        .order("created_at", { ascending: false });
      candidates = candRows || [];
    }

    // Ambil juga status lamaran milik user sendiri (agar Partner dapat notif real-time saat diterima/ditolak)
    const { data: myAppRows } = await adminDb
      .from("team_candidates")
      .select("*, team:teams(id, name, leader_name, max_members, members, leader:profiles(email)), competition:competitions(id, title)")
      .eq("applicant_id", user.id)
      .order("created_at", { ascending: false });

    return NextResponse.json({
      user,
      profile,
      savedIds: (savedRows || []).map((r) => r.competition_id),
      candidates,
      myApplications: myAppRows || [],
    });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ user: null, profile: null }, { status: 500 });
  }
}
