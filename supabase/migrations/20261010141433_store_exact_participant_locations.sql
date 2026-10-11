alter table public.meeting_participants
  add column exact_latitude double precision
    check (exact_latitude between -90 and 90),
  add column exact_longitude double precision
    check (exact_longitude between -180 and 180),
  add constraint meeting_participants_exact_location_pair_check
    check (
      (exact_latitude is null and exact_longitude is null)
      or (exact_latitude is not null and exact_longitude is not null)
    );

comment on column public.meeting_participants.exact_latitude is
  'Participant-submitted latitude; only expose through capability-authorized private server endpoints.';
comment on column public.meeting_participants.exact_longitude is
  'Participant-submitted longitude; only expose through capability-authorized private server endpoints.';

drop function public.submit_meeting_response(
  uuid, uuid, double precision, double precision, text, jsonb, timestamptz[]
);

create function public.submit_meeting_response(
  p_meeting_id uuid,
  p_participant_id uuid,
  p_exact_latitude double precision,
  p_exact_longitude double precision,
  p_approximate_latitude double precision,
  p_approximate_longitude double precision,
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
  if p_exact_latitude is null or p_exact_longitude is null
    or p_approximate_latitude is null or p_approximate_longitude is null
    or p_exact_latitude not between -90 and 90
    or p_exact_longitude not between -180 and 180
    or p_approximate_latitude not between -90 and 90
    or p_approximate_longitude not between -180 and 180 then
    raise exception 'Participant locations must be valid coordinates';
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
    where meeting_participants.id = p_participant_id
      and meeting_participants.meeting_id = p_meeting_id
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
        exact_latitude = p_exact_latitude,
        exact_longitude = p_exact_longitude,
        approximate_latitude = p_approximate_latitude,
        approximate_longitude = p_approximate_longitude,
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

revoke all on function public.submit_meeting_response(
  uuid, uuid, double precision, double precision, double precision,
  double precision, text, jsonb, timestamptz[]
) from public, anon, authenticated;
grant execute on function public.submit_meeting_response(
  uuid, uuid, double precision, double precision, double precision,
  double precision, text, jsonb, timestamptz[]
) to service_role;