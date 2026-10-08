create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  purpose text not null check (purpose in ('study', 'work', 'presentation', 'casual', 'custom')),
  custom_purpose text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  duration_minutes smallint not null
    check (duration_minutes in (30, 60, 90, 120, 150, 180, 210)),
  transport_mode text not null check (transport_mode in ('public_transport', 'walking', 'driving', 'cycling')),
  max_travel_minutes smallint check (max_travel_minutes between 1 and 360),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  status text not null default 'collecting_responses'
    check (status in ('collecting_responses', 'recommendations_ready', 'voting', 'finalized', 'cancelled')),
  organizer_token_hash text not null,
  final_candidate_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check ((purpose = 'custom') = (custom_purpose is not null))
);

create index meetings_status_created_idx on public.meetings (status, created_at desc);

create table public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  organizer boolean not null default false,
  invite_token_hash text not null unique,
  status text not null default 'invited' check (status in ('invited', 'responded')),
  approximate_latitude double precision check (approximate_latitude between -90 and 90),
  approximate_longitude double precision check (approximate_longitude between -180 and 180),
  transport_mode text check (transport_mode in ('public_transport', 'walking', 'driving', 'cycling')),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, meeting_id),
  check (
    (status = 'invited' and approximate_latitude is null and approximate_longitude is null)
    or
    (status = 'responded' and approximate_latitude is not null and approximate_longitude is not null)
  ),
  check (status = 'invited' or transport_mode is not null)
);

create index meeting_participants_meeting_idx
  on public.meeting_participants (meeting_id, created_at);

create table public.meeting_candidates (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  venue_osm_type text not null check (venue_osm_type in ('node', 'way', 'relation')),
  venue_osm_id bigint not null,
  venue jsonb not null check (jsonb_typeof(venue) = 'object'),
  rank smallint not null check (rank > 0),
  fairness_score double precision not null check (fairness_score between 0 and 100),
  average_travel_minutes double precision not null check (average_travel_minutes >= 0),
  longest_travel_minutes double precision not null check (longest_travel_minutes >= 0),
  travel_by_member jsonb not null,
  created_at timestamptz not null default now(),
  unique (meeting_id, venue_osm_type, venue_osm_id),
  unique (meeting_id, rank),
  unique (id, meeting_id)
);

create index meeting_candidates_rank_idx on public.meeting_candidates (meeting_id, rank);

alter table public.meetings
  add constraint meetings_final_candidate_same_meeting_fk
  foreign key (final_candidate_id, id)
  references public.meeting_candidates (id, meeting_id)
  deferrable initially deferred;

create table public.meeting_votes (
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  participant_id uuid not null,
  candidate_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (meeting_id, participant_id),
  foreign key (participant_id, meeting_id)
    references public.meeting_participants (id, meeting_id) on delete cascade,
  foreign key (candidate_id, meeting_id)
    references public.meeting_candidates (id, meeting_id) on delete cascade
);

create index meeting_votes_candidate_idx on public.meeting_votes (candidate_id);

alter table public.meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_candidates enable row level security;
alter table public.meeting_votes enable row level security;

revoke all on public.meetings, public.meeting_participants,
  public.meeting_candidates, public.meeting_votes from public, anon, authenticated;
grant all on public.meetings, public.meeting_participants,
  public.meeting_candidates, public.meeting_votes to service_role;

