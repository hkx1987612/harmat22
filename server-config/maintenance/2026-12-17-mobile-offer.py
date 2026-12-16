"""Release just the shared public inquiry form and the matching CRM intake methods."""
import argparse
import json
from pathlib import Path
import re
import runpy
import shlex
import stat
import subprocess
import uuid

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
H = runpy.run_path(str(HERE / '2026-10-14-deploy-appointment-source.py'))
require, sha = H['require'], H['sha']
PREFIX = H['BACKUPS'] + '/mobile-inquiry-20261217-'
LOCK = H['BACKUPS'] + '/.mobile-inquiry.lock'
FILES = {'intake': 'wp-plugins/harmat-sales-manager/harmat-sales-manager.php',
         'modal': 'wp-mu-plugins/harmat-unified-offer-modal.php'}
TARGETS = {k: H['LIVE'] + '/wp-content/' + f[3:] for k,f in FILES.items()}
BEFORE = {'intake':'dae29d781e0ed7d41bd74c7b2bbc6664a5f9f2b2ece742e0958aa33d1a9887c8',
          'modal':'034abefcf95b0121da447be68d729012cb320e98e9c5523d7a9c274a0bb6ff8c'}
REVIEWED = {'intake':'c7271f4f95f9f1d44b87ab28bc8e710caf3099f0a8bd6b68eb243e373ca69c79',
            'modal':'80ba1707c79c01b31f25533ad3099df04853d3a33bbc4c8ab49696f26ccd0bd8'}


def hashes(data):
    return {k:sha(blob) for k,blob in data.items()}


def build(old):
    require(hashes(old) == BEFORE, 'Live code differs from reviewed baseline')
    new = {k:(ROOT / f).read_bytes().replace(b'\r\n',b'\n') for k,f in FILES.items()}
    require(hashes(new) == REVIEWED, 'Local approval snapshot changed')
    base = subprocess.check_output(['git', 'show', '78ac36a:' + FILES['intake']], cwd=ROOT)
    # The live dashboard intentionally lacks a separate traffic report. Never replace that region.
    live, expected = old['intake'], base
    for start, end in [(b'    public function submit_public_offer(', b'    private function normalize_visit_path('),
                       (b'    private function public_offer_rate_allowed(', b'    private function public_offer_request_origin_allowed(')]:
        src = base[base.index(start):base.index(end)]
        dst = new['intake'][new['intake'].index(start):new['intake'].index(end)]
        require(live.count(src) == 1, 'Unexpected live handler')
        live, expected = live.replace(src,dst,1), expected.replace(src,dst,1)
    require(expected == new['intake'], 'Unrelated CRM changes')
    return {'intake':live,'modal':new['modal']}


def snapshot(remote):
    blobs,meta = {},{}
    for k,target in TARGETS.items():
        remote.directory(target.rsplit('/',1)[0])
        blobs[k] = remote.read(target)
        info = remote.info(target)
        meta[k] = [stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid]
        require(H['safe_public_mode'](*meta[k],remote.private_group_verified), 'Untrusted public file mode')
    return blobs,meta


def backup(remote):
    old, meta = snapshot(remote)
    new = build(old)
    path = PREFIX + uuid.uuid4().hex
    remote.mkdir(path)
    for k in FILES:
        remote.write_new(path + '/' + k + '.before',old[k])
        remote.write_new(path + '/' + k + '.after',new[k])
        remote.lint(path + '/' + k + '.after')
    manifest = dict(targets=TARGETS,metadata=meta,before=hashes(old),after=hashes(new))
    remote.write_new(path+'/manifest.json',json.dumps(manifest,sort_keys=True).encode())
    readback(remote,path)
    print(json.dumps({'backup':path,'after':hashes(new)}),flush=True)


def readback(remote,path):
    require(bool(re.fullmatch(re.escape(PREFIX)+r'[a-f0-9]{32}',path)), 'Missing backup identity')
    remote.directory(path,private=True)
    m = json.loads(remote.read(path+'/manifest.json',private=True))
    require(m['targets']==TARGETS and m['before']==BEFORE,'Wrong rollback set')
    sets = []
    for key in ('before','after'):
        data = {k:remote.read(path+'/'+k+'.'+key,private=True) for k in FILES}
        require(hashes(data)==m[key], 'Failed backup validation')
        sets.append(data)
    return sets[0],sets[1],m['metadata']


def switch(remote,path,current,dest,metadata,order):
    # Stage outside the web root. Check both snapshots in one process immediately before the renames.
    changes, owned = [], {}
    try:
        for k in order:
            if current[k]==dest[k]:
                continue
            stage = path+'/staged-'+uuid.uuid4().hex+'.php'
            remote.write_new(stage,dest[k])
            owned[stage]=dest[k]
            remote.lint(stage)
            remote.stage_metadata(stage,tuple(metadata[k]))
            changes.append([TARGETS[k],sha(current[k]),stage,sha(dest[k])])
        require(snapshot(remote)==(current,metadata),'Files changed during staging')
        code = '''$ops=json_decode($argv[1],true,8,JSON_THROW_ON_ERROR);
foreach($ops as [$file,$before,$stage,$after]){
 if(is_link($file)||is_link($stage)||hash_file("sha256",$file)!==$before||hash_file("sha256",$stage)!==$after)exit(1);
 foreach(["dev","mode","uid","gid"] as $field) if(stat($file)[$field]!==stat($stage)[$field])exit(2);
}
foreach($ops as [$file,$before,$stage,$after]){
 if(hash_file("sha256",$file)!==$before||!rename($stage,$file))exit(3);
 if(function_exists("opcache_invalidate")) @opcache_invalidate($file,true);
}
echo "SWAPPED";'''
        if changes:
            require(remote.run(H['PHP']+' -r '+shlex.quote(code)+' -- '+shlex.quote(json.dumps(changes)))=='SWAPPED','No switch acknowledgement')
        require(snapshot(remote)==(dest,metadata),'Deployment readback mismatch')
        for p in TARGETS.values():
            remote.lint(p)
    finally:
        for stage,blob in owned.items():
            remote.remove_owned(stage,blob)


def restore(remote,path,old,new,meta):
    current,mode=snapshot(remote)
    require(mode==meta and all(current[k] in (old[k],new[k]) for k in FILES),'Foreign changes preserved')
    switch(remote,path,current,old,meta,reversed(FILES))
    remote.purge()
    print('ORIGINALS_RESTORED',flush=True)


def release(remote,path):
    old,new,meta=readback(remote,path)
    require(new==build(old) and snapshot(remote)==(old,meta),'Baseline changed, no release')
    try:
        switch(remote,path,old,new,meta,FILES)
        remote.purge()
        print('VERIFIED_BOTH_AND_PURGED',flush=True)
    except BaseException:
        restore(remote,path,old,new,meta)
        raise


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--backup',action='store_true')
    for action in ('deploy','verify','rollback'):
        mode.add_argument('--'+action,metavar='BACKUP')
    args=parser.parse_args()
    remote=H['Remote']()
    try:
        remote.verify_private_group()
        remote.directory(H['BACKUPS'])
        remote.mkdir(LOCK)
        try:
            if args.backup:
                backup(remote)
            elif args.deploy:
                release(remote,args.deploy)
            elif args.verify:
                _,new,meta=readback(remote,args.verify)
                require(snapshot(remote)==(new,meta),'Drift detected')
                print('MATCHES_RELEASE')
            else:
                restore(remote,args.rollback,*readback(remote,args.rollback))
        finally:
            remote.rmdir(LOCK)
    finally:
        remote.close()


if __name__ == '__main__':
    main()
