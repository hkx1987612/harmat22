"""Isolated CRM mailbox release. A separate verified snapshot is mandatory."""
import argparse
import base64
import gzip
import json
from pathlib import Path
import re
import runpy
import shlex
import stat
import subprocess
import time
import uuid

SEND = runpy.run_path(str(Path(__file__).with_name("2026-12-15-deploy-mailbox-send.py")))
H, Q, ROOT, DIR, WEB = (SEND[k] for k in ("H", "Q", "ROOT", "DIR", "WEB"))
require, digest, norm = (WEB[k] for k in ("require", "digest", "norm"))
BASE = "bcf9ba2806496f286a9c5c5969b00278700e50da"
PREFIX = H["BACKUPS"]+"/mailbox-ui-20261215-"
REPLACE = ("sales-mailbox-transport.php", "mailbox-web.php", "mailbox-web.css",
           "mailbox-web.js", "mailbox-uploads.js", "sales-mailbox.php")
ADDED = ("mailbox-format.php", "mailbox-format.js", "vendor/quill/LICENSE",
         "vendor/quill/dist/quill.js", "vendor/quill/dist/quill.js.LICENSE.txt")
FILES = ADDED + REPLACE
PARENTS = ("vendor","vendor/quill","vendor/quill/dist")


def protected(remote):
    paths = [path for name,path in WEB["PATHS"].items() if name not in REPLACE]
    paths += [DIR+"/harmat-sales-manager.php", DIR+"/mailbox-uploads.php"]
    return digest((remote.run("sha256sum -- "+" ".join(map(shlex.quote,paths)))+WEB["forwarding"](remote)).encode())


def backup(remote):
    require(all(Q["missing"](remote,DIR+"/"+f) for f in ("vendor",)+ADDED[:2]),"Unexpected live helper")
    path = PREFIX+time.strftime("%H%M%SZ",time.gmtime())+"-"+uuid.uuid4().hex[:8]
    remote.mkdir(path)
    receipt={"before":{}, "metadata":{}, "protected":protected(remote)}
    for f in REPLACE:
        original=remote.read(DIR+"/"+f)
        expected=subprocess.check_output(["git","show",BASE+":"+WEB["source"](f)],cwd=ROOT)
        require(norm(original)==norm(expected),"Unreviewed production changes: "+f)
        info=remote.info(DIR+"/"+f)
        receipt["metadata"][f]=[stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid]
        receipt["before"][f]=digest(original)
        remote.write_new(path+"/"+f,original)
    remote.write_new(path+"/before.json",json.dumps(receipt,indent=2).encode())
    require(load(remote,path)==receipt, "Backup manifest mismatch")
    print("BACKUP="+path,flush=True)


def load(remote,path):
    require(re.fullmatch(re.escape(PREFIX)+r"\d{6}Z-[a-f0-9]{8}",path),"Unrecognized backup")
    remote.directory(path,private=True)
    receipt=json.loads(remote.read(path+"/before.json",private=True))
    for f in REPLACE:
        require(digest(remote.read(path+"/"+f,private=True))==receipt["before"][f],"Backup mismatch: "+f)
    return receipt


def browser_checks(remote):
    script = Path(__file__).with_name("2026-12-15-test-mailbox-ui.php")
    code = script.read_text(encoding="utf-8").split("// START SERVER FIXTURE",1)[1]
    require(code.count("echo json_encode($bundle,")==1,"Unexpected fixture format")
    code = code.replace("echo json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);",
        "echo base64_encode(gzencode(json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)));")
    encoded = remote.run(H["WP"]+" eval "+shlex.quote(code)+" --skip-plugins --skip-themes")
    html = gzip.decompress(base64.b64decode(encoded,validate=True))
    subprocess.run(["node", str(script.with_suffix(".cjs")), "--from-stdin"],input=html,check=True,cwd=ROOT)


def verify(remote,receipt,hashes):
    require(set(hashes)==set(FILES),"Unexpected scope")
    for f in FILES:
        require(digest(remote.read(DIR+"/"+f))==hashes[f],"Readback mismatch: "+f)
    require(protected(remote)==receipt["protected"],"Protected mailbox/controller/forwarding mismatch")
    print("PASS: verified all deployed bytes, controller, view helpers, Julia reader and forwarding",flush=True)
    SEND["check"](remote)
    code = r'''
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
use Harmat\SalesMailbox\{EncryptedMailbox,MailboxFormat};
$body="Ár: 12 & <test>\n中文";
$styles=json_encode([['insert'=>"Ár: "],['insert'=>"12 & <test>",'attributes'=>['color'=>'#176d62','size'=>'20','font'=>'georgia','bold'=>true]],['insert'=>"\n中文"]]);
$html=MailboxFormat::html($body,$styles);
$builder=new ReflectionMethod(EncryptedMailbox::class,'message');
$mail=$builder->invoke(null,'sample@example.test','Test',$body,'',[],$html);
$mail->preSend();
$mime=$mail->getSentMIMEMessage();
echo (int)(str_contains($mime,'multipart/alternative') && str_contains($mime,'text/plain') &&
    str_contains($mime,'text/html') && $mail->AltBody===$body && str_contains($html,'&lt;test&gt;') &&
    str_contains($html,'font-size:20px') && str_contains($html,'color:#176d62') &&
    MailboxFormat::html('other',$styles)===false);
'''
    require(remote.run(H["WP"]+" eval "+shlex.quote(code)+" --skip-plugins --skip-themes")=="1",
            "Live MIME preSend failed")
    print("PASS: server formatted MIME and matching plain text (no delivery)",flush=True)
    browser_checks(remote)
    require(protected(remote)==receipt["protected"],"Protected hash changed during checks")


