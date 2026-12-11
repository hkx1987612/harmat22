<?php
declare(strict_types=1);
if (!in_array(PHP_SAPI, ['cli','cli-server'], true)) exit(1);
define('ABSPATH', __DIR__.'/');

use Harmat\SalesMailbox\MailboxAttachments as Attachments;
use Harmat\SalesMailbox\EncryptedMailbox;

function esc_html($value) { return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8'); }
function esc_url($value) { return esc_html($value); }
function home_url($path) { return 'http://127.0.0.1:8892'.$path; }
function add_query_arg($args,$url) { return $url.'?'.http_build_query($args); }
function wp_create_nonce($action) { return substr(hash('sha256','synthetic-only:'.$action),0,10); }
function wp_verify_nonce($nonce,$action) { return hash_equals(wp_create_nonce($action),$nonce) ? 1 : false; }
function status_header($code) { http_response_code($code); }
function verify(bool $ok, string $test): void { if (!$ok) throw new RuntimeException($test); }

require dirname(__DIR__,2).'/wp-plugins/harmat-sales-manager/sales-mailbox-transport.php';

function demo_image(): string {
    $chunk = static fn(string $tag,string $data) => pack('N',strlen($data)).$tag.$data.pack('N',crc32($tag.$data));
    $width=240; $height=120; $pixels='';
    for ($y=0; $y<$height; $y++) {
        $pixels.="\x00";
        for ($x=0; $x<$width; $x++) {
            $pixels.=$x<80 ? "\x30\x58\x4d" : ($x<160 ? "\x8e\xb3\xbb" : "\xd8\xb9\x82");
        }
    }
    return "\x89PNG\r\n\x1a\n".$chunk('IHDR',pack('NNCCCCC',$width,$height,8,2,0,0,0))
        .$chunk('IDAT',gzcompress($pixels)).$chunk('IEND','');
}

function demo_pdf(): string {
    $stream="BT /F1 23 Tf 50 190 Td (Harmat CRM - synthetic PDF) Tj ET\n";
    $objects=[
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 390 260] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        '<< /Length '.strlen($stream)." >>\nstream\n".$stream.'endstream',
    ];
    $pdf="%PDF-1.4\n"; $offsets=[];
    foreach ($objects as $i=>$object) {
        $offsets[]=strlen($pdf);
        $pdf.=($i+1)." 0 obj\n".$object."\nendobj\n";
    }
    $xref=strlen($pdf);
    $pdf.="xref\n0 6\n0000000000 65535 f \n";
    foreach ($offsets as $offset) $pdf.=sprintf("%010d 00000 n \n",$offset);
    return $pdf."trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n".$xref."\n%%EOF\n";
}

$items=[
    ['id'=>'2','type'=>'image/png','name'=>'DEMO image.png'],
    ['id'=>'3','type'=>'application/pdf','name'=>'DEMO document.pdf'],
    ['id'=>'4','type'=>'image/svg+xml','name'=>'DEMO blocked.svg'],
];
$image=demo_image();
$pdf=demo_pdf();
if (PHP_SAPI === 'cli-server') {
    header('Cache-Control: private, no-store', true);
    header('Referrer-Policy: no-referrer', true);
    if (isset($_GET['mail_preview'])) {
        $selection=Attachments::selection('sales',$_GET);
        if ($selection === null) { status_header(404); exit; }
        if (!in_array($_SERVER['REQUEST_METHOD'], ['GET','HEAD'],true)) { status_header(405); exit; }
        $part=$selection[2];
        Attachments::response($part==='2'?['type'=>'image/png','bytes'=>$image]
            :($part==='3'?['type'=>'application/pdf','bytes'=>$pdf]:[]),$_SERVER['REQUEST_METHOD']);
        exit;
    }
    $lang=($_GET['lang'] ?? '')==='hu'?'hu':'zh';
    $tr=static fn($zh,$hu)=>esc_html($lang==='hu'?$hu:$zh);
    echo '<!doctype html><meta charset="UTF-8"><meta name="viewport" content="width=device-width">'
        .'<title>Harmat CRM | Attachment QA</title><body style="font:16px system-ui;color:#243631;background:#eff0eb">'
        .'<main style="max-width:680px;margin:32px auto;padding:18px"><h1>Harmat CRM | Attachment QA</h1><article>';
    Attachments::render($items,'sales','inbox','61',1,$tr);
    echo '</article></main></body>';
    exit;
}

