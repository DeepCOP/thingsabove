revoke select on public.plan_groups from anon, authenticated;

grant select (
  id,
  created_by,
  start_date,
  plan_id,
  max_members,
  completed_days,
  created_at
) on public.plan_groups to authenticated;
