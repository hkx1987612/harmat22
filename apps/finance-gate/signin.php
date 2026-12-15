<?php
declare(strict_types=1);
namespace Harmat\Finance;
defined('ABSPATH') || exit;

// Only the finance path uses this cookie. No WordPress admin cookie is issued here.
const COOKIE_NAME = '__Secure-HMFinance';
const LIFETIME = 28800;

function cookie(string $value, int $until): void {
    setcookie(COOKIE_NAME,$value,['expires'=>$until,'path'=>'/finance/','secure'=>true,
        'httponly'=>true,'samesite'=>'Lax']);
}

function digest(string $input): string {
    return hash_hmac('sha256','hm-finance:v2:'.$input,wp_salt('auth'));
}

function writePrivate(string $path,string $s): void {
    $old=umask(0077);
    try {
        $tmp=$path.'.'.bin2hex(random_bytes(6));
        if(file_put_contents($tmp,$s)!==strlen($s)||!rename($tmp,$path))throw new \RuntimeException();
    } finally {umask($old);}
}

function loadMember(string $auth): ?array {
    $m=json_decode((string)@file_get_contents($auth.'/reader.json'),true);
    if(!is_array($m)||!is_string($m['name']??null)||!is_string($m['hash']??null)
        ||(password_get_info($m['hash'])['algoName']??'')!=='argon2id')return null;
    return $m;
}

function adminProof($user,array $ids): ?string {
    if(!$user || !isset($ids[(int)$user->ID]) || !in_array('administrator',(array)$user->roles,true)
       || !user_can($user,'manage_options')
       || !hash_equals((string)$ids[(int)$user->ID],hash('sha256',(string)$user->user_login)))return null;
    return digest('admin:'.$user->ID.':'.$user->user_pass);
}

function active(string $auth,string $token,array $ids,?array $reader): bool {
    if(!preg_match('/^[a-f0-9]{64}$/D',$token))return false;
    $path=$auth.'/sessions/'.digest('session:'.$token);
    $s=json_decode((string)@file_get_contents($path),true);
    if(!is_array($s)||!is_int($s['expires']??null)||$s['expires']<=time())return false;
    $proof=match($s['kind']??''){
        'admin'=>adminProof(get_user_by('id',(int)$s['id']),$ids),
        'reader'=>$reader?digest('reader:'.$reader['name'].':'.$reader['hash']):null,
        default=>null,
    };
    return $proof!==null && hash_equals($proof,(string)($s['proof']??''));
}

function startView(string $auth,array $identity):void {
    $token=bin2hex(random_bytes(32));
    $identity['expires']=time()+LIFETIME;
    writePrivate($auth.'/sessions/'.digest('session:'.$token),json_encode($identity,JSON_THROW_ON_ERROR));
    cookie($token,0);
    foreach(glob($auth.'/sessions/*')?:[] as $old){
        if(preg_match('/^[a-f0-9]{64}$/D',basename($old))&&@filemtime($old)<time()-LIFETIME-60)
            @unlink($old);
    }
}

function endView(string $auth,string $token):void {
    $file=$auth.'/sessions/'.digest('session:'.$token);
    if(is_file($file)&&!unlink($file))throw new \RuntimeException();
    cookie('',1);
}

// Reserve an attempt before authentication to cover parallel requests. No names or IPs logged.
function rate(string $auth,string $name,bool $success=false):bool {
    $addr=digest('address:'.($_SERVER['REMOTE_ADDR']??''));
    $user=digest('user:'.strtolower($name));
    $lock=fopen($auth.'/throttle.lock','c');
    if(!$lock||!flock($lock,LOCK_EX))return false;
    try{
        $file=$auth.'/throttle.json';
        $list=is_file($file)?json_decode(file_get_contents($file),true,64,JSON_THROW_ON_ERROR):[];
        $now=time();
        foreach($list as $key=>$hits){
            $hits=array_values(array_filter($hits,static fn($t)=>$t>$now-600));
            if(!$hits)unset($list[$key]);else $list[$key]=$hits;
        }
        if($success)unset($list[$addr],$list[$user]);
        else {
            if(count($list[$addr]??[])>=30||count($list[$user]??[])>=25||count($list)>10000)return false;
            $list[$addr][]=$now;
            $list[$user][]=$now;
        }
        writePrivate($file,json_encode($list,JSON_THROW_ON_ERROR));
        return true;
    }finally{flock($lock,LOCK_UN);fclose($lock);}
}

// Per-identity serialization ensures the fifth failed login is the one that locks.
// No plaintext usernames, addresses or passwords in the counter files.
const MAX_FAILURES=5;
const LOCK_TIME=900;
function lockedResult(int $until):array {
    return ['wait'=>max(1,$until-time())];
}
function attempt(string $auth,string $name,string $password,?array $reader,array $ids):array {
    $actor=digest('user:'.strtolower(trim($name)));
    $shard=$auth.'/count-'.substr($actor,0,2);
    $lock=fopen($shard.'.lock','c');
    if(!$lock||!flock($lock,LOCK_EX))throw new \RuntimeException();
    try{
        $file=$shard.'.json';
        $list=is_file($file)?json_decode(file_get_contents($file),true,64,JSON_THROW_ON_ERROR):[];
        $now=time();
        foreach($list as $key=>$v){
            if($v['last']+86400<=$now || ($v['until']>0 && $v['until']<=$now))unset($list[$key]);
        }
        $entry=$list[$actor]??['n'=>0,'last'=>0,'until'=>0];
        if($entry['until']>$now)return lockedResult($entry['until']);
        if(!rate($auth,$name))return ['throttle'=>true];
        $identity=identify($name,$password,$reader,$ids);
        if($identity!==null){
            unset($list[$actor]);
            rate($auth,$name,true);
            $result=['identity'=>$identity];
        }else{
            $attempts=$entry['n']+1;
            $until=$attempts>=MAX_FAILURES?time()+LOCK_TIME:0;
            $list[$actor]=['n'=>$attempts,'last'=>time(),'until'=>$until];
            $result=$until?lockedResult($until):['remaining'=>MAX_FAILURES-$attempts];
        }
        writePrivate($file,json_encode($list,JSON_THROW_ON_ERROR));
        return $result;
    }finally{flock($lock,LOCK_UN);fclose($lock);}
}

function identify(string $name,string $password,?array $reader,array $ids):?array {
    if($name===''||strlen($name)>100||$password===''||strlen($password)>1024
        ||str_contains($password,"\0")||!empty($_POST['aio_special_field']))return null;
    if($reader&&hash_equals($reader['name'],strtolower($name))) {
        if(!password_verify($password,$reader['hash']))return null;
        return ['kind'=>'reader','proof'=>digest('reader:'.$reader['name'].':'.$reader['hash'])];
    }
    $account=get_user_by('login',$name);
    if(!adminProof($account,$ids)||strcasecmp((string)$account->user_login,$name)!==0){
        if($reader)password_verify($password,$reader['hash']);
        return null;
    }
    // Preserve WordPress authentication filters including security-plugin rejection.
    $verified=wp_authenticate($name,$password);
    if(is_wp_error($verified)||!($verified instanceof \WP_User)
        ||$verified->ID!==$account->ID||!($proof=adminProof($verified,$ids)))return null;
    return ['kind'=>'admin','id'=>$verified->ID,'proof'=>$proof];
}
