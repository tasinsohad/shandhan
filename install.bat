@echo off
REM install.bat — Windows installer for AI Job Scout
REM ==================================================
REM Usage:
REM   install.bat
REM
REM What it does:
REM   1. Checks Python 3.10+ is available
REM   2. Creates a local virtualenv at .venv\
REM   3. Installs all dependencies from requirements.txt
REM ==================================================

setlocal EnableDelayedExpansion

cd /d "%~dp0"

echo === AI Job Scout - installer (Windows) ===
echo.

REM --- Python check ---
where python >nul 2>nul
if errorlevel 1 (
    echo ERROR: python not found on PATH.
    echo Install Python 3.10+ from https://www.python.org/downloads/windows/
    echo Make sure to check "Add Python to PATH" during install.
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('python -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')"') do set PY_VERSION=%%i
echo Found Python %PY_VERSION% at: 
where python
echo.

python -c "import sys; exit(0 if sys.version_info >= (3, 10) else 1)"
if errorlevel 1 (
    echo ERROR: Python 3.10+ required, found %PY_VERSION%
    pause
    exit /b 1
)
echo OK: Python version is 3.10 or newer

REM --- Virtualenv ---
if not exist ".venv" (
    echo.
    echo Creating virtualenv at .venv\ ...
    python -m venv .venv
)

call .venv\Scripts\activate.bat

echo Upgrading pip...
python -m pip install --upgrade pip --quiet

echo.
echo Installing dependencies from requirements.txt...
pip install -r requirements.txt

echo.
echo === Install complete ===
echo.
echo Virtualenv: %CD%\.venv
echo.
echo Next steps:
echo   1. Edit config.yaml - set search.provider, llm.provider ^(and any API keys^)
echo   2. Test your LLM config ^(optional^):
echo        .venv\Scripts\activate.bat ^&^& python run.py --test-llm
echo   3. Run the scraper:
echo        .venv\Scripts\activate.bat ^&^& python run.py
echo   4. Schedule it daily:
echo        powershell -ExecutionPolicy Bypass -File scripts\schedule-task.ps1
echo.
pause
