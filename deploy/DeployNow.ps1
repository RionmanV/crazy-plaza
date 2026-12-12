# 지금 이 폴더에 있는 그대로 바로 배포: 확인 → "배포할까요?" → 이 PC에서 서버로 직접 올리기 → 사이트 확인.
# 커밋·push·GitHub Actions 없이 배포합니다. 실행: 배포.cmd 더블클릭, 또는 PowerShell에서 npm.cmd run deploy:now
# -Yes 를 붙이면 "배포할까요?" 질문 없이 진행합니다.
# 주의: GitHub에 안 올린 작업도 그대로 나갑니다. 나중에 GitHub 방식(npm.cmd run release)으로 배포하면
#       그때의 main 내용으로 서버가 다시 덮입니다.
param([switch]$Yes)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$site = 'https://crazyplaza.kro.kr'

function Step($text) { Write-Host ''; Write-Host "== $text ==" -ForegroundColor Cyan }
function Fail($text) { Write-Host ''; Write-Host "[실패] $text" -ForegroundColor Red; exit 1 }
function Run($exe, [string[]]$arguments, $message) { & $exe @arguments; if ($LASTEXITCODE -ne 0) { Fail $message } }

foreach ($tool in 'npm.cmd', 'node.exe', 'ssh.exe', 'scp.exe', 'tar.exe') {
 if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Fail "$tool 이(가) 설치되어 있지 않습니다." }
}

Step '1/4 배포할 내용'
if (Get-Command git -ErrorAction SilentlyContinue) {
 $branch = (& git rev-parse --abbrev-ref HEAD 2>$null)
 $commit = (& git log -1 --format='%h %s' 2>$null)
 $changed = @(& git status --porcelain 2>$null).Count
 Write-Host "브랜치: $branch / 마지막 커밋: $commit"
 if ($changed -gt 0) { Write-Host "커밋 안 된 변경 파일 $changed 개도 함께 배포됩니다(GitHub에는 저장되지 않음)." -ForegroundColor Yellow }
}

Step '2/4 로컬 확인 (테스트·빌드)'
Run npm.cmd @('run', 'test:plaza', '--silent') '광장 테스트 실패'
Run npm.cmd @('run', 'test:auth', '--silent') '로그인/DB 테스트 실패'
Run npm.cmd @('run', 'build', '--silent') '빌드(타입 검사 포함) 실패'
Write-Host '모두 통과' -ForegroundColor Green

Step '3/4 서버로 올리기'
if (-not $Yes) {
 $answer = Read-Host '지금 이 폴더 내용을 실서버에 배포할까요? (y/n)'
 if ($answer -notmatch '^(y|yes|ㅇ|응|네)$') { Write-Host '배포하지 않았습니다.'; exit 0 }
}
# 확인은 위에서 끝났으니 Deploy.ps1은 빌드·업로드만 합니다.
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'Deploy.ps1') -Checked
if ($LASTEXITCODE -ne 0) { Fail '서버에 올리지 못했습니다. 위의 오류를 확인하세요.' }

Step '4/4 사이트 확인'
try {
 $health = Invoke-WebRequest -Uri "$site/api/health" -UseBasicParsing -TimeoutSec 15
 if ($health.Content -notmatch '"ok"\s*:\s*true') { Fail "서버 응답이 이상합니다: $($health.Content)" }
} catch { Fail "사이트에 접속하지 못했습니다: $($_.Exception.Message)" }
Write-Host ''
Write-Host "배포 완료 → $site" -ForegroundColor Green
