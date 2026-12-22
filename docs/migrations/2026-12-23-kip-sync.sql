-- Setelah 2026-12-22-kip-rencana-kinerja.sql.
begin;

alter table public.activities add column kip_revision uuid not null default gen_random_uuid();

-- Perubahan catatan, kuadran, dan status selesai bukan perubahan isian KiPApp.
create function public.track_kip_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.kip_rk_id, new.date, new.end_date, new.start_time, new.end_time,
      new.description, new.kip_capaian, new.link_bukti_dukung, new.kip_progres)
     is distinct from
     (old.kip_rk_id, old.date, old.end_date, old.start_time, old.end_time,
      old.description, old.kip_capaian, old.link_bukti_dukung, old.kip_progres)
     or (new.kip_progres is null and (new.volume, new.realization) is distinct from (old.volume, old.realization)) then
    new.kip_revision := gen_random_uuid();
  else
    new.kip_revision := old.kip_revision;
  end if;
  return new;
end;
$$;
create trigger track_kip_revision before update on public.activities
  for each row execute function public.track_kip_revision();

create table public.kip_sync_history (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  activity_id bigint not null references public.activities(id) on delete cascade,
  revision uuid not null,
  attempt uuid not null,
  outcome text not null check (outcome in ('starting','saved','matched','blocked','paused','duplicate','unverified','unavailable','absent','rk-error','date-error','field-error')),
  created_at timestamptz not null default clock_timestamp(),
  unique (user_id, activity_id, attempt, outcome)
);
create index kip_sync_latest_idx on public.kip_sync_history(user_id, activity_id, id desc);
alter table public.kip_sync_history enable row level security;
revoke all on public.kip_sync_history from public, anon, authenticated;
grant select, insert (activity_id, revision, attempt, outcome) on public.kip_sync_history to authenticated;
create policy kip_sync_owner on public.kip_sync_history for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Serialisasi per kegiatan. Jika tab tertutup setelah Save, reservasi yang tertinggal
-- harus diperiksa di KiPApp, bukan otomatis dikirim lagi.
create function public.check_kip_attempt() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  current_revision uuid;
  previous public.kip_sync_history%rowtype;
begin
  select kip_revision into current_revision from public.activities
    where id = new.activity_id and user_id = auth.uid() and parent_id is null for update;
  if not found then raise exception 'Aktivitas tidak tersedia.'; end if;
  select * into previous from public.kip_sync_history
    where activity_id = new.activity_id and user_id = auth.uid() order by id desc limit 1;
  if previous.id >= new.id then raise exception 'Riwayat sudah berubah.'; end if;
  if previous.outcome = 'starting' and previous.attempt = new.attempt then
    if previous.revision <> new.revision or new.outcome not in ('saved','blocked','paused','duplicate','unverified','unavailable','rk-error','date-error','field-error') then
      raise exception 'Hasil tidak sesuai antrean.';
    end if;
  elsif current_revision <> new.revision or new.outcome = 'saved'
      or (previous.outcome = 'starting' and previous.created_at > clock_timestamp() - interval '2 minutes')
      or (new.outcome = 'absent' and (previous.id is null or previous.revision <> new.revision or previous.outcome not in ('starting','duplicate','unverified','unavailable')))
      or (previous.outcome in ('saved','matched','starting','duplicate','unverified','unavailable')
          and new.outcome not in ('matched','absent'))
      or (previous.outcome in ('saved','matched') and previous.revision = new.revision) then
    raise exception 'Status atau aktivitas berubah. Periksa kembali KiPApp.';
  end if;
  return new;
end;
$$;
create trigger check_kip_attempt before insert on public.kip_sync_history
  for each row execute function public.check_kip_attempt();

create view public.kip_sync_latest with (security_invoker = true) as
  select distinct on (user_id, activity_id) user_id, activity_id, revision, outcome, created_at
  from public.kip_sync_history order by user_id, activity_id, id desc;
revoke all on public.kip_sync_latest from public, anon;
grant select on public.kip_sync_latest to authenticated;
notify pgrst, 'reload schema';
commit;
