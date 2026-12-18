-- TAALGÇ - Anonim ziyaretçi kayıtları (idempotent)
-- Supabase Dashboard -> SQL Editor'de çalıştırın.
-- Ham IP saklanmaz; anon yalnızca INSERT yapabilir, okuyamaz.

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
