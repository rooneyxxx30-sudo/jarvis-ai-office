@echo off
cd /d "%~dp0"
set PY=python
where py >nul 2>&1 && set PY=py -3
%PY% -V || (echo Install Python 3.10+ from python.org first & pause & exit /b)
if not exist .venv\Scripts\python.exe %PY% -m venv .venv || (pause & exit /b)
if not exist .venv\Lib\site-packages\win32 .venv\Scripts\python.exe -m pip install imageio-ffmpeg==0.6.0 pywin32 || (pause & exit /b)
.venv\Scripts\python.exe studio.py
pause
