# schedule-task.ps1 — set up a Windows Task Scheduler entry for AI Job Scout
# =============================================================================
# Usage (run in PowerShell as Administrator):
#   powershell -ExecutionPolicy Bypass -File scripts\schedule-task.ps1
#
# What it does:
#   1. Reads the desired daily time from config.yaml (schedule.daily_time)
#   2. Creates (or refreshes) a Windows Scheduled Task that runs the scraper daily
#   3. Logs go to data\job_scrape.log
#
# To REMOVE the scheduled task later:
#   Unregister-ScheduledTask -TaskName "AIJobScout" -Confirm:$false
# =============================================================================

#Requires -Version 5.1

$ErrorActionPreference = "Stop"

$ScriptDir = Resolve-Path "$PSScriptRoot\.."
Set-Location $ScriptDir

# --- Read time from config.yaml ---
$DailyTime = "08:00"
if (Test-Path "config.yaml") {
    try {
        $config = Get-Content "config.yaml" -Raw | ConvertFrom-Yaml 2>$null
        if (-not $config) {
            # Fallback: simple regex parse
            $content = Get-Content "config.yaml" -Raw
            if ($content -match "daily_time:\s*`"?(\d{1,2}:\d{2})`"?\s*") {
                $DailyTime = $Matches[1]
            }
        } else {
            $DailyTime = $config.schedule.daily_time
        }
    } catch {
        Write-Warning "Could not parse config.yaml via ConvertFrom-Yaml; using regex."
        $content = Get-Content "config.yaml" -Raw
        if ($content -match "daily_time:\s*`"?(\d{1,2}:\d{2})`"?\s*") {
            $DailyTime = $Matches[1]
        }
    }
}

# Parse HH:MM
if ($DailyTime -match "^(\d{1,2}):(\d{2})$") {
    $Hour = [int]$Matches[1]
    $Minute = [int]$Matches[2]
} else {
    Write-Error "Invalid time '$DailyTime' in config.yaml. Use 24h HH:MM format (e.g. 08:00)."
    exit 1
}

# --- Detect venv python ---
$VenvPython = Join-Path $ScriptDir ".venv\Scripts\python.exe"
if (Test-Path $VenvPython) {
    $PythonBin = $VenvPython
} else {
    $PythonBin = (Get-Command python).Source
    Write-Warning "No .venv found. Using system python: $PythonBin"
    Write-Warning "Run install.bat first to create the virtualenv."
}

$RunScript = Join-Path $ScriptDir "run.py"
$LogFile = Join-Path $ScriptDir "data\job_scrape.log"
$TaskName = "AIJobScout"

$Action = New-ScheduledTaskAction `
    -Execute $PythonBin `
    -Argument "`"$RunScript`" >> `"$LogFile`" 2>&1" `
    -WorkingDirectory $ScriptDir

$Trigger = New-ScheduledTaskTrigger -Daily -At "$($Hour.ToString('HH')):$($Minute.ToString('00'))"

$Settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -DontStopOnIdleEnd `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1)

$Principal = New-ScheduledTaskPrincipal `
    -UserId $env:USERNAME `
    -LogonType Interactive `
    -RunLevel Limited

Write-Host "=== AI Job Scout - Windows Task Scheduler setup ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Task name:       $TaskName"
Write-Host "Daily run time:  $($Hour.ToString('HH')):$($Minute.ToString('00')) (your local time)"
Write-Host "Working dir:     $ScriptDir"
Write-Host "Python:          $PythonBin"
Write-Host "Run script:      $RunScript"
Write-Host "Log file:        $LogFile"
Write-Host ""

# --- Remove existing task if present ---
if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Write-Host "Removing existing task '$TaskName'..."
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
}

# --- Register the new task ---
Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $Action `
    -Trigger $Trigger `
    -Settings $Settings `
    -Principal $Principal `
    -Description "Daily scrape of vibe coding & AI automation jobs (USA/Canada/EU/Australia)"

Write-Host ""
Write-Host "OK: Scheduled task '$TaskName' created." -ForegroundColor Green
Write-Host ""
Write-Host "To verify:        Get-ScheduledTask -TaskName $TaskName"
Write-Host "To run now:       Start-ScheduledTask -TaskName $TaskName"
Write-Host "                  (or just run:  python run.py)"
Write-Host "To remove:        Unregister-ScheduledTask -TaskName $TaskName -Confirm:`$false"
Write-Host ""
Write-Host "First scheduled run: tomorrow at $($Hour.ToString('HH')):$($Minute.ToString('00'))."
