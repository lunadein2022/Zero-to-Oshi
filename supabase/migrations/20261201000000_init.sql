-- Zero to Oshi 서버 1단계: 계정 · 클라우드 저장 · 서버 우편 · 이벤트 설정 · 주간 랭킹
--
-- 보안 원칙
-- 1) 모든 표에 RLS(행 단위 보안)를 켠다. 클라이언트(anon key)는 RLS 가 허락한 것만 읽고 쓴다.
-- 2) 쓰기는 대부분 표에 직접 하지 않고 아래 함수(RPC)로만 한다. 함수가 크기 · 순서 · 중복을 검사한다.
--    함수는 security definer + search_path = '' (다른 스키마의 같은 이름 객체로 바꿔치기 못 하게) + auth.uid() 로 본인만.
-- 3) service_role 키는 엣지 함수(서버)에서만 쓴다. 웹 앱에는 절대 넣지 않는다.
-- 4) 게임 진행은 아직 기기(클라이언트)가 계산한다 → 랭킹 점수 같은 값은 서버가 '말이 되는 범위'인지 검사만 한다.
--    (유료 재화를 붙일 때는 뽑기 · 구매를 서버 함수로 옮긴다: docs/SERVER.md 2단계)

-- ===== 프로필 =====
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default '새내기 방송인' check (char_length(nickname) between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "본인 프로필 읽기" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "본인 닉네임 바꾸기" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, delete on public.profiles from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
grant update (nickname) on public.profiles to authenticated;

-- 가입하면 프로필을 자동으로 만든다
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ===== 클라우드 저장 =====
-- 한 계정에 칸(slot) 여러 개. revision 은 저장할 때마다 서버가 1씩 올린다 → 다른 기기에서 먼저 저장했으면 충돌로 알려 준다
create table public.saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint not null default 0 check (slot between 0 and 2),
  data jsonb not null,
  revision bigint not null default 1,
  save_version int not null,
  -- 목록 · 충돌 화면에 보여 줄 요약 (data 를 열지 않아도 되게)
  summary jsonb not null default '{}'::jsonb,
  size_bytes int not null,
  client_saved_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.saves enable row level security;
create policy "본인 저장 읽기" on public.saves for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.saves from anon, authenticated;

-- 되돌리기용: 저장을 덮어쓸 때 이전 것을 5개까지 보관
create table public.save_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint not null,
  revision bigint not null,
  data jsonb not null,
  summary jsonb not null,
  saved_at timestamptz not null
);
create index save_history_user on public.save_history (user_id, slot, id desc);
alter table public.save_history enable row level security;
create policy "본인 기록 읽기" on public.save_history for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.save_history from anon, authenticated;

