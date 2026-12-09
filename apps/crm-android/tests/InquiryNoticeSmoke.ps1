#Requires -Version 7.0
param([string]$Adb='C:/Android/Sdk/platform-tools/adb.exe', [string]$Serial='emulator-5554')
$ErrorActionPreference='Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Synthetic notification tests require an emulator' }
$package='hu.harmat22.crm.mobile.qa'
function Run([string[]]$Command) {
    $result=& $Adb -s $Serial @Command
    if ($LASTEXITCODE -ne 0) { throw "adb failure: $($Command -join ' ')" }; return ($result -join "`n")
}
function Dump {
    $text=Run @('exec-out','uiautomator','dump','/dev/tty')
    $start=$text.IndexOf('<?xml'); $end=$text.LastIndexOf('</hierarchy>')
    if ($start -lt 0 -or $end -lt $start) { throw 'Missing UI tree' }
    return [xml]($text.Substring($start,$end+12-$start))
}
function Find([string]$Label) {
    $tree=Dump
    return $tree.SelectNodes('//node') | Where-Object { $_.text -eq $Label -or $_.'content-desc' -eq $Label } | Select-Object -First 1
}
function Tap([string]$Label) {
    $node=Find $Label
    if (-not $node) { throw "Missing control: $Label" }
    $bounds=[regex]::Matches($node.bounds,'\d+') | ForEach-Object { [int]$_.Value }
    [void](Run @('shell','input','tap',[string][int](($bounds[0]+$bounds[2])/2),[string][int](($bounds[1]+$bounds[3])/2)))
}
function Launch { [void](Run @('shell','am','start','-W','-n',"$package/hu.harmat22.crm.mobile.MainActivity",'--ez','demo','true')) }
function Storage { return (Run @('shell','run-as',$package,'cat','shared_prefs/inquiry_notices_v1.xml')) }

[void](Run @('shell','am','force-stop',$package))
[void](Run @('shell','pm','clear',$package))
[void](Run @('shell','pm','grant',$package,'android.permission.POST_NOTIFICATIONS'))
Launch
Tap '查看测试数据'; Tap '设置'; Tap '开启官网询价提醒'
Tap '设置'
if (-not (Find '关闭官网询价提醒')) { throw 'Opt-in not reflected in settings' }
[void](Run @('shell','input','keyevent','4'))
$before=Storage
if (!$before.Contains('sealed_token') -or !$before.Contains('name="cursor" value="100"') -or $before.Contains('aaaaaa')) {
    throw 'Expected encrypted notice-only token and initial cursor'
}
[void](Run @('shell','input','keyevent','3'))
[void](Run @('shell','run-as',$package,'mkdir','-p','files'))
[void](Run @('shell','run-as',$package,'touch','files/fixture-new-inquiry'))
[void](Run @('shell','cmd','jobscheduler','run','-f',$package,'2209'))
[void](Run @('shell','cmd','statusbar','expand-notifications'))
Tap '有新的官网询价'
if (-not (Find '公司销售后台')) { throw 'Notification opened records without authentication' }
if (!(Storage).Contains('name="cursor" value="101"')) { throw 'Cursor did not advance' }
[void](Run @('shell','cmd','jobscheduler','run','-f',$package,'2209'))
[void](Run @('shell','cmd','statusbar','expand-notifications'))
if (Find '有新的官网询价') { throw 'Same cursor produced a duplicate notification' }
[void](Run @('shell','cmd','statusbar','collapse'))
Tap '设置'; Tap '清除此设备登录'; Tap '清除'
if (-not (Find '公司销售后台')) { throw 'Signout did not return to the login gate' }
if ((Storage).Contains('sealed_token')) { throw 'Signout retained the notice token' }
$jobs=Run @('shell','dumpsys','jobscheduler')
if ($jobs -match ("JOB\s+#\S+/2209:\s+" + [regex]::Escape($package))) { throw 'Signout retained the background job' }
Write-Output 'PASS Android inquiry notice: sealed token, background alert, authentication gate, no duplicate, signout cancellation.'
