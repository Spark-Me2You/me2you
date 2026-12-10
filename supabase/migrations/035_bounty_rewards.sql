-- Bounty rewards: a rising price per person, split 50/50 on a catch, plus an
-- opt-in to being a target.
--
-- * Everyone's bounty price climbs each time they're caught (the poster shows
--   it, so being caught is a brag, not a loss).
-- * On a catch, hunter and target each get half the target's price at that
--   moment as "bounty bucks"; then the target's price steps up.
-- * Each hunter -> target pair pays out once. Later catches of the same pair
--   still count as catches but pay nothing and don't raise the price, so
--   friends can't farm each other.
-- * Being a target is opt-in: sign-up asks, edit profile can change it, and
--   everyone (including existing accounts) starts opted out. Opted-out people
--   aren't on the kiosk reel and QR codes already on screen can't be accepted
--   for them; open hunts stay catchable (the target can just not scan).
--
-- Numbered 035 because 034 is taken on feature/clothesline.
--
-- The price is derived from paid catches in bounty, never stored on "user",
-- because users can update their own "user" row.

BEGIN;

alter table "user" add column bounty_opt_in boolean not null default false;

-- The target's price at the time of the catch; null when the catch paid
-- nothing (repeat pair, or caught before this migration). Each side gets half.
alter table bounty add column reward integer check (reward is null or (reward > 0 and reward % 2 = 0));

create index idx_bounty_paid_target on bounty (target_id) where reward is not null;

-- ------------------------------------------------------------
-- bounty_price: the price ladder, by number of paid catches
-- ------------------------------------------------------------
-- Keep in sync with BOUNTY_PRICE_LADDER in
-- src/features/games/bounty/config/bountyConfig.ts.

create or replace function public.bounty_price(p_paid_catches integer)
returns integer
language sql
immutable
as $$
  select case
    when p_paid_catches <= 0 then 50
    when p_paid_catches = 1 then 100
    when p_paid_catches = 2 then 250
    when p_paid_catches = 3 then 500
    when p_paid_catches = 4 then 1000
    else 2500
  end;
$$;

create or replace function public.bounty_paid_catches(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from bounty where target_id = p_user_id and reward is not null;
$$;

revoke all on function public.bounty_paid_catches(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- get_bounty_board: the kiosk's reel, with each person's price
-- ------------------------------------------------------------
-- Public, opted-in users in the kiosk's org. Kiosk JWTs only.

create or replace function public.get_bounty_board()
returns table (user_id uuid, price integer)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, bounty_price(bounty_paid_catches(u.id))
  from "user" u
  where coalesce((auth.jwt() -> 'app_metadata' ->> 'is_kiosk')::boolean, false)
    and u.org_id = (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid
    and u.visibility = 'public'
    and u.bounty_opt_in;
$$;

revoke all on function public.get_bounty_board() from public, anon;
grant execute on function public.get_bounty_board() to authenticated;

-- ------------------------------------------------------------
-- my_bounty_stats: the phone's header (price, times caught, bucks)
-- ------------------------------------------------------------

create or replace function public.my_bounty_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'opt_in', coalesce((select bounty_opt_in from "user" where id = auth.uid()), false),
    'price', bounty_price(bounty_paid_catches(auth.uid())),
    'times_caught', (select count(*) from bounty where target_id = auth.uid() and status = 'caught'),
    'bucks', coalesce((
      select sum(reward / 2) from bounty
      where reward is not null and (hunter_id = auth.uid() or target_id = auth.uid())
    ), 0)
  );
$$;

revoke all on function public.my_bounty_stats() from public, anon;
grant execute on function public.my_bounty_stats() to authenticated;

-- ------------------------------------------------------------
-- set_bounty_opt_in: sign-up's bounty step and the edit-profile switch
-- ------------------------------------------------------------

create or replace function public.set_bounty_opt_in(p_opt_in boolean)
returns void
language sql
security definer
set search_path = public
as $$
  update "user" set bounty_opt_in = coalesce(p_opt_in, false) where id = auth.uid();
$$;

revoke all on function public.set_bounty_opt_in(boolean) from public, anon;
grant execute on function public.set_bounty_opt_in(boolean) to authenticated;

-- ------------------------------------------------------------
-- my_open_bounty_payouts: what each of the caller's open hunts would pay
-- ------------------------------------------------------------
-- Each side's half of the target's current price, or 0 when this pair has
-- already been paid. Prices can still rise before the catch.

create or replace function public.my_open_bounty_payouts()
returns table (bounty_id uuid, payout integer)
language sql
stable
security definer
set search_path = public
as $$
  select b.id,
    case
      when exists (
        select 1 from bounty p
        where p.hunter_id = b.hunter_id and p.target_id = b.target_id and p.reward is not null
      ) then 0
      else bounty_price(bounty_paid_catches(b.target_id)) / 2
    end
  from bounty b
  where b.hunter_id = auth.uid() and b.status = 'open';
$$;

revoke all on function public.my_open_bounty_payouts() from public, anon;
grant execute on function public.my_open_bounty_payouts() to authenticated;

-- ------------------------------------------------------------
-- accept_bounty: now refuses opted-out targets
-- ------------------------------------------------------------
-- Same as 033 except the target lookup also requires bounty_opt_in.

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
  where id = v_target_id and org_id = v_token.org_id and visibility = 'public' and bounty_opt_in;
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
-- catch_bounty: now pays out and raises the target's price
-- ------------------------------------------------------------
-- Returns jsonb { status: 'caught' | 'already_caught', hunter_name,
-- question_text, reward, payout, new_price } or { status: 'error', error }.
-- reward is the full price split (null when nothing was paid); payout is
-- each side's half (0 when nothing was paid); new_price is the target's price
-- after this catch.

create or replace function public.catch_bounty(p_bounty_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bounty bounty%rowtype;
  v_reward integer;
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
      'question_text', v_bounty.question_text,
      'reward', v_bounty.reward,
      'payout', coalesce(v_bounty.reward / 2, 0),
      'new_price', bounty_price(bounty_paid_catches(v_bounty.target_id))
    );
  end if;

  -- Lock the target so two catches at once can't both pay the same price.
  perform 1 from "user" where id = v_bounty.target_id for update;

  if exists (
    select 1 from bounty
    where hunter_id = v_bounty.hunter_id and target_id = v_bounty.target_id and reward is not null
  ) then
    v_reward := null;
  else
    v_reward := bounty_price(bounty_paid_catches(v_bounty.target_id));
  end if;

  update bounty set status = 'caught', caught_at = now(), reward = v_reward where id = p_bounty_id;

  return jsonb_build_object(
    'status', 'caught',
    'hunter_name', v_bounty.hunter_name,
    'question_text', v_bounty.question_text,
    'reward', v_reward,
    'payout', coalesce(v_reward / 2, 0),
    'new_price', bounty_price(bounty_paid_catches(v_bounty.target_id))
  );
end;
$$;

revoke all on function public.catch_bounty(uuid) from public, anon;
grant execute on function public.catch_bounty(uuid) to authenticated;

COMMIT;
