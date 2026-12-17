-- ============================================================================
-- e-Semesta / e-Competition — Unified Database Schema (Final)
-- Menggabungkan skema aplikasi Next.js + fitur pelengkap (Notifikasi, View Harian, Index)
-- Jalankan di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Terhubung 1:1 dengan Supabase Auth auth.users — Mahasiswa & Admin HMPS)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'mahasiswa' check (role in ('mahasiswa', 'admin')),
  email text not null unique,
  full_name text not null default '',
  -- Kolom khusus Mahasiswa (SSO UIN)
  nim text default '',
  prodi text default 'Sistem Informasi',
  fakultas text default 'Fakultas Sains dan Teknologi (FST)',
  semester int default 5 check (semester >= 1 and semester <= 14),
  status_mahasiswa text default 'Aktif (Semester 5)',
  tanggal_terdaftar text default '2025',
  no_handphone text default '',
  hobi text default '',
  hard_skills text[] not null default array['JavaScript', 'Design'],
  soft_skills text[] not null default array['Problem Solving', 'Teamwork'],
  minat text[] not null default array['UI/UX', 'Coding', 'Web Dev'],
  -- Kolom khusus Pengelola HMPS (Admin)
  hmps_code text default 'HIMSI',
  kampus text default 'Fakultas Sains dan Teknologi, UIN Jakarta',
  kontak text default '',
  bio text default '',
  website text default '',
  instagram text default '',
  avatar_url text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. ACHIEVEMENTS (Pengalaman & Prestasi Lomba Mahasiswa)
-- ----------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'Achievement Lomba',
  title text not null,
  org text not null,
  image_url text default '',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. COMPETITIONS (Katalog Lomba: Tayang | Draft | Arsip 7 Hari)
-- ----------------------------------------------------------------------------
create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organizer text not null,
  uploaded_by text not null default 'HIMSI',
  uploaded_by_user_id uuid references public.profiles(id) on delete set null,
  categories text[] not null default array['Teknologi & Coding'],
  scale text not null default 'Nasional' check (scale in ('Daerah', 'Nasional', 'Internasional')),
  fee integer not null default 0 check (fee >= 0),
  deadline date not null,
  date_label text default '',
  quota text not null default '1 - 3 orang',
  pic text not null,
  link text not null check (link ~* '^https?://'),
  description text not null,
  status text not null default 'tayang' check (status in ('tayang', 'draft', 'arsip')),
  archived_at timestamptz,
  views integer not null default 0,
  poster_url text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. SAVED COMPETITIONS (Bookmark Mahasiswa)
-- ----------------------------------------------------------------------------
create table if not exists public.saved_competitions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  competition_id uuid not null references public.competitions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, competition_id)
);

