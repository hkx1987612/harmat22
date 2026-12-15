<?php
declare(strict_types=1);
namespace Harmat\Finance;
defined('ABSPATH') || exit;

// Only a single, explicitly submitted recording. Do not retain, log or echo provider errors.
function voiceContainer(string $path): ?array {
    $header=@file_get_contents($path,false,null,0,4096);
    if (!is_string($header)) return null;
    if (str_starts_with($header,"\x1a\x45\xdf\xa3") && str_contains($header,'webm')
        && str_contains($header,'A_OPUS')) return ['audio/webm','question.webm'];
    if (substr($header,4,4)==='ftyp' && preg_match('/^(isom|iso[2-9]|mp4[12]|M4A |qt  |cmfa)$/D',substr($header,8,4)))
        return ['audio/mp4','question.mp4'];
    if (str_starts_with($header,'OggS') && str_contains($header,'OpusHead')) return ['audio/ogg','question.ogg'];
    return null;
}

function readRecording(string $path,array $type): ?string {
    $ch=curl_init('https://api.openai.com/v1/audio/transcriptions');
    if (!$ch || !curl_setopt_array($ch,[
        CURLOPT_POST=>true, CURLOPT_RETURNTRANSFER=>true, CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_CONNECTTIMEOUT=>4, CURLOPT_TIMEOUT=>22,
        CURLOPT_HTTPHEADER=>['Authorization: Bearer '.financeKey()],
        CURLOPT_POSTFIELDS=>['model'=>'gpt-transcribe','language'=>'zh',
            'file'=>new \CURLFile($path,$type[0],$type[1])]
    ])) return null;
    $body=curl_exec($ch);
    if (!is_string($body)||strlen($body)>65536||curl_getinfo($ch,CURLINFO_RESPONSE_CODE)!==200) return null;
    $data=json_decode($body,true,16);
    return is_string($data['text']??null)?trim($data['text']):null;
}

function respondVoice(string $dir): void {
    $voice=$_FILES['voice']??null;
    $tmp=$voice['tmp_name']??null;
    $uploaded=is_string($tmp) && is_uploaded_file($tmp);
    $answer=null;
    $status=400;
    try {
        if (!smartEnabled() || !class_exists('CURLFile')) $status=503;
        elseif (($_POST['online_once']??null)!=='yes' || !$uploaded || count($_FILES)!==1
            || ($voice['error']??null)!==UPLOAD_ERR_OK) $status=400;
        elseif (filesize($tmp)>524288 || filesize($tmp)<256) $status=413;
        elseif (!($type=voiceContainer($tmp))) $status=415;
        elseif (!reserveInterpretation($dir)) $status=429;
        else {
            $text=readRecording($tmp,$type);
            if ($text===null) $status=502;
            elseif (!preg_match('/\A.{1,160}\z/usD',$text)) $status=422;
            else { $answer=['text'=>$text]; $status=200; }
        }
    } catch (\Throwable) { $status=503; }
    finally { if ($uploaded) @unlink($tmp); }
    http_response_code($status);
    echo wp_json_encode($answer);
    exit;
}
