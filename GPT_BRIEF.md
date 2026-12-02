# Crazy Plaza — 처음 보는 사람(AI)용 설명서

## 한 줄 요약
브라우저에서 하는 3D 멀티플레이 캐주얼 난투 게임. 동물 캐릭터들이 큰 광장을 돌아다니며 무기·스킬로 서로 치고받는다.
실서비스: https://crazyplaza.kro.kr

## 기술 구성
- 클라이언트: Vite + TypeScript + Three.js (`src/`)
- 서버: Node.js HTTP 서버 하나 (`server/index.mjs`) + PostgreSQL
- 호스팅: AWS Lightsail 우분투 1대 (Caddy가 HTTPS 처리)
- 네트워크: 웹소켓이 아니라 HTTP 폴링. 클라이언트가 50ms마다 입력 전송, 서버가 33ms마다 판정하고 스냅샷 응답.
  - 서버가 모든 판정(이동, 충돌, 타격, 체력, 스킬)을 한다. 클라이언트는 예측 이동 후 서버 값으로 보정.
  - 서버·클라이언트가 같이 쓰는 규칙은 `server/shared/`에 있다. 규칙을 바꾸면 양쪽에 동시에 적용된다.

## 저장소와 작업 규칙 (중요)
- 기준: GitHub 비공개 저장소 `RionmanV/crazy-plaza`의 `main` 브랜치.
- **git과 배포는 따로.** `main`에 push해도 배포되지 않는다. 배포는 사용자가 `배포.cmd`(또는 Actions 탭 "Run workflow")로 한다.
  - 다만 `main`은 다음 배포에 그대로 나가는 기준이다.
  - 그러니 `main`에 직접 올리지 말고, 새 브랜치 → Pull Request로 올린다. 사용자가 확인 후 merge하면 배포된다.
- SSH 키, `.env`, Google 시크릿은 다룰 필요가 없다. 요구하지 말 것.
- 사용자에게 보이는 글은 전부 한국어.
- 자세한 규칙은 저장소 루트의 `AGENTS.md`.
- 바꾸기 전 확인: `npm run build`(타입 검사 포함), `npm run test:auth`, `npm run test:plaza` 모두 통과.

## 폴더 구조
- `src/main.ts` 게임 루프·연결
- `src/core/` 입력, 카메라, 사운드(합성음), 도형 도우미
- `src/net/` 서버 통신(`Network.ts`), 로그인(`auth.ts`)
- `src/character/` 캐릭터(`Player.ts` 동작·무기 들기, `AvatarModel.ts` 동물 외형)
- `src/weapons/` 무기 아이템·아이콘, 공격 애니메이션 타이밍(`Combat.ts`), 보유 무기(`arsenal.ts`)
- `src/skills/` 스킬 효과(라이트닝), 1·2·3 장착 칸
- `src/world/` 맵 그리기(`World.ts`, `Landscape.ts`), 분수대, 지도
- `src/ui/` 로비, 가방, 스킬 가방, 단축칸, 캐릭터 선택
- `server/index.mjs` HTTP API (로그인, 게스트, 가방, 강화, 광장 입장/입력)
- `server/game/room.mjs` 광장 방 — 서버 판정 전부
- `server/db/postgres.mjs` DB 접근 (+ 테스트용 메모리 저장소)
- `server/shared/` 공용 규칙: `world.mjs`(맵·충돌·점프), `terrain.mjs`(지형 기믹), `weapons.mjs`(무기 수치·콤보), `skills.mjs`, `characters.mjs`
- `server/tests/` 테스트 (node:test)
- `db/migrations/NNN_*.sql` DB 변경. 배포 때 번호 순서로 자동 적용, 적용 기록은 `plaza.schema_migrations`.
- `deploy/` 서버 배포 스크립트

## 게임 내용 (현재)
- 로그인: Google 또는 게스트(쿠키로 365일 유지, DB에 기록).
- 첫 화면: 광장 입장 · 캐릭터 · 상점 · 뽑기 (상점·뽑기는 준비 중).
- 새 계정 기본템: 1000골드, 주먹 1, 뿅망치 1, 카타나 1(상점 생기기 전 임시 지급), 라이트닝 스킬.
- 조작: WASD 이동, Shift 달리기, Space 점프, Ctrl 구르기(무적), 좌클릭 공격, 1·2·3 스킬, E 문/포털, I 가방, K 스킬, M 지도.
- 무기 별(★): 같은 무기 2개를 합치면 별 +1, 별마다 연속기가 길어짐.
  - 주먹: 잽 → 원투 → 원투쓰리 (15/15/22)
  - 뿅망치: 크게 한 번 → 두 번 (25/25), 느리고 멀리 날림
  - 카타나: 45도 대각선 베기 → X자 베기 → 슈슈슈슈슉 찌르기 (15/15/20), 빠름
- 스킬: 라이트닝 — 마우스 위치에 번개, 50 피해, 쿨타임 6초.
- 서버는 계정이 가진 무기·스킬만 쓸 수 있게 검사한다.
- 체력 200. 맵 280×280, 여러 지역 + 트램펄린·가속 발판·급류·진흙·바람길·포털·회복 온천.
- 캐릭터 6종(동물) + 색상 선택.

## DB 마이그레이션 현황
- 운영 적용됨: 001 계정, 002 게스트, 003 무기 별·보유 개수, 004 스킬
- 배포 대기: 006 카타나 (005는 비어 있음 — 다음 DB 변경은 007부터 쓰면 안전)

## 지금 상태 (2026-12-02 기준)
- `main`(=실서버): 별·콤보, 라이트닝, 로비 메뉴까지.
- `feature/gpt-world` 브랜치(이 PC에만 있음, 아직 GitHub에 안 올림):
  - GPT(Codex)가 만든 캐릭터 6종·맵 확장 패치 + Claude가 만든 카타나를 합친 상태.
  - 빌드·테스트 통과. 브라우저 화면 확인 후 `main`에 합쳐 배포할 예정.
- 새 작업은 이 브랜치(또는 그게 합쳐진 뒤의 `main`)를 기준으로 시작해야 서로 덮어쓰지 않는다.

## 다음 할 일 후보
- 상점, 뽑기(무기·스킬 얻기)
- 망치 2성, 스킬 추가, 관리자 기능
