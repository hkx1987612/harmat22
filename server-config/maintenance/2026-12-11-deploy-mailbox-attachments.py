"""Verify, back up and release web-only image and PDF previews."""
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
TRANSLATION = runpy.run_path(str(HERE/'2026-12-11-deploy-mailbox-translation.py'))
Q = TRANSLATION['Q']
H, DIR = Q['H'], Q['DIR']
READER = '2026-12-11-julia-mailbox-read.py'
HELPERS = ('mailbox-attachments.php','mailbox-attachments.js')
EXISTING = (READER,'sales-mailbox-transport.php','julia-mailbox.php','sales-mailbox.php')
PATHS = {name: DIR+'/'+name for name in HELPERS+EXISTING}
PATHS[READER] = Q['READER']


def require(check, message):
    if not check:
        raise RuntimeError(message)


def digest(value):
    return hashlib.sha256(value).hexdigest()


def norm(value):
    return value.replace(b'\r\n',b'\n')


def reader_fixture(r, path):
    code = r'''
from email.message import EmailMessage
from pathlib import Path
import runpy
import sys
import tempfile

scan = runpy.run_path(sys.argv[1])['scan']
pdf = b'%PDF-1.4\nDEMO'
png = b'\x89PNG\r\n\x1a\nDEMO'
with tempfile.TemporaryDirectory() as folder:
    root = Path(folder)
    for sub in ('cur','new','.Sent/cur','.Sent/new'):
        (root/sub).mkdir(parents=True, exist_ok=True)
    message = EmailMessage()
    message['Subject'] = 'SYNTHETIC'
    message.set_content('SYNTHETIC TEXT')
    message.add_alternative('<p>HTML</p>', subtype='html')
    message.get_payload()[1].add_related(png, maintype='image', subtype='png', cid='<synthetic>')
    message.add_attachment(pdf, maintype='application', subtype='octet-stream', filename='plan.pdf')
    message.add_attachment(b'<svg/>', maintype='image', subtype='svg+xml', filename='blocked.svg')
    mail = root/'cur'/'synthetic:2,'
    mail.write_bytes(message.as_bytes())
    ref = scan('inbox','',1,str(root))['rows'][0]['ref']
    read = scan('inbox',ref,1,str(root))['message']
    images = [item for item in read['attachments'] if item['type']=='image/png']
    pdfs = [item for item in read['attachments'] if item['type']=='application/pdf']
    assert len(images)==1 and len(pdfs)==1 and len(read['attachments'])==2
    assert read['body']=='SYNTHETIC TEXT'
    assert scan('inbox',ref,1,str(root),attachment=images[0]['id'])==('image/png',png)
    assert scan('inbox',ref,1,str(root),attachment=pdfs[0]['id'])==('application/pdf',pdf)
    assert scan('sent',ref,1,str(root),attachment=pdfs[0]['id']) is None
    assert scan('inbox',ref,2,str(root),attachment=pdfs[0]['id']) is None
    assert scan('inbox',ref,1,str(root),attachment='99') is None
    assert mail.read_bytes()==message.as_bytes()
print('MAILDIR_FIXTURE_PASSED')
'''
    require(r.run('/usr/bin/python3 -I -c '+shlex.quote(code)+' '+shlex.quote(path))
            == 'MAILDIR_FIXTURE_PASSED', 'Private attachment fixture failed')


