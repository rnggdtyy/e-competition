export type UserRole = "mahasiswa" | "admin";
export type CompetitionScale = "Daerah" | "Nasional" | "Internasional";
export type CompetitionStatus = "tayang" | "draft" | "arsip";
export type CandidateStatus = "pending" | "accepted" | "rejected";

export interface Achievement {
  id: string;
  user_id: string;
  type: string;
  title: string;
  org: string;
  image_url: string;
  created_at?: string;
}

export interface Profile {
  id: string;
  role: UserRole;
  email: string;
  full_name: string;
  nim: string;
  prodi: string;
  fakultas: string;
  semester: number;
  status_mahasiswa: string;
  tanggal_terdaftar: string;
  no_handphone: string;
  hobi: string;
  hard_skills: string[];
  soft_skills: string[];
  minat: string[];
  hmps_code: string;
  kampus: string;
  kontak: string;
  bio: string;
  website: string;
  instagram: string;
  avatar_url: string;
  achievements?: Achievement[];
}

export interface CompetitionComment {
  id: string;
  competition_id: string;
  user_id: string | null;
  author_name: string;
  author_role: string;
  content: string;
  reply: string;
  created_at: string;
}

export interface Team {
  id: string;
  competition_id: string;
  name: string;
  leader_id: string | null;
  leader_name: string;
  roles_needed: string[];
  max_members: number;
  members: string[];
  created_at: string;
  leader?: { email?: string };
}

export interface Competition {
  id: string;
  title: string;
  organizer: string;
  uploaded_by: string;
  uploaded_by_user_id: string | null;
  categories: string[];
  scale: CompetitionScale;
  fee: number;
  deadline: string;
  date_label: string;
  quota: string;
  pic: string;
  link: string;
  description: string;
  status: CompetitionStatus;
  archived_at: string | null;
  views: number;
  poster_url: string;
  created_at: string;
  teams?: Team[];
  comments?: CompetitionComment[];
}

export interface TeamCandidate {
  id: string;
  team_id: string;
  competition_id: string;
  applicant_id: string;
  role_applied: string;
  note: string;
  status: CandidateStatus;
  created_at: string;
  team?: Team;
  competition?: Pick<Competition, "id" | "title">;
  applicant?: Profile;
}

export interface CompetitionReport {
  id: string;
  competition_id: string;
  competition_title: string;
  target_hmps: string;
  reporter_id: string | null;
  reason: string;
  detail: string;
  audit_status: string;
  resolved: boolean;
  created_at: string;
}
