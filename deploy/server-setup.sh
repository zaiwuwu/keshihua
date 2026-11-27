#!/usr/bin/env bash
# 服务器首次初始化（Ubuntu/Debian，root 执行，只需运行一次）
# 用法: bash server-setup.sh 管理员邮箱 管理员密码
set -euo pipefail

PB_VERSION="0.38.2"
APP_DIR="/opt/jiushun"
ADMIN_EMAIL="${1:?缺少参数: 管理员邮箱}"
ADMIN_PASS="${2:?缺少参数: 管理员密码（至少 10 位）}"

apt-get update -qq && apt-get install -y -qq unzip curl >/dev/null

mkdir -p "$APP_DIR"/{pb_data,pb_public,pb_migrations}
cd "$APP_DIR"

ARCH=$(uname -m); [ "$ARCH" = "aarch64" ] && ARCH=arm64 || ARCH=amd64
curl -fsSL -o pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${ARCH}.zip"
unzip -o -q pb.zip pocketbase && rm pb.zip && chmod +x pocketbase

cat > /etc/systemd/system/jiushun.service <<UNIT
[Unit]
Description=JiuShun PocketBase
After=network.target

[Service]
WorkingDirectory=$APP_DIR
ExecStart=$APP_DIR/pocketbase serve --http=0.0.0.0:80 --dir=$APP_DIR/pb_data --publicDir=$APP_DIR/pb_public --migrationsDir=$APP_DIR/pb_migrations
Restart=always
RestartSec=3
LimitNOFILE=4096

[Install]
WantedBy=multi-user.target
UNIT

./pocketbase superuser upsert "$ADMIN_EMAIL" "$ADMIN_PASS" --dir="$APP_DIR/pb_data"

systemctl daemon-reload
systemctl enable --now jiushun
echo "✅ 初始化完成。后台管理: http://<服务器IP>/_/"
