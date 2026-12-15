<?php
declare(strict_types=1);
namespace Harmat\Finance;
defined('ABSPATH') || exit;

// Only these fragments, never the question or the report, can reach the classifier.
const TERMS = [
    '本月','这个月','这月','当月','这个自然月','上月','上个月','上个自然月','上一个月',
    '最近两个月','这两个月','本月和上月','比','相对','对照','比较','对比','多了','少了','差多少','差别','变化',
    '房屋','房子','房源','楼盘','卖掉','卖出去','卖','销售','成交','售出','去化','几套','几户','多少套',
    '回笼','回款','房款','收回','进账','入账','流入','流出','流水','收支','收入','进出','进了','出了',
    '经营','开支','支出','开销','开销大','花销','花费','花了','花掉','用掉','费用','开掉','花出去','开了多少',
    '账上','账面','可用','余额','银行','账户','存款','现金','多少钱','还有多少','还剩','手头','手里',
    '待收','应收','没收齐','未收','还没收到','拖欠','没到账','欠我们','要收','该收','逾期','催收',
    '该付','要付','待付','应付','没付','要给','要支付','未付','等着付','要花','欠别人','该结',
    '月底','月末','撑到','撑得住','够不够','够吗','够用','够付','够花','缺口','周转','够不够用',
    '股东','融资','出资','增资','缴清','补齐','补交','还需补','还要补','要补','待缴','还差','实缴','应缴','还欠',
    '福林','欧元','美元','总包','施工方','承包商','工程款','支付','付了','结了','已付','查账','核对','异常'
];
const TOPICS = ['homes','cost','flow','wallet','cash','ar','ap','gap','fund','build','check','unknown'];
const PERIODS = ['current','previous','compare','default'];

// No client-supplied path, generic process key, WordPress option or web-root config.
function financeKey(): string {
    $env=getenv('HARMAT_FINANCE_OPENAI_API_KEY',true);
    if ($env!==false && $env!=='') return $env;
    $root=dirname(__DIR__,2).'/harmat-finance-private';
    $vault=$root.'/credentials';
    $path=$vault.'/.env.finance.local';
    if (is_link($root) || is_link($vault) || is_link($path) || !is_file($path)) return '';
    $dir=@stat($vault);
    $file=@stat($path);
    if (!$dir || !$file || ($dir['mode']&0077)!==0 || ($file['mode']&0022)!==0
        || $file['uid']!==$dir['uid'] || $file['nlink']!==1 || $file['size']>600) return '';
    $line=@file_get_contents($path,false,null,0,601);
    if (!is_string($line)||!preg_match('/\AOPENAI_API_KEY=(sk-[A-Za-z0-9_-]{20,512})\r?\n?\z/D',$line,$m)) return '';
    return $m[1];
}

function smartEnabled(): bool {
    return function_exists('curl_init') && financeKey()!=='';
}

// Reject arbitrary text and numeric data. Rebuild a short synthetic prompt from trusted words.
function smartTerms($raw): ?array {
    if (!is_string($raw) || strlen($raw)>128) return null;
    $ids=json_decode(wp_unslash($raw),false,3);
    if (!is_array($ids) || count($ids)<2 || count($ids)>20) return null;
    $words=[];
    foreach ($ids as $id) {
        if (!is_int($id) || !isset(TERMS[$id])) return null;
        $words[]=TERMS[$id];
    }
    return $words;
}

// Site-wide ceiling, including failed attempts. No transcripts, IPs or identifiers.
function reserveInterpretation(string $dir): bool {
    $file=@fopen($dir.'/interpret-count.json','c+');
    if (!$file) return false;
    try {
        if (!flock($file,LOCK_EX)) return false;
        $old=stream_get_contents($file,256);
        $counts=$old==='' ? [] : json_decode((string)$old,true);
        if (!is_array($counts)) return false;
        $now=time();
        $day=intdiv($now,86400);
        $minute=intdiv($now,60);
        $daily=($counts['day']??null)===$day ? $counts['daily'] : 0;
        $recent=($counts['minute']??null)===$minute ? $counts['recent'] : 0;
        if ($daily>=100 || $recent>=8) return false;
        $body=json_encode(['day'=>$day,'daily'=>$daily+1,'minute'=>$minute,'recent'=>$recent+1]);
        return rewind($file) && ftruncate($file,0) && fwrite($file,$body)===strlen($body) && fflush($file);
    } finally { fclose($file); }
}

function readIntent($payload): ?array {
    if (($payload['status']??'')!=='completed' || !is_array($payload['output']??null)) return null;
    foreach ($payload['output'] as $message) {
        if (($message['type']??'')!=='message') continue;
        $part=$message['content'][0]??null;
        if (($part['type']??'')!=='output_text' || !is_string($part['text']??null)) return null;
        $intent=json_decode($part['text'],true,3);
        $topic=$intent['topic']??null;
        $period=$intent['period']??null;
        if (!in_array($topic,TOPICS,true) || !in_array($period,PERIODS,true)) return null;
        return ['topic'=>$topic,'period'=>$period];
    }
    return null;
}

function classifyTerms(array $words): ?array {
    $prompt='只给关键词归类，不能提供数据或操作。homes房屋成交套数或房款净回款，cost经营支出，flow收支流水，'
        .'wallet银行余额，cash现金余额，ar房款待收逾期，ap应付，gap月底资金是否够用，fund股东融资，'
        .'build已付总包工程款，check核对异常。不明确或多种无关意图返回unknown。'
        .'明确本月current，上月previous，比较本月和上月compare，未指定default。';
    $format=['type'=>'json_schema','name'=>'finance_intent','strict'=>true,
        'schema'=>['type'=>'object','additionalProperties'=>false,'required'=>['topic','period'],
            'properties'=>['topic'=>['type'=>'string','enum'=>TOPICS],
                'period'=>['type'=>'string','enum'=>PERIODS]]]];
    $body=json_encode(['model'=>'gpt-5.4-nano','store'=>false,'max_output_tokens'=>96,
        'instructions'=>$prompt,'input'=>implode(' / ',$words),'text'=>['format'=>$format]],JSON_THROW_ON_ERROR);
    $ch=curl_init('https://api.openai.com/v1/responses');
    if (!$ch || !curl_setopt_array($ch,[
        CURLOPT_POST=>true, CURLOPT_POSTFIELDS=>$body, CURLOPT_RETURNTRANSFER=>true,
        CURLOPT_FOLLOWLOCATION=>false, CURLOPT_CONNECTTIMEOUT=>3, CURLOPT_TIMEOUT=>9,
        CURLOPT_HTTPHEADER=>['Content-Type: application/json',
            'Authorization: Bearer '.financeKey()]
    ])) return null;
    $result=curl_exec($ch);
    if (curl_getinfo($ch,CURLINFO_RESPONSE_CODE)!==200 || !is_string($result) || strlen($result)>65536) return null;
    return readIntent(json_decode($result,true,24));
}

function respondIntent(string $dir): void {
    $answer=null;
    try {
        $words=smartTerms($_POST['terms']??null);
        if (!smartEnabled()) http_response_code(503);
        elseif (!$words) http_response_code(400);
        elseif (!reserveInterpretation($dir)) http_response_code(429);
        else $answer=classifyTerms($words);
    } catch (\Throwable) { /* No provider payloads or diagnostics in the response. */ }
    if (!$answer && http_response_code()===200) http_response_code(503);
    echo wp_json_encode($answer);
    exit;
}
