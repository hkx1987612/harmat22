"""Release the manager-only mailbox, guarded by a verified self-test receipt."""
import argparse
import difflib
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
H = runpy.run_path(str(HERE/'2026-10-14-deploy-appointment-source.py'))
REL = 'wp-plugins/harmat-sales-manager/'
MAIN = 'harmat-sales-manager.php'
HELPERS = ('sales-mailbox-transport.php','sales-mailbox.php')
DIR = H['LIVE']+'/wp-content/plugins/harmat-sales-manager'
STAGING = '/home/harmath2/.harmat-crm-sales-mailbox.stage.json'
CONFIG = '/home/harmath2/.harmat-crm-sales-mailbox.json'
FORWARD = '/home/harmath2/mail/harmat22.hu/ertekesites/.dovecot.sieve'
BACKUPS = H['BACKUPS']
PREFIX = BACKUPS+'/sales-mailbox-20261211-'
LOCK = BACKUPS+'/.sales-mailbox-release.lock'


def require(check, message):
    if not check:
        raise RuntimeError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def absent(r, path):
    try:
        r.info(path)
    except FileNotFoundError:
        return True
    return False


def private_info(r, path):
    attr = r.info(path)
    require(stat.S_ISREG(attr.st_mode) and stat.S_IMODE(attr.st_mode) == 0o600 and attr.st_uid == 1608
            and 0 < attr.st_size <= 2048, 'Mailbox secret is not private or stage is incomplete')
    return r.identity(attr)


def forward_hash(r):
    # No readback of mail addresses or Sieve content leaves the host.
    return r.run('sha256sum -- '+shlex.quote(FORWARD)).split()[0]


def merge(live, base, candidate):
    old = base.decode('utf-8-sig').splitlines(keepends=True)
    new = candidate.decode('utf-8-sig').splitlines(keepends=True)
    combined = live.decode('utf-8-sig').replace('\r\n','\n')
    count = 0
    for kind,i,j,n,m in reversed(difflib.SequenceMatcher(None,old,new,autojunk=False).get_opcodes()):
        if kind == 'equal':
            continue
        old_context = ''.join(old[i-3:j+3])
        new_context = ''.join(old[i-3:i]+new[n:m]+old[j:j+3])
        require(combined.count(old_context)==1, 'Mailbox patch conflicts with current live source')
        combined = combined.replace(old_context,new_context,1)
        count += 1
    require(count==5, 'Unexpected CRM change count; reviewed patch must be refreshed')
    return combined.encode('utf-8')


def source_bytes(name):
    return (ROOT/REL/name).read_bytes().replace(b'\r\n',b'\n')


def public_check():
    for path in ('/sales/?view=mailbox','/sales/?view=mailbox&folder=sent&mail_uid=1'):
        req=Request('https://harmat22.hu'+path,headers={'User-Agent':'HarmatCRMRelease/1.0','Cache-Control':'no-cache'})
        with urlopen(req, timeout=16) as res:
            html=res.read(1000000).decode('utf-8','replace')
            cache=res.headers.get('Cache-Control','').lower()
            require(res.status==200 and 'no-store' in cache and 'mail_body' not in html and 'HARMAT-CRM-QA-' not in html
                    and 'ertekesites@harmat22.hu' not in html and 'password' in html.lower(), 'Guest mailbox gate failed')


