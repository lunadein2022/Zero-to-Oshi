-- Zero to Oshi 서버 5단계: 일간 · 주간 · 월간 랭킹(성장량) + 순위 보상, 🏢 소속사(길드), 결제 기록 자리
-- 보안 원칙은 1단계(init)와 같다: 모든 표 RLS · 쓰기는 security definer 함수로만 · search_path = '' · auth.uid() 본인만.
-- 게임 진행은 아직 기기가 계산한다 → 서버는 '말이 되는 범위' · 횟수 · 중복만 검사한다.

-- ===== 기간 랭킹 (성장량) =====
-- 기간마다 처음 올린 점수가 base, 그 뒤 가장 높은 점수가 score. 순위는 score − base (그 기간에 늘린 팔로워)
create table public.rank_scores (
  user_id uuid not null references auth.users (id) on delete cascade,
  period text not null check (period in ('day', 'week', 'month')),
  key text not null, -- day 'YYYY-MM-DD' · week 'IYYY-IW' · month 'YYYY-MM' (서울 시각)
  base bigint not null check (base >= 0),
  score bigint not null check (score >= 0),
  pow bigint not null default 0 check (pow >= 0), -- 합방 세팅 기본 능력치 (참고 · 이상치 확인용)
  nickname text not null,
  character text not null check (character ~ '^[a-z]{2,16}$'),
  updated_at timestamptz not null default now(),
  primary key (user_id, period, key)
);
create index rank_scores_rank on public.rank_scores (period, key, (score - base) desc);
alter table public.rank_scores enable row level security;
create policy "기간 랭킹은 로그인하면 읽기" on public.rank_scores for select to authenticated using (true);
revoke insert, update, delete on public.rank_scores from anon, authenticated;

create function public.period_key(p text, t timestamptz) returns text
language sql immutable set search_path = '' as $$
  select case p
    when 'day' then to_char(t at time zone 'Asia/Seoul', 'YYYY-MM-DD')
    when 'week' then to_char(t at time zone 'Asia/Seoul', 'IYYY-IW')
    else to_char(t at time zone 'Asia/Seoul', 'YYYY-MM') end
$$;

-- 점수 올리기: 주간(전체 팔로워) + 일간 · 주간 · 월간 성장량. 1분에 한 번 · 범위 검사
create function public.submit_scores(p_score bigint, p_character text, p_pow bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  nick text;
  p text;
  k text;
  cur public.rank_scores%rowtype;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_score < 0 or p_score > 10000000000 or p_pow < 0 or p_pow > 100000000 then return jsonb_build_object('ok', false, 'reason', 'out_of_range'); end if;
  if p_character !~ '^[a-z]{2,16}$' then return jsonb_build_object('ok', false, 'reason', 'bad_character'); end if;
  select nickname into nick from public.profiles where id = uid;
  -- 1분에 한 번 (일간 기록으로 본다)
  select * into cur from public.rank_scores where user_id = uid and period = 'day' and key = public.period_key('day', now());
  if found and cur.updated_at > now() - interval '60 seconds' then return jsonb_build_object('ok', false, 'reason', 'too_fast'); end if;
  foreach p in array array['day', 'week', 'month'] loop
    k := public.period_key(p, now());
    insert into public.rank_scores (user_id, period, key, base, score, pow, nickname, character)
      values (uid, p, k, p_score, p_score, p_pow, coalesce(nick, '방송인'), p_character)
    on conflict (user_id, period, key) do update
      set score = greatest(public.rank_scores.score, excluded.score), pow = excluded.pow,
          nickname = excluded.nickname, character = excluded.character, updated_at = now();
  end loop;
  perform public.submit_score(p_score, p_character); -- 1단계 주간 랭킹(전체 팔로워)도 함께
  return jsonb_build_object('ok', true);
end $$;

-- ===== 순위 보상 =====
-- 지난 기간(어제 · 지난주 · 지난달)에 성장량이 있었으면 순위에 따라 보상. 계정 · 기간마다 한 번
create table public.rank_rewards (
  user_id uuid not null references auth.users (id) on delete cascade,
  period text not null,
  key text not null,
  rank integer not null,
  total integer not null,
  reward jsonb not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, period, key)
);
alter table public.rank_rewards enable row level security;
create policy "본인 순위 보상 읽기" on public.rank_rewards for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.rank_rewards from anon, authenticated;

