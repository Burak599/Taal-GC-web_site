-- TAALGÇ - Koşullu soru cevapları + Chair Board'u kaldırma migration
-- Supabase Dashboard -> SQL Editor'de çalıştırın.
-- Not: Mevcut satırlarda application_type = 'chair_board' varsa bu adımdan önce güncelleyin,
-- aksi halde kısıt eklenirken hata alınır.

-- 1) Koşullu soru cevap kolonları
alter table public.applications
  add column if not exists answer_1 text,
  add column if not exists answer_2 text;

-- 2) application_type kısıtı: chair_board kaldırıldı
alter table public.applications drop constraint if exists applications_application_type_check;
alter table public.applications
  add constraint applications_application_type_check
  check (application_type in ('basin','komite_baskan_vekil','delegasyon_admin','gozlemci','delege','kriz','genel_kurul'));

-- 3) anon yetkileri: yalnızca form alanlarına insert
revoke insert on public.applications from anon;
grant insert (full_name, school, grade, phone, email, application_type, committee_1, committee_2, committee_3, answer_1, answer_2, motivation, parent_consent)
  on public.applications to anon;
