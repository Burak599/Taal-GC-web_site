-- TAALGÇ - Başvuru tablosu güvenlik sertleştirmesi
-- Mevcut (setup.sql zaten çalıştırılmış) veritabanına uygulamak için
-- Supabase Dashboard -> SQL Editor içinde bu dosyayı çalıştırın.
-- Tekrar çalıştırılabilir (idempotent).

-- 1) status yalnızca izin verilen değerleri alabilir.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'applications_status_check'
      and conrelid = 'public.applications'::regclass
  ) then
    alter table public.applications
      add constraint applications_status_check
      check (status in ('pending', 'approved', 'rejected', 'waitlist'));
  end if;
end $$;

-- 2) anon'un tablo seviyesindeki INSERT yetkisini kaldır.
revoke insert on public.applications from anon;

-- 3) Yalnızca form alanlarına INSERT ver.
--    status / id / created_at istemci tarafından yazılamaz; status daima 'pending' kalır.
grant insert (full_name, school, grade, phone, email, application_type, committee_1, committee_2, committee_3, answer_1, answer_2, answer_3, answer_4, answer_5, team_experience, camera_brand, food_allergy, motivation, parent_consent)
  on public.applications to anon;
