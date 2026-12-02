# 서버 (Supabase) 붙이기

게임은 서버 설정이 없어도 예전처럼 기기 저장만으로 돈다. 아래를 채우면 계정 · 클라우드 저장 · 서버 우편 · 이벤트 설정 · 주간 랭킹이 켜진다.

## 1. 프로젝트 만들고 DB 올리기

1. Supabase 대시보드에서 새 프로젝트를 만든다 (지역: Northeast Asia (Seoul) 권장).
2. 이 저장소에서 Supabase CLI로 연결하고 DB를 올린다.
   ```bash
   npx supabase login
   npx supabase link --project-ref <프로젝트 ref>
   npx supabase db push            # supabase/migrations/*.sql 적용
   npx supabase functions deploy delete-account
   ```
   CLI 없이 하려면 대시보드 → SQL Editor 에 `supabase/migrations/` 의 파일을 **이름 순서대로** 붙여 넣어 실행한다.
   - `20261201000000_init.sql` (계정 · 저장 · 우편 · 이벤트 · 주간 랭킹)
   - `20261202000000_stage5.sql` (일간 · 주간 · 월간 랭킹 보상 · 🏢 소속사 · 구매 기록) — init 다음에 실행해야 한다
3. 엣지 함수 환경 변수(대시보드 → Edge Functions → Secrets): `ALLOWED_ORIGINS=https://lunadein2022.github.io,http://localhost:5173`
   (`SUPABASE_URL` · `SUPABASE_ANON_KEY` · `SUPABASE_SERVICE_ROLE_KEY` 는 Supabase 가 자동으로 넣는다.)

## 2. 로그인 설정 (대시보드 → Authentication)

- **URL Configuration**
  - Site URL: `https://lunadein2022.github.io/Zero-to-Oshi/`
  - Redirect URLs: 위 주소와 `http://localhost:5173/`.
  - 여기 없는 주소로는 로그인 토큰이 가지 않는다.
- **Email**: 켠다. 비밀번호 대신 '로그인 링크'를 보낸다. 실서비스 전에는 SMTP(자체 메일 발송)를 붙인다. 기본 메일은 시간당 발송 수가 적다.
- **소셜 로그인(선택)**: Google · Kakao · Apple 중 켠 것만 `AUTH_PROVIDERS` 에 적는다. 켜지 않은 버튼은 보이지 않는다.

## 3. 웹 앱에 연결

- **배포(GitHub Pages)**: 저장소 → Settings → Secrets and variables → Actions → **Variables** 에 다음 값을 넣는다. 다음 배포부터 켜진다.
  - `SUPABASE_URL`: 대시보드 → Project Settings → API → Project URL
  - `SUPABASE_ANON_KEY`: 같은 화면의 anon public key
  - `AUTH_PROVIDERS`: 예 `google,kakao` (없으면 비움)
- **개발**: `.env.example` 을 `.env.local` 로 복사해 같은 값을 넣고 `pnpm dev`.

> anon key는 웹 앱에 그대로 들어가는 공개 값이다. 데이터 보호는 DB의 RLS(행 단위 보안)가 한다.
> **service_role 키는 절대 웹 앱 · 저장소에 넣지 않는다.**

## 4. 무엇이 어디에 있나

| 기능 | DB | 게임 코드 |
| --- | --- | --- |
| 프로필(닉네임) | `profiles` (가입하면 자동 생성) | `src/server/account.ts` |
| 클라우드 저장 | `saves` · `save_history`(이전 5개), 함수 `push_save` | `src/server/cloudSave.ts`, 규칙 `syncRules.ts` |
| 서버 우편 | `mail` · `mail_claims`, 함수 `claim_mail` | `src/server/remote.ts` → 게임 우편함으로 |
| 이벤트 켜고 끄기 | `events` | `src/events/` (이벤트 코드), `remote.ts` |
| 주간 랭킹 | `weekly_scores`, 함수 `submit_score` | 방송이 끝나면 팔로워 수를 올린다 |
| 기간 랭킹 · 순위 보상 | `rank_scores` · `rank_rewards`, 함수 `submit_scores` · `claim_rank_rewards` | 다음 접속 때 우편으로 |
| 🏢 소속사 | `agencies` · `agency_members`, 함수 `create_agency` · `join_agency` · `leave_agency` · `agency_contribute` · `agency_notice` | `src/ui/Online.tsx` |
| 💎 구매 기록 | `purchases` (실제 결제를 붙이면 서버만 기록) | `src/game/billing.ts`, `src/server/billing.ts` |
| 계정 삭제 | 엣지 함수 `delete-account` | 설정 → 계정 → 계정 삭제 |

