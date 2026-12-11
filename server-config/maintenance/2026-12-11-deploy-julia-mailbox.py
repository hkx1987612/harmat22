"""Back up, test and deploy the manager-only Julia reader. Sends no mail."""
import hashlib
import json
from pathlib import Path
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
REL = 'wp-plugins/harmat-sales-manager'
DIR = H['LIVE']+'/wp-content/plugins/harmat-sales-manager'
MAIN = DIR+'/sales-mailbox.php'
VIEW = DIR+'/julia-mailbox.php'
PRIVATE = '/home/harmath2/.harmat-crm-julia-mail'
READER = PRIVATE+'/read.py'
LOCK = H['BACKUPS']+'/.sales-mailbox-release.lock'
SALES_SIEVE = '/home/harmath2/mail/harmat22.hu/ertekesites/.dovecot.sieve'


def require(check, message):
    if not check:
        raise RuntimeError(message)


def sha(content):
    return hashlib.sha256(content).hexdigest()


def missing(r, path):
    try:
        r.info(path)
    except FileNotFoundError:
        return True
    return False


def normalized(data):
    return data.replace(b'\r\n', b'\n')


def qa_reader(r, path):
    code = r'''
import os
from pathlib import Path
import runpy
import sys
import tempfile

scan = runpy.run_path(sys.argv[1])['scan']
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for sub in ('cur','new','.Sent/cur','.Sent/new'):
        (root/sub).mkdir(parents=True, exist_ok=True)
    plain = b'Subject: =?utf-8?B?UHLDs2Jh?=\r\nFrom: test@example.invalid\r\n\r\nPlain fixture.\r\n'
    page = root/'cur'
    for i in range(31):
        (page/str(i)).write_bytes(plain)
        os.utime(str(page/str(i)), (i+1, i+1))
    (page/'hello:2,S').write_bytes(plain)
    href = b'Subject: HTML\nContent-Type: text/html; charset=UTF-8\n\n<p>Hi &amp; hello</p><script>hidden</script><img src="https://example.invalid/pixel">'
    (root/'.Sent/cur/demo').write_bytes(href)
    (page/'ignored').symlink_to(root/'.Sent/cur/demo')
    (page/'ignored-pipe').touch()
    (page/'ignored-pipe').unlink()
    os.mkfifo(str(page/'ignored-pipe'))
    first = scan('inbox', '', 1, str(root))
    assert len(first['rows']) == 30 and first['has_next']
    assert len(scan('inbox', '', 2, str(root))['rows']) == 2
    first_ref = first['rows'][0]['ref']
    (page/'hello:2,S').rename(page/'hello:2,RS')
    msg = scan('inbox', first_ref, 1, str(root))['message']
    assert msg['subject'] == 'Pr\u00f3ba' and msg['body'] == 'Plain fixture.'
    sent = scan('sent', '', 1, str(root))
    assert len(sent['rows']) == 1
    assert scan('sent', sent['rows'][0]['ref'], 1, str(root))['message']['body'] == 'Hi & hello'
    assert (page/'hello:2,RS').read_bytes() == plain
    assert scan('inbox', 'f'*64, 1, str(root))['message'] is None
    for folder, ref, number in (('../other','',1), ('inbox','../some',1), ('inbox','',0)):
        try:
            scan(folder, ref, number, str(root))
        except ValueError:
            continue
        raise AssertionError('invalid selector accepted')
print('FIXTURE_PASSED')
'''
    require(r.run('/usr/bin/python3 -I -c '+shlex.quote(code)+' '+shlex.quote(path))
            == 'FIXTURE_PASSED', 'Private reader fixture did not pass')


