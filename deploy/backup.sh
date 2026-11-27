#!/usr/bin/env bash
# 把服务器数据库备份到本地 backups/ 目录
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .deploy.env ] && source .deploy.env
HOST="${DEPLOY_HOST:?请在 .deploy.env 中设置 DEPLOY_HOST}"
NAME="pb_data-$(date +%Y%m%d-%H%M%S).tgz"
mkdir -p backups
ssh "$HOST" "cd /opt/jiushun && tar -czf - pb_data" > "backups/$NAME"
echo "✅ 已备份到 backups/$NAME"
