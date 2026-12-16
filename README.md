# Crazy Plaza

기존 Vite / TypeScript / Three.js 광장 게임에 Node.js + Google OAuth + PostgreSQL 계정 저장을 추가한 프로젝트입니다. Supabase는 현재 실행 경로에서 사용하지 않습니다.

## 구현한 내용

- 기존 맵, 캐릭터, WASD 이동, 마우스 조준, 공격, 충돌, 카메라 유지
- Google 로그인 / HttpOnly 쿠키 세션 / 로그아웃 / 최초 닉네임(닉네임 없는 계정은 들어오자마자 정하는 창이 뜸, `나중에` 가능)
- PostgreSQL 사용자·프로필·세션 영속 저장: API 재시작 후에도 로그인 유지(7일 만료)
- 신규 게스트는 100G로 시작합니다. 새 Google 계정은 0G로 시작해 첫 로그인 보상 1,000G를 한 번 수령할 수 있습니다. 기본 캐릭터와 장비는 오리·맨손 1개·뿅망치 1개입니다.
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

## AI 오리 (Claude Haiku) 키

AI 오리는 Claude API(`claude-haiku-5-5`)로 대답합니다. 키가 없으면 오리는 따라다니기만 하고 "AI가 연결되지 않았다"고 알려 줍니다.

1. Claude Console(platform.claude.com)에서 API 키를 만듭니다(본인이 직접).
2. 프로젝트 루트 `.env`에 한 줄을 넣습니다. 값은 채팅이나 다른 곳에 붙여 넣지 않습니다.
   ```dotenv
   ANTHROPIC_API_KEY=sk-ant-...
   ```
3. 배포하면 `deploy/oauth-env.mjs`가 Google 값과 함께 서버 `/etc/crazy-plaza/server.env`에 반영합니다. 키 칸을 비워 두면 서버의 기존 키를 그대로 둡니다.

비용 제한: 주인 한 명당 최근 1시간에 0.1달러(`server/shared/aiduck.mjs`의 `hourUsd`)를 넘으면 쉬고, 서버 전체로 하루 `AIDUCK_DAILY_USD`(기본 3달러)를 넘으면 모든 오리가 쉽니다.

## 맵 편집기

`맵편집기.cmd`를 실행하면 로컬 API와 화면 서버가 준비된 뒤 편집기(`http://127.0.0.1:5181/map-editor.html`)가 열립니다. 고정 지형 위에 도로, 물길, 물체와 식물을 따로 그립니다. 물체를 옮기면 원래 자리가 바로 드러나고, 편집을 마치면 게임과 같은 규칙으로 풀과 주변 소품을 다시 배치합니다. **이름 표시**를 끄면 지도를 가리는 지명과 시설 이름이 사라집니다.

