-- Setelah 2026-12-23-kip-identity.sql.
begin;

alter table public.kip_sync_history
  drop constraint kip_sync_history_outcome_check,
  drop constraint kip_sync_identity,
  add constraint kip_sync_history_outcome_check check (outcome in (
    'starting','saved','matched','blocked','paused','duplicate','unverified','unavailable',
    'absent','rk-error','date-error','field-error','editing','updated','edit-blocked','edit-uncertain'
  )),
  add constraint kip_sync_identity check (
    case when outcome in ('saved','matched','editing','updated','edit-blocked','edit-uncertain') then
      remote_id is not null and remote_id ~ '^[0-9]{1,32}$'
      and remote_hash is not null and remote_hash ~ '^[0-9a-f]{64}$'
    else remote_id is null and remote_hash is null end
  ) not valid;

-- Mengembalikan perubahan di KiPApp tidak selalu mengubah revisi lokal.
-- Kedua indeks unik klaim ID tetap berlaku.
drop index public.kip_sync_baseline;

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

  -- Hasil tetap milik revisi yang dikirim, meski aktivitas berubah selama Save.
  if previous.outcome = 'starting' and previous.attempt = new.attempt then
    if previous.revision <> new.revision or new.outcome not in ('saved','blocked','paused','duplicate','unverified','unavailable','rk-error','date-error','field-error') then
      raise exception 'Hasil tidak sesuai antrean.';
    end if;
  elsif previous.outcome = 'editing' and previous.attempt = new.attempt then
    if previous.revision <> new.revision or previous.remote_id is distinct from new.remote_id
        or new.outcome not in ('updated','edit-blocked','edit-uncertain')
        or (new.outcome <> 'updated' and previous.remote_hash is distinct from new.remote_hash) then
      raise exception 'Hasil tidak sesuai antrean edit.';
    end if;
  elsif current_revision <> new.revision or new.outcome in ('saved','updated','edit-blocked','edit-uncertain')
      or exists (select 1 from public.kip_sync_history
        where user_id = auth.uid() and activity_id = new.activity_id and attempt = new.attempt)
      or (previous.outcome in ('starting','editing') and previous.created_at > clock_timestamp() - interval '2 minutes')
      or (new.outcome = 'absent' and (previous.id is null or previous.revision <> new.revision or previous.outcome not in ('starting','duplicate','unverified','unavailable')))
      or (previous.outcome in ('starting','duplicate','unverified','unavailable') and new.outcome not in ('matched','absent'))
      or (previous.outcome in ('saved','matched','updated','editing','edit-blocked','edit-uncertain') and new.outcome not in ('matched','editing'))
      or (new.outcome = 'matched' and previous.outcome in ('saved','matched','updated')
          and previous.revision = new.revision and previous.remote_hash = new.remote_hash)
      -- Layar pratinjau harus masih merujuk ke identitas dan hasil terverifikasi terakhir.
      or (new.outcome = 'editing' and (previous.remote_id is null
          or previous.remote_id is distinct from new.remote_id
          or previous.remote_hash is distinct from new.remote_hash)) then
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
  select latest.*,
    case when latest.outcome in ('editing','edit-blocked','edit-uncertain') then (
      select h.revision from public.kip_sync_history h
      where h.user_id = latest.user_id and h.activity_id = latest.activity_id
        and h.outcome in ('saved','matched','updated')
      order by h.id desc limit 1
    ) else latest.revision end as baseline_revision
  from (
    select distinct on (user_id, activity_id) user_id, activity_id, revision, outcome, created_at, remote_id, remote_hash
    from public.kip_sync_history order by user_id, activity_id, id desc
  ) latest;
notify pgrst, 'reload schema';
commit;