def verify_permissions(r, marker):
    code = '$marker='+repr(marker)+';\n'+r'''
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/harmat-sales-manager.php';
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
    $portal = '\Harmat\SalesMailbox\Portal';
    $plugin = $GLOBALS['harmat_sales_manager'];
    $ids = get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
    $staff = get_users(['role'=>'harmat_sales_staff','fields'=>'ID','number'=>1]);
    if (!$ids || !$staff) throw new RuntimeException('Live manager or staff unavailable');
    $_GET = ['view'=>'mailbox'];
    $_SERVER['REQUEST_METHOD']='GET';
    wp_set_current_user(0);
    $guest_denied = !$portal::prepare();
    wp_set_current_user((int)$staff[0]);
    $staff_denied = !$portal::prepare();
    $nav = new ReflectionMethod($plugin, 'render_sales_portal_nav');
    ob_start(); $nav->invoke($plugin, 'dashboard'); $staff_nav = ob_get_clean();
    wp_set_current_user((int)$ids[0]);
    $manager_allowed = $portal::prepare();
    ob_start(); $nav->invoke($plugin, 'mailbox'); $manager_nav = ob_get_clean();
    ob_start(); $portal::render('zh'); $inbox_zh=ob_get_clean();
    $_GET['folder']='sent';
    ob_start(); $portal::render('hu'); $sent_hu=ob_get_clean();
    $_GET=['view'=>'mailbox','compose'=>'1'];
    ob_start(); $portal::render('zh'); $form=ob_get_clean();
    echo json_encode(['guest_denied'=>$guest_denied,'staff_denied'=>$staff_denied,
        'staff_no_link'=>!str_contains($staff_nav,'view=mailbox'),'manager_allowed'=>$manager_allowed,
        'manager_link'=>str_contains($manager_nav,'view=mailbox'),
        'inbox_zh'=>str_contains($inbox_zh,$marker) && str_contains($inbox_zh,'收件箱'),
        'sent_hu'=>str_contains($sent_hu,$marker) && str_contains($sent_hu,'Elküldött'),
        'compose'=>str_contains($form,'name="mail_nonce"') && str_contains($form,'name="mail_to"')],JSON_THROW_ON_ERROR);
    '''
    results = json.loads(r.run(H['WP']+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes'))
    require(len(results)==8 and all(x is True for x in results.values()), 'Authenticated mailbox checks failed')
    return results


def rollback(r, backup, manifest):
    live_main = DIR+'/'+MAIN
    original = r.read(backup+'/'+MAIN, private=True)
    require(sha(original)==manifest['original'], 'Rollback backup changed')
    digest = sha(r.read(live_main))
    if digest == manifest['controller']:
        stage = DIR+'/.mailbox-revert-'+uuid.uuid4().hex+'.php'
        r.write_new(stage,original)
        r.lint(stage)
        r.stage_metadata(stage,tuple(manifest['metadata']))
        require(sha(r.read(live_main))==digest, 'Controller changed during rollback')
        r.sftp.posix_rename(stage,live_main)
    else:
        require(digest==manifest['original'], 'Controller has unrelated edits; automatic rollback paused')
    if not absent(r,CONFIG):
        require(absent(r,STAGING) and list(private_info(r,CONFIG))==manifest['credential_metadata'], 'Credential identity changed; not moving it')
        r.sftp.rename(CONFIG,STAGING)
    for name in HELPERS:
        target=DIR+'/'+name
        if not absent(r,target):
            require(sha(r.read(target))==manifest['helpers'][name], 'Helper changed; automatic removal paused')
            r.sftp.remove(target)
    require(forward_hash(r)==manifest['forwarding'], 'Forward rule changed outside release')


def deploy(r, receipt, base_revision):
    require(receipt.get('phase')=='verified' and all(receipt.get(i) is True for i in ('smtp_accepted','archived','received','sent'))
            and 0 <= time.time()-receipt.get('completed_at',0) < 86400
            and re.fullmatch(r'HARMAT-CRM-QA-[a-f0-9]{12}',receipt.get('marker','')), 'Fresh verified self-test required')
    r.directory(DIR)
    cred = private_info(r,STAGING)
    require(all(absent(r,DIR+'/'+name) for name in HELPERS) and absent(r,CONFIG), 'Mailbox release already exists')
    dest=DIR+'/'+MAIN
    original=r.read(dest)
    attr=r.info(dest)
    metadata=(stat.S_IMODE(attr.st_mode),attr.st_uid,attr.st_gid)
    base=subprocess.check_output(['git','show',base_revision+':'+REL+MAIN],cwd=ROOT).replace(b'\r\n',b'\n')
    staged={MAIN:merge(original,base,source_bytes(MAIN)),**{name:source_bytes(name) for name in HELPERS}}
    backup=PREFIX+time.strftime('%H%M%SZ',time.gmtime())+'-'+uuid.uuid4().hex[:8]
    r.mkdir(backup)
    manifest={'original':sha(original),'controller':sha(staged[MAIN]),'metadata':list(metadata),
              'helpers':{n:sha(staged[n]) for n in HELPERS},'credential_metadata':list(cred),'forwarding':forward_hash(r)}
    r.write_new(backup+'/'+MAIN,original)
    r.write_new(backup+'/release.json',(json.dumps(manifest,indent=2)+'\n').encode('utf-8'))
    print('BACKUP='+backup,flush=True)
    temporary={}
    activation_started=False
    try:
        for name,data in staged.items():
            path=DIR+'/.mailbox-stage-'+uuid.uuid4().hex+'.php'
            r.write_new(path,data)
            temporary[name]=path
            r.lint(path)
            r.stage_metadata(path,metadata)
        require(sha(r.read(dest))==manifest['original'] and private_info(r,STAGING)==cred, 'Live state changed before activation')
        activation_started=True
        for name in HELPERS:
            r.sftp.rename(temporary[name],DIR+'/'+name)
        r.sftp.rename(STAGING,CONFIG)
        require(private_info(r,CONFIG)==cred and sha(r.read(dest))==manifest['original'], 'Live changed during activation')
        r.sftp.posix_rename(temporary[MAIN],dest)
        require(all(sha(r.read(DIR+'/'+name))==sha(data) for name,data in staged.items()), 'Live source hash mismatch')
        require(forward_hash(r)==manifest['forwarding'], 'Forwarding differs from preflight')
        permissions=verify_permissions(r,receipt['marker'])
        public_check()
        print(json.dumps({'status':'deployed','permissions':permissions,'guest_http':True,'forwarding_unchanged':True}))
    except Exception:
        if activation_started:
            rollback(r,backup,manifest)
            print('ROLLED_BACK='+backup,flush=True)
        raise
    finally:
        for name,path in temporary.items():
            r.remove_owned(path,staged[name])


def main(args):
    r=H['Remote']()
    acquired=False
    try:
        r.mkdir(LOCK)
        acquired=True
        if args.rollback:
            require(re.fullmatch(re.escape(PREFIX)+r'\d{6}Z-[a-f0-9]{8}',args.rollback), 'Invalid release backup')
            r.directory(args.rollback,private=True)
            manifest=json.loads(r.read(args.rollback+'/release.json',private=True))
            rollback(r,args.rollback,manifest)
            print('ROLLBACK_VERIFIED')
        else:
            deploy(r,json.loads(args.receipt.read_text(encoding='utf-8')),args.base_revision)
    finally:
        try:
            if acquired:
                r.rmdir(LOCK)
        finally:
            r.close()


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--receipt',type=Path)
    g.add_argument('--rollback')
    p.add_argument('--base-revision',default='2987547879d50689dad5b0fec17fafd28a6e82a6')
    main(p.parse_args())
