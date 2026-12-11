#Requires -Version 7.0
param(
    [string]$Adb='C:/Android/Sdk/platform-tools/adb.exe',
    [string]$Serial='emulator-5554',
    [int]$EnrolledId=1,
    [int]$WrongId=2,
    [Parameter(Mandatory=$true)][string]$OutputDirectory
)
$ErrorActionPreference='Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Never simulate biometrics on a physical device' }
$package='hu.harmat22.crm.mobile.qa'
[void](New-Item -ItemType Directory -Force -Path $OutputDirectory)
$script:checks=0
function Run([string[]]$Command) {
    $result=& $Adb -s $Serial @Command
    if ($LASTEXITCODE -ne 0) { throw "adb failure: $($Command -join ' ')" }; return $result
}
function Dump([string]$Name='state') {
    $raw=(Run @('exec-out','uiautomator','dump','/dev/tty')) -join "`n"
    $start=$raw.IndexOf('<?xml'); $end=$raw.LastIndexOf('</hierarchy>')
    if ($start -lt 0 -or $end -lt $start) { throw 'Missing XML' }
    $xml=$raw.Substring($start,$end+12-$start)
    [IO.File]::WriteAllText((Join-Path $OutputDirectory "$Name.xml"),$xml)
    return [xml]$xml
}
function Tap([string]$Text) {
    $tree=Dump 'tap'
    $node=$tree.SelectNodes('//node') | Where-Object { $_.text -eq $Text -or $_.'content-desc' -eq $Text } | Select-Object -First 1
    if (-not $node) { throw "Missing control: $Text" }
    $b=[regex]::Matches($node.bounds,'\d+') | ForEach-Object { [int]$_.Value }
    [void](Run @('shell','input','tap',[string][int](($b[0]+$b[2])/2),[string][int](($b[1]+$b[3])/2)))
}
function Assert([string]$Text,[string]$Name='assert') {
    $tree=Dump $Name
    if (-not ($tree.SelectNodes('//node') | Where-Object { $_.text -eq $Text -or $_.'content-desc' -eq $Text })) { throw "Missing UI: $Text" }
    $script:checks++
}
function Finger([int]$Id) { [void](Run @('emu','finger','touch',"$Id")); [void](Run @('emu','finger','remove')) }
function StartQa([long]$Age=0) {
    [void](Run @('shell','am','start','-W','-n',"$package/hu.harmat22.crm.mobile.MainActivity",
        '--ez','demo','true','--ez','secureCaptureQa','true','--el','qaIdleElapsedMs',"$Age"))
}
function AssertCapture([bool]$Blocked) {
    for ($i=0; $i -lt 12; $i++) {
        $dump=(Run @('shell','dumpsys','window','windows')) -join "`n"
        $block=([regex]::Split($dump,'(?m)^\s*Window #\d+ ')) | Where-Object {
            $_ -match '^Window\{[^\r\n]*hu\.harmat22\.crm\.mobile\.qa/hu\.harmat22\.crm\.mobile\.MainActivity'
        } | Select-Object -First 1
        if ($block) {
            $attrs=[regex]::Match($block,'(?m)^\s*fl=([^\r\n]+)')
            if ($attrs.Success -and ($attrs.Groups[1].Value -match '\bSECURE\b') -eq $Blocked) {
                $script:checks++
                return
            }
        }
        Start-Sleep -Milliseconds 180
    }
    throw "Unexpected secure flag ($Blocked expected)"
}
[void](Run @('shell','am','force-stop',$package)); [void](Run @('shell','pm','clear',$package)); StartQa
Assert '公司销售后台'
Tap '账号登录'; Assert '启用指纹解锁？'
[void](Run @('shell','input','keyevent','3')); [void](Dump 'offer-home'); StartQa
Assert '公司销售后台' 'offer-background-locked'
if ((Dump 'offer-dismissed').OuterXml.Contains('启用指纹解锁？')) {throw 'Enrollment offer survived background lock'}
$script:checks++
Tap '账号登录'; Assert '启用指纹解锁？'; Tap '启用'; Assert 'Harmat CRM 指纹验证' 'save-prompt'
Finger $WrongId; Assert 'Harmat CRM 指纹验证' 'wrong-save-finger'
Finger $EnrolledId; Assert '销售概览' 'saved'
$prefs=(Run @('shell','run-as',$package,'cat','shared_prefs/session_v1_fixture.xml')) -join ''
if (!$prefs.Contains('ciphertext') -or !$prefs.Contains('iv') -or $prefs.Contains('synthetic-session') -or $prefs.Contains('wordpress_logged_in')) { throw 'Session was not stored as ciphertext only' }
$script:checks++
$quick=(Run @('shell','run-as',$package,'cat','shared_prefs/quick_session_v1_fixture.xml')) -join ''
if (!$quick.Contains('ciphertext') -or !$quick.Contains('iv') -or $quick.Contains('synthetic-session') -or $quick.Contains('wordpress_logged_in')) { throw 'Trusted session contains plaintext' }
$script:checks++
AssertCapture $true
Tap '设置'; Tap '截图设置'; Tap '允许截图'; Tap '保存'; AssertCapture $false
Tap '锁定'; Assert '公司销售后台'; Assert '指纹解锁'
AssertCapture $true
Tap '指纹解锁'; Assert 'Harmat CRM 指纹验证' 'unlock-prompt'
Finger $WrongId; Assert 'Harmat CRM 指纹验证' 'wrong-unlock-finger'
Tap '取消'; Assert '公司销售后台' 'cancelled'
if ((Dump 'cancelled-hidden').OuterXml.Contains('DEMO Deal')) { throw 'Private records visible after cancel' }; $script:checks++
Tap '指纹解锁'; Assert 'Harmat CRM 指纹验证'; Finger $EnrolledId; Assert '销售概览' 'unlocked'
[void](Run @('shell','input','keyevent','3')); [void](Dump 'home'); StartQa
Assert '销售概览' 'background-no-prompt'
AssertCapture $false
[void](Run @('shell','am','force-stop',$package)); StartQa
Assert '销售概览' 'restart-no-prompt'
[void](Run @('shell','am','force-stop',$package)); StartQa (7L*24*60*60*1000)
Assert 'Harmat CRM 指纹验证' 'expired-weekly-prompt'
Tap '取消'; Assert '公司销售后台' 'expired-still-locked-after-cancel'
AssertCapture $true
Tap '指纹解锁'; Assert 'Harmat CRM 指纹验证'; Finger $EnrolledId; Assert '销售概览' 'expired-restored'
Tap '设置'; Tap '截图设置'; Tap '允许截图'; Tap '保存'; AssertCapture $true
Tap '设置'; Tap '退出此设备'; Tap '清除'; Assert '公司销售后台' 'local-signout'
if ((Dump 'no-saved-session').OuterXml.Contains('text="指纹解锁"')) { throw 'Saved biometric session survived signout' }; $script:checks++
Write-Output "PASS $script:checks biometric, weekly resume, ciphertext, capture policy, and signout checks"
