"""Release or roll back only the CRM web mailbox stylesheet."""
import argparse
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

WEB = runpy.run_path(str(Path(__file__).with_name("2026-12-11-deploy-mailbox-web.py")))
H, Q, ROOT, DIR = (WEB[key] for key in ("H", "Q", "ROOT", "DIR"))
require, digest, norm = (WEB[key] for key in ("require", "digest", "norm"))
NAME = "mailbox-web.css"
STYLE = DIR+"/"+NAME
SOURCE = WEB["source"](NAME)
PREFIX = H["BACKUPS"]+"/mailbox-style-20261211-"


def protected(remote):
    files = [WEB["PATHS"][name] for name in WEB["NEW"]+WEB["REPLACE"]+WEB["PROTECTED"]
             if name != NAME]
    return (remote.run("sha256sum -- "+" ".join(map(shlex.quote, files))), WEB["forwarding"](remote))


def replace(remote, raw, expected, metadata, tag):
    stage = DIR+"/.hmb-style-"+tag+".css"
    remote.write_new(stage, raw)
    try:
        remote.stage_metadata(stage, tuple(metadata))
        require(digest(remote.read(STYLE)) == expected, "Live stylesheet changed; not replacing")
        remote.sftp.posix_rename(stage, STYLE)
    finally:
        remote.remove_owned(stage, raw)


def check_web(remote, style):
    code = r'''
require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
use Harmat\SalesMailbox\Portal;
use Harmat\SalesMailbox\MailboxWeb;
$manager=get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
$staff=get_users(['role'=>'harmat_sales_staff','fields'=>'ID','number'=>1]);
if (!$manager || !$staff) throw new RuntimeException('Live roles unavailable');
$_GET=['view'=>'mailbox','account'=>'julia'];
$_SERVER['REQUEST_METHOD']='GET';
wp_set_current_user(0);
$checks=['guest_denied'=>!Portal::prepare()];
wp_set_current_user((int)$staff[0]);
$checks['staff_denied']=!Portal::prepare();
wp_set_current_user((int)$manager[0]);
$checks['manager_allowed']=Portal::prepare();
$_SERVER['REQUEST_METHOD']='POST';
$checks['julia_readonly']=!Portal::prepare();
foreach (['sales','julia'] as $account) {
    foreach (['zh','hu'] as $lang) {
        $tr=static fn($zh,$hu)=>esc_html($lang==='zh'?$zh:$hu);
        ob_start(); MailboxWeb::open($account,'inbox','sample@example.test',$tr); MailboxWeb::close();
        $view=ob_get_clean();
        preg_match('/<style>(.*?)<\/style>/s',$view,$parts);
        $checks[$account.'_'.$lang]=[
            hash('sha256',$parts[1]??''),
            str_contains($view,$tr('收件箱','Beérkezett')),
            str_contains($view,'class="hmb-compose-button"')===($account==='sales'),
        ];
    }
}
echo json_encode($checks,JSON_THROW_ON_ERROR);
'''
    checks = json.loads(remote.run(H["WP"]+" eval "+shlex.quote(code)+" --skip-plugins --skip-themes"))
    require(len(checks) == 8 and all(checks[key] is True for key in
            ("guest_denied", "staff_denied", "manager_allowed", "julia_readonly")),
            "Live access checks failed")
    require(all(checks[f"{account}_{lang}"] == [digest(style), True, True]
                for account in ("sales", "julia") for lang in ("zh", "hu")),
            "Live renderer did not apply expected CSS or preserve the mailbox controls")
    request = Request("https://harmat22.hu/sales/?view=mailbox&account=julia&mail_index=1",
                      headers={"User-Agent":"HarmatCRMRelease/1.0"})
    with urlopen(request, timeout=16) as response:
        html = response.read(500000)
        require("no-store" in response.headers.get("Cache-Control", "").lower() and
                b'type="password"' in html and b"data-mail-web" not in html,
                "Public mailbox route did not end at login")


def load_receipt(remote, path):
    require(re.fullmatch(re.escape(PREFIX)+r"\d{6}Z-[a-f0-9]{8}",path),"Invalid backup path")
    remote.directory(path,private=True)
    return json.loads(remote.read(path+"/release.json",private=True))


def deploy(remote, tag, previous_release):
    original = remote.read(STYLE)
    if previous_release:
        reviewed = digest(original) == load_receipt(remote, previous_release)["after"]
    else:
        baseline = subprocess.check_output(["git","show","0f789a8:"+SOURCE],cwd=ROOT)
        reviewed = norm(original) == norm(baseline)
    candidate = norm((ROOT/SOURCE).read_bytes())
    require(reviewed and candidate != norm(original),
            "Live stylesheet does not match the reviewed baseline or there is no change")
    unchanged = protected(remote)
    info = remote.info(STYLE)
    metadata = (stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid)
    backup = PREFIX+time.strftime("%H%M%SZ", time.gmtime())+"-"+tag
    receipt = {"before":digest(original), "after":digest(candidate), "metadata":metadata}
    remote.mkdir(backup)
    remote.write_new(backup+"/"+NAME,original)
    remote.write_new(backup+"/release.json",json.dumps(receipt).encode())
    require(remote.read(backup+"/"+NAME,private=True) == original,"Backup readback failed")
    print("BACKUP="+backup,flush=True)
    try:
        replace(remote, candidate, receipt["before"], metadata, tag)
        require(remote.read(STYLE) == candidate, "Live write verification failed")
        require(protected(remote) == unchanged, "Mail logic or forwarding changed during release")
        check_web(remote, candidate)
    except Exception:
        if digest(remote.read(STYLE)) == receipt["after"]:
            replace(remote, original, receipt["after"], metadata, tag+"-revert")
            print("ROLLED_BACK="+backup,flush=True)
        raise
    print("DEPLOYED: CSS only; live ZH/HU renderer, permissions and forwarding verified",flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--deploy",action="store_true")
    mode.add_argument("--rollback")
    parser.add_argument("--previous-release",help="Require the live hash from this release receipt")
    args = parser.parse_args()
    tag = uuid.uuid4().hex[:8]
    remote = H["Remote"]()
    locked = False
    try:
        remote.mkdir(Q["LOCK"])
        locked = True
        if args.deploy:
            deploy(remote, tag, args.previous_release)
        else:
            path = args.rollback
            receipt = load_receipt(remote, path)
            original = remote.read(path+"/"+NAME,private=True)
            require(digest(original) == receipt["before"],"Backup does not match its receipt")
            replace(remote, original, receipt["after"], receipt["metadata"], tag)
            require(remote.read(STYLE) == original,"Rollback readback failed")
            print("ROLLED_BACK="+path,flush=True)
    finally:
        try:
            if locked:
                remote.rmdir(Q["LOCK"])
        finally:
            remote.close()
