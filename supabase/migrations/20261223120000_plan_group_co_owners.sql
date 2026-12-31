-- Plan groups can have more than one owner.
--
-- Ownership now lives on plan_group_members.role. plan_groups.created_by stays
-- as "who started the group" (shown as the inviter) and grants no rights.
-- Every group with accepted members always keeps at least one owner: when the
-- last owner leaves, the longest-standing accepted member is promoted.

-- 1. Role column and backfill ------------------------------------------------

alter table public.plan_group_members
  add column if not exists role text not null default 'member';

alter table public.plan_group_members
  drop constraint if exists plan_group_members_role_check;

alter table public.plan_group_members
  add constraint plan_group_members_role_check
    check (role in ('owner', 'member'));

create index if not exists idx_plan_group_members_owners
  on public.plan_group_members (group_id)
  where role = 'owner';

update public.plan_group_members pgm
set role = 'owner'
from public.plan_groups pg
where pg.id = pgm.group_id
  and pg.created_by = pgm.user_id
  and pgm.status = 'accepted';

-- Groups whose creator already left: hand ownership to the earliest member.
update public.plan_group_members pgm
set role = 'owner'
where pgm.id in (
  select distinct on (m.group_id) m.id
  from public.plan_group_members m
  where m.status = 'accepted'
    and not exists (
      select 1
      from public.plan_group_members o
      where o.group_id = m.group_id
        and o.role = 'owner'
    )
  order by m.group_id, m.joined_at asc nulls last, m.id
);

-- 2. Keep groups alive when their creator deletes their account --------------

alter table public.plan_groups
  alter column created_by drop not null;

alter table public.plan_groups
  drop constraint if exists plan_groups_created_by_fkey;

alter table public.plan_groups
  add constraint plan_groups_created_by_fkey
    foreign key (created_by)
    references public.profiles(id)
    on delete set null;

-- 3. Ownership check ---------------------------------------------------------

create or replace function public.is_group_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.plan_group_members
    where group_id = p_group_id
      and user_id = auth.uid()
      and role = 'owner'
      and status = 'accepted'
  );
$$;

revoke all on function public.is_group_owner(uuid) from public, anon;
grant execute on function public.is_group_owner(uuid) to authenticated;

-- 4. Membership rows change only through security definer functions ----------
--
-- Section 7 removes the insert and update policies, so RLS already refuses
-- direct writes. This guard is a second layer in case a policy is added back:
-- app users can never set a role or rewrite a membership's identity, status
-- or join time (joined_at decides who is promoted next). Inside a security
-- definer function current_user is the function owner, not 'authenticated'.

create or replace function public.guard_plan_group_member_role()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' and new.role <> 'member' then
    raise exception 'Group roles can only be changed by a group owner';
  end if;

  if tg_op = 'UPDATE' and (
    new.id is distinct from old.id
    or new.group_id is distinct from old.group_id
    or new.user_id is distinct from old.user_id
    or new.joined_at is distinct from old.joined_at
    or new.status is distinct from old.status
    or new.role is distinct from old.role
  ) then
    raise exception 'Group memberships can only be changed through the app';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_plan_group_member_role on public.plan_group_members;

create trigger guard_plan_group_member_role
before insert or update on public.plan_group_members
for each row
execute function public.guard_plan_group_member_role();

-- 5. Never leave a group without an owner ------------------------------------

create or replace function public.ensure_plan_group_owner(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  -- Serialize concurrent leaves and role changes for the same group. Also
  -- skips groups that are being deleted (the row is already gone).
  perform 1
  from public.plan_groups
  where id = p_group_id
  for no key update;

  if not found then
    return;
  end if;

  if exists (
    select 1
    from public.plan_group_members
    where group_id = p_group_id
      and role = 'owner'
      and status = 'accepted'
  ) then
    return;
  end if;

  update public.plan_group_members
  set role = 'owner'
  where id = (
    select m.id
    from public.plan_group_members m
    where m.group_id = p_group_id
      and m.status = 'accepted'
    order by m.joined_at asc nulls last, m.id
    limit 1
  );
end;
$$;

revoke all on function public.ensure_plan_group_owner(uuid) from public, anon, authenticated;

create or replace function public.ensure_plan_group_owner_trigger()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.ensure_plan_group_owner(old.group_id);
    return old;
  end if;

  perform public.ensure_plan_group_owner(new.group_id);
  return new;
end;
$$;

drop trigger if exists ensure_plan_group_owner on public.plan_group_members;

-- "update of status" only: the role update made by ensure_plan_group_owner
-- itself does not fire this trigger again.
create trigger ensure_plan_group_owner
after insert or delete or update of status on public.plan_group_members
for each row
execute function public.ensure_plan_group_owner_trigger();

-- 6. Promote and demote owners -----------------------------------------------

create or replace function public.set_group_member_role(
  p_group_id uuid,
  p_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_current_role text;
  v_created_by uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_role not in ('owner', 'member') then
    raise exception 'Invalid group role';
  end if;

  if not public.is_group_owner(p_group_id) then
    raise exception 'Only a group owner can change member roles';
  end if;

  select created_by
  into v_created_by
  from public.plan_groups
  where id = p_group_id;

  if not found then
    raise exception 'Plan group not found';
  end if;

  if p_user_id = v_created_by then
    raise exception 'The group creator is always an owner';
  end if;

  select role
  into v_current_role
  from public.plan_group_members
  where group_id = p_group_id
    and user_id = p_user_id
    and status = 'accepted'
  for update;

  if not found then
    raise exception 'User is not a member of this group';
  end if;

  perform 1
  from public.plan_groups
  where id = p_group_id
  for no key update;

  -- The caller may have been demoted while waiting for the lock.
  if not public.is_group_owner(p_group_id) then
    raise exception 'Only a group owner can change member roles';
  end if;

  if v_current_role = p_role then
    return;
  end if;

  if p_role = 'member' and (
    select count(*)
    from public.plan_group_members
    where group_id = p_group_id
      and role = 'owner'
      and status = 'accepted'
  ) <= 1 then
    raise exception 'A group must keep at least one owner';
  end if;

  update public.plan_group_members
  set role = p_role
  where group_id = p_group_id
    and user_id = p_user_id;
end;
$$;

revoke all on function public.set_group_member_role(uuid, uuid, text) from public, anon;
grant execute on function public.set_group_member_role(uuid, uuid, text) to authenticated;

-- 7. Row policies: owners instead of the creator -----------------------------

drop policy if exists "Plan groups: update group" on public.plan_groups;

-- No insert policy, so direct inserts are denied. The old policy let any user
-- add themselves to any group as 'accepted', without an invitation, which
-- exposed the group's members, comments and private plan content. Every real
-- join path (create_plan_group, add_user_to_existing_plan_group,
-- accept_plan_group_invite) is security definer and does not depend on RLS.
drop policy if exists "Group members: join group" on public.plan_group_members;

drop policy if exists "Group members: update status" on public.plan_group_members;

-- Members can leave; owners can remove anyone except the group creator.
drop policy if exists "Group members: leave or remove" on public.plan_group_members;
create policy "Group members: leave or remove"
on public.plan_group_members
for delete
using (
  user_id = auth.uid()
  or (
    public.is_group_owner(group_id)
    and not exists (
      select 1
      from public.plan_groups pg
      where pg.id = plan_group_members.group_id
        and pg.created_by = plan_group_members.user_id
    )
  )
);

-- 8. Members list returns the role -------------------------------------------

drop function if exists public.get_plan_group_members(uuid);

create or replace function public.get_plan_group_members(p_group_id uuid)
returns table(
  id uuid,
  status text,
  role text,
  joined_at timestamptz,
  user_id uuid,
  profile_id uuid,
  first_name text,
  last_name text,
  avatar_url text
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  select
    pgm.id,
    pgm.status,
    pgm.role,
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
  order by pgm.joined_at asc nulls last;
$$;

-- 9. Functions that checked created_by ---------------------------------------

create or replace function public.get_plan_group_invite_code(p_group_id uuid)
returns text
language sql
security definer
set search_path = pg_catalog, public
as $$
  select pg.invite_code
  from public.plan_groups pg
  join public.devotional_plans dp
    on dp.id = pg.plan_id
  where pg.id = p_group_id
    and dp.status = 'published'
    and public.is_group_owner(pg.id)
  limit 1;
$$;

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
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select pg.plan_id
  into v_plan_id
  from public.plan_groups pg
  where pg.id = p_group_id;

  if not found then
    raise exception 'Plan group not found';
  end if;

  if not public.is_group_owner(p_group_id) then
    raise exception 'Only group owners can invite others';
  end if;

  insert into plan_group_members (group_id, user_id, status)
  select p_group_id, unnest(p_friends_ids), 'pending'
  on conflict (group_id, user_id) do nothing;

  perform create_notification(
    p_friends_ids,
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

create or replace function public.create_plan_group(
  p_user_id uuid,
  p_plan_id uuid,
  p_start_date date,
  p_friends_ids uuid[]
)
returns public.plan_progress
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_plan public.devotional_plans%rowtype;
  v_group_id uuid;
  v_invite_code text;
  v_progress_id uuid;
  v_progress public.plan_progress;
  v_attempt integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if auth.uid() <> p_user_id then
    raise exception 'You can only create plan groups for yourself';
  end if;

  select *
  into v_plan
  from public.devotional_plans
  where id = p_plan_id;

  if not found or v_plan.status <> 'published' then
    raise exception 'Plan not found';
  end if;

  if coalesce(v_plan.visibility, 'public') = 'private'
     and v_plan.author_id is distinct from auth.uid() then
    raise exception 'Only the plan author can create a private group';
  end if;

  for v_attempt in 1..12 loop
    v_invite_code := public.generate_plan_invite_code();

    continue when public.invite_code_exists(v_invite_code);

    begin
      insert into public.plan_groups (
        plan_id,
        created_by,
        start_date,
        invite_code
      )
      values (
        p_plan_id,
        p_user_id,
        p_start_date,
        v_invite_code
      )
      returning id into v_group_id;

      exit;
    exception
      when unique_violation then
        v_group_id := null;
    end;
  end loop;

  if v_group_id is null then
    raise exception 'Unable to generate a unique invite code';
  end if;

  insert into public.plan_group_members (
    group_id,
    user_id,
    status,
    role,
    joined_at
  )
  values (
    v_group_id,
    p_user_id,
    'accepted',
    'owner',
    now()
  );

  insert into public.plan_progress (
    user_id,
    plan_id,
    group_id,
    current_day,
    completed_days,
    start_date
  )
  values (
    p_user_id,
    p_plan_id,
    v_group_id,
    1,
    '{}',
    p_start_date
  )
  on conflict (user_id, plan_id, group_id) do nothing;

  select id into v_progress_id
  from public.plan_progress
  where user_id = p_user_id
    and plan_id = p_plan_id
    and group_id = v_group_id;

  insert into public.plan_group_members (group_id, user_id, status)
  select v_group_id, unnest(p_friends_ids), 'pending'
  on conflict (group_id, user_id) do nothing;

  perform public.create_notification(
    p_friends_ids,
    'plan_invite',
    'Plan Invitation',
    'You were invited to read a plan with friends',
    jsonb_build_object(
      'plan_id', p_plan_id,
      'group_id', v_group_id,
      'invited_by', auth.uid()
    )
  );

  select *
  into v_progress
  from public.plan_progress
  where id = v_progress_id;

  return v_progress;
end;
$$;

-- 10. Inviter falls back to an owner when the creator is gone ----------------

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
  join public.devotional_plans dp
    on dp.id = pg.plan_id
  left join public.profiles p
    on p.id = coalesce(
      pg.created_by,
      (
        select o.user_id
        from public.plan_group_members o
        where o.group_id = pg.id
          and o.role = 'owner'
          and o.status = 'accepted'
        order by o.joined_at asc nulls last, o.id
        limit 1
      )
    )
  where pg.id = p_group_id
    and dp.status = 'published';
$$;

create or replace function public.resolve_invite_code(p_invite_code text)
returns table(
  invite_type text,
  invite_code text,
  group_id uuid,
  plan_id uuid,
  church_id uuid,
  invited_by uuid
)
language sql
security definer
set search_path = pg_catalog, public
as $$
  select
    resolved.invite_type,
    resolved.invite_code,
    resolved.group_id,
    resolved.plan_id,
    resolved.church_id,
    resolved.invited_by
  from (
    select
      1 as sort_order,
      'plan_group'::text as invite_type,
      pg.invite_code,
      pg.id as group_id,
      pg.plan_id,
      null::uuid as church_id,
      coalesce(
        pg.created_by,
        (
          select o.user_id
          from public.plan_group_members o
          where o.group_id = pg.id
            and o.role = 'owner'
            and o.status = 'accepted'
          order by o.joined_at asc nulls last, o.id
          limit 1
        )
      ) as invited_by
    from public.plan_groups pg
    join public.devotional_plans dp
      on dp.id = pg.plan_id
    where pg.invite_code = lower(btrim(p_invite_code))
      and dp.status = 'published'

    union all

    select
      2 as sort_order,
      'church'::text as invite_type,
      cil.invite_code,
      null::uuid as group_id,
      null::uuid as plan_id,
      cil.church_id,
      cil.invited_by
    from public.church_invite_links cil
    join public.churches c
      on c.id = cil.church_id
    join public.profiles p
      on p.id = cil.invited_by
     and p.church_id = cil.church_id
    where cil.invite_code = lower(btrim(p_invite_code))
  ) resolved
  order by resolved.sort_order
  limit 1;
$$;
