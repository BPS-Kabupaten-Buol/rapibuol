-- Setelah 2026-12-22-kip-delete-plan.sql. Tetap gunakan RLS dan FK aktivitas.
begin;
create or replace function public.delete_kip_plans(p_rows jsonb)
returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  removed integer;
begin
  if coalesce(jsonb_array_length(p_rows), 0) = 0 then
    raise exception 'Pilih RK yang ingin dihapus.';
  end if;
  delete from public.kip_rencana_kinerja as p
    using jsonb_to_recordset(p_rows) as r(id uuid, synced_at timestamptz)
    where p.user_id = auth.uid() and p.id = r.id and p.synced_at = r.synced_at;
  get diagnostics removed = row_count;
  if removed <> jsonb_array_length(p_rows) then
    raise exception 'Daftar RK telah berubah. Tidak ada RK yang dihapus. Periksa kembali pilihan Anda.';
  end if;
  return removed;
end;
$$;
revoke execute on function public.delete_kip_plans(jsonb) from public, anon;
grant execute on function public.delete_kip_plans(jsonb) to authenticated;
commit;
