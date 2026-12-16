"use client";

import { useState, useEffect } from "react";
import { X, ChevronRight, ArrowRight } from "lucide-react";
import { ESEMESTA_HELP_ARTICLES, type HelpArticle } from "@/lib/constants";
import type { UserRole } from "@/types/database";

interface HelpDrawerProps {
  open: boolean;
  role: UserRole;
  onClose: () => void;
}

export default function HelpDrawer({ open, role, onClose }: HelpDrawerProps) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveId(null);
    }
  }, [open, role]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const roleArticles = ESEMESTA_HELP_ARTICLES.filter((a) => a.role === role);
  const activeArticle = activeId
    ? roleArticles.find((a) => a.id === activeId) || null
    : null;

  const filtered = roleArticles.filter((a) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${a.title} ${a.category} ${a.keywords.join(" ")}`
      .toLowerCase()
      .includes(q);
  });

  const grouped: Record<string, HelpArticle[]> = {};
  filtered.forEach((a) => {
    if (!grouped[a.category]) grouped[a.category] = [];
    grouped[a.category].push(a);
  });

  return (
    <>
      <div
        className="fixed inset-0 z-[120] bg-slate-900/40"
        onClick={onClose}
      />
      <aside
        aria-label="Pusat Bantuan e-Semesta"
        className="fixed bottom-0 right-0 top-0 z-[150] flex w-[min(420px,94vw)] flex-col bg-white p-5 shadow-pop"
      >
        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <strong className="text-[15px] text-slate-900">
              {role === "admin"
                ? "Pusat Bantuan & FAQ (HMPS)"
                : "Pusat Bantuan & FAQ (Mahasiswa)"}
            </strong>
            <div className="text-xs text-slate-500">
              Tersedia kapan saja tanpa menutup pekerjaan Anda
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup bantuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveId(null);
          }}
          placeholder={
            role === "admin"
              ? "Cari panduan HMPS... (mis. upload, duplikasi, arsip)"
              : "Cari panduan... (mis. filter, tim, komentar, lapor)"
          }
          className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
        />

        <div className="flex-1 overflow-y-auto pr-1">
          {activeArticle ? (
            <div>
              <button
                type="button"
                onClick={() => setActiveId(null)}
                className="mb-3 text-[13px] font-medium text-brand hover:underline"
              >
                ← Kembali ke Daftar Panduan
              </button>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px]">
                <span className="inline-flex rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                  {activeArticle.category}
                </span>
                <h4 className="my-2 text-[14.5px] font-bold text-slate-900">
                  {activeArticle.title}
                </h4>
                <ol className="mb-4 list-decimal space-y-1.5 pl-4 text-slate-700">
                  {activeArticle.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                {activeArticle.related.length > 0 && (
                  <>
                    <div className="mb-2 text-xs font-bold text-slate-500">
                      Lihat Juga (Topik Terkait):
                    </div>
                    <div className="space-y-1.5">
                      {activeArticle.related.map((rid) => {
                        const rel = roleArticles.find((r) => r.id === rid);
                        if (!rel) return null;
                        return (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => setActiveId(rel.id)}
                            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-[12.5px] font-medium text-slate-800 hover:border-brand hover:text-brand"
                          >
                            <span>↳ {rel.title}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : Object.keys(grouped).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-[13px] text-slate-500">
              Topik tidak ditemukan.
            </div>
          ) : (
            Object.entries(grouped).map(([cat, items]) => (
              <div key={cat} className="mb-3">
                <div className="mb-1.5 mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {cat}
                </div>
                <div className="space-y-1.5">
                  {items.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setActiveId(a.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-[13px] font-medium text-slate-800 hover:border-brand hover:text-brand"
                    >
                      <span>{a.title}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