- 고르기와 옮기기: 클릭하면 가까운 건물·차량·도로 중 가장 가까운 것이 골라지고, 누른 채 끌면 바로 옮겨집니다. 우클릭(또는 휠 버튼) 드래그와 빈 곳 드래그는 화면 이동, 휠은 확대입니다. 마우스를 올리면 클릭될 대상이 테두리로 보입니다.
- 물체: 왼쪽에서 집(소형주택·중형주택·아파트A·대저택), 상점, 차량을 골라 클릭해 놓습니다(Shift+클릭으로 계속 놓기). 중형주택은 모두 9채까지, 아파트A는 4동까지, 대저택은 기본 한 채를 포함해 네 채까지 배치할 수 있습니다. 중형주택·상점의 현관 길과 주차장 길은 건물을 따라오고, 대저택 진입로는 옮긴 자리에서 가장 가까운 길(지운 길 제외)까지 저절로 이어집니다. 소형주택(집)은 주소와 주차장이 함께 이동하며 파란 P로 주차장을 표시합니다. 두 소형주택의 지붕색은 오른쪽에서 선택합니다.
- Shift를 누르고 드래그해 여러 물체와 영역 안의 도로를 선택한 다음 한꺼번에 끌어 옮깁니다. 도로 끝을 현관과 주차장 가까이 가져가면 달라붙습니다. Alt를 누르면 자유롭게 놓습니다.
- 전체 지도 옆 NPC 메뉴에서 코코아 할머니와 구세군을 선택해 끌거나 좌표를 입력합니다. 구세군은 따로 이동시키기 전까지 자선냄비를 따라갑니다. 관리자.cmd의 NPC 메뉴에서 위치를 저장하면 바로 반영되고 서버 재시작 후에도 유지됩니다. 편집기에서 해당 NPC의 기본 좌표를 바꿔 배포하면 새 기본 좌표가 우선합니다.
- 명소: 전망대·계단 피아노·트램펄린·무대·회전목마·놀이터·미로·꽃시계·물의 정원을 "명소" 목록에서 눌러 찾아가 끌어 옮깁니다. 이어진 길의 끝과 벤치·관객석이 따라갑니다.
- 상점과 주요 시설: 봇 SHOP·자동차 가게는 **상점**, 보드게임 카페·크레이지 센터 등은 **주요 시설**에서 찾을 수 있습니다. 출입구와 시설별 상호작용 위치도 함께 이동합니다.
- **나무·바위·소품 선택**을 켜고 확대하면 나무, 바위, 벤치와 가로등을 하나씩 옮길 수 있습니다. 풀과 꽃은 자동으로 배치됩니다.
- **삭제한 기본 도로**에서 도로 이름을 누르면 복구할 구간이 빨간 점선으로 보입니다. 목록에서 **복구**를 누르면 기본 모양으로 돌아옵니다. 직접 그린 길의 삭제나 기본 도로를 지우기 직전의 편집 내용은 Ctrl+Z로 되돌릴 수 있습니다.
- 호수와 자연: 별빛 호수·갈대 호수·물결 연못·온천 두 곳·모닥불 야영지·갈림길·풍차를 같은 방식으로 옮깁니다. **두 호수 사이 물길**을 선택하면 도로처럼 점을 옮기거나 더하고 지울 수 있으며, 오른쪽에서 폭을 바꿀 수 있습니다. 물길 양 끝과 선착장·보트는 호수를 따라가고, 다리는 새 물길에 맞춰집니다.
- 아파트A(`server/shared/apartments.mjs`, `src/world/Apartments.ts`): 32×20m 직사각형 5층, 층마다 두 세대(101·102호…). 정면(지도 아래쪽, +z) 가운데 큰 현관 하나 → 안쪽 복도 → 끝에 엘리베이터(층 선택 창)와 계단(옥상까지). 세대 문은 복도 양쪽. 세대마다 현관·거실·부엌(식탁)·방(옷장)·화장실(거울 세면대), 창문 5개(어두운 유리라 밖에서 안이 안 보임). 안에서는 지금 있는 곳(복도 또는 그 집)만 보이고 나머지는 벽 덩어리로 그립니다. 그 층의 벽은 허리 높이로 잘라 위에서 들여다보듯 보이고(좀보이드식), 집 안에서 보는 복도는 어둡게 깔립니다. 실내에는 눈이 내리지 않습니다.
- 가려진 건물: 오리가 건물 뒤에 있으면 그 건물은 안이 보이지 않고 외벽 전체가 20% 정도로 반투명해집니다(`src/world/Ghost.ts`, 도시 건물은 `src/core/shapes.ts`).
- 택시(`server/shared/taxi.mjs`, `server/game/taxi.mjs`, `src/ui/TaxiMeter.ts`): 광장 순환도로를 3대가 돕니다. 휴대폰 → 전화 → 크레이지 택시로 부르면 가장 가까운 택시가 길가로 오고, 조수석(F)에 타서 지도(M) 우클릭 → "정말 가시겠습니까?" → 출발, 미터기(기본 30G + 10m마다 1G)는 도착하면 결제됩니다. 도중에 내리면 "손님?", 멀어지면 택시로 쫓아와 들이받고, 세 번 놓치면 내려서 AK-47을 쏩니다. 쓰러지면 미터기 요금을 가져갑니다(게스트는 무료).
- AK-47(`ak47`): 좌클릭을 누르고 있으면 1초에 4발 연사, 30발 뒤 5초 재장전. 기본 지급하지 않습니다(관리자 /give).
- 회전: Q/E 15°, Shift+Q/E 90°, 또는 오른쪽 칸의 버튼·각도 입력. 소형주택·오리 상점·캡슐 뽑기점·중형주택·아파트A·대저택은 게임 안 방·문·가구가 한 방향으로 지어져 있어 아직 돌릴 수 없습니다.
- 도로: 종류를 골라 점을 찍고 Enter. "곡선으로 잇기"로 부드럽게 이을 수 있습니다. 기존 도로도 골라서 점 이동, 폭, 보도블록/아스팔트, 삭제가 됩니다. 도로 위 더블클릭으로 점 추가, 점을 누르고 Delete(또는 점 우클릭)로 점 삭제. 누른 채 끌면 손으로 그리듯 점이 찍히고, 다른 길 가까이 찍거나 끈 점은 그 길(끝점 우선)에 붙습니다(Alt: 붙이지 않기). "한 바퀴로 잇기"로 둘레길을 만들 수 있고, **둘레길(호숫길)** 도구로 호수를 클릭하면 호숫가를 도는 길이, 다른 곳은 가운데와 반지름을 찍으면 원형 길이 생깁니다. 광장 순환도로·정글 흙길·전망대 길도 고치거나 삭제할 수 있습니다. 동시에 겹치는 도로는 오른쪽 **겹침 순서**에서 어느 쪽을 위에 그릴지 정합니다. 길을 붙이면 합류부에서 차선과 경계가 정리되며, 도로는 배경과 따로 그려서 삭제 직후 배경이 보입니다. 도시 안 도로와 도시 순환도로도 일반 도로처럼 옮기거나 포장·폭을 바꾸고 지울 수 있습니다.
- 그 밖에: Ctrl+Z/Ctrl+Y 되돌리기·다시, Ctrl+D 복제, Delete 삭제, 방향키로 0.1m(Shift 1m) 이동, Esc 선택 해제.