def wp_check(r):
    code = r'''
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
    $portal = '\Harmat\SalesMailbox\Portal';
    $manager = get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
    $staff = get_users(['role'=>'harmat_sales_staff','fields'=>'ID','number'=>1]);
    if (!$manager || !$staff) throw new RuntimeException('Live roles unavailable');
    $render = static function(string $lang) use ($portal) {
        ob_start(); $portal::render($lang); return ob_get_clean();
    };
    $_GET = ['view'=>'mailbox','account'=>'julia','compose'=>'1','reply'=>'1'];
    $_SERVER['REQUEST_METHOD']='GET';
    wp_set_current_user(0);
    $guest = !$portal::prepare() && $render('zh')==='';
    wp_set_current_user((int)$staff[0]);
    $staff_gate = !$portal::prepare() && $render('hu')==='';
    wp_set_current_user((int)$manager[0]);
    $manager_gate = $portal::prepare();
    $zh = $render('zh');
    $_GET['folder']='sent';
    $hu = $render('hu');
    $read = preg_match('/mail_ref=([a-f0-9]{64})/', $zh, $inbox_ref) && preg_match('/mail_ref=([a-f0-9]{64})/', $hu, $sent_ref);
    $inbox_msg = false;
    $sent_msg = false;
    if ($read) {
        $_GET['mail_ref']=$sent_ref[1];
        $sent_msg = str_contains($render('hu'), '<article><h3>');
        unset($_GET['folder']);
        $_GET['mail_ref']=$inbox_ref[1];
        $inbox_msg = str_contains($render('zh'), '<article><h3>');
    }
    $_SERVER['REQUEST_METHOD']='POST';
    // Do not supply a valid Sales nonce, even if this guard were ever to fail.
    $_POST=['mail_to'=>'test@example.invalid'];
    $read_only = !$portal::prepare() && $render('zh')==='' && !str_contains($zh, 'name="mail_to"') && !str_contains($hu, 'name="mail_to"');
    $_SERVER['REQUEST_METHOD']='GET';
    $_GET['account']=['julia'];
    $unknown_denied = !$portal::prepare() && $render('zh')==='';
    $_GET=['view'=>'mailbox','compose'=>'1'];
    $sales = $render('zh');
    echo json_encode(['guest_denied'=>$guest,'staff_denied'=>$staff_gate,'manager_allowed'=>$manager_gate,
        'julia_inbox'=>str_contains($zh, '收件箱') && $inbox_msg,
        'julia_sent'=>str_contains($hu, 'Elküldött') && $sent_msg,
        'read_only'=>$read_only,'unknown_denied'=>$unknown_denied,
        'sales_compose'=>str_contains($sales, 'name="mail_nonce"') && str_contains($sales, 'name="mail_to"')],JSON_THROW_ON_ERROR);
'''
    checks = json.loads(r.run(H['WP']+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes'))
    require(len(checks) == 8 and all(v is True for v in checks.values()), 'Authenticated checks failed: '+str(checks))
    return checks


def guest_http():
    url = 'https://harmat22.hu/sales/?view=mailbox&account=julia'
    req = Request(url, headers={'User-Agent':'HarmatCRMRelease/1.0','Cache-Control':'no-cache'})
    with urlopen(req, timeout=16) as res:
        html = res.read(1000000).decode('utf-8','replace')
        require(res.status == 200 and 'no-store' in res.headers.get('Cache-Control','').lower()
                and 'julia@harmat22.hu' not in html and 'mail_ref=' not in html and 'password' in html.lower(),
                'Public mailbox privacy check failed')


def deploy(r):
    r.directory(DIR)
    old = r.read(MAIN)
    baseline = subprocess.check_output(['git','show','eee21b9:'+REL+'/sales-mailbox.php'], cwd=ROOT)
    require(normalized(old) == normalized(baseline), 'Live Sales mailbox differs from reviewed baseline')
    require(missing(r, VIEW) and missing(r, PRIVATE), 'Julia mailbox already exists; no files replaced')
    attr = r.info(MAIN)
    meta = (stat.S_IMODE(attr.st_mode), attr.st_uid, attr.st_gid)
    transport = sha(r.read(DIR+'/sales-mailbox-transport.php'))
    forwarding = r.run('sha256sum -- '+shlex.quote(SALES_SIEVE)).split()[0]
    new = normalized((ROOT/REL/'sales-mailbox.php').read_bytes())
    view = normalized((ROOT/REL/'julia-mailbox.php').read_bytes())
    reader = normalized((HERE/'2026-12-11-julia-mailbox-read.py').read_bytes())
    release = uuid.uuid4().hex[:8]
    backup = H['BACKUPS']+'/julia-mailbox-20261211-'+time.strftime('%H%M%SZ', time.gmtime())+'-'+release
    r.mkdir(backup)
    r.write_new(backup+'/sales-mailbox.php', old)
    r.write_new(backup+'/release.json', (json.dumps({'original':sha(old),'updated':sha(new),'metadata':meta,
                'view':sha(view),'reader':sha(reader),'sales_transport':transport,'sales_forwarding':forwarding}, indent=2)+'\n').encode())
    print('BACKUP='+backup, flush=True)
    r.write_new(backup+'/reader-qa.py', reader)
    qa_reader(r, backup+'/reader-qa.py')
    stages = {DIR+'/.julia-'+release+'-main.php':new, DIR+'/.julia-'+release+'-view.php':view}
    stage_main, stage_view = stages
    created_private = installed_reader = installed_view = installed_main = False
    try:
        for path, content in stages.items():
            r.write_new(path, content)
            r.lint(path)
            r.stage_metadata(path, meta)
        require(sha(r.read(MAIN)) == sha(old) and missing(r, VIEW), 'Live mailbox changed during tests')
        r.mkdir(PRIVATE)
        created_private = True
        r.write_new(READER, reader)
        installed_reader = True
        r.sftp.rename(stage_view, VIEW)
        installed_view = True
        require(sha(r.read(MAIN)) == sha(old), 'Live mailbox changed before activation')
        r.sftp.posix_rename(stage_main, MAIN)
        installed_main = True
        checks = wp_check(r)
        guest_http()
        require(sha(r.read(MAIN)) == sha(new) and sha(r.read(VIEW)) == sha(view)
                and sha(r.read(READER, private=True)) == sha(reader), 'Deployed files differ')
        require(r.run('sha256sum -- '+shlex.quote(SALES_SIEVE)).split()[0] == forwarding
                and sha(r.read(DIR+'/sales-mailbox-transport.php')) == transport, 'Sales forwarding or transport changed')
        print(json.dumps({'status':'deployed', **checks, 'guest_http':True, 'sales_forwarding_unchanged':True}))
    except Exception:
        if installed_main:
            revert = DIR+'/.julia-'+release+'-revert.php'
            require(sha(r.read(MAIN)) == sha(new) and r.read(backup+'/sales-mailbox.php', private=True) == old,
                    'Live mailbox or backup changed; manual recovery needed')
            r.write_new(revert, old)
            r.lint(revert)
            r.stage_metadata(revert, meta)
            require(sha(r.read(MAIN)) == sha(new), 'Live mailbox changed before restore')
            r.sftp.posix_rename(revert, MAIN)
        if installed_view:
            r.remove_owned(VIEW, view)
        if installed_reader:
            r.remove_owned(READER, reader)
        if created_private:
            r.rmdir(PRIVATE)
        print('ROLLED_BACK='+backup, flush=True)
        raise
    finally:
        for path, content in stages.items():
            r.remove_owned(path, content)


if __name__ == '__main__':
    r = H['Remote']()
    acquired = False
    try:
        r.mkdir(LOCK)
        acquired = True
        deploy(r)
    finally:
        try:
            if acquired:
                r.rmdir(LOCK)
        finally:
            r.close()
