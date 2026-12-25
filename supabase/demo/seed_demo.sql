-- Synthetic LOCAL PRESENTATION dataset for NammaNagara.
-- DO NOT run this file against production Supabase.
-- All IDs use the de000000-/de100000-/de200000- valid RFC 4122 v4 prefixes and
-- @example.test addresses so demo records stay clearly separate from real data.

begin;

-- 1. Synthetic demo accounts (Google-only UI remains unchanged; these exist
--    solely for local presentation/testing against isolated Supabase).
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, reauthentication_token, phone_change, phone_change_token,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  (
    'de000000-0000-4000-8000-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'demo.resident1@example.test',
    extensions.crypt('DemoLocalOnly#2026', extensions.gen_salt('bf')),
    pg_catalog.now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"Demo Resident 1"}',
    pg_catalog.now(), pg_catalog.now()
  ),
  (
    'de000000-0000-4000-8000-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'demo.resident2@example.test',
    extensions.crypt('DemoLocalOnly#2026', extensions.gen_salt('bf')),
    pg_catalog.now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"Demo Resident 2"}',
    pg_catalog.now(), pg_catalog.now()
  ),
  (
    'de000000-0000-4000-8000-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'demo.resident3@example.test',
    extensions.crypt('DemoLocalOnly#2026', extensions.gen_salt('bf')),
    pg_catalog.now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"Demo Resident 3"}',
    pg_catalog.now(), pg_catalog.now()
  ),
  (
    'de000000-0000-4000-8000-000000000099',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'demo.admin@example.test',
    extensions.crypt('DemoLocalOnly#2026', extensions.gen_salt('bf')),
    pg_catalog.now(),
    '', '', '', '', '', '', '', '',
    '{"provider":"email","providers":["email"]}',
    '{"name":"Demo Admin"}',
    pg_catalog.now(), pg_catalog.now()
  )
on conflict (id) do nothing;

update public.profiles
set adult_confirmed_at = coalesce(adult_confirmed_at, pg_catalog.now())
where id in (
  'de000000-0000-4000-8000-000000000001',
  'de000000-0000-4000-8000-000000000002',
  'de000000-0000-4000-8000-000000000003',
  'de000000-0000-4000-8000-000000000099'
);

update public.profiles
set role = 'admin', display_name = 'Demo Admin'
where id = 'de000000-0000-4000-8000-000000000099';

-- 2. Synthetic bounding-box wards (clearly labeled Demo, not official BBMP GIS boundaries).
insert into public.wards (id, name, official_code, boundary) values
  (
    'de100000-0000-4000-8000-000000000001',
    'Demo Ward - Indiranagar',
    'DEMO-IND',
    extensions.st_geomfromtext('MULTIPOLYGON(((77.628 12.962, 77.656 12.962, 77.656 12.988, 77.628 12.988, 77.628 12.962)))', 4326)
  ),
  (
    'de100000-0000-4000-8000-000000000002',
    'Demo Ward - Koramangala',
    'DEMO-KOR',
    extensions.st_geomfromtext('MULTIPOLYGON(((77.608 12.922, 77.640 12.922, 77.640 12.948, 77.608 12.948, 77.608 12.922)))', 4326)
  ),
  (
    'de100000-0000-4000-8000-000000000003',
    'Demo Ward - Jayanagar',
    'DEMO-JAY',
    extensions.st_geomfromtext('MULTIPOLYGON(((77.570 12.912, 77.600 12.912, 77.600 12.942, 77.570 12.942, 77.570 12.912)))', 4326)
  ),
  (
    'de100000-0000-4000-8000-000000000004',
    'Demo Ward - Malleswaram',
    'DEMO-MAL',
    extensions.st_geomfromtext('MULTIPOLYGON(((77.556 12.990, 77.584 12.990, 77.584 13.018, 77.556 13.018, 77.556 12.990)))', 4326)
  )
on conflict (official_code) do nothing;

