# Crazy Plaza 작업 규칙 (AI 도구 공용)

GitHub 저장소 `RionmanV/crazy-plaza`의 `main`이 기준입니다. 이 PC의 작업 폴더는 `C:\Users\jjh63\Documents\Crazy Plaza` 입니다.
작업 전에 `main`을 최신으로 받고(pull), 끝나면 올립니다. 저장소에 없는 다른 폴더에서 배포하면 서버가 그 내용으로 통째로 덮여 다른 작업이 사라집니다.

## 대화
- 사용자에게 보이는 글(설명, 계획, 명령 설명)은 모두 한국어로 씁니다.

## 배포
- 배포 전에 반드시 로컬에서 확인하고, 사용자에게 "배포할까요?"라고 물어 허락을 받은 뒤에만 배포합니다.
- 배포 전 확인:
  - `npm.cmd run test:plaza`
  - `npm.cmd run test:auth`
  - `npx.cmd tsc --noEmit`
  - `npm.cmd run build`
- **기본 배포 = GitHub `main`에 push.** GitHub Actions(`.github/workflows/deploy.yml`)가 테스트·빌드 후 Lightsail에 배포합니다.
  - 그래서 `main`에 push하는 것 자체가 배포입니다. 사용자 허락 없이 `main`에 push하지 않습니다(작업은 다른 브랜치에서 해도 됩니다).
  - 배포 결과는 GitHub Actions 탭(또는 `gh run list`)에서 확인합니다.
  - 서버에 등록된 배포 전용 키는 `deploy/ci-deploy.sh`(서버의 `/usr/local/sbin/crazy-plaza-ci-deploy`)만 실행할 수 있습니다.
- 이 PC에서 직접 배포할 때는 **PowerShell**에서 `npm.cmd run deploy` 를 실행합니다.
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
`README.md`의 "폴더 구조"를 참고하세요. 서버와 클라이언트가 같이 쓰는 규칙은 `server/shared/`에 있습니다.
