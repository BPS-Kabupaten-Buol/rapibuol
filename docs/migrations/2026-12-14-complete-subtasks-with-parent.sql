-- Jalankan setelah 2026-12-14-activity-subtasks.sql.
begin;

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

    select * into parent_row
    from public.activities
    where id = new.parent_id
    for update;

    if not found or parent_row.parent_id is not null or parent_row.user_id <> new.user_id then
      raise exception 'Induk subtask tidak valid';
    end if;
    if parent_row.is_done and not new.is_done then
      raise exception 'Buka kembali aktivitas induk terlebih dahulu';
    end if;
    if exists (select 1 from public.activities where parent_id = new.id) then
      raise exception 'Aktivitas yang memiliki subtask tidak dapat menjadi subtask';
    end if;
  elsif new.is_done then
    update public.activities
    set is_done = true, updated_at = statement_timestamp()
    where parent_id = new.id and not is_done;

    if exists (select 1 from public.activities where parent_id = new.id and not is_done) then
      raise exception 'Gagal menyelesaikan semua subtask';
    end if;
  end if;

  return new;
end;
$$;

commit;
