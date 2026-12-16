"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { UserRole } from "@/types/database";

interface AuthViewProps {
  onAuthenticated: () => Promise<void>;
}

export default function AuthView({ onAuthenticated }: AuthViewProps) {
  const [roleMode, setRoleMode] = useState<UserRole>("mahasiswa");
  const [switching, setSwitching] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPass, setShowPass] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{
    type: "error" | "warning" | "info";
    text: string;
    suggestSwitch?: UserRole;
  } | null>(null);

  const switchMode = (target: UserRole) => {
    setSwitching(true);
    setTimeout(() => {
      setRoleMode(target);
      setAlert(null);
      setSwitching(false);
    }, 130);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAlert(null);

    const cleanEmail = email.trim().toLowerCase();

    // Validasi domain cepat di client (selaras dengan backend)
    if (roleMode === "admin" && cleanEmail.endsWith("@mhs.uinjkt.ac.id")) {
      setAlert({
        type: "warning",
        text: `Akun ${cleanEmail} adalah email Mahasiswa SSO.`,
        suggestSwitch: "mahasiswa",
      });
      return;
    }
    if (roleMode === "mahasiswa" && cleanEmail.endsWith("@gmail.com")) {
      setAlert({
        type: "warning",
        text: `Akun ${cleanEmail} adalah email Pengelola HMPS.`,
        suggestSwitch: "admin",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: roleMode, email: cleanEmail, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAlert({
          type: data.suggestSwitch ? "warning" : "error",
          text: data.error || "Terjadi kesalahan saat memproses akun.",
          suggestSwitch: data.suggestSwitch,
        });
        return;
      }

      await onAuthenticated();
    } catch {
      setAlert({
        type: "error",
        text: "Tidak dapat terhubung ke server. Periksa koneksi internet dan konfigurasi Supabase.",
      });
    } finally {
      setLoading(false);
    }
  }

  const isAdm = roleMode === "admin";

  return (
    <section className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#ffffff_0%,#f3f6fa_68%,#ebf0f6_100%)] px-4 py-8">
      <div
        className={`animate-card-in w-full max-w-[424px] overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-auth transition-all duration-150 ${
          switching ? "translate-y-1 opacity-55" : ""
        }`}
      >
        <div className="px-9 pb-7 pt-10">
          <div className="mb-4 flex justify-center">
            <img
              src="/logo-uin.png"
              alt="Logo UIN Syarif Hidayatullah Jakarta"
              className="block h-[74px] w-[72px] object-contain"
            />
          </div>

          <h1 className="mb-2 text-center text-[21px] font-extrabold tracking-tight text-slate-950">
            {isAdm ? "LOGIN PENGELOLA HMPS" : "SSO UIN JAKARTA"}
          </h1>
          <p className="mx-auto mb-7 max-w-[320px] text-center text-[13px] leading-relaxed text-slate-500">
            {isAdm
              ? "Silakan masuk menggunakan akun Pengelola HMPS untuk mengelola informasi lomba"
              : "Selamat Datang di SSO UIN Jakarta. Silakan Sign In menggunakan akun Single Sign-On UIN Jakarta"}
          </p>

          {alert && (
            <div
              role="alert"
              className={`mb-4 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                alert.type === "warning"
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : alert.type === "info"
                  ? "border-blue-300 bg-brand-soft text-blue-900"
                  : "border-red-300 bg-red-50 text-red-900"
              }`}
            >
              <span>{alert.text} </span>
              {alert.suggestSwitch && (
                <button
                  type="button"
                  onClick={() => switchMode(alert.suggestSwitch!)}
                  className="font-semibold text-brand hover:underline"
                >
                  {alert.suggestSwitch === "admin"
                    ? "Pindah ke Login Pengelola HMPS →"
                    : "Pindah ke Login SSO Mahasiswa →"}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col" noValidate>
            <div className="group mb-5">
              <label
                htmlFor="authEmail"
                className="mb-1.5 block text-[13px] font-medium text-slate-600 transition-colors group-focus-within:text-brand"
              >
                {isAdm
                  ? "Email Himpunan (@gmail.com)"
                  : "Username or NIM (@mhs.uinjkt.ac.id)"}
              </label>
              <input
                id="authEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                className="w-full border-b-[1.5px] border-slate-200 bg-transparent pb-2.5 pt-1.5 text-[14.5px] text-slate-900 outline-none transition-colors focus:border-brand"
              />
            </div>

            <div className="group mb-6">
              <label
                htmlFor="authPassword"
                className="mb-1.5 block text-[13px] font-medium text-slate-600 transition-colors group-focus-within:text-brand"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="authPassword"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsOn(e.getModifierState?.("CapsLock") || false)}
                  autoComplete="current-password"
                  className="w-full border-b-[1.5px] border-slate-200 bg-transparent pb-2.5 pr-9 pt-1.5 text-[14.5px] text-slate-900 outline-none transition-colors focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Tampilkan password"
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-brand"
                >
                  {showPass ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                </button>
              </div>
              {capsOn && (
                <small className="mt-1.5 block text-[11.5px] font-medium text-amber-700">
                  Caps Lock sedang aktif. Periksa kembali penulisan kata sandi.
                </small>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-12 w-full rounded-full bg-gradient-to-b from-[#21a6f7] to-[#1694e8] text-[15px] font-bold text-white shadow-blue-glow transition hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60"
            >
              {loading ? "Memproses..." : "Sign In"}
            </button>
          </form>
        </div>

        <div className="border-t border-slate-100 px-6 py-5 text-center">
          <button
            type="button"
            onClick={() => switchMode(isAdm ? "mahasiswa" : "admin")}
            className="rounded-lg px-3 py-1 text-[14.5px] font-medium text-brand hover:bg-brand-soft"
          >
            {isAdm
              ? "Kembali ke Login SSO Mahasiswa"
              : "Masuk sebagai Pengelola (HMPS)"}
          </button>
        </div>
      </div>
    </section>
  );
}
