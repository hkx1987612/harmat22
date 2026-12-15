"""Guarded release of manager-only web mail attachments. Never sends a message."""
import argparse
import json
from pathlib import Path
import re
import runpy
import shlex
import stat
import subprocess
import time
import uuid

STYLE = runpy.run_path(str(Path(__file__).with_name("2026-12-11-deploy-mailbox-style.py")))
WEB = STYLE["WEB"]
H, Q, ROOT, DIR = (WEB[key] for key in ("H", "Q", "ROOT", "DIR"))
require, digest, norm = (WEB[key] for key in ("require", "digest", "norm"))
BASE = "d51315c1d6a6a8fac8347f1690a4e560423d2c18"
PREFIX = H["BACKUPS"]+"/mailbox-send-20261215-"
NEW = ("mailbox-uploads.php", "mailbox-uploads.js")
REPLACE = ("sales-mailbox-transport.php", "mailbox-web.css", "mailbox-web.php", "sales-mailbox.php")
FILES = NEW + REPLACE


def protected(remote):
    paths = [path for name, path in WEB["PATHS"].items() if name not in FILES]
    paths.append(DIR+"/harmat-sales-manager.php")
    return digest((remote.run("sha256sum -- "+" ".join(map(shlex.quote, paths)))+WEB["forwarding"](remote)).encode())


def check(remote):
    STYLE["check_web"](remote, remote.read(DIR+"/mailbox-web.css"))
    code = r'''
use Harmat\SalesMailbox\Portal;
use Harmat\SalesMailbox\EncryptedMailbox;
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
$checks = ['fileinfo'=>class_exists('finfo'), 'files'=>!!ini_get('file_uploads'),
    'package_reader'=>is_readable(ABSPATH.'wp-admin/includes/class-pclzip.php')];
$form = new ReflectionMethod(Portal::class, 'form');
foreach (['zh','hu'] as $lang) {
    $tr = static fn($zh,$hu)=>esc_html($lang==='zh'?$zh:$hu);
    foreach ([[],['reply_to'=>'reply@example.test','subject'=>'Test','uid'=>7]] as $i=>$reply) {
        ob_start(); $form->invoke(null,$tr,$reply); $html=ob_get_clean();
        $checks[$lang.$i]=str_contains($html,'multipart/form-data') && str_contains($html,'name="mail_files[]"')
            && str_contains($html,'mail_nonce') && str_contains($html,'mail_file_count')
            && str_contains($html,$tr('添加附件','Fájl csatolása'))
            && str_contains($html,' readonly')===(bool)$reply;
    }
}
// Only build MIME in memory; no credentials, no network and no mailbox operation.
$tmp=tmpfile();
if (!$tmp) throw new RuntimeException('private fixture unavailable');
try {
    $bytes=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
    fwrite($tmp,$bytes); fflush($tmp);
    $sample=['path'=>stream_get_meta_data($tmp)['uri'],'name'=>'示例-Éva.png','type'=>'image/png'];
    $builder=new ReflectionMethod(EncryptedMailbox::class,'message');
    $mail=$builder->invoke(null,'fixture@example.test','Test','Test','<7@example.test>',[$sample]);
    $mail->preSend();
    $mime=$mail->getSentMIMEMessage();
    $checks['mime']=str_contains($mime,'Content-Disposition: attachment') &&
        str_contains($mime,chunk_split(base64_encode($bytes))) && str_contains($mime,'In-Reply-To: <7@example.test>');
} finally { fclose($tmp); }
echo json_encode($checks,JSON_THROW_ON_ERROR);
'''
    checks=json.loads(remote.run(H["WP"]+" eval "+shlex.quote(code)+" --skip-plugins --skip-themes"))
    require(len(checks)==8 and all(v is True for v in checks.values()), "Mail fixture failed: "+str(checks))
    print("PASS: live renderer, manager/staff/guest, Julia read-only, ZH/HU compose/reply, MIME preSend only",flush=True)