verify(Attachments::validBytes($image,'image/png'), 'PNG accepted');
verify(Attachments::validBytes($pdf,'application/pdf'), 'PDF accepted');
verify(!Attachments::validBytes($image,'application/pdf'), 'MIME mismatch refused');
verify(!Attachments::validBytes('<svg/>','image/svg+xml'), 'SVG refused');
verify(!Attachments::validBytes($pdf.str_repeat('x',Attachments::MAX_BYTES),'application/pdf'), 'oversize refused');
verify(Attachments::type('application/octet-stream','PLAN.PDF')==='application/pdf', 'generic PDF recognized');
verify(Attachments::type('text/html','fake.pdf')==='', 'HTML stays blocked regardless of extension');

$tree=(object)['type'=>1,'parts'=>[
    (object)['type'=>0,'subtype'=>'PLAIN'],
    (object)['type'=>1,'parts'=>[
        (object)['type'=>0,'subtype'=>'HTML'],
        (object)['type'=>5,'subtype'=>'PNG','bytes'=>strlen($image),'disposition'=>'INLINE'],
    ]],
    (object)['type'=>3,'subtype'=>'OCTET-STREAM','bytes'=>strlen($pdf),'dparameters'=>[(object)['attribute'=>'filename','value'=>'plan.pdf']]],
    (object)['type'=>5,'subtype'=>'SVG+XML','bytes'=>120],
    (object)['type'=>3,'subtype'=>'PDF','bytes'=>Attachments::MAX_BYTES*3+1],
]];
$parts=(new ReflectionMethod(EncryptedMailbox::class,'attachments'))->invoke(null,$tree);
verify(array_map('strval',array_keys($parts))===['2.2','3'], 'only image and PDF MIME sections are selectable');

ob_start(); Attachments::render($items,'sales','inbox','61',1,static fn($zh,$hu)=>esc_html($zh)); $html=ob_get_clean();
$doc=new DOMDocument(); @$doc->loadHTML('<?xml encoding="UTF-8">'.$html);
$xp=new DOMXPath($doc);
$links=$xp->query('//a[@href]');
verify($links->length===2 && $xp->query('//img[@src]')->length===0,'no automatic attachment loading');
parse_str(parse_url($links->item(0)->getAttribute('href'),PHP_URL_QUERY),$query);
verify(Attachments::selection('sales',$query)===['inbox','61','2',1],'read token binds mailbox and message');
foreach ([
    ['mail_uid'=>'62'],['folder'=>'sent'],['mail_preview'=>'3'],['mail_preview'=>'1.0'],
    ['mail_preview'=>['2']],['preview_token'=>'0000000000'],['mail_uid'=>'4294967296'],['mail_ref'=>str_repeat('f',64)],
] as $modification) verify(Attachments::selection('sales',$modification+$query)===null,'unsafe or mismatched selector refused');
verify(Attachments::selection('julia',$query)===null,'Sales token cannot be used for Julia');
$ref=str_repeat('a',64);
$julia=['folder'=>'sent','mail_ref'=>$ref,'mail_page'=>'2','mail_preview'=>'2.2',
        'preview_token'=>wp_create_nonce('harmat-preview:julia:sent:'.$ref.':2.2:2')];
verify(Attachments::selection('julia',$julia)===['sent',$ref,'2.2',2],'Julia folder and page valid');
verify(Attachments::selection('julia',['mail_page'=>'1']+$julia)===null,'Julia token cannot cross pages');
echo "PASS synthetic attachment types, MIME tree, lazy UI, and bound read tokens\n";
