import type { UserRole } from "@/types/database";

export const ARCHIVE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

export const ESEMESTA_CATEGORIES = [
  "Teknologi & Coding",
  "Seni & Desain",
  "Sains & Riset",
  "Karya Tulis & Esai",
  "Public Speaking",
  "Bisnis & Manajemen",
  "Olahraga & E-Sport",
];

// Opsi laporan variatif tanpa duplikat + "Yang lainnya:"
export const ESEMESTA_REPORT_REASONS = [
  "Tautan pendaftaran atau buku panduan belum dapat dibuka",
  "Informasi biaya pendaftaran belum sesuai",
  "Jadwal atau tenggat pendaftaran sudah berubah",
  "Kontak penyelenggara (PIC / media sosial) tidak aktif atau keliru",
  "Poster atau deskripsi lomba kurang jelas / belum lengkap",
  "Informasi syarat peserta atau lokasi pelaksanaan belum jelas",
  "Keaslian atau kredibilitas penyelenggara perlu ditinjau ulang",
  "Yang lainnya:",
];

export const ESEMESTA_HMPS_LIST = [
  "HIMSI",
  "HMTI",
  "HIMA Manajemen",
  "HIMAKOM",
  "HIMATIKA",
];

export const ESEMESTA_HARD_SKILLS = [
  "JavaScript",
  "Design",
  "Data Research",
  "Python",
  "Golang",
  "Adobe XD",
  "Power BI",
  "Video Editing",
];

export const ESEMESTA_SOFT_SKILLS = [
  "Problem Solving",
  "Public Speaking",
  "Adaptability",
  "Leadership",
  "Time Management",
  "Teamwork",
];

export const ESEMESTA_MINAT_LIST = [
  "IOT",
  "Coding",
  "UI/UX",
  "Cyber Security",
  "Web Dev",
  "BCC/BPC",
  "Video",
  "Essay",
  "Debate",
  "Paper",
  "Hackathon",
];

export interface HelpArticle {
  id: string;
  role: UserRole;
  category: string;
  title: string;
  keywords: string[];
  steps: string[];
  related: string[];
}

