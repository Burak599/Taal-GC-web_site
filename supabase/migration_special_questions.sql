-- TAALGÇ - Başvuru güncellemeleri (idempotent)
-- Supabase Dashboard -> SQL Editor'de çalıştırın.
-- Kolonlar: koşullu soru cevapları + ekip deneyimi + kamera markası + besin alerjisi.
-- Ayrıca eski, kullanılmayan committee kolonunu kaldırır.
-- Not: Mevcut satırlarda application_type 'chair_board'/'kriz'/'genel_kurul' ise
-- kısıt eklenirken hata alınır; önce bu satırları güncelleyin.

-- 1) Yeni kolonlar
alter table public.applications
  add column if not exists answer_1 text,
  add column if not exists answer_2 text,
  add column if not exists answer_3 text,
  add column if not exists answer_4 text,
  add column if not exists answer_5 text,
  add column if not exists team_experience text,
  add column if not exists camera_brand text,
  add column if not exists food_allergy text;

-- 2) application_type kısıtı
alter table public.applications drop constraint if exists applications_application_type_check;
alter table public.applications
  add constraint applications_application_type_check
  check (application_type in ('basin','komite_baskan_vekil','delegasyon_admin','gozlemci','delege'));

-- 3) Komite tercih kısıtları (Genel Kurul eklendi)
alter table public.applications drop constraint if exists applications_committee_1_check;
alter table public.applications
  add constraint applications_committee_1_check
  check (committee_1 is null or committee_1 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm','genel_kurul'));
alter table public.applications drop constraint if exists applications_committee_2_check;
alter table public.applications
  add constraint applications_committee_2_check
  check (committee_2 is null or committee_2 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm','genel_kurul'));
alter table public.applications drop constraint if exists applications_committee_3_check;
alter table public.applications
  add constraint applications_committee_3_check
  check (committee_3 is null or committee_3 in ('egitim','saglik','kultur_turizm','icisleri','ekonomi','enerji','kriz_tbmm','genel_kurul'));

-- 4) anon yetkileri: yalnızca form alanlarına insert
revoke insert on public.applications from anon;
grant insert (full_name, school, grade, phone, email, application_type, committee_1, committee_2, committee_3, answer_1, answer_2, answer_3, answer_4, answer_5, team_experience, camera_brand, food_allergy, motivation, parent_consent)
  on public.applications to anon;

-- 5) Eski, kullanılmayan committee kolonunu kaldır (idempotent)
alter table public.applications drop constraint if exists applications_committee_check;
alter table public.applications drop column if exists committee;
