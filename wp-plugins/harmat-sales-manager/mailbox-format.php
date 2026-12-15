<?php
declare(strict_types=1);

namespace Harmat\SalesMailbox;

defined('ABSPATH') || exit;

final class MailboxFormat {
    private const FONTS = [
        'base'=>['Arial,"Microsoft YaHei",sans-serif','默认字体','Alapértelmezett'],
        'yahei'=>['"Microsoft YaHei","PingFang SC",sans-serif','微软雅黑','Microsoft YaHei'],
        'simsun'=>['SimSun,"Songti SC",serif','宋体','SimSun'],
        'kaiti'=>['KaiTi,STKaiti,"Kaiti SC",serif','楷体','KaiTi'],
        'arial'=>['Arial,Helvetica,sans-serif','Arial','Arial'],
        'times'=>['"Times New Roman",Times,serif','Times New Roman','Times New Roman'],
        'georgia'=>['Georgia,serif','Georgia','Georgia'],
        'mono'=>['"Courier New",monospace','等宽字体','Fix szélességű'],
    ];
    private const SIZES=[12,14,16,18,20,24,28,32];
    private const COLORS=[
        '#202124'=>['默认颜色','Alapszín'], '#000000'=>['黑色','Fekete'],
        '#5f6368'=>['深灰','Sötétszürke'], '#174ea6'=>['深蓝','Sötétkék'],
        '#0b57d0'=>['蓝色','Kék'], '#007980'=>['青色','Türkiz'],
        '#176d62'=>['墨绿','Sötétzöld'], '#137333'=>['绿色','Zöld'],
        '#9c5800'=>['棕色','Barna'], '#be4800'=>['橙色','Narancssárga'],
        '#c5221f'=>['红色','Piros'], '#8b2141'=>['酒红','Bordó'],
        '#a61977'=>['洋红','Bíbor'], '#7b1fa2'=>['紫色','Lila'],
        '#5b3cb2'=>['蓝紫','Ibolya'], '#3949ab'=>['靛蓝','Indigó'],
    ];

    // Rebuild styles from a small set of approved attributes; never insert browser HTML.
    public static function html(string $body, mixed $raw): string|false|null {
        if ($raw === '') return null;
        if (!is_string($raw) || strlen($raw)>100000) return false;
        $runs=json_decode($raw,true,5);
        if (!is_array($runs) || !array_is_list($runs) || !$runs || count($runs)>500) return false;
        $text=$html='';
        foreach ($runs as $run) {
            if (!is_array($run) || array_diff(array_keys($run),['insert','attributes'])) return false;
            $value=$run['insert'] ?? null;
            $attributes=$run['attributes'] ?? [];
            if (!is_string($value) || !is_array($attributes)) return false;
            $text.=$value;
            $style=[];
            foreach ($attributes as $name=>$v) {
                if ($name==='font' && is_string($v) && isset(self::FONTS[$v])) $style[]='font-family:'.self::FONTS[$v][0];
                elseif ($name==='size' && is_string($v) && in_array($v,array_map('strval',self::SIZES),true)) $style[]='font-size:'.$v.'px';
                elseif ($name==='color' && is_string($v) && preg_match('/^#[a-fA-F0-9]{6}$/D',$v)) $style[]='color:'.$v;
                elseif ($name==='bold' && $v===true) $style[]='font-weight:bold';
                elseif ($name==='italic' && $v===true) $style[]='font-style:italic';
                elseif ($name==='underline' && $v===true) $style[]='text-decoration:underline';
                else return false;
            }
            $chunk=str_replace("\n",'<br>',htmlspecialchars($value,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8'));
            $html.=$style?'<span style="'.htmlspecialchars(implode(';',$style),ENT_QUOTES,'UTF-8').'">'.$chunk.'</span>':$chunk;
        }
        if ($text!==str_replace(["\r\n","\r"],"\n",$body)) return false;
        return '<div style="font-family:'.htmlspecialchars(self::FONTS['base'][0],ENT_QUOTES,'UTF-8')
            .';font-size:16px;line-height:1.6;color:#202124;white-space:pre-wrap">'.$html.'</div>';
    }

    public static function assets(): void {
        echo '<style>';
        foreach(self::FONTS as $key=>[$stack]){
            $selector=$key==='base'?'.ql-editor':'.ql-font-'.$key;
            echo '.hmb-panel .hmb-rich '.$selector.'{font-family:'.$stack.'}';
        }
        foreach(self::SIZES as $size) echo '.hmb-panel .hmb-rich .ql-size-'.$size.'{font-size:'.$size.'px}';
        echo '</style><script>window.HarmatComposer=(function(){const exports={},module={exports},define=undefined;',"\n";
        $dir=__DIR__.'/vendor/quill/';
        echo '/*',file_get_contents($dir.'LICENSE'),'*/',"\n";
        readfile($dir.'dist/quill.js.LICENSE.txt');
        echo "\n";
        readfile($dir.'dist/quill.js');
        echo "\n";
        readfile(__DIR__.'/mailbox-format.js');
        echo "\n", '})();</script>';
    }

    public static function controls(callable $tr): void {
        $font=$tr('字体','Betűtípus');
        $size=$tr('字号','Betűméret');
        $color=$tr('文字颜色','Szövegszín');
        $other=$tr('自定义颜色','Egyéni szín');
        echo '<div class="hmb-format-warning" role="status" hidden data-empty="'.$tr('请输入邮件正文','Írja be az üzenetet.').'"'
            .' data-long="'.$tr('正文最多 5,000 个字符','Az üzenet legfeljebb 5000 karakter lehet.').'"'
            .' data-complex="'.$tr('格式过多，请选中部分文字清除格式。','Túl sok formázás. Törölje a szöveg egy részének formázását.').'"></div>';
        echo '<div class="hmb-format-row" id="hmb-format-row" role="group" aria-label="'.$tr('文字格式','Szövegformázás').'" hidden>';
        echo '<select data-font aria-label="'.$font.'" title="'.$font.'">';
        foreach (self::FONTS as $key=>[$stack,$zh,$hu]) echo '<option value="'.$key.'" style="font-family:'.esc_attr($stack).'">'.$tr($zh,$hu).'</option>';
        echo '</select><select data-size aria-label="'.$size.'" title="'.$size.'">';
        foreach (self::SIZES as $s) echo '<option value="'.$s.'"'.($s===16?' selected':'').'>'.$s.' px</option>';
        echo '</select>';
        foreach (['bold'=>['Bold','加粗','Félkövér'],'italic'=>['Italic','斜体','Dőlt'],'underline'=>['Underline','下划线','Aláhúzott']] as $type=>[$icon,$zh,$hu]) {
            echo MailboxWeb::tool($type,$icon,$tr($zh,$hu));
        }
        echo MailboxWeb::tool('color','Baseline',$color).MailboxWeb::tool('clear-format','RemoveFormatting',$tr('清除格式','Formázás törlése'));
        echo '<div class="hmb-palette" role="group" id="hmb-palette" aria-label="'.$color.'" hidden>';
        foreach (self::COLORS as $hex=>[$zh,$hu]) {
            $name=$tr($zh,$hu);
            echo '<button type="button" aria-label="'.$name.'" title="'.$name.'" data-color="'.$hex.'" style="--swatch:'.$hex.'">'
                .MailboxWeb::icon('Check').'</button>';
        }
        echo '<label><input type="color" value="#202124" aria-label="'.$other.'">'.$other.'</label></div></div>';
    }
}
