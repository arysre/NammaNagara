create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create type public.app_role as enum ('resident', 'admin');
create type public.complaint_status as enum (
  'open',
  'acknowledged',
  'in_progress',
  'resolved',
  'rejected'
);
create type public.moderation_status as enum (
  'pending',
  'approved',
  'held',
  'rejected'
);
create type public.report_reason as enum (
  'spam',
  'inaccurate',
  'abusive',
  'other'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Resident'
    check (char_length(display_name) between 1 and 80),
  role public.app_role not null default 'resident',
  adult_confirmed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 120),
  mapping_status text not null default 'unverified'
    check (mapping_status in ('unverified', 'verified')),
  created_at timestamptz not null default pg_catalog.now()
);

create table public.categories (
  id text primary key check (id ~ '^[a-z][a-z0-9_]*$'),
  name text not null unique check (char_length(name) between 1 and 80),
  department_id uuid references public.departments (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now()
);

insert into public.categories (id, name) values
  ('roads', 'Roads'),
  ('garbage', 'Garbage'),
  ('streetlights', 'Streetlights'),
  ('drainage', 'Drainage'),
  ('water_leaks', 'Water leaks');

create table public.wards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  official_code text unique,
  boundary extensions.geometry(MultiPolygon, 4326) not null,
  created_at timestamptz not null default pg_catalog.now()
);

create index wards_boundary_gix on public.wards using gist (boundary);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  category_id text not null references public.categories (id),
  ward_id uuid references public.wards (id) on delete set null,
  title text not null check (char_length(pg_catalog.btrim(title)) between 5 and 120),
  description text not null check (char_length(pg_catalog.btrim(description)) between 10 and 5000),
  location extensions.geometry(Point, 4326) not null,
  photo_path text check (photo_path is null or char_length(photo_path) <= 500),
  status public.complaint_status not null default 'open',
  moderation_status public.moderation_status not null default 'pending',
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint complaint_location_coordinates_valid check (
    extensions.st_x(location) between -180 and 180
    and extensions.st_y(location) between -90 and 90
  ),
  constraint rejected_complaint_moderation_consistent check (
    (status = 'rejected') = (moderation_status = 'rejected')
  )
);

create index complaints_category_idx on public.complaints (category_id);
create index complaints_ward_idx on public.complaints (ward_id);
create index complaints_status_idx on public.complaints (status);
create index complaints_created_at_idx on public.complaints (created_at desc);
create index complaints_location_gix on public.complaints using gist (location);

create view public.my_complaints
with (security_barrier = true)
as
select
  c.id,
  c.category_id,
  category.name as category_name,
  c.ward_id,
  ward.name as ward_name,
  c.title,
  c.description,
  extensions.st_asgeojson(c.location)::jsonb as location_geojson,
  c.photo_path,
  c.status,
  c.moderation_status,
  c.created_at,
  c.updated_at
from public.complaints c
join public.categories category on category.id = c.category_id
left join public.wards ward on ward.id = c.ward_id
where c.user_id = (select auth.uid());

create view public.complaint_feed
with (security_invoker = true, security_barrier = true)
as
select
  c.id,
  c.category_id,
  category.name as category_name,
  c.ward_id,
  ward.name as ward_name,
  c.title,
  c.description,
  c.title || ' ' || c.description as search_text,
  extensions.st_asgeojson(c.location)::jsonb as location_geojson,
  c.photo_path,
  c.status,
  c.moderation_status,
  c.created_at,
  c.updated_at
from public.complaints c
join public.categories category on category.id = c.category_id
left join public.wards ward on ward.id = c.ward_id;

create table public.status_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  status public.complaint_status not null,
  note text check (note is null or char_length(note) <= 500),
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now()
);

create index status_updates_complaint_idx
  on public.status_updates (complaint_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason public.report_reason not null,
  details text check (details is null or char_length(details) <= 1000),
  created_at timestamptz not null default pg_catalog.now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  unique (complaint_id, reporter_id)
);

create index reports_complaint_idx on public.reports (complaint_id);

