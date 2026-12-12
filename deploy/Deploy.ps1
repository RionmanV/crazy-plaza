param(
 [string]$KeyPath = "$env:USERPROFILE\.ssh\crazy-plaza-deploy",
 [string]$Server = "ubuntu@15.164.9.105",
 # Set by DeployNow.ps1, which has already built and run the tests: only upload.
 [switch]$Checked
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
if (!(Test-Path -LiteralPath $KeyPath)) { throw "SSH key not found: $KeyPath" }
Push-Location $projectRoot
try {
 # Capture only the Google fields. Send them over SSH stdin, outside the archive.
 $oauthPayload = & node.exe deploy/oauth-env.mjs read .env
 if ($LASTEXITCODE -ne 0) { throw 'Google OAuth environment validation failed' }
 if (-not $Checked) {
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
  & npm.cmd run test:auth
  if ($LASTEXITCODE -ne 0) { throw 'Authentication tests failed' }
  & npm.cmd run test:plaza
  if ($LASTEXITCODE -ne 0) { throw 'Plaza tests failed' }
 }
 if (!(Test-Path -LiteralPath 'dist/index.html')) { throw 'dist is missing; build first' }
 $sshOptions = @('-i',$KeyPath,'-o','BatchMode=yes','-o','ConnectTimeout=8','-o','StrictHostKeyChecking=accept-new')
 # The music (dist/music, most of the upload) goes only when it differs from what the server has;
 # otherwise the server copies its current release's music into the new one.
 $musicHash = "$(& node.exe deploy/music-hash.mjs dist/music)".Trim()
 $serverMusic = "$(& ssh.exe @sshOptions $Server 'cat /opt/crazy-plaza/current/music-hash 2>/dev/null || true')".Trim()
 $reuseMusic = ($LASTEXITCODE -eq 0) -and ($musicHash -match '^[0-9a-f]{64}$') -and ($serverMusic -eq $musicHash)
 $archive = Join-Path $env:TEMP ('crazy-plaza-' + [guid]::NewGuid().ToString('N') + '.tar.gz')
 $parts = @('dist','server/index.mjs','server/admin.mjs','server/db','server/game','server/shared','server/package.json','db','deploy')
 if ($reuseMusic) {
  Write-Host '배경음악은 서버와 같아서 올리지 않습니다.'
  & tar.exe -czf $archive --exclude dist/music @parts
 } else {
  Write-Host '배경음악이 바뀌었거나 서버에 기록이 없어 함께 올립니다(오래 걸릴 수 있어요).'
  & tar.exe -czf $archive @parts
 }
 if ($LASTEXITCODE -ne 0) { throw 'Packaging failed' }
 Write-Host ('올릴 묶음: {0:N1} MB' -f ((Get-Item -LiteralPath $archive).Length / 1MB))
 $remoteName = Split-Path -Leaf $archive
 & scp.exe @sshOptions $archive ($Server+':~/'+$remoteName)
 if ($LASTEXITCODE -ne 0) { throw 'Upload failed; check SSH access' }
 # Generated names contain only fixed ASCII prefix, a GUID, and suffix.
 $releaseName = [IO.Path]::GetFileNameWithoutExtension([IO.Path]::GetFileNameWithoutExtension($remoteName))
 $musicFlag = if ($reuseMusic) { " --reuse-music=$musicHash" } else { '' }
 $remote = "set -e; mkdir -p ~/crazy-plaza-uploads/$releaseName; tar -xzf ~/$remoteName -C ~/crazy-plaza-uploads/$releaseName; rm -f ~/$remoteName; bash ~/crazy-plaza-uploads/$releaseName/deploy/provision-postgres.sh --oauth-stdin$musicFlag"
 $oauthPayload | & ssh.exe @sshOptions $Server $remote
 if ($LASTEXITCODE -ne 0) { throw 'Server deployment failed; previous frontend remains until readiness passes' }
} finally { Pop-Location }