-- 순위 구간별 보석 (1위 · 3위 안 · 10위 안 · 상위 10% · 30% · 50% · 참가)
create function public.rank_gems(p text, r integer, total integer) returns integer
language sql immutable set search_path = '' as $$
  select (case p when 'day' then array[100, 70, 50, 30, 20, 10, 5]
                 when 'week' then array[500, 350, 250, 150, 100, 50, 20]
                 else array[2000, 1400, 1000, 600, 400, 200, 80] end)[
    case when r = 1 then 1 when r <= 3 then 2 when r <= 10 then 3
         when r <= greatest(1, ceil(total * 0.1)) then 4 when r <= greatest(1, ceil(total * 0.3)) then 5
         when r <= greatest(1, ceil(total * 0.5)) then 6 else 7 end]
$$;

create function public.claim_rank_rewards() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  p text;
  k text;
  mine bigint;
  r integer;
  total integer;
  gems integer;
  out jsonb := '[]'::jsonb;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  foreach p in array array['day', 'week', 'month'] loop
    k := public.period_key(p, now() - case p when 'day' then interval '1 day' when 'week' then interval '7 days' else interval '1 month' end);
    if exists (select 1 from public.rank_rewards where user_id = uid and period = p and key = k) then continue; end if;
    select score - base into mine from public.rank_scores where user_id = uid and period = p and key = k;
    if mine is null or mine <= 0 then continue; end if;
    select count(*) filter (where score - base > mine) + 1, count(*) filter (where score - base > 0)
      into r, total from public.rank_scores where period = p and key = k;
    gems := public.rank_gems(p, r, total);
    insert into public.rank_rewards (user_id, period, key, rank, total, reward) values (uid, p, k, r, total, jsonb_build_object('gems', gems))
      on conflict do nothing;
    if found then out := out || jsonb_build_array(jsonb_build_object('period', p, 'key', k, 'rank', r, 'total', total, 'reward', jsonb_build_object('gems', gems))); end if;
  end loop;
  return jsonb_build_object('ok', true, 'rewards', out);
end $$;

-- ===== 🏢 소속사 (길드) =====
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 16),
  owner uuid not null references auth.users (id) on delete cascade,
  notice text not null default '' check (char_length(notice) <= 80),
  exp bigint not null default 0 check (exp >= 0),
  created_at timestamptz not null default now()
);
create table public.agency_members (
  user_id uuid primary key references auth.users (id) on delete cascade, -- 한 사람은 소속사 하나
  agency_id uuid not null references public.agencies (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  nickname text not null,
  character text not null check (character ~ '^[a-z]{2,16}$'),
  week text not null default '',
  week_contrib bigint not null default 0,
  total_contrib bigint not null default 0,
  last_contrib timestamptz,
  joined_at timestamptz not null default now()
);
create index agency_members_agency on public.agency_members (agency_id);
alter table public.agencies enable row level security;
alter table public.agency_members enable row level security;
create policy "소속사 목록은 로그인하면 읽기" on public.agencies for select to authenticated using (true);
create policy "소속사 멤버는 로그인하면 읽기" on public.agency_members for select to authenticated using (true);
revoke insert, update, delete on public.agencies, public.agency_members from anon, authenticated;

create function public.agency_max() returns integer language sql immutable set search_path = '' as $$ select 20 $$;

create function public.create_agency(p_name text, p_character text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); nick text; aid uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if exists (select 1 from public.agency_members where user_id = uid) then return jsonb_build_object('ok', false, 'reason', 'already_member'); end if;
  if char_length(trim(p_name)) not between 2 and 16 then return jsonb_build_object('ok', false, 'reason', 'bad_name'); end if;
  if p_character !~ '^[a-z]{2,16}$' then return jsonb_build_object('ok', false, 'reason', 'bad_character'); end if;
  if exists (select 1 from public.agencies where name = trim(p_name)) then return jsonb_build_object('ok', false, 'reason', 'name_taken'); end if;
  select nickname into nick from public.profiles where id = uid;
  insert into public.agencies (name, owner) values (trim(p_name), uid) returning id into aid;
  insert into public.agency_members (user_id, agency_id, role, nickname, character) values (uid, aid, 'owner', coalesce(nick, '방송인'), p_character);
  return jsonb_build_object('ok', true, 'id', aid);
end $$;

create function public.join_agency(p_id uuid, p_character text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); nick text; n integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if exists (select 1 from public.agency_members where user_id = uid) then return jsonb_build_object('ok', false, 'reason', 'already_member'); end if;
  if p_character !~ '^[a-z]{2,16}$' then return jsonb_build_object('ok', false, 'reason', 'bad_character'); end if;
  perform 1 from public.agencies where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select count(*) into n from public.agency_members where agency_id = p_id;
  if n >= public.agency_max() then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  select nickname into nick from public.profiles where id = uid;
  insert into public.agency_members (user_id, agency_id, nickname, character) values (uid, p_id, coalesce(nick, '방송인'), p_character);
  return jsonb_build_object('ok', true);
end $$;

-- 나가기: 대표가 나가면 가장 오래된 멤버에게 넘기고, 아무도 없으면 소속사를 없앤다
create function public.leave_agency() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); m public.agency_members%rowtype; heir uuid;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into m from public.agency_members where user_id = uid;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_member'); end if;
  delete from public.agency_members where user_id = uid;
  if m.role = 'owner' then
    select user_id into heir from public.agency_members where agency_id = m.agency_id order by joined_at limit 1;
    if heir is null then delete from public.agencies where id = m.agency_id;
    else update public.agency_members set role = 'owner' where user_id = heir; update public.agencies set owner = heir where id = m.agency_id; end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 활동 기여 (방송 · 합방 뒤): 한 번에 200점까지 · 1분에 한 번. 소속사 경험치 += 점수, 이번 주 기여 · 누적 기여
