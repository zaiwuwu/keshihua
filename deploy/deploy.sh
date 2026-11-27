#!/usr/bin/env bash
# 本地一键发布：构建前端 → 上传到服务器 → 重启服务
# 用法: npm run deploy            （服务器地址读取 .deploy.env 的 DEPLOY_HOST）
#       DEPLOY_HOST=root@1.2.3.4 npm run deploy
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .deploy.env ] && source .deploy.env
HOST="${DEPLOY_HOST:?请在 .deploy.env 中设置 DEPLOY_HOST=root@服务器IP}"
APP_DIR="/opt/jiushun"

echo "[1/3] 构建前端..."
npm run build

echo "[2/3] 上传到 $HOST ..."
tar -czf /tmp/jiushun-release.tgz dist pb_migrations
scp /tmp/jiushun-release.tgz "$HOST:/tmp/"
ssh "$HOST" "set -e; cd $APP_DIR; rm -rf /tmp/jiushun-release && mkdir -p /tmp/jiushun-release && tar -xzf /tmp/jiushun-release.tgz -C /tmp/jiushun-release; rm -rf pb_public && mv /tmp/jiushun-release/dist pb_public; cp -r /tmp/jiushun-release/pb_migrations/. pb_migrations/"

echo "[3/3] 重启服务..."
ssh "$HOST" "systemctl restart jiushun && systemctl is-active jiushun"
rm -f /tmp/jiushun-release.tgz
echo "✅ 发布完成"
