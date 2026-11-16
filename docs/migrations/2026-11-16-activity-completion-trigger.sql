-- Jalankan setelah 2026-11-16-activity-realization.sql.
begin;

create or replace function public.complete_activity_on_target()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.volume > 0 and new.volume < 'Infinity'::numeric
     and new.realization >= new.volume then
    new.is_done := true;
  end if;
  return new;
end;
$$;

drop trigger if exists activities_complete_on_target on public.activities;
create trigger activities_complete_on_target
before insert or update of volume, realization on public.activities
for each row execute function public.complete_activity_on_target();

update public.activities
set is_done = true
where volume > 0 and volume < 'Infinity'::numeric
  and realization >= volume and not is_done;

commit;
