"""Back up, test and install the approved CRM web-mail layout and search only."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import runpy
import shlex
import stat
import subprocess
import time
from urllib.request import Request, urlopen
import uuid

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
REL = "wp-plugins/harmat-sales-manager"
BASE = "f4ed2be"
ATTACH = runpy.run_path(str(HERE/"2026-12-11-deploy-mailbox-attachments.py"))
Q, H, DIR = ATTACH["Q"], ATTACH["H"], ATTACH["DIR"]
READER = "2026-12-11-julia-mailbox-read.py"
NEW = ("mailbox-web.php", "mailbox-web.css", "mailbox-web.js", "mailbox-web-license.txt")
REPLACE = (READER, "sales-mailbox-transport.php", "julia-mailbox.php", "sales-mailbox.php")
PROTECTED = ("mailbox-attachments.php", "mailbox-attachments.js", "mailbox-translation.php", "mailbox-translation.js")
PATHS = {name: DIR+"/"+name for name in NEW+REPLACE+PROTECTED}
PATHS[READER] = Q["READER"]
PREFIX = H["BACKUPS"]+"/mailbox-web-20261211-"


def require(check, message):
    if not check:
        raise RuntimeError(message)


def norm(data):
    return data.replace(b"\r\n", b"\n")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def source(name):
    return ("server-config/maintenance/" if name == READER else REL+"/")+name


def read(remote, name):
    return remote.read(PATHS[name], private=name==READER)


def forwarding(remote):
    sales = shlex.quote(Q["SALES_SIEVE"])
    julia = "/home/harmath2/mail/harmat22.hu/julia/.dovecot.sieve"
    return remote.run("sha256sum -- "+sales+"; if test -f "+julia+"; then sha256sum -- "+julia+"; else printf 'julia-rule-absent\n'; fi")


def test_index_fixture(remote, stage):
    code = r'''
from email.message import EmailMessage
import os
from pathlib import Path
import runpy
import sys
import tempfile

scan = runpy.run_path(sys.argv[1])["scan"]
with tempfile.TemporaryDirectory() as dest:
    root = Path(dest)
    for sub in ("cur","new",".Sent/cur",".Sent/new"):
        (root/sub).mkdir(parents=True, exist_ok=True)
    for n in range(32):
        message = EmailMessage()
        message["From"] = "Example <sender@example.test>"
        message["Subject"] = "Sample %d" % n
        message["Date"] = "Fri, 11 Dec 2026 10:00:00 +0100"
        message.set_content("Do not return the body")
        filename = root/"cur"/str(n)
        filename.write_bytes(message.as_bytes())
        os.utime(filename, (100+n, 100+n))
    (root/".Sent/cur/example").write_bytes(message.as_bytes())
    listing = scan("inbox", "", 1, str(root), headers_only=True)
    rows = listing["rows"]
    assert len(rows) == 32 and rows[-1]["page"] == 2 and listing["message"] is None
    assert all("body" not in row for row in rows)
    assert len(scan("sent", "", 1, str(root), headers_only=True)["rows"]) == 1
    assert scan("inbox", rows[-1]["ref"], 2, str(root))["message"]["body"] == "Do not return the body"
print("INDEX_FIXTURE_PASS")
'''
    require(remote.run('/usr/bin/python3 -I -c '+shlex.quote(code)+' '+shlex.quote(stage))=="INDEX_FIXTURE_PASS",
            "Private read-only index fixture failed")


def after(remote):
    code = r'''
use Harmat\SalesMailbox\Portal;
use Harmat\SalesMailbox\MailboxWeb;
use Harmat\SalesMailbox\JuliaMailbox;
use Harmat\SalesMailbox\EncryptedMailbox;
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/julia-mailbox.php';
$manager=get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
$staff=get_users(['role'=>'harmat_sales_staff','fields'=>'ID','number'=>1]);
if (!$manager || !$staff) throw new RuntimeException('Live roles unavailable');
$_SERVER['REQUEST_METHOD']='GET';
$_GET=['view'=>'mailbox','account'=>'julia','mail_index'=>'1'];
$checks=[];
wp_set_current_user(0);
$checks['guest_denied']=!Portal::prepare();
wp_set_current_user((int)$staff[0]);
$checks['staff_denied']=!Portal::prepare();
wp_set_current_user((int)$manager[0]);
$checks['manager']=Portal::allowed();
$_GET=['view'=>'mailbox','account'=>'julia'];
$_SERVER['REQUEST_METHOD']='POST';
$checks['julia_post_denied']=!Portal::prepare();
$_SERVER['REQUEST_METHOD']='GET';
foreach (['sales','julia'] as $name) {
    $mailbox=$name==='sales' ? EncryptedMailbox::configured() : null;
    $index=$name==='sales' ? $mailbox?->searchHeaders('inbox') : JuliaMailbox::searchHeaders('inbox');
    $checks[$name.'_index']=is_array($index) && !empty(MailboxWeb::indexRows($index['rows'],$name,'inbox'))
        && count($index['rows'])<=MailboxWeb::INDEX_LIMIT;
    foreach (['zh','hu'] as $lang) {
        $_GET=['view'=>'mailbox','account'=>$name]+($name==='sales'?['compose'=>'1']:[]);
        ob_start(); Portal::render($lang); $list=ob_get_clean();
        $key=$name==='sales'?'mail_uid':'mail_ref';
        $pattern=$name==='sales'?'[0-9]+':'[a-f0-9]{64}';
        preg_match_all('/[?&](?:amp;|#0*38;)?'.$key.'=('.$pattern.')(?![a-z0-9])/',$list,$m);
        $checks[$name.'_'.$lang.'_layout']=str_contains($list,'data-hmb-split') && str_contains($list,'mail_index_token=')
            && str_contains($list,$lang==='zh'?'筛选条件':'Szűrők')
            && ($name==='sales' ? str_contains($list,'name="mail_nonce"') : !str_contains($list,'name="mail_nonce"'));
        unset($_GET['compose']);
        $readable=false;
        foreach (array_slice(array_unique($m[1]),0,4) as $ref) {
            $_GET[$key]=$ref;
            ob_start(); Portal::render($lang); $detail=ob_get_clean();
            if (str_contains($detail,'data-mail-original')
                && str_contains($detail,$lang==='zh'?'翻译正文':'Levél fordítása')
                && ($name==='sales' || !str_contains($detail,'class="hmb-reply"'))) { $readable=true; break; }
        }
        $checks[$name.'_'.$lang.'_reader']=$readable;
    }
}
echo json_encode($checks,JSON_THROW_ON_ERROR);
'''
    checks=json.loads(remote.run(H["WP"]+" eval "+shlex.quote(code)+" --skip-plugins --skip-themes"))
    require(len(checks)==14 and all(value is True for value in checks.values()), "Live mailbox checks failed: "+str(checks))
    req = Request("https://harmat22.hu/sales/?view=mailbox&account=julia&mail_index=1",
                  headers={"User-Agent":"HarmatCRMRelease/1.0"})
    with urlopen(req, timeout=16) as response:
        raw = response.read(500000).decode("utf-8","replace")
        require("no-store" in response.headers.get("Cache-Control","").lower()
                and "password" in raw.lower() and "data-mail-web" not in raw, "Anonymous access did not end at login")
    return checks


def restore(remote, path, receipt, names, tag):
    for name in names:
        require(digest(read(remote,name))==receipt["candidate"][name],"Live file changed; refusing rollback: "+name)
    for i,name in enumerate(names):
        if name in NEW:
            remote.remove_owned(PATHS[name],read(remote,name))
            continue
        raw=remote.read(path+"/"+name,private=True)
        require(digest(raw)==receipt["before"][name],"Backup changed: "+name)
        stage=PATHS[name].rsplit("/",1)[0]+"/.hmb-revert-"+tag+"-"+str(i)+Path(name).suffix
        remote.write_new(stage,raw)
        try:
            if name.endswith(".php"):
                remote.lint(stage)
            remote.stage_metadata(stage,tuple(receipt["metadata"][name]))
            require(digest(read(remote,name))==receipt["candidate"][name],"Live file changed during rollback")
            remote.sftp.posix_rename(stage,PATHS[name])
            require(read(remote,name)==raw,"Rollback readback failed")
        finally:
            remote.remove_owned(stage,raw)


def deploy(remote, tag):
    remote.directory(DIR)
    remote.directory(Q["PRIVATE"],private=True)
    original, candidate, meta = {}, {}, {}
    settings=forwarding(remote)
    for name in NEW+REPLACE:
        candidate[name]=norm((ROOT/source(name)).read_bytes())
        if name in NEW:
            require(Q["missing"](remote,PATHS[name]),"Unexpected live helper: "+name)
            continue
        original[name]=read(remote,name)
        before=norm(subprocess.check_output(["git","show",BASE+":"+source(name)],cwd=ROOT))
        require(norm(original[name])==before,"Unreviewed production changes: "+name)
        info=remote.info(PATHS[name])
        meta[name]=(stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid)
    protected={name:digest(read(remote,name)) for name in PROTECTED}
    receipt={"before":{n:digest(b) for n,b in original.items()},"candidate":{n:digest(b) for n,b in candidate.items()},
             "metadata":meta,"forwarding":settings,"protected":protected}
    backup=PREFIX+time.strftime("%H%M%SZ",time.gmtime())+"-"+tag
    remote.mkdir(backup)
    for name,data in original.items():
        remote.write_new(backup+"/"+name,data)
    remote.write_new(backup+"/release.json",(json.dumps(receipt,indent=2)+"\n").encode())
    print("BACKUP="+backup,flush=True)
    stages, active = {}, []
    try:
        for i,name in enumerate(NEW+REPLACE):
            folder=Q["PRIVATE"] if name==READER else DIR
            stage=folder+"/.hmb-stage-"+tag+"-"+str(i)+Path(name).suffix
            stages[name]=stage
            remote.write_new(stage,candidate[name])
            if name.endswith(".php"):
                remote.lint(stage)
            remote.stage_metadata(stage,meta.get(name,meta["sales-mailbox.php"]))
        test_index_fixture(remote,stages[READER])
        ATTACH["reader_fixture"](remote,stages[READER])
        for name in NEW+REPLACE:
            target=PATHS[name]
            if name in original:
                require(read(remote,name)==original[name],"Live file changed before activation: "+name)
                remote.sftp.posix_rename(stages[name],target)
            else:
                remote.sftp.rename(stages[name],target)
            active.append(name)
        checks=after(remote)
        require(all(read(remote,n)==data for n,data in candidate.items()),"Live readback mismatch")
        require(protected=={name:digest(read(remote,name)) for name in PROTECTED},"Protected mail helper changed")
        require(settings==forwarding(remote),"Mail forwarding changed")
        print(json.dumps({"deployed":True,"checks":checks,"forwarding_unchanged":True,"protected_unchanged":True}),flush=True)
    except Exception:
        restore(remote,backup,receipt,list(reversed(active)),tag)
        print("ROLLED_BACK="+backup,flush=True)
        raise
    finally:
        for name,stage in stages.items():
            remote.remove_owned(stage,candidate[name])


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--deploy",action="store_true")
    mode.add_argument("--rollback")
    args=parser.parse_args()
    tag=uuid.uuid4().hex[:8]
    remote=H["Remote"]()
    locked=False
    try:
        remote.mkdir(Q["LOCK"])
        locked=True
        if args.deploy:
            deploy(remote,tag)
        else:
            path=args.rollback
            require(re.fullmatch(re.escape(PREFIX)+r"\d{6}Z-[a-f0-9]{8}",path),"Invalid backup path")
            remote.directory(path,private=True)
            receipt=json.loads(remote.read(path+"/release.json",private=True))
            restore(remote,path,receipt,list(reversed(NEW+REPLACE)),tag)
            print("ROLLED_BACK="+path,flush=True)
    finally:
        try:
            if locked:
                remote.rmdir(Q["LOCK"])
        finally:
            remote.close()
