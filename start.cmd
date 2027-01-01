@echo off
cd /d "%~dp0"
if exist .env (node --env-file=.env server.mjs) else (node server.mjs)
pause
