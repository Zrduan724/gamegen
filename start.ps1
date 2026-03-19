#!/usr/bin/env pwsh

Write-Host ""
Write-Host "╔══════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║         AI Game Generator Platform                       ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Check if node_modules exists
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Failed to install dependencies!" -ForegroundColor Red
        exit 1
    }
}

# Check for API key
$hasKey = $env:ANTHROPIC_API_KEY -or $env:OPENAI_API_KEY -or $env:GOOGLE_API_KEY
if (-not $hasKey) {
    Write-Host "⚠️  Warning: No API key found in environment variables!" -ForegroundColor Yellow
    Write-Host "   Please set one of:" -ForegroundColor Yellow
    Write-Host "   - ANTHROPIC_API_KEY" -ForegroundColor Yellow
    Write-Host "   - OPENAI_API_KEY" -ForegroundColor Yellow
    Write-Host "   - GOOGLE_API_KEY" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "   Or run: npx pi /login" -ForegroundColor Cyan
    Write-Host ""
}

# Kill existing Node processes on ports 3000 and 5173/5174
$ports = @(3000, 5173, 5174)
foreach ($port in $ports) {
    $connection = netstat -ano | Select-String ":$port.*LISTENING"
    if ($connection) {
        $parts = $connection -split '\s+'
        $pid = $parts[$parts.Length - 1]
        if ($pid -match '^\d+$') {
            Write-Host "Stopping process using port $port (PID: $pid)" -ForegroundColor Yellow
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
        }
    }
}

Write-Host "Starting servers..." -ForegroundColor Green
Write-Host ""
Write-Host "Backend:  http://localhost:3000" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:5174" -ForegroundColor Cyan
Write-Host ""

# Start backend
$backendJob = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    npm run server 2>&1
}

# Start frontend
$frontendJob = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    npm run client 2>&1
}

# Show logs
try {
    while ($true) {
        $backendOutput = Receive-Job -Job $backendJob
        $frontendOutput = Receive-Job -Job $frontendJob
        
        if ($backendOutput) {
            Write-Host "[Backend] " -ForegroundColor Blue -NoNewline
            Write-Host ($backendOutput -join "`n[Backend] ")
        }
        
        if ($frontendOutput) {
            Write-Host "[Frontend]" -ForegroundColor Magenta -NoNewline
            Write-Host ($frontendOutput -join "`n[Frontend] ")
        }
        
        Start-Sleep -Milliseconds 100
    }
}
finally {
    # Cleanup on exit
    Stop-Job -Job $backendJob -ErrorAction SilentlyContinue
    Stop-Job -Job $frontendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $backendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $frontendJob -ErrorAction SilentlyContinue
}
