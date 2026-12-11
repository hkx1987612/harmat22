"""Publish the first private, signed Android CRM release with guarded rollback."""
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
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
H = runpy.run_path(str(HERE/'2026-10-14-deploy-appointment-source.py'))
REL = 'wp-plugins/harmat-sales-manager'
DIR = H['LIVE']+'/wp-content/plugins/harmat-sales-manager'
MAIN = DIR+'/harmat-sales-manager.php'
HELPER = DIR+'/crm-app-update.php'
STORE = '/home/harmath2/.harmat-crm-app-releases'
LOCK = H['BACKUPS']+'/.crm-app-update-release.lock'
CERT = '551be23164843021b64b1f2e38eb5b6656abfb4de4c061930fbf2c3c878ad96c'


def require(check, message):
    if not check:
        raise RuntimeError(message)


def sha(content):
    return hashlib.sha256(content).hexdigest()


def absent(r, path):
    try:
        r.info(path)
    except FileNotFoundError:
        return True
    return False


def package(path, sdk):
    tools = sdk/'build-tools'/'35.0.0'
    details = subprocess.check_output([str(tools/'apksigner.bat'),'verify','--verbose','--print-certs',str(path)],text=True)
    digests = re.findall(r'certificate SHA-256 digest: ([a-f0-9]{64})',details)
    require(digests == [CERT] and 'APK Signature Scheme v3): true' in details,'Unsigned or unexpected app certificate')
    metadata = subprocess.check_output([str(tools/'aapt.exe'),'dump','badging',str(path)],text=True,encoding='utf-8')
    require("package: name='hu.harmat22.crm.mobile' versionCode='10' versionName='1.0.9-test'" in metadata
            and "sdkVersion:'28'" in metadata and 'application-debuggable' not in metadata,'Wrong APK version or build type')
    with ZipFile(path) as apk:
        require(not any('crm-fixtures/' in name for name in apk.namelist()),'QA files in APK')
    raw = path.read_bytes()
    require(0 < len(raw) <= 16*1024*1024,'APK size unsupported')
    record = {'schema':1,'package':'hu.harmat22.crm.mobile','version_code':10,'version_name':'1.0.9-test',
              'size':len(raw),'min_sdk':28,'sha256':sha(raw),
              'notes_zh':'设置新增检查更新。覆盖安装保留原指纹与截图设置。',
              'notes_hu':'Frissítések keresése a beállításokban. Az ujjlenyomat és a képernyőkép beállításai megmaradnak.'}
    return raw, record


def merge(live):
    change = (
        "        if (array_key_exists('crm_app_update', $_GET)) {\n"
        "            require_once __DIR__ . '/crm-app-update.php';\n"
        "            \\Harmat\\CrmUpdate\\Channel::serve($_GET, $_SERVER['REQUEST_METHOD'] ?? '');\n"
        "        }\n\n"
    ).encode()
    marker = (
        "        if ($this->current_user_must_change_password()) {\n"
        "            ob_start();\n"
        "            $this->render_initial_password_change('sales', $lang);\n"
        "            echo $this->strip_portal_footer_output(ob_get_clean());\n"
        "            exit;\n"
        "        }\n\n"
    ).encode()
    render = b"        ob_start();\n        $this->render_sales_portal();"
    baseline = subprocess.check_output(['git','show','cd9c543:'+REL+'/harmat-sales-manager.php'],cwd=ROOT).replace(b'\r\n',b'\n')
    require(baseline.count(marker+render)==1,'Reviewed password/route boundary changed')
    source = (ROOT/REL/'harmat-sales-manager.php').read_bytes().replace(b'\r\n',b'\n')
    require(source==baseline.replace(marker+render,marker+change+render,1),'Candidate has unrelated changes')
    for ending in (b'\n',b'\r\n'):
        expected = (marker+render).replace(b'\n',ending)
        if live.count(expected)==1:
            return live.replace(expected,(marker+change+render).replace(b'\n',ending),1)
    raise RuntimeError('Live source changed at the approved authentication boundary')


