# e-Semesta — Portal Lomba & Pencarian Tim UIN Jakarta (Next.js + Tailwind CSS + Supabase Realtime)

Aplikasi full-stack **Next.js (App Router)** dengan **Tailwind CSS**, **Supabase Auth**, **Supabase Storage**, dan **Supabase Realtime** untuk portal informasi lomba serta pencarian tim mahasiswa UIN Syarif Hidayatullah Jakarta.

## Fitur Utama & Real-Time
- **Supabase Auth (Opsi B)** dengan validasi domain sesuai aturan:
  - Mahasiswa: `@mhs.uinjkt.ac.id`
  - Pengelola HMPS: `@gmail.com`
  - Termasuk deteksi Caps Lock, tombol tampil/sembunyi password, dan mode daftar akun baru.
- **Data Real-Time (tanpa refresh halaman):**
  - Hitungan dilihat (`views`) bertambah secara atomik via Postgres RPC setiap detail lomba dibuka.
  - Jumlah forum tim & anggota tim ter-update otomatis.
  - Komentar lomba & permintaan gabung tim (dengan profil pelamar: NIM, Prodi, Fakultas, Semester, Skill, & Achievement).
  - **Peringatan Laporan Mahasiswa** langsung muncul seketika di Dashboard HMPS (dengan tombol `Perbaiki Data` & `Tandai Selesai` + `Undo`).
- **Pembatasan & Kualitas UX (UCD):**
  - Poster, foto profil HMPS, dan sertifikat maksimal **5 MB** (JPG/PNG) diunggah ke Supabase Storage.
  - Tautan pendaftaran wajib diawali `https://`, deteksi duplikasi judul/tautan lintas himpunan (tanpa fitur rekomendasi).
  - Retensi Arsip **7 hari** (otomatis tersembunyi/terhapus setelah 7 hari, bisa `Tayangkan Ulang` atau `Hapus Permanen`).
  - Profil Mahasiswa terkunci (*read-only*) hingga tombol **Edit** diklik, mendukung **Pengalaman & Upload Achievement**.
  - Pusat Bantuan & FAQ terpisah ketat antara POV Mahasiswa dan POV Pengelola HMPS.

---

## Panduan Setup (Untuk Tim / Developer)

### 1. Jalankan SQL Schema di Supabase
1. Buka **Supabase Dashboard** → menu **SQL Editor**.
2. Buka file `supabase/schema.sql` di repository ini, *copy* seluruh isinya, lalu klik **Run**.
3. File SQL ini otomatis membuat:
   - Seluruh tabel (`profiles`, `achievements`, `competitions`, `saved_competitions`, `competition_comments`, `teams`, `team_members`, `team_candidates`, `competition_reports`).
   - Trigger otomatis dari `auth.users` ke `public.profiles`.
   - Fungsi RPC `increment_competition_views`.
   - 3 Storage Buckets (`posters`, `avatars`, `certificates`).
   - Publikasi **Supabase Realtime** untuk pembaruan instan.
   - Data awal lomba contoh agar halaman langsung terisi.

### 2. Pengaturan Supabase Auth (Agar Langsung Bisa Login Setelah Daftar)
1. Masuk ke **Supabase Dashboard → Authentication → Providers → Email**.
2. Untuk kemudahan demo/testing, matikan toggle **Confirm email** lalu klik **Save** (sehingga akun baru yang didaftarkan lewat tombol *Daftar Akun* langsung bisa login tanpa verifikasi inbox email).

### 3. Pasang Environment Variables
1. Duplikat `.env.example` menjadi `.env.local` di root folder project.
2. Isi 3 variabel dengan kredensial Supabase:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxx
   ```
   *(Jangan pernah meng-upload `.env.local` ke GitHub—file ini sudah otomatis diabaikan oleh `.gitignore`).*

### 4. Jalankan Lokal
```bash
npm install
npm run dev
```
Buka `http://localhost:3000`.

### 5. Deploy ke Vercel
1. Hubungkan repository GitHub ke Vercel.
2. Masuk ke **Project Settings → Environment Variables**, masukkan ketiga variabel yang sama seperti `.env.local`.
3. Klik **Deploy** (atau **Redeploy** jika sebelumnya sudah pernah deploy).
