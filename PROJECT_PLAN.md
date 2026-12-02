# Crazy Plaza 개발 로드맵

업데이트: 2026-12-02. Supabase는 현재 경로에서 제외하고 Node + Google OAuth + 자체 PostgreSQL로 변경했습니다.

| 영역 | 구현 상태 | 실제 운영 검증 |
| --- | --- | --- |
| 기존 Three.js 게임 | 유지 | 이전 버전에서 사용자 접속 확인. 이번 변경 후 브라우저 회귀 검증 미실시 |
| Google 로그인/로그아웃 | 코드·핸들러 테스트 완료 | Google 클라이언트 값 미입력, 실제 계정 테스트 미실시 |
| PostgreSQL 계정/프로필/세션 | 코드·SQL 작성 | 서버 접속 차단으로 설치·생성·연결 확인 못함 |
| 최초 지급·닉네임 | 트랜잭션·DB 함수·로비 구현 | PostgreSQL 통합 테스트 미실행 |
| DB 권한 | 로그인 불가 owner, 제한된 app 역할 설계 | 실제 권한 테스트는 별도 테스트 DB 필요 |
| 재배포 | 한 명령 업로드/provision/릴리스/health 롤백 스크립트 작성 | SSH 차단으로 실행 못함 |
| OAuth env만 비워두기 | DB 암호 자동 생성, OAuth 없이 게스트 실행, env 저장 감지 재시작 구현 | systemd/환경변수 감지 실제 검증 미실시 |
| DB 백업 | 배포 전 및 일일 pg_dump 스크립트, 14일 야간 보관 | 실제 백업/복원 미실시 |
| 도메인 HTTPS | Caddy 구성 유지 | 마지막 로그는 kro.kr 인증서 429 한도, 이후 성공 여부 미확인 |
| 장착·뽑기 | 준비 중 | 미구현 |
| 단일 광장 멀티플레이 | 로컬 구현 · 테스트 통과 | 게스트 포함 최대 32명, 이동·타격·리스폰 동기화. 배포와 실제 브라우저 검증 대기 |
| 광장 지도·조작 | 로컬 구현 | 108 × 108 맵, 4개 신규 구역, 미니맵·전체 지도·조작 안내, Shift 달리기·Ctrl 닷지 |
| 채팅·방·초대·전투 확장 | 계획 | 무기별 공격과 별도 방은 후속 |
| 관리자 게임 기능 | DB 역할과 메뉴 표시만 | 무적·지급·강퇴 등 미구현 |

## 이번 실제 검증

- TypeScript/Vite 프로덕션 빌드 통과. Three.js 단일 청크 크기 경고는 남음.
- 인증 HTTP 핸들러 테스트 통과: 위조 state/쿠키, 콜백 재사용, Google 오류/미인증 이메일, 세션/로그아웃/Origin 거부, Secure 쿠키, 미설정 상태.
- PostgreSQL 통합 테스트는 TEST_DATABASE_URL과 pg 드라이버가 없어 SKIP. 이 결과를 DB 테스트 통과로 취급하지 않습니다.
- npm 네트워크/DNS 제한으로 로컬 pg 설치와 서버 package-lock 생성 실패. 서버 최초 배포에서 설치하도록 구성했습니다.
- Git Bash 프로세스가 Windows 샌드박스에서 실행 거부되어 bash -n 검증도 미실시.
- 컴퓨터 제어 native pipe 없음, SSH 22 Permission denied. 운영 변경은 수행하지 못했습니다.

## 다음 필수 확인

1. 서버 접속 복구 후 npm run deploy 실행 및 PostgreSQL 역할/스키마/health/서비스 확인
2. 로컬 .env에 Google Client ID/Secret을 입력하고 배포. 서버 DB 값은 유지
3. Google callback을 https://crazyplaza.kro.kr/api/auth/google/callback 로 설정
4. 실제 Google 로그인 → 닉네임 → 기본 오리·맨주먹·1,000골드 → 재로그인 중복 지급 없음 확인
5. API 재시작 후 로그인 유지, 로그아웃, 다른 계정 격리, 일반 계정의 금화/관리자 수정 거부 확인
6. 새 릴리스 재배포 후 DB/env 유지, readiness 실패 롤백, DB 백업 복원 훈련
7. 이후 인벤토리 장착/뽑기, 채팅/방/친구, 전투와 관리자 기능 구현

## 경로

현재 수정한 작업본은 Documents/Codex/2026-12-01/new-chat/Crazy-Plaza 입니다. 예전 Documents/ChatGPT/Crazy Plaza 및 이전 배포 압축 파일과 혼동하지 마세요. 최신 PostgreSQL 배포 묶음은 Crazy-Plaza-Postgres.tar.gz 입니다.

