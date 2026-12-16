"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import AuthView from "@/components/AuthView";
import MahasiswaApp from "@/components/MahasiswaApp";
import AdminApp from "@/components/AdminApp";
import Toast, { type ToastState } from "@/components/Toast";
import type { Profile } from "@/types/database";

export default function HomePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (text: string, onUndo: (() => void) | null = null) => {
      setToast({ text, onUndo });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 4500);
    },
    []
  );

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile || null);
      } else {
        setProfile(null);
      }
    } catch {
      setProfile(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setProfile(null);
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f4f6f9]">
        <img
          src="/logo-uin.png"
          alt="Logo UIN Jakarta"
          className="h-16 w-16 animate-pulse object-contain"
        />
        <p className="text-sm font-medium text-slate-500">
          Menghubungkan e-Semesta ke Supabase...
        </p>
      </div>
    );
  }

  return (
    <>
      {!profile ? (
        <AuthView onAuthenticated={loadSession} />
      ) : profile.role === "admin" ? (
        <AdminApp
          profile={profile}
          onProfileChange={setProfile}
          onLogout={handleLogout}
          showToast={showToast}
        />
      ) : (
        <MahasiswaApp
          profile={profile}
          onProfileChange={setProfile}
          onLogout={handleLogout}
          showToast={showToast}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
