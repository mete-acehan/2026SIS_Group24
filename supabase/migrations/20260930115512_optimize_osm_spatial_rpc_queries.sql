create or replace function public.osm_map_features(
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
  v_limit integer := least(greatest(p_limit, 1), 1500);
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
    select 'node'::text as osm_type, candidate.osm_id, candidate.way,
      candidate.row_data,
      'point'::text as feature_type
    from (
      select p.osm_id, p.way, to_jsonb(p) as row_data
      from public.planet_osm_point as p, bounds
      where p.way OPERATOR(extensions.&&) bounds.geom
      order by p.osm_id
      limit v_limit
    ) as candidate
    union all
    select case when candidate.osm_id < 0 then 'relation' else 'way' end,
      candidate.osm_id, candidate.way, candidate.row_data, 'line'
    from (
      select l.osm_id, l.way, to_jsonb(l) as row_data
      from public.planet_osm_line as l, bounds
      where l.way OPERATOR(extensions.&&) bounds.geom
      order by l.osm_id
      limit v_limit
    ) as candidate
    union all
    select case when candidate.osm_id < 0 then 'relation' else 'way' end,
      candidate.osm_id, candidate.way, candidate.row_data, 'road'
    from (
      select r.osm_id, r.way, to_jsonb(r) as row_data
      from public.planet_osm_roads as r, bounds
      where r.way OPERATOR(extensions.&&) bounds.geom
      order by r.osm_id
      limit v_limit
    ) as candidate
    union all
    select case when candidate.osm_id < 0 then 'relation' else 'way' end,
      candidate.osm_id, candidate.way, candidate.row_data, 'polygon'
    from (
      select p.osm_id, p.way, to_jsonb(p) as row_data
      from public.planet_osm_polygon as p, bounds
      where p.way OPERATOR(extensions.&&) bounds.geom
      order by p.osm_id
      limit v_limit
    ) as candidate
  ), limited_features as (
    select source_features.*
    from source_features
    order by osm_type, osm_id, feature_type
    limit v_limit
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

create or replace function public.nearby_osm_venues(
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
      and p.name is not null
      and (
        p.amenity is not null
        or p.shop is not null
        or p.leisure is not null
        or p.tourism is not null
        or p.historic is not null
        or to_jsonb(p.tags)->>'amenity' is not null
        or to_jsonb(p.tags)->>'shop' is not null
        or to_jsonb(p.tags)->>'leisure' is not null
        or to_jsonb(p.tags)->>'tourism' is not null
        or to_jsonb(p.tags)->>'historic' is not null
        or to_jsonb(p.tags)->>'craft' is not null
      )
    union all
    select case when p.osm_id < 0 then 'relation' else 'way' end,
      p.osm_id, p.way, to_jsonb(p)
    from public.planet_osm_polygon as p, bounds
    where p.way OPERATOR(extensions.&&) bounds.geom
      and p.name is not null
      and (
        p.amenity is not null
        or p.shop is not null
        or p.leisure is not null
        or p.tourism is not null
        or p.historic is not null
        or to_jsonb(p.tags)->>'amenity' is not null
        or to_jsonb(p.tags)->>'shop' is not null
        or to_jsonb(p.tags)->>'leisure' is not null
        or to_jsonb(p.tags)->>'tourism' is not null
        or to_jsonb(p.tags)->>'historic' is not null
        or to_jsonb(p.tags)->>'craft' is not null
      )
  ), normalized as (
    select
      osm_type,
      osm_id,
      extensions.st_y(location.geom) as latitude,
      extensions.st_x(location.geom) as longitude,
      public.safe_osm_properties(row_data) as tags,
      row_data->>'name' as name,
      coalesce(
        nullif(row_data->>'amenity', ''),
        nullif(row_data->>'shop', ''),
        nullif(row_data->>'leisure', ''),
        nullif(row_data->>'tourism', ''),
        nullif(row_data->>'historic', ''),
        nullif(row_data->>'craft', ''),
        nullif(row_data->'tags'->>'amenity', ''),
        nullif(row_data->'tags'->>'shop', ''),
        nullif(row_data->'tags'->>'leisure', ''),
        nullif(row_data->'tags'->>'tourism', ''),
        nullif(row_data->'tags'->>'historic', ''),
        nullif(row_data->'tags'->>'craft', '')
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
    cross join lateral (
      select extensions.st_transform(
        extensions.st_pointonsurface(source_venues.way),
        4326
      ) as geom
    ) as location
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