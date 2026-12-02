@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe py -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto fail
if not exist .env copy .env.example .env
start "" http://127.0.0.1:8000
.venv\Scripts\python.exe -m uvicorn backend.server:app --host 127.0.0.1 --port 8000
:fail
pause
