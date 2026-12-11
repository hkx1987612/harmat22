"""Verify, back up and release the private web mailbox translation UI."""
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
REL = 'wp-plugins/harmat-sales-manager'
Q = runpy.run_path(str(HERE/'2026-12-11-deploy-julia-mailbox.py'))
H = Q['H']
DIR = Q['DIR']
REPLACE = ('sales-mailbox-transport.php', 'julia-mailbox.php', 'sales-mailbox.php')
NEW = ('mailbox-translation.php', 'mailbox-translation.js')
LOCK = Q['LOCK']


def require(check, message):
    if not check:
        raise RuntimeError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def normalize(data):
    return data.replace(b'\r\n', b'\n')


def check_web(r):
    prior = Q['wp_check'](r)
    code = r'''
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
    $portal = '\Harmat\SalesMailbox\Portal';
    $manager = get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
    wp_set_current_user((int)($manager[0] ?? 0));
    $_SERVER['REQUEST_METHOD']='GET';
    $checks=[];
    foreach (['sales'=>'zh','julia'=>'hu'] as $name=>$lang) {
        $_GET=['view'=>'mailbox','account'=>$name];
        ob_start(); $portal::render($lang); $list=ob_get_clean();
        $key=$name==='sales'?'mail_uid':'mail_ref';
        $pattern=$name==='sales'?'[0-9]+':'[a-f0-9]{64}';
        preg_match_all('/[?&](?:amp;|#0*38;)?'.$key.'=('.$pattern.')(?![a-z0-9])/', $list, $matches);
        $ok=false;
        foreach (array_slice(array_unique($matches[1]),0,4) as $ref) {
            $_GET[$key]=$ref;
            ob_start(); $portal::render($lang); $detail=ob_get_clean();
            if (str_contains($detail,'data-mail-result') && str_contains($detail,'data-mail-original')
                && str_contains($detail,$lang==='zh'?'翻译正文':'Levél fordítása')) { $ok=true; break; }
        }
        $checks[$name]=$ok;
    }
    echo json_encode($checks,JSON_THROW_ON_ERROR);
'''
    translated = json.loads(r.run(H['WP']+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes'))
    require(translated == {'sales':True, 'julia':True}, 'Live translation controls not verified: '+str(translated))
    for query in ('view=mailbox&mail_uid=1', 'view=mailbox&account=julia'):
        request = Request('https://harmat22.hu/sales/?'+query, headers={'User-Agent':'HarmatCRMRelease/1.0'})
        with urlopen(request, timeout=16) as response:
            page = response.read(1500000).decode('utf-8','replace')
            require('no-store' in response.headers.get('Cache-Control','').lower() and 'password' in page.lower()
                    and 'data-mail-translate' not in page and 'data-mail-original' not in page,
                    'Public mailbox privacy check failed')
    return {'auth':prior,'translation_controls':translated,'guest_http':True}


def deploy(r):
    r.directory(DIR)
    original = {}
    metadata = {}
    candidate = {}
    for name in NEW + REPLACE:
        candidate[name] = normalize((ROOT/REL/name).read_bytes())
    require(all(Q['missing'](r,DIR+'/'+name) for name in NEW), 'Translation helpers already exist')
    for name in REPLACE:
        path = DIR+'/'+name
        original[name] = r.read(path)
        expected = subprocess.check_output(['git','show','07a8ef5:'+REL+'/'+name],cwd=ROOT)
        require(normalize(original[name]) == normalize(expected), 'Live file differs from reviewed baseline: '+name)
        info = r.info(path)
        metadata[name] = (stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid)
    forward = shlex.quote(Q['SALES_SIEVE'])
    forwarding = r.run('sha256sum -- '+forward)
    key = uuid.uuid4().hex[:8]
    backup = H['BACKUPS']+'/mailbox-translation-20261211-'+time.strftime('%H%M%SZ', time.gmtime())+'-'+key
    r.mkdir(backup)
    for name in REPLACE:
        r.write_new(backup+'/'+name,original[name])
    receipt = {'original':{n:sha(b) for n,b in original.items()},'updated':{n:sha(b) for n,b in candidate.items()},
               'metadata':metadata,'sales_forwarding':forwarding.split()[0]}
    r.write_new(backup+'/release.json',(json.dumps(receipt,indent=2)+'\n').encode())
    print('BACKUP='+backup,flush=True)
    stages = {}
    installed = []
    try:
        for i,name in enumerate(NEW+REPLACE):
            staged = DIR+'/.mail-translation-'+key+'-'+str(i)+Path(name).suffix
            stages[name] = staged
            r.write_new(staged,candidate[name])
            if name.endswith('.php'):
                r.lint(staged)
            r.stage_metadata(staged,metadata.get(name,metadata['sales-mailbox.php']))
        require(all(r.read(DIR+'/'+name) == original[name] for name in REPLACE), 'Live source changed during staging')
        for name in NEW+REPLACE:
            target = DIR+'/'+name
            if name in original:
                require(r.read(target) == original[name], 'Live file changed before activation')
                r.sftp.posix_rename(stages[name],target)
            else:
                r.sftp.rename(stages[name],target)
            installed.append(name)
        checks = check_web(r)
        require(all(r.read(DIR+'/'+name) == candidate[name] for name in candidate), 'Live hash mismatch')
        require(r.run('sha256sum -- '+forward) == forwarding, 'Sales forwarding changed')
        print(json.dumps({'status':'deployed', **checks, 'sales_forwarding_unchanged':True}))
    except Exception:
        for i,name in enumerate(reversed(installed)):
            path = DIR+'/'+name
            require(r.read(path) == candidate[name], 'File changed after release; manual recovery needed')
            if name in original:
                revert = DIR+'/.mail-translation-'+key+'-revert-'+str(i)+'.php'
                require(r.read(backup+'/'+name,private=True) == original[name], 'Backup changed')
                r.write_new(revert,original[name])
                r.lint(revert)
                r.stage_metadata(revert,metadata[name])
                require(r.read(path) == candidate[name], 'File changed during rollback')
                r.sftp.posix_rename(revert,path)
            else:
                r.remove_owned(path,candidate[name])
        print('ROLLED_BACK='+backup,flush=True)
        raise
    finally:
        for name,staged in stages.items():
            r.remove_owned(staged,candidate[name])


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
