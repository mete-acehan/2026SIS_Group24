create function public.edit_meeting(
  p_meeting_id uuid,
  p_meeting jsonb,
  p_participants jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_meeting_status text;
  v_transport_mode text;
  v_participant jsonb;
begin
  select meetings.status, meetings.transport_mode
    into v_meeting_status, v_transport_mode
    from public.meetings
    where meetings.id = p_meeting_id
    for update;

  if not found or v_meeting_status in ('finalized', 'cancelled') then
    raise exception 'Meeting cannot be edited in its current state';
  end if;
  if p_participants is null or jsonb_typeof(p_participants) <> 'array' then
    raise exception 'Participants must be an array';
  end if;
  if (
    select count(*) from public.meeting_participants
    where meeting_id = p_meeting_id
  ) + jsonb_array_length(p_participants) > 30 then
    raise exception 'A meeting cannot have more than 30 participants';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_participants) as entries(participant)
    group by entries.participant->>'user_id'
    having count(*) > 1
  ) then
    raise exception 'Invitees must be unique';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_participants) as entries(participant)
    join public.meeting_participants existing
      on existing.meeting_id = p_meeting_id
      and existing.user_id = (entries.participant->>'user_id')::uuid
  ) then
    raise exception 'A selected friend is already invited';
  end if;

  update public.meetings
    set title = p_meeting->>'title',
        purpose = p_meeting->>'purpose',
        custom_purpose = p_meeting->>'custom_purpose',
        availability_starts_at = (p_meeting->>'availability_starts_at')::timestamptz,
        availability_ends_at = (p_meeting->>'availability_ends_at')::timestamptz,
        duration_minutes = (p_meeting->>'duration_minutes')::smallint,
        starts_at = (p_meeting->>'starts_at')::timestamptz,
        ends_at = (p_meeting->>'ends_at')::timestamptz,
        status = 'collecting_responses',
        final_candidate_id = null,
        updated_at = now()
    where meetings.id = p_meeting_id;

  delete from public.meeting_votes where meeting_id = p_meeting_id;
  delete from public.meeting_candidates where meeting_id = p_meeting_id;

  for v_participant in
    select value from jsonb_array_elements(p_participants)
  loop
    insert into public.meeting_participants (
      id, meeting_id, display_name, organizer, invite_token_hash,
      status, transport_mode, user_id
    ) values (
      (v_participant->>'id')::uuid,
      p_meeting_id,
      v_participant->>'display_name',
      false,
      v_participant->>'invite_token_hash',
      'invited',
      v_transport_mode,
      (v_participant->>'user_id')::uuid
    );
  end loop;
end;
$$;

revoke all on function public.edit_meeting(uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.edit_meeting(uuid, jsonb, jsonb)
  to service_role;

create function public.reopen_finalized_meeting(p_meeting_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.meetings
    set status = 'voting',
        final_candidate_id = null,
        starts_at = availability_starts_at,
        ends_at = availability_starts_at
          + make_interval(mins => duration_minutes),
        updated_at = now()
    where id = p_meeting_id and status = 'finalized';

  if not found then
    raise exception 'Meeting is not finalised';
  end if;
end;
$$;

revoke all on function public.reopen_finalized_meeting(uuid)
  from public, anon, authenticated;
grant execute on function public.reopen_finalized_meeting(uuid)
  to service_role;