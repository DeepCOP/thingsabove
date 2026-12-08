create table if not exists public.comment_reactions (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- Copied from the comment so RLS and realtime can filter by group cheaply.
  group_id uuid not null references public.plan_groups(id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '🙏', '🙌', '🤗', '😢', '🔥')),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id, emoji)
);

create index if not exists idx_comment_reactions_group_id
  on public.comment_reactions(group_id);

create index if not exists idx_comment_reactions_user_id
  on public.comment_reactions(user_id);

create table if not exists public.prayer_request_reactions (
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '🙌', '🤗', '😢', '🔥', '🎉')),
  created_at timestamptz not null default now(),
  primary key (request_id, user_id, emoji)
);

create index if not exists idx_prayer_request_reactions_user_id
  on public.prayer_request_reactions(user_id);

alter table public.comment_reactions enable row level security;
alter table public.prayer_request_reactions enable row level security;

drop policy if exists "Comment reactions: group members can read" on public.comment_reactions;
create policy "Comment reactions: group members can read"
  on public.comment_reactions
  for select
  using (public.is_accepted_group_member(group_id));

drop policy if exists "Prayer request reactions: select visible reactions" on public.prayer_request_reactions;
create policy "Prayer request reactions: select visible reactions"
  on public.prayer_request_reactions
  for select
  using (
    exists (
      select 1
      from public.prayer_requests pr
      where pr.id = request_id
        and public.can_access_prayer_scope(pr.scope, pr.church_id)
    )
  );

alter publication supabase_realtime
add table public.comment_reactions;

-- ---------------------------------------------------------------------------
-- Toggle RPCs (return true when the reaction now exists, false when removed)
-- ---------------------------------------------------------------------------

create or replace function public.toggle_comment_reaction(
  p_comment_id uuid,
  p_emoji text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_group_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_emoji is null or not (p_emoji = any (array['❤️', '🙏', '🙌', '🤗', '😢', '🔥'])) then
    raise exception 'Unsupported reaction';
  end if;

  select c.group_id
  into v_group_id
  from public.comments c
  where c.id = p_comment_id;

  -- Private solo notes have no group and cannot be reacted to.
  if v_group_id is null then
    raise exception 'Comment not found';
  end if;

  if not public.is_accepted_group_member(v_group_id) then
    raise exception 'Only accepted group members can react';
  end if;

  delete from public.comment_reactions cr
  where cr.comment_id = p_comment_id
    and cr.user_id = auth.uid()
    and cr.emoji = p_emoji;

  if found then
    return false;
  end if;

  insert into public.comment_reactions (comment_id, user_id, group_id, emoji)
  values (p_comment_id, auth.uid(), v_group_id, p_emoji)
  on conflict do nothing;

  return true;
end;
$$;

create or replace function public.toggle_prayer_request_reaction(
  p_request_id uuid,
  p_emoji text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_emoji is null or not (p_emoji = any (array['❤️', '🙌', '🤗', '😢', '🔥', '🎉'])) then
    raise exception 'Unsupported reaction';
  end if;

  if not exists (
    select 1
    from public.prayer_requests pr
    where pr.id = p_request_id
      and public.can_access_prayer_scope(pr.scope, pr.church_id)
  ) then
    raise exception 'Prayer request not found';
  end if;

  delete from public.prayer_request_reactions prr
  where prr.request_id = p_request_id
    and prr.user_id = auth.uid()
    and prr.emoji = p_emoji;

  if found then
    return false;
  end if;

  insert into public.prayer_request_reactions (request_id, user_id, emoji)
  values (p_request_id, auth.uid(), p_emoji)
  on conflict do nothing;

  return true;
end;
$$;

revoke execute on function public.toggle_comment_reaction(uuid, text) from public, anon;
revoke execute on function public.toggle_prayer_request_reaction(uuid, text) from public, anon;
grant execute on function public.toggle_comment_reaction(uuid, text) to authenticated;
grant execute on function public.toggle_prayer_request_reaction(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Read RPCs: add a `reactions` column
--   [{ "emoji": "❤️", "count": 3, "reacted": true }, ...]
-- ordered by count, then by which emoji was used first.
-- ---------------------------------------------------------------------------

drop function if exists public.get_plan_day_comments(uuid, uuid, uuid, uuid);

create or replace function public.get_plan_day_comments(
  p_plan_id uuid,
  p_day_id uuid,
  p_group_id uuid default null,
  p_progress_id uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  group_id uuid,
  content text,
  created_at timestamptz,
  first_name text,
  last_name text,
  avatar_url text,
  reactions jsonb
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_progress_id uuid := p_progress_id;
  v_progress_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_group_id is not null then
    if not public.is_accepted_group_member(p_group_id) then
      raise exception 'Only accepted group members can view comments';
    end if;
  else
    -- Compatibility for clients released before progress-scoped solo notes.
    if v_progress_id is null then
      select count(*)
      into v_progress_count
      from public.plan_progress pp
      where pp.plan_id = p_plan_id
        and pp.user_id = auth.uid()
        and pp.group_id is null;

      if v_progress_count = 1 then
        select pp.id
        into v_progress_id
        from public.plan_progress pp
        where pp.plan_id = p_plan_id
          and pp.user_id = auth.uid()
          and pp.group_id is null;
      else
        raise exception 'Plan progress is required for solo notes';
      end if;
    end if;

    if not exists (
      select 1
      from public.plan_progress pp
      where pp.id = v_progress_id
        and pp.plan_id = p_plan_id
        and pp.user_id = auth.uid()
        and pp.group_id is null
    ) then
      raise exception 'Solo plan progress not found';
    end if;
  end if;

  return query
  select
    c.id,
    c.user_id,
    c.group_id,
    c.content,
    c.created_at,
    p.first_name,
    p.last_name,
    p.avatar_url,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'emoji', r.emoji,
          'count', r.reaction_count,
          'reacted', r.viewer_reacted
        )
        order by r.reaction_count desc, r.first_reacted_at asc
      )
      from (
        select
          cr.emoji,
          count(*)::int as reaction_count,
          bool_or(cr.user_id = auth.uid()) as viewer_reacted,
          min(cr.created_at) as first_reacted_at
        from public.comment_reactions cr
        where cr.comment_id = c.id
        group by cr.emoji
      ) r
    ), '[]'::jsonb) as reactions
  from public.comments c
  join public.profiles p on p.id = c.user_id
  where c.plan_id = p_plan_id
    and c.day_id = p_day_id
    and (
      (
        p_group_id is not null
        and c.group_id = p_group_id
      )
      or (
        p_group_id is null
        and c.group_id is null
        and c.progress_id = v_progress_id
        and c.user_id = auth.uid()
      )
    )
  order by c.created_at asc;
