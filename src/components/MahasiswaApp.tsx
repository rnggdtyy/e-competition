"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Menu,
  ArrowLeft,
  HelpCircle,
  Bell,
  Bookmark,
  LogOut,
  Search,
  SlidersHorizontal,
  Eye,
  Users,
  MessageSquare,
  Flag,
  MoreVertical,
  Award,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  Competition,
  Profile,
  Team,
  TeamCandidate,
} from "@/types/database";
import {
  ESEMESTA_CATEGORIES,
  ESEMESTA_HARD_SKILLS,
  ESEMESTA_HMPS_LIST,
  ESEMESTA_MINAT_LIST,
  ESEMESTA_REPORT_REASONS,
  ESEMESTA_SOFT_SKILLS,
  formatDateID,
  formatRelativeTime,
  formatRupiah,
  getInitials,
  makeFallbackPosterSvg,
} from "@/lib/constants";
import Modal from "./Modal";
import HelpDrawer from "./HelpDrawer";
import type { ToastState } from "./Toast";

type MhsPage = "beranda" | "detail" | "saved" | "notif" | "profil" | "applicant";

interface MahasiswaAppProps {
  profile: Profile;
  onProfileChange: (p: Profile) => void;
  onLogout: () => Promise<void>;
  showToast: (text: string, onUndo?: (() => void) | null) => void;
  toast?: ToastState | null;
}

export default function MahasiswaApp({
  profile,
  onProfileChange,
  onLogout,
  showToast,
}: MahasiswaAppProps) {
  const [page, setPage] = useState<MhsPage>("beranda");
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<TeamCandidate[]>([]);
  const [myApplications, setMyApplications] = useState<TeamCandidate[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const knownCandIdsRef = useRef<Set<string>>(new Set());
  const knownAppStatusRef = useRef<Map<string, string>>(new Map());
  const knownFullTeamIdsRef = useRef<Set<string>>(new Set());
  const knownCommentIdsRef = useRef<Set<string>>(new Set());
  const knownCommentReplyRef = useRef<Map<string, string>>(new Map());
  const commentInitRef = useRef(false);
  const notifInitializedRef = useRef(false);

  // Filters & search
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "popular" | "deadline">("newest");
  const [filterScales, setFilterScales] = useState<string[]>([]);
  const [filterCats, setFilterCats] = useState<string[]>([]);
  const [filterFeeMin, setFilterFeeMin] = useState("");
  const [filterFeeMax, setFilterFeeMax] = useState("");
  const [filterHmps, setFilterHmps] = useState("");
  const [filterModalOpen, setFilterModalOpen] = useState(false);

  // Detail & interactive state
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  // Modals: Join Team, Create Team, Report Lomba, Highlight Pelamar, Confirm Accept, Cert Preview
  const [joinTeam, setJoinTeam] = useState<Team | null>(null);
  const [joinRole, setJoinRole] = useState("");
  const [joinNote, setJoinNote] = useState("");

  const [createTeamComp, setCreateTeamComp] = useState<Competition | null>(null);
  const [ntName, setNtName] = useState("");
  const [ntRoles, setNtRoles] = useState("");
  const [ntMax, setNtMax] = useState(3);
  const [deleteTeamTarget, setDeleteTeamTarget] = useState<Team | null>(null);

  const [reportComp, setReportComp] = useState<Competition | null>(null);
  const [repReason, setRepReason] = useState(ESEMESTA_REPORT_REASONS[0]);
  const [repOther, setRepOther] = useState("");
  const [repOtherTouched, setRepOtherTouched] = useState(false);
  const [repDetail, setRepDetail] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const [highlightCand, setHighlightCand] = useState<TeamCandidate | null>(null);
  const [activeApplicant, setActiveApplicant] = useState<TeamCandidate | null>(null);
  const [confirmAcceptCand, setConfirmAcceptCand] = useState<TeamCandidate | null>(null);
  const [certPreview, setCertPreview] = useState<{ title: string; src: string } | null>(null);

  // Profile Edit/Save Lock State
  const [profEditing, setProfEditing] = useState(false);
  const [hpInput, setHpInput] = useState(profile.no_handphone || "");
  const [hobiInput, setHobiInput] = useState(profile.hobi || "");
  const [hardSkills, setHardSkills] = useState<string[]>(profile.hard_skills || []);
  const [softSkills, setSoftSkills] = useState<string[]>(profile.soft_skills || []);
  const [minatList, setMinatList] = useState<string[]>(profile.minat || []);
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [minatModalOpen, setMinatModalOpen] = useState(false);

  // Achievement upload modal
  const [achModalOpen, setAchModalOpen] = useState(false);
  const [achType, setAchType] = useState("Achievement Lomba");
  const [achTitle, setAchTitle] = useState("");
  const [achOrg, setAchOrg] = useState("");
  const [achImageUrl, setAchImageUrl] = useState("");
  const [uploadingAch, setUploadingAch] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const isFetchingRef = useRef(false);
  const lastMutationAtRef = useRef(0);

  const fetchAll = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [compRes, meRes] = await Promise.all([
        fetch("/api/competitions", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      if (compRes.ok) {
        const cd = await compRes.json();
        const nextComps: Competition[] = cd.competitions || [];
        if (commentInitRef.current) {
          for (const comp of nextComps) {
            for (const cm of comp.comments || []) {
              const isNew = !knownCommentIdsRef.current.has(cm.id);
              const prevReply = knownCommentReplyRef.current.get(cm.id) || "";
              const hasNewReply = !prevReply && Boolean(cm.reply);

              if (isNew && cm.user_id !== profile.id) {
                showToast(`Komentar baru dari ${cm.author_name} di ${comp.title}!`);
              } else if (hasNewReply && cm.user_id === profile.id) {
                showToast(`Komentar kamu di ${comp.title} mendapat balasan!`);
              }
            }
          }
        }
        const nextCommentIds = new Set<string>();
        const nextCommentReplies = new Map<string, string>();
        for (const comp of nextComps) {
          for (const cm of comp.comments || []) {
            nextCommentIds.add(cm.id);
            nextCommentReplies.set(cm.id, cm.reply || "");
          }
        }
        knownCommentIdsRef.current = nextCommentIds;
        knownCommentReplyRef.current = nextCommentReplies;
        commentInitRef.current = true;
        setCompetitions(nextComps);
      }
      if (meRes.ok) {
        const md = await meRes.json();
        if (md.profile) onProfileChange(md.profile);
        setSavedIds(md.savedIds || []);
        const nextCands: TeamCandidate[] = md.candidates || [];
        const nextApps: TeamCandidate[] = md.myApplications || [];

        if (notifInitializedRef.current) {
          const newPending = nextCands.filter(
            (c) => c.status === "pending" && !knownCandIdsRef.current.has(c.id)
          );
          if (newPending.length > 0) {
            const first = newPending[0];
            showToast(
              `Permintaan gabung tim baru dari ${
                first.applicant?.full_name || "Mahasiswa"
              } (${first.team?.name || "Tim"})!`
            );
          }

          for (const app of nextApps) {
            const prevStatus = knownAppStatusRef.current.get(app.id);
            const tFull = Boolean(
              app.team &&
                Array.isArray(app.team.members) &&
                app.team.members.length >= (app.team.max_members || 3)
            );
            if (prevStatus === "pending" && app.status !== "pending") {
              showToast(
                app.status === "accepted"
                  ? tFull
                    ? `Selamat! Kamu diterima & tim ${app.team?.name || ""} sudah penuh! Silakan chat via Outlook.`
                    : `Selamat! Lamaranmu ke tim ${app.team?.name || ""} diterima!`
                  : `Lamaranmu ke tim ${app.team?.name || ""} belum diterima.`
              );
            } else if (
              app.status === "accepted" &&
              tFull &&
              app.team?.id &&
              !knownFullTeamIdsRef.current.has(app.team.id)
            ) {
              showToast(
                `Tim ${app.team.name} sudah penuh & terbentuk! Cek Notification untuk chat via Outlook.`
              );
            }
          }
        }

        knownCandIdsRef.current = new Set(nextCands.map((c) => c.id));
        knownAppStatusRef.current = new Map(nextApps.map((a) => [a.id, a.status]));
        const fullIds = new Set<string>();
        for (const app of nextApps) {
          if (
            app.status === "accepted" &&
            app.team?.id &&
            Array.isArray(app.team.members) &&
            app.team.members.length >= (app.team.max_members || 3)
          ) {
            fullIds.add(app.team.id);
          }
        }
        knownFullTeamIdsRef.current = fullIds;
        notifInitializedRef.current = true;

        setCandidates(nextCands);
        setMyApplications(nextApps);
      }
    } finally {
      isFetchingRef.current = false;
      setLoadingData(false);
    }
  }, [onProfileChange, profile.id, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Sync profile draft inputs when not editing
  useEffect(() => {
    if (!profEditing) {
      setHpInput(profile.no_handphone || "");
      setHobiInput(profile.hobi || "");
      setHardSkills(profile.hard_skills || []);
      setSoftSkills(profile.soft_skills || []);
      setMinatList(profile.minat || []);
    }
  }, [profile, profEditing]);

  // Close popover on outside click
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
        .channel("esemesta-mhs-realtime")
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
          { event: "*", schema: "public", table: "competition_comments" },
          () => {
            fetchAll();
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "team_candidates" },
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

  // Open Detail Lomba & Increment Views Real-Time via RPC
  async function openDetail(compId: string) {
    setSelectedCompId(compId);
    setPage("detail");
    window.scrollTo({ top: 0 });
    try {
      const res = await fetch(`/api/competitions/${compId}/view`, {
        method: "POST",
      });
      if (res.ok) {
        const { views } = await res.json();
        setCompetitions((prev) =>
          prev.map((c) => (c.id === compId ? { ...c, views } : c))
        );
      }
    } catch {
      // silent fallback
    }
  }

  async function toggleSave(compId: string) {
    const wasSaved = savedIds.includes(compId);
    setSavedIds((prev) =>
      wasSaved ? prev.filter((id) => id !== compId) : [...prev, compId]
    );
    const res = await fetch(`/api/competitions/${compId}/save`, {
      method: "POST",
    });
    if (res.ok) {
      if (wasSaved) {
        showToast("Lomba dihapus dari Saved", () => toggleSave(compId));
      } else {
        showToast("Lomba Berhasil Disimpan!");
      }
    }
  }

  async function handleSendComment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCompId || !commentText.trim() || sendingComment) return;
    setSendingComment(true);
    try {
      const res = await fetch(`/api/competitions/${selectedCompId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: commentText.trim() }),
      });
      if (res.ok) {
        setCommentText("");
        await fetchAll();
        showToast("Komentar berhasil dikirim!");
      }
    } finally {
      setSendingComment(false);
    }
  }

  async function handleCreateTeam() {
    if (!createTeamComp) return;
    if (!ntName.trim() || !ntRoles.trim()) {
      showToast("Lengkapi nama tim dan peran yang dibutuhkan!");
      return;
    }
    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        competition_id: createTeamComp.id,
        name: ntName.trim(),
        roles_needed: ntRoles,
        max_members: ntMax,
      }),
    });
    if (res.ok) {
      setCreateTeamComp(null);
      setNtName("");
      setNtRoles("");
      setNtMax(3);
      await fetchAll();
      showToast("Forum Tim Berhasil Dibuat!");
    } else {
      const d = await res.json();
      showToast(d.error || "Gagal membuat tim.");
    }
  }

  async function handleJoinTeamSubmit() {
    if (!joinTeam) return;
    const res = await fetch(`/api/teams/${joinTeam.id}/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role_applied: joinRole || joinTeam.roles_needed[0] || "Anggota",
        note: joinNote,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setJoinTeam(null);
      setJoinNote("");
      showToast("Pengajuan masuk tim Berhasil Dikirim!");
    } else {
      showToast(d.error || "Gagal mengirim permintaan.");
    }
  }

  async function handleReportSubmit() {
    if (!reportComp) return;
    const isOther = repReason === "Yang lainnya:";
    if (isOther && repOther.trim().length < 5) {
      setRepOtherTouched(true);
      return;
    }
    setSubmittingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competition_id: reportComp.id,
          reason: repReason,
          custom_reason: repOther.trim(),
          detail: repDetail.trim(),
        }),
      });
      const d = await res.json();
      if (res.ok) {
        const target = reportComp.uploaded_by;
        setReportComp(null);
        setRepReason(ESEMESTA_REPORT_REASONS[0]);
        setRepOther("");
        setRepOtherTouched(false);
        setRepDetail("");
        showToast(
          `Terima kasih! Laporan telah diteruskan secara real-time ke ${target} untuk segera diperbaiki.`
        );
      } else {
        showToast(d.error || "Gagal mengirim laporan.");
      }
    } finally {
      setSubmittingReport(false);
    }
  }

  function getOutlookComposeUrl(emails: string[], teamName: string, compTitle: string) {
    const to = emails.filter(Boolean).join(",");
    const subject = `Koordinasi Tim ${teamName} — ${compTitle}`;
    return `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(
      to
    )}&subject=${encodeURIComponent(subject)}`;
  }

  async function handleCandidateDecision(cand: TeamCandidate, status: "accepted" | "rejected") {
    lastMutationAtRef.current = Date.now();
    // Optimistic UI: langsung tutup modal & update daftar kandidat agar terasa instan
    setConfirmAcceptCand(null);
    setActiveApplicant(null);
    if (page === "applicant") setPage("notif");
    setCandidates((prev) =>
      prev.map((item) => (item.id === cand.id ? { ...item, status } : item))
    );
    const willBeFull =
      status === "accepted" &&
      (cand.team?.members?.length || 1) + 1 >= (cand.team?.max_members || 3);
    showToast(
      status === "accepted"
        ? willBeFull
          ? `Tim "${cand.team?.name || ""}" sudah penuh & terbentuk! Silakan koordinasi via Email Outlook.`
          : `${cand.applicant?.full_name || "Pelamar"} Berhasil Bergabung!`
        : `Permintaan ${cand.applicant?.full_name || "Pelamar"} ditolak.`
    );

    const res = await fetch(`/api/candidates/${cand.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      fetchAll();
    } else {
      const d = await res.json().catch(() => ({}));
      fetchAll();
      showToast(d.error || "Gagal memproses keputusan kandidat.");
    }
  }

  async function handleDeleteTeam(team: Team) {
    lastMutationAtRef.current = Date.now();
    setDeleteTeamTarget(null);
    setCompetitions((prev) =>
      prev.map((c) => ({
        ...c,
        teams: (c.teams || []).filter((t) => t.id !== team.id),
      }))
    );
    showToast(`Tim "${team.name}" berhasil dihapus.`);

    const res = await fetch(`/api/teams/${team.id}`, { method: "DELETE" });
    if (res.ok) {
      fetchAll();
    } else {
      fetchAll();
      showToast("Gagal menghapus tim.");
    }
  }

  async function handleCancelApplication(app: TeamCandidate) {
    lastMutationAtRef.current = Date.now();
    setMyApplications((prev) => prev.filter((item) => item.id !== app.id));
    showToast("Pengajuan gabung tim dibatalkan.");

    const res = await fetch(`/api/candidates/${app.id}`, { method: "DELETE" });
    if (res.ok) {
      fetchAll();
    } else {
      fetchAll();
      showToast("Gagal membatalkan pengajuan.");
    }
  }

  async function handleSaveProfile() {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        no_handphone: hpInput.trim(),
        hobi: hobiInput.trim(),
        hard_skills: hardSkills,
        soft_skills: softSkills,
        minat: minatList,
      }),
    });
    if (res.ok) {
      const { profile: updated } = await res.json();
      onProfileChange(updated);
      setProfEditing(false);
      showToast("Profil Berhasil Disimpan!");
    } else {
      showToast("Gagal menyimpan profil.");
    }
  }

  async function handleUploadCertFile(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ukuran berkas melebihi 5 MB. Gunakan JPG/PNG di bawah 5 MB.");
      return;
    }
    setUploadingAch(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "certificates");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok) {
        setAchImageUrl(d.url);
      } else {
        showToast(d.error || "Gagal mengunggah sertifikat.");
      }
    } finally {
      setUploadingAch(false);
    }
  }

  async function handleAddAchievement() {
    if (!achTitle.trim() || !achOrg.trim()) {
      showToast("Lengkapi judul dan penyelenggara/tahun terlebih dahulu.");
      return;
    }
    const res = await fetch("/api/profile/achievements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: achType,
        title: achTitle.trim(),
        org: achOrg.trim(),
        image_url: achImageUrl,
      }),
    });
    if (res.ok) {
      setAchModalOpen(false);
      setAchTitle("");
      setAchOrg("");
      setAchImageUrl("");
      await fetchAll();
      showToast("Pengalaman & Achievement berhasil ditambahkan!");
    }
  }

  async function handleDeleteAchievement(achId: string) {
    const res = await fetch(`/api/profile/achievements/${achId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchAll();
      showToast("Pengalaman dihapus.");
    }
  }

  // Derived lists
  const activeFilterCount =
    filterScales.length +
    filterCats.length +
    (filterFeeMin !== "" || filterFeeMax !== "" ? 1 : 0) +
    (filterHmps ? 1 : 0);

  const visibleCompetitions = competitions
    .filter((l) => {
      if (l.status !== "tayang") return false;
      const q = search.trim().toLowerCase();
      if (
        q &&
        !`${l.title} ${l.organizer} ${l.uploaded_by} ${l.categories.join(" ")}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      if (filterScales.length && !filterScales.includes(l.scale)) return false;
      if (filterCats.length && !filterCats.some((c) => l.categories.includes(c)))
        return false;
      if (filterFeeMin !== "" && l.fee < Number(filterFeeMin)) return false;
      if (filterFeeMax !== "" && l.fee > Number(filterFeeMax)) return false;
      if (
        filterHmps &&
        !l.uploaded_by.toLowerCase().includes(filterHmps.toLowerCase())
      )
        return false;
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "popular") return b.views - a.views;
      if (sortBy === "deadline") return a.deadline.localeCompare(b.deadline);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const savedCompetitions = competitions.filter(
    (c) => c.status === "tayang" && savedIds.includes(c.id)
  );
  const pendingCandidates = candidates.filter((c) => c.status === "pending");
  const selectedComp = competitions.find((c) => c.id === selectedCompId) || null;

  const pageTitles: Record<MhsPage, string> = {
    beranda: "e-Semesta",
    detail: "Detail Lomba",
    saved: "Saved",
    notif: "Notification",
    profil: "Profile Page",
    applicant: "Profil Pelamar",
  };

  const renderCompCard = (l: Competition) => {
    const saved = savedIds.includes(l.id);
    const tCount = l.teams?.length || 0;
    const posterSrc =
      l.poster_url || makeFallbackPosterSvg(l.title, l.organizer, l.scale);

    return (
      <article
        key={l.id}
        onClick={() => openDetail(l.id)}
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
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSave(l.id);
                }}
                title={saved ? "Hapus dari Saved" : "Simpan Lomba"}
                className={`flex h-7 w-7 items-center justify-center rounded-lg hover:bg-slate-100 ${
                  saved ? "text-brand" : "text-slate-500"
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${saved ? "fill-current" : ""}`}
                />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setReportComp(l);
                }}
                title="Laporkan Lomba"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </div>
          </div>

          <h3 className="mb-1 text-[15.5px] font-bold leading-snug text-slate-900">
            {l.title}
          </h3>
          <div className="mb-1 text-[12.5px] text-slate-500">{l.organizer}</div>
          <div className="text-xs font-semibold text-brand-text">
            Diunggah oleh {l.uploaded_by} • {formatRupiah(l.fee)}
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-slate-500">
            <span>{l.date_label || formatDateID(l.deadline)}</span>
            <div className="flex items-center gap-3">
              <span
                className="inline-flex items-center gap-1 font-medium"
                title="Jumlah dilihat (real-time)"
              >
                <Eye className="h-3.5 w-3.5" /> {l.views}
              </span>
              <span
                className="inline-flex items-center gap-1 font-medium"
                title="Forum Tim yang terbentuk (real-time)"
              >
                <Users className="h-3.5 w-3.5" /> {tCount}
              </span>
            </div>
          </div>
        </div>
      </article>
    );
  };

  const isOtherReport = repReason === "Yang lainnya:";
  const otherReportInvalid = isOtherReport && repOther.trim().length < 5;

  return (
    <div className="min-h-screen bg-[#f4f6f9]">
      {/* TOPBAR */}
      <header className="sticky top-0 z-[60] flex h-[58px] w-full items-center justify-between bg-topbar px-8 text-white">
        <div className="flex min-w-[96px] items-center gap-2.5" ref={menuRef}>
          {page === "beranda" ? (
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Menu"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15"
            >
              <Menu className="h-5 w-5" />
              {pendingCandidates.length > 0 && (
                <span
                  aria-label={`${pendingCandidates.length} notifikasi baru`}
                  className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-topbar"
                />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setPage(page === "applicant" ? "notif" : "beranda");
                setProfEditing(false);
              }}
              aria-label="Kembali"
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/15"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          {menuOpen && (
            <div
              role="menu"
              className="animate-pop-in fixed left-7 top-16 z-[95] flex w-[242px] flex-col gap-1 rounded-[14px] border border-slate-200 bg-white p-2 text-slate-900 shadow-pop"
            >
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
                {pendingCandidates.length > 0 && (
                  <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">
                    {pendingCandidates.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setPage("saved");
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-semibold hover:bg-slate-50"
              >
                <Bookmark className="h-4 w-4 fill-brand text-brand" />
                <span>Saved</span>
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
            onClick={() => {
              setProfEditing(false);
              setPage("profil");
            }}
            title="Profil Mahasiswa"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white text-xs font-extrabold text-slate-900"
          >
            {getInitials(profile.full_name, "MH")}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-8 pb-16 pt-7">
        {/* ================= PAGE 1: BERANDA ================= */}
        {page === "beranda" && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-[380px] max-w-full">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari lomba, penyelenggara, atau himpunan..."
                    className="h-10 w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 text-[13.5px] outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFilterModalOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-[13.5px] font-semibold text-slate-700 hover:border-brand hover:text-brand"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[13px] font-medium text-slate-500">
                  {visibleCompetitions.length} Lomba Tersedia
                </span>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "newest" | "popular" | "deadline")
                  }
                  className="h-[38px] rounded-full border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-800 outline-none"
                >
                  <option value="newest">Terbaru</option>
                  <option value="popular">Terpopuler</option>
                  <option value="deadline">Tenggat Terdekat</option>
                </select>
              </div>
            </div>

            {loadingData ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Memuat daftar lomba real-time dari Supabase...
              </div>
            ) : visibleCompetitions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                <h4 className="font-bold text-slate-900">
                  Tidak ada lomba yang cocok
                </h4>
                <p className="mt-1 text-[13px] text-slate-500">
                  Ubah kata kunci pencarian atau atur ulang filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setFilterScales([]);
                    setFilterCats([]);
                    setFilterFeeMin("");
                    setFilterFeeMax("");
                    setFilterHmps("");
                  }}
                  className="mt-3 h-8 rounded-full border-[1.5px] border-brand px-4 text-xs font-semibold text-brand hover:bg-brand-soft"
                >
                  Atur Ulang
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {visibleCompetitions.map(renderCompCard)}
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 2: DETAIL LOMBA (Kiri = Poster + Ikon + Forum Tim; Kanan = Info + Komentar) ================= */}
        {page === "detail" && selectedComp && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
            {/* KOLOM KIRI */}
            <div className="flex flex-col gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <img
                  src={
                    selectedComp.poster_url ||
                    makeFallbackPosterSvg(
                      selectedComp.title,
                      selectedComp.organizer,
                      selectedComp.scale
                    )
                  }
                  alt={selectedComp.title}
                  className="mb-4 aspect-[3/4] max-h-[410px] w-full rounded-xl border border-slate-200 object-cover"
                />
                {/* Hanya 2 ikon bulat (Simpan & Laporkan) — tombol Daftar Lomba dipindah ke Link Pendaftaran */}
                <div className="flex items-center justify-end gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => toggleSave(selectedComp.id)}
                    title={
                      savedIds.includes(selectedComp.id)
                        ? "Hapus dari Saved"
                        : "Simpan Lomba"
                    }
                    aria-label="Simpan Lomba"
                    className={`flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] transition hover:-translate-y-0.5 ${
                      savedIds.includes(selectedComp.id)
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-slate-300 bg-white text-slate-700 hover:border-brand hover:bg-brand-soft hover:text-brand"
                    }`}
                  >
                    <Bookmark
                      className={`h-[18px] w-[18px] ${
                        savedIds.includes(selectedComp.id) ? "fill-current" : ""
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportComp(selectedComp)}
                    title="Laporkan Lomba"
                    aria-label="Laporkan Lomba"
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] border-red-200 bg-white text-red-600 transition hover:-translate-y-0.5 hover:border-red-400 hover:bg-red-50"
                  >
                    <Flag className="h-[18px] w-[18px]" />
                  </button>
                </div>
              </div>

              {/* FORUM TIM di bawah poster */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="inline-flex items-center gap-2 text-[15.5px] font-bold text-slate-900">
                      <Users className="h-4 w-4 text-brand" />
                      Forum Tim ({selectedComp.teams?.length || 0} Tim)
                    </h3>
                    <div className="mt-1 text-xs text-slate-500">
                      Gabung ke tim yang terbentuk atau buat tim baru
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateTeamComp(selectedComp)}
                    className="h-8 shrink-0 rounded-full bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover"
                  >
                    + Buat Tim Baru
                  </button>
                </div>

                {!selectedComp.teams?.length ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                    <h4 className="text-sm font-bold text-slate-800">
                      Belum ada tim yang terbentuk
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Klik &quot;+ Buat Tim Baru&quot; untuk mengajak rekan dari UIN Jakarta.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedComp.teams.map((t) => {
                      const isMine = t.leader_id === profile.id;
                      const isFull = t.members.length >= t.max_members;
                      const myAcceptedApp = myApplications.find(
                        (a) => a.team_id === t.id && a.status === "accepted"
                      );
                      const isAcceptedMember = Boolean(myAcceptedApp);
                      const outlookEmails = isMine
                        ? candidates
                            .filter((c) => c.team_id === t.id && c.status === "accepted")
                            .map((c) => c.applicant?.email || "")
                            .filter(Boolean)
                        : myAcceptedApp?.team?.leader?.email
                        ? [myAcceptedApp.team.leader.email]
                        : [];

                      return (
                        <div
                          key={t.id}
                          className="rounded-[14px] border border-slate-200 bg-slate-50 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <strong className="text-sm text-slate-900">
                                {t.name}
                              </strong>
                              <div className="text-xs text-slate-500">
                                Ketua: {t.leader_name} • Kuota{" "}
                                {t.members.length}/{t.max_members} anggota
                              </div>
                            </div>
                            {isMine ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <span className="whitespace-nowrap rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-green-700">
                                  {isFull ? "Tim Terbentuk" : "Tim Kamu"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTeamTarget(t)}
                                  className="h-7 whitespace-nowrap rounded-full border border-red-200 bg-white px-2.5 text-[11px] font-semibold text-red-600 hover:border-red-400 hover:bg-red-50"
                                >
                                  Hapus Tim
                                </button>
                              </div>
                            ) : isFull ? (
                              <span className="whitespace-nowrap rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-700">
                                {isAcceptedMember ? "Tim Terbentuk" : "Kuota Penuh"}
                              </span>
                            ) : isAcceptedMember ? (
                              <span className="whitespace-nowrap rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-700">
                                Sudah Bergabung
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setJoinTeam(t);
                                  setJoinRole(t.roles_needed[0] || "Anggota");
                                  setJoinNote("");
                                }}
                                className="h-8 whitespace-nowrap rounded-full bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover"
                              >
                                Ajukan Tim
                              </button>
                            )}
                          </div>
                          <div className="my-2.5 flex flex-wrap gap-1.5">
                            {t.members.map((m, i) => (
                              <span
                                key={i}
                                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700"
                              >
                                {m}
                              </span>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <div>
                              Peran dibutuhkan:{" "}
                              <b className="text-slate-700">
                                {t.roles_needed.join(", ")}
                              </b>
                            </div>
                            {(isMine || isAcceptedMember) && outlookEmails.length > 0 && (
                              <a
                                href={getOutlookComposeUrl(
                                  outlookEmails,
                                  t.name,
                                  selectedComp.title
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-brand bg-brand-soft px-3 text-[11px] font-semibold text-brand-text hover:bg-brand hover:text-white"
                              >
                                Chat via Outlook ↗
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* KOLOM KANAN: Info Lomba + Komentar Lomba */}
            <div className="flex flex-col gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                    {selectedComp.scale}
                  </span>
                  {selectedComp.categories.map((c) => (
                    <span
                      key={c}
                      className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <h1 className="mb-1 text-[22px] font-extrabold text-slate-900">
                  {selectedComp.title}
                </h1>
                <div className="mb-4 text-[13px] text-slate-500">
                  {selectedComp.organizer} •{" "}
                  <span className="font-semibold text-brand-text">
                    Diunggah oleh {selectedComp.uploaded_by}
                  </span>
                </div>
                <p className="mb-4 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">
                  {selectedComp.description}
                </p>

                <div className="divide-y divide-slate-100 text-[13.5px]">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-500">Biaya Pendaftaran</span>
                    <strong>{formatRupiah(selectedComp.fee)}</strong>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-500">Tenggat Pendaftaran</span>
                    <strong>{formatDateID(selectedComp.deadline)}</strong>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-500">Ukuran Tim</span>
                    <strong>{selectedComp.quota}</strong>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-500">Dilihat (Real-Time)</span>
                    <strong className="inline-flex items-center gap-1.5">
                      <Eye className="h-4 w-4 text-brand" /> {selectedComp.views}
                    </strong>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2.5">
                    <span className="shrink-0 text-slate-500">Link Pendaftaran</span>
                    <a
                      href={selectedComp.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 break-all text-right font-medium text-brand hover:underline"
                    >
                      {selectedComp.link} ↗
                    </a>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-2.5">
                    <span className="shrink-0 text-slate-500">Kontak PIC</span>
                    <a
                      href={selectedComp.pic}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 break-all text-right font-medium text-brand hover:underline"
                    >
                      {selectedComp.pic} ↗
                    </a>
                  </div>
                </div>
              </div>

              {/* KOMENTAR LOMBA di sebelah kanan */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <h3 className="inline-flex items-center gap-2 text-[15.5px] font-bold text-slate-900">
                  <MessageSquare className="h-4 w-4 text-brand" />
                  Komentar Lomba ({selectedComp.comments?.length || 0})
                </h3>

                {!selectedComp.comments?.length ? (
                  <p className="mt-2 text-[13px] text-slate-500">
                    Belum ada komentar. Ajukan pertanyaan seputar syarat, jadwal,
                    atau teknis lomba.
                  </p>
                ) : (
                  <div className="mt-3 flex max-h-[420px] flex-col gap-2.5 overflow-y-auto">
                    {selectedComp.comments.map((cm) => (
                      <div
                        key={cm.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3"
                      >
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <strong className="text-slate-900">
                            {cm.author_name}
                          </strong>
                          <span className="text-slate-400">
                            {formatRelativeTime(cm.created_at)}
                          </span>
                        </div>
                        <div className="text-[13px] text-slate-700">
                          {cm.content}
                        </div>
                        {cm.reply && (
                          <div className="mt-2 rounded-r-lg border-l-[3px] border-brand bg-brand-soft px-2.5 py-2 text-xs text-slate-700">
                            <b>{selectedComp.uploaded_by}:</b> {cm.reply}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendComment} className="mt-3.5 flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Tulis komentar tentang lomba..."
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                  />
                  <button
                    type="submit"
                    disabled={sendingComment || !commentText.trim()}
                    className="h-9 rounded-full bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                  >
                    Kirim
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* ================= PAGE 3: SAVED ================= */}
        {page === "saved" && (
          <div>
            <div className="mb-4">
              <h2 className="text-lg font-bold text-slate-900">Lomba Tersimpan</h2>
              <p className="text-[13px] text-slate-500">
                {savedCompetitions.length} lomba disimpan
              </p>
            </div>
            {savedCompetitions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h4 className="font-bold text-slate-900">
                  Belum ada lomba tersimpan
                </h4>
                <p className="mt-1 text-[13px] text-slate-500">
                  Klik ikon bookmark pada kartu lomba untuk menyimpannya di sini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {savedCompetitions.map(renderCompCard)}
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 4: NOTIFICATION & PERMINTAAN GABUNG TIM ================= */}
        {page === "notif" && (
          <div className="max-w-[840px]">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Notifikasi &amp; Permintaan Gabung Tim
              </h2>
              <p className="text-[13px] text-slate-500">
                Klik nama pelamar untuk melihat highlight profil, lalu klik logo profilnya untuk melihat profil lengkap
              </p>
            </div>

            {pendingCandidates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h4 className="font-bold text-slate-900">
                  Belum ada notifikasi baru
                </h4>
                <p className="mt-1 text-[13px] text-slate-500">
                  Seluruh permintaan bergabung ke tim Anda telah diproses (real-time).
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {pendingCandidates.map((c) => {
                  const app = c.applicant;
                  const skills = [
                    ...(app?.hard_skills || []),
                    ...(app?.soft_skills || []),
                  ];
                  return (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-start justify-between gap-4 rounded-[14px] border border-slate-200 bg-white px-5 py-4 shadow-card"
                    >
                      <div className="min-w-[260px] flex-1">
                        <div className="mb-2 inline-block rounded-md bg-brand-soft px-2.5 py-0.5 text-[11.5px] font-bold text-brand-text">
                          {c.competition?.title || "Lomba"} —{" "}
                          {c.team?.name || "Tim"}
                        </div>
                        <div className="text-[14px] text-slate-800">
                          <button
                            type="button"
                            onClick={() => setHighlightCand(c)}
                            title="Klik untuk melihat highlight profil pelamar"
                            className="font-bold text-brand-text underline decoration-brand-text/35 underline-offset-4 hover:text-brand"
                          >
                            {app?.full_name || "Mahasiswa UIN"}
                          </button>{" "}
                          ingin bergabung sebagai <b>{c.role_applied}</b>
                        </div>
                        <div className="my-2 flex flex-wrap gap-1.5">
                          {app?.nim && (
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700">
                              NIM {app.nim}
                            </span>
                          )}
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700">
                            {app?.prodi || "Sistem Informasi"}
                          </span>
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700">
                            {app?.fakultas || "FST"}
                          </span>
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700">
                            Semester {app?.semester || 5}
                          </span>
                        </div>
                        {skills.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-1">
                            {skills.map((s) => (
                              <span
                                key={s}
                                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-[13px] text-slate-500">
                          &quot;{c.note}&quot;
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-center">
                        <button
                          type="button"
                          onClick={() => handleCandidateDecision(c, "rejected")}
                          className="h-8 rounded-full bg-slate-500 px-3.5 text-xs font-semibold text-white hover:bg-slate-600"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAcceptCand(c)}
                          className="h-8 rounded-full bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-hover"
                        >
                          Terima
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {myApplications.length > 0 && (
              <div className="mt-7">
                <h3 className="mb-3 text-[15px] font-bold text-slate-900">
                  Status Pengajuan Gabung Tim Saya
                </h3>
                <div className="space-y-2.5">
                  {myApplications.map((app) => {
                    const leaderEmail = app.team?.leader?.email || "";
                    const isTeamFull = Boolean(
                      app.team &&
                        Array.isArray(app.team.members) &&
                        app.team.members.length >= (app.team.max_members || 3)
                    );
                    return (
                      <div
                        key={app.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-slate-200 bg-white px-5 py-3.5 shadow-card"
                      >
                        <div>
                          <div className="text-[13.5px] font-bold text-slate-900">
                            {app.team?.name || "Tim"} —{" "}
                            <span className="font-semibold text-brand-text">
                              {app.competition?.title || "Lomba"}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Peran dilamar: <b>{app.role_applied}</b>
                            {app.status === "accepted" && leaderEmail && (
                              <>
                                {" "}
                                • Email Ketua: <b>{leaderEmail}</b>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              app.status === "accepted"
                                ? "bg-green-50 text-green-700"
                                : app.status === "rejected"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {app.status === "accepted"
                              ? isTeamFull
                                ? "Diterima • Tim Penuh"
                                : "Diterima"
                              : app.status === "rejected"
                              ? "Ditolak"
                              : "Menunggu Konfirmasi"}
                          </span>
                          {app.status === "accepted" && leaderEmail && (
                            <a
                              href={getOutlookComposeUrl(
                                [leaderEmail],
                                app.team?.name || "Tim",
                                app.competition?.title || "Lomba"
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-7 items-center rounded-full border border-brand bg-brand-soft px-3 text-[11px] font-semibold text-brand-text hover:bg-brand hover:text-white"
                            >
                              Chat via Outlook ↗
                            </a>
                          )}
                          {app.status === "pending" && (
                            <button
                              type="button"
                              onClick={() => handleCancelApplication(app)}
                              className="h-7 rounded-full border border-red-200 bg-white px-2.5 text-[11px] font-semibold text-red-600 hover:border-red-400 hover:bg-red-50"
                            >
                              Batalkan
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 5: PROFIL MAHASISWA (Lock sampai Edit, NO Logout, Pengalaman & Achievement) ================= */}
        {page === "profil" && (
          <div className="mx-auto max-w-[820px] rounded-2xl border border-slate-200 bg-white p-7 shadow-card">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-brand text-[22px] font-extrabold text-white">
                {getInitials(profile.full_name, "MH")}
              </div>
              <div>
                <h2 className="text-[19px] font-bold text-slate-900">
                  {profile.full_name}
                </h2>
                <p className="text-[13px] text-slate-500">
                  {profile.prodi} • {profile.fakultas}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-green-700">
                    Status: Aktif
                  </span>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                    Semester {profile.semester}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    Tersinkron SSO UIN
                  </span>
                </div>
              </div>
              {profEditing && (
                <span className="ml-auto rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  Mode Edit Aktif
                </span>
              )}
            </div>

            <hr className="my-5 border-slate-200" />

            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Identitas Akademik (SSO UIN Jakarta)
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {[
                { label: "Nama", val: profile.full_name },
                { label: "NIM", val: profile.nim || "-" },
                { label: "Email Universitas", val: profile.email },
                { label: "Status Mahasiswa", val: profile.status_mahasiswa },
                { label: "Tanggal Terdaftar", val: profile.tanggal_terdaftar },
              ].map((f) => (
                <div key={f.label} className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">
                    {f.label}
                  </label>
                  <input
                    type="text"
                    value={f.val}
                    disabled
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-500"
                  />
                </div>
              ))}

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">
                  No. Handphone
                </label>
                <input
                  type="tel"
                  value={hpInput}
                  onChange={(e) => setHpInput(e.target.value)}
                  disabled={!profEditing}
                  placeholder="08xxxxxxxxxx"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>
            </div>

            <div className="mt-3.5 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">Hobi</label>
              <input
                type="text"
                value={hobiInput}
                onChange={(e) => setHobiInput(e.target.value)}
                disabled={!profEditing}
                placeholder="Contoh: Desain UI/UX, Pengembangan Web"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <hr className="my-5 border-slate-200" />

            {/* PENGALAMAN & ACHIEVEMENT */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Pengalaman
                  </div>
                  <p className="text-xs text-slate-500">
                    Pengalaman lomba, pencapaian (achievement), dan sertifikat prestasi
                  </p>
                </div>
                {profEditing && (
                  <button
                    type="button"
                    onClick={() => setAchModalOpen(true)}
                    className="h-8 rounded-full border-[1.5px] border-brand bg-white px-3.5 text-xs font-semibold text-brand hover:bg-brand-soft"
                  >
                    + Upload Achievement / Pengalaman
                  </button>
                )}
              </div>

              {!profile.achievements?.length ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-[13px] text-slate-500">
                  Belum ada pengalaman atau achievement lomba. Klik tombol Edit untuk menambahkan.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {profile.achievements.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-3 rounded-[14px] border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          a.image_url &&
                          setCertPreview({ title: a.title, src: a.image_url })
                        }
                        className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-slate-200 bg-white text-brand"
                      >
                        {a.image_url ? (
                          <img
                            src={a.image_url}
                            alt={a.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Award className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            a.type.includes("Achievement")
                              ? "bg-brand-soft text-brand-text"
                              : "bg-slate-200/70 text-slate-600"
                          }`}
                        >
                          {a.type}
                        </span>
                        <div className="mt-0.5 text-[13.5px] font-bold leading-snug text-slate-900">
                          {a.title}
                        </div>
                        <div className="text-xs text-slate-500">{a.org}</div>
                      </div>
                      {profEditing && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAchievement(a.id)}
                          title="Hapus pengalaman"
                          className="rounded-md p-1 text-red-600 hover:bg-red-50"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <hr className="my-5 border-slate-200" />

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-[14px] border border-slate-200 bg-slate-50 p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <strong className="text-[13.5px]">
                    Hard Skill &amp; Soft Skill
                  </strong>
                  {profEditing && (
                    <button
                      type="button"
                      onClick={() => setSkillModalOpen(true)}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      + Atur Skill
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[...hardSkills, ...softSkills].map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-brand bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-[14px] border border-slate-200 bg-slate-50 p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <strong className="text-[13.5px]">Minat Lomba</strong>
                  {profEditing && (
                    <button
                      type="button"
                      onClick={() => setMinatModalOpen(true)}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      + Atur Minat
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {minatList.map((m) => (
                    <span
                      key={m}
                      className="rounded-full border border-brand bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* HANYA tombol Edit & Save (tanpa tombol Logout!) */}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  if (profEditing) {
                    setProfEditing(false);
                    showToast("Perubahan dibatalkan.");
                  } else {
                    setProfEditing(true);
                  }
                }}
                className={`h-10 flex-1 rounded-full text-[13.5px] font-semibold transition ${
                  profEditing
                    ? "bg-slate-500 text-white hover:bg-slate-600"
                    : "border-[1.5px] border-brand bg-white text-brand hover:bg-brand-soft"
                }`}
              >
                {profEditing ? "Batal" : "Edit"}
              </button>
              <button
                type="button"
                disabled={!profEditing}
                onClick={handleSaveProfile}
                className="h-10 flex-1 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* ================= PAGE 6: PROFIL LENGKAP PELAMAR (READ-ONLY) ================= */}
        {page === "applicant" && activeApplicant && activeApplicant.applicant && (
          <div className="mx-auto max-w-[820px] rounded-2xl border border-slate-200 bg-white p-7 shadow-card">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-brand text-[22px] font-extrabold text-white">
                {getInitials(activeApplicant.applicant.full_name, "PL")}
              </div>
              <div>
                <h2 className="text-[19px] font-bold text-slate-900">
                  {activeApplicant.applicant.full_name}
                </h2>
                <p className="text-[13px] text-slate-500">
                  {activeApplicant.applicant.prodi} •{" "}
                  {activeApplicant.applicant.fakultas}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-green-700">
                    Status: Aktif
                  </span>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-semibold text-brand-text">
                    Semester {activeApplicant.applicant.semester}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    Melamar: {activeApplicant.role_applied} (
                    {activeApplicant.team?.name})
                  </span>
                </div>
              </div>
            </div>

            <hr className="my-5 border-slate-200" />

            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Identitas Akademik (SSO UIN Jakarta)
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {[
                { label: "Nama", val: activeApplicant.applicant.full_name },
                { label: "NIM", val: activeApplicant.applicant.nim || "-" },
                { label: "Email Universitas", val: activeApplicant.applicant.email },
                {
                  label: "Program Studi & Fakultas",
                  val: `${activeApplicant.applicant.prodi} — ${activeApplicant.applicant.fakultas}`,
                },
                {
                  label: "No. Handphone",
                  val: activeApplicant.applicant.no_handphone || "-",
                },
                { label: "Hobi", val: activeApplicant.applicant.hobi || "-" },
              ].map((item) => (
                <div key={item.label} className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">
                    {item.label}
                  </label>
                  <input
                    type="text"
                    value={item.val}
                    disabled
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[13.5px] text-slate-600"
                  />
                </div>
              ))}
            </div>

            <hr className="my-5 border-slate-200" />
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Pengalaman &amp; Achievement
            </div>
            {!activeApplicant.applicant.achievements?.length ? (
              <p className="text-[13px] text-slate-500">
                Belum ada pengalaman atau achievement yang diunggah.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeApplicant.applicant.achievements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start gap-3 rounded-[14px] border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        a.image_url &&
                        setCertPreview({ title: a.title, src: a.image_url })
                      }
                      className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-slate-200 bg-white text-brand"
                    >
                      {a.image_url ? (
                        <img
                          src={a.image_url}
                          alt={a.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Award className="h-5 w-5" />
                      )}
                    </button>
                    <div>
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand-text">
                        {a.type}
                      </span>
                      <div className="mt-0.5 text-[13.5px] font-bold text-slate-900">
                        {a.title}
                      </div>
                      <div className="text-xs text-slate-500">{a.org}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex gap-3">
              {activeApplicant.status === "pending" ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleCandidateDecision(activeApplicant, "rejected")
                    }
                    className="h-10 flex-1 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white hover:bg-slate-600"
                  >
                    Tolak Lamaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAcceptCand(activeApplicant)}
                    className="h-10 flex-1 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
                  >
                    Terima ke Tim
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setPage("notif")}
                  className="h-10 flex-1 rounded-full border-[1.5px] border-brand text-[13.5px] font-semibold text-brand"
                >
                  Kembali ke Notifikasi
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ================= MODALS ================= */}

      {/* FILTER MODAL */}
      <Modal open={filterModalOpen} onClose={() => setFilterModalOpen(false)}>
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-2 text-xs font-bold text-slate-800">Skala Lomba</div>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {["Daerah", "Nasional", "Internasional"].map((s) => (
            <label
              key={s}
              className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700"
            >
              <input
                type="checkbox"
                checked={filterScales.includes(s)}
                onChange={() =>
                  setFilterScales((p) =>
                    p.includes(s) ? p.filter((x) => x !== s) : [...p, s]
                  )
                }
                className="h-4 w-4 accent-brand"
              />
              {s}
            </label>
          ))}
        </div>

        <div className="mb-2 text-xs font-bold text-slate-800">Kategori</div>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {Array.from(
            new Set([
              ...ESEMESTA_CATEGORIES,
              ...competitions
                .filter((comp) => comp.status === "tayang")
                .flatMap((comp) => comp.categories || []),
            ])
          ).map((c) => (
            <label
              key={c}
              className="flex cursor-pointer items-center gap-2 text-[13px] text-slate-700"
            >
              <input
                type="checkbox"
                checked={filterCats.includes(c)}
                onChange={() =>
                  setFilterCats((p) =>
                    p.includes(c) ? p.filter((x) => x !== c) : [...p, c]
                  )
                }
                className="h-4 w-4 accent-brand"
              />
              {c}
            </label>
          ))}
        </div>

        <div className="mb-2 text-xs font-bold text-slate-800">
          Rentang Harga Pendaftaran (Rp)
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            min={0}
            step={10000}
            value={filterFeeMin}
            onChange={(e) => setFilterFeeMin(e.target.value)}
            placeholder="Min (0)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-[13px] outline-none focus:border-brand"
          />
          <input
            type="number"
            min={0}
            step={10000}
            value={filterFeeMax}
            onChange={(e) => setFilterFeeMax(e.target.value)}
            placeholder="Maks (bebas)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-[13px] outline-none focus:border-brand"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setFilterFeeMin("0");
            setFilterFeeMax("0");
          }}
          className="mt-1.5 text-xs font-medium text-brand hover:underline"
        >
          Pilih Gratis saja (Rp0 – Rp0)
        </button>

        <div className="mb-1.5 mt-3 text-xs font-bold text-slate-800">
          Himpunan / Jurusan Pengunggah
        </div>
        <input
          type="text"
          list="mhsHmpsList"
          value={filterHmps}
          onChange={(e) => setFilterHmps(e.target.value)}
          placeholder="Ketik atau pilih himpunan (HIMSI, HMTI...)"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] outline-none focus:border-brand"
        />
        <datalist id="mhsHmpsList">
          {ESEMESTA_HMPS_LIST.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setFilterScales([]);
              setFilterCats([]);
              setFilterFeeMin("");
              setFilterFeeMax("");
              setFilterHmps("");
              setFilterModalOpen(false);
            }}
            className="h-10 rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand hover:bg-brand-soft"
          >
            Atur Ulang
          </button>
          <button
            type="button"
            onClick={() => setFilterModalOpen(false)}
            className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
          >
            Terapkan
          </button>
        </div>
      </Modal>

      {/* REPORT LOMBA MODAL (Variatif + "Yang lainnya:" >= 5 karakter + UCD) */}
      <Modal
        open={Boolean(reportComp)}
        onClose={() => {
          setReportComp(null);
          setRepOtherTouched(false);
        }}
      >
        {reportComp && (
          <div>
            <h3 className="mb-1.5 text-[16.5px] font-bold text-slate-900">
              Bantu Perbaiki Info Lomba
            </h3>
            <p className="mb-4 text-[13px] text-slate-500">
              Masukan Anda membantu <b>{reportComp.uploaded_by}</b> menjaga akurasi
              informasi <b>{reportComp.title}</b> dan ikut tercatat untuk
              peninjauan Program Studi.
            </p>

            <div className="mb-3.5 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Kendala yang Ditemukan <span className="text-red-600">*</span>
              </label>
              <select
                value={repReason}
                onChange={(e) => {
                  setRepReason(e.target.value);
                  setRepOtherTouched(false);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px] outline-none focus:border-brand"
              >
                {ESEMESTA_REPORT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <small className="text-[11.5px] text-slate-500">
                Pilih kendala yang paling sesuai agar pengelola dapat segera
                menindaklanjuti.
              </small>
            </div>

            {isOtherReport && (
              <div className="mb-3.5 flex flex-col gap-1">
                <label className="text-xs font-semibold text-slate-700">
                  Tuliskan Kendala Lainnya <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={repOther}
                  onChange={(e) => setRepOther(e.target.value)}
                  onBlur={() => setRepOtherTouched(true)}
                  placeholder="Contoh: Poster tidak sesuai dengan cabang lomba yang tertulis"
                  className={`rounded-xl border px-3 py-2 text-[13.5px] outline-none focus:border-brand ${
                    repOtherTouched && otherReportInvalid
                      ? "border-red-500"
                      : "border-slate-300"
                  }`}
                />
                {repOtherTouched && otherReportInvalid && (
                  <small className="text-xs font-medium text-red-600">
                    Mohon tuliskan minimal 5 karakter agar pengelola memahami
                    kendala yang dimaksud.
                  </small>
                )}
              </div>
            )}

            <div className="mb-4 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Keterangan Tambahan (Opsional)
              </label>
              <textarea
                rows={3}
                value={repDetail}
                onChange={(e) => setRepDetail(e.target.value)}
                placeholder="Jelaskan bagian yang perlu diperbaiki (mis. tautan pendaftaran belum bisa dibuka pada gelombang normal)..."
                className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setReportComp(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white hover:bg-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingReport || otherReportInvalid}
                onClick={handleReportSubmit}
                className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submittingReport ? "Mengirim..." : "Kirim Laporan"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* CREATE TEAM MODAL */}
      <Modal
        open={Boolean(createTeamComp)}
        onClose={() => setCreateTeamComp(null)}
      >
        {createTeamComp && (
          <div>
            <h3 className="mb-1 text-[16.5px] font-bold">Buat Tim Baru</h3>
            <p className="mb-4 text-[13px] text-slate-500">
              Lomba: <b>{createTeamComp.title}</b>
            </p>
            <div className="mb-3 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Nama Tim <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={ntName}
                onChange={(e) => setNtName(e.target.value)}
                placeholder="Contoh: Tim Semesta UIN"
                className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
              />
            </div>
            <div className="mb-3 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Peran yang Dibutuhkan (pisahkan koma){" "}
                <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={ntRoles}
                onChange={(e) => setNtRoles(e.target.value)}
                placeholder="UI/UX Designer, Frontend Dev"
                className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
              />
            </div>
            <div className="mb-4 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Maksimal Anggota
              </label>
              <input
                type="number"
                min={2}
                max={6}
                value={ntMax}
                onChange={(e) => setNtMax(Number(e.target.value))}
                className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCreateTeamComp(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleCreateTeam}
                className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
              >
                Buat Tim
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* JOIN TEAM MODAL */}
      <Modal open={Boolean(joinTeam)} onClose={() => setJoinTeam(null)}>
        {joinTeam && (
          <div>
            <h3 className="mb-1 text-[16.5px] font-bold">
              Kirim Permintaan Gabung?
            </h3>
            <p className="mb-4 text-[13px] text-slate-500">
              Profil SSO kamu (NIM, Prodi, Fakultas, &amp; keahlian) akan
              dibagikan ke {joinTeam.leader_name} agar bisa menilai kecocokan tim.
            </p>
            <div className="mb-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Pilih peran kamu:
              </label>
              <div className="flex flex-wrap gap-2">
                {joinTeam.roles_needed.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setJoinRole(r)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      joinRole === r
                        ? "bg-brand text-white"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="mb-4 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                Pesan singkat (opsional):
              </label>
              <textarea
                rows={3}
                value={joinNote}
                onChange={(e) => setJoinNote(e.target.value)}
                placeholder="Halo Kak, aku tertarik join..."
                className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px] outline-none focus:border-brand"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setJoinTeam(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleJoinTeamSubmit}
                className="h-10 rounded-full border-[1.5px] border-brand bg-white text-[13.5px] font-semibold text-brand hover:bg-brand-soft"
              >
                Kirim
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* HIGHLIGHT PELAMAR MODAL (Step 1 -> Klik Logo Profil -> Profil Lengkap) */}
      <Modal open={Boolean(highlightCand)} onClose={() => setHighlightCand(null)}>
        {highlightCand && highlightCand.applicant && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setActiveApplicant(highlightCand);
                setHighlightCand(null);
                setPage("applicant");
              }}
              title="Klik logo profil untuk membuka profil lengkap"
              className="mx-auto mb-2.5 flex h-[82px] w-[82px] items-center justify-center rounded-full border-[3px] border-brand bg-white p-1 shadow-[0_0_0_5px_#eaf5fe] transition hover:scale-105"
            >
              <span className="flex h-full w-full items-center justify-center rounded-full bg-brand text-2xl font-extrabold text-white">
                {getInitials(highlightCand.applicant.full_name, "PL")}
              </span>
            </button>
            <div className="mb-3 inline-flex rounded-full bg-brand-soft px-3 py-1 text-[11.5px] font-semibold text-brand-text">
              Klik logo profil di atas untuk buka profil lengkap
            </div>
            <h3 className="text-[17px] font-bold text-slate-900">
              {highlightCand.applicant.full_name}
            </h3>
            <div className="text-xs text-slate-500">
              Melamar peran <b>{highlightCand.role_applied}</b> •{" "}
              {highlightCand.team?.name}
            </div>

            <div className="my-3.5 grid grid-cols-2 gap-2 text-left">
              <div className="rounded-[10px] border border-slate-200 bg-slate-50 p-2.5">
                <span className="block text-[11px] text-slate-500">NIM</span>
                <strong className="text-xs">
                  {highlightCand.applicant.nim || "-"}
                </strong>
              </div>
              <div className="rounded-[10px] border border-slate-200 bg-slate-50 p-2.5">
                <span className="block text-[11px] text-slate-500">
                  Semester
                </span>
                <strong className="text-xs">
                  Semester {highlightCand.applicant.semester}
                </strong>
              </div>
              <div className="rounded-[10px] border border-slate-200 bg-slate-50 p-2.5">
                <span className="block text-[11px] text-slate-500">
                  Program Studi
                </span>
                <strong className="text-xs">
                  {highlightCand.applicant.prodi}
                </strong>
              </div>
              <div className="rounded-[10px] border border-slate-200 bg-slate-50 p-2.5">
                <span className="block text-[11px] text-slate-500">
                  Fakultas
                </span>
                <strong className="text-xs">
                  {highlightCand.applicant.fakultas}
                </strong>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setHighlightCand(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveApplicant(highlightCand);
                  setHighlightCand(null);
                  setPage("applicant");
                }}
                className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
              >
                Lihat Profil Lengkap
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* KONFIRMASI HAPUS TIM MODAL */}
      <Modal open={!!deleteTeamTarget} onClose={() => setDeleteTeamTarget(null)}>
        {deleteTeamTarget && (
          <div>
            <h3 className="mb-1.5 text-[17px] font-bold text-slate-900">
              Hapus Tim &quot;{deleteTeamTarget.name}&quot;?
            </h3>
            <p className="mb-4 text-[13px] leading-relaxed text-slate-500">
              Forum tim dan seluruh permintaan gabung yang masuk untuk tim ini akan dihapus dari daftar lomba.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTeamTarget(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleDeleteTeam(deleteTeamTarget)}
                className="h-10 rounded-full bg-red-600 text-[13.5px] font-semibold text-white hover:bg-red-700"
              >
                Ya, Hapus Tim
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* CONFIRM ACCEPT CANDIDATE MODAL */}
      <Modal
        open={Boolean(confirmAcceptCand)}
        onClose={() => setConfirmAcceptCand(null)}
      >
        {confirmAcceptCand && confirmAcceptCand.applicant && (
          <div>
            <h3 className="mb-1 text-[16.5px] font-bold">
              Konfirmasi Bergabung?
            </h3>
            <p className="mb-3.5 text-[13px] text-slate-500">
              <b>{confirmAcceptCand.applicant.full_name}</b> akan bergabung
              dengan <b>{confirmAcceptCand.team?.name}</b> pada lomba{" "}
              <b>{confirmAcceptCand.competition?.title}</b>.
            </p>
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px]">
              <strong>{confirmAcceptCand.applicant.full_name}</strong> •{" "}
              {confirmAcceptCand.role_applied}
              <div className="mt-1 text-xs text-slate-500">
                NIM {confirmAcceptCand.applicant.nim || "-"} •{" "}
                {confirmAcceptCand.applicant.prodi} —{" "}
                {confirmAcceptCand.applicant.fakultas} (Sem.{" "}
                {confirmAcceptCand.applicant.semester})
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAcceptCand(null)}
                className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCandidateDecision(confirmAcceptCand, "accepted")
                }
                className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
              >
                Ya, Terima
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* UPLOAD ACHIEVEMENT MODAL */}
      <Modal open={achModalOpen} onClose={() => setAchModalOpen(false)}>
        <h3 className="mb-1 text-[16.5px] font-bold">
          Upload Pengalaman / Achievement
        </h3>
        <p className="mb-4 text-[13px] text-slate-500">
          Tambahkan pencapaian lomba, pengalaman kompetisi, atau sertifikat agar
          profil Anda lebih kompeten saat mendaftar tim.
        </p>
        <div className="mb-3 flex flex-col gap-1">
          <label className="text-xs font-semibold text-slate-700">
            Jenis Pengalaman
          </label>
          <select
            value={achType}
            onChange={(e) => setAchType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-[13.5px]"
          >
            <option value="Achievement Lomba">Achievement Lomba</option>
            <option value="Pengalaman Lomba">Pengalaman Lomba</option>
            <option value="Pengalaman Organisasi">Pengalaman Organisasi</option>
          </select>
        </div>
        <div className="mb-3 flex flex-col gap-1">
          <label className="text-xs font-semibold text-slate-700">
            Judul Pencapaian / Pengalaman <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={achTitle}
            onChange={(e) => setAchTitle(e.target.value)}
            placeholder="Contoh: Juara 1 UI/UX Design — GEMASTIK 2026"
            className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px]"
          />
        </div>
        <div className="mb-3 flex flex-col gap-1">
          <label className="text-xs font-semibold text-slate-700">
            Penyelenggara &amp; Tahun <span className="text-red-600">*</span>
          </label>
          <input
            type="text"
            value={achOrg}
            onChange={(e) => setAchOrg(e.target.value)}
            placeholder="Contoh: Puspresnas Kemendikbud • 2026"
            className="rounded-xl border border-slate-300 px-3 py-2 text-[13.5px]"
          />
        </div>
        <div className="mb-4 flex flex-col gap-1">
          <label className="text-xs font-semibold text-slate-700">
            Unggah Sertifikat / Bukti (Opsional, JPG/PNG maks. 5 MB)
          </label>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadCertFile(f);
            }}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          {uploadingAch && (
            <small className="text-xs text-brand">Mengunggah ke Supabase Storage...</small>
          )}
          {achImageUrl && (
            <img
              src={achImageUrl}
              alt="Pratinjau sertifikat"
              className="mt-2 max-h-28 rounded-lg border border-slate-200 object-contain"
            />
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setAchModalOpen(false)}
            className="h-10 rounded-full bg-slate-500 text-[13.5px] font-semibold text-white"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={uploadingAch}
            onClick={handleAddAchievement}
            className="h-10 rounded-full bg-brand text-[13.5px] font-semibold text-white hover:bg-brand-hover"
          >
            Tambahkan
          </button>
        </div>
      </Modal>

      {/* EDIT SKILLS MODAL */}
      <Modal open={skillModalOpen} onClose={() => setSkillModalOpen(false)}>
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-2 text-xs font-bold">Hard Skill</div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {ESEMESTA_HARD_SKILLS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() =>
                setHardSkills((p) =>
                  p.includes(s) ? p.filter((x) => x !== s) : [...p, s]
                )
              }
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                hardSkills.includes(s)
                  ? "border-brand bg-brand-soft font-semibold text-brand-text"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="mb-2 text-xs font-bold">Soft Skill</div>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {ESEMESTA_SOFT_SKILLS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() =>
                setSoftSkills((p) =>
                  p.includes(s) ? p.filter((x) => x !== s) : [...p, s]
                )
              }
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                softSkills.includes(s)
                  ? "border-brand bg-brand-soft font-semibold text-brand-text"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSkillModalOpen(false)}
          className="h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white"
        >
          Terapkan
        </button>
      </Modal>

      {/* EDIT MINAT MODAL */}
      <Modal open={minatModalOpen} onClose={() => setMinatModalOpen(false)}>
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-2 text-xs font-bold">Minat Lomba</div>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {ESEMESTA_MINAT_LIST.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() =>
                setMinatList((p) =>
                  p.includes(m) ? p.filter((x) => x !== m) : [...p, m]
                )
              }
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                minatList.includes(m)
                  ? "border-brand bg-brand-soft font-semibold text-brand-text"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setMinatModalOpen(false)}
          className="h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white"
        >
          Terapkan
        </button>
      </Modal>

      {/* CERTIFICATE PREVIEW MODAL */}
      <Modal open={Boolean(certPreview)} onClose={() => setCertPreview(null)}>
        {certPreview && (
          <div>
            <h3 className="mb-3 text-[16px] font-bold">{certPreview.title}</h3>
            <img
              src={certPreview.src}
              alt={certPreview.title}
              className="mb-4 w-full rounded-xl border border-slate-200"
            />
            <button
              type="button"
              onClick={() => setCertPreview(null)}
              className="h-10 w-full rounded-full bg-brand text-[13.5px] font-semibold text-white"
            >
              Tutup
            </button>
          </div>
        )}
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

      {/* HELP & FAQ DRAWER (KHUSUS MAHASISWA) */}
      <HelpDrawer
        open={helpOpen}
        role="mahasiswa"
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
