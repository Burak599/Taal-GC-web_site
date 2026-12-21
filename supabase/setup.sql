-- TAALGÇ Gençlik Çalıştayı - Başvuru tablosu (güncel şema)
-- Supabase Dashboard -> SQL Editor içinde bu dosyayı çalıştırın.
-- Not: Mevcut bir veritabanını güncellemek için migration_roles.sql kullanın.

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  school text not null,
  grade text not null,
  phone text not null,
  email text not null,
  application_type text not null check (application_type in ('basin','komite_baskan_vekil','delegasyon_admin','gozlemci','delege')),
  committee_1 text check (committee_1 is null or committee_1 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm','genel_kurul')),
  committee_2 text check (committee_2 is null or committee_2 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm','genel_kurul')),
  committee_3 text check (committee_3 is null or committee_3 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm','genel_kurul')),
  answer_1 text,
  answer_2 text,
  answer_3 text,
  answer_4 text,
  answer_5 text,
  team_experience text,
  camera_brand text,
  food_allergy text,
  motivation text,
  parent_consent boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'waitlist')),
  constraint applications_delegate_committees_check check (
    (application_type is distinct from 'delege'
      and committee_1 is null and committee_2 is null and committee_3 is null)
    or
    (application_type = 'delege'
      and committee_1 is not null and committee_2 is not null and committee_3 is not null
      and committee_1 <> committee_2 and committee_1 <> committee_3 and committee_2 <> committee_3)
  )
);

-- Aynı e-posta ile mükerrer başvuruyu engelle (tek başvuru hakkı)
create unique index if not exists applications_email_key
  on public.applications (lower(email));

-- Row Level Security: anon yalnızca INSERT yapabilir, okuyamaz.
alter table public.applications enable row level security;

drop policy if exists "anon_can_insert_applications" on public.applications;

create policy "anon_can_insert_applications"
  on public.applications
  for insert
  to anon
  with check (true);

-- Ek güvenlik: anon rolünün tüm tablo yetkilerini kaldır.
revoke all on public.applications from anon;

-- Yalnızca form alanlarına INSERT ver.
-- status / id / created_at istemci tarafından yazılamaz; status daima varsayılan ('pending') kalır.
grant insert (full_name, school, grade, phone, email, application_type, committee_1, committee_2, committee_3, answer_1, answer_2, answer_3, answer_4, answer_5, team_experience, camera_brand, food_allergy, motivation, parent_consent)
  on public.applications to anon;

-- Başvuruları Supabase Table Editor'dan görüntüleyin.
-- Gerekirse CSV olarak dışa aktarın.

-- Ziyaretçi kayıtları (anonim; ham IP saklanmaz)
create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  session_id text not null,
  section text not null check (section in ('anasayfa','hakkinda','basvuru-form','kurallar','iletisim')),
  path text,
  referrer text,
  user_agent text,
  country text,
  city text
);

create index if not exists visits_created_at_idx on public.visits (created_at desc);
create index if not exists visits_section_idx on public.visits (section);

alter table public.visits enable row level security;

drop policy if exists "anon_can_insert_visits" on public.visits;

create policy "anon_can_insert_visits"
  on public.visits
  for insert
  to anon
  with check (true);

revoke all on public.visits from anon;

grant insert (session_id, section, path, referrer, user_agent, country, city)
  on public.visits to anon;