**바로 적용**을 켜 두면(기본) 바꿀 때마다 `server/shared/map-layout.json`에 저장되어, 보고 있는 게임 탭은 새로 열리고(뒤에 있는 탭은 볼 때 새로 열림) `로컬실행.cmd`의 API 서버도 다시 켜집니다(메모리 기록 초기화). 끄면 **게임에 적용**(Ctrl+S)을 누를 때만 저장합니다. 파일이 편집기 밖에서 바뀌면(git 등) 편집기가 다시 읽습니다. 운영 서버에 반영하려면 이 파일을 커밋·배포하세요.

## 배포 (기본: 배포.cmd)

git push와 배포는 따로입니다. `main`에 push해도 배포되지 않습니다.
배포는 프로젝트 폴더의 `배포.cmd`를 더블클릭하거나 PowerShell에서 `npm.cmd run deploy:now`를 실행합니다(`deploy/DeployNow.ps1`).
커밋·push 없이 **지금 작업 폴더에 있는 그대로** 이 PC에서 서버로 올립니다.

1. 브랜치·마지막 커밋·커밋 안 된 파일 수 표시
2. 로컬 확인: test:plaza, test:auth, build(타입 검사 포함)
3. "배포할까요? (y/n)"
4. 빌드 묶음을 SSH(`~/.ssh/crazy-plaza-deploy`)로 Lightsail에 전송 → 서버가 DB 백업·마이그레이션·API 재시작 (`.env`의 Google 값도 반영)
5. https://crazyplaza.kro.kr/api/health 확인

