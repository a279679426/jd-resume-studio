#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
if [[ ! -f .env.local ]]; then
  echo '缺少 .env.local，请保留部署包中的隐藏配置文件。' >&2
  exit 1
fi
chmod 600 .env.local
if ! command -v docker >/dev/null 2>&1; then
  echo '请先安装 Docker 和 Docker Compose，安装完成后重新运行。' >&2
  exit 1
fi
docker compose version
docker info >/dev/null
docker compose up -d --build
echo '已启动。服务器本机地址：http://127.0.0.1:11133/'
echo '公网访问请配置反向代理、HTTPS、访问密码及限流，详见 DEPLOY.md。'
