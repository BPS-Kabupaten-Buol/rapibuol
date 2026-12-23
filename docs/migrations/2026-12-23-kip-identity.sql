-- Setelah 2026-12-23-kip-sync.sql.
begin;

-- NOT VALID mempertahankan riwayat lama tanpa mengarang identitas KiPApp.
alter table public.kip_sync_history
  add column remote_id text,
  add column remote_hash text,
  add column first_claim boolean not null default false,
  add constraint kip_sync_identity check (
    case when outcome in ('saved','matched') then
      remote_id is not null and remote_id ~ '^[0-9]{1,32}$'
      and remote_hash is not null and remote_hash ~ '^[0-9a-f]{64}$'
    else remote_id is null and remote_hash is null end
  ) not valid;
grant insert (remote_id, remote_hash) on public.kip_sync_history to authenticated;

-- Hanya klaim pertama yang unik di kedua arah, termasuk saat tab berbeda
-- mengklaim ID yang sama untuk dua aktivitas secara bersamaan.
create unique index kip_sync_remote_claim on public.kip_sync_history(user_id, remote_id) where first_claim;
create unique index kip_sync_local_claim on public.kip_sync_history(user_id, activity_id) where first_claim;
create unique index kip_sync_baseline on public.kip_sync_history(user_id, activity_id, revision) where remote_id is not null;

create or replace function public.check_kip_attempt() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  current_revision uuid;
  previous public.kip_sync_history%rowtype;
  claimed_id text;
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
      or exists (select 1 from public.kip_sync_history
        where user_id = auth.uid() and activity_id = new.activity_id and attempt = new.attempt)
      or (previous.outcome = 'starting' and previous.created_at > clock_timestamp() - interval '2 minutes')
      or (new.outcome = 'absent' and (previous.id is null or previous.revision <> new.revision or previous.outcome not in ('starting','duplicate','unverified','unavailable')))
      or (previous.outcome in ('saved','matched','starting','duplicate','unverified','unavailable')
          and new.outcome not in ('matched','absent'))
      or (previous.outcome in ('saved','matched') and previous.revision = new.revision
          and not (new.outcome = 'matched' and previous.remote_id is null)) then
    raise exception 'Status atau aktivitas berubah. Periksa kembali KiPApp.';
  end if;

  new.first_claim := false;
  if new.remote_id is not null then
    select remote_id into claimed_id from public.kip_sync_history
      where user_id = auth.uid() and activity_id = new.activity_id and first_claim;
    if not found then
      new.first_claim := true;
    elsif claimed_id <> new.remote_id then
      raise exception 'Aktivitas sudah terhubung ke ID KiPApp lain.';
    end if;
  end if;
  return new;
end;
$$;

create or replace view public.kip_sync_latest with (security_invoker = true) as
  select distinct on (user_id, activity_id) user_id, activity_id, revision, outcome, created_at, remote_id, remote_hash
  from public.kip_sync_history order by user_id, activity_id, id desc;
notify pgrst, 'reload schema';
commit;