GitHub에 안 올린 작업도 그대로 나가므로, 배포한 작업은 나중에 커밋해 `main`에 올려 두세요. 아래 GitHub 방식으로 배포하면 그때의 `main`으로 서버가 다시 덮입니다.

### GitHub 방식 (`npm.cmd run release`, `deploy/Release.ps1`)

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
- 닉네임은 DB 함수에서 형식·최초 설정·대소문자 무시 중복 검증. 회원은 한 번만 정하고, 이후 변경은 관리자 프로그램(회원 가방 탭의 `닉네임 바꾸기`, DB 024)으로만 하며 광장 안 이름도 바로 바뀜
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

WASD 이동, Shift 달리기, Space 점프(벤치·화단·쿠션·침대 위로 올라갈 수 있음), Ctrl 구르기(무적, 쿨타임 4초), 마우스로 조준하고 좌클릭으로 공격합니다. 1·2·3은 그 칸에 장착한 스킬을 마우스가 가리키는 곳에 씁니다. I는 가방, K는 스킬, E는 문 열기/닫기(가방이 열려 있으면 고른 아이템 장착), M은 전체 지도(미니맵과 전체 지도는 화면에서 보는 방향에 맞춰 돌아가 있어 화면 위쪽이 지도 위쪽), H는 조작 안내입니다. 화면 오른쪽 가운데의 가방·스킬 버튼으로도 열 수 있습니다.

- 같은 무기를 다시 얻을 때마다 경험치가 1 오릅니다. 0성에서 1, 1성에서 2, 2성에서 3을 채우면 자동으로 다음 별이 됩니다. 처음 얻은 무기까지 총 7개면 최고 등급인 3성입니다.
- 주먹은 잽, 원투, 3연타 순으로 성장하고 3성부터 길게 누르면 반복 공격합니다. [무기별 성장표와 예상 티어](WEAPON_TIERS.md)에서 17종의 효과를 확인하세요.
- 망치와 뿅망치는 기본으로 한 번, ★에서 두 번 크게 휘두릅니다. 나무 망치는 피해 25를 주고, 뿅망치는 피해 1을 주며 더 멀리 밀어냅니다.
- 칼: 빠른 무기. 기본은 45도 대각선 베기(15), ★ 반대 대각선으로 한 번 더 베어 X자(15), ★★ 네 번 찌르기와 마무리 찌르기에 피해가 나뉩니다(3+3+3+3+8). 맞은 캐릭터는 밀려나지 않습니다. 관리자가 `/give`로 지급할 수 있습니다.
- 가방에는 계정이 가진 무기만 보이고, 서버도 가진 무기만 들 수 있게 막습니다.
- 스킬(K): 얻은 스킬만 가방처럼 보여 줍니다. 스킬은 3칸까지 장착하고(이 브라우저에 기억) 1·2·3 키로 씁니다.
- 라이트닝: 마우스가 가리키는 땅(최대 13m)에 경고 원이 뜨고 0.38초 뒤 번개가 내리쳐 반경 1.9m 안의 다른 플레이어에게 50 피해와 넉백을 줍니다. 쿨타임 6초, 구르기 무적으로 피할 수 있습니다.
- 집 13채에 들어갈 수 있습니다. 문 앞에서 E로 열고 닫으며, 문 상태는 모든 플레이어가 공유합니다. 집 안이나 집 바로 뒤에 있으면 지붕과 윗벽이 20%만 보이게 흐려집니다.
- 분수대는 큰길 네 방향이 만나는 교차점 한가운데에 있고, 물줄기·떨어지는 물·물결이 움직입니다.
- 오리 색은 플레이어 번호로 정해져 누구 화면에서나 같습니다.
- 내 오리는 키를 누르는 즉시 움직이고(예측 이동), 서버 응답이 오면 차이만 부드럽게 보정합니다.

## 폴더 구조

