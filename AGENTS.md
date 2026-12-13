# Crazy Plaza 작업 규칙 (AI 도구 공용)

GitHub 저장소 `RionmanV/crazy-plaza`의 `main`이 기준입니다. 이 PC의 작업 폴더는 `C:\Users\jjh63\Documents\Crazy Plaza` 입니다.
작업 전에 `main`을 최신으로 받고(pull), 끝나면 올립니다. 저장소에 없는 다른 폴더에서 배포하면 서버가 그 내용으로 통째로 덮여 다른 작업이 사라집니다.

## 대화
- 사용자에게 보이는 글(설명, 계획, 명령 설명)은 모두 한국어로 씁니다.
- 로컬에서 게임을 실행하거나 브라우저로 확인할 때는 테스트 환경의 BGM을 끕니다.

## 배포
- 배포 전에 반드시 로컬에서 확인하고, 사용자에게 "배포할까요?"라고 물어 허락을 받은 뒤에만 배포합니다.
- 배포 전 확인:
  - `npm.cmd run test:plaza`
  - `npm.cmd run test:auth`
  - `npx.cmd tsc --noEmit`
  - `npm.cmd run build`
- **git과 배포는 따로입니다.** `main`에 push해도 배포되지 않습니다(저장만 됨).
- **기본 배포 = `배포.cmd`(또는 PowerShell에서 `npm.cmd run deploy:now`).** `deploy/DeployNow.ps1`이 커밋·push 없이 **지금 작업 폴더에 있는 그대로** 이 PC에서 서버로 올립니다.
  1. 브랜치·마지막 커밋·커밋 안 된 파일 수를 보여 줍니다.
  2. 로컬 확인: test:plaza, test:auth, build(타입 검사 포함).
  3. "배포할까요? (y/n)" 질문 (`-Yes`로 생략).
  4. `deploy/Deploy.ps1 -Checked`로 2단계에서 만든 빌드 묶음을 SSH로 올리고 서버가 DB 백업·마이그레이션·API 재시작(Google 값도 `.env`에서 함께 반영). 배경음악(`dist/music`, 묶음의 대부분)은 서버의 것과 같으면(`deploy/music-hash.mjs` 지문 비교) 올리지 않고 서버가 이전 릴리스에서 복사합니다. PostgreSQL이 이미 깔려 있으면 `apt-get`도 건너뜁니다.
  5. https://crazyplaza.kro.kr/api/health 확인.
  - AI가 배포할 때는 사용자 허락을 받은 뒤 PowerShell에서 `powershell -NoProfile -ExecutionPolicy Bypass -File deploy/DeployNow.ps1 -Yes`를 실행합니다.
  - 같은 폴더에서 다른 AI가 작업 중이면 그 미완성 작업도 함께 나갑니다. 배포 전에 `git status`로 무엇이 섞여 있는지 확인합니다.
  - GitHub에 안 올린 작업은 서버에만 있게 됩니다. 아래 GitHub 방식으로 배포하면 그때의 `main`으로 서버가 다시 덮이니, 배포한 작업은 나중에 커밋해 `main`에 올립니다.
- GitHub 방식(`npm.cmd run release`, `deploy/Release.ps1`): `main`을 GitHub과 맞춘 뒤 GitHub Actions로 배포합니다. 아래를 순서대로 합니다.
  1. `main`인지, 커밋 안 된 변경이 없는지 확인하고 GitHub과 맞춥니다(받기/올리기).
  2. 로컬 확인: test:plaza, test:auth, build(타입 검사 포함).
  3. "배포할까요? (y/n)" 질문 (`-Yes`로 생략).
  4. GitHub Actions `배포` 워크플로(`.github/workflows/deploy.yml`)를 실행하고 끝날 때까지 지켜봅니다.
  5. https://crazyplaza.kro.kr/api/health 확인.
  - 배포 결과는 GitHub Actions 탭(또는 `gh run list`)에서도 확인할 수 있습니다.
  - 서버에 등록된 배포 전용 키는 `deploy/ci-deploy.sh`(서버의 `/usr/local/sbin/crazy-plaza-ci-deploy`)만 실행할 수 있습니다.
- `npm.cmd run deploy`(Deploy.ps1을 확인 질문 없이 바로 실행)는 **PowerShell**에서만 실행합니다.
  - Git Bash에서 실행하면 tar가 `C:` 경로를 원격 호스트로 오해해 압축 단계에서 실패합니다.
- 배포는 SSH 키 `~/.ssh/crazy-plaza-deploy` 로 `ubuntu@15.164.9.105` (Lightsail)에 접속합니다. 키 파일 내용은 절대 출력하거나 외부로 보내지 않습니다.
- 배포 후 https://crazyplaza.kro.kr 이 열리는지 확인합니다.

## DB 마이그레이션
- `db/migrations/NNN_이름.sql` 은 배포 때 번호 순서대로 자동 적용됩니다. 이미 쓰인 번호를 다시 쓰지 말고, 다음 번호로 새 파일을 만듭니다.
- 새 마이그레이션은 기존 파일처럼 advisory lock, `schema_migrations` 버전 확인, `crazy_plaza_owner` 소유, `crazy_plaza_app` 최소 권한을 지킵니다.
- 운영에 올리기 전에 운영 DB 사본(`crazy_plaza_migtest`)에 먼저 적용해 보고 사본은 지웁니다.

## 비밀 정보
- `.env`, Google 클라이언트 시크릿, 키 파일의 값은 출력하지 않습니다(길이·형식만 확인).

## 구조
[기능별 코드 찾아보기](./CODE_NAVIGATION.md)에서 수정할 기능의 시작 파일·함수와 관련 테스트를 찾으세요.
`README.md`의 "폴더 구조"를 참고하세요. 서버와 클라이언트가 같이 쓰는 규칙은 `server/shared/`에 있습니다.

## 차량·상호작용 공통 규칙
- 차량을 추가하거나 조작을 바꿀 때 [차량과 상호작용 규칙](./VEHICLE_RULES.md)을 따릅니다. 좌석 번호·경적·E 대상 선택을 개별 차량 코드에 따로 구현하지 않습니다.

## 신규 계정 기본 지급
- 신규 계정의 기본 장비는 **맨손 1개, 뿅망치 1개**입니다. 신규 게스트는 100G로 시작하고, 새 Google 계정은 0G로 시작해 첫 로그인 보상에서 1,000G를 한 번 수령할 수 있습니다. 사용자가 기본 지급 변경을 명시하지 않는 한 신규 무기·도구·모자·상의·스킬을 자동 지급하지 않습니다.
- 별도로 지급한 장비와 전용 계정 보상은 기본 지급과 분리합니다.
