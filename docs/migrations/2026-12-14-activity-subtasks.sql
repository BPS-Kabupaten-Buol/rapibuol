begin;

alter table public.activities
  add column if not exists parent_id bigint references public.activities(id) on delete cascade;

create index if not exists activities_parent_id_idx on public.activities(parent_id);

create or replace function public.validate_activity_subtask()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  parent_row public.activities%rowtype;
begin
  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception 'Aktivitas tidak dapat menjadi induknya sendiri';
    end if;
    select * into parent_row from public.activities where id = new.parent_id for update;
    if not found or parent_row.parent_id is not null or parent_row.user_id <> new.user_id then
      raise exception 'Induk subtask tidak valid';
    end if;
    if parent_row.is_done and not new.is_done then
      raise exception 'Buka kembali aktivitas induk terlebih dahulu';
    end if;
    if exists (select 1 from public.activities where parent_id = new.id) then
      raise exception 'Aktivitas yang memiliki subtask tidak dapat menjadi subtask';
    end if;
  end if;

  if new.is_done and exists (
    select 1 from public.activities where parent_id = new.id and not is_done
  ) then
    raise exception 'Selesaikan semua subtask terlebih dahulu';
  end if;
  return new;
end;
$$;

drop trigger if exists activities_validate_subtask on public.activities;
create trigger activities_validate_subtask
before insert or update on public.activities
for each row execute function public.validate_activity_subtask();

commit;
