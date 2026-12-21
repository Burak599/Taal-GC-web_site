-- TAALGÇ - Komite Başkan Vekili başvuru soruları (idempotent)
-- Supabase Dashboard -> SQL Editor'de çalıştırın.
-- answer_1 ve answer_2 zaten varsa atlanır; answer_3, answer_4, answer_5 eklenir.
-- anon insert yetkileri yeni kolonları kapsayacak şekilde yenilenir.

alter table public.applications
  add column if not exists answer_1 text,
  add column if not exists answer_2 text,
  add column if not exists answer_3 text,
  add column if not exists answer_4 text,
  add column if not exists answer_5 text;

revoke insert on public.applications from anon;
grant insert (full_name, school, grade, phone, email, application_type, committee_1, committee_2, committee_3, answer_1, answer_2, answer_3, answer_4, answer_5, team_experience, camera_brand, food_allergy, motivation, parent_consent)
  on public.applications to anon;
