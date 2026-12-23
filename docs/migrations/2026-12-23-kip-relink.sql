-- Setelah 2026-12-23-kip-edit.sql. Pertahankan riwayat dan pemilik setiap ID lama.
begin;
alter table public.kip_sync_history add column replaces_id bigint;
grant insert (replaces_id) on public.kip_sync_history to authenticated;
-- Satu aktivitas bisa mempunyai beberapa ID sepanjang riwayatnya, bukan sekaligus.
-- kip_sync_remote_claim tetap mencegah dua aktivitas mengklaim ID yang sama.
drop index public.kip_sync_local_claim;

create or replace function public.check_kip_attempt() returns trigger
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

  if new.replaces_id is not null then
    -- Persetujuan hanya berlaku untuk baris terakhir yang dilihat di pratinjau.
    if previous.id is distinct from new.replaces_id or current_revision <> new.revision
        or previous.outcome not in ('saved','matched','updated','editing','edit-blocked','edit-uncertain')
        or (previous.outcome = 'editing' and previous.created_at > clock_timestamp() - interval '2 minutes')
        or new.outcome not in ('absent','matched')
        or (new.outcome = 'matched' and (previous.remote_id is null or previous.remote_id = new.remote_id))
        or exists (select 1 from public.kip_sync_history
          where user_id = auth.uid() and activity_id = new.activity_id and attempt = new.attempt) then
      raise exception 'Tautan sudah berubah atau sedang dipakai. Cocokkan kembali dengan KiPApp.';
    end if;
  elsif previous.outcome = 'starting' and previous.attempt = new.attempt then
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
      or (previous.remote_id is not null and new.remote_id is distinct from previous.remote_id)
      or (new.outcome = 'matched' and previous.outcome in ('saved','matched','updated')
          and previous.revision = new.revision and previous.remote_hash = new.remote_hash)
      or (new.outcome = 'editing' and (previous.remote_id is null
          or previous.remote_hash is distinct from new.remote_hash)) then
    raise exception 'Status atau aktivitas berubah. Periksa kembali KiPApp.';
  end if;

  new.first_claim := new.remote_id is not null and not exists (
    select 1 from public.kip_sync_history
    where user_id = auth.uid() and activity_id = new.activity_id and remote_id = new.remote_id and first_claim
  );
  return new;
end;
$$;

create or replace view public.kip_sync_latest with (security_invoker = true) as
  select latest.user_id, latest.activity_id, latest.revision, latest.outcome,
    latest.created_at, latest.remote_id, latest.remote_hash,
    case when latest.outcome in ('editing','edit-blocked','edit-uncertain') then (
      select h.revision from public.kip_sync_history h
      where h.user_id = latest.user_id and h.activity_id = latest.activity_id
        and h.outcome in ('saved','matched','updated')
      order by h.id desc limit 1
    ) else latest.revision end as baseline_revision,
    latest_id::text as event_id
  from (
    select distinct on (user_id, activity_id) user_id, activity_id, revision, outcome, created_at, remote_id, remote_hash, id as latest_id
    from public.kip_sync_history order by user_id, activity_id, id desc
  ) latest;
notify pgrst, 'reload schema';
commit;
