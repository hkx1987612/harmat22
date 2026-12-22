#Requires -Version 7.0
param(
    [string]$Adb='C:/Android/Sdk/platform-tools/adb.exe',
    [string]$Serial='emulator-5554',
    [switch]$Compact,
    [Parameter(Mandatory=$true)][string]$OutputDirectory
)
$ErrorActionPreference='Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Synthetic QA is emulator-only' }
$package='hu.harmat22.crm.mobile.qa'
$script:checks=0
[void](New-Item -ItemType Directory -Force -Path $OutputDirectory)
function Run([string[]]$Command) {
    $value=& $Adb -s $Serial @Command
    if ($LASTEXITCODE -ne 0) { throw "adb failed: $($Command -join ' ')" }
    return $value
}
function Dump([string]$Name='current') {
    for ($attempt=0; $attempt -lt 3; $attempt++) {
        $raw=(Run @('exec-out','uiautomator','dump','/dev/tty')) -join "`n"
        $start=$raw.IndexOf('<?xml'); $end=$raw.LastIndexOf('</hierarchy>')
        if ($start -ge 0 -and $end -gt $start) {
            $xml=$raw.Substring($start,$end+12-$start)
            [IO.File]::WriteAllText((Join-Path $OutputDirectory "$Name.xml"),$xml)
            return [xml]$xml
        }
        Start-Sleep -Milliseconds 300
    }
    throw 'No Android UI tree after bounded retries'
}
function Find([xml]$Tree,[string]$Label) {
    return $Tree.SelectNodes('//node') | Where-Object { $_.text -eq $Label -or $_.'content-desc' -eq $Label } | Select-Object -First 1
}
function Tap([string]$Label) {
    $tree=Dump 'before-tap'; $node=Find $tree $Label
    if (-not $node) { throw "Missing tap target: $Label" }
    $bounds=[regex]::Matches($node.bounds,'\d+') | ForEach-Object { [int]$_.Value }
    [void](Run @('shell','input','tap',[string][int](($bounds[0]+$bounds[2])/2),[string][int](($bounds[1]+$bounds[3])/2)))
}
function Assert([string]$Label) {
    $tree=Dump 'assert'
    if (-not (Find $tree $Label)) { throw "Missing UI: $Label" }
    $script:checks++
}
function AssertContains([string]$Value) {
    for ($attempt=0; $attempt -lt 6; $attempt++) {
        $tree=Dump 'assert-contains'
        if ($tree.SelectNodes('//node') | Where-Object { $_.text.Contains($Value) }) { $script:checks++; return }
        $scroll=$tree.SelectNodes('//node[@scrollable="true"]') | Select-Object -First 1
        if (-not $scroll) { break }
        $b=[regex]::Matches($scroll.bounds,'\d+') | ForEach-Object { [int]$_.Value }
        $x=[string][int](($b[0]+$b[2])/2)
        $start=[string][int]($b[1]+0.8*($b[3]-$b[1]))
        $end=[string][int]($b[1]+0.2*($b[3]-$b[1]))
        [void](Run @('shell','input','swipe',$x,$start,$x,$end,'350'))
    }
    throw "Missing value after scrolling: $Value"
}
function Screen([string]$Name) {
    [void](Dump $Name)
    [void](Run @('shell','screencap','-p','/sdcard/harmat-mobile-qa.png'))
    [void](Run @('pull','/sdcard/harmat-mobile-qa.png',(Join-Path $OutputDirectory "$Name.png")))
}
$font=((Run @('shell','settings','get','system','font_scale')) -join '').Trim()
$ime=((Run @('shell','settings','get','secure','show_ime_with_hard_keyboard')) -join '').Trim()
$size=(Run @('shell','wm','size')) -join "`n"; $density=(Run @('shell','wm','density')) -join "`n"
$oldSize=if($size -match 'Override size: (\d+x\d+)'){$Matches[1]}else{'reset'}
$oldDensity=if($density -match 'Override density: (\d+)'){$Matches[1]}else{'reset'}
try {
    if($Compact){ [void](Run @('shell','wm','size','720x1280')); [void](Run @('shell','wm','density','320')) }
    [void](Run @('shell','settings','put','system','font_scale','1.0'))
    [void](Run @('shell','settings','put','secure','show_ime_with_hard_keyboard','1'))
    [void](Run @('shell','am','force-stop',$package))
    [void](Run @('shell','pm','clear',$package))
    [void](Run @('shell','am','start','-W','-n',"$package/hu.harmat22.crm.mobile.MainActivity",'--ez','demo','true'))
    Assert '公司销售后台'; Assert '测试数据 · 不连接正式CRM'
    Tap '查看测试数据'; Assert '销售概览'; Assert '每日访问'; Screen 'overview-zh'
    Tap '邮箱'; Assert 'DEMO Sales Inbox'
    Tap 'AI 模拟来信'; AssertContains '2027 年 1 月 14 日 16:30'
    AssertContains '智能回复草稿'; Tap '智能回复草稿'; Assert '模拟回复草稿'
    AssertContains 'Kedves Érdeklődő!'
    if (Find (Dump) '发送') { throw 'Synthetic drafts must not offer delivery' }
    $draft = (Dump).SelectSingleNode('//node[@class="android.widget.EditText"]')
    if (!$draft) { throw 'Missing synthetic sales editor' }
    $bounds = [regex]::Matches($draft.bounds,'\d+') | ForEach-Object { [int]$_.Value }
    [void](Run @('shell','input','tap',[string][int](($bounds[0]+$bounds[2])/2),[string][int](($bounds[1]+$bounds[3])/2)))
    [void](Run @('shell','input','text','Test'))
    AssertContains '还原示例草稿'
    if ((Dump).OuterXml.Contains('您好！收到您的改约请求')) { throw 'Stale draft translation after edit' }
    Tap '还原示例草稿'; AssertContains '您好！收到您的改约请求'
    Tap '关闭'; Tap '关闭'
    Tap 'DEMO Sales Inbox'; AssertContains '客户询问看房时间'; AssertContains '智能回复草稿'
    AssertContains '预览：demo.pdf'; Tap '预览：demo.pdf'
    AssertContains '1 / 2'; Tap '下一页'; AssertContains '2 / 2'; Screen 'pdf-zh'; Tap '关闭'
    Tap '预览：demo.png'; AssertContains '1 / 1'; Tap '缩放'; Screen 'image-zh'; Tap '关闭'
    AssertContains '匈牙利语译成中文'; Tap '匈牙利语译成中文'; Assert '本机翻译'; Tap '取消'
    AssertContains 'DEMO plain text.'; [void](Run @('shell','input','keyevent','4'))
    Tap '已发送'; Assert 'DEMO Sales Sent'
    Tap 'Júlia'; Assert 'julia@harmat22.hu · 只读'; Assert 'DEMO Julia Inbox'
    Tap 'AI 模拟来信'; AssertContains '2 100 000 Ft'
    if (Find (Dump) '智能回复草稿') { throw 'Julia sample allowed a draft' }
    Tap '关闭'
    Tap '下一页'; Assert 'DEMO Julia Inbox page 2'; Tap '上一页'
    Tap '已发送'; Tap 'DEMO Julia Sent'; AssertContains 'DEMO plain text.'; Screen 'mail-detail-zh'
    [void](Run @('shell','input','keyevent','4')); Assert 'DEMO Julia Sent'
    Tap '锁定'; Assert '公司销售后台'
    if ((Dump).OuterXml.Contains('DEMO Julia')) { throw 'Mailbox content visible while locked' }
    Tap '查看测试数据'; Assert '销售概览'
    Tap '客户'; Assert '询价汇总'; Assert '广告来源与有效客户'; Tap '广告来源与有效客户'
    AssertContains '其中来源待核实：1'; Screen 'attribution-zh'; Tap '关闭'
    Tap '搜索记录'; [void](Run @('shell','input','text','missing-record'))
    [void](Run @('shell','input','keyevent','66')); Assert '没有匹配的记录'
    Tap '跟单'; Assert '销售跟单'; AssertContains 'DEMO Deal 202'; Screen 'deals-zh'
    Tap 'DEMO Deal 202 详情'; AssertContains 'CRM: DEMO-202'; Tap '关闭'
    Tap '房源'; Assert '房源库存'; AssertContains 'DEMO-A1-01'; Tap 'DEMO-A1-01 详情'; AssertContains '价格待议'; Tap '关闭'
    Tap '房源'; Tap '只看圣诞特惠 (2)'; AssertContains '70 000 000 Ft'; Screen 'offers-zh'
    Tap '客户'; Tap '客户档案'; Assert 'DEMO Client 401'; Screen 'clients-zh'
    Tap '设置'; Tap '中文 / Magyar'; Assert 'Ügyféladatok'; Assert 'DEMO Client 401'; Screen 'clients-hu'
    Tap 'Zárolás'; Assert 'Értékesítési központ'
    if ((Dump).OuterXml.Contains('DEMO Client')) { throw 'Customer data visible while locked' }
    $script:checks++
    Tap 'Mintaadatok megnyitása'; Tap 'Áttekintés'; Assert 'Értékesítési áttekintés'; Screen 'overview-hu'
    Tap 'Levelezés'; Tap 'Júlia'; Assert 'julia@harmat22.hu · Csak olvasás'; Screen 'mail-list-hu'
    Tap 'AI-mintalevelek'; AssertContains 'Összefoglaló:'
    if (Find (Dump) 'Választervezet') { throw 'Julia sample allowed a draft' }
    Tap 'BEZÁRÁS'
    [void](Run @('shell','settings','put','system','font_scale','1.3'))
    Assert 'Értékesítési központ'; Tap 'Mintaadatok megnyitása'
    Tap 'Ügyfelek'; Assert 'Érdeklődések'; Screen 'font130-hu'
    [void](Run @('shell','input','keyevent','3'))
    [void](Dump 'home')
    [void](Run @('shell','am','start','-W','-n',"$package/hu.harmat22.crm.mobile.MainActivity",'--ez','demo','true'))
    Assert 'Értékesítési központ'
    Tap 'Beállítások'; Tap '中文 / Magyar'; Assert '公司销售后台'
    [void](Run @('shell','am','force-stop',$package))
    [void](Run @('shell','am','start','-W','-n',"$package/hu.harmat22.crm.mobile.MainActivity",'--ez','demo','true','--ez','staff','true'))
    Tap '查看测试数据'; Assert '销售概览'
    if (Find (Dump 'staff-overview') '邮箱') { throw 'Mailbox entry visible to sales staff' }
    Tap '客户'
    if (Find (Dump 'staff-inquiries') '广告来源与有效客户') { throw 'Attribution visible to sales staff' }
    $script:checks++
    $crashes=(Run @('logcat','-d','-b','crash','-v','brief')) -join "`n"
    if ($crashes -match 'Process: hu\.harmat22\.crm\.mobile') { throw 'App crash recorded' }
    Write-Output "PASS $script:checks native UI and background-lock checks"
} finally {
    [void](Run @('shell','settings','put','system','font_scale',$font))
    [void](Run @('shell','settings','put','secure','show_ime_with_hard_keyboard',$ime))
    if($Compact){ [void](Run @('shell','wm','size',$oldSize)); [void](Run @('shell','wm','density',$oldDensity)) }
}