def switch(remote,path,receipt,hashes,changes,undo=False):
    # Stage outside the web root and perform only checked same-filesystem renames.
    stage=path+"/stage-"+uuid.uuid4().hex[:8]
    remote.mkdir(stage)
    work,ops={},[]
    try:
        for index,f in enumerate(changes):
            target=DIR+"/"+f
            expected=hashes[f] if undo else receipt["before"].get(f)
            new=None
            if not (undo and f in ADDED):
                data=(remote.read(path+"/"+f,private=True) if undo else norm((ROOT/WEB["source"](f)).read_bytes()))
                require(digest(data)==(receipt["before"][f] if undo else hashes[f]),"Candidate changed: "+f)
                new=stage+"/"+str(index)+Path(f).suffix
                remote.write_new(new,data)
                work[new]=data
                if f.endswith(".php"):
                    remote.lint(new)
                remote.stage_metadata(new,tuple(receipt["metadata"].get(f,receipt["metadata"]["sales-mailbox.php"])))
            ops.append([target,expected,new])
        code=r'''
$ops=json_decode($argv[1],true,8,JSON_THROW_ON_ERROR);
foreach ($ops as [$file,$before,$new]) {
    if(is_link($file) || ($before===null ? file_exists($file) :
        (!is_file($file) || hash_file("sha256",$file)!==$before))) exit(1);
    if($new!==null && stat($new)["dev"]!==stat(dirname($file))["dev"]) exit(2);
}
foreach ($ops as [$file,$before,$new]) {
    if ($new===null) {
        if (hash_file("sha256",$file)!==$before || !unlink($file)) exit(3);
    } elseif (!rename($new,$file)) exit(4);
    if (str_ends_with($file,".php") && function_exists("opcache_invalidate")) @opcache_invalidate($file,true);
}
'''
        remote.run(H["PHP"]+" -r "+shlex.quote(code)+" -- "+shlex.quote(json.dumps(ops)))
    finally:
        for name,data in work.items():
            remote.remove_owned(name,data)
        remote.rmdir(stage)


def restore(remote,path,receipt,hashes):
    active=[]
    for f in reversed(FILES):
        target=DIR+"/"+f
        if f in ADDED and Q["missing"](remote,target):
            continue
        actual=digest(remote.read(target))
        if actual==receipt["before"].get(f):
            continue
        require(actual==hashes[f],"Rollback refused for changed file: "+f)
        active.append(f)
    if active:
        switch(remote,path,receipt,hashes,active,True)
    for folder in reversed(PARENTS):
        target=DIR+"/"+folder
        if not Q["missing"](remote,target):
            remote.directory(target)
            if not remote.sftp.listdir(target):
                remote.rmdir(target)
    for f in REPLACE:
        require(digest(remote.read(DIR+"/"+f))==receipt["before"][f],"Rollback readback mismatch: "+f)
    print("ROLLED_BACK="+path,flush=True)


def deploy(remote,path,receipt):
    require(protected(remote)==receipt["protected"],"Live protected files changed")
    for f in ("vendor",)+ADDED[:2]:
        require(Q["missing"](remote,DIR+"/"+f),"Helper path is no longer free: "+f)
    hashes={f:digest(norm((ROOT/WEB["source"](f)).read_bytes())) for f in FILES}
    require(all(hashes[f]!=receipt["before"][f] for f in REPLACE),"Incomplete local set")
    remote.write_new(path+"/candidate.json",json.dumps(hashes,indent=2).encode())
    try:
        for folder in PARENTS:
            target=DIR+"/"+folder
            remote.mkdir(target)
            remote.sftp.chmod(target,0o755)
            remote.directory(target)
        switch(remote,path,receipt,hashes,FILES)
        print("INSTALLED: checking before acceptance",flush=True)
        verify(remote,receipt,hashes)
    except Exception:
        restore(remote,path,receipt,hashes)
        raise
    print("DEPLOYED="+path,flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--backup",action="store_true")
    for option in ("deploy","verify","rollback"):
        mode.add_argument("--"+option,metavar="BACKUP")
    args=parser.parse_args()
    remote=H["Remote"]()
    try:
        remote.directory(DIR)
        remote.mkdir(Q["LOCK"])
        try:
            if args.backup:
                backup(remote)
            else:
                path=args.deploy or args.verify or args.rollback
                receipt=load(remote,path)
                if args.deploy:
                    deploy(remote,path,receipt)
                else:
                    hashes=json.loads(remote.read(path+"/candidate.json",private=True))
                    if args.rollback:
                        restore(remote,path,receipt,hashes)
                    else:
                        verify(remote,receipt,hashes)
        finally:
            remote.rmdir(Q["LOCK"])
    finally:
        remote.close()