create function public.agency_contribute(p_points integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); m public.agency_members%rowtype; wk text := public.period_key('week', now()); pts integer;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into m from public.agency_members where user_id = uid for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_member'); end if;
  if m.last_contrib is not null and m.last_contrib > now() - interval '60 seconds' then return jsonb_build_object('ok', false, 'reason', 'too_fast'); end if;
  pts := greatest(0, least(200, coalesce(p_points, 0)));
  update public.agency_members set
    week_contrib = case when week = wk then week_contrib + pts else pts end, week = wk,
    total_contrib = total_contrib + pts, last_contrib = now()
    where user_id = uid;
  update public.agencies set exp = exp + pts where id = m.agency_id;
  return jsonb_build_object('ok', true, 'points', pts);
end $$;

create function public.agency_notice(p_text text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  update public.agencies set notice = left(coalesce(p_text, ''), 80) where owner = uid;
  return jsonb_build_object('ok', found);
end $$;

-- ===== 결제 기록 (자리만) =====
-- 지금 게임은 '누르면 바로 지급'(시험용). 실제 결제를 붙일 때: 결제 대행사 웹훅을 받는 엣지 함수가 영수증을 확인하고
-- service_role 로 여기에 기록한 뒤 우편(mail)으로 지급한다. 클라이언트는 이 표에 직접 쓸 수 없다.
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product text not null,
  provider text not null,
  receipt text not null unique,
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now()
);
alter table public.purchases enable row level security;
create policy "본인 결제 기록 읽기" on public.purchases for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.purchases from anon, authenticated;

-- 함수는 로그인한 사람만
revoke execute on function public.submit_scores(bigint, text, bigint) from public, anon;
revoke execute on function public.claim_rank_rewards() from public, anon;
revoke execute on function public.create_agency(text, text) from public, anon;
revoke execute on function public.join_agency(uuid, text) from public, anon;
revoke execute on function public.leave_agency() from public, anon;
revoke execute on function public.agency_contribute(integer) from public, anon;
revoke execute on function public.agency_notice(text) from public, anon;
grant execute on function public.submit_scores(bigint, text, bigint) to authenticated;
grant execute on function public.claim_rank_rewards() to authenticated;
grant execute on function public.create_agency(text, text) to authenticated;
grant execute on function public.join_agency(uuid, text) to authenticated;
grant execute on function public.leave_agency() to authenticated;
grant execute on function public.agency_contribute(integer) to authenticated;
grant execute on function public.agency_notice(text) to authenticated;
