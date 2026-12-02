# Crazy Plaza

기존 Vite / TypeScript / Three.js 광장 게임에 Node.js + Google OAuth + PostgreSQL 계정 저장을 추가한 프로젝트입니다. Supabase는 현재 실행 경로에서 사용하지 않습니다.

## 구현한 내용

- 기존 맵, 캐릭터, WASD 이동, 마우스 조준, 공격, 충돌, 카메라 유지
- Google 로그인 / HttpOnly 쿠키 세션 / 로그아웃 / 최초 닉네임
- PostgreSQL 사용자·프로필·세션 영속 저장: API 재시작 후에도 로그인 유지(7일 만료)
- 새 계정(구글·게스트) 기본템: 오리·주먹 1개·뿅망치 1개·1,000골드·라이트닝 스킬. 중복 로그인과 동시 가입은 DB 트랜잭션으로 처리
- 첫 화면 메뉴: 광장 입장 · 캐릭터 · 상점 · 뽑기 (상점·뽑기·관리자 기능은 준비 중)
- DB 역할 USER / SUPER_ADMIN. 관리자 판정은 매 세션 조회 시 DB에서 확인
- 배포: PostgreSQL 설치, DB/최소 권한 계정 생성, 비밀번호 자동 생성, SQL migration, API systemd 서비스, Caddy 프록시, 백업, 환경변수 변경 감지
- 재배포는 /etc/crazy-plaza/server.env와 PostgreSQL 데이터를 보존

## 현재 실제 배포 상태

2026-12-02 기준 이 버전이 https://crazyplaza.kro.kr 에 배포되어 있습니다(릴리스 `20261202-074900-29642`). Lightsail 서버에서 API(crazy-plaza-auth), Caddy, PostgreSQL이 실행 중이며 `/api/health`가 `{"ok":true}`를 반환합니다. 게스트로 광장에 들어가 플레이할 수 있습니다.

- **Google 로그인은 아직 꺼져 있습니다.** 서버가 `configured:false`를 보고하고 화면에 "Google 로그인 준비 중"이 표시됩니다. 아래 절차대로 `.env`에 Google 값을 넣고 다시 배포하면 켜집니다.
- 빌드, 인증 테스트, 광장 테스트는 통과했습니다. PostgreSQL 통합 테스트는 로컬에 DB가 없어 건너뜁니다. Google 실계정 로그인 테스트는 아직 하지 않았습니다.
- Windows PowerShell이 SSH로 넘기는 값 앞에 BOM 문자를 붙여 서버의 OAuth 단계가 실패하던 문제를 `deploy/provision-postgres.sh`에서 BOM을 제거하도록 고쳤습니다.

## 운영 환경에서 OAuth 값만 입력하기

대상은 Ubuntu 24.04 Lightsail 15.164.9.105입니다. 기존 Node.js 22.12+와 Caddy 설치를 사용합니다. DB는 같은 인스턴스의 PostgreSQL 16이며 추가 유료 DB 인스턴스를 생성하지 않습니다.

프로젝트 루트의 `.env`에 아래 두 값을 채운 뒤 `npm.cmd run deploy`를 실행합니다. 배포는 Google 값만 SSH로 전달하고 서버의 `/etc/crazy-plaza/server.env`에 반영합니다. DB 연결 설정은 유지됩니다. 두 칸을 비우면 서버의 기존 Google 설정을 유지합니다.

