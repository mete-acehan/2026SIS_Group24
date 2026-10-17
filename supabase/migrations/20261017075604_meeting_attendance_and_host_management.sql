create function public.transfer_meeting_host(
  p_meeting_id uuid,
  p_current_owner_user_id uuid,
  p_new_host_participant_id uuid
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_user_id uuid;
  v_new_host_user_id uuid;
begin
  select owner_user_id
    into v_owner_user_id
    from public.meetings
    where id = p_meeting_id
    for update;

  if not found then
    raise exception 'Meeting not found';
  end if;
  if v_owner_user_id is distinct from p_current_owner_user_id then
    raise exception 'Only the current host can transfer hosting';
  end if;
  if p_new_host_participant_id is null then
    raise exception 'A new host must be selected';
  end if;

  select user_id
    into v_new_host_user_id
    from public.meeting_participants
    where id = p_new_host_participant_id
      and meeting_id = p_meeting_id
    for update;

  if not found or v_new_host_user_id is null
    or v_new_host_user_id = p_current_owner_user_id then
    raise exception 'The selected participant cannot become host';
  end if;

  update public.meeting_participants
    set organizer = (id = p_new_host_participant_id)
    where meeting_id = p_meeting_id;

  update public.meetings
    set owner_user_id = v_new_host_user_id,
        updated_at = now()
    where id = p_meeting_id;
end;
$$;

revoke all on function public.transfer_meeting_host(uuid, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.transfer_meeting_host(uuid, uuid, uuid)
  to service_role;

create function public.withdraw_from_meeting(
  p_meeting_id uuid,
  p_user_id uuid
) returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_user_id uuid;
  v_participant_id uuid;
  v_remaining_count integer;
begin
  select owner_user_id
    into v_owner_user_id
    from public.meetings
    where id = p_meeting_id
    for update;

  if not found then
    raise exception 'Meeting not found';
  end if;
  if v_owner_user_id = p_user_id then
    raise exception 'The host must transfer hosting before withdrawing';
  end if;

  select id
    into v_participant_id
    from public.meeting_participants
    where meeting_id = p_meeting_id
      and user_id = p_user_id
    for update;

  if not found then
    raise exception 'You are not a participant in this meeting';
  end if;

  delete from public.meeting_participants
    where id = v_participant_id
      and meeting_id = p_meeting_id;

  select count(*)
    into v_remaining_count
    from public.meeting_participants
    where meeting_id = p_meeting_id;

  if v_remaining_count < 2 then
    delete from public.meetings where id = p_meeting_id;
    return 'meeting_deleted';
  end if;

  delete from public.meeting_votes where meeting_id = p_meeting_id;
  delete from public.meeting_candidates where meeting_id = p_meeting_id;

  update public.meetings
    set status = 'collecting_responses',
        final_candidate_id = null,
        starts_at = availability_starts_at,
        ends_at = availability_starts_at + make_interval(mins => duration_minutes),
        updated_at = now()
    where id = p_meeting_id;

  return 'withdrawn';
end;
$$;

revoke all on function public.withdraw_from_meeting(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.withdraw_from_meeting(uuid, uuid)
  to service_role;

create function public.delete_meeting_as_host(
  p_meeting_id uuid,
  p_owner_user_id uuid
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_user_id uuid;
begin
  select owner_user_id
    into v_owner_user_id
    from public.meetings
    where id = p_meeting_id
    for update;

  if not found then
    raise exception 'Meeting not found';
  end if;
  if v_owner_user_id is distinct from p_owner_user_id then
    raise exception 'Only the current host can cancel this meeting';
  end if;

  delete from public.meetings where id = p_meeting_id;
end;
$$;

revoke all on function public.delete_meeting_as_host(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.delete_meeting_as_host(uuid, uuid)
  to service_role;