end;
$$;

drop function if exists public.get_prayer_requests(text, text, integer, boolean, timestamptz, uuid);

create or replace function public.get_prayer_requests(
  p_scope text default 'public',
  p_filter text default 'all',
  p_limit integer default 20,
  p_before_is_urgent boolean default null,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  church_id uuid,
  church_name text,
  scope text,
  category text,
  content text,
  testimony text,
  is_urgent boolean,
  allow_comments boolean,
  is_answered boolean,
  answered_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  author_first_name text,
  author_last_name text,
  author_avatar_url text,
  prayer_count integer,
  encouragement_count integer,
  viewer_has_prayed boolean,
  viewer_is_owner boolean,
  reactions jsonb
)
language sql
stable
security invoker
as $$
  with filtered_requests as (
    select pr.*
    from public.prayer_requests pr
    where pr.scope = p_scope
      and public.can_access_prayer_scope(pr.scope, pr.church_id)
      and pr.created_at >= (now() - interval '1 year')
      and (
        p_filter = 'all'
        or (p_filter = 'urgent' and pr.is_urgent)
        or (p_filter = 'answered' and pr.is_answered)
        or (p_filter = 'mine' and pr.user_id = auth.uid())
      )
      and (
        p_before_created_at is null
        or pr.is_urgent < p_before_is_urgent
        or (
          pr.is_urgent = p_before_is_urgent
          and pr.created_at < p_before_created_at
        )
        or (
          pr.is_urgent = p_before_is_urgent
          and pr.created_at = p_before_created_at
          and pr.id < p_before_id
        )
      )
    order by pr.is_urgent desc, pr.created_at desc, pr.id desc
    limit greatest(coalesce(p_limit, 20), 1)
  ),
  prayer_counts as (
    select request_id, count(*)::int as prayer_count
    from public.prayer_request_prayers
    group by request_id
  ),
  encouragement_counts as (
    select request_id, count(*)::int as encouragement_count
    from public.prayer_request_encouragements
    group by request_id
  ),
  reaction_summaries as (
    select
      r.request_id,
      jsonb_agg(
        jsonb_build_object(
          'emoji', r.emoji,
          'count', r.reaction_count,
          'reacted', r.viewer_reacted
        )
        order by r.reaction_count desc, r.first_reacted_at asc
      ) as reactions
    from (
      select
        prr.request_id,
        prr.emoji,
        count(*)::int as reaction_count,
        bool_or(prr.user_id = auth.uid()) as viewer_reacted,
        min(prr.created_at) as first_reacted_at
      from public.prayer_request_reactions prr
      where prr.request_id in (select fr.id from filtered_requests fr)
      group by prr.request_id, prr.emoji
    ) r
    group by r.request_id
  )
  select
    fr.id,
    fr.user_id,
    fr.church_id,
    ch.name as church_name,
    fr.scope,
    fr.category,
    fr.content,
    fr.testimony,
    fr.is_urgent,
    fr.allow_comments,
    fr.is_answered,
    fr.answered_at,
    fr.created_at,
    fr.updated_at,
    p.first_name as author_first_name,
    p.last_name as author_last_name,
    p.avatar_url as author_avatar_url,
    coalesce(pc.prayer_count, 0) as prayer_count,
    coalesce(ec.encouragement_count, 0) as encouragement_count,
    exists (
      select 1
      from public.prayer_request_prayers prp
      where prp.request_id = fr.id
        and prp.user_id = auth.uid()
    ) as viewer_has_prayed,
    fr.user_id = auth.uid() as viewer_is_owner,
    coalesce(rs.reactions, '[]'::jsonb) as reactions
  from filtered_requests fr
  join public.profiles p on p.id = fr.user_id
  left join public.churches ch on ch.id = fr.church_id
  left join prayer_counts pc on pc.request_id = fr.id
  left join encouragement_counts ec on ec.request_id = fr.id
  left join reaction_summaries rs on rs.request_id = fr.id
  order by fr.is_urgent desc, fr.created_at desc, fr.id desc