```dotenv
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Google Auth Platform → Clients → Web application:

| 항목 | 값 |
| --- | --- |
| 이름 | Crazy Plaza Web |
| JavaScript 원본 | https://crazyplaza.kro.kr |
| 리디렉션 URI | https://crazyplaza.kro.kr/api/auth/google/callback |

Google Cloud의 Branding/Audience 설정과 OAuth 클라이언트 생성은 필요합니다. 테스트 상태이면 사용할 Google 계정을 테스트 사용자에 추가합니다. 도메인의 정상 HTTPS 인증서가 필요합니다. 기존 kro.kr 발급 한도 오류는 이 코드 변경과 별개이며, 발급 완료를 확인해야 합니다. Google 클라이언트 Secret은 서버 환경변수에만 보관합니다.

## 배포 (기본: 배포.cmd)

git push와 배포는 따로입니다. `main`에 push해도 배포되지 않습니다.
배포는 프로젝트 폴더의 `배포.cmd`를 더블클릭하거나 PowerShell에서 `npm.cmd run release`를 실행합니다(`deploy/Release.ps1`).

1. `main`인지, 커밋 안 된 변경이 없는지 확인하고 GitHub과 맞춤(받기/올리기)
2. 로컬 확인: test:plaza, test:auth, build(타입 검사 포함)
3. "배포할까요? (y/n)"
4. GitHub Actions `배포` 워크플로 실행 → 서버에서 다시 빌드·테스트 → 묶음을 Lightsail로 전송 → 서버가 DB 백업·마이그레이션·API 재시작
5. https://crazyplaza.kro.kr/api/health 확인

GitHub 웹의 Actions 탭 → `배포` → "Run workflow" 버튼으로도 같은 배포를 할 수 있습니다.

- 저장소 시크릿 `LIGHTSAIL_SSH_KEY`: 배포 전용 키(이 PC의 `~/.ssh/crazy-plaza-github-actions`)의 개인 키
- 서버에는 이 키가 `restrict,command="/usr/local/sbin/crazy-plaza-ci-deploy"`로 등록되어 배포 스크립트(`deploy/ci-deploy.sh`)만 실행할 수 있습니다.
- 서버 호스트 키는 `deploy/known_hosts`로 고정합니다.
- Google 로그인 값은 보내지 않으므로 서버의 기존 값이 유지됩니다. Google 값을 바꿀 때만 아래 로컬 배포를 사용하세요.

## 이 PC에서 직접 배포

이 프로젝트 폴더에서 (PowerShell, Git Bash 아님):

```powershell
npm.cmd run deploy
```

deploy/Deploy.ps1이 프론트 빌드 → 테스트 → 비밀값을 제외한 묶음 생성 → SSH 업로드 → PostgreSQL provision/migration → 새 릴리스 → DB readiness 검사 → Caddy 적용을 수행합니다.

기본 SSH 키는 ~/.ssh/crazy-plaza-deploy 입니다. 다른 키이면:

```powershell
powershell -NoProfile -File deploy/Deploy.ps1 -KeyPath "C:\실제경로\키.pem"
```

서버 package-lock은 최초 서버 의존성 설치 후 /var/lib/crazy-plaza/server-package-lock.json에 저장하고 이후 같은 의존성의 배포에 재사용합니다. 로컬 환경에서는 npm registry 접속 차단으로 pg 설치/lock 생성을 마치지 못했습니다. 첫 배포에는 서버에서 apt 저장소와 npm registry에 연결할 수 있어야 합니다.

SSH 없이 Lightsail 브라우저 SSH를 쓰는 경우 배포 묶음 Crazy-Plaza-Postgres.tar.gz를 서버 홈에 업로드한 뒤:

```bash
mkdir -p ~/crazy-plaza-postgres-upload
tar -xzf ~/Crazy-Plaza-Postgres.tar.gz -C ~/crazy-plaza-postgres-upload
bash ~/crazy-plaza-postgres-upload/deploy/provision-postgres.sh
```

OAuth 값이 비어 있어도 DB와 API를 먼저 배포합니다. 로그인 버튼은 준비 중 상태를 안내하고 게스트 플레이가 가능합니다.

## 배포 디렉터리

| 위치 | 내용 |
| --- | --- |
| /etc/crazy-plaza/server.env | 비밀값, 배포와 분리. 소유자만 읽기/쓰기 |
| /opt/crazy-plaza/releases/ | 버전별 프론트·API |
| /opt/crazy-plaza/current | 현재 API/프론트 릴리스 |
| /srv/crazy-plaza | 현재 릴리스 dist 링크 |
| /var/lib/postgresql/ | PostgreSQL 영속 데이터 |
| /var/backups/crazy-plaza/ | 배포 전 DB 백업 + 야간 DB 백업 |

DB/API는 127.0.0.1에만 바인딩합니다. 5432와 8080은 Lightsail 방화벽에서 공개하지 않습니다. Caddy의 80/443만 공개합니다. 스크립트는 DB가 외부 주소를 listen하면 중단합니다.

새 릴리스가 DB health 검사에 실패하면 이전 current 링크로 되돌리고 공개 프론트는 바꾸지 않습니다. SQL은 자동 역마이그레이션하지 않습니다. 이후 변경도 기존 버전과 호환되는 추가 마이그레이션으로 관리해야 합니다. 최초 설치에는 이전 API가 없으므로 장애 시 기존 정적 게임만 유지합니다.

## DB와 보안

db/migrations/001_accounts.sql에 users, profiles, characters, weapons, user_characters, user_weapons, user_roles, draw_history, sessions, schema_migrations를 정의했습니다. migrations는 버전 기록과 advisory lock을 사용합니다.

- crazy_plaza_owner: 로그인 불가능한 스키마 소유자
- crazy_plaza_app: 웹 API 전용 최소 권한 계정. 슈퍼유저·DB 생성·역할 생성 불가
- 앱 역할에는 골드·아이템·관리자 역할의 직접 쓰기 권한을 주지 않음
- 최초 지급은 제한된 DB 함수로만 처리하며 중복 지급되지 않음
- 닉네임은 DB 함수에서 형식·최초 설정·대소문자 무시 중복 검증
- DB를 브라우저에 직접 공개하지 않음. 모든 사용자 조회는 서버에서 검증된 세션의 user_id로 제한
- 세션 토큰은 브라우저의 Secure/HttpOnly/SameSite=Lax 쿠키에만, DB에는 SHA-256 해시로 저장
- Google 토큰은 서버에서 교환하고 Google UserInfo HTTPS 응답으로 신원을 확인. 브라우저 프로필/임의 JWT 내용은 신뢰하지 않음
- 로그인 state·PKCE, 콜백 재사용 방지, 변경 요청 Origin 확인
- Supabase SQL/어댑터는 이전 참고 자료이며 현재 실행하지 않음

슈퍼 관리자 수동 지정: 본인 Google 계정으로 먼저 로그인한 뒤, 서버에서 다음 명령으로 UUID/이메일/Google subject를 확인합니다.

```bash
sudo -u postgres psql -d crazy_plaza
```

```sql
SELECT id,email,google_sub FROM plaza.users;
-- 본인 계정과 Google subject를 확인한 UUID만 사용:
UPDATE plaza.user_roles SET role='SUPER_ADMIN'
WHERE user_id='확인한-본인-UUID'::uuid RETURNING user_id,role;
```

다른 사용자를 자동 관리자 승격하지 않습니다. 관리자 게임 기능은 아직 구현하지 않았습니다.

## 상태 확인과 백업

```bash
curl -fsS http://127.0.0.1:8080/api/health
curl -fsS https://crazyplaza.kro.kr/api/auth/config
sudo systemctl status crazy-plaza-auth --no-pager
sudo journalctl -u crazy-plaza-auth -n 40 --no-pager
sudo systemctl list-timers crazy-plaza-backup.timer
sudo /usr/local/sbin/crazy-plaza-backup
```

매일 한국 시간 04:00 이후 DB 백업을 만듭니다. 성공한 야간 백업은 14일 보관하고 배포 전 백업은 별도 유지합니다. 로컬 디스크 백업이므로 인스턴스/디스크 손실까지 보호하지 않습니다. 외부 백업과 복원 훈련은 후속 작업입니다.

## 로컬 개발과 테스트

Node.js 22.12+ 및 별도 로컬 PostgreSQL이 필요합니다. .env.example을 .env로 복사하고 연결 문자열과 로컬 Google 설정을 넣습니다. Google callback은 http://localhost:5173/api/auth/google/callback 입니다.

```powershell
npm.cmd ci
npm.cmd install --prefix server --ignore-scripts
npm.cmd run auth
# 다른 터미널:
npm.cmd run dev -- --port 5173 --strictPort
```

```powershell
npm.cmd run build
npm.cmd run test:auth
```

PostgreSQL 통합 테스트는 운영 DB가 아닌 이름이 _test로 끝나는 별도 DB에 migrations를 적용하고 TEST_DATABASE_URL을 해당 앱 계정으로 지정할 때만 실행합니다. 미지정 시 건너뜁니다. 테스트 전용 계정 데이터를 생성하므로 운영 DB를 사용하지 마세요.

## 조작

WASD 이동, Shift 달리기, Space 점프(벤치·화단·쿠션·침대 위로 올라갈 수 있음), Ctrl 구르기(무적, 쿨타임 4초), 마우스로 조준하고 좌클릭으로 공격합니다. 1·2·3은 그 칸에 장착한 스킬을 마우스가 가리키는 곳에 씁니다. I는 가방, K는 스킬, E는 문 열기/닫기(가방이 열려 있으면 고른 아이템 장착), M은 전체 지도, H는 조작 안내입니다. 화면 오른쪽 가운데의 가방·스킬 버튼으로도 열 수 있습니다.

- 무기마다 별(★)과 보유 개수가 있고 계정(구글·게스트)별로 DB에 저장됩니다. 같은 무기 2개를 합치면 별이 하나 오릅니다(가방에서 강화). 지금은 무기를 더 얻는 방법(뽑기)이 아직 없습니다.
- 주먹: 기본은 잽 한 방, ★ 원투, ★★ 원투쓰리(세 번째가 가장 셉니다).
- 뿅망치: 기본은 한 번 크게 휘두르기, ★ 붕붕 두 번 휘두르기. ★★는 준비 중입니다. 들고 있을 때는 손에 쥐고 앞으로 45도쯤 기울여 듭니다.
- 카타나: 빠른 무기. 기본은 45도 대각선 베기(15), ★ 반대 대각선으로 한 번 더 베어 X자(15), ★★ 슈슈슈슈슉 찌르기 연타 후 돌진 찌르기(20, 더 길고 좁게). 상점·뽑기가 생기기 전까지는 모든 계정에 1개씩 지급됩니다.
- 가방에는 계정이 가진 무기만 보이고, 서버도 가진 무기만 들 수 있게 막습니다.
- 스킬(K): 얻은 스킬만 가방처럼 보여 줍니다. 스킬은 3칸까지 장착하고(이 브라우저에 기억) 1·2·3 키로 씁니다.
- 라이트닝: 마우스가 가리키는 땅(최대 13m)에 경고 원이 뜨고 0.38초 뒤 번개가 내리쳐 반경 1.9m 안의 다른 플레이어에게 50 피해와 넉백을 줍니다. 쿨타임 6초, 구르기 무적으로 피할 수 있습니다.
- 집 13채에 들어갈 수 있습니다. 문 앞에서 E로 열고 닫으며, 문 상태는 모든 플레이어가 공유합니다. 집 안이나 집 바로 뒤에 있으면 지붕과 윗벽이 20%만 보이게 흐려집니다.
- 분수대는 큰길 네 방향이 만나는 교차점 한가운데에 있고, 물줄기·떨어지는 물·물결이 움직입니다.
- 오리 색은 플레이어 번호로 정해져 누구 화면에서나 같습니다.
- 내 오리는 키를 누르는 즉시 움직이고(예측 이동), 서버 응답이 오면 차이만 부드럽게 보정합니다.

## 폴더 구조

- `src/main.ts` 게임 루프와 연결, `src/core/` 입력·카메라·소리·도형, `src/net/` 서버 통신과 로그인
- `src/character/` 오리 캐릭터, `src/weapons/` 무기 정의·전투 동작·보유 무기, `src/world/` 맵·분수대·지도(도시 `City.ts`, 빌딩 층 `Towers.ts`, 정글 `Jungle.ts`, 광장들 `Plazas.ts`), `src/skills/` 스킬 효과·장착 칸, `src/ui/` 로비·가방·스킬 가방·단축칸
- `server/index.mjs` HTTP API, `server/game/room.mjs` 광장 방(서버 판정), `server/db/postgres.mjs` DB 저장소, `server/tests/` 테스트
- `server/shared/` 서버와 클라이언트가 함께 쓰는 규칙: `world.mjs`(맵·충돌·점프 물리, 계단·층·턱), `terrain.mjs`(길·강·호수·광장·워프), `city.mjs`(구름 도시: 도로·건물·가로 시설), `jungle.mjs`(정글: 신전·폭포·나무 집), `towers.mjs`(들어가서 계단으로 오르는 빌딩), `weapons.mjs`(무기 수치·별·콤보), `skills.mjs`(스킬 수치), `cars.mjs`(탈것), `props.mjs`(쓰러지는 소품), `names.mjs`(명령어에 쓰는 이름·별칭)
- `db/migrations/` DB 스키마 변경(001 계정, 002 게스트, 003 무기 별·보유 개수, 004 스킬 보유, 006 카타나, 007 파도 스킬·관리자 지급 함수, 008 폭죽 스킬 — 005는 캐릭터 작업용으로 비워 둠)
- `CATALOG.md` 무기·도구·옷·탈것·스킬·소품·장소 목록과 관리자 명령어(/tp /goto /heal /give /summon /skill /money)

광장에 입장한 게스트와 로그인 사용자는 하나의 공간을 공유합니다(동시 최대 32명). 서버가 이동·장애물·타격·넉백·체력·리스폰을 판정합니다. 광장 데이터를 가져오지 못하면 연결을 재시도하며 잠시 혼자 둘러볼 수 있습니다. 서버 재시작이나 로비 복귀 시 광장 위치는 초기화됩니다.

분수 광장 바깥에 달빛 장터, 물결 연못, 토끼풀 정원, 쿠션 링이 있습니다. `npm.cmd run test:plaza`로 공유 위치, 전투 판정, 별에 따른 콤보, 뿅망치, 문 열고 닫기, 점프, 이동과 구르기 쿨타임을 검증합니다.

PROJECT_PLAN.md에 상태와 후속 로드맵을 기록합니다.

