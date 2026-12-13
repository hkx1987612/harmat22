#Requires -Version 7.0
param(
    [string]$Adb='C:/Android/Sdk/platform-tools/adb.exe',
    [string]$Serial='emulator-5554',
    [Parameter(Mandatory=$true)][string]$OutputDirectory
)
$ErrorActionPreference='Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Synthetic install confirmation QA is emulator-only' }
$package='hu.harmat22.crm.mobile.qa'
[void](New-Item -ItemType Directory -Force -Path $OutputDirectory)

function Run([string[]]$Command) {
    $result=& $Adb -s $Serial @Command
    if ($LASTEXITCODE -ne 0) { throw "ADB operation failed: $($Command[0])" }
    return $result
}
function Dump([string]$Name) {
    $raw=(Run @('exec-out','uiautomator','dump','/dev/tty')) -join "`n"
    $start=$raw.IndexOf('<?xml'); $end=$raw.LastIndexOf('</hierarchy>')
    if ($start -lt 0 -or $end -lt $start) { throw 'Missing UI tree' }
    $xml=$raw.Substring($start,$end+12-$start)
    [IO.File]::WriteAllText((Join-Path $OutputDirectory "$Name.xml"),$xml)
    return [xml]$xml
}
function Node([string]$Text) {
    for ($i=0; $i -lt 3; $i++) {
        $tree=Dump 'last'
        $node=$tree.SelectNodes('//node') | Where-Object { $_.text -eq $Text -or $_.'content-desc' -eq $Text } | Select-Object -First 1
        if ($node) { return $node }
    }
    throw "Not present: $Text"
}
function Tap([string]$Text) {
    $b=[regex]::Matches((Node $Text).bounds,'\d+') | ForEach-Object { [int]$_.Value }
    [void](Run @('shell','input','tap',[string][int](($b[0]+$b[2])/2),[string][int](($b[1]+$b[3])/2)))
}
function VersionUnchanged {
    $data=(Run @('shell','dumpsys','package',$package)) -join "`n"
    if ($data -notmatch '\bversionCode=10\b') { throw 'Fixture APK was unexpectedly installed' }
}
function OfferUpdate {
    Tap '设置'; Tap '检查更新'; [void](Node '可更新到 1.1.0-test-qa')
}
try {
    [void](Run @('shell','pm','clear',$package))
    [void](Run @('shell','appops','set',$package,'REQUEST_INSTALL_PACKAGES','default'))
    [void](Run @('shell','am','start','-W','-n',"$package/hu.harmat22.crm.mobile.MainActivity",'--ez','demo','true'))
    VersionUnchanged
    Tap '查看测试数据'; OfferUpdate; Tap '下载更新'; [void](Node '需要系统安装许可')
    Tap '取消'; VersionUnchanged
    [void](Run @('shell','appops','set',$package,'REQUEST_INSTALL_PACKAGES','allow'))
    OfferUpdate; Tap '下载更新'; [void](Node '安装 1.1.0-test-qa')
    VersionUnchanged
    Tap '打开系统安装器'
    $prompt=Dump 'installer-confirmation'
    $actions=$prompt.SelectNodes('//node') | Where-Object { $_.package -match 'packageinstaller' -and $_.text -match '^(Update|Install)$' }
    if (!$actions) { throw 'Android system installation confirmation not shown' }
    VersionUnchanged
    [void](Run @('shell','input','keyevent','4'))
    VersionUnchanged
    Write-Output 'PASS update offer, first-permission gate, verified private file, and visible Android confirmation cancelled without installing'
} finally {
    [void](Run @('shell','appops','set',$package,'REQUEST_INSTALL_PACKAGES','default'))
}