def verify(r, record):
    code = r'''
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/harmat-sales-manager.php';
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/crm-app-update.php';
    $gate=new ReflectionMethod($GLOBALS['harmat_sales_manager'],'can_access_sales_portal');
    wp_set_current_user(0);
    $guest=!$gate->invoke($GLOBALS['harmat_sales_manager']);
    $manager=get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
    $staff=get_users(['role'=>'harmat_sales_staff','fields'=>'ID','number'=>1]);
    $agent=get_users(['role'=>'harmat_broker_viewer','fields'=>'ID','number'=>1]);
    wp_set_current_user((int)($manager[0]??0));
    $manager_ok=$gate->invoke($GLOBALS['harmat_sales_manager']);
    wp_set_current_user((int)($staff[0]??0));
    $staff_ok=$gate->invoke($GLOBALS['harmat_sales_manager']);
    wp_set_current_user((int)($agent[0]??0));
    $agent_denied=!$gate->invoke($GLOBALS['harmat_sales_manager']);
    $channel=new \Harmat\CrmUpdate\Channel(dirname(rtrim(ABSPATH,'/')).'/.harmat-crm-app-releases');
    $r=$channel->manifest();
    if ($r===null) throw new RuntimeException('Invalid release manifest');
    $file=$channel->openApk($r,(string)$r['version_code'],$r['sha256']);
    $hash=null;
    if (is_resource($file)) {
        $ctx=hash_init('sha256'); hash_update_stream($ctx,$file); $hash=hash_final($ctx); fclose($file);
    }
    echo json_encode(['guest_denied'=>$guest,'manager'=>$manager_ok,'staff'=>$staff_ok,'agent_denied'=>$agent_denied,
        'version'=>$r['version_code'],'sha'=>$hash,
        'stale_version_rejected'=>$channel->openApk($r,'9',$r['sha256'])===null,
        'wrong_hash_rejected'=>$channel->openApk($r,'10',str_repeat('0',64))===null],JSON_THROW_ON_ERROR);
'''
    checks = json.loads(r.run(H['WP']+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes'))
    require(checks.pop('version')==record['version_code'] and checks.pop('sha')==record['sha256']
            and len(checks)==6 and all(v is True for v in checks.values()),'Private release, hash or role verification failed')
    for tail in ('manifest','apk&v=10&sha='+record['sha256']):
        req = Request('https://harmat22.hu/sales/?crm_app_update='+tail,
                      headers={'User-Agent':'HarmatCRMRelease/1.0','Cache-Control':'no-cache'})
        with urlopen(req,timeout=18) as res:
            require('text/html' in res.headers.get('Content-Type','')
                    and 'no-store' in res.headers.get('Cache-Control','').lower()
                    and 'password' in res.read(1000000).decode('utf-8','replace').lower(),'Anonymous endpoint disclosed a release')
    return checks


def deploy(r, apk, record):
    require(absent(r,HELPER) and absent(r,STORE),'Update channel already exists; no files replaced')
    r.directory(DIR)
    old = r.read(MAIN)
    new = merge(old)
    helper = (ROOT/REL/'crm-app-update.php').read_bytes().replace(b'\r\n',b'\n')
    info = r.info(MAIN)
    opts = (stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid)
    key = uuid.uuid4().hex[:8]
    backup = H['BACKUPS']+'/crm-app-update-20261211-'+time.strftime('%H%M%SZ',time.gmtime())+'-'+key
    r.mkdir(backup)
    r.write_new(backup+'/harmat-sales-manager.php',old)
    r.write_new(backup+'/release.json',(json.dumps({'old':sha(old),'new':sha(new),'helper':sha(helper),
                'metadata':opts,'apk':record['sha256']},indent=2)+'\n').encode())
    print('BACKUP='+backup,flush=True)
    vdir, active = STORE+'/10', STORE+'/active.json'
    uploaded = vdir+'/Harmat-CRM-Android.apk'
    manifest = (json.dumps(record,ensure_ascii=False,indent=2)+'\n').encode('utf-8')
    stages = {DIR+'/.crm-update-'+key+'-controller.php':new,DIR+'/.crm-update-'+key+'-helper.php':helper}
    main_stage, helper_stage = stages
    store_made = version_made = helper_installed = main_installed = False
    try:
        for path, data in stages.items():
            r.write_new(path,data); r.lint(path); r.stage_metadata(path,opts)
        r.mkdir(STORE); store_made = True
        r.mkdir(vdir); version_made = True
        r.write_new(uploaded,apk)
        r.write_new(active,manifest)
        require(r.read(MAIN)==old,'Live controller changed during staging')
        r.sftp.rename(helper_stage,HELPER); helper_installed = True
        require(r.read(MAIN)==old,'Live controller changed before activation')
        r.sftp.posix_rename(main_stage,MAIN); main_installed = True
        checks = verify(r,record)
        require(r.read(MAIN)==new and r.read(HELPER)==helper and r.read(uploaded,private=True)==apk,'Live source or binary mismatch')
        print(json.dumps({'status':'deployed','authorized_hash_verified':True,'guest_http_denied':True,**checks}))
    except Exception:
        if main_installed:
            restore = DIR+'/.crm-update-'+key+'-restore.php'
            require(r.read(MAIN)==new and r.read(backup+'/harmat-sales-manager.php',private=True)==old,
                    'Live source/backup changed; manual recovery required')
            r.write_new(restore,old); r.lint(restore); r.stage_metadata(restore,opts)
            require(r.read(MAIN)==new,'Live source changed during rollback')
            r.sftp.posix_rename(restore,MAIN)
        if helper_installed:
            r.remove_owned(HELPER,helper)
        if version_made:
            r.remove_owned(uploaded,apk); r.rmdir(vdir)
        if store_made:
            r.remove_owned(active,manifest); r.rmdir(STORE)
        print('ROLLED_BACK='+backup,flush=True)
        raise
    finally:
        for path, data in stages.items():
            r.remove_owned(path,data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk',type=Path)
    parser.add_argument('--sdk',type=Path,default=Path('C:/Android/Sdk'))
    args = parser.parse_args()
    apk, record = package(args.apk.resolve(),args.sdk)
    r = H['Remote']()
    acquired = False
    try:
        r.mkdir(LOCK); acquired = True
        deploy(r,apk,record)
    finally:
        try:
            if acquired:
                r.rmdir(LOCK)
        finally:
            r.close()