- `src/main.ts` 게임 루프와 연결, `src/core/` 입력·카메라·소리·도형, `src/net/` 서버 통신과 로그인
- `src/character/` 오리 캐릭터, `src/weapons/` 무기 정의·전투 동작·보유 무기, `src/world/` 맵·분수대·지도(도시 `City.ts`, 들어가는 건물·가림 잘라내기 `Buildings.ts`, 정글 `Jungle.ts`, 광장들 `Plazas.ts`, 고정 배경 묶기 `merge.ts`, 같은 모양 찍어내기(나무·벤치·가로등·꽃·덤불·정글 풀·도시 소품) `stamps.ts`, 화면 밖 구역·아바타·문을 그리기에서 빼는 `cull.ts`), `src/skills/` 스킬 효과·장착 칸, `src/ui/` 로비·가방·스킬 가방·단축칸
- `server/index.mjs` HTTP API, `server/game/room.mjs` 광장 방(서버 판정), `server/db/postgres.mjs` DB 저장소, `server/tests/` 테스트
- `server/shared/` 서버와 클라이언트가 함께 쓰는 규칙: `world.mjs`(맵·충돌·점프·수영 물리, 계단·층, 물 깊이), `terrain.mjs`(길·강·호수·광장·워프), `city.mjs`(구름 도시: 도로·건물·가로 시설), `jungle.mjs`(정글: 신전·폭포·나무 집), `buildings.mjs`(들어가서 계단으로 옥상까지 오르는 건물: 종류별 방·가구), `blob.mjs`(둥근 영역), `weapons.mjs`(무기 수치·별·콤보), `skills.mjs`(스킬 수치), `cars.mjs`(탈것), `props.mjs`(쓰러지는 소품), `names.mjs`(명령어에 쓰는 이름·별칭)
- `db/migrations/` DB 스키마 변경(001 계정, 002 게스트, 003 무기 별·보유 개수, 004 스킬 보유, 006 카타나, 007 파도 스킬·관리자 지급 함수, 008 폭죽 스킬 — 005는 캐릭터 작업용으로 비워 둠)
- `server/shared/npcs.mjs` 관리자 프로그램 NPC 탭의 NPC 설정 검사(외모·크기·자세·성향·무기·퀘스트·마무리 대화), DB 026, 우는 아이 기본값 DB 027, 반복 퀘스트 DB 028, 화이트리스트(관리자 프로그램 화이트리스트 탭) DB 029, 구세군 자선냄비 DB 030
- `server/shared/boardgames.mjs` 야외 보드게임 카페(테이블·의자·게임 목록, 할리갈리 카드 규칙 값), `server/game/halligalli.mjs` 할리갈리 진행(서버가 판정)
- `src/ui/TalkDialog.ts` 퀘스트 마무리 대화창(다음 버튼으로 진행, 그동안 캐릭터 고정)
- `src/weapons/MeleeModels.ts` 손에 드는 근접 무기 모델(경찰봉·칼, 망치 묶음): 오리와 로봇 NPC가 같이 씀
- `CATALOG.md` 무기·도구·옷·탈것·스킬·소품·장소 목록과 관리자 명령어(/tp /goto /heal /give /summon /skill /money)

광장에 입장한 게스트와 로그인 사용자는 하나의 공간을 공유합니다(동시 최대 32명). 서버가 이동·장애물·타격·넉백·체력·리스폰을 판정합니다. 광장 데이터를 가져오지 못하면 연결을 재시도하며 잠시 혼자 둘러볼 수 있습니다. 서버 재시작이나 로비 복귀 시 광장 위치는 초기화됩니다.

분수 광장 바깥에 달빛 장터, 물결 연못, 쿠션 링이 있습니다. `npm.cmd run test:plaza`로 공유 위치, 전투 판정, 별에 따른 콤보, 뿅망치, 문 열고 닫기, 점프, 이동과 구르기 쿨타임을 검증합니다.

PROJECT_PLAN.md에 상태와 후속 로드맵을 기록합니다.