create function public.safe_osm_properties(p_row jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select
    coalesce(
      p_row - array[
        'way', 'tags', 'addr:housename', 'addr:housenumber', 'addr:interpolation',
        'address', 'email', 'phone', 'contact:address', 'contact:email',
        'contact:phone', 'contact:mobile', 'contact:website'
      ]::text[],
      '{}'::jsonb
    )
    ||
    coalesce(
      (
        select jsonb_object_agg(tag.key, tag.value)
        from jsonb_each(
          case
            when jsonb_typeof(p_row->'tags') = 'object' then p_row->'tags'
            else '{}'::jsonb
          end
        ) as tag
        where tag.key !~ '^addr:'
          and tag.key !~ '^contact:(address|email|phone|mobile)'
          and tag.key not in ('email', 'phone', 'mobile')
      ),
      '{}'::jsonb
    );
$$;

create function public.osm_map_features(
  p_min_longitude double precision,
  p_min_latitude double precision,
  p_max_longitude double precision,
  p_max_latitude double precision,
  p_limit integer default 1500
) returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_srid integer;
  v_tolerance double precision;
  v_features jsonb;
begin
  select srid into v_srid
  from (
    (select extensions.st_srid(way) as srid from public.planet_osm_point limit 1)
    union all
    (select extensions.st_srid(way) from public.planet_osm_line limit 1)
    union all
    (select extensions.st_srid(way) from public.planet_osm_roads limit 1)
    union all
    (select extensions.st_srid(way) from public.planet_osm_polygon limit 1)
  ) as source_srid
  limit 1;

  if v_srid is null then
    return jsonb_build_object('type', 'FeatureCollection', 'features', '[]'::jsonb);
  end if;
  v_tolerance := case when v_srid = 4326 then 0.00015 else 25 end;

  with bounds as (
    select extensions.st_transform(
      extensions.st_makeenvelope(
        p_min_longitude, p_min_latitude, p_max_longitude, p_max_latitude, 4326
      ),
      v_srid
    ) as geom
  ), source_features as (
    select 'node'::text as osm_type, p.osm_id, p.way, to_jsonb(p) as row_data,
      'point'::text as feature_type
    from public.planet_osm_point as p, bounds
    where p.way OPERATOR(extensions.&&) bounds.geom
    union all
    select case when l.osm_id < 0 then 'relation' else 'way' end,
      l.osm_id, l.way, to_jsonb(l), 'line'
    from public.planet_osm_line as l, bounds
    where l.way OPERATOR(extensions.&&) bounds.geom
    union all
    select case when r.osm_id < 0 then 'relation' else 'way' end,
      r.osm_id, r.way, to_jsonb(r), 'road'
    from public.planet_osm_roads as r, bounds
    where r.way OPERATOR(extensions.&&) bounds.geom
    union all
    select case when p.osm_id < 0 then 'relation' else 'way' end,
      p.osm_id, p.way, to_jsonb(p), 'polygon'
    from public.planet_osm_polygon as p, bounds
    where p.way OPERATOR(extensions.&&) bounds.geom
  ), limited_features as (
    select source_features.*
    from source_features
    order by osm_type, osm_id, feature_type
    limit least(greatest(p_limit, 1), 1500)
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'type', 'Feature',
        'id', feature_type || '/' || osm_id::text,
        'geometry', extensions.st_asgeojson(
          extensions.st_transform(
            extensions.st_simplifypreservetopology(way, v_tolerance),
            4326
          ),
          6
        )::jsonb,
        'properties',
        public.safe_osm_properties(row_data)
          || jsonb_build_object(
            'osmType', osm_type,
            'osmId', osm_id,
            'featureType', feature_type
          )
      )
    ),
    '[]'::jsonb
  )
  into v_features
  from limited_features;

  return jsonb_build_object('type', 'FeatureCollection', 'features', v_features);
end;
$$;

