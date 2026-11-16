-- Jalankan di Supabase SQL Editor sebelum memakai input realisasi.
-- Kolom volume tetap dipakai sebagai target agar data dan klien lama kompatibel.
begin;

-- Mendukung target pecahan tanpa membulatkan nilai yang sudah ada.
alter table public.activities
  alter column volume type numeric using volume::numeric;

alter table public.activities
  add column if not exists realization numeric not null default 0
  check (realization >= 0 and realization < 'Infinity'::numeric);

comment on column public.activities.volume is
  'Target aktivitas dalam satuan terpilih. Nama kolom dipertahankan untuk kompatibilitas.';
comment on column public.activities.realization is
  'Realisasi aktivitas dalam satuan target. Target positif yang tercapai otomatis menandai aktivitas selesai.';

notify pgrst, 'reload schema';
commit;
