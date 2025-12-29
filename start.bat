@echo off
chcp 65001 >nul 2>&1

echo =================================================================
echo Product-naming-system - Windows Launcher
echo =================================================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo Node.js detected:
node --version

echo.

REM Check if we're in the right directory
if not exist "package.json" (
    echo ERROR: package.json not found
    echo Please run this script from the project root directory
    echo.
    pause
    exit /b 1
)

REM Check if node_modules exists
if not exist "node_modules" (
    echo Installing dependencies...
    echo This may take a few minutes...
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
)

echo.
echo Choose an option:
echo 1. Start Development Server (recommended for development)
echo 2. Build for Production
echo 3. Preview Production Build
echo 4. Exit
echo.
set /p choice="Enter your choice (1-4): "

if "%choice%"=="1" (
    echo Starting development server...
    echo Browser will open automatically at http://localhost:5173
    npm run dev
) else if "%choice%"=="2" (
    echo Building for production...
    npm run build
    echo.
    echo Build complete! Files are in the 'dist' folder.
    echo You can now deploy the contents of the 'dist' folder to any web server.
    pause
) else if "%choice%"=="3" (
    echo Building and previewing production version...
    npm run build
    if %errorlevel% neq 0 (
        echo ERROR: Build failed, cannot preview
        pause
        exit /b 1
    )
    echo.
    echo Starting preview server...
    echo Browser will open automatically at http://localhost:4173
    npm run preview
) else if "%choice%"=="4" (
    echo Goodbye!
    exit /b 0
) else (
    echo Invalid choice. Please run the script again.
    pause
    exit /b 1
)

pause