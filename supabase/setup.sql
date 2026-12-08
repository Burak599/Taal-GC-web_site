-- TAALGÇ Gençlik Çalıştayı - Başvuru tablosu
-- Supabase Dashboard -> SQL Editor içinde bu dosyayı çalıştırın.

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  school text not null,
  grade text not null,
  phone text not null,
  email text not null,
  committee text not null check (committee in ('disec', 'unhrc', 'unsc', 'ecosoc', 'unep', 'unesco', 'crisis')),
  motivation text,
  parent_consent boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'waitlist'))
);

-- Aynı e-posta ile mükerrer başvuruyu engelle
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
grant insert (full_name, school, grade, phone, email, committee, motivation, parent_consent)
  on public.applications to anon;

-- Başvuruları Supabase Table Editor'dan görüntüleyin.
-- Gerekirse CSV olarak dışa aktarın.
