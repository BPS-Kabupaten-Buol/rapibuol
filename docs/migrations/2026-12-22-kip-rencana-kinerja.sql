begin;

create table public.kip_rencana_kinerja (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tahun integer not null check (tahun between 2000 and 9999),
  periode text not null check (length(trim(periode)) between 1 and 160),
  mulai date not null,
  selesai date not null,
  kip_rk_id text not null check (kip_rk_id ~ '^[0-9]{1,32}$'),
  nama text not null check (length(trim(nama)) between 1 and 4000),
  jenis text not null check (jenis in ('Utama', 'Tambahan')),
  jumlah_iki integer not null check (jumlah_iki >= 0),
  synced_at timestamptz not null default now(),
  check (mulai <= selesai and extract(year from mulai) = tahun and extract(year from selesai) = tahun),
  unique (user_id, tahun, periode, kip_rk_id),
  unique (user_id, id)
);

alter table public.kip_rencana_kinerja enable row level security;
revoke all on public.kip_rencana_kinerja from public, anon, authenticated;
grant select, insert, update on public.kip_rencana_kinerja to authenticated;
create policy kip_rk_owner on public.kip_rencana_kinerja
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter table public.activities
  add column kip_rk_id uuid,
  add column kip_capaian text,
  add column kip_progres numeric check (kip_progres between 0 and 100),
  add constraint activities_kip_owner_fk foreign key (user_id, kip_rk_id)
    references public.kip_rencana_kinerja(user_id, id);
create index activities_kip_rk_idx on public.activities (user_id, kip_rk_id)
  where kip_rk_id is not null;

commit;