create function public.nearby_osm_venues(
  p_center_latitude double precision,
  p_center_longitude double precision,
  p_min_latitude double precision,
  p_max_latitude double precision,
  p_min_longitude double precision,
  p_max_longitude double precision,
  p_limit integer default 200
) returns setof jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_srid integer;
begin
  select srid into v_srid
  from (
    (select extensions.st_srid(way) as srid from public.planet_osm_point limit 1)
    union all
    (select extensions.st_srid(way) from public.planet_osm_polygon limit 1)
  ) as source_srid
  limit 1;

  if v_srid is null then
    return;
  end if;

  return query
  with bounds as (
    select extensions.st_transform(
      extensions.st_makeenvelope(
        p_min_longitude, p_min_latitude, p_max_longitude, p_max_latitude, 4326
      ),
      v_srid
    ) as geom
  ), source_venues as (
    select 'node'::text as osm_type, p.osm_id, p.way, to_jsonb(p) as row_data
    from public.planet_osm_point as p, bounds
    where p.way OPERATOR(extensions.&&) bounds.geom
    union all
    select case when p.osm_id < 0 then 'relation' else 'way' end,
      p.osm_id, p.way, to_jsonb(p)
    from public.planet_osm_polygon as p, bounds
    where p.way OPERATOR(extensions.&&) bounds.geom
  ), normalized as (
    select
      osm_type,
      osm_id,
      extensions.st_y(
        extensions.st_transform(extensions.st_pointonsurface(way), 4326)
      ) as latitude,
      extensions.st_x(
        extensions.st_transform(extensions.st_pointonsurface(way), 4326)
      ) as longitude,
      public.safe_osm_properties(row_data) as tags,
      row_data->>'name' as name,
      coalesce(
        nullif(row_data->>'amenity', ''),
        nullif(row_data->>'shop', ''),
        nullif(row_data->>'leisure', ''),
        nullif(row_data->>'tourism', ''),
        nullif(row_data->>'historic', ''),
        nullif(row_data->>'craft', '')
      ) as category,
      coalesce(row_data->>'amenity', row_data->'tags'->>'amenity') as amenity,
      coalesce(row_data->>'shop', row_data->'tags'->>'shop') as shop,
      coalesce(row_data->>'leisure', row_data->'tags'->>'leisure') as leisure,
      coalesce(row_data->>'tourism', row_data->'tags'->>'tourism') as tourism,
      coalesce(row_data->>'historic', row_data->'tags'->>'historic') as historic,
      coalesce(row_data->>'craft', row_data->'tags'->>'craft') as craft,
      coalesce(row_data->>'wheelchair', row_data->'tags'->>'wheelchair') as wheelchair,
      coalesce(row_data->>'opening_hours', row_data->'tags'->>'opening_hours') as opening_hours,
      coalesce(row_data->>'fee', row_data->'tags'->>'fee') as fee,
      coalesce(row_data->>'charge', row_data->'tags'->>'charge') as charge,
      coalesce(row_data->>'price_range', row_data->'tags'->>'price_range') as price_range
    from source_venues
  ), venues as (
    select *,
      case
        when amenity in ('cafe', 'coffee_shop') or shop = 'coffee' then 'coffee'
        when amenity in ('restaurant', 'fast_food', 'food_court', 'ice_cream')
          or shop in ('bakery', 'deli', 'confectionery') then 'food'
        when leisure is not null or tourism is not null or historic is not null
          or craft is not null then 'activities'
        else 'other'
      end as activity_category
    from normalized
    where name is not null
      and (
        amenity is not null or shop is not null or leisure is not null
        or tourism is not null or historic is not null or craft is not null
      )
  )
  select jsonb_build_object(
    'osmType', osm_type,
    'osmId', osm_id,
    'name', name,
    'category', category,
    'activityCategory', activity_category,
    'location', jsonb_build_object('latitude', latitude, 'longitude', longitude),
    'wheelchairAccessible', case
      when wheelchair in ('yes', 'designated') then true
      when wheelchair = 'no' then false
      else null
    end,
    'budgetFriendly', case
      when fee in ('no', 'free') or charge in ('no', 'free') or price_range in ('$', '1') then true
      else null
    end,
    'openingHours', opening_hours,
    'tags', tags - array[
      'osm_type', 'osm_id', 'activityCategory'
    ]::text[]
  )
  from venues
  where latitude between p_min_latitude and p_max_latitude
    and longitude between p_min_longitude and p_max_longitude
  order by power(latitude - p_center_latitude, 2)
    + power(
        (longitude - p_center_longitude) * cos(radians(p_center_latitude)),
        2
      )
  limit least(greatest(p_limit, 1), 1000);
end;
$$;

