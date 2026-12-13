-- TAALGÇ - Başvuru dalları ve 3 komite tercihi migration
-- Mevcut veritabanına uygulamak için Supabase Dashboard -> SQL Editor'de çalıştırın.
-- Tekrar çalıştırılabilir (idempotent).

-- 1) Yeni kolonlar
alter table public.applications
  add column if not exists application_type text,
  add column if not exists committee_1 text,
  add column if not exists committee_2 text,
  add column if not exists committee_3 text;

-- 2) Başvuru dalı kısıtı
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'applications_application_type_check'
      and conrelid = 'public.applications'::regclass
  ) then
    alter table public.applications
      add constraint applications_application_type_check
      check (application_type in ('basin','chair_board','komite_baskan_vekil','delegasyon_admin','gozlemci','delege'));
  end if;
end $$;

-- 3) Komite tercih kısıtları
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'applications_committee_1_check'
      and conrelid = 'public.applications'::regclass
  ) then
    alter table public.applications
      add constraint applications_committee_1_check
      check (committee_1 is null or committee_1 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'applications_committee_2_check'
      and conrelid = 'public.applications'::regclass
  ) then
    alter table public.applications
      add constraint applications_committee_2_check
      check (committee_2 is null or committee_2 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'applications_committee_3_check'
      and conrelid = 'public.applications'::regclass
  ) then
    alter table public.applications
      add constraint applications_committee_3_check
      check (committee_3 is null or committee_3 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm'));
  end if;
end $$;

-- 4) Delege tutarlılık kısıtı: delege ise 3 tercih dolu ve farklı, değilse hepsi null
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'applications_delegate_committees_check'
      and conrelid = 'public.applications'::regclass
  ) then
    alter table public.applications
      add constraint applications_delegate_committees_check
      check (
        (application_type is distinct from 'delege'
          and committee_1 is null and committee_2 is null and committee_3 is null)
        or
        (application_type = 'delege'
          and committee_1 is not null and committee_2 is not null and committee_3 is not null
          and committee_1 <> committee_2 and committee_1 <> committee_3 and committee_2 <> committee_3)
      );
  end if;
end $$;

-- 5) Eski committee kolonunu kullanım dışı bırak (mevcut veri korunur)
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'applications' and column_name = 'committee'
  ) then
    alter table public.applications alter column committee drop not null;
  end if;
end $$;
alter table public.applications drop constraint if exists applications_committee_check;

-- 6) anon yetkileri: yalnızca form alanlarına insert
revoke insert on public.applications from anon;
grant insert (full_name, school, grade, phone, email, application_type, committee_1, committee_2, committee_3, motivation, parent_consent)
  on public.applications to anon;
