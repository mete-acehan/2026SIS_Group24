alter table public.meetings
  add column availability_starts_at timestamptz,
  add column availability_ends_at timestamptz;

update public.meetings
set availability_starts_at = starts_at,
    availability_ends_at = ends_at;

alter table public.meetings
  alter column availability_starts_at set not null,
  alter column availability_ends_at set not null,
  add constraint meetings_availability_window_check
    check (availability_ends_at > availability_starts_at);

alter table public.meeting_candidates
  add column scheduled_starts_at timestamptz;

update public.meeting_candidates as candidate
set scheduled_starts_at = meeting.starts_at
from public.meetings as meeting
where candidate.meeting_id = meeting.id;

alter table public.meeting_candidates
  alter column scheduled_starts_at set not null,
  drop constraint if exists meeting_candidates_meeting_id_venue_osm_type_venue_osm_id_key,
  add constraint meeting_candidates_venue_time_key
    unique (meeting_id, venue_osm_type, venue_osm_id, scheduled_starts_at);

create table public.meeting_availability (
  meeting_id uuid not null,
  participant_id uuid not null,
  slot_starts_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (meeting_id, participant_id, slot_starts_at),
  foreign key (participant_id, meeting_id)
    references public.meeting_participants (id, meeting_id) on delete cascade
);

create index meeting_availability_slot_idx
  on public.meeting_availability (meeting_id, slot_starts_at, participant_id);

alter table public.meeting_availability enable row level security;
revoke all on public.meeting_availability from public, anon, authenticated;
grant all on public.meeting_availability to service_role;

create or replace function public.create_meeting_with_participants(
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
    id, title, purpose, custom_purpose, starts_at, ends_at,
    availability_starts_at, availability_ends_at, duration_minutes,
    transport_mode, max_travel_minutes, preferences, organizer_token_hash
  ) values (
    v_meeting_id,
    p_meeting->>'title',
    p_meeting->>'purpose',
    p_meeting->>'custom_purpose',
    (p_meeting->>'starts_at')::timestamptz,
    (p_meeting->>'ends_at')::timestamptz,
    (p_meeting->>'availability_starts_at')::timestamptz,
    (p_meeting->>'availability_ends_at')::timestamptz,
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

create or replace function public.replace_meeting_candidates(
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
      average_travel_minutes, longest_travel_minutes, travel_by_member,
      scheduled_starts_at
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
      v_candidate->'travel_by_member',
      (v_candidate->>'scheduled_starts_at')::timestamptz
    );
  end loop;

  update public.meetings
    set status = 'recommendations_ready', updated_at = now()
    where id = p_meeting_id;
end;
$$;

drop function public.submit_meeting_response(
  uuid, uuid, double precision, double precision, text, jsonb
);

create function public.submit_meeting_response(
  p_meeting_id uuid,
  p_participant_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_transport_mode text,
  p_preferences jsonb,
  p_availability timestamptz[]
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
  v_availability_start timestamptz;
  v_availability_end timestamptz;
  v_duration_minutes smallint;
  v_slot timestamptz;
begin
  select meetings.status, meetings.availability_starts_at,
      meetings.availability_ends_at, meetings.duration_minutes
    into v_meeting_status, v_availability_start, v_availability_end,
      v_duration_minutes
    from public.meetings
    where meetings.id = p_meeting_id
    for update;

  if not found then
    raise exception 'Meeting not found';
  end if;
  if v_meeting_status in ('finalized', 'cancelled') then
    raise exception 'Meeting is no longer accepting responses';
  end if;
  if p_availability is null
    or cardinality(p_availability) < 1
    or cardinality(p_availability) > 744 then
    raise exception 'Select between one and 744 availability blocks';
  end if;
  if cardinality(p_availability) <> (
    select count(distinct slot) from unnest(p_availability) as slots(slot)
  ) then
    raise exception 'Availability blocks must be unique';
  end if;

  foreach v_slot in array p_availability
  loop
    if v_slot is null
      or date_part('minute', v_slot) <> 0
      or date_part('second', v_slot) <> 0
      or v_slot < v_availability_start
      or v_slot + interval '1 hour' > v_availability_end then
      raise exception 'Availability blocks must be whole hours within the meeting window';
    end if;
  end loop;

  if not exists (
    select 1 from public.meeting_participants
    where id = p_participant_id and meeting_id = p_meeting_id
  ) then
    raise exception 'Participant not found';
  end if;

  delete from public.meeting_availability
    where meeting_id = p_meeting_id and participant_id = p_participant_id;
  insert into public.meeting_availability (meeting_id, participant_id, slot_starts_at)
    select p_meeting_id, p_participant_id, slot
    from unnest(p_availability) as slots(slot);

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

  if v_meeting_status in ('recommendations_ready', 'voting') then
    delete from public.meeting_votes where meeting_id = p_meeting_id;
    delete from public.meeting_candidates where meeting_id = p_meeting_id;
    update public.meetings
      set status = 'collecting_responses', updated_at = now()
      where meetings.id = p_meeting_id;
  end if;
end;
$$;

create or replace function public.finalize_meeting(
  p_meeting_id uuid,
  p_candidate_id uuid
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meeting public.meetings%rowtype;
  v_candidate public.meeting_candidates%rowtype;
begin
  select * into v_meeting
  from public.meetings
  where meetings.id = p_meeting_id
  for update;

  if not found or v_meeting.status not in ('recommendations_ready', 'voting') then
    raise exception 'Meeting cannot be finalized';
  end if;

  select * into v_candidate
  from public.meeting_candidates
  where id = p_candidate_id and meeting_id = p_meeting_id;

  if not found then
    raise exception 'Candidate does not belong to this meeting';
  end if;
  if v_candidate.scheduled_starts_at < v_meeting.availability_starts_at
    or v_candidate.scheduled_starts_at
      + make_interval(mins => v_meeting.duration_minutes) > v_meeting.availability_ends_at then
    raise exception 'Candidate time is outside the availability window';
  end if;

  update public.meetings
    set starts_at = v_candidate.scheduled_starts_at,
        ends_at = v_candidate.scheduled_starts_at
          + make_interval(mins => v_meeting.duration_minutes),
        status = 'finalized',
        final_candidate_id = p_candidate_id,
        updated_at = now()
    where id = p_meeting_id
      and status in ('recommendations_ready', 'voting');

  if not found then
    raise exception 'Meeting cannot be finalized';
  end if;
end;
$$;

create index meeting_candidates_scheduled_idx
  on public.meeting_candidates (meeting_id, scheduled_starts_at);

revoke all on function public.submit_meeting_response(
  uuid, uuid, double precision, double precision, text, jsonb, timestamptz[]
) from public, anon, authenticated;
grant execute on function public.submit_meeting_response(
  uuid, uuid, double precision, double precision, text, jsonb, timestamptz[]
) to service_role;