export const ESEMESTA_HELP_ARTICLES: HelpArticle[] = [
  // ===== FAQ KHUSUS MAHASISWA =====
  {
    id: "h-sso-mhs",
    role: "mahasiswa",
    category: "Akun & Akses",
    title: "Cara Masuk dengan SSO Mahasiswa UIN Jakarta",
    keywords: ["login", "sso", "mahasiswa", "password", "akun", "daftar"],
    steps: [
      "Pastikan judul halaman Login adalah 'SSO UIN JAKARTA'.",
      "Masukkan email mahasiswa (@mhs.uinjkt.ac.id) beserta kata sandi Anda, atau klik 'Daftar Akun Baru' jika belum terdaftar.",
      "Periksa indikator Caps Lock agar penulisan kata sandi tepat, lalu klik 'Sign In'.",
    ],
    related: ["h-filter", "h-tim"],
  },
  {
    id: "h-filter",
    role: "mahasiswa",
    category: "Mencari Lomba",
    title: "Cara Memfilter Lomba (Kategori Luas, Rentang Biaya, Skala Daerah & Himpunan)",
    keywords: ["filter", "biaya", "gratis", "daerah", "himpunan", "cari"],
    steps: [
      "Klik tombol 'Filter' di sebelah kolom pencarian pada Beranda.",
      "Pilih Skala (Daerah/Nasional/Internasional), Kategori Luas, Rentang Biaya (isi 0–0 untuk gratis), atau ketik nama Himpunan.",
      "Tekan 'Terapkan' untuk memperbarui daftar lomba.",
    ],
    related: ["h-tim", "h-lapor"],
  },
  {
    id: "h-tim",
    role: "mahasiswa",
    category: "Forum Tim & Diskusi",
    title: "Cara Membuat Tim, Berkomentar, & Menyeleksi Kandidat",
    keywords: ["tim", "forum", "gabung", "kandidat", "komentar", "nim", "prodi"],
    steps: [
      "Klik kartu lomba untuk membuka halaman Detail Lomba.",
      "Pada bagian Forum Tim di sisi kiri (di bawah poster), klik '+ Buat Tim Baru' atau pilih 'Ajukan Tim' pada tim yang sudah terbentuk.",
      "Gunakan kolom Komentar Lomba di sisi kanan (di bawah informasi lomba) untuk berdiskusi seputar syarat atau teknis lomba.",
      "Untuk menyeleksi pelamar, buka menu ☰ > Notification. Klik nama pelamar untuk melihat Highlight Profil, lalu klik logo profilnya untuk melihat profil lengkap sebelum klik Terima.",
    ],
    related: ["h-filter", "h-lapor"],
  },
  {
    id: "h-lapor",
    role: "mahasiswa",
    category: "Mencari Lomba",
    title: "Cara Melaporkan Lomba Bermasalah",
    keywords: ["lapor", "report", "bodong", "audit", "prodi", "tautan"],
    steps: [
      "Klik ikon titik tiga (⋮) pada kartu lomba atau ikon bendera (Laporkan Lomba) di bawah poster pada halaman Detail.",
      "Pilih alasan kendala yang sesuai—atau pilih 'Yang lainnya:' untuk menuliskan alasan secara mandiri—lalu tambahkan keterangan singkat.",
      "Laporan otomatis muncul secara real-time di Dashboard Himpunan Pengunggah sekaligus tercatat untuk peninjauan Program Studi.",
    ],
    related: ["h-filter", "h-tim"],
  },

  // ===== FAQ KHUSUS PENGELOLA HMPS =====
  {
    id: "h-katalog-hmps",
    role: "admin",
    category: "Pengelolaan Lomba",
    title: "Cara Melihat Semua Lomba Terunggah di Katalog Lomba",
    keywords: ["katalog", "semua lomba", "himpunan lain", "cek", "duplikat"],
    steps: [
      "Buka menu garis tiga (☰) di pojok kiri atas Dashboard HMPS.",
      "Pilih menu 'Katalog Lomba' untuk melihat seluruh lomba yang sudah tayang dari semua himpunan.",
      "Gunakan pencarian atau Filter untuk mengecek lomba aktif sebelum mengunggah agar tidak terjadi duplikasi.",
    ],
    related: ["h-upload", "h-duplikasi"],
  },
  {
    id: "h-sso-hmps",
    role: "admin",
    category: "Akun & Akses",
    title: "Cara Masuk sebagai Pengelola (Admin HMPS)",
    keywords: ["login", "hmps", "admin", "pengelola", "gmail", "password"],
    steps: [
      "Pada halaman Login, klik tautan 'Masuk sebagai Pengelola (HMPS)' di bagian bawah kartu.",
      "Masukkan Email Himpunan (@gmail.com) dan kata sandi resmi himpunan Anda (atau buat akun himpunan melalui 'Daftar Akun Baru').",
      "Klik 'Sign In' untuk membuka Dashboard HMPS.",
    ],
    related: ["h-upload", "h-arsip"],
  },
  {
    id: "h-upload",
    role: "admin",
    category: "Pengelolaan Lomba",
    title: "Cara Mengunggah Lomba Baru & Menyimpan Draft",
    keywords: ["tambah", "upload", "draft", "poster", "link", "publikasikan"],
    steps: [
      "Klik '+ Tambah Lomba' di Dashboard HMPS.",
      "Lengkapi Halaman 1 (Poster maks. 5 MB, Judul, Penyelenggara, Skala, Deskripsi) lalu klik 'Lanjutkan ke Detail'.",
      "Pilih Kategori Luas, isi biaya (0 = Gratis), tenggat, PIC, dan tautan https:// lalu klik 'Publikasikan Lomba' atau 'Simpan Draft'.",
    ],
    related: ["h-duplikasi", "h-arsip"],
  },
  {
    id: "h-duplikasi",
    role: "admin",
    category: "Pengelolaan Lomba",
    title: "Cara Mengatasi Peringatan Duplikasi Lomba Lintas Himpunan",
    keywords: ["duplikat", "sama", "dobel", "himpunan lain"],
    steps: [
      "Sistem otomatis memeriksa kemiripan judul dan tautan pendaftaran dengan lomba aktif dari himpunan lain.",
      "Jika peringatan muncul, periksa pratinjau lomba yang sudah tayang. Pilih 'Batalkan' jika lombanya sama, atau 'Lomba Berbeda' apabila cabang lombanya memang berbeda.",
    ],
    related: ["h-upload", "h-arsip"],
  },
  {
    id: "h-arsip",
    role: "admin",
    category: "Pengelolaan Lomba",
    title: "Cara Kerja Arsip 7 Hari, Tayangkan Ulang, & Hapus Permanen",
    keywords: ["arsip", "tayangkan ulang", "hapus", "7 hari", "permanen"],
    steps: [
      "Lomba yang melewati tenggat atau diarsipkan dari Tayang/Draft disimpan sementara di tab 'Arsip' selama 7 hari.",
      "Buka tab 'Arsip' di Dashboard HMPS lalu klik 'Tayangkan Ulang' untuk mengaktifkan kembali lomba dengan tenggat terbaru.",
      "Jika tidak ditayangkan ulang, sistem akan menghapus lomba secara otomatis setelah 7 hari — atau klik 'Hapus Permanen' untuk langsung menghapus.",
    ],
    related: ["h-upload", "h-duplikasi"],
  },
];

