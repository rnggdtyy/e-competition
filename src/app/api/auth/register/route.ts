import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const mode = body.mode === "admin" ? "admin" : "mahasiswa";
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.full_name || "").trim();
    const nim = String(body.nim || "").trim();
    const prodi = String(body.prodi || "Sistem Informasi").trim();
    const fakultas = String(body.fakultas || "Fakultas Sains dan Teknologi (FST)").trim();
    const semester = Number(body.semester) || 5;
    const emailPrefix = email.split("@")[0]?.split(".")[0] || "HMPS";
    const hmpsCode = String(
      body.hmps_code || (mode === "admin" ? emailPrefix : "")
    )
      .trim()
      .toUpperCase();

    if (!email || !password || !fullName) {
      return NextResponse.json(
        { error: "Mohon lengkapi nama, email, dan kata sandi Anda." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi minimal 6 karakter demi keamanan akun Anda." },
        { status: 400 }
      );
    }

    // Domain restrictions sesuai kode awal
    if (mode === "mahasiswa" && !email.endsWith("@mhs.uinjkt.ac.id")) {
      return NextResponse.json(
        {
          error: "Pendaftaran Mahasiswa wajib menggunakan email kampus @mhs.uinjkt.ac.id.",
          suggestSwitch: email.endsWith("@gmail.com") ? "admin" : undefined,
        },
        { status: 400 }
      );
    }

    if (mode === "admin" && !email.endsWith("@gmail.com")) {
      return NextResponse.json(
        {
          error: "Pendaftaran Pengelola HMPS wajib menggunakan email resmi himpunan (@gmail.com).",
          suggestSwitch: email.endsWith("@mhs.uinjkt.ac.id") ? "mahasiswa" : undefined,
        },
        { status: 400 }
      );
    }

    if (mode === "mahasiswa" && nim.length < 8) {
      return NextResponse.json(
        { error: "Mohon masukkan NIM mahasiswa yang valid (minimal 8 digit)." },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabase();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: mode,
          full_name: fullName,
          nim,
          prodi,
          fakultas,
          semester,
          hmps_code: hmpsCode,
        },
      },
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Gagal mendaftarkan akun baru." },
        { status: 400 }
      );
    }

    // Pastikan baris profile langsung sinkron
    if (data.user) {
      const adminDb = createAdminSupabase();
      await adminDb.from("profiles").upsert({
        id: data.user.id,
        role: mode,
        email,
        full_name: fullName,
        nim: mode === "mahasiswa" ? nim : "",
        prodi,
        fakultas,
        semester,
        status_mahasiswa: `Aktif (Semester ${semester})`,
        tanggal_terdaftar: String(new Date().getFullYear()),
        hmps_code: mode === "admin" ? hmpsCode : "",
        kontak: email,
      });
    }

    const needsEmailConfirmation = !data.session;
    return NextResponse.json({
      user: data.user,
      needsEmailConfirmation,
      message: needsEmailConfirmation
        ? "Akun berhasil dibuat! Silakan konfirmasi email Anda terlebih dahulu sebelum Sign In."
        : "Akun berhasil dibuat dan langsung masuk!",
    });
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json(
      { error: "Terjadi kendala saat mendaftarkan akun. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
