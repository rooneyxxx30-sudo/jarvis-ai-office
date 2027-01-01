@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=%LOCALAPPDATA%\JarvisOffice\node-24.24.0.exe"
set "NODE="
if not exist "%ProgramFiles%\nodejs\node.exe" goto portable
"%ProgramFiles%\nodejs\node.exe" -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)"
if errorlevel 1 goto portable
set "NODE=%ProgramFiles%\nodejs\node.exe"
goto launch
:portable
echo Checking portable Node.js 24 for Windows x64. First run downloads it from nodejs.org.
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $p=$env:RUNTIME; $sha='48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'; if (!(Test-Path -LiteralPath $p)) { [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($p)) | Out-Null; $tmp=$p+'.'+[guid]::NewGuid(); try { Invoke-WebRequest -UseBasicParsing -Uri 'https://nodejs.org/dist/v24.24.0/win-x64/node.exe' -OutFile $tmp; if ((Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash -ne $sha) {throw 'Download checksum mismatch'}; Move-Item -LiteralPath $tmp -Destination $p } finally {Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue} }; if ((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash -ne $sha) {throw 'Invalid Node.js checksum'}"
if errorlevel 1 goto failed
set "NODE=%RUNTIME%"
:launch
if exist ".env" (
  "%NODE%" --env-file=.env server.mjs --open
) else (
  "%NODE%" server.mjs --open
)
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check that port 8787 is free. You can also install Node.js 24 and run node server.mjs
pause
exit /b 1