### 운영 예시 (대시보드 SQL Editor)

```sql
-- 전체 우편: 점검 보상 (오늘부터 7일)
insert into public.mail (title, from_name, reward, ends_at)
values ('점검 보상', '운영팀', '{"stars":300,"tickets":3}', now() + interval '7 days');

-- 이벤트 켜기 (코드에 있는 이벤트 id 만)
insert into public.events (id, enabled, starts_at, ends_at, config)
values ('weekend_xp', true, '2026-12-05 00:00+09', '2026-12-08 00:00+09', '{"xp":0.5}')
on conflict (id) do update set enabled = excluded.enabled, starts_at = excluded.starts_at, ends_at = excluded.ends_at, config = excluded.config;
```

## 5. 보안 설계 요약

- **RLS와 쓰기 권한**
  - 모든 표에 RLS를 켰다.
  - 클라이언트는 본인 행만 읽는다. 이벤트는 켜진 것만, 랭킹은 로그인한 사람만 읽는다.
  - 표에 직접 쓰는 권한은 모두 뺐다. 쓰기는 검사하는 함수(RPC)로만 한다.
- **함수 보안**
  - 함수는 `security definer` + `search_path = ''` 로 만들어, 다른 스키마의 같은 이름 객체로 바꿔치기할 수 없다.
  - 본인 확인은 `auth.uid()` 로 한다. 요청 본문의 id 는 믿지 않는다.
- **저장**
  - 1MB 제한, 2초에 한 번만 저장된다.
  - `revision` 이 다르면 덮어쓰지 않고 '충돌'로 돌려준다. 게임은 이때 어느 쪽 진행을 쓸지 묻는다.
  - 덮어쓴 이전 저장은 5개까지 `save_history` 에 남는다.
- **우편 · 랭킹**
  - 우편은 계정당 한 번만 받는다. 기본키로 막아서, 여러 기기에서 동시에 눌러도 한 번이다.
  - 받은 보상은 게임이 아는 재화 · 상한 안으로만 지급한다 (`cleanReward`).
  - 랭킹 점수는 이번 주(서버 시각)에만, 오르기만, 1분에 한 번만 올라간다.
- **로그인**
  - 비밀번호를 저장하지 않는다 (이메일 링크 · 소셜).
  - PKCE 방식으로 주소에 토큰을 싣지 않는다. 돌아올 주소는 대시보드 허용 목록만 쓴다.

### 2단계 (유료 재화 · 경쟁 콘텐츠를 붙이기 전에 꼭)

지금은 게임 진행 계산이 기기에서 이뤄진다. 그래서 세이브를 조작하면 재화를 늘릴 수 있다. 랭킹 점수만 범위를 검사한다. 결제 · 유료 뽑기 · 보상 경쟁을 붙이기 전에 다음을 서버로 옮긴다.

1. **유료 재화**: 잔액을 서버 표에 두고, 결제 확인(웹훅) → 지급을 엣지 함수에서 한다.
2. **뽑기**: 서버 함수가 확률표로 뽑고 기록을 남긴다. 확률 공개 · 천장도 서버 기준으로 한다.
3. **랭킹**: 점수 근거(방송 기록)를 함께 올리고, 서버가 하루 증가량 상한을 검사한다.