create function public.is_admin()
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
      and role = 'admin'
  );
$$;

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    pg_catalog.left(
      coalesce(
        nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'name'), ''),
        'Resident'
      ),
      80
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

create function public.confirm_adult()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  confirmed_at timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '28000', message = 'Authentication required.';
  end if;

  update public.profiles
  set adult_confirmed_at = pg_catalog.now()
  where id = (select auth.uid())
  returning adult_confirmed_at into confirmed_at;

  if confirmed_at is null then
    raise exception using errcode = 'P0002', message = 'Profile not found.';
  end if;

  return confirmed_at;
end;
$$;

create function public.hold_complaint_for_review(complaint_uuid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '28000', message = 'Authentication required.';
  end if;

  perform pg_catalog.set_config('app.allow_complaint_hold', 'true', true);

  update public.complaints
  set moderation_status = 'held'
  where id = complaint_uuid
    and user_id = (select auth.uid())
    and moderation_status = 'pending';

  if not found then
    perform pg_catalog.set_config('app.allow_complaint_hold', '', true);
    raise exception using
      errcode = 'P0002',
      message = 'Pending complaint not found for the signed-in user.';
  end if;

  perform pg_catalog.set_config('app.allow_complaint_hold', '', true);
end;
$$;

create function public.set_complaint_ward_and_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_posts integer;
begin
  if tg_op = 'INSERT' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.user_id::text, 0)
    );

    select count(*) into recent_posts
    from public.complaints
    where user_id = new.user_id
      and created_at > pg_catalog.now() - interval '1 hour';

    if recent_posts >= 5 then
      raise exception using
        errcode = 'P0001',
        message = 'Posting rate limit exceeded. Try again later.';
    end if;
  end if;

  select id into new.ward_id
  from public.wards
  where extensions.st_covers(boundary, new.location)
  order by id
  limit 1;

  return new;
end;
$$;

create trigger complaints_set_ward_and_rate_limit
  before insert or update of location on public.complaints
  for each row execute function public.set_complaint_ward_and_rate_limit();

create function public.update_complaint_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger complaints_update_timestamp
  before update on public.complaints
  for each row execute function public.update_complaint_timestamp();

create function public.protect_complaint_workflow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
    and coalesce((select auth.role()), '') <> 'service_role'
    and not (select public.is_admin())
    and (
      old.status is distinct from new.status
      or (
        old.moderation_status is distinct from new.moderation_status
        and not (
          old.user_id = (select auth.uid())
          and old.status = new.status
          and old.moderation_status = 'pending'
          and new.moderation_status = 'held'
          and pg_catalog.current_setting(
            'app.allow_complaint_hold',
            true
          ) = 'true'
        )
      )
    )
  then
    raise exception using
      errcode = '42501',
      message = 'Only admins can change complaint status or moderation.';
  end if;
  return new;
end;
$$;

create trigger complaints_protect_workflow
  before update of status, moderation_status on public.complaints
  for each row execute function public.protect_complaint_workflow();

create function public.record_complaint_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    insert into public.status_updates (complaint_id, status, changed_by)
    values (new.id, new.status, (select auth.uid()));
  end if;
  return new;
end;
$$;

create trigger complaints_record_status
  after insert or update of status on public.complaints
  for each row execute function public.record_complaint_status();

create function public.record_report_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reviewed_at is distinct from old.reviewed_at then
    new.reviewed_by := (select auth.uid());
  end if;
  return new;
end;
$$;

create trigger reports_record_review
  before update of reviewed_at on public.reports
  for each row execute function public.record_report_review();

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.categories enable row level security;
alter table public.wards enable row level security;
alter table public.complaints enable row level security;
alter table public.status_updates enable row level security;
alter table public.reports enable row level security;

create policy "Profiles are visible to their owner or admins"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "Residents can update their display name"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Categories are publicly readable"
  on public.categories for select to anon, authenticated using (true);
create policy "Admins manage categories"
  on public.categories for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Departments are publicly readable"
  on public.departments for select to anon, authenticated using (true);
