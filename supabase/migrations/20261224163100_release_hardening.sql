-- Release hardening: durable posting rate limit, photo upload checks, and a
-- stricter similarity threshold.

create table public.posting_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now()
);

create index posting_attempts_user_created_idx
  on public.posting_attempts (user_id, created_at);

alter table public.posting_attempts enable row level security;

revoke all on table public.posting_attempts from public, anon, authenticated;
grant all on table public.posting_attempts to service_role;

create or replace function public.set_complaint_ward_and_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_attempts integer;
begin
  if tg_op = 'INSERT' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.user_id::text, 0)
    );

    delete from public.posting_attempts
    where user_id = new.user_id
      and created_at <= pg_catalog.now() - interval '1 hour';

    select count(*) into recent_attempts
    from public.posting_attempts
    where user_id = new.user_id
      and created_at > pg_catalog.now() - interval '1 hour';

    if recent_attempts >= 5 then
      raise exception using
        errcode = 'P0001',
        message = 'Posting rate limit exceeded. Try again later.';
    end if;

    insert into public.posting_attempts (user_id)
    values (new.user_id);
  end if;

  select id into new.ward_id
  from public.wards
  where extensions.st_covers(boundary, new.location)
  order by id
  limit 1;

  return new;
end;
$$;

revoke all on function public.set_complaint_ward_and_rate_limit() from public;

create or replace function public.can_upload_complaint_photo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and adult_confirmed_at is not null
  )
  and (
    select count(*)
    from storage.objects existing
    where existing.bucket_id = 'complaint-photos'
      and (storage.foldername(existing.name))[1] = (select auth.uid())::text
  ) < 25;
$$;

revoke all on function public.can_upload_complaint_photo() from public, anon, authenticated;
grant execute on function public.can_upload_complaint_photo() to authenticated;

drop policy "Residents upload photos to their own folder" on storage.objects;
create policy "Residents upload photos to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'complaint-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.can_upload_complaint_photo())
  );

create or replace function public.search_similar_complaints(
  query_embedding extensions.vector(384),
  query_category text default null,
  match_count integer default 5,
  query_threshold double precision default 0.85
)
returns table (
  id uuid,
  title text,
  category_id text,
  ward_id uuid,
  status public.complaint_status,
  similarity double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.title,
    c.category_id,
    c.ward_id,
    c.status,
    (1 - (c.embedding operator(extensions.<=>) query_embedding))::double precision
  from public.complaints c
  where c.moderation_status = 'approved'
    and c.embedding is not null
    and (query_category is null or c.category_id = query_category)
    and (c.embedding operator(extensions.<=>) query_embedding)
      <= (1 - least(greatest(query_threshold, 0), 1))
  order by c.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 10);
$$;

revoke all on function public.search_similar_complaints(
  extensions.vector, text, integer, double precision
) from public, anon, authenticated;
grant execute on function public.search_similar_complaints(
  extensions.vector, text, integer, double precision
) to service_role;
