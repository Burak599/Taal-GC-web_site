-- TAALGÇ - Kullanılmayan eski alanların temizliği (idempotent)
-- Supabase Dashboard -> SQL Editor'de çalıştırın.
-- Eski şemadan kalan ve artık frontend tarafından gönderilmeyen 'committee' kolonunu kaldırır.
-- Not: Bu kolondaki eski veriler silinir; gerekmiyorsa çalıştırın.

alter table public.applications drop constraint if exists applications_committee_check;
alter table public.applications drop column if exists committee;
