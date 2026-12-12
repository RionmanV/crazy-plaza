# Crazy Plaza 인수인계

작성 기준은 2026년 12월 5일 로컬 작업 폴더입니다.

## 작업을 시작할 위치

- Windows 작업 폴더는 `C:\Users\jjh63\Documents\Crazy Plaza`입니다. Antigravity에서 이 폴더를 열고 [AGENTS.md](AGENTS.md)를 먼저 읽으세요.
- GitHub 기준은 [RionmanV/crazy-plaza의 main](https://github.com/RionmanV/crazy-plaza/tree/main)입니다. 인수인계 당시 로컬 브랜치는 `feature/natural-edges`이며, HEAD와 로컬·원격 `main`은 모두 `475ef72`를 가리켰습니다.
- 작업 폴더에는 커밋에 들어가지 않은 수정·신규 파일이 많이 있고, 다른 작업자의 변경도 섞여 있습니다. 저택과 캠핑카 최신 구현은 이 폴더에서 확인할 수 있습니다. 작업 전 `git status --short --branch`와 관련 파일의 diff를 확인하고, 변경 범위를 골라 올리세요. 다른 폴더에서 다시 클론하면 로컬 변경이 누락됩니다.

## 게임과 코드 구조

Crazy Plaza는 브라우저에서 접속하는 3D 멀티플레이 광장 게임입니다. 캐릭터 이동과 장비·스킬, 채팅, 상호작용, 차량 운전, 지도와 여러 장소를 한 광장에서 이용합니다. 프런트엔드는 Vite·TypeScript·Three.js, API와 게임 룸은 Node.js의 ESM 모듈, 계정·장비·골드 등 영속 데이터는 PostgreSQL을 사용합니다.

| 위치 | 담당 |
| --- | --- |
| [src/main.ts](src/main.ts), [src/core/Input.ts](src/core/Input.ts) | 입력, 프레임 갱신, 이동 예측, 카메라·조작 안내 연결 |
| [src/net/Network.ts](src/net/Network.ts) | 광장 API로 입력 전송, 서버 스냅샷 수신과 상태 갱신 |
| [src/world/](src/world/), [src/character/](src/character/), [src/ui/](src/ui/) | Three.js 맵·차량, 캐릭터와 애니메이션, 가방·설정·채팅 등 UI |
| [server/index.mjs](server/index.mjs), [server/game/room.mjs](server/game/room.mjs) | 인증과 광장 API, 서버 기준 이동·피해·상호작용·좌석·공유 상태 |
| [server/shared/](server/shared/) | 클라이언트와 서버가 공유하는 맵 충돌·차량·상호작용·장비 규칙과 타입 선언 |
| [server/db/](server/db/), [db/migrations/](db/migrations/) | PostgreSQL 저장 코드와 번호순 SQL 마이그레이션 |
| [server/tests/](server/tests/), [deploy/](deploy/) | 광장·맵·인증 테스트, Windows 및 서버 배포 스크립트 |

맵에 벽이나 가구를 추가할 때 3D 모델, 서버 충돌, 상호작용 위치를 함께 확인하세요. 차량은 [VEHICLE_RULES.md](VEHICLE_RULES.md), 장비·장소·명령어는 [CATALOG.md](CATALOG.md)를 참고하세요. 현재 기본 장비는 맨손 1개와 뿅망치 1개입니다. 신규 게스트는 100G, 새 Google 계정은 0G로 시작해 첫 로그인 보상 1,000G를 한 번 받을 수 있습니다.

## 로컬 실행과 검증

Node.js 22.12 이상과 로컬 PostgreSQL을 사용합니다. 처음 설정할 때 [README.md](README.md)의 로컬 개발 항목을 따라 `.env.example`의 키 이름을 참고해 `.env`를 구성하고, 사용할 로컬 DB에 마이그레이션을 적용하세요. Vite는 `/api/`를 `127.0.0.1:8080`으로 전달합니다.

```powershell
npm.cmd ci
npm.cmd install --prefix server --ignore-scripts
npm.cmd run auth
# 별도 PowerShell 터미널에서 실행
npm.cmd run dev -- --port 5173 --strictPort
```

```powershell
npm.cmd run test:plaza
npm.cmd run test:auth
npx.cmd tsc --noEmit
npm.cmd run build
```

`test:auth`의 일부는 루프백 접속이 필요합니다. PostgreSQL 통합 테스트는 마이그레이션을 적용한 별도 `_test` DB에 `TEST_DATABASE_URL`을 지정해야 실행됩니다. 마지막 캠핑카 작업에서 광장 테스트 145개와 빌드가 통과했고, 인증 테스트는 14개 통과·DB 통합 2개 건너뜀을 확인했습니다.

## 최근 변경과 확인할 위치

- **캠핑카**는 분수 남쪽에 공용으로 한 대 배치했습니다. 정차 중 옆문에서 `E`로 타고 내립니다. 실내에서 운전석·조수석은 마우스로 가리켜 `F`로 앉고, 소파 세 자리와 고정 침대는 마우스로 가리켜 `E`로 이용합니다. 소파에 앉거나 침대에 눕고 일어날 때 착석 애니메이션이 재생됩니다. 벽면 탁자 옆 `E`로 켜는 조명과 자리 점유 상태가 동기화됩니다. 차량 규칙은 [server/shared/cars.mjs](server/shared/cars.mjs), 차량 모델과 실내 표시 처리는 [src/world/Cars.ts](src/world/Cars.ts), 실내 상태와 입력 검증은 [server/game/room.mjs](server/game/room.mjs)에 있습니다. 두 사람이 타고 달리는 경우를 테스트했습니다.
- **저택**은 도시 입구와 시내 사이 큰길 북쪽 샛길에 있습니다. 두 층 화장실, 지하 6칸 주차장과 공유 엘리베이터가 있습니다. 엘리베이터는 밖에서 `E`로 호출하고, 문이 열리면 걸어서 탄 다음 안에서 `E`로 층을 고릅니다. 바깥 경사로 15m와 건물 안쪽 8m는 하나의 높이 규칙을 사용합니다. [server/shared/mansion.mjs](server/shared/mansion.mjs), [src/world/Mansion.ts](src/world/Mansion.ts), [src/ui/MansionControls.ts](src/ui/MansionControls.ts)를 확인하세요.
- **내 차 호출**은 보유 차종마다 한 대씩 가능하며, 같은 차종을 다시 불렀을 때 해당 차량만 옮깁니다. 지하 주차장과 일반 호출 모두 [server/game/room.mjs](server/game/room.mjs)의 공통 호출 경로를 사용합니다.

## Git과 운영 배포

- GitHub 반영과 운영 배포는 별도입니다. 작업 전 최신 `main`을 확인하고, 완료한 범위를 검토한 뒤 Git에 올립니다.
- 기본 배포는 [배포.cmd](배포.cmd) 또는 PowerShell의 `npm.cmd run deploy:now`입니다. 해당 작업 폴더를 기준으로 빌드하므로 배포 전에 `git status`로 섞인 변경을 확인해야 합니다.
- 위 로컬 검증을 마친 다음 사용자에게 **“배포할까요?”**라고 묻고 허락을 받으세요. 사용자 허락 뒤 AI는 `powershell -NoProfile -ExecutionPolicy Bypass -File deploy/DeployNow.ps1 -Yes`를 사용합니다. 마이그레이션·API 재시작 후 운영 사이트와 [API 상태](https://crazyplaza.kro.kr/api/health)를 확인합니다.
- `.env`, Google 클라이언트 시크릿, SSH 개인 키는 출력하거나 공유하지 않습니다. 새 SQL 마이그레이션은 [AGENTS.md](AGENTS.md)의 번호와 권한 규칙을 따르고 운영 DB 사본에 먼저 적용합니다.