-- 3. Synthetic Bengaluru complaints (max 5 per resident to honor the real hourly trigger).
insert into public.complaints (id, user_id, category_id, title, description, location, created_at) values
  -- Resident 1 (5 complaints)
  (
    'de200000-0000-4000-8000-000000000001', 'de000000-0000-4000-8000-000000000001', 'roads',
    'Deep pothole on 100 Feet Road near CMH junction',
    'Large water-filled pothole in the left lane close to the pedestrian crossing in Indiranagar. Two-wheelers swerve abruptly during evening peak traffic.',
    extensions.st_geomfromtext('POINT(77.6408 12.9784)', 4326),
    pg_catalog.now() - interval '6 days'
  ),
  (
    'de200000-0000-4000-8000-000000000002', 'de000000-0000-4000-8000-000000000001', 'drainage',
    'Blocked stormwater drain near Sony World signal',
    'Silt and fallen leaves have choked the roadside drain grate on 80 Feet Road, causing ankle-deep waterlogging even after brief evening showers.',
    extensions.st_geomfromtext('POINT(77.6245 12.9362)', 4326),
    pg_catalog.now() - interval '5 days'
  ),
  (
    'de200000-0000-4000-8000-000000000003', 'de000000-0000-4000-8000-000000000001', 'streetlights',
    'Row of streetlights out along 4th Block park path',
    'Six consecutive LED lamp posts along the Jayanagar 4th Block walking perimeter have been dark since last week, reducing visibility after 6:30 PM.',
    extensions.st_geomfromtext('POINT(77.5835 12.9255)', 4326),
    pg_catalog.now() - interval '4 days'
  ),
  (
    'de200000-0000-4000-8000-000000000004', 'de000000-0000-4000-8000-000000000001', 'garbage',
    'Uncollected waste heap behind 8th Cross market',
    'Mixed wet and dry garbage bags have piled up beside the corner collection point in Malleswaram for three mornings in a row.',
    extensions.st_geomfromtext('POINT(77.5712 13.0031)', 4326),
    pg_catalog.now() - interval '3 days'
  ),
  (
    'de200000-0000-4000-8000-000000000005', 'de000000-0000-4000-8000-000000000001', 'water_leaks',
    'Continuous water pipe leak near 12th Main corner',
    'Clean water has been seeping out of a cracked footpath joint near the bus stop since early morning, flooding the curb and wasting supply.',
    extensions.st_geomfromtext('POINT(77.6382 12.9710)', 4326),
    pg_catalog.now() - interval '2 days'
  ),
  -- Resident 2 (5 complaints)
  (
    'de200000-0000-4000-8000-000000000006', 'de000000-0000-4000-8000-000000000002', 'roads',
    'Uneven footpath slabs outside metro feeder stop',
    'Loose and tilted concrete slabs along the Indiranagar walkway pose a tripping hazard for commuters and senior citizens.',
    extensions.st_geomfromtext('POINT(77.6440 12.9756)', 4326),
    pg_catalog.now() - interval '7 days'
  ),
  (
    'de200000-0000-4000-8000-000000000007', 'de000000-0000-4000-8000-000000000002', 'garbage',
    'Debris dumped beside vacant corner plot on 1st Cross',
    'Construction rubble and plastic sacks were dumped overnight next to the compound wall in Koramangala 3rd Block.',
    extensions.st_geomfromtext('POINT(77.6285 12.9301)', 4326),
    pg_catalog.now() - interval '8 days'
  ),
  (
    'de200000-0000-4000-8000-000000000008', 'de000000-0000-4000-8000-000000000002', 'streetlights',
    'Flickering junction lamp near 11th Main circle',
    'The high-mast lamp at the Jayanagar circle turns off intermittently every few minutes during evening rush hour.',
    extensions.st_geomfromtext('POINT(77.5882 12.9310)', 4326),
    pg_catalog.now() - interval '1 day'
  ),
  (
    'de200000-0000-4000-8000-000000000009', 'de000000-0000-4000-8000-000000000002', 'drainage',
    'Open manhole cover near 15th Cross bus shelter',
    'A shifted concrete cover leaves part of the utility chamber exposed on the side road in Malleswaram. Temporarily marked with a cone.',
    extensions.st_geomfromtext('POINT(77.5688 13.0082)', 4326),
    pg_catalog.now() - interval '18 hours'
  ),
  (
    'de200000-0000-4000-8000-000000000010', 'de000000-0000-4000-8000-000000000002', 'water_leaks',
    'Slow valve leak near community library lane',
    'A small leak at the roadside water valve keeps the edge of the tarmac damp throughout the day in Koramangala.',
    extensions.st_geomfromtext('POINT(77.6194 12.9395)', 4326),
    pg_catalog.now() - interval '10 days'
  ),
  -- Resident 3 (3 complaints: 2 pending + 1 held for Admin Review Queue demo)
  (
    'de200000-0000-4000-8000-000000000011', 'de000000-0000-4000-8000-000000000003', 'roads',
    'Cracked speed breaker near Sampige Road turn',
    'One side of the unmarked speed breaker in Malleswaram has chipped away, leaving exposed aggregate and sharp edges.',
    extensions.st_geomfromtext('POINT(77.5724 12.9998)', 4326),
    pg_catalog.now() - interval '3 hours'
  ),
  (
    'de200000-0000-4000-8000-000000000012', 'de000000-0000-4000-8000-000000000003', 'garbage',
    'Overflowing public bin beside Jayanagar shopping lane',
    'The roadside dry-waste bin has been full since yesterday afternoon with litter blowing onto the pavement.',
    extensions.st_geomfromtext('POINT(77.5809 12.9288)', 4326),
    pg_catalog.now() - interval '2 hours'
  ),
  (
    'de200000-0000-4000-8000-000000000013', 'de000000-0000-4000-8000-000000000003', 'drainage',
    'Suspicious water overflow reported near 6th Block lane',
    'Demo held item: resident report awaiting manual review before publication in the public community feed.',
    extensions.st_geomfromtext('POINT(77.6211 12.9340)', 4326),
    pg_catalog.now() - interval '1 hour'
  )
