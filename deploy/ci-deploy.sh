#!/usr/bin/env bash
# GitHub Actions 배포 키의 강제 명령(authorized_keys의 command=)으로만 실행됩니다.
# 표준 입력으로 받은 배포 묶음(tar.gz)을 새 폴더에 풀고 서버 배포 스크립트를 실행합니다.
# Google 로그인 값은 보내지 않으므로 서버에 이미 있는 값이 그대로 유지됩니다.
set -euo pipefail
name="crazy-plaza-ci-$(date +%Y%m%d-%H%M%S)-$$"
dir="$HOME/crazy-plaza-uploads/$name"
mkdir -p "$dir"
# 묶음 크기 상한 200MB.
head -c 200000000 | tar -xzf - -C "$dir"
exec bash "$dir/deploy/provision-postgres.sh"