-- ----------------------------------------------------------------------------
-- 5. COMPETITION COMMENTS (Komentar Lomba — Real-Time)
-- ----------------------------------------------------------------------------
create table if not exists public.competition_comments (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  author_role text not null default 'Mahasiswa',
  content text not null,
  reply text default '',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. TEAMS (Forum Tim — Real-Time)
-- ----------------------------------------------------------------------------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  name text not null,
  leader_id uuid references public.profiles(id) on delete set null,
  leader_name text not null,
  roles_needed text[] not null default '{}',
  max_members integer not null default 3 check (max_members >= 2 and max_members <= 10),
  members text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. TEAM CANDIDATES (Permintaan Gabung Tim — Real-Time)
-- ----------------------------------------------------------------------------
create table if not exists public.team_candidates (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  competition_id uuid not null references public.competitions(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  role_applied text not null,
  note text default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. COMPETITION REPORTS (Laporan Mahasiswa -> Dashboard HMPS Real-Time!)
-- ----------------------------------------------------------------------------
create table if not exists public.competition_reports (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  competition_title text not null,
  target_hmps text not null,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  detail text not null,
  audit_status text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATIONS (Notifikasi Pengajuan & Keputusan Tim — Gabungan Skema Tim)
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  candidate_id uuid references public.team_candidates(id) on delete cascade,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 10. INDEXES UNTUK PERFORMA KUERI
-- ----------------------------------------------------------------------------
create index if not exists idx_competitions_status_scale_deadline
  on public.competitions (status, scale, deadline);
create index if not exists idx_competitions_uploaded_by_status
  on public.competitions (uploaded_by, status);
create index if not exists idx_teams_competition_id
  on public.teams (competition_id);
create index if not exists idx_team_candidates_team_status
  on public.team_candidates (team_id, status);
create index if not exists idx_team_candidates_applicant
  on public.team_candidates (applicant_id);
create index if not exists idx_competition_reports_resolved
  on public.competition_reports (resolved, created_at desc);
create index if not exists idx_notifications_user_read
  on public.notifications (user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 11. VIEW KATALOG LOMBA (Ringkasan Lomba Tayang + Jumlah Forum Tim Aktif)
-- ----------------------------------------------------------------------------
create or replace view public.catalog_competitions as
select
  c.*,
  coalesce(t.active_teams_count, 0)::integer as active_teams_count
from public.competitions c
left join (
  select competition_id, count(*) as active_teams_count
  from public.teams
  group by competition_id
) t on t.competition_id = c.id
where c.status = 'tayang';

-- ----------------------------------------------------------------------------
-- 12. ATOMIC RPC: INCREMENT VIEWS (Real-Time)
-- ----------------------------------------------------------------------------
create or replace function public.increment_competition_views(comp_id uuid)
returns integer
language plpgsql
security definer
as $$
declare
  new_views integer;
begin
  update public.competitions
  set views = views + 1
  where id = comp_id
  returning views into new_views;
  return coalesce(new_views, 0);
end;
$$;

-- ----------------------------------------------------------------------------
-- 13. TRIGGER: AUTO CREATE PROFILE ON SUPABASE AUTH SIGNUP
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  user_role text;
  user_name text;
  user_hmps text;
begin
  user_role := coalesce(new.raw_user_meta_data->>'role', case when new.email like '%@mhs.uinjkt.ac.id' then 'mahasiswa' else 'admin' end);
  user_name := coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1));
  user_hmps := coalesce(
    nullif(new.raw_user_meta_data->>'hmps_code', ''),
    case when user_role = 'admin' then upper(split_part(split_part(new.email, '@', 1), '.', 1)) else '' end
  );

  insert into public.profiles (
    id, role, email, full_name, nim, prodi, fakultas, semester,
    status_mahasiswa, tanggal_terdaftar, hmps_code, kontak
  ) values (
    new.id,
    user_role,
    new.email,
    user_name,
    coalesce(new.raw_user_meta_data->>'nim', ''),
    coalesce(nullif(new.raw_user_meta_data->>'prodi', ''), case when user_role = 'admin' then '' else 'Sistem Informasi' end),
    coalesce(nullif(new.raw_user_meta_data->>'fakultas', ''), 'Fakultas Sains dan Teknologi (FST)'),
    coalesce((new.raw_user_meta_data->>'semester')::int, 5),
    'Aktif (Semester ' || coalesce(new.raw_user_meta_data->>'semester', '5') || ')',
    to_char(now(), 'YYYY'),
    user_hmps,
    new.email
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 14. TRIGGER: AUTO NOTIFIKASI SAAT ADA PENGAJUAN / KEPUTUSAN TIM
-- ----------------------------------------------------------------------------
create or replace function public.handle_team_candidate_notification()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_leader_id uuid;
  v_team_name text;
  v_applicant_name text;
begin
  select leader_id, name into v_leader_id, v_team_name
  from public.teams where id = new.team_id;

  select full_name into v_applicant_name
  from public.profiles where id = new.applicant_id;

  if tg_op = 'INSERT' and v_leader_id is not null then
    insert into public.notifications (user_id, candidate_id, message)
    values (
      v_leader_id,
      new.id,
      coalesce(v_applicant_name, 'Mahasiswa') || ' mengajukan diri sebagai ' || new.role_applied || ' di ' || coalesce(v_team_name, 'Tim')
    );
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status in ('accepted', 'rejected') then
    insert into public.notifications (user_id, candidate_id, message)
    values (
      new.applicant_id,
      new.id,
      case
        when new.status = 'accepted' then 'Selamat! Pengajuanmu ke ' || coalesce(v_team_name, 'Tim') || ' diterima.'
        else 'Pengajuanmu ke ' || coalesce(v_team_name, 'Tim') || ' belum dapat diterima.'
      end
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_team_candidate_notify on public.team_candidates;
create trigger on_team_candidate_notify
  after insert or update of status on public.team_candidates
  for each row execute procedure public.handle_team_candidate_notification();

-- ----------------------------------------------------------------------------
-- 15. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.achievements enable row level security;
alter table public.competitions enable row level security;
alter table public.saved_competitions enable row level security;
alter table public.competition_comments enable row level security;
alter table public.teams enable row level security;
alter table public.team_candidates enable row level security;
alter table public.competition_reports enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id);

drop policy if exists "achievements_select" on public.achievements;
create policy "achievements_select" on public.achievements for select to authenticated using (true);
drop policy if exists "achievements_manage_own" on public.achievements;
create policy "achievements_manage_own" on public.achievements for all to authenticated using (auth.uid() = user_id);

drop policy if exists "competitions_select" on public.competitions;
create policy "competitions_select" on public.competitions for select to authenticated using (true);
drop policy if exists "competitions_admin_write" on public.competitions;
create policy "competitions_admin_write" on public.competitions for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "saved_manage_own" on public.saved_competitions;
create policy "saved_manage_own" on public.saved_competitions for all to authenticated using (auth.uid() = user_id);

drop policy if exists "comments_select" on public.competition_comments;
create policy "comments_select" on public.competition_comments for select to authenticated using (true);
drop policy if exists "comments_insert" on public.competition_comments;
create policy "comments_insert" on public.competition_comments for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "teams_select" on public.teams;
create policy "teams_select" on public.teams for select to authenticated using (true);
drop policy if exists "teams_insert" on public.teams;
create policy "teams_insert" on public.teams for insert to authenticated with check (auth.uid() = leader_id);
drop policy if exists "teams_update_leader" on public.teams;
create policy "teams_update_leader" on public.teams for update to authenticated using (auth.uid() = leader_id);

drop policy if exists "candidates_select" on public.team_candidates;
create policy "candidates_select" on public.team_candidates for select to authenticated using (true);
drop policy if exists "candidates_insert" on public.team_candidates;
create policy "candidates_insert" on public.team_candidates for insert to authenticated with check (auth.uid() = applicant_id);
drop policy if exists "candidates_update" on public.team_candidates;
create policy "candidates_update" on public.team_candidates for update to authenticated using (true);

drop policy if exists "reports_select" on public.competition_reports;
create policy "reports_select" on public.competition_reports for select to authenticated using (true);
drop policy if exists "reports_insert" on public.competition_reports;
create policy "reports_insert" on public.competition_reports for insert to authenticated with check (true);
drop policy if exists "reports_update_admin" on public.competition_reports;
create policy "reports_update_admin" on public.competition_reports for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications for select to authenticated using (auth.uid() = user_id);
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update to authenticated using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 16. STORAGE BUCKETS (Poster, Avatar HMPS, Sertifikat — Max 5MB, JPG/PNG)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('posters', 'posters', true, 5242880, array['image/jpeg', 'image/png']),
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png']),
  ('certificates', 'certificates', true, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png'];

drop policy if exists "public_read_media" on storage.objects;
create policy "public_read_media" on storage.objects
  for select using (bucket_id in ('posters', 'avatars', 'certificates'));

drop policy if exists "auth_upload_media" on storage.objects;
create policy "auth_upload_media" on storage.objects
  for insert to authenticated with check (bucket_id in ('posters', 'avatars', 'certificates'));

-- ----------------------------------------------------------------------------
-- 17. ACTIVATE SUPABASE REALTIME FOR LIVE COUNTERS & ALERTS
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'competitions',
    'teams',
    'team_candidates',
    'competition_comments',
    'competition_reports',
    'notifications'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 18. SEED DATA AWAL LOMBA (Hanya masuk jika tabel competitions masih kosong)
-- ----------------------------------------------------------------------------
insert into public.competitions (
  id, title, organizer, uploaded_by, categories, scale, fee, deadline, date_label,
  quota, pic, link, description, status, archived_at, views
)
select * from (
  values
    (
      '11111111-1111-4111-8111-111111111101'::uuid,
      'ARKAVIDIA 11.0',
      'HMIF STEI Institut Teknologi Bandung (ITB)',
      'HIMSI',
      array['Teknologi & Coding', 'Seni & Desain'],
      'Nasional',
      75000,
      '2026-12-28'::date,
      '18 Nov 2026',
      '3 orang',
      'https://instagram.com/arkavidia',
      'https://arkavidia.id',
      'Kompetisi IT tahunan tingkat nasional dari HMIF STEI ITB mencakup cabang Software Engineering, UI/UX Design, dan Competitive Programming. Penyisihan online dan final offline di Bandung.',
      'tayang',
      null::timestamptz,
      316
    ),
    (
      '11111111-1111-4111-8111-111111111102'::uuid,
      'UINIC 8.0',
      'HMTI & HIMSI UIN Syarif Hidayatullah Jakarta',
      'HIMSI',
      array['Seni & Desain', 'Teknologi & Coding'],
      'Nasional',
      50000,
      '2026-12-26'::date,
      '7 Nov 2026',
      '3 orang',
      'https://instagram.com/uinic.uinjkt',
      'https://uinic.uinjkt.ac.id',
      'UIN Informatics & Information Systems Competition 8.0 — ajang inovasi UI/UX Design dan Web Development tingkat nasional yang diselenggarakan bersama HMTI & HIMSI UIN Jakarta.',
      'tayang',
      null::timestamptz,
      248
    ),
    (
      '11111111-1111-4111-8111-111111111103'::uuid,
      'Hackathon Ilmu Komputer UNDANA 2026',
      'Ilmu Komputer Universitas Nusa Cendana (UNDANA)',
      'HMTI',
      array['Teknologi & Coding'],
      'Nasional',
      0,
      '2026-12-24'::date,
      '20 Okt 2026',
      '3 orang',
      'https://instagram.com/ilkom.undana',
      'https://hackathon-undana.id',
      'Kompetisi Hackathon & Cyber Security gratis tingkat nasional dengan tema solusi digital daerah dan ketahanan siber.',
      'tayang',
      null::timestamptz,
      184
    ),
    (
      '11111111-1111-4111-8111-111111111104'::uuid,
      'IONIC 2026',
      'Himpunan Mahasiswa Teknik Informatika PENS',
      'HIMSI',
      array['Teknologi & Coding', 'Sains & Riset'],
      'Nasional',
      65000,
      '2026-12-30'::date,
      '7 Okt 2026',
      '2 - 3 orang',
      'https://instagram.com/ionic.pens',
      'https://ionic.pens.ac.id',
      'Informatics Innovation Competition 2026 oleh HIMIT PENS untuk kategori IoT dan Cyber Security tingkat nasional.',
      'tayang',
      null::timestamptz,
      196
    ),
    (
      '11111111-1111-4111-8111-111111111105'::uuid,
      'Jabodetabek UI/UX Design Sprint 2026',
      'Forum Desain Digital Tangerang Selatan',
      'HIMSI',
      array['Seni & Desain'],
      'Daerah',
      20000,
      '2026-12-27'::date,
      '10 Des 2026',
      '2 - 3 orang',
      'https://wa.me/6281234567890',
      'https://designsprint-tangsel.id',
      'Lomba perancangan antarmuka skala daerah Jabodetabek. Peluang juara tinggi dan cocok untuk membangun portofolio UI/UX.',
      'tayang',
      null::timestamptz,
      92
    ),
    (
      '11111111-1111-4111-8111-111111111106'::uuid,
      'HIMSI Data Analytics Challenge',
      'HIMSI UIN Syarif Hidayatullah Jakarta',
      'HIMSI',
      array['Sains & Riset', 'Teknologi & Coding'],
      'Nasional',
      25000,
      '2027-01-18'::date,
      'Draft',
      '3 orang',
      'https://instagram.com/himsiuinjkt',
      'https://himsiuinjkt.org/dac',
      'Draft lomba analisis data nasional HIMSI UIN Jakarta. Menunggu finalisasi poster sebelum tayang.',
      'draft',
      null::timestamptz,
      0
    ),
    (
      '11111111-1111-4111-8111-111111111107'::uuid,
      'GEMASTIK XVIII — Karya Tulis TIK',
      'Puspresnas Kemendikbudristek',
      'HIMSI',
      array['Karya Tulis & Esai', 'Teknologi & Coding'],
      'Nasional',
      0,
      '2026-12-12'::date,
      '12 Des 2026',
      '3 orang',
      'https://instagram.com/gemastik.official',
      'https://gemastik.kemdikbud.go.id',
      'Otomatis masuk Arsip setelah melewati tenggat. Tersimpan 7 hari sebelum terhapus otomatis dan dapat ditayangkan ulang sewaktu-waktu.',
      'arsip',
      now() - interval '2 days',
      210
    )
) as seed_data
where not exists (select 1 from public.competitions limit 1);

-- ----------------------------------------------------------------------------
-- 19. GRANTS: Pastikan role API Supabase memiliki izin akses ke schema public
-- ----------------------------------------------------------------------------
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all privileges on all tables in schema public to postgres, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant all privileges on all sequences in schema public to postgres, anon, authenticated, service_role;
