-- Jalankan setelah 2026-12-22-kip-rencana-kinerja.sql.
begin;

create or replace function public.assign_activity_rk(p_plan_id uuid, p_rows jsonb)
returns integer
language plpgsql security invoker
set search_path = ''
as $$
declare
  plan public.kip_rencana_kinerja%rowtype;
  changed integer;
begin
  select * into plan from public.kip_rencana_kinerja
    where id = p_plan_id and user_id = auth.uid() for share;
  if not found or coalesce(jsonb_array_length(p_rows), 0) = 0 then
    raise exception 'Pilihan aktivitas atau RK tidak tersedia.';
  end if;

  update public.activities as a
    set kip_rk_id = plan.id, updated_at = now()
    from jsonb_to_recordset(p_rows) as r(id bigint, kip_rk_id uuid, date date, end_date date)
    where a.id = r.id and a.user_id = plan.user_id and a.parent_id is null
      and a.kip_rk_id is not distinct from r.kip_rk_id
      and a.kip_rk_id is distinct from plan.id
      and a.date = r.date and a.end_date is not distinct from r.end_date
      and a.date >= plan.mulai and coalesce(a.end_date, a.date) between a.date and plan.selesai;
  get diagnostics changed = row_count;
  if changed <> jsonb_array_length(p_rows) then
    raise exception 'Pilihan berubah atau di luar periode RK. Tidak ada perubahan yang disimpan. Periksa kembali aktivitas.';
  end if;
  return changed;
end;
$$;

revoke execute on function public.assign_activity_rk(uuid, jsonb) from public, anon;
grant execute on function public.assign_activity_rk(uuid, jsonb) to authenticated;
commit;
