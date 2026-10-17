create table public.account_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    check (username = lower(username) and username ~ '^[a-z0-9_]{3,24}$'),
  starting_latitude double precision not null check (starting_latitude between -90 and 90),
  starting_longitude double precision not null check (starting_longitude between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.friendships (
  user_low uuid not null references auth.users (id) on delete cascade,
  user_high uuid not null references auth.users (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high),
  check (requested_by = user_low or requested_by = user_high)
);

create index friendships_pending_recipient_idx
  on public.friendships (user_high, created_at desc) where status = 'pending';
create index friendships_user_low_status_idx
  on public.friendships (user_low, status, created_at desc);
create index friendships_user_high_status_idx
  on public.friendships (user_high, status, created_at desc);

alter table public.meetings
  add column owner_user_id uuid references auth.users (id) on delete set null;
alter table public.meeting_participants
  add column user_id uuid references auth.users (id) on delete set null;
create unique index meeting_participants_meeting_user_idx
  on public.meeting_participants (meeting_id, user_id)
  where user_id is not null;
create index meetings_owner_created_idx
  on public.meetings (owner_user_id, created_at desc)
  where owner_user_id is not null;
create index meeting_participants_user_meeting_idx
  on public.meeting_participants (user_id, meeting_id)
  where user_id is not null;

alter table public.account_profiles enable row level security;
alter table public.friendships enable row level security;
revoke all on public.account_profiles, public.friendships from public, anon, authenticated;
grant all on public.account_profiles, public.friendships to service_role;

comment on table public.account_profiles is
  'Private account profile; starting coordinates must only be returned to the owning user.';
comment on column public.account_profiles.starting_latitude is
  'Exact private starting point, visible only through authenticated account endpoints.';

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
  v_owner_user_id uuid := (p_meeting->>'owner_user_id')::uuid;
  v_participant jsonb;
begin
  if v_owner_user_id is null then
    raise exception 'Meeting owner is required';
  end if;
  if jsonb_typeof(p_participants) <> 'array'
    or jsonb_array_length(p_participants) = 0
    or jsonb_array_length(p_participants) > 30 then
    raise exception 'A meeting must have between one and 30 participants';
  end if;

  insert into public.meetings (
    id, title, purpose, custom_purpose, starts_at, ends_at,
    availability_starts_at, availability_ends_at, duration_minutes,
    transport_mode, max_travel_minutes, preferences, organizer_token_hash,
    owner_user_id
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
    p_meeting->>'organizer_token_hash',
    v_owner_user_id
  );

  for v_participant in select value from jsonb_array_elements(p_participants)
  loop
    insert into public.meeting_participants (
      id, meeting_id, display_name, organizer, invite_token_hash, transport_mode,
      user_id
    ) values (
      (v_participant->>'id')::uuid,
      v_meeting_id,
      v_participant->>'display_name',
      coalesce((v_participant->>'organizer')::boolean, false),
      v_participant->>'invite_token_hash',
      v_participant->>'transport_mode',
      (v_participant->>'user_id')::uuid
    );

    if (v_participant->>'user_id')::uuid is null then
      raise exception 'Meeting invitees must be registered users';
    end if;
  end loop;

  return v_meeting_id;
end;
$$;

revoke all on function public.create_meeting_with_participants(jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.create_meeting_with_participants(jsonb, jsonb)
  to service_role;