-- Setelah 2026-12-22-kip-rencana-kinerja.sql: kip_rk_owner membatasi pemilik,
-- activities_kip_owner_fk menolak penghapusan RK yang masih digunakan.
grant delete on table public.kip_rencana_kinerja to authenticated;
