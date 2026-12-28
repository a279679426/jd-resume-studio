@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0"
if not exist ".env.local" (
  echo 缺少 .env.local，请保留部署包中的隐藏配置文件。
  goto failed
)
where docker >nul 2>nul
if errorlevel 1 goto node_mode
docker info >nul 2>nul
if errorlevel 1 goto node_mode
docker compose version >nul 2>nul
if errorlevel 1 goto node_mode
echo 正在构建并启动 Docker 服务，首次需要联网，请耐心等待...
docker compose up -d --build
if errorlevel 1 goto failed
echo 服务已启动：http://127.0.0.1:11133/
echo 本机访问可直接打开网页；公网访问需配置反向代理和访问保护。
start "" "http://127.0.0.1:11133/"
pause
popd
exit /b 0

:node_mode
echo Docker 未就绪，尝试使用本机 Node.js 启动。
where node >nul 2>nul
if errorlevel 1 (
  echo 请先安装 Node.js 24 LTS，或安装并启动 Docker Desktop，再双击本文件。
  echo Node.js 官网：https://nodejs.org/
  goto failed
)
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 (
  echo 请升级到 Node.js 24 或更新版本，再重新运行。
  goto failed
)
where npm >nul 2>nul
if errorlevel 1 goto failed
where curl >nul 2>nul
if errorlevel 1 (
  echo 缺少 curl，请使用带 curl 的 Windows 10/11 环境或 Docker Desktop。
  goto failed
)
echo 正在安装依赖，首次需要联网...
call npm ci --omit=dev
if errorlevel 1 goto failed
call npm run setup:ocr
if errorlevel 1 goto failed
echo 浏览器打开 http://127.0.0.1:11133/ 即可使用。
echo 请保持本窗口开启；关闭窗口会停止服务。服务器长期运行建议使用 Docker。
call npm start
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo 启动失败，请查看上方错误。密钥不要截图或发到公开群聊。
pause
popd
exit /b 1
