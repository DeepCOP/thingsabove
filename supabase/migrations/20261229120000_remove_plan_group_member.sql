-- The group owner can remove someone from a plan group. The removal is remembered,
-- so the person cannot return through the invite link, another member's invite or a direct
-- insert. Only a new invite from the owner lets them back in.
create table if not exists public.plan_group_removed_members (
  group_id uuid not null references public.plan_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  removed_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists plan_group_removed_members_user_id_idx
  on public.plan_group_removed_members (user_id);

alter table public.plan_group_removed_members enable row level security;

-- Read-only for the owner. Rows are written only by remove_plan_group_member.
revoke all on table public.plan_group_removed_members from public, anon, authenticated;
grant select on table public.plan_group_removed_members to authenticated;

drop policy if exists "Removed members: owner can view" on public.plan_group_removed_members;
create policy "Removed members: owner can view"
on public.plan_group_removed_members
for select
using (
  exists (
    select 1
    from public.plan_groups pg
    where pg.id = plan_group_removed_members.group_id
      and pg.created_by = auth.uid()
  )
);

create or replace function public.reject_removed_plan_group_member()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.group_id is null then
    return new;
  end if;

  -- Waits for a removal in progress, so accepting at the same moment cannot slip through.
  perform 1
  from public.plan_groups pg
  where pg.id = new.group_id
  for key share;

  if exists (
    select 1
    from public.plan_group_removed_members removed
    where removed.group_id = new.group_id
      and removed.user_id = new.user_id
  ) then
    raise exception 'This user was removed from the plan group';
  end if;

  return new;
end;
$$;

drop trigger if exists reject_removed_member on public.plan_group_members;
create trigger reject_removed_member
before insert or update of group_id, user_id on public.plan_group_members
for each row
execute function public.reject_removed_plan_group_member();

drop trigger if exists reject_removed_member on public.plan_progress;
create trigger reject_removed_member
before insert or update of group_id, user_id on public.plan_progress
for each row
execute function public.reject_removed_plan_group_member();

create or replace function public.remove_plan_group_member(
  p_group_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_plan_id uuid;
  v_plan_title text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select pg.plan_id
  into v_plan_id
  from public.plan_groups pg
  where pg.id = p_group_id
    and pg.created_by = auth.uid()
  for update;

  if not found then
    raise exception 'Only the group owner can remove members';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'The group owner cannot be removed';
  end if;

  delete from public.plan_group_members
  where group_id = p_group_id
    and user_id = p_user_id
    and status = 'accepted';

  if not found then
    raise exception 'This user is not in the plan group';
  end if;

  insert into public.plan_group_removed_members (group_id, user_id)
  values (p_group_id, p_user_id)
  on conflict (group_id, user_id) do nothing;

  -- Same cleanup as stop_plan_progress. Comments stay with the group.
  delete from public.day_items_progress dip
  using public.plan_progress pp
  where dip.progress_id = pp.id
    and pp.group_id = p_group_id
    and pp.user_id = p_user_id;

  delete from public.plan_progress
  where group_id = p_group_id
    and user_id = p_user_id;

  select dp.title
  into v_plan_title
  from public.devotional_plans dp
  where dp.id = v_plan_id;

  perform public.create_notification(
    array[p_user_id],
    'plan_group_removed',
    'Removed from group plan',
    'You were removed from the group reading ' || coalesce(v_plan_title, 'a plan') || '.',
    jsonb_build_object(
      'plan_id', v_plan_id,
      'group_id', p_group_id
    )
  );
end;
$$;

revoke all on function public.remove_plan_group_member(uuid, uuid) from public, anon;
grant execute on function public.remove_plan_group_member(uuid, uuid) to authenticated;

-- An invite from the owner lets removed people back in. When another member invites, removed
-- people are skipped instead of failing the whole batch, and are not notified.
create or replace function public.add_user_to_existing_plan_group(
  p_group_id uuid,
  p_friends_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_plan_id uuid;
  v_created_by uuid;
  v_visibility text;
  v_invitee_ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select
    pg.plan_id,
    pg.created_by,
    dp.visibility
  into
    v_plan_id,
    v_created_by,
    v_visibility
  from public.plan_groups pg
  join public.devotional_plans dp
    on dp.id = pg.plan_id
  where pg.id = p_group_id
  for key share of pg;

  if not found then
    raise exception 'Plan group not found';
  end if;

  if coalesce(v_visibility, 'public') = 'private'
     and v_created_by <> auth.uid() then
    raise exception 'Only the group organizer can invite others to a private plan';
  end if;

  if exists (
    select 1
    from public.plan_group_removed_members removed
    where removed.group_id = p_group_id
      and removed.user_id = auth.uid()
  ) then
    raise exception 'You can no longer invite others to this plan group';
  end if;

  if v_created_by = auth.uid() then
    delete from public.plan_group_removed_members
    where group_id = p_group_id
      and user_id = any(p_friends_ids);
  end if;

  select coalesce(array_agg(invitee.user_id), '{}'::uuid[])
  into v_invitee_ids
  from unnest(p_friends_ids) as invitee(user_id)
  where not exists (
    select 1
    from public.plan_group_removed_members removed
    where removed.group_id = p_group_id
      and removed.user_id = invitee.user_id
  );

  insert into public.plan_group_members (group_id, user_id, status)
  select p_group_id, unnest(v_invitee_ids), 'pending'
  on conflict (group_id, user_id) do nothing;

  perform public.create_notification(
    v_invitee_ids,
    'plan_invite',
    'Plan Invitation',
    'You were invited to read a plan with friends',
    jsonb_build_object(
      'plan_id', v_plan_id,
      'group_id', p_group_id,
      'invited_by', auth.uid()
    )
  );
end;
$$;

-- For someone who was removed, the invitation reads as unavailable.
create or replace function public.get_plan_group_invitation(p_group_id uuid)
returns table(
  id uuid,
  created_by uuid,
  start_date date,
  plan_id uuid,
  max_members integer,
  completed_days integer,
  created_at timestamptz,
  inviter_id uuid,
  inviter_first_name text,
  inviter_last_name text,
  inviter_avatar_url text,
  plan_title text,
  plan_cover_image text,
  plan_total_days integer,
  plan_visibility text
)
language sql
security definer
set search_path = pg_catalog, public
as $$
  select
    pg.id,
    pg.created_by,
    pg.start_date,
    pg.plan_id,
    pg.max_members,
    pg.completed_days,
    pg.created_at,
    p.id as inviter_id,
    p.first_name as inviter_first_name,
    p.last_name as inviter_last_name,
    p.avatar_url as inviter_avatar_url,
    dp.title as plan_title,
    dp.cover_image as plan_cover_image,
    dp.total_days as plan_total_days,
    dp.visibility as plan_visibility
  from public.plan_groups pg
  join public.profiles p
    on p.id = pg.created_by
  join public.devotional_plans dp
    on dp.id = pg.plan_id
  where pg.id = p_group_id
    and dp.status = 'published'
    and not exists (
      select 1
      from public.plan_group_removed_members removed
      where removed.group_id = pg.id
        and removed.user_id = auth.uid()
    );
$$;

create or replace function public.get_plan_group_invitation_members(p_group_id uuid)
returns table(
  id uuid,
  status text,
  joined_at timestamptz,
  user_id uuid,
  profile_id uuid,
  first_name text,
  last_name text,
  avatar_url text
)
language sql
security definer
set search_path = pg_catalog, public
as $$
  select
    pgm.id,
    pgm.status,
    pgm.joined_at,
    pgm.user_id,
    p.id as profile_id,
    p.first_name,
    p.last_name,
    p.avatar_url
  from public.plan_group_members pgm
  join public.profiles p on p.id = pgm.user_id
  where pgm.group_id = p_group_id
    and pgm.status = 'accepted'
    and not exists (
      select 1
      from public.plan_group_removed_members removed
      where removed.group_id = p_group_id
        and removed.user_id = auth.uid()
    )
  order by pgm.joined_at asc nulls last;
$$;
