-- Bounty: a western-themed IRL game.
-- The kiosk spins to a random registered user and shows a WANTED poster with
-- a question. A player accepts it by scanning a claim QR (payload.type =
-- 'bounty'), which becomes a bounty row on their account. They find the
-- target in person; the target scans the hunter's catch code (catch_bounty),
-- then the hunter records the answer they got (record_bounty_answer).
--
-- Numbered 033 because 027-032 are taken on the audit/cleanup-integration
-- branch.
--
-- Same convention as 015/016/025: no client INSERT/UPDATE policies. Accepting
-- goes through the accept-bounty edge function (service role); catching and
-- answering go through SECURITY DEFINER functions that check auth.uid().

BEGIN;

create type bounty_status as enum ('open', 'caught');

create table bounty (
  id             uuid          primary key default gen_random_uuid(),
  org_id         uuid          not null references organization(id) on delete cascade,
  hunter_id      uuid          not null references "user"(id) on delete cascade,
  target_id      uuid          not null references "user"(id) on delete cascade,
  claim_token_id uuid          unique references claim_tokens(id) on delete set null,
  -- Snapshots, so renames or bank edits don't change old bounties and each
  -- side can see the other's name without reading their "user" row.
  hunter_name    text          not null,
  target_name    text          not null,
  question_id    text          not null,
  question_text  text          not null check (char_length(question_text) between 1 and 300),
  status         bounty_status not null default 'open',
  answer         text          check (answer is null or char_length(answer) between 1 and 280),
  created_at     timestamptz   not null default now(),
  caught_at      timestamptz,
  answered_at    timestamptz,

  check (hunter_id <> target_id),
  foreign key (hunter_id, org_id) references "user"(id, org_id),
  foreign key (target_id, org_id) references "user"(id, org_id)
);

-- A hunter can hold any number of bounties, but only one open one per target.
create unique index uniq_bounty_open_pair on bounty (hunter_id, target_id) where status = 'open';
create index idx_bounty_hunter on bounty (hunter_id, created_at desc);
create index idx_bounty_target on bounty (target_id, caught_at desc);

alter table bounty enable row level security;

-- Hunters see all their bounties; targets only find out once they're caught.
create policy "hunters_can_read_own_bounties"
  on bounty for select
  to authenticated
  using (hunter_id = auth.uid());

create policy "targets_can_read_caught_bounties"
  on bounty for select
  to authenticated
  using (target_id = auth.uid() and status = 'caught');

-- The hunter's card flips live when the target scans the catch code.
alter publication supabase_realtime add table bounty;

-- ------------------------------------------------------------
-- accept_bounty: claim a 'bounty' token and create the bounty, in one transaction
-- ------------------------------------------------------------
-- Returns jsonb { status: 'accepted', bounty_id, target_name, question_text }
-- or { status: 'error', http, error }. Errors make no changes, so a player
-- who lands on themselves can spin again and the QR stays claimable.

