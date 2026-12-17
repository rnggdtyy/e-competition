"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Menu,
  ArrowLeft,
  HelpCircle,
  Bell,
  LayoutGrid,
  LogOut,
  Search,
  SlidersHorizontal,
  Eye,
  Users,
  Clock,
  AlertCircle,
  Archive,
  Trash2,
  Camera,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  Competition,
  CompetitionReport,
  CompetitionScale,
  CompetitionStatus,
  Profile,
} from "@/types/database";
import {
  ESEMESTA_CATEGORIES,
  ESEMESTA_HMPS_LIST,
  formatDateID,
  formatRelativeTime,
  formatRupiah,
  getArchiveDaysLeft,
  makeFallbackPosterSvg,
} from "@/lib/constants";
import Modal from "./Modal";
import HelpDrawer from "./HelpDrawer";

type AdminPage = "dashboard" | "form" | "profil" | "notif" | "katalog";

interface AdminAppProps {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  onLogout: () => Promise<void>;
  showToast: (text: string, onUndo?: (() => void) | null) => void;
}

export default function AdminApp({
  profile,
  onProfileChange,
  onLogout,
  showToast,
}: AdminAppProps) {
  const [page, setPage] = useState<AdminPage>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [reports, setReports] = useState<CompetitionReport[]>([]);
  const [loading, setLoading] = useState(true);

  const knownReportIdsRef = useRef<Set<string>>(new Set());
  const knownCommentIdsRef = useRef<Set<string>>(new Set());
  const commentInitRef = useRef(false);
  const notifInitializedRef = useRef(false);

  // Dashboard tabs & filters
  const [tab, setTab] = useState<CompetitionStatus>("tayang");
  const [dashSearch, setDashSearch] = useState("");
  const [dashFilterScale, setDashFilterScale] = useState("");
  const [dashFilterOpen, setDashFilterOpen] = useState(false);

  // Katalog Lomba filters (POV Mahasiswa style)
  const [katSearch, setKatSearch] = useState("");
  const [katSort, setKatSort] = useState<"newest" | "popular" | "deadline">("newest");
  const [katScales, setKatScales] = useState<string[]>([]);
  const [katCats, setKatCats] = useState<string[]>([]);
  const [katFeeMin, setKatFeeMin] = useState("");
  const [katFeeMax, setKatFeeMax] = useState("");
  const [katHmps, setKatHmps] = useState("");
  const [katFilterOpen, setKatFilterOpen] = useState(false);
  const [katDetailComp, setKatDetailComp] = useState<Competition | null>(null);

  // Modals: Archive, Smart Delete, Permanent Delete, Republish, Forum Preview, Duplicate
  const [archiveTarget, setArchiveTarget] = useState<Competition | null>(null);
  const [smartDelTarget, setSmartDelTarget] = useState<Competition | null>(null);
  const [permaDelTarget, setPermaDelTarget] = useState<Competition | null>(null);
  const [repubTarget, setRepubTarget] = useState<Competition | null>(null);
  const [repubDate, setRepubDate] = useState("2027-01-20");
  const [forumComp, setForumComp] = useState<Competition | null>(null);
  const [dupInfo, setDupInfo] = useState<{
    id: string;
    title: string;
    organizer: string;
    uploaded_by: string;
    deadline: string;
  } | null>(null);

  // 2-Step Form state
  const [wizStep, setWizStep] = useState<1 | 2>(1);
  const [editId, setEditId] = useState<string>("");
  const [fixingReportId, setFixingReportId] = useState<string | null>(null);
  const [fTitle, setFTitle] = useState("");
  const [fOrganizer, setFOrganizer] = useState("");
  const [fScale, setFScale] = useState<CompetitionScale>("Nasional");
  const [fDesc, setFDesc] = useState("");
  const [fCats, setFCats] = useState<string[]>(["Teknologi & Coding"]);
  const [newCatInput, setNewCatInput] = useState("");
  const [removedCustomCats, setRemovedCustomCats] = useState<string[]>([]);
  const [fFee, setFFee] = useState("0");
  const [fDeadline, setFDeadline] = useState("2027-01-15");
  const [fQuota, setFQuota] = useState("1 - 3 orang");
  const [fPic, setFPic] = useState("");
  const [fLink, setFLink] = useState("");
  const [fPosterUrl, setFPosterUrl] = useState("");
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submittingForm, setSubmittingForm] = useState(false);

  // HMPS Profile state
  const [hmpsEditing, setHmpsEditing] = useState(false);
  const [pName, setPName] = useState(profile.full_name || "");
  const [pProdi, setPProdi] = useState(profile.prodi || "");
  const [pKampus, setPKampus] = useState(profile.kampus || "");
  const [pKontak, setPKontak] = useState(profile.kontak || "");
  const [pBio, setPBio] = useState(profile.bio || "");
  const [pWeb, setPWeb] = useState(profile.website || "");
  const [pIg, setPIg] = useState(profile.instagram || "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const isFetchingRef = useRef(false);
  const lastMutationAtRef = useRef(0);

  const hmpsCode =
    profile.hmps_code ||
    (profile.email ? profile.email.split("@")[0].split(".")[0].toUpperCase() : "HMPS");

  const fetchAll = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [compRes, repRes] = await Promise.all([
        fetch("/api/competitions", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
      ]);
      if (compRes.ok) {
        const cd = await compRes.json();
        const nextComps: Competition[] = cd.competitions || [];
        if (commentInitRef.current) {
          for (const comp of nextComps) {
            if (comp.uploaded_by !== hmpsCode) continue;
            for (const cm of comp.comments || []) {
              if (!knownCommentIdsRef.current.has(cm.id) && cm.user_id !== profile.id) {
                showToast(`Komentar baru dari ${cm.author_name} di ${comp.title}!`);
              }
            }
          }
        }
        const nextCommentIds = new Set<string>();
        for (const comp of nextComps) {
          for (const cm of comp.comments || []) {
            nextCommentIds.add(cm.id);
          }
        }
        knownCommentIdsRef.current = nextCommentIds;
        commentInitRef.current = true;
        setCompetitions(nextComps);
      }
      if (repRes.ok) {
        const rd = await repRes.json();
        const nextReports: CompetitionReport[] = rd.reports || [];
        if (notifInitializedRef.current) {
          const newPending = nextReports.filter(
            (r) => !r.resolved && !knownReportIdsRef.current.has(r.id)
          );
          if (newPending.length > 0) {
            showToast(`Laporan baru masuk untuk ${newPending[0].competition_title}!`);
          }
        }
        knownReportIdsRef.current = new Set(nextReports.map((r) => r.id));
        notifInitializedRef.current = true;
        setReports(nextReports);
      }
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, [hmpsCode, profile.id, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!hmpsEditing) {
      setPName(profile.full_name || "");
      setPProdi(profile.prodi || "");
      setPKampus(profile.kampus || "");
      setPKontak(profile.kontak || "");
      setPBio(profile.bio || "");
      setPWeb(profile.website || "");
      setPIg(profile.instagram || "");
    }
  }, [profile, hmpsEditing]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  // =========================================================
  // SUPABASE REALTIME SUBSCRIPTIONS + AUTO-SYNC FALLBACK
  // =========================================================
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function initRealtime() {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) {
          supabase.realtime.setAuth(data.session.access_token);
        }
      } catch {
        // fallback tetap jalan via polling
      }
      if (!active) return;

      channel = supabase
        .channel("esemesta-admin-realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "competitions" },
          () => {
            fetchAll();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "teams" },
          () => {
            fetchAll();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "competition_reports" },
          () => {
            fetchAll();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "competition_comments" },
          () => {
            fetchAll();
          }
        )
        .subscribe();
    }

    initRealtime();

    // Auto-sync fallback tiap 6 detik saat tab aktif (skip jika baru saja mutasi)
    const pollTimer = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastMutationAtRef.current > 2500
      ) {
        fetchAll();
      }
    }, 6000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        fetchAll();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      active = false;
      clearInterval(pollTimer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [fetchAll]);

  const baseCategories = Array.from(
    new Set([
      ...ESEMESTA_CATEGORIES,
      ...competitions.flatMap((c) => c.categories || []),
      ...fCats,
    ])
  );
  const availableCategories = baseCategories.filter(
    (c) => !removedCustomCats.includes(c)
  );

  function handleAddCustomCategory() {
    const clean = newCatInput.trim();
    if (!clean) return;
    const existing = baseCategories.find(
      (c) => c.toLowerCase() === clean.toLowerCase()
    );
    const val = existing || clean;
    setRemovedCustomCats((p) => p.filter((x) => x !== val));
    if (!fCats.includes(val)) {
      setFCats((p) => [...p, val]);
    }
    setFormErrors((e) => ({ ...e, cats: "" }));
    setNewCatInput("");
  }

  function handleRemoveCustomCategory(cat: string) {
    setFCats((p) => p.filter((x) => x !== cat));
    setRemovedCustomCats((p) => (p.includes(cat) ? p : [...p, cat]));
  }

  // Own competitions for this HMPS (isolated per akun / himpunan)
  const ownCompetitions = competitions.filter((c) =>
    c.uploaded_by_user_id
      ? c.uploaded_by_user_id === profile.id
      : c.uploaded_by === hmpsCode
  );
  const tayangCount = ownCompetitions.filter((c) => c.status === "tayang").length;
  const draftCount = ownCompetitions.filter((c) => c.status === "draft").length;
  const arsipCount = ownCompetitions.filter((c) => c.status === "arsip").length;
  const pendingReports = reports.filter((r) => !r.resolved);

  // Actions
  async function resolveReportWithUndo(rep: CompetitionReport) {
    const res = await fetch(`/api/reports/${rep.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolved: true }),
    });
    if (res.ok) {
      await fetchAll();
      showToast(
        "Laporan ditandai selesai. Terima kasih telah menjaga akurasi data!",
        async () => {
          await fetch(`/api/reports/${rep.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ resolved: false }),
          });
          await fetchAll();
        }
      );
    }
  }

  async function archiveComp(l: Competition) {
    const prevStatus = l.status;
    const res = await fetch(`/api/competitions/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "archive" }),
    });
    if (res.ok) {
      setArchiveTarget(null);
      setSmartDelTarget(null);
      await fetchAll();
      showToast("Dipindahkan ke Arsip (hilang otomatis dalam 7 hari)", async () => {
        await fetch(`/api/competitions/${l.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "unarchive",
            previousStatus: prevStatus,
          }),
        });
        await fetchAll();
      });
    }
  }

  async function deleteCompPermanent(l: Competition) {
    lastMutationAtRef.current = Date.now();
    setSmartDelTarget(null);
    setPermaDelTarget(null);
    setCompetitions((prev) => prev.filter((c) => c.id !== l.id));
    showToast("Lomba dihapus secara permanen.");

    const res = await fetch(`/api/competitions/${l.id}`, { method: "DELETE" });
    fetchAll();
    if (!res.ok) showToast("Gagal menghapus lomba.");
  }

  async function publishDraft(l: Competition) {
    lastMutationAtRef.current = Date.now();
    setCompetitions((prev) =>
      prev.map((c) => (c.id === l.id ? { ...c, status: "tayang" } : c))
    );
    showToast("Lomba berhasil dipublikasikan ke katalog Mahasiswa!");

    const res = await fetch(`/api/competitions/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "publish", deadline: l.deadline }),
    });
    fetchAll();
    if (!res.ok) showToast("Gagal mempublikasikan lomba.");
  }

  async function republishComp() {
    if (!repubTarget || !repubDate) return;
    lastMutationAtRef.current = Date.now();
    const target = repubTarget;
    const nextDate = repubDate;
    setRepubTarget(null);
    setTab("tayang");
    setCompetitions((prev) =>
      prev.map((c) =>
        c.id === target.id
          ? { ...c, status: "tayang", deadline: nextDate, archived_at: null }
          : c
      )
    );
    showToast("Lomba Berhasil Ditayangkan Ulang!");

    const res = await fetch(`/api/competitions/${target.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "republish", deadline: nextDate }),
    });
    fetchAll();
    if (!res.ok) showToast("Gagal menayangkan ulang lomba.");
  }

  // Form open helper
  function openForm(comp?: Competition, reportId?: string) {
    setFormErrors({});
    setDupInfo(null);
    setFixingReportId(reportId || null);
    setWizStep(1);
    if (comp) {
      setEditId(comp.id);
      setFTitle(comp.title);
      setFOrganizer(comp.organizer);
      setFScale(comp.scale);
      setFDesc(comp.description);
      setFCats(comp.categories || ["Teknologi & Coding"]);
      setFFee(String(comp.fee ?? 0));
      setFDeadline(comp.deadline);
      setFQuota(comp.quota || "1 - 3 orang");
      setFPic(comp.pic || "");
      setFLink(comp.link || "");
      setFPosterUrl(comp.poster_url || "");
    } else {
      setEditId("");
      setFTitle("");
      setFOrganizer("");
      setFScale("Nasional");
      setFDesc("");
      setFCats(["Teknologi & Coding"]);
      setFFee("0");
      setFDeadline("2027-01-15");
      setFQuota("1 - 3 orang");
      setFPic("");
      setFLink("");
      setFPosterUrl("");
    }
    setPage("form");
    window.scrollTo({ top: 0 });
  }

  function validateStep1(): boolean {
    const errs: Record<string, string> = {};
    if (fTitle.trim().length < 4)
      errs.title =
        "Mohon tuliskan nama lomba minimal 4 karakter agar mudah dikenali mahasiswa.";
    if (fOrganizer.trim().length < 2)
      errs.organizer = "Mohon lengkapi nama instansi atau penyelenggara lomba.";
    if (fDesc.trim().length < 15)
      errs.desc =
        "Mohon tambahkan deskripsi singkat minimal 15 karakter agar syarat lomba mudah dipahami.";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function validateStep2(): boolean {
    const errs: Record<string, string> = {};
    if (!fCats.length)
      errs.cats =
        "Silakan pilih minimal satu kategori agar lomba muncul saat disaring mahasiswa.";
    if (fFee === "" || Number(fFee) < 0)
      errs.fee =
        "Silakan masukkan nominal biaya dalam angka (isi 0 apabila lomba gratis).";
    if (!fDeadline)
      errs.deadline =
        "Silakan tentukan tanggal tenggat pendaftaran lomba terlebih dahulu.";
    if (fPic.trim().length < 4)
      errs.pic =
        "Mohon cantumkan tautan Instagram atau WhatsApp PIC yang dapat dihubungi.";
    if (!/^https?:\/\/.+/i.test(fLink.trim()))
      errs.link =
        "Tautan pendaftaran belum dapat dikenali. Silakan awali dengan https:// agar halaman pendaftaran dapat langsung dibuka mahasiswa.";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleUploadPoster(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      setFormErrors((e) => ({
        ...e,
        poster:
          "Ukuran berkas melebihi 5 MB. Gunakan JPG/PNG di bawah 5 MB.",
      }));
      return;
    }
    setUploadingPoster(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "posters");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok) {
        setFPosterUrl(d.url);
        setFormErrors((e) => ({ ...e, poster: "" }));
      } else {
        setFormErrors((e) => ({ ...e, poster: d.error || "Gagal unggah poster." }));
      }
    } finally {
      setUploadingPoster(false);
    }
  }

  async function submitForm(asDraft: boolean, forceDuplicate = false) {
    if (!asDraft) {
      if (!validateStep1()) {
        setWizStep(1);
        return;
      }
      if (!validateStep2()) return;
    }

    setSubmittingForm(true);
    try {
      const payload = {
        title: fTitle.trim(),
        organizer: fOrganizer.trim(),
        scale: fScale,
        description: fDesc.trim(),
        categories: fCats,
        fee: Number(fFee) || 0,
        deadline: fDeadline,
        quota: fQuota.trim() || "1 - 3 orang",
        pic: fPic.trim(),
        link: fLink.trim(),
        poster_url: fPosterUrl,
        asDraft,
        forceDuplicate,
        fixingReportId,
      };

      const url = editId ? `/api/competitions/${editId}` : "/api/competitions";
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();

      if (res.status === 409 && d.duplicate) {
        setDupInfo(d.duplicate);
        return;
      }

      if (!res.ok) {
        showToast(d.error || "Gagal menyimpan lomba.");
        return;
      }

      setDupInfo(null);
      setFixingReportId(null);
      setTab(asDraft ? "draft" : "tayang");
      setPage("dashboard");
      await fetchAll();
      showToast(
        asDraft
          ? "Progres berhasil disimpan ke Draft. Anda dapat melanjutkannya kapan saja."
          : d.resolvedReport
          ? "Data lomba diperbarui dan laporan mahasiswa otomatis ditandai selesai!"
          : "Lomba berhasil dipublikasikan ke katalog Mahasiswa!"
      );
    } finally {
      setSubmittingForm(false);
    }
  }

  // HMPS Profile avatar upload & save
  async function handleUploadHmpsAvatar(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran foto profil maksimal 5 MB.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "avatars");
      const upRes = await fetch("/api/upload", { method: "POST", body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        showToast(upData.error || "Gagal mengunggah foto.");
        return;
      }
      const pRes = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url: upData.url }),
      });
      if (pRes.ok) {
        const { profile: updated } = await pRes.json();
        onProfileChange(updated);
        showToast("Foto Profil Himpunan Berhasil Diperbarui!");
      }
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveHmpsProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: pName.trim(),
        prodi: pProdi.trim(),
        kampus: pKampus.trim(),
        kontak: pKontak.trim(),
        bio: pBio.trim(),
        website: pWeb.trim(),
        instagram: pIg.trim(),
      }),
    });
    if (res.ok) {
      const { profile: updated } = await res.json();
      onProfileChange(updated);
      setHmpsEditing(false);
      showToast("Profil Berhasil Disimpan!");
    }
  }

  // Filtered lists
  const dashList = ownCompetitions.filter((c) => {
    if (c.status !== tab) return false;
    if (dashFilterScale && c.scale !== dashFilterScale) return false;
    const q = dashSearch.trim().toLowerCase();
    if (q && !`${c.title} ${c.organizer}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const katFilterCount =
    katScales.length +
    katCats.length +
    (katFeeMin !== "" || katFeeMax !== "" ? 1 : 0) +
    (katHmps ? 1 : 0);

  const katalogList = competitions
    .filter((l) => {
      if (l.status !== "tayang") return false;
      const q = katSearch.trim().toLowerCase();
      if (
        q &&
        !`${l.title} ${l.organizer} ${l.uploaded_by} ${l.categories.join(" ")}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      if (katScales.length && !katScales.includes(l.scale)) return false;
      if (katCats.length && !katCats.some((c) => l.categories.includes(c)))
        return false;
      if (katFeeMin !== "" && l.fee < Number(katFeeMin)) return false;
      if (katFeeMax !== "" && l.fee > Number(katFeeMax)) return false;
      if (katHmps && !l.uploaded_by.toLowerCase().includes(katHmps.toLowerCase()))
        return false;
      return true;
    })
    .sort((a, b) => {
      if (katSort === "popular") return b.views - a.views;
      if (katSort === "deadline") return a.deadline.localeCompare(b.deadline);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const fixingReportObj = fixingReportId
    ? reports.find((r) => r.id === fixingReportId) || null
    : null;

  const pageTitles: Record<AdminPage, string> = {
    dashboard: "Dashboard HMPS",
    form: editId ? "Edit Lomba" : "Tambah Lomba",
    profil: "Profile Page",
    notif: "Notification",
    katalog: "Katalog Lomba",
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9]">
      {/* TOPBAR */}
      <header className="sticky top-0 z-[60] flex h-[58px] w-full items-center justify-between bg-topbar px-8 text-white">
        <div className="flex min-w-[96px] items-center gap-2.5" ref={menuRef}>
          {page === "dashboard" ? (
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Menu"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15"
            >
              <Menu className="h-5 w-5" />
              {pendingReports.length > 0 && (
                <span
                  aria-label={`${pendingReports.length} laporan perlu ditinjau`}
                  className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-topbar"
                />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPage("dashboard")}
              aria-label="Kembali"
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          {/* Popover Menu HMPS: Katalog Lomba, Notification, Bantuan & FAQ, Log Out */}
          {menuOpen && (
            <div
              role="menu"
              className="animate-pop-in fixed left-7 top-16 z-[95] flex w-[242px] flex-col gap-1 rounded-[14px] border border-slate-200 bg-white p-2 text-slate-900 shadow-pop"
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setPage("katalog");
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-slate-50"
              >
                <LayoutGrid className="h-4 w-4 text-brand" />
                <span>Katalog Lomba</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setPage("notif");
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-slate-50"
              >
                <Bell className="h-4 w-4 fill-brand text-brand" />
                <span>Notification</span>
                {pendingReports.length > 0 && (
                  <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">
                    {pendingReports.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setHelpOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-slate-50"
              >
                <HelpCircle className="h-4 w-4 text-brand" />
                <span>Bantuan &amp; FAQ</span>
              </button>
              <hr className="my-1 border-slate-100" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setLogoutModalOpen(true);
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4 text-brand" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>

        <div className="text-[16px] font-bold tracking-wide">
          {pageTitles[page]}
        </div>

        <div className="flex min-w-[96px] items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            title="Pusat Bantuan & FAQ"
            aria-label="Bantuan"
            className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15"
          >
            <HelpCircle className="h-[19px] w-[19px]" />
          </button>
          <button
            type="button"
            onClick={() => setPage("profil")}
            title="Profile Page HMPS"
            className="flex h-[34px] w-[34px] items-center justify-center overflow-hidden rounded-full bg-white text-xs font-extrabold text-slate-900"
          >
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={hmpsCode}
                className="h-full w-full object-cover"
              />
            ) : (
              hmpsCode.slice(0, 2).toUpperCase()
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-8 pb-16 pt-7">
        {/* ================= PAGE 1: DASHBOARD HMPS ================= */}
        {page === "dashboard" && (
          <div>
            {/* KPI CARDS */}
            <div className="mb-4 grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-card">
                <span className="text-[13px] font-semibold text-slate-500">
                  Lomba Tayang
                </span>
                <strong className="text-[32px] font-extrabold leading-tight text-slate-900">
                  {tayangCount}
                </strong>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-card">
                <span className="text-[13px] font-semibold text-slate-500">
                  Draft
                </span>
                <strong className="text-[32px] font-extrabold leading-tight text-slate-900">
                  {draftCount}
                </strong>
              </div>
            </div>

            {/* REAL-TIME REPORT ALERTS (Soft Warm Ivory Palette — No Eye Strain) */}
            {pendingReports.length > 0 && (
              <div className="mb-4 flex flex-col gap-3">
                {pendingReports.map((r, idx) => (
                  <div
                    key={r.id}
                    role="region"
                    aria-label="Notifikasi laporan mahasiswa"
                    className="animate-card-in flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#f3dfb3] border-l-4 border-l-amber-600 bg-gradient-to-b from-[#fffdf7] to-[#fff9eb] px-5 py-4 shadow-[0_3px_12px_rgba(180,83,9,0.06)]"
                  >
                    <div className="flex min-w-[260px] flex-1 items-start gap-3.5">
                      <span className="mt-0.5 flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <AlertCircle className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            Laporan Mahasiswa
                            {pendingReports.length > 1 ? ` #${idx + 1}` : ""}
                          </span>
                          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                            {r.competition_title}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatRelativeTime(r.created_at)}
                          </span>
                        </div>
                        <h4 className="mb-1 text-[14.5px] font-bold leading-snug text-slate-800">
                          {pendingReports.length === 1
                            ? "1 Laporan Mahasiswa: "
                            : ""}
                          {r.reason}
                        </h4>
                        <p className="text-[13px] leading-relaxed text-slate-600">
                          {r.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 self-center">
                      <button
                        type="button"
                        onClick={() => {
                          const target = competitions.find(
                            (c) => c.id === r.competition_id
                          );
                          if (target) openForm(target, r.id);
                        }}
                        className="h-9 rounded-full bg-brand px-4 text-[13px] font-semibold text-white shadow-[0_3px_10px_rgba(29,155,240,0.24)] transition hover:-translate-y-0.5 hover:bg-brand-hover"
                      >
                        Perbaiki Data
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveReportWithUndo(r)}
                        className="h-9 rounded-full border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900"
                      >
                        Tandai Selesai
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 3 SEGMENTED TABS BERSIH: TAYANG | DRAFT | ARSIP */}
            <div
              role="tablist"
              className="mb-4 grid grid-cols-3 rounded-full bg-[#e8ecf2] p-1"
            >
              {(
                [
                  { key: "tayang", label: "Tayang", count: 0 },
                  { key: "draft", label: "Draft", count: draftCount },
                  { key: "arsip", label: "Arsip", count: arsipCount },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`flex h-[38px] items-center justify-center gap-1.5 rounded-full text-[13.5px] font-semibold transition ${
                    tab === t.key
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <span>{t.label}</span>
                  {t.key !== "tayang" && t.count > 0 && (
                    <span
                      className={`inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                        t.key === "draft"
                          ? "bg-brand-soft text-brand-text"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {tab === "arsip" && (
              <div className="mb-4 rounded-[14px] border border-amber-200 border-l-4 border-l-amber-700 bg-white px-4 py-3.5">
                <strong className="text-[13.5px] text-slate-900">
                  Arsip Lomba (Otomatis Terhapus Setelah 7 Hari)
                </strong>
                <div className="mt-0.5 text-xs text-slate-500">
                  Lomba yang berakhir atau diarsipkan disimpan sementara selama{" "}
                  <b>7 hari</b> sebelum terhapus otomatis. Anda dapat menayangkan
                  ulang atau menghapusnya secara permanen.
                </div>
              </div>
            )}

            {/* TOOLBAR */}
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setDashFilterOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:border-brand hover:text-brand"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filter</span>
              </button>
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={dashSearch}
                  onChange={(e) => setDashSearch(e.target.value)}
                  placeholder="Cari lomba..."
                  className="h-10 w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 text-[13.5px] outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                />
              </div>
              <button
                type="button"
                onClick={() => openForm()}
                className="h-10 rounded-full bg-brand px-5 text-[13.5px] font-semibold text-white hover:bg-brand-hover"
              >
                + Tambah Lomba
              </button>
            </div>

            {/* GRID KARTU */}
            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Memuat data Dashboard HMPS dari Supabase...
              </div>
            ) : dashList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h4 className="font-bold text-slate-900">
                  {tab === "arsip"
                    ? "Belum ada lomba di Arsip"
                    : `Belum ada lomba di tab ${tab.toUpperCase()}`}
                </h4>
                <p className="mt-1 text-[13px] text-slate-500">
                  {tab === "arsip"
                    ? "Lomba yang diarsipkan akan tersimpan sementara selama 7 hari sebelum terhapus otomatis."
                    : 'Klik "+ Tambah Lomba" untuk menambahkan lomba baru.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {dashList.map((l) => {
                  const tCount = l.teams?.length || 0;
                  const daysLeft = getArchiveDaysLeft(l.archived_at);
                  const posterSrc =
                    l.poster_url ||
                    makeFallbackPosterSvg(l.title, l.organizer, l.scale);
                  return (
                    <article
                      key={l.id}
                      className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card"
                    >
                      <div className="h-[152px] w-[110px] shrink-0 overflow-hidden rounded-[10px] bg-slate-200">
                        <img
                          src={posterSrc}
                          alt={l.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="mb-1.5 flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                            {l.scale}
                          </span>
                          {tab === "arsip" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              <Clock className="h-3 w-3" /> Hilang dlm {daysLeft}{" "}
                              hari
                            </span>
                          )}
                          {l.categories.map((c) => (
                            <span
                              key={c}
                              className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                            >
                              {c}
                            </span>
                          ))}
                        </div>

                        <h3 className="mb-1 text-[15.5px] font-bold leading-snug text-slate-900">
                          {l.title}
                        </h3>
                        <div className="text-[12.5px] text-slate-500">
                          {l.organizer} • {formatRupiah(l.fee)}
                        </div>

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-slate-500">
                          <span>
                            {tab === "arsip" ? "Tenggat awal: " : "Tenggat: "}
                            <b className="text-slate-700">
                              {formatDateID(l.deadline)}
                            </b>
                          </span>
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Eye className="h-3.5 w-3.5" /> {l.views}
                            </span>
                            <button
                              type="button"
                              onClick={() => setForumComp(l)}
                              className="inline-flex items-center gap-1 font-semibold text-brand-text hover:underline"
                            >
                              <Users className="h-3.5 w-3.5" /> {tCount} Tim
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                          {tab === "tayang" && (
                            <>
                              <button
                                type="button"
                                onClick={() => openForm(l)}
                                className="h-8 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-brand hover:bg-brand-soft hover:text-brand"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(l)}
                                className="h-8 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-brand hover:bg-brand-soft hover:text-brand"
                              >
                                Arsipkan
                              </button>
                              <span className="ml-auto border-l border-slate-200 pl-2.5">
                                <button
                                  type="button"
                                  onClick={() => setSmartDelTarget(l)}
                                  className="h-8 rounded-full border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:border-red-400 hover:bg-red-50"
                                >
                                  Hapus
                                </button>
                              </span>
                            </>
                          )}
                          {tab === "draft" && (
                            <>
                              <button
                                type="button"
                                onClick={() => openForm(l)}
                                className="h-8 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-brand hover:bg-brand-soft hover:text-brand"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => publishDraft(l)}
                                className="h-8 rounded-full bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover"
                              >
                                Publikasikan
                              </button>
                              <span className="ml-auto border-l border-slate-200 pl-2.5">
                                <button
                                  type="button"
                                  onClick={() => setSmartDelTarget(l)}
                                  className="h-8 rounded-full border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:border-red-400 hover:bg-red-50"
                                >
                                  Hapus
                                </button>
                              </span>
                            </>
                          )}
                          {tab === "arsip" && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRepubTarget(l);
                                  setRepubDate("2027-01-20");
                                }}
                                className="h-8 rounded-full bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover"
                              >
                                Tayangkan Ulang
                              </button>
                              <span className="ml-auto border-l border-slate-200 pl-2.5">
                                <button
                                  type="button"
                                  onClick={() => setPermaDelTarget(l)}
                                  className="h-8 rounded-full border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:border-red-400 hover:bg-red-50"
                                >
                                  Hapus Permanen
                                </button>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 2: FORM TAMBAH / EDIT LOMBA (2 HALAMAN) ================= */}
        {page === "form" && (
          <div className="mx-auto max-w-[600px] rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="mb-5 grid grid-cols-2 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setWizStep(1)}
                className={`border-b-2 py-2.5 text-[13.5px] font-semibold ${
                  wizStep === 1
                    ? "border-brand text-brand"
                    : "border-transparent text-slate-500"
                }`}
              >
                Informasi Utama
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep1()) setWizStep(2);
                }}
                className={`border-b-2 py-2.5 text-[13.5px] font-semibold ${
                  wizStep === 2
                    ? "border-brand text-brand"
                    : "border-transparent text-slate-500"
                }`}
              >
                Detail &amp; Kategori
              </button>
            </div>

            {fixingReportObj && (
              <div className="mb-4 rounded-xl border border-blue-300 bg-brand-soft px-3.5 py-3 text-xs text-blue-900">
                <strong>Panduan Perbaikan dari Laporan Mahasiswa:</strong>{" "}
                {fixingReportObj.reason} — &quot;{fixingReportObj.detail}&quot;
                <div className="mt-1 text-slate-600">
                  Perbarui bagian terkait lalu klik <b>Publikasikan Lomba</b>{" "}
                  agar laporan otomatis ditandai selesai.
                </div>
              </div>
            )}

            {wizStep === 1 ? (
              <div className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Poster Lomba <span className="text-red-600">*</span>
                  </label>
                  <input
                    ref={posterInputRef}
                    type="file"
                    accept="image/png,image/jpeg"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPoster(f);
                    }}
                  />
                  <div
                    onClick={() => posterInputRef.current?.click()}
                    className="cursor-pointer rounded-xl bg-brand p-5 text-center text-white"
                  >
                    {fPosterUrl ? (
                      <div className="rounded-lg bg-white p-2.5 text-slate-800">
                        <img
                          src={fPosterUrl}
                          alt="Pratinjau poster"
                          className="mx-auto max-h-40 rounded-lg object-contain"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            posterInputRef.current?.click();
                          }}
                          className="mt-2 h-8 rounded-full border-[1.5px] border-brand px-3.5 text-xs font-semibold text-brand hover:bg-brand-soft"
                        >
                          Ganti Poster
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
                          <Upload className="h-4 w-4" />
                        </div>
                        <strong className="text-sm">
                          {uploadingPoster
                            ? "Mengunggah Poster..."
                            : "Upload Poster Lomba"}
                        </strong>
                        <span className="text-xs opacity-90">
                          Format JPG / PNG maksimal 5 MB (tersimpan di Supabase Storage)
                        </span>
                      </div>
                    )}
                  </div>
                  {formErrors.poster && (
                    <small className="mt-1 block text-xs font-medium text-red-600">
                      {formErrors.poster}
                    </small>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Lomba <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={fTitle}
                    onChange={(e) => setFTitle(e.target.value)}
                    placeholder="Contoh: ARKAVIDIA 11.0"
                    className={`w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-brand ${
                      formErrors.title ? "border-red-500" : "border-slate-300"
                    }`}
                  />
                  <small className="text-[11.5px] text-slate-500">
                    Otomatis memeriksa kemiripan dengan lomba aktif dari himpunan lain agar tidak duplikat.
                  </small>
                  {formErrors.title && (
                    <small className="block text-xs font-medium text-red-600">
                      {formErrors.title}
                    </small>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Penyelenggara <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={fOrganizer}
                    onChange={(e) => setFOrganizer(e.target.value)}
                    placeholder="Contoh: HMIF STEI ITB"
                    className={`w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-brand ${
                      formErrors.organizer ? "border-red-500" : "border-slate-300"
                    }`}
                  />
                  {formErrors.organizer && (
                    <small className="block text-xs font-medium text-red-600">
                      {formErrors.organizer}
                    </small>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Skala Lomba <span className="text-red-600">*</span>
                  </label>
                  <div className="flex gap-2">
                    {(["Daerah", "Nasional", "Internasional"] as const).map(
                      (s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setFScale(s)}
                          className={`h-9 flex-1 rounded-full border text-xs font-semibold transition ${
                            fScale === s
                              ? "border-brand bg-brand text-white"
                              : "border-slate-300 bg-white text-slate-500"
                          }`}
                        >
                          {s}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Deskripsi Singkat <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={fDesc}
                    onChange={(e) => setFDesc(e.target.value)}
                    placeholder="Jelaskan tema, ketentuan utama, dan tahap pelaksanaan (online/offline)..."
                    className={`w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-brand ${
                      formErrors.desc ? "border-red-500" : "border-slate-300"
                    }`}
                  />
                  {formErrors.desc && (
                    <small className="block text-xs font-medium text-red-600">
                      {formErrors.desc}
                    </small>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (validateStep1()) setWizStep(2);
                  }}
                  className="h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
                >
                  Lanjutkan ke Detail
                </button>
                <button
                  type="button"
                  disabled={submittingForm}
                  onClick={() => submitForm(true)}
                  className="h-10 w-full rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand hover:bg-brand-soft"
                >
                  Simpan Draft
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Kategori Lomba (Kategori Luas){" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {availableCategories.map((c) => {
                      const checked = fCats.includes(c);
                      return (
                        <div
                          key={c}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                            checked
                              ? "border-brand bg-brand-soft font-semibold text-brand-text"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <label className="flex flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setFCats((p) =>
                                  p.includes(c)
                                    ? p.filter((x) => x !== c)
                                    : [...p, c]
                                )
                              }
                              className="accent-brand"
                            />
                            <span>{c}</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveCustomCategory(c)}
                            title={`Hapus kategori ${c}`}
                            aria-label={`Hapus kategori ${c}`}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-100 hover:text-red-700"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={newCatInput}
                      onChange={(e) => setNewCatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCustomCategory();
                        }
                      }}
                      placeholder="Tambah kategori baru (mis. Fotografi, UI/UX)..."
                      className="h-9 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomCategory}
                      className="h-9 shrink-0 rounded-xl border border-brand bg-brand-soft px-3.5 text-xs font-semibold text-brand-text hover:bg-brand hover:text-white"
                    >
                      + Tambah
                    </button>
                  </div>
                  {formErrors.cats && (
                    <small className="mt-1 block text-xs font-medium text-red-600">
                      {formErrors.cats}
                    </small>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Biaya Pendaftaran (Rp){" "}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={fFee}
                      onChange={(e) => setFFee(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
                    />
                    <small className="text-[11.5px] text-slate-500">
                      Isi 0 apabila gratis.
                    </small>
                    {formErrors.fee && (
                      <small className="block text-xs font-medium text-red-600">
                        {formErrors.fee}
                      </small>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tenggat Pendaftaran <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="date"
                      value={fDeadline}
                      onChange={(e) => setFDeadline(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
                    />
                    {formErrors.deadline && (
                      <small className="block text-xs font-medium text-red-600">
                        {formErrors.deadline}
                      </small>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Ukuran Tim
                    </label>
                    <input
                      type="text"
                      value={fQuota}
                      onChange={(e) => setFQuota(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Kontak PIC (IG / WA) <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={fPic}
                      onChange={(e) => setFPic(e.target.value)}
                      placeholder="https://instagram.com/..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
                    />
                    {formErrors.pic && (
                      <small className="block text-xs font-medium text-red-600">
                        {formErrors.pic}
                      </small>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tautan Pendaftaran <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="url"
                    value={fLink}
                    onChange={(e) => setFLink(e.target.value)}
                    placeholder="https://contoh-lomba.id/daftar"
                    className={`w-full rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-brand ${
                      formErrors.link ? "border-red-500" : "border-slate-300"
                    }`}
                  />
                  <small className="text-[11.5px] text-slate-500">
                    Wajib diawali https:// agar tautan dapat dibuka mahasiswa.
                  </small>
                  {formErrors.link && (
                    <small className="block text-xs font-medium text-red-600">
                      {formErrors.link}
                    </small>
                  )}
                </div>

                <button
                  type="button"
                  disabled={submittingForm}
                  onClick={() => submitForm(false)}
                  className="h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  {submittingForm ? "Menyimpan..." : "Publikasikan Lomba"}
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submittingForm}
                    onClick={() => submitForm(true)}
                    className="h-10 rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand hover:bg-brand-soft"
                  >
                    Simpan Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setWizStep(1)}
                    className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white hover:bg-slate-600"
                  >
                    Kembali
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 3: PROFILE PAGE HMPS (Dengan Ikon Kamera Ganti Foto) ================= */}
        {page === "profil" && (
          <div className="mx-auto max-w-[540px] rounded-2xl border border-slate-200 bg-white p-7 shadow-card">
            <div className="relative mx-auto mb-4 h-[84px] w-[84px]">
              <div className="flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full border-[3px] border-blue-100 bg-blue-900 text-[15px] font-extrabold text-white">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={hmpsCode}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  hmpsCode
                )}
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadHmpsAvatar(f);
                }}
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                title="Ganti Foto Profil Himpunan"
                aria-label="Ganti Foto Profil Himpunan"
                className="absolute -bottom-0.5 -right-0.5 flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-white bg-brand text-white shadow transition hover:scale-105 hover:bg-brand-hover"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <strong className="text-[15px] text-slate-900">
                  {profile.full_name}
                </strong>
                <div className="text-xs text-slate-500">
                  {profile.prodi} • UIN Jakarta
                </div>
              </div>
              {!hmpsEditing && (
                <button
                  type="button"
                  onClick={() => setHmpsEditing(true)}
                  className="h-8 rounded-full border-[1.5px] border-brand bg-white px-3.5 text-xs font-semibold text-brand hover:bg-brand-soft"
                >
                  Edit Profil
                </button>
              )}
            </div>

            <form onSubmit={handleSaveHmpsProfile} className="space-y-3">
              {[
                { label: "Nama Himpunan", val: pName, set: setPName },
                { label: "Program Studi", val: pProdi, set: setPProdi },
                { label: "Kampus", val: pKampus, set: setPKampus },
                {
                  label: "Kontak / Email Himpunan",
                  val: pKontak,
                  set: setPKontak,
                },
              ].map((f) => (
                <div key={f.label} className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">
                    {f.label}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!hmpsEditing}
                    value={f.val}
                    onChange={(e) => f.set(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              ))}

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">
                  Bio / Deskripsi Himpunan
                </label>
                <textarea
                  rows={3}
                  disabled={!hmpsEditing}
                  value={pBio}
                  onChange={(e) => setPBio(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Website / Linktree
                  </label>
                  <input
                    type="url"
                    disabled={!hmpsEditing}
                    value={pWeb}
                    onChange={(e) => setPWeb(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Instagram
                  </label>
                  <input
                    type="text"
                    disabled={!hmpsEditing}
                    value={pIg}
                    onChange={(e) => setPIg(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>

              {hmpsEditing && (
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setHmpsEditing(false)}
                    className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
                  >
                    Save
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {/* ================= PAGE 4: NOTIFICATION & AUDIT PRODI ================= */}
        {page === "notif" && (
          <div className="max-w-[840px]">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Notifikasi &amp; Laporan Lomba (Terintegrasi Audit Prodi)
              </h2>
              <p className="text-[13px] text-slate-500">
                Setiap laporan kendala dari mahasiswa otomatis tercatat secara
                real-time untuk {hmpsCode} sekaligus diteruskan ke Program Studi
              </p>
            </div>

            {reports.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h4 className="font-bold text-slate-900">
                  Belum ada laporan masuk
                </h4>
                <p className="mt-1 text-[13px] text-slate-500">
                  Seluruh informasi lomba yang tayang saat ini berjalan dengan baik.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {reports.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-[14px] border border-slate-200 bg-white px-5 py-4 shadow-card"
                  >
                    <div className="min-w-[260px] flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-brand-soft px-2.5 py-0.5 text-[11.5px] font-bold text-brand-text">
                          {r.audit_status}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            r.resolved
                              ? "bg-green-50 text-green-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {r.resolved ? "Selesai Ditinjau" : "Perlu Ditinjau"}
                        </span>
                      </div>
                      <div className="text-sm text-slate-900">
                        <strong>{r.competition_title}</strong> — {r.reason}
                      </div>
                      <p className="mt-1 text-[13px] text-slate-500">
                        {r.detail}{" "}
                        <span className="text-xs text-slate-400">
                          ({formatRelativeTime(r.created_at)})
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-center">
                      {r.resolved ? (
                        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                          Selesai
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const target = competitions.find(
                                (c) => c.id === r.competition_id
                              );
                              if (target) openForm(target, r.id);
                            }}
                            className="h-9 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-hover"
                          >
                            Perbaiki Data
                          </button>
                          <button
                            type="button"
                            onClick={() => resolveReportWithUndo(r)}
                            className="h-9 rounded-full border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Tandai Selesai
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 5: KATALOG SEMUA LOMBA (NO REKOMENDASI) ================= */}
        {page === "katalog" && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-[380px] max-w-full">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={katSearch}
                    onChange={(e) => setKatSearch(e.target.value)}
                    placeholder="Cari lomba, penyelenggara, atau himpunan..."
                    className="h-10 w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 text-[13.5px] outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setKatFilterOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:border-brand hover:text-brand"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Filter</span>
                  {katFilterCount > 0 && (
                    <span className="rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {katFilterCount}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[13px] font-medium text-slate-500">
                  {katalogList.length} Lomba Tersedia
                </span>
                <select
                  value={katSort}
                  onChange={(e) =>
                    setKatSort(
                      e.target.value as "newest" | "popular" | "deadline"
                    )
                  }
                  className="h-[38px] rounded-full border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-800 outline-none"
                >
                  <option value="newest">Terbaru</option>
                  <option value="popular">Terpopuler</option>
                  <option value="deadline">Tenggat Terdekat</option>
                </select>
              </div>
            </div>

            {katalogList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h4 className="font-bold text-slate-900">
                  Tidak ada lomba yang cocok
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setKatSearch("");
                    setKatScales([]);
                    setKatCats([]);
                    setKatFeeMin("");
                    setKatFeeMax("");
                    setKatHmps("");
                  }}
                  className="mt-3 h-8 rounded-full border-[1.5px] border-brand px-4 text-xs font-semibold text-brand"
                >
                  Atur Ulang
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {katalogList.map((l) => {
                  const tCount = l.teams?.length || 0;
                  const isOwn = l.uploaded_by === hmpsCode;
                  const posterSrc =
                    l.poster_url ||
                    makeFallbackPosterSvg(l.title, l.organizer, l.scale);
                  return (
                    <article
                      key={l.id}
                      onClick={() => setKatDetailComp(l)}
                      className="flex cursor-pointer gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-card-hover"
                    >
                      <div className="h-[152px] w-[110px] shrink-0 overflow-hidden rounded-[10px] bg-slate-200">
                        <img
                          src={posterSrc}
                          alt={l.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="mb-1.5 flex items-start justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                              {l.scale}
                            </span>
                            {l.categories.map((c) => (
                              <span
                                key={c}
                                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                          {isOwn && (
                            <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-green-700">
                              Unggahan Anda
                            </span>
                          )}
                        </div>
                        <h3 className="mb-1 text-[15.5px] font-bold leading-snug text-slate-900">
                          {l.title}
                        </h3>
                        <div className="mb-1 text-[12.5px] text-slate-500">
                          {l.organizer}
                        </div>
                        <div className="text-xs font-semibold text-brand-text">
                          Diunggah oleh {l.uploaded_by} • {formatRupiah(l.fee)}
                        </div>
                        <div className="mt-auto flex items-center justify-between pt-3 text-xs text-slate-500">
                          <span>{l.date_label || formatDateID(l.deadline)}</span>
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center gap-1">
                              <Eye className="h-3.5 w-3.5" /> {l.views}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" /> {tCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ================= MODALS ================= */}

      {/* KATALOG DETAIL MODAL (Bersih, TANPA tombol Rekomendasi!) */}
      <Modal
        open={Boolean(katDetailComp)}
        onClose={() => setKatDetailComp(null)}
      >
        {katDetailComp && (
          <div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                {katDetailComp.scale}
              </span>
              {katDetailComp.categories.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                >
                  {c}
                </span>
              ))}
            </div>
            <h3 className="mb-1 text-[17px] font-bold text-slate-900">
              {katDetailComp.title}
            </h3>
            <p className="mb-3 text-[13px] text-slate-500">
              {katDetailComp.organizer} • Diunggah oleh{" "}
              <b>{katDetailComp.uploaded_by}</b>
            </p>
            <p className="mb-3 whitespace-pre-line text-[13px] leading-relaxed text-slate-700">
              {katDetailComp.description}
            </p>
            <div className="divide-y divide-slate-100 text-[13px]">
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Biaya</span>
                <strong>{formatRupiah(katDetailComp.fee)}</strong>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Tenggat</span>
                <strong>{formatDateID(katDetailComp.deadline)}</strong>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Forum Tim Aktif</span>
                <strong>{katDetailComp.teams?.length || 0} Tim</strong>
              </div>
              <div className="flex items-start justify-between gap-4 py-2">
                <span className="shrink-0 text-slate-500">Link Pendaftaran</span>
                <a
                  href={katDetailComp.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 break-all text-right font-medium text-brand hover:underline"
                >
                  {katDetailComp.link} ↗
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setKatDetailComp(null)}
              className="mt-4 h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
            >
              Tutup
            </button>
          </div>
        )}
      </Modal>

      {/* DUPLICATE DETECTION MODAL (TANPA tombol Rekomendasi!) */}
      <Modal open={Boolean(dupInfo)} onClose={() => setDupInfo(null)}>
        {dupInfo && (
          <div>
            <h3 className="mb-1.5 text-[16.5px] font-bold">
              Lomba Serupa Sudah Terdaftar
            </h3>
            <p className="mb-3.5 text-[13px] text-slate-500">
              Lomba <b>{dupInfo.title}</b> sudah dipublikasikan oleh{" "}
              <b>{dupInfo.uploaded_by}</b>. Periksa pratinjau di bawah untuk
              memastikan tidak terjadi unggahan ganda di katalog mahasiswa:
            </p>
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px]">
              <strong>{dupInfo.title}</strong>
              <div className="mt-1 text-xs text-slate-500">
                {dupInfo.organizer} • Tenggat: {formatDateID(dupInfo.deadline)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDupInfo(null);
                  setPage("dashboard");
                }}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batalkan
              </button>
              <button
                type="button"
                onClick={() => {
                  setDupInfo(null);
                  submitForm(false, true);
                }}
                className="h-10 rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand hover:bg-brand-soft"
              >
                Lomba Berbeda
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ARCHIVE CONFIRM MODAL */}
      <Modal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
      >
        {archiveTarget && (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Archive className="h-5 w-5" />
            </div>
            <h3 className="mb-1.5 text-[16.5px] font-bold">Arsipkan Lomba?</h3>
            <p className="mb-4 text-[13px] text-slate-500">
              <b>{archiveTarget.title}</b> akan dipindahkan ke tab <b>Arsip</b>{" "}
              dan otomatis terhapus setelah 7 hari jika tidak ditayangkan ulang.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => archiveComp(archiveTarget)}
                className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
              >
                Arsipkan
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* SMART DELETE MODAL (Arsipkan 7 Hari atau Hapus Permanen) */}
      <Modal
        open={Boolean(smartDelTarget)}
        onClose={() => setSmartDelTarget(null)}
      >
        {smartDelTarget && (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mb-1.5 text-[16.5px] font-bold">Hapus Lomba?</h3>
            <p className="mb-4 text-[13px] text-slate-500">
              Pilih <b>Arsipkan Sementara (7 Hari)</b> agar masih bisa dipulihkan
              jika terhapus tidak sengaja, atau <b>Hapus Permanen</b> untuk
              menghapus seketika.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => archiveComp(smartDelTarget)}
                className="h-10 w-full rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand hover:bg-brand-soft"
              >
                Arsipkan Sementara (Otomatis Hilang 7 Hari)
              </button>
              <button
                type="button"
                onClick={() => deleteCompPermanent(smartDelTarget)}
                className="h-10 w-full rounded-full bg-red-600 text-[13.5px] font-semibold text-white hover:bg-red-700"
              >
                Hapus Permanen Sekarang
              </button>
              <button
                type="button"
                onClick={() => setSmartDelTarget(null)}
                className="h-10 w-full rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* PERMANENT DELETE MODAL (Dari tab Arsip) */}
      <Modal
        open={Boolean(permaDelTarget)}
        onClose={() => setPermaDelTarget(null)}
      >
        {permaDelTarget && (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 className="mb-1.5 text-[16.5px] font-bold">Hapus Permanen?</h3>
            <p className="mb-4 text-[13px] text-slate-500">
              <b>{permaDelTarget.title}</b> akan dihapus secara permanen dari
              Arsip dan tidak dapat dipulihkan kembali.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPermaDelTarget(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => deleteCompPermanent(permaDelTarget)}
                className="h-10 rounded-full bg-red-600 text-[13.5px] font-semibold text-white hover:bg-red-700"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* REPUBLISH (TAYANGKAN ULANG) MODAL */}
      <Modal open={Boolean(repubTarget)} onClose={() => setRepubTarget(null)}>
        {repubTarget && (
          <div>
            <h3 className="mb-1.5 text-[16.5px] font-bold">
              Tayangkan Ulang Lomba
            </h3>
            <p className="mb-4 text-[13px] text-slate-500">
              Atur tanggal tenggat terbaru untuk <b>{repubTarget.title}</b> agar
              aktif kembali di katalog Mahasiswa.
            </p>
            <div className="mb-4 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Tenggat Pendaftaran Terbaru
              </label>
              <input
                type="date"
                value={repubDate}
                onChange={(e) => setRepubDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRepubTarget(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={republishComp}
                className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
              >
                Tayangkan Ulang
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* FORUM TIM PREVIEW MODAL */}
      <Modal open={Boolean(forumComp)} onClose={() => setForumComp(null)}>
        {forumComp && (
          <div>
            <h3 className="mb-3 text-[16.5px] font-bold">
              Forum Tim — {forumComp.title}
            </h3>
            {!forumComp.teams?.length ? (
              <p className="text-[13px] text-slate-500">
                Belum ada forum tim terbentuk untuk lomba ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {forumComp.teams.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px]"
                  >
                    <strong>{t.name}</strong>
                    <div className="text-xs text-slate-500">
                      Ketua: {t.leader_name} • Anggota: {t.members.length}/
                      {t.max_members}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Dicari: {t.roles_needed.join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setForumComp(null)}
              className="mt-4 h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white"
            >
              Tutup
            </button>
          </div>
        )}
      </Modal>

      {/* DASHBOARD FILTER MODAL */}
      <Modal open={dashFilterOpen} onClose={() => setDashFilterOpen(false)}>
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-2 text-xs font-bold">Skala Lomba</div>
        <div className="mb-4 grid grid-cols-2 gap-2">
          {["", "Daerah", "Nasional", "Internasional"].map((s) => (
            <label
              key={s || "all"}
              className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700"
            >
              <input
                type="radio"
                name="dashScale"
                checked={dashFilterScale === s}
                onChange={() => setDashFilterScale(s)}
                className="accent-brand"
              />
              {s || "Semua"}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setDashFilterScale("");
              setDashFilterOpen(false);
            }}
            className="h-10 rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand"
          >
            Atur Ulang
          </button>
          <button
            type="button"
            onClick={() => setDashFilterOpen(false)}
            className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white"
          >
            Terapkan
          </button>
        </div>
      </Modal>

      {/* KATALOG FILTER MODAL */}
      <Modal open={katFilterOpen} onClose={() => setKatFilterOpen(false)}>
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-2 text-xs font-bold">Skala Lomba</div>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {["Daerah", "Nasional", "Internasional"].map((s) => (
            <label
              key={s}
              className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700"
            >
              <input
                type="checkbox"
                checked={katScales.includes(s)}
                onChange={() =>
                  setKatScales((p) =>
                    p.includes(s) ? p.filter((x) => x !== s) : [...p, s]
                  )
                }
                className="accent-brand"
              />
              {s}
            </label>
          ))}
        </div>
        <div className="mb-2 text-xs font-bold">Kategori</div>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {availableCategories.map((c) => (
            <label
              key={c}
              className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700"
            >
              <input
                type="checkbox"
                checked={katCats.includes(c)}
                onChange={() =>
                  setKatCats((p) =>
                    p.includes(c) ? p.filter((x) => x !== c) : [...p, c]
                  )
                }
                className="accent-brand"
              />
              {c}
            </label>
          ))}
        </div>
        <div className="mb-2 text-xs font-bold">Rentang Harga (Rp)</div>
        <div className="mb-3 grid grid-cols-2 gap-2.5">
          <input
            type="number"
            min={0}
            step={10000}
            value={katFeeMin}
            onChange={(e) => setKatFeeMin(e.target.value)}
            placeholder="Min (0)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-[13px]"
          />
          <input
            type="number"
            min={0}
            step={10000}
            value={katFeeMax}
            onChange={(e) => setKatFeeMax(e.target.value)}
            placeholder="Maks (bebas)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-[13px]"
          />
        </div>
        <div className="mb-1.5 text-xs font-bold">Himpunan Pengunggah</div>
        <input
          type="text"
          list="adminKatHmps"
          value={katHmps}
          onChange={(e) => setKatHmps(e.target.value)}
          placeholder="Ketik atau pilih himpunan..."
          className="mb-4 w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px]"
        />
        <datalist id="adminKatHmps">
          {ESEMESTA_HMPS_LIST.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setKatScales([]);
              setKatCats([]);
              setKatFeeMin("");
              setKatFeeMax("");
              setKatHmps("");
              setKatFilterOpen(false);
            }}
            className="h-10 rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand"
          >
            Atur Ulang
          </button>
          <button
            type="button"
            onClick={() => setKatFilterOpen(false)}
            className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white"
          >
            Terapkan
          </button>
        </div>
      </Modal>

      {/* LOGOUT CONFIRMATION MODAL */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        maxWidthClass="max-w-[392px]"
      >
        <div className="py-2 text-center">
          <img
            src="/logo-uin.png"
            alt="Logo UIN Jakarta"
            className="mx-auto mb-4 h-[82px] w-[80px] object-contain"
          />
          <h3 className="mb-6 text-[20px] font-bold leading-snug text-slate-900">
            Apakah Anda Yakin
            <br />
            Untuk Logout
          </h3>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={async () => {
                setLogoutModalOpen(false);
                await onLogout();
              }}
              className="h-12 w-full rounded-full bg-gradient-to-b from-[#21a6f7] to-[#1694e8] text-[15.5px] font-bold text-white shadow-blue-glow"
            >
              Logout
            </button>
            <button
              type="button"
              onClick={() => setLogoutModalOpen(false)}
              className="h-12 w-full rounded-full bg-[#8c8c8c] text-[15.5px] font-bold text-white hover:bg-[#757575]"
            >
              Batal
            </button>
          </div>
        </div>
      </Modal>

      {/* HELP & FAQ DRAWER (KHUSUS ADMIN HMPS) */}
      <HelpDrawer
        open={helpOpen}
        role="admin"
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