on conflict (id) do nothing;

-- 4. Publish the 10 approved complaints with varied statuses and realistic history.
update public.complaints set moderation_status = 'approved', status = 'open'
where id in ('de200000-0000-4000-8000-000000000001', 'de200000-0000-4000-8000-000000000005', 'de200000-0000-4000-8000-000000000009');

update public.complaints set moderation_status = 'approved', status = 'acknowledged'
where id in ('de200000-0000-4000-8000-000000000002', 'de200000-0000-4000-8000-000000000008');

update public.complaints set moderation_status = 'approved', status = 'in_progress'
where id in ('de200000-0000-4000-8000-000000000003', 'de200000-0000-4000-8000-000000000004', 'de200000-0000-4000-8000-000000000006');

update public.complaints set moderation_status = 'approved', status = 'resolved'
where id in ('de200000-0000-4000-8000-000000000007', 'de200000-0000-4000-8000-000000000010');

update public.complaints set moderation_status = 'held'
where id = 'de200000-0000-4000-8000-000000000013';

-- Seed rich timeline notes (idempotent via fixed UUIDs).
insert into public.status_updates (id, complaint_id, status, note, changed_by, created_at) values
  ('de300000-0000-4000-8000-000000000001', 'de200000-0000-4000-8000-000000000002', 'open', 'Demo report published after moderation.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '4 days'),
  ('de300000-0000-4000-8000-000000000002', 'de200000-0000-4000-8000-000000000002', 'acknowledged', 'Demo update: drain silt clearing noted by resident observers.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '2 days'),
  ('de300000-0000-4000-8000-000000000003', 'de200000-0000-4000-8000-000000000003', 'acknowledged', 'Demo update: dark stretch confirmed across six poles.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '3 days'),
  ('de300000-0000-4000-8000-000000000004', 'de200000-0000-4000-8000-000000000003', 'in_progress', 'Demo update: repair crew observed inspecting feeder cable.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '1 day'),
  ('de300000-0000-4000-8000-000000000005', 'de200000-0000-4000-8000-000000000007', 'in_progress', 'Demo update: rubble clearing requested by neighbourhood volunteers.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '5 days'),
  ('de300000-0000-4000-8000-000000000006', 'de200000-0000-4000-8000-000000000007', 'resolved', 'Demo update: debris removed and corner plot swept clean.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '1 day'),
  ('de300000-0000-4000-8000-000000000007', 'de200000-0000-4000-8000-000000000010', 'resolved', 'Demo update: valve gasket replaced and leak stopped.', 'de000000-0000-4000-8000-000000000099', pg_catalog.now() - interval '2 days')
on conflict (id) do nothing;

-- 5. One open resident report flag for the Admin Community Flags tab demo.
insert into public.reports (id, complaint_id, reporter_id, reason, details, created_at) values
  (
    'de400000-0000-4000-8000-000000000001',
    'de200000-0000-4000-8000-000000000006',
    'de000000-0000-4000-8000-000000000001',
    'inaccurate',
    'Demo flag: pin appears slightly east of the metro feeder stop walkway.',
    pg_catalog.now() - interval '6 hours'
  )
on conflict (id) do nothing;

commit;