export function formatRupiah(v: number): string {
  return !v || Number(v) === 0 ? "Gratis" : "Rp" + Number(v).toLocaleString("id-ID");
}

export function formatDateID(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return "Baru saja";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} menit lalu`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} jam lalu`;
  return formatDateID(iso);
}

export function getArchiveDaysLeft(archivedAt: string | null): number {
  const ts = archivedAt ? new Date(archivedAt).getTime() : Date.now();
  const elapsed = Date.now() - ts;
  const leftMs = Math.max(0, ARCHIVE_TTL_MS - elapsed);
  return Math.max(1, Math.ceil(leftMs / (24 * 60 * 60 * 1000)));
}

export function getInitials(name: string, fallback = "US"): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return parts
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function escSvg(s: string) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function makeFallbackPosterSvg(title: string, sub: string, scale = "NASIONAL"): string {
  const palette: Record<string, [string, string]> = {
    DAERAH: ["#0369a1", "#1e3a8a"],
    INTERNASIONAL: ["#0f766e", "#134e4a"],
    NASIONAL: ["#1d4ed8", "#1e3a8a"],
  };
  const [c1, c2] = palette[scale.toUpperCase()] || ["#0284c7", "#1e3a8a"];
  const t = escSvg(title.slice(0, 14).toUpperCase());
  const s = escSvg(sub.slice(0, 22));
  const b = escSvg(scale.toUpperCase());
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='300' viewBox='0 0 220 300'>
    <defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='${c1}'/><stop offset='100%' stop-color='${c2}'/></linearGradient></defs>
    <rect width='220' height='300' fill='url(#g)'/>
    <circle cx='188' cy='46' r='54' fill='rgba(255,255,255,0.1)'/>
    <circle cx='32' cy='262' r='68' fill='rgba(255,255,255,0.07)'/>
    <rect x='18' y='18' width='86' height='22' rx='11' fill='rgba(255,255,255,0.2)'/>
    <text x='61' y='33' fill='white' font-family='Inter,Arial,sans-serif' font-size='10' font-weight='700' text-anchor='middle'>${b}</text>
    <text x='18' y='150' fill='white' font-family='Inter,Arial,sans-serif' font-size='18' font-weight='800'>${t}</text>
    <text x='18' y='175' fill='rgba(255,255,255,0.86)' font-family='Inter,Arial,sans-serif' font-size='11' font-weight='600'>${s}</text>
    <rect x='18' y='254' width='184' height='24' rx='6' fill='rgba(0,0,0,0.22)'/>
    <text x='110' y='270' fill='white' font-family='Inter,Arial,sans-serif' font-size='10' font-weight='600' text-anchor='middle'>e-Semesta UIN Jakarta</text>
  </svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}
