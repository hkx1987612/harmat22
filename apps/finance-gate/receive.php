<?php
// Private CLI only. Never copy this file into the document root.
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit(1);
umask(0077);
$dir=__DIR__;
if(!is_file($dir.'/access.json')) exit(2);
$lock=fopen($dir.'/.update.lock','c');
if(!$lock||!flock($lock,LOCK_EX|LOCK_NB))exit(3);
$meta=json_decode((string)fgets(STDIN,240),true);
if(!is_array($meta)||!preg_match('/^[a-f0-9]{64}$/D',$meta['sha']??'')
    ||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/D',$meta['time']??'')
    ||strtotime($meta['time'])>time()+300)exit(4);
$summary=null;
if(isset($meta['summary'])){
    $summary=rtrim((string)fgets(STDIN,65538),"\n");
    if(strlen($summary)>65535||!is_string($meta['summary'])||
        !hash_equals($meta['summary'],hash('sha256',$summary)))exit(10);
    $data=json_decode($summary,true,16);
    if(($data['schema']??null)!==1||($data['sha']??null)!==$meta['sha']||
        ($data['time']??null)!==$meta['time'])exit(11);
}
$raw=stream_get_contents(STDIN,8000001);
if(!$raw || strlen($raw)>8000000 || !hash_equals($meta['sha'],hash('sha256',$raw)))exit(5);
$page=@gzdecode($raw,24000000);
if(!$page||strlen($page)<100000||!preg_match('/<!doctype html>/i',substr($page,0,180)))exit(6);
$target=$dir.'/current.json';
$old=is_file($target)?file_get_contents($target):null;
if($old!==null){
    $v=json_decode($old,true,16,JSON_THROW_ON_ERROR);
    if($v['time']>$meta['time']||($v['time']===$meta['time']&&$v['sha']!==$meta['sha']))exit(7);
}
function saveVersion(string $path,string $s):void {
    $tmp=$path.'.'.bin2hex(random_bytes(5));
    if(file_put_contents($tmp,$s)!==strlen($s)||!rename($tmp,$path))exit(8);
}
$file=$dir.'/'.$meta['sha'].'.html.gz';
saveVersion($file,$raw);
if(!hash_equals(hash_file('sha256',$file),$meta['sha']))exit(9);
if($summary!==null){
    $path=$dir.'/'.$meta['sha'].'.assistant.json';
    saveVersion($path,$summary);
    if(!hash_equals($meta['summary'],hash_file('sha256',$path)))exit(12);
}
if($old!==null&&$meta['sha']!==$v['sha'])saveVersion($dir.'/previous.json',$old);
saveVersion($target,json_encode(['sha'=>$meta['sha'],'time'=>$meta['time']], JSON_THROW_ON_ERROR));
echo "OK ".$meta['sha']."\n";
