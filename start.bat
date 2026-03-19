@echo off
chcp 65001 >nul
echo.
echo ╔══════════════════════════════════════════════════════════╗
echo ║         AI Game Generator Platform                       ║
echo ╚══════════════════════════════════════════════════════════╝
echo.

:: Check if node_modules exists
if not exist "node_modules\" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo Failed to install dependencies!
        pause
        exit /b 1
    )
)

echo Starting servers...
echo.
echo Backend will be available at: http://localhost:3000
echo Frontend will be available at: http://localhost:5173
echo.

:: Start both servers
call npm run dev

pause
