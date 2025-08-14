#!/bin/bash
set -e

# 1) 加载 .env（含 DISCORD_TOKEN / GUILD_ID；也可放代理变量）
set -a
[ -f .env ] && source .env
set +a

# 2) 代理地址（优先用 .env 里的，其次用本行默认值）
HTTPS_PROXY="${HTTPS_PROXY:-http://127.0.0.1:7890}"
HTTP_PROXY="${HTTP_PROXY:-$HTTPS_PROXY}"
ALL_PROXY="${ALL_PROXY:-$HTTPS_PROXY}"

export HTTPS_PROXY HTTP_PROXY ALL_PROXY
export NODE_OPTIONS="--dns-result-order=ipv4first"

echo "[startup] HTTPS_PROXY=$HTTPS_PROXY"
echo "[startup] NODE_OPTIONS=$NODE_OPTIONS"

# 3) 启动 bot
node index.js