create policy "Admins manage departments"
  on public.departments for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Ward boundaries are publicly readable"
  on public.wards for select to anon, authenticated using (true);
create policy "Admins manage ward boundaries"
  on public.wards for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Approved complaints and own complaints are visible"
  on public.complaints for select to anon, authenticated
  using (
    moderation_status = 'approved'
    or user_id = (select auth.uid())
    or (select public.is_admin())
  );
create policy "Adults can submit complaints for review"
  on public.complaints for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'open'
    and moderation_status = 'pending'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid())
        and adult_confirmed_at is not null
    )
    and exists (
      select 1 from public.categories
      where id = category_id and is_active
    )
  );
create policy "Owners can edit their unapproved complaints"
  on public.complaints for update to authenticated
  using (
    user_id = (select auth.uid())
    and moderation_status in ('pending', 'held')
  )
  with check (
    user_id = (select auth.uid())
    and moderation_status in ('pending', 'held')
  );
create policy "Admins manage complaints"
  on public.complaints for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Owners can delete their unapproved complaints"
  on public.complaints for delete to authenticated
  using (
    user_id = (select auth.uid())
    and moderation_status in ('pending', 'held')
  );

create policy "Visible complaint status history is readable"
  on public.status_updates for select to anon, authenticated
  using (
    exists (
      select 1 from public.complaints
      where id = complaint_id
    )
  );

create policy "Reporters and admins can read reports"
  on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
create policy "Residents can report approved complaints once"
  on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1 from public.complaints
      where id = complaint_id and moderation_status = 'approved'
    )
  );
create policy "Admins manage reports"
  on public.reports for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

revoke all on table public.profiles, public.departments, public.categories,
  public.wards, public.complaints, public.status_updates, public.reports
  from public, anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

grant select on table public.departments, public.categories, public.wards
  to anon, authenticated;
grant insert, update, delete on table public.departments, public.categories,
  public.wards to authenticated;

grant select (
  id, category_id, ward_id, title, description, location, photo_path,
  status, moderation_status, created_at, updated_at
) on public.complaints to anon, authenticated;
revoke all on public.my_complaints from public, anon, authenticated;
grant select on public.my_complaints to authenticated;
revoke all on public.complaint_feed from public, anon, authenticated;
grant select on public.complaint_feed to anon, authenticated;
grant insert (category_id, title, description, location, photo_path)
  on public.complaints to authenticated;
grant update (category_id, title, description, location, photo_path)
  on public.complaints to authenticated;
grant update (status, moderation_status)
  on public.complaints to authenticated;
grant delete on public.complaints to authenticated;

grant select (id, complaint_id, status, note, created_at)
  on public.status_updates to anon, authenticated;

grant select (id, complaint_id, reason, details, created_at, reviewed_at)
  on public.reports to authenticated;
grant insert (complaint_id, reason, details) on public.reports to authenticated;
grant update (reviewed_at), delete on public.reports to authenticated;

revoke all on function public.is_admin() from public;
revoke all on function public.create_profile_for_new_user() from public;
revoke all on function public.confirm_adult() from public;
revoke all on function public.hold_complaint_for_review(uuid) from public;
revoke all on function public.set_complaint_ward_and_rate_limit() from public;
revoke all on function public.update_complaint_timestamp() from public;
revoke all on function public.protect_complaint_workflow() from public;
revoke all on function public.record_complaint_status() from public;
revoke all on function public.record_report_review() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.confirm_adult() to authenticated;
grant execute on function public.hold_complaint_for_review(uuid) to authenticated;
grant all on table public.profiles, public.departments, public.categories,
  public.wards, public.complaints, public.status_updates, public.reports
  to service_role;

insert into storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
values (
  'complaint-photos',
  'complaint-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Residents upload photos to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'complaint-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Residents and public can read complaint photos"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'complaint-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.complaints
        where photo_path = name
          and moderation_status = 'approved'
      )
      or (select public.is_admin())
    )
  );
create policy "Residents remove unreferenced complaint photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'complaint-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1
      from public.complaints
      where photo_path = name
    )
  );
