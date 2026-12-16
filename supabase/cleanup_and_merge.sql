-- ============================================================================
-- e-Semesta / e-Competition — Cleanup Tabel Ganda (Ara + Schema Awal)
-- Jalankan SEKALI di Supabase Dashboard -> SQL Editor -> Run
-- Aman: menyinkronkan data mahasiswa -> profiles sebelum menghapus tabel ganda
-- ============================================================================

-- 1. Sinkronkan data lengkap mahasiswa (nama, nim, prodi, semester) ke profiles
update public.profiles p
set
  full_name = coalesce(nullif(m.nama, ''), p.full_name),
  nim       = coalesce(nullif(m.nim, ''), p.nim),
  prodi     = coalesce(nullif(m.prodi, ''), p.prodi),
  semester  = coalesce(m.semester, p.semester),
  status_mahasiswa = 'Aktif (Semester ' || coalesce(m.semester, p.semester, 5)::text || ')',
  updated_at = now()
from public.mahasiswa m
where p.id = m.id;

-- 2. Hapus view, fungsi, dan tabel ganda versi lama (bahasa Indonesia)
drop view if exists public.katalog_lomba cascade;

drop function if exists public.atur_status_lomba cascade;
drop function if exists public.putuskan_pengajuan cascade;
drop function if exists public.catat_tayangan cascade;
drop function if exists public.notif_pengajuan_masuk cascade;

drop table if exists public.tayangan_lomba cascade;
drop table if exists public.laporan_lomba cascade;
drop table if exists public.notifikasi cascade;
drop table if exists public.pengajuan_tim cascade;
drop table if exists public.forum_tim cascade;
drop table if exists public.simpan_lomba cascade;
drop table if exists public.lomba_kategori cascade;
drop table if exists public.lomba cascade;
drop table if exists public.kategori_lomba cascade;
drop table if exists public.mahasiswa cascade;
drop table if exists public.admin_hmps cascade;
