import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const { email, password, mode } = await req.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "");

    if (!cleanEmail || !cleanPass) {
      return NextResponse.json(
        { error: "Mohon lengkapi email dan kata sandi Anda terlebih dahulu." },
        { status: 400 }
      );
    }

    // Restrict domain sesuai aturan e-Semesta
    if (mode === "admin" && cleanEmail.endsWith("@mhs.uinjkt.ac.id")) {
      return NextResponse.json(
        {
          error: `Akun ${cleanEmail} adalah email Mahasiswa SSO. Silakan berpindah ke halaman Login SSO Mahasiswa.`,
          suggestSwitch: "mahasiswa",
        },
        { status: 400 }
      );
    }

    if (mode === "mahasiswa" && cleanEmail.endsWith("@gmail.com")) {
      return NextResponse.json(
        {
          error: `Akun ${cleanEmail} terdeteksi sebagai email Pengelola HMPS (@gmail.com). Silakan berpindah ke Login Pengelola HMPS.`,
          suggestSwitch: "admin",
        },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPass,
    });

    if (error || !data.user) {
      return NextResponse.json(
        {
          error:
            error?.message === "Email not confirmed"
              ? "Email Anda belum terkonfirmasi. Silakan cek kotak masuk email atau nonaktifkan Confirm Email di Supabase Auth untuk mode demo."
              : "Email atau kata sandi belum sesuai. Periksa kembali penulisan akun Anda atau pastikan Caps Lock tidak aktif.",
        },
        { status: 401 }
      );
    }

    const adminDb = createAdminSupabase();
    const { data: profile, error: profileError } = await adminDb
      .from("profiles")
      .select("*, achievements(*)")
      .eq("id", data.user.id)
      .single();

    if (profileError || !profile) {
      await supabase.auth.signOut();
      const errMsg =
        profileError?.code === "PGRST205" ||
        profileError?.message?.includes("schema cache")
          ? "Tabel database Supabase (public.profiles) belum dibuat. Jalankan supabase/schema.sql di Supabase Dashboard -> SQL Editor."
          : profileError?.code === "42501"
          ? `Akses ditolak oleh Postgres (${profileError.message}). Jalankan GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role, authenticated, anon; di Supabase SQL Editor.`
          : profileError?.message ||
            "Profil akun tidak ditemukan di tabel public.profiles. Pastikan schema.sql dan data profil user sudah terisi.";
      return NextResponse.json({ error: errMsg }, { status: 500 });
    }

    if (mode && profile.role !== mode) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            profile.role === "admin"
              ? "Akun ini terdaftar sebagai Pengelola HMPS. Silakan masuk melalui mode Pengelola HMPS."
              : "Akun ini terdaftar sebagai Mahasiswa SSO. Silakan masuk melalui mode SSO Mahasiswa.",
          suggestSwitch: profile.role,
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ user: data.user, profile });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json(
      { error: "Terjadi kendala saat memproses login. Silakan coba beberapa saat lagi." },
      { status: 500 }
    );
  }
}
