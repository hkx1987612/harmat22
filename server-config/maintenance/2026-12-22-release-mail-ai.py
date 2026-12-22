"""Scoped live mailbox assistant release. No mailbox reads, deliveries or API secrets in logs."""
from pathlib import Path
import argparse, json, os, re, runpy, shlex, stat, subprocess, time, uuid

HERE = Path(__file__).resolve().parent
M = runpy.run_path(str(HERE/'2026-12-22-mail-demo-release.py'))
H, Q, ROOT, DIR, WEB, SEND, UI = (M[k] for k in ('H','Q','ROOT','DIR','WEB','SEND','UI'))
require, digest, norm = (M[k] for k in ('require','digest','norm'))
BASE = '1f187103d5179fa66d79b3974d92bc08ae5e18ec'
REPLACE = ('mailbox-format.js','julia-mailbox.php','sales-mailbox.php')
ADD = ('mailbox-ai-client.js','mailbox-ai-service.php','mailbox-ai.php')
FILES = ADD + REPLACE
PREFIX = H['BACKUPS']+'/mail-ai-live-20261222-'
PRIVATE = H['LIVE'].rsplit('/',1)[0]+'/.harmat-crm-mail-ai'
KEY = PRIVATE+'/api.key'
OUT = ROOT/'outputs/2026-12-22-crm-android-v1.1.3'
APP = H['LIVE'].rsplit('/',1)[0]+'/.harmat-crm-app-releases'


def protected(remote):
    paths = [p for n,p in WEB['PATHS'].items() if n not in FILES]
    paths.extend(DIR+'/'+f for f in ('harmat-sales-manager.php','crm-app-update.php','mailbox-format.php',
                 'mailbox-uploads.php','mailbox-uploads.js','mailbox-ai-demo.php','mailbox-ai-samples.php'))
    return digest(remote.run('sha256sum -- '+' '.join(map(shlex.quote,paths))).encode())


def load(remote,path):
    require(re.fullmatch(re.escape(PREFIX)+r'\d{6}Z-[a-f0-9]{8}',path),'Invalid backup path')
    remote.directory(path,private=True)
    rec=json.loads(remote.read(path+'/before.json',private=True))
    for f in REPLACE:
        require(digest(remote.read(path+'/'+f,private=True))==rec['before'][f],'Invalid snapshot')
    return rec


def backup(remote):
    dest=OUT/'backup'
    dest.mkdir(parents=True,exist_ok=True)
    before=json.loads(remote.read(APP+'/active.json',private=True))
    require(before['version_code']==13 and before['version_name']=='1.1.2-test','App release drift')
    apk=ROOT/'outputs/2026-12-22-crm-android-v1.1.2/Harmat-CRM-Android-1.1.2.apk'
    orig=apk.read_bytes()
    require(digest(orig)==before['sha256']==remote.run('sha256sum '+shlex.quote(APP+'/13/Harmat-CRM-Android.apk')).split()[0],'APK drift')
    target=dest/apk.name
    if not target.exists():
        target.write_bytes(orig)
    require(digest(target.read_bytes())==before['sha256'],'APK backup failed')
    require(all(Q['missing'](remote,DIR+'/'+f) for f in ADD),'Helper exists')
    path=PREFIX+time.strftime('%H%M%SZ',time.gmtime())+'-'+uuid.uuid4().hex[:8]
    remote.mkdir(path)
    rec={'protected':protected(remote),'before':{},'metadata':{}}
    for f in REPLACE:
        data=remote.read(DIR+'/'+f)
        base=subprocess.check_output(['git','show',BASE+':'+WEB['source'](f)],cwd=ROOT)
        require(norm(data)==norm(base),'Live file drift: '+f)
        rec['before'][f]=digest(data)
        info=remote.info(DIR+'/'+f)
        rec['metadata'][f]=[stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid]
        remote.write_new(path+'/'+f,data)
    remote.write_new(path+'/before.json',json.dumps(rec).encode())
    require(load(remote,path)==rec,'Snapshot failed')
    print('BACKUP='+path,flush=True)


