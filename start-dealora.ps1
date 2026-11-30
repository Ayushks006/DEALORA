<#
.SYNOPSIS
    Starts both the DEALORA FastAPI backend and Vite React frontend on Windows 11.
.DESCRIPTION
    Launches the backend in a separate PowerShell window using discount_platform\.venv
    and starts the Vite dev server in the current window. Contains no secrets.
#>
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "discount_platform"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (-not (Test-Path $VenvPython)) {
    Write-Error "Python virtual environment not found at $VenvPython. Run: python -m venv discount_platform\.venv && discount_platform\.venv\Scripts\python.exe -m pip install -r discount_platform\requirements.txt"
    exit 1
}

Write-Host "Starting DEALORA FastAPI backend on http://localhost:8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$BackendDir'; & '$VenvPython' -m app.main"
)

Write-Host "Starting DEALORA Vite frontend on http://localhost:5173 ..." -ForegroundColor Green
Set-Location $RootDir
npm run dev
