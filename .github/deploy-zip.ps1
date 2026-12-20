# Upload a ready-to-run package using Kudu ZipDeploy. Keep the auth scope
# fixed to the intended beta site, including when polling the Location URL.
param([Parameter(Mandatory)][ValidateSet("server", "client")][string]$Package)
$ErrorActionPreference = "Stop"
$app = if ($Package -eq "server") { "loose-cannon-beta-server" } else { "loose-cannon-beta" }
$origin = "https://$app.scm.azurewebsites.net"
$folder = Join-Path $PSScriptRoot "../deploy/$Package"
$archive = Join-Path $PSScriptRoot "../deploy/$Package.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($folder, $archive)

try {
    $profiles = ([xml]$env:AZURE_PUBLISH_PROFILE).publishData.publishProfile
} catch {
    throw "Cannot parse the $Package publish profile."
} finally {
    Remove-Item Env:AZURE_PUBLISH_PROFILE -ErrorAction SilentlyContinue
}
$profile = $profiles | Where-Object {
    $_.publishMethod -in "ZipDeploy", "MSDeploy" -and
    ($_.publishUrl -split ":")[0] -eq "$app.scm.azurewebsites.net"
} | Select-Object -First 1
if (!$profile.userName -or !$profile.userPWD) { throw "No matching SCM publish profile for $app." }

$request = @{
    Authentication = "Basic"
    Credential = [pscredential]::new($profile.userName, (ConvertTo-SecureString $profile.userPWD -AsPlainText -Force))
    MaximumRedirection = 0
    SkipHttpErrorCheck = $true
    TimeoutSec = 180
}
function Show-DeploymentState {
    # On conflict, distinguish an active rollout from old deployment metadata.
    # Only emit numeric state and dates. No IDs, messages, URLs or file contents.
    try {
        $history = Invoke-WebRequest @request -Uri "$origin/api/deployments"
        if ($history.StatusCode -eq 200) {
            $recent = @($history.Content | ConvertFrom-Json | Select-Object -First 3)
            Write-Host "Recent deployments (up to three): $($recent.Count)."
            foreach ($item in $recent) {
                $started = if ($item.start_time) { ([datetime]$item.start_time).ToString("o") } else { "-" }
                $ended = if ($item.end_time) { ([datetime]$item.end_time).ToString("o") } else { "-" }
                Write-Host "Status $([int]$item.status), started $started, ended $ended."
            }
        } else { Write-Host "Deployment history HTTP $($history.StatusCode)." }
        $locks = Invoke-WebRequest @request -Uri "$origin/api/vfs/site/locks/"
        if ($locks.StatusCode -eq 200) {
            foreach ($item in ($locks.Content | ConvertFrom-Json)) {
                if ($item.name -in "deployment.lock", "deployments.lock", "status.lock", "info.lock") {
                    Write-Host "$($item.name) modified $(([datetime]$item.mtime).ToString('o'))."
                }
            }
        } else { Write-Host "Lock metadata HTTP $($locks.StatusCode)." }
    } catch { Write-Host "Deployment metadata unavailable." }
}
function Stop-Deployment($Response) {
    # Never emit raw SCM responses, headers or profile data in workflow logs.
    $reason = switch -Regex ([string]$Response.Content) {
        "quota|disk space|no space left|ENOSPC" { "Storage quota or free space"; break }
        "lock|another deployment|in progress" { "Busy deployment lock"; break }
        "run.from.package|read.only" { "Read-only package mount"; break }
        "unauthorized|authentication" { "Authentication"; break }
        default { "Check the App Service deployment log" }
    }
    if ($Response.StatusCode -eq 409) { Show-DeploymentState }
    throw "$app deployment failed (HTTP $($Response.StatusCode)). $reason."
}

Write-Host "Submitting $Package package to $app."
$response = Invoke-WebRequest @request -Uri "$origin/api/zipdeploy?isAsync=true" -Method Post -InFile $archive -ContentType "application/zip"
if ($response.StatusCode -eq 200) { return }
if ($response.StatusCode -ne 202) { Stop-Deployment $response }
$location = [uri]::new([uri]$origin, [string]$response.Headers.Location[0])
if ($location.GetLeftPart([UriPartial]::Authority) -ne $origin -or !$location.AbsolutePath.StartsWith("/api/deployments/")) {
    throw "Unexpected deployment status URL for $app."
}
for ($i = 0; $i -lt 90; $i++) {
    Start-Sleep -Seconds 5
    $status = Invoke-WebRequest @request -Uri $location
    if ($status.StatusCode -in 202, 502, 503, 504) { continue }
    if ($status.StatusCode -ne 200) { Stop-Deployment $status }
    $record = $status.Content | ConvertFrom-Json
    if ($record.status -eq 4) { Write-Host "$app deployed."; return }
    if ($record.status -eq 3) { Stop-Deployment $status }
}
throw "Timed out waiting for $app ZipDeploy."
