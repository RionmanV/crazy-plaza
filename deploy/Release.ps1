# 한 번에 배포: 확인 → GitHub Actions 배포 실행 → 결과·사이트 확인.
# 실행: 프로젝트 폴더의 배포.cmd 더블클릭, 또는 PowerShell에서 npm.cmd run release
# -Yes 를 붙이면 "배포할까요?" 질문 없이 진행합니다.
param([switch]$Yes)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$site = 'https://crazyplaza.kro.kr'

function Step($text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Fail($text) { Write-Host ''; Write-Host "[실패] $text" -ForegroundColor Red; exit 1 }
function Run($exe, [string[]]$arguments, $message) { & $exe @arguments; if ($LASTEXITCODE -ne 0) { Fail $message } }

foreach ($tool in 'git', 'gh', 'npm.cmd') {
 if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Fail "$tool 이(가) 설치되어 있지 않습니다." }
}

Step '1/6 저장소 상태 확인'
$branch = (& git rev-parse --abbrev-ref HEAD).Trim()
if (& git status --porcelain) { Fail '커밋 안 된 변경이 있습니다. 먼저 커밋하거나 정리하세요.' }
Run git @('fetch', '--quiet', 'origin', 'main') 'GitHub에서 최신 내용을 받지 못했습니다.'
# 작업 브랜치에서 실행하면: 그 브랜치를 main에 합친 뒤 배포합니다(물어본 뒤).
if ($branch -ne 'main') {
 $new = @(& git log --format='  - %s' "origin/main..$branch")
 if ($new.Count -eq 0) {
  Write-Host "지금 '$branch' 브랜치에는 main에 없는 새 작업이 없습니다. main으로 바꿔 배포합니다."
 } else {
  Write-Host "지금 '$branch' 브랜치입니다. main에 아직 없는 작업:"
  $new | ForEach-Object { Write-Host $_ }
  if (-not $Yes) {
   $answer = Read-Host '이 작업을 main에 합치고 배포할까요? (y/n)'
   if ($answer -notmatch '^(y|yes|ㅇ|응|네)$') { Write-Host '아무것도 바꾸지 않았습니다.'; exit 0 }
   $Yes = $true  # 합치기로 한 것이 곧 배포 허락이라 아래에서 다시 묻지 않습니다.
  }
 }
 Run git @('switch', '--quiet', 'main') 'main으로 바꾸지 못했습니다.'
 Run git @('pull', '--ff-only', '--quiet', 'origin', 'main') 'main 받아오기 실패: 이 PC와 GitHub의 main이 서로 다르게 갈라졌습니다.'
 if ($new.Count -gt 0) {
  & git merge --no-edit --quiet $branch
  if ($LASTEXITCODE -ne 0) {
   & git merge --abort 2>$null
   & git switch --quiet $branch
   Fail "'$branch'를 main에 합치다 충돌이 났습니다. 원래 브랜치로 돌려놨습니다. AI에게 '충돌 해결해줘'라고 맡기세요."
  }
  Write-Host "'$branch'를 main에 합쳤습니다." -ForegroundColor Green
 }
}
$behind = [int](& git rev-list --count HEAD..origin/main)
$ahead = [int](& git rev-list --count origin/main..HEAD)
if ($behind -gt 0) {
 Write-Host "GitHub에 새 커밋 $behind 개 → 받아옵니다."
 Run git @('pull', '--ff-only', '--quiet', 'origin', 'main') '받아오기 실패: 이 PC와 GitHub의 main이 서로 다르게 갈라졌습니다.'
}
if ($ahead -gt 0) {
 Write-Host "아직 GitHub에 안 올린 커밋 $ahead 개 → 올립니다(올리기만, 배포는 아래에서)."
 Run git @('push', '--quiet', 'origin', 'main') 'GitHub에 올리기 실패'
}
$commit = (& git log -1 --format='%h %s').Trim()
Write-Host "배포할 버전: $commit"

Step '2/6 로컬 확인 (테스트·타입 검사·빌드)'
Run npm.cmd @('run', 'test:plaza', '--silent') '광장 테스트 실패'
Run npm.cmd @('run', 'test:auth', '--silent') '로그인/DB 테스트 실패'
Run npm.cmd @('run', 'build', '--silent') '빌드(타입 검사 포함) 실패'
Write-Host '모두 통과' -ForegroundColor Green

Step '3/6 확인'
if (-not $Yes) {
 $answer = Read-Host "[$commit] 을(를) 실서버에 배포할까요? (y/n)"
 if ($answer -notmatch '^(y|yes|ㅇ|응|네)$') { Write-Host '배포하지 않았습니다.'; exit 0 }
}

Step '4/6 GitHub Actions 배포 시작'
# Remember the runs that already exist, then wait for a new one. (Comparing times broke when
# this PC's clock was a few seconds ahead of GitHub's.)
$listRuns = { & gh run list --workflow deploy.yml --branch main --event workflow_dispatch --limit 10 --json databaseId | ConvertFrom-Json }
$before = @(& $listRuns | ForEach-Object { $_.databaseId })
Run gh @('workflow', 'run', 'deploy.yml', '--ref', 'main') '배포 실행 요청 실패 (gh auth status 로 로그인 확인)'
$runId = $null
for ($i = 0; $i -lt 30 -and -not $runId; $i++) {
 Start-Sleep -Seconds 2
 $runId = (& $listRuns | Where-Object { $before -notcontains $_.databaseId } | Select-Object -First 1).databaseId
}
if (-not $runId) { Fail '시작된 배포를 찾지 못했습니다. GitHub Actions 탭을 확인하세요.' }

Step "5/6 배포 진행 중 (실행 번호 $runId, 보통 1~3분)"
& gh run watch $runId --exit-status --interval 5
if ($LASTEXITCODE -ne 0) {
 Write-Host '실패한 단계의 마지막 로그:' -ForegroundColor Yellow
 & gh run view $runId --log-failed | Select-Object -Last 40
 Fail "배포 실패. 자세한 내용: gh run view $runId --web"
}

Step '6/6 사이트 확인'
try {
 $health = Invoke-WebRequest -Uri "$site/api/health" -UseBasicParsing -TimeoutSec 15
 if ($health.Content -notmatch '"ok"\s*:\s*true') { Fail "서버 응답이 이상합니다: $($health.Content)" }
} catch { Fail "사이트에 접속하지 못했습니다: $($_.Exception.Message)" }
Write-Host ''
Write-Host "배포 완료: $commit → $site" -ForegroundColor Green
