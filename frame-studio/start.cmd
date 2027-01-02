@echo off
cd /d "%~dp0"
set PY=python
where py >nul 2>&1 && set PY=py -3
%PY% -V || (echo Install Python 3.11 or 3.12 x64 from python.org & pause & exit /b)
if not exist .venv\Scripts\python.exe %PY% -m venv .venv || (pause & exit /b)
set V=.venv\Scripts\python.exe
%V% -c "import imageio_ffmpeg,win32crypt" 2>nul || %V% -m pip install imageio-ffmpeg==0.6.0 pywin32 || (pause & exit /b)
%V% -c "import vosk,onnxruntime,numpy" 2>nul || %V% -m pip install vosk==0.3.45 onnxruntime numpy
%V% studio.py
pause