def provision(remote):
    source=ROOT/'outputs/private-mail-ai/.env.local'
    require(not source.is_symlink() and source.resolve()==source and source.is_file(),'Private mail configuration missing')
    require(subprocess.run(['git','check-ignore','-q',str(source)],cwd=ROOT).returncode==0,'Unignored key file')
    matches=re.findall(rb'(?m)^[ \t]*(?:export[ \t]+)?OPENAI_API_KEY[ \t]*=[ \t]*["\x27]?(sk-[A-Za-z0-9_-]{20,})["\x27]?[ \t]*\r?$',source.read_bytes())
    require(len(matches)==1,'Expected dedicated mail credential')
    if Q['missing'](remote,PRIVATE):
        remote.mkdir(PRIVATE)
    remote.directory(PRIVATE,private=True)
    require(remote.info(PRIVATE).st_uid==remote.info(DIR).st_uid,'Unexpected private owner')
    if Q['missing'](remote,KEY):
        remote.write_new(KEY,matches[0])
    require(remote.read(KEY,private=True)==matches[0],'Different credential already configured')
    print('PASS private mailbox credential verified in isolated directory')


def probe(remote,path):
    # This runs only the fixed, synthetic fixtures, outside the web root.
    service='mailbox-ai-service.php'
    stage=path+'/probe-'+uuid.uuid4().hex+'.php'
    source=norm((ROOT/WEB['source'](service)).read_bytes())
    remote.write_new(stage,source)
    try:
        remote.lint(stage)
        code=r'''
require_once '%s';
$fixtures=require WP_PLUGIN_DIR.'/harmat-sales-manager/mailbox-ai-samples.php';
foreach ($fixtures as $sample) {
    if (!in_array($sample['id'],['reschedule','payment','storage','plans'],true)) continue;
    $target=$sample['id']==='plans'?'hu':'zh';
    $body=implode("\n",array_column($sample['body'],$target==='zh'?1:0));
    $result=\Harmat\SalesMailbox\MailAIService::run(['body'=>$body,'subject'=>'Test','reply_to'=>'sample@example.invalid'],$sample['box'],$target);
    $out[$sample['id']]=$result;
}
echo json_encode($out,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);''' % stage
        out=json.loads(remote.run(H['WP']+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes'))
        require(set(out)=={'reschedule','payment','storage','plans'},'Missing sample')
        (OUT/'synthetic.json').write_text(json.dumps(out,ensure_ascii=False),encoding='utf-8')
        print({k:(item['state'],bool(item.get('draft'))) for k,item in out.items()},flush=True)
        require(all(item['state']=='ok' and bool(item.get('draft'))==(k in ('reschedule','payment'))
                    for k,item in out.items()),'Provider or scope test failed')
        require('16:30' in out['reschedule']['translation'] and '1 500 000' in out['payment']['translation']
                and '2 100 000' in out['storage']['translation'],'Protected facts missing')
        require('预付款' in out['payment']['translation'] and '定金' in out['payment']['translation']
                and '2027年1月14日' in out['reschedule']['translation'].replace(' ','')
                and '取消' in out['reschedule']['translation']
                and not re.search('已确认到账|已收到款|已改约',out['payment']['summary']+out['reschedule']['summary'])
                and not re.search('Értékesít|ellenőrizzék|erősítsék meg|[\u4e00-\u9fff]',out['reschedule']['draft']+out['payment']['draft'],re.I)
                and 'szellőzőakna' in out['plans']['translation'].lower(),'Sample semantics failed')
        receipt=path+'/probe-pass-'+digest(source)
        if Q['missing'](remote,receipt):
            remote.write_new(receipt,b'ok')
    finally:
        remote.remove_owned(stage,source)


def verify(remote,rec,hashes):
    require(protected(remote)==rec['protected'],'Unexpected change outside mailbox release')
    for f in FILES:
        require(digest(remote.read(DIR+'/'+f))==hashes[f],'Readback mismatch: '+f)
    SEND['STYLE']['check_web'](remote,remote.read(DIR+'/mailbox-web.css'))
    code=(HERE/'2026-12-15-test-mailbox-ui.php').read_text(encoding='utf-8').split('// START SERVER FIXTURE',1)[1]
    code=code.replace("echo json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);",
        "echo base64_encode(gzencode(json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)));")
    setup=r'''
    $ids=get_users(['role'=>'harmat_sales_manager','fields'=>'ID','number'=>1]);
    if (!$ids) throw new RuntimeException();
    wp_set_current_user((int)$ids[0]);
    $testAI=true;
    '''
    data=remote.run(H['WP']+' eval '+shlex.quote(setup+code)+' --skip-plugins --skip-themes')
    html=UI['gzip'].decompress(UI['base64'].b64decode(data,validate=True))
    subprocess.run(['node',str(HERE/'2026-12-22-test-ai-production.cjs'),'--from-stdin'],input=html,check=True,cwd=ROOT)
    require(protected(remote)==rec['protected'],'Protected file drift after verification')
    print('PASS deployed files, HU/Chinese render, access and non-delivery gates',flush=True)


def rollback(remote,path,rec,hashes):
    for f in reversed(FILES):
        target=DIR+'/'+f
        if f in ADD and Q['missing'](remote,target):
            continue
        data=remote.read(target)
        if f in REPLACE and digest(data)==rec['before'][f]:
            continue
        require(digest(data)==hashes[f],'Rollback refused for unexpected changes: '+f)
        if f in ADD:
            remote.remove_owned(target,data)
        else:
            SEND['activate'](remote,f,remote.read(path+'/'+f,private=True),hashes[f],rec['metadata'][f],uuid.uuid4().hex)
            require(digest(remote.read(target))==rec['before'][f],'Rollback mismatch')
    print('PASS reverted CRM view and controller; private credential remains isolated')


def release(remote,path,rec,action):
    receipt=path+'/active.json'
    if action!='deploy':
        hashes=json.loads(remote.read(receipt,private=True))
        require(set(hashes)==set(FILES),'Scope mismatch')
        return verify(remote,rec,hashes) if action=='verify' else rollback(remote,path,rec,hashes)
    require(all(Q['missing'](remote,DIR+'/'+f) for f in ADD),'Helper exists; nothing changed')
    require(all(digest(remote.read(DIR+'/'+f))==rec['before'][f] for f in REPLACE),'Live drift')
    data={f:norm((ROOT/WEB['source'](f)).read_bytes()) for f in FILES}
    hashes={f:digest(b) for f,b in data.items()}
    require(remote.read(path+'/probe-pass-'+hashes['mailbox-ai-service.php'],private=True)==b'ok','Run isolated API probe first')
    remote.write_new(receipt,json.dumps(hashes).encode())
    try:
        for f in FILES:
            meta=rec['metadata'].get(f,rec['metadata']['sales-mailbox.php'])
            SEND['activate'](remote,f,data[f],rec['before'].get(f),meta,uuid.uuid4().hex)
        verify(remote,rec,hashes)
    except Exception:
        rollback(remote,path,rec,hashes)
        raise


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['backup','provision','probe','deploy','verify','rollback'])
    parser.add_argument('path',nargs='?')
    args=parser.parse_args()
    client=H['Remote']()
    try:
        client.directory(DIR)
        client.mkdir(Q['LOCK'])
        try:
            if args.action=='backup':
                return backup(client)
            rec=load(client,args.path)
            require(protected(client)==rec['protected'],'Drift outside rollout')
            if args.action=='provision':
                return provision(client)
            if args.action=='probe':
                return probe(client,args.path)
            release(client,args.path,rec,args.action)
        finally:
            client.rmdir(Q['LOCK'])
    finally:
        client.close()


if __name__=='__main__':
    main()