-- 저장 올리기. base_revision: 이 기기가 마지막으로 받은(올린) 번호. 서버 번호와 다르면 충돌(conflict)
create function public.push_save(p_slot smallint, p_data jsonb, p_base_revision bigint, p_summary jsonb default '{}'::jsonb, p_client_saved_at timestamptz default null, p_force boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cur public.saves%rowtype;
  sz int := octet_length(p_data::text);
  ver int;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_slot not between 0 and 2 then raise exception 'bad_slot' using errcode = '22023'; end if;
  if sz > 1048576 then raise exception 'save_too_large' using errcode = '22023'; end if; -- 1MB
  if jsonb_typeof(p_data) <> 'object' or not (p_data ? 'version') then raise exception 'bad_save' using errcode = '22023'; end if;
  ver := (p_data ->> 'version')::int;
  if octet_length(p_summary::text) > 2048 then raise exception 'summary_too_large' using errcode = '22023'; end if;

  select * into cur from public.saves where user_id = uid and slot = p_slot for update;
  if found then
    if cur.updated_at > now() - interval '2 seconds' then
      return jsonb_build_object('ok', false, 'reason', 'too_fast', 'revision', cur.revision);
    end if;
    if not p_force and p_base_revision is distinct from cur.revision then
      return jsonb_build_object('ok', false, 'reason', 'conflict', 'revision', cur.revision, 'summary', cur.summary, 'updated_at', cur.updated_at);
    end if;
    insert into public.save_history (user_id, slot, revision, data, summary, saved_at)
      values (uid, p_slot, cur.revision, cur.data, cur.summary, cur.updated_at);
    delete from public.save_history h where h.user_id = uid and h.slot = p_slot
      and h.id not in (select id from public.save_history where user_id = uid and slot = p_slot order by id desc limit 5);
    update public.saves set data = p_data, revision = cur.revision + 1, save_version = ver, summary = p_summary, size_bytes = sz,
      client_saved_at = p_client_saved_at, updated_at = now()
      where user_id = uid and slot = p_slot;
    return jsonb_build_object('ok', true, 'revision', cur.revision + 1);
  else
    insert into public.saves (user_id, slot, data, revision, save_version, summary, size_bytes, client_saved_at)
      values (uid, p_slot, p_data, 1, ver, p_summary, sz, p_client_saved_at);
    return jsonb_build_object('ok', true, 'revision', 1);
  end if;
end $$;

-- ===== 이벤트 설정 (운영) =====
-- 이벤트 코드는 게임(src/events)에 있고, 여기서는 켜고 끄기 · 기간 · 수치만 정한다. 쓰기는 대시보드(service_role)로만
create table public.events (
  id text primary key check (id ~ '^[a-z0-9_-]{2,40}$'),
  enabled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  config jsonb not null default '{}'::jsonb,
  note text,
  updated_at timestamptz not null default now()
);
alter table public.events enable row level security;
create policy "켜진 이벤트는 누구나 읽기" on public.events for select to anon, authenticated using (enabled);
revoke insert, update, delete on public.events from anon, authenticated;

-- ===== 서버 우편 (운영 공지 보상 · 점검 보상 등) =====
create table public.mail (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 60),
  from_name text not null default '운영팀',
  -- 보상: {"stars":100,"tickets":2} 처럼 게임 재화 이름 → 수량
  reward jsonb not null default '{}'::jsonb check (jsonb_typeof(reward) = 'object'),
  -- 받는 사람: null 이면 전체
  user_id uuid references auth.users (id) on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.mail enable row level security;
create policy "받을 수 있는 우편 읽기" on public.mail for select to authenticated
  using ((user_id is null or user_id = (select auth.uid())) and starts_at <= now() and (ends_at is null or ends_at > now()));
revoke insert, update, delete on public.mail from anon, authenticated;

create table public.mail_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  mail_id uuid not null references public.mail (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (user_id, mail_id)
);
alter table public.mail_claims enable row level security;
create policy "본인 수령 기록 읽기" on public.mail_claims for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.mail_claims from anon, authenticated;

-- 우편 받기: 한 계정이 한 번만 (여러 기기에서 동시에 눌러도). 보상을 돌려주면 게임이 지급한다
create function public.claim_mail(p_mail_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  m public.mail%rowtype;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  select * into m from public.mail where id = p_mail_id
    and (user_id is null or user_id = uid) and starts_at <= now() and (ends_at is null or ends_at > now());
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into public.mail_claims (user_id, mail_id) values (uid, p_mail_id) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'reason', 'already_claimed'); end if;
  return jsonb_build_object('ok', true, 'reward', m.reward, 'title', m.title);
end $$;

-- ===== 주간 랭킹 =====
create table public.weekly_scores (
  user_id uuid not null references auth.users (id) on delete cascade,
  week text not null, -- 'IYYY-IW' (월요일 시작, 서버 시각)
  score bigint not null check (score >= 0),
  nickname text not null,
  character text not null check (character ~ '^[a-z]{2,16}$'),
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
create index weekly_scores_rank on public.weekly_scores (week, score desc);
alter table public.weekly_scores enable row level security;
create policy "랭킹은 로그인하면 읽기" on public.weekly_scores for select to authenticated using (true);
revoke insert, update, delete on public.weekly_scores from anon, authenticated;

-- 점수 올리기: 이번 주(서버가 정함) · 올라가기만 · 한 번에 너무 크게 뛰지 않게 · 1분에 한 번
create function public.submit_score(p_score bigint, p_character text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  wk text := to_char(now() at time zone 'Asia/Seoul', 'IYYY-IW');
  cur public.weekly_scores%rowtype;
  nick text;
begin
  if uid is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_score < 0 or p_score > 10000000000 then return jsonb_build_object('ok', false, 'reason', 'out_of_range'); end if;
  if p_character !~ '^[a-z]{2,16}$' then return jsonb_build_object('ok', false, 'reason', 'bad_character'); end if;
  select nickname into nick from public.profiles where id = uid;
  select * into cur from public.weekly_scores where user_id = uid and week = wk for update;
  if found then
    if cur.updated_at > now() - interval '60 seconds' then return jsonb_build_object('ok', false, 'reason', 'too_fast'); end if;
    if p_score <= cur.score then return jsonb_build_object('ok', true, 'score', cur.score); end if;
    update public.weekly_scores set score = p_score, nickname = coalesce(nick, cur.nickname), character = p_character, updated_at = now()
      where user_id = uid and week = wk;
  else
    insert into public.weekly_scores (user_id, week, score, nickname, character) values (uid, wk, p_score, coalesce(nick, '방송인'), p_character);
  end if;
  return jsonb_build_object('ok', true, 'score', p_score, 'week', wk);
end $$;

-- 함수는 로그인한 사람만 부를 수 있게
revoke execute on function public.push_save(smallint, jsonb, bigint, jsonb, timestamptz, boolean) from public, anon;
revoke execute on function public.claim_mail(uuid) from public, anon;
revoke execute on function public.submit_score(bigint, text) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.push_save(smallint, jsonb, bigint, jsonb, timestamptz, boolean) to authenticated;
grant execute on function public.claim_mail(uuid) to authenticated;
grant execute on function public.submit_score(bigint, text) to authenticated;
