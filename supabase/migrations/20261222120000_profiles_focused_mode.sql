alter table public.profiles
  add column if not exists focused_mode boolean not null default false,
  add column if not exists focused_plan_id uuid
    references public.devotional_plans(id) on delete set null;