create function public.create_meeting_with_participants(
  p_meeting jsonb,
  p_participants jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meeting_id uuid := (p_meeting->>'id')::uuid;
  v_participant jsonb;
begin
  if jsonb_typeof(p_participants) <> 'array'
    or jsonb_array_length(p_participants) = 0
    or jsonb_array_length(p_participants) > 30 then
    raise exception 'A meeting must have between one and 30 participants';
  end if;

  insert into public.meetings (
    id, title, purpose, custom_purpose, starts_at, ends_at, duration_minutes,
    transport_mode, max_travel_minutes, preferences, organizer_token_hash
  ) values (
    v_meeting_id,
    p_meeting->>'title',
    p_meeting->>'purpose',
    p_meeting->>'custom_purpose',
    (p_meeting->>'starts_at')::timestamptz,
    (p_meeting->>'ends_at')::timestamptz,
    (p_meeting->>'duration_minutes')::smallint,
    p_meeting->>'transport_mode',
    nullif(p_meeting->>'max_travel_minutes', '')::smallint,
    coalesce(p_meeting->'preferences', '{}'::jsonb),
    p_meeting->>'organizer_token_hash'
  );

  for v_participant in select value from jsonb_array_elements(p_participants)
  loop
    insert into public.meeting_participants (
      id, meeting_id, display_name, organizer, invite_token_hash, transport_mode
    ) values (
      (v_participant->>'id')::uuid,
      v_meeting_id,
      v_participant->>'display_name',
      coalesce((v_participant->>'organizer')::boolean, false),
      v_participant->>'invite_token_hash',
      v_participant->>'transport_mode'
    );
  end loop;

  return v_meeting_id;
end;
$$;

create function public.replace_meeting_candidates(
  p_meeting_id uuid,
  p_candidates jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_candidate jsonb;
  v_meeting_status text;
begin
  select meetings.status into v_meeting_status
  from public.meetings
  where meetings.id = p_meeting_id
  for update;

  if not found or v_meeting_status in ('finalized', 'cancelled') then
    raise exception 'Meeting cannot accept recommendations';
  end if;

  if jsonb_typeof(p_candidates) <> 'array' or jsonb_array_length(p_candidates) = 0 then
    raise exception 'At least one recommendation is required';
  end if;

  delete from public.meeting_votes where meeting_id = p_meeting_id;
  delete from public.meeting_candidates where meeting_id = p_meeting_id;

  for v_candidate in select value from jsonb_array_elements(p_candidates)
  loop
    insert into public.meeting_candidates (
      id, meeting_id, venue_osm_type, venue_osm_id, venue, rank, fairness_score,
      average_travel_minutes, longest_travel_minutes, travel_by_member
    ) values (
      (v_candidate->>'id')::uuid,
      p_meeting_id,
      v_candidate->>'venue_osm_type',
      (v_candidate->>'venue_osm_id')::bigint,
      v_candidate->'venue',
      (v_candidate->>'rank')::smallint,
      (v_candidate->>'fairness_score')::double precision,
      (v_candidate->>'average_travel_minutes')::double precision,
      (v_candidate->>'longest_travel_minutes')::double precision,
      v_candidate->'travel_by_member'
    );
  end loop;

  update public.meetings
    set status = 'recommendations_ready', updated_at = now()
    where id = p_meeting_id;
end;
$$;

create function public.add_meeting_participants(
  p_meeting_id uuid,
  p_participants jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_participant jsonb;
  v_meeting_status text;
  v_transport_mode text;
begin
  select meetings.status, meetings.transport_mode
    into v_meeting_status, v_transport_mode
    from public.meetings
    where meetings.id = p_meeting_id
    for update;

  if not found or v_meeting_status <> 'collecting_responses' then
    raise exception 'Meeting is not accepting new invitations';
  end if;
  if jsonb_typeof(p_participants) <> 'array' or jsonb_array_length(p_participants) = 0 then
    raise exception 'At least one participant is required';
  end if;
  if (
    select count(*) from public.meeting_participants
    where meeting_id = p_meeting_id
  ) + jsonb_array_length(p_participants) > 30 then
    raise exception 'A meeting cannot have more than 30 participants';
  end if;

  for v_participant in select value from jsonb_array_elements(p_participants)
  loop
    insert into public.meeting_participants (
      id, meeting_id, display_name, organizer, invite_token_hash, transport_mode
    ) values (
      (v_participant->>'id')::uuid,
      p_meeting_id,
      v_participant->>'display_name',
      false,
      v_participant->>'invite_token_hash',
      v_transport_mode
    );
  end loop;
end;
$$;

create function public.submit_meeting_response(
  p_meeting_id uuid,
  p_participant_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_transport_mode text,
  p_preferences jsonb
) returns table (
  id uuid,
  display_name text,
  status text,
  transport_mode text,
  preferences jsonb,
  responded_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meeting_status text;
begin
  -- Serialize responses with voting, recommendation replacement, and finalization.
  select meetings.status into v_meeting_status
  from public.meetings
  where meetings.id = p_meeting_id
  for update;

  if not found then
    raise exception 'Meeting not found';
  end if;
  if v_meeting_status in ('finalized', 'cancelled') then
    raise exception 'Meeting is no longer accepting responses';
  end if;

  return query
  update public.meeting_participants
    set status = 'responded',
        approximate_latitude = p_latitude,
        approximate_longitude = p_longitude,
        transport_mode = p_transport_mode,
        preferences = p_preferences,
        responded_at = now()
    where meeting_participants.id = p_participant_id
      and meeting_participants.meeting_id = p_meeting_id
    returning meeting_participants.id, meeting_participants.display_name,
      meeting_participants.status, meeting_participants.transport_mode,
      meeting_participants.preferences, meeting_participants.responded_at;

  if not found then
    raise exception 'Participant not found';
  end if;

  if v_meeting_status in ('recommendations_ready', 'voting') then
    delete from public.meeting_votes where meeting_id = p_meeting_id;
    delete from public.meeting_candidates where meeting_id = p_meeting_id;
    update public.meetings
      set status = 'collecting_responses', updated_at = now()
      where meetings.id = p_meeting_id;
  end if;
end;
$$;

create function public.cast_meeting_vote(
  p_meeting_id uuid,
  p_participant_id uuid,
  p_candidate_id uuid
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meeting_status text;
begin
  select meetings.status into v_meeting_status
  from public.meetings
  where meetings.id = p_meeting_id
  for update;

  if not found or v_meeting_status not in ('recommendations_ready', 'voting') then
    raise exception 'Meeting is not accepting votes';
  end if;

  if not exists (
    select 1 from public.meeting_candidates
    where id = p_candidate_id and meeting_id = p_meeting_id
  ) then
    raise exception 'Candidate does not belong to this meeting';
  end if;

  if not exists (
    select 1 from public.meeting_participants
    where id = p_participant_id and meeting_id = p_meeting_id and status = 'responded'
  ) then
    raise exception 'Participant has not responded';
  end if;

  insert into public.meeting_votes (meeting_id, participant_id, candidate_id)
    values (p_meeting_id, p_participant_id, p_candidate_id)
  on conflict (meeting_id, participant_id)
    do update set candidate_id = excluded.candidate_id, created_at = now();

  update public.meetings
    set status = 'voting', updated_at = now()
    where id = p_meeting_id;
end;
$$;

create function public.finalize_meeting(
  p_meeting_id uuid,
  p_candidate_id uuid
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meeting_status text;
begin
  select meetings.status into v_meeting_status
  from public.meetings
  where meetings.id = p_meeting_id
  for update;

  if not found or v_meeting_status not in ('recommendations_ready', 'voting') then
    raise exception 'Meeting cannot be finalized';
  end if;

  if not exists (
    select 1 from public.meeting_candidates
    where id = p_candidate_id and meeting_id = p_meeting_id
  ) then
    raise exception 'Candidate does not belong to this meeting';
  end if;

  update public.meetings
    set status = 'finalized', final_candidate_id = p_candidate_id, updated_at = now()
    where id = p_meeting_id
      and status in ('recommendations_ready', 'voting');

  if not found then
    raise exception 'Meeting cannot be finalized';
  end if;
end;
$$;

revoke all on function public.create_meeting_with_participants(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.replace_meeting_candidates(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.add_meeting_participants(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.submit_meeting_response(uuid, uuid, double precision, double precision, text, jsonb) from public, anon, authenticated;
revoke all on function public.cast_meeting_vote(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.finalize_meeting(uuid, uuid) from public, anon, authenticated;
revoke all on function public.safe_osm_properties(jsonb) from public, anon, authenticated;
revoke all on function public.osm_map_features(double precision, double precision, double precision, double precision, integer) from public, anon, authenticated;
revoke all on function public.nearby_osm_venues(double precision, double precision, double precision, double precision, double precision, double precision, integer) from public, anon, authenticated;
grant execute on function public.create_meeting_with_participants(jsonb, jsonb) to service_role;
grant execute on function public.replace_meeting_candidates(uuid, jsonb) to service_role;
grant execute on function public.add_meeting_participants(uuid, jsonb) to service_role;
grant execute on function public.submit_meeting_response(uuid, uuid, double precision, double precision, text, jsonb) to service_role;
grant execute on function public.cast_meeting_vote(uuid, uuid, uuid) to service_role;
grant execute on function public.finalize_meeting(uuid, uuid) to service_role;
grant execute on function public.safe_osm_properties(jsonb) to service_role;
grant execute on function public.osm_map_features(double precision, double precision, double precision, double precision, integer) to service_role;
grant execute on function public.nearby_osm_venues(double precision, double precision, double precision, double precision, double precision, double precision, integer) to service_role;