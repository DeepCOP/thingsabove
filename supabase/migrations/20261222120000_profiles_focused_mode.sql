-- Focused Mode is saved on the account. It points at one run (plan_progress row),
-- solo or group, so the app can open it straight away. Stopping the plan deletes
-- the run, which clears the setting.
alter table public.profiles
  add column if not exists focused_mode boolean not null default false,
  add column if not exists focused_progress_id uuid
    references public.plan_progress(id) on delete set null;

create index if not exists profiles_focused_progress_id_idx
  on public.profiles (focused_progress_id)
  where focused_progress_id is not null;
