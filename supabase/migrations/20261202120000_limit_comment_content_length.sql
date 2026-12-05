
create or replace function public.enforce_comment_content_max_length()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if char_length(new.content) > 10000 then
    raise exception 'Comment content cannot exceed 10000 characters'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_comment_content_max_length on public.comments;

create trigger enforce_comment_content_max_length
  before insert or update of content on public.comments
  for each row
  execute function public.enforce_comment_content_max_length();