def web_checks(r):
    existing = TRANSLATION['check_web'](r)
    code = r'''
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/sales-mailbox.php';
    require_once WP_PLUGIN_DIR.'/harmat-sales-manager/julia-mailbox.php';
    use Harmat\SalesMailbox\Portal;
    use Harmat\SalesMailbox\JuliaMailbox;
    use Harmat\SalesMailbox\EncryptedMailbox;
    use Harmat\SalesMailbox\MailboxAttachments;
    $users=get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
    $staff=get_users(['role'=>'harmat_sales_staff','fields'=>'ID','number'=>1]);
    if (!$users || !$staff) throw new RuntimeException('Live roles unavailable');
    wp_set_current_user((int)$users[0]);
    $ref=str_repeat('a',64);
    $_GET=['view'=>'mailbox','account'=>'julia','mail_ref'=>$ref,'mail_preview'=>'2','preview_token'=>wp_create_nonce('harmat-preview:julia:inbox:'.$ref.':2:1')];
    $_SERVER['REQUEST_METHOD']='GET';
    $token_valid=MailboxAttachments::selection('julia',$_GET)!==null;
    wp_set_current_user(0);
    $guest=!Portal::prepare();
    wp_set_current_user((int)$staff[0]);
    $staff_denied=!Portal::prepare();
    wp_set_current_user((int)$users[0]);
    $_SERVER['REQUEST_METHOD']='POST';
    $post=!Portal::prepare();
    $_SERVER['REQUEST_METHOD']='GET';
    $_GET['preview_token']='0000000000';
    $bad_nonce=!Portal::prepare();
    $results=['guest_denied'=>$guest,'staff_denied'=>$staff_denied,'preview_post_denied'=>$post,
        'invalid_nonce_denied'=>$bad_nonce,'valid_nonce_accepted'=>$token_valid];
    foreach (['sales','julia'] as $account) {
        $found=false;
        if ($account==='sales') {
            $mailbox=EncryptedMailbox::configured();
            if ($mailbox) foreach (['inbox','sent'] as $folder) {
                foreach (array_slice($mailbox->headers($folder),0,4) as $row) {
                    $data=$mailbox->read($folder,$row['uid']);
                    foreach (array_slice($data['attachments'] ?? [],0,2) as $item) {
                        if ($mailbox->preview($folder,$row['uid'],$item['id']) !== null) { $found=true; break 3; }
                    }
                }
            }
        } else {
            foreach (['inbox','sent'] as $folder) {
                $_GET=['view'=>'mailbox','account'=>'julia','folder'=>$folder];
                ob_start(); Portal::render('hu'); $listing=ob_get_clean();
                preg_match_all('/mail_ref=([a-f0-9]{64})/',$listing,$refs);
                foreach (array_slice(array_unique($refs[1]),0,4) as $id) {
                    $_GET['mail_ref']=$id;
                    ob_start(); Portal::render('hu'); $opened=ob_get_clean();
                    preg_match_all('/mail_preview=([0-9.]+)/',$opened,$parts);
                    foreach (array_slice(array_unique($parts[1]),0,2) as $part) {
                        if (JuliaMailbox::preview($folder,$id,1,$part) !== null) { $found=true; break 3; }
                    }
                }
            }
        }
        $results['verified_attachment'][$account]=$found;
    }
    echo json_encode($results,JSON_THROW_ON_ERROR);
'''
    access = json.loads(r.run(H['WP']+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes'))
    fixtures = access.pop('verified_attachment')
    require(len(access)==5 and all(v is True for v in access.values()), 'Attachment permission gate did not pass')
    request = Request('https://harmat22.hu/sales/?view=mailbox&account=julia&mail_preview=2',headers={'User-Agent':'HarmatCRMRelease/1.0'})
    with urlopen(request,timeout=16) as res:
        require('no-store' in res.headers.get('Cache-Control','').lower() and 'text/html' in res.headers.get('Content-Type','')
                and 'password' in res.read(1000000).decode('utf-8','replace').lower(), 'Anonymous request not stopped at login')
    return {'existing':existing,'access':access,'real_mime_verified':fixtures,'public_login_only':True}


def deploy(r):
    r.directory(DIR)
    r.directory(Q['PRIVATE'],private=True)
    forward = shlex.quote(Q['SALES_SIEVE'])
    forwarding = r.run('sha256sum -- '+forward)
    original, candidate, meta = {}, {}, {}
    for name in HELPERS+EXISTING:
        rel = 'server-config/maintenance/'+name if name==READER else REL+'/'+name
        candidate[name] = norm((ROOT/rel).read_bytes())
        path = PATHS[name]
        if name in HELPERS:
            require(Q['missing'](r,path), 'Attachment helper already installed')
        else:
            original[name] = r.read(path,private=name==READER)
            before = norm(subprocess.check_output(['git','show','98cb8c6:'+rel],cwd=ROOT))
            require(norm(original[name])==before,'Unreviewed production changes: '+name)
            info = r.info(path)
            meta[name] = (stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid)
    key = uuid.uuid4().hex[:8]
    backup = H['BACKUPS']+'/mailbox-attachments-20261211-'+time.strftime('%H%M%SZ',time.gmtime())+'-'+key
    r.mkdir(backup)
    for name,data in original.items():
        r.write_new(backup+'/'+name,data)
    receipt = {'original':{n:digest(b) for n,b in original.items()},'updated':{n:digest(b) for n,b in candidate.items()},
               'metadata':meta,'sales_forwarding':forwarding.split()[0]}
    r.write_new(backup+'/release.json',(json.dumps(receipt,indent=2)+'\n').encode())
    print('BACKUP='+backup,flush=True)
    stages, active = {}, []
    try:
        for i,name in enumerate(HELPERS+EXISTING):
            folder = Q['PRIVATE'] if name==READER else DIR
            stage = folder+'/.mail-attach-'+key+'-'+str(i)+Path(name).suffix
            stages[name] = stage
            r.write_new(stage,candidate[name])
            if name.endswith('.php'):
                r.lint(stage)
            r.stage_metadata(stage,meta.get(name,meta['sales-mailbox.php']))
        reader_fixture(r,stages[READER])
        for name in HELPERS+EXISTING:
            target = PATHS[name]
            if name in original:
                require(r.read(target,private=name==READER)==original[name],'Live source changed before activation')
                r.sftp.posix_rename(stages[name],target)
            else:
                r.sftp.rename(stages[name],target)
            active.append(name)
        checks = web_checks(r)
        require(all(r.read(PATHS[n],private=n==READER)==data for n,data in candidate.items()),'Activation readback mismatch')
        require(r.run('sha256sum -- '+forward)==forwarding,'Sales forwarding changed')
        print(json.dumps({'status':'deployed','fixture':True,'forwarding_unchanged':True,**checks}))
    except Exception:
        for i,name in enumerate(reversed(active)):
            path = PATHS[name]
            require(r.read(path,private=name==READER)==candidate[name],'File changed after release; manual recovery needed')
            if name in original:
                folder = Q['PRIVATE'] if name==READER else DIR
                revert = folder+'/.mail-attach-'+key+'-revert-'+str(i)+Path(name).suffix
                require(r.read(backup+'/'+name,private=True)==original[name],'Backup changed')
                r.write_new(revert,original[name])
                if name.endswith('.php'):
                    r.lint(revert)
                r.stage_metadata(revert,meta[name])
                require(r.read(path,private=name==READER)==candidate[name],'File changed during rollback')
                r.sftp.posix_rename(revert,path)
            else:
                r.remove_owned(path,candidate[name])
        print('ROLLED_BACK='+backup,flush=True)
        raise
    finally:
        for name,stage in stages.items():
            r.remove_owned(stage,candidate[name])


if __name__ == '__main__':
    r = H['Remote']()
    locked = False
    try:
        r.mkdir(Q['LOCK'])
        locked = True
        deploy(r)
    finally:
        try:
            if locked:
                r.rmdir(Q['LOCK'])
        finally:
            r.close()