def activate(remote, name, data, expected, metadata, tag):
    path = DIR+"/"+name
    stage = DIR+"/.hmb-send-"+tag+Path(name).suffix
    remote.write_new(stage,data)
    try:
        if name.endswith(".php"):
            remote.lint(stage)
        remote.stage_metadata(stage,tuple(metadata))
        if expected is None:
            remote.sftp.rename(stage,path)
        else:
            require(digest(remote.read(path))==expected,"Production drift: "+name)
            remote.sftp.posix_rename(stage,path)
    finally:
        remote.remove_owned(stage,data)


def restore(remote, path, receipt, active, tag):
    for name in active:
        require(digest(remote.read(DIR+"/"+name))==receipt["candidate"][name],"Unsafe rollback: "+name)
    for name in reversed(active):
        if name in NEW:
            data=remote.read(DIR+"/"+name)
            require(digest(data)==receipt["candidate"][name],"New helper changed")
            remote.remove_owned(DIR+"/"+name,data)
        else:
            data=remote.read(path+"/"+name,private=True)
            require(digest(data)==receipt["before"][name],"Damaged backup: "+name)
            activate(remote,name,data,receipt["candidate"][name],receipt["metadata"][name],tag)
            require(remote.read(DIR+"/"+name)==data,"Restore mismatch")
    print("ROLLED_BACK="+path,flush=True)


def deploy(remote, tag):
    before, metadata, candidate = {}, {}, {}
    unchanged=protected(remote)
    for name in FILES:
        src=WEB["source"](name)
        candidate[name]=norm((ROOT/src).read_bytes())
        if name in NEW:
            require(Q["missing"](remote,DIR+"/"+name),"Unreviewed helper: "+name)
            continue
        before[name]=remote.read(DIR+"/"+name)
        original=subprocess.check_output(["git","show",BASE+":"+src],cwd=ROOT)
        require(norm(before[name])==norm(original),"Unreviewed changes: "+name)
        info=remote.info(DIR+"/"+name)
        metadata[name]=(stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid)
    path=PREFIX+time.strftime("%H%M%SZ",time.gmtime())+"-"+tag
    receipt={"before":{n:digest(b) for n,b in before.items()},"candidate":{n:digest(b) for n,b in candidate.items()},
             "metadata":metadata,"protected":unchanged}
    remote.mkdir(path)
    for name,data in before.items():
        remote.write_new(path+"/"+name,data)
    remote.write_new(path+"/release.json",json.dumps(receipt,indent=2).encode())
    print("BACKUP="+path,flush=True)
    active=[]
    try:
        for name in FILES:
            activate(remote,name,candidate[name],receipt["before"].get(name),metadata.get(name,metadata["sales-mailbox.php"]),tag)
            active.append(name)
        require(all(remote.read(DIR+"/"+n)==candidate[n] for n in FILES),"Readback mismatch")
        check(remote)
        require(protected(remote)==unchanged,"Protected mail, controller or forwarding hash changed")
        print("DEPLOYED: protected files and forwarding verified",flush=True)
    except Exception:
        restore(remote,path,receipt,active,tag)
        raise


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--deploy",action="store_true")
    mode.add_argument("--rollback")
    args=parser.parse_args()
    tag=uuid.uuid4().hex[:8]
    remote=H["Remote"]()
    try:
        remote.directory(DIR)
        remote.mkdir(Q["LOCK"])
        try:
            if args.deploy:
                deploy(remote,tag)
            else:
                path=args.rollback
                require(re.fullmatch(re.escape(PREFIX)+r"\d{6}Z-[a-f0-9]{8}",path),"Invalid backup path")
                remote.directory(path,private=True)
                receipt=json.loads(remote.read(path+"/release.json",private=True))
                restore(remote,path,receipt,FILES,tag)
        finally:
            remote.rmdir(Q["LOCK"])
    finally:
        remote.close()