$$;

drop function if exists public.get_prayer_request_detail(uuid);

create or replace function public.get_prayer_request_detail(
  p_request_id uuid
)
returns table (
  id uuid,
  user_id uuid,
  church_id uuid,
  church_name text,
  scope text,
  category text,
  content text,
  testimony text,
  is_urgent boolean,
  allow_comments boolean,
  is_answered boolean,
  answered_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  author_first_name text,
  author_last_name text,
  author_avatar_url text,
  prayer_count integer,
  encouragement_count integer,
  viewer_has_prayed boolean,
  viewer_is_owner boolean,
  reactions jsonb
)
language sql
stable
security invoker
as $$
  select
    pr.id,
    pr.user_id,
    pr.church_id,
    ch.name as church_name,
    pr.scope,
    pr.category,
    pr.content,
    pr.testimony,
    pr.is_urgent,
    pr.allow_comments,
    pr.is_answered,
    pr.answered_at,
    pr.created_at,
    pr.updated_at,
    p.first_name as author_first_name,
    p.last_name as author_last_name,
    p.avatar_url as author_avatar_url,
    coalesce((
      select count(*)::int
      from public.prayer_request_prayers prp
      where prp.request_id = pr.id
    ), 0) as prayer_count,
    coalesce((
      select count(*)::int
      from public.prayer_request_encouragements pre
      where pre.request_id = pr.id
    ), 0) as encouragement_count,
    exists (
      select 1
      from public.prayer_request_prayers prp
      where prp.request_id = pr.id
        and prp.user_id = auth.uid()
    ) as viewer_has_prayed,
    pr.user_id = auth.uid() as viewer_is_owner,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'emoji', r.emoji,
          'count', r.reaction_count,
          'reacted', r.viewer_reacted
        )
        order by r.reaction_count desc, r.first_reacted_at asc
      )
      from (
        select
          prr.emoji,
          count(*)::int as reaction_count,
          bool_or(prr.user_id = auth.uid()) as viewer_reacted,
          min(prr.created_at) as first_reacted_at
        from public.prayer_request_reactions prr
        where prr.request_id = pr.id
        group by prr.emoji
      ) r
    ), '[]'::jsonb) as reactions
  from public.prayer_requests pr
  join public.profiles p on p.id = pr.user_id
  left join public.churches ch on ch.id = pr.church_id
  where pr.id = p_request_id
    and public.can_access_prayer_scope(pr.scope, pr.church_id)
    and pr.created_at >= (now() - interval '1 year')
  limit 1
$$;
