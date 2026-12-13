#Requires -Version 7.0
param([string]$AndroidSdk='C:/Android/Sdk')
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$assets=Join-Path $root 'mobile/src/debug/assets/crm-fixtures'
$apk=Join-Path $root 'mobile/build/outputs/apk/debug/mobile-debug.apk'
Push-Location $root
try {
    php tests/MobileFixtures.php
    if ($LASTEXITCODE -ne 0) { throw 'CRM fixtures failed' }
    foreach ($name in @('update.apk','update.json')) {
        $file=Join-Path $assets $name
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
    }
    $env:ANDROID_HOME=$AndroidSdk
    $env:JAVA_TOOL_OPTIONS="-Djdk.net.unixdomain.tmpdir=$($root.Replace('\','/'))/build/no-unix-sockets"
    gradle :mobile:assembleDebug --offline --console=plain --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Debug update target failed' }
    $data=(& "$AndroidSdk/build-tools/35.0.0/aapt.exe" dump badging $apk) -join "`n"
    if ($LASTEXITCODE -ne 0 -or $data -notmatch "package: name='hu\.harmat22\.crm\.mobile\.qa' versionCode='12' versionName='(1\.1\.1-test-qa)'") {
        throw 'Unexpected update fixture identity'
    }
    $name=$Matches[1]
    Copy-Item -LiteralPath $apk -Destination (Join-Path $assets 'update.apk')
    @{
        schema=1; package='hu.harmat22.crm.mobile.qa'; version_code=12; version_name=$name; min_sdk=28
        size=(Get-Item -LiteralPath $apk).Length; sha256=(Get-FileHash -LiteralPath $apk).Hash.ToLowerInvariant()
        notes_zh='仅供模拟器测试的更新包。'; notes_hu='Csak emulátoros tesztcsomag.'
    } | ConvertTo-Json -Compress | Set-Content -LiteralPath (Join-Path $assets 'update.json') -Encoding utf8NoBOM
    gradle :mobile:assembleDebug -PcrmUpdateQaBaseline=true --offline --console=plain --quiet
    if ($LASTEXITCODE -ne 0) { throw 'Debug update baseline failed' }
    $data=(& "$AndroidSdk/build-tools/35.0.0/aapt.exe" dump badging $apk) -join "`n"
    if ($LASTEXITCODE -ne 0 -or $data -notmatch "versionCode='11'") { throw 'Baseline did not have lower version' }
    Write-Output $apk
} finally { Pop-Location }