create or replace function public.accept_bounty(p_token_id uuid, p_hunter_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hunter     "user"%rowtype;
  v_target     "user"%rowtype;
  v_token      claim_tokens%rowtype;
  v_data       jsonb;
  v_target_id  uuid;
  v_question   text;
  v_bounty_id  uuid;
begin
  -- Kiosks and admins have no "user" row, which rejects them.
  select * into v_hunter from "user" where id = p_hunter_id;
  if not found or v_hunter.org_id is null then
    return jsonb_build_object('status', 'error', 'http', 403, 'error', 'User not found or has no organization');
  end if;

  -- Lock the token so concurrent scans of the same QR serialize here.
  select * into v_token from claim_tokens where id = p_token_id for update;
  if not found then
    return jsonb_build_object('status', 'error', 'http', 404, 'error', 'Token not found');
  end if;
  if v_token.status <> 'pending' then
    return jsonb_build_object('status', 'error', 'http', 409, 'error', 'This bounty was already taken');
  end if;
  if v_token.expires_at <= now() then
    return jsonb_build_object('status', 'error', 'http', 410, 'error', 'This code has expired. Spin again on the screen.');
  end if;
  if v_token.org_id <> v_hunter.org_id then
    return jsonb_build_object('status', 'error', 'http', 403, 'error', 'Token is not from your organization');
  end if;
  if v_token.payload->>'type' is distinct from 'bounty' then
    return jsonb_build_object('status', 'error', 'http', 400, 'error', 'Not a bounty token');
  end if;

  v_data := v_token.payload->'data';
  if coalesce(v_data->>'target_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('status', 'error', 'http', 400, 'error', 'Bounty token has no target');
  end if;
  v_target_id := (v_data->>'target_id')::uuid;

  v_question := btrim(coalesce(v_data->>'question_text', ''));
  if v_question = '' or char_length(v_question) > 300 or coalesce(v_data->>'question_id', '') = '' then
    return jsonb_build_object('status', 'error', 'http', 400, 'error', 'Bounty token has no question');
  end if;

  if v_target_id = p_hunter_id then
    return jsonb_build_object('status', 'error', 'http', 409, 'error', 'That''s you, partner! Spin again on the screen.');
  end if;

  select * into v_target
  from "user"
  where id = v_target_id and org_id = v_token.org_id and visibility = 'public';
  if not found then
    return jsonb_build_object('status', 'error', 'http', 404, 'error', 'This outlaw has left town. Spin again on the screen.');
  end if;

  if exists (
    select 1 from bounty
    where hunter_id = p_hunter_id and target_id = v_target_id and status = 'open'
  ) then
    return jsonb_build_object('status', 'error', 'http', 409, 'error', 'You''re already hunting them! Spin again on the screen.');
  end if;

  update claim_tokens set status = 'claimed', claimed_by = p_hunter_id where id = p_token_id;

  insert into bounty (org_id, hunter_id, target_id, claim_token_id, hunter_name, target_name, question_id, question_text)
  values (v_token.org_id, p_hunter_id, v_target_id, p_token_id, v_hunter.name, v_target.name,
          v_data->>'question_id', v_question)
  returning id into v_bounty_id;

  return jsonb_build_object(
    'status', 'accepted',
    'bounty_id', v_bounty_id,
    'target_name', v_target.name,
    'question_text', v_question
  );
end;
$$;

revoke all on function public.accept_bounty(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_bounty(uuid, uuid) to service_role;

-- ------------------------------------------------------------
-- catch_bounty: the target scans the hunter's catch code
-- ------------------------------------------------------------
-- Returns jsonb { status: 'caught' | 'already_caught', hunter_name, question_text }
-- or { status: 'error', error }.

create or replace function public.catch_bounty(p_bounty_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bounty bounty%rowtype;
begin
  select * into v_bounty from bounty where id = p_bounty_id for update;

  -- Same message for "no such bounty" and "not yours", so a code can't be
  -- used to find out who someone is hunting.
  if not found or v_bounty.target_id is distinct from auth.uid() then
    return jsonb_build_object('status', 'error', 'error', 'This isn''t your bounty. Only the person on the wanted poster can scan it.');
  end if;

  if v_bounty.status = 'caught' then
    return jsonb_build_object(
      'status', 'already_caught',
      'hunter_name', v_bounty.hunter_name,
      'question_text', v_bounty.question_text
    );
  end if;

  update bounty set status = 'caught', caught_at = now() where id = p_bounty_id;

  return jsonb_build_object(
    'status', 'caught',
    'hunter_name', v_bounty.hunter_name,
    'question_text', v_bounty.question_text
  );
end;
$$;

revoke all on function public.catch_bounty(uuid) from public, anon;
grant execute on function public.catch_bounty(uuid) to authenticated;

-- ------------------------------------------------------------
-- record_bounty_answer: the hunter saves what the target said
-- ------------------------------------------------------------
-- Returns jsonb { status: 'saved' } or { status: 'error', error }.

create or replace function public.record_bounty_answer(p_bounty_id uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bounty bounty%rowtype;
  v_answer text := btrim(coalesce(p_answer, ''));
begin
  if v_answer = '' then
    return jsonb_build_object('status', 'error', 'error', 'Type what they said first.');
  end if;
  if char_length(v_answer) > 280 then
    return jsonb_build_object('status', 'error', 'error', 'Keep it under 280 characters.');
  end if;

  select * into v_bounty from bounty where id = p_bounty_id for update;
  if not found or v_bounty.hunter_id is distinct from auth.uid() then
    return jsonb_build_object('status', 'error', 'error', 'Bounty not found');
  end if;
  if v_bounty.status <> 'caught' then
    return jsonb_build_object('status', 'error', 'error', 'They need to scan your catch code first.');
  end if;
  if v_bounty.answer is not null then
    return jsonb_build_object('status', 'error', 'error', 'You already saved an answer for this bounty.');
  end if;

  update bounty set answer = v_answer, answered_at = now() where id = p_bounty_id;
  return jsonb_build_object('status', 'saved');
end;
$$;

revoke all on function public.record_bounty_answer(uuid, text) from public, anon;
grant execute on function public.record_bounty_answer(uuid, text) to authenticated;

COMMIT;
