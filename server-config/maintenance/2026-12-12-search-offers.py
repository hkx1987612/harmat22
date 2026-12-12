"""Release or restore only the Lakaskereso presentation and the secondary search filter."""
import argparse
import json
import re
import runpy
import shlex
import subprocess
from pathlib import Path
from lxml import html

HERE = Path(__file__).resolve().parent
D = runpy.run_path(str(HERE/'2026-12-10-deploy-hungarian-copy.py'))
H, Q, ROOT, sha, remote, require = (D[k] for k in ('H', 'Q', 'ROOT', 'sha', 'remote_path', 'require'))
OUT = ROOT/'outputs/2026-12-12-search-release'
PREFIX = H.BACKUPS + '/search-offers-20261212-'
GUARD = 'wp-mu-plugins/harmat-performance-guard.php'
PLUGIN = D['PUBLIC']
FILES = {GUARD: 'guard-', PLUGIN: ''}
PROTECTED = ['wp-mu-plugins/'+f for f in ('zz-harmat-home-christmas-offer.php','harmat-unified-offer-modal.php',
    'zz-harmat-public-offer-integrity.php','zz-harmat-public-payment-copy.php','004-harmat-lakaskereso-comfort.php',
    'harmat-internal-language/reviewed-copy.js')]
SEARCH = '/lakaskereso/'
ROUTES = [SEARCH, '/', '/property/a1-1-l2/', '/property/a1-2-l2/', '/property/a1-f-l2/', '/property/a1-2-l5/',
          '/virtualis-lakasvalaszto/', '/virtualis-lakasvalaszto-elso-utem/', '/virtualis-lakasvalaszto-a1-epulet/',
          '/elerhetosegeink/']
PRICES = {'a1-1-l2': (70995750,1237722,60228000,1050000), 'a1-2-l2': (72143400,1257730,60228000,1050000),
          'a1-f-l2': (77940450,1485995,70696831,1347890)}


def contracts(promoted):
    result = {}
    for route in ROUTES:
        content, kind = Q.get('https://harmat22.hu'+route)
        require('text/html' in kind and not re.search(rb'Fatal error:|Parse error:|critical error on this website',content),'HTTP response: '+route)
        source = content.decode('utf-8')
        contract = list(D['page_contract'](source))
        if route == SEARCH:
            doc = html.fromstring(source)
            cards = doc.xpath('//article[@data-card and @data-query]')
            require(len(cards)==124 and len(doc.xpath('//*[@data-offers-only]'))==int(promoted),'Search page revision')
            require(len(doc.xpath('//*[@data-regular-sqm]')) == (3 if promoted else 0),'Unexpected sale count')
            require(('harmat:search-offers' in source)==promoted,'Search script version')
            snapshot = []
            for card in cards:
                attrs = dict(card.attrib)
                code = attrs['data-query']
                if code in PRICES:
                    old,unit,total,rate = PRICES[code]
                    require(attrs['data-status']=='current' and attrs['data-price-hidden']=='0','Listing unavailable')
                    require((int(attrs['data-price']),int(attrs['data-sqm-price']))==((total,rate) if promoted else (old,unit)),code+' filter')
                    if promoted:
                        blocks = card.xpath('.//*[@data-regular]')
                        require(len(blocks)==1 and (int(blocks[0].get('data-regular')),int(blocks[0].get('data-regular-sqm')))==(old,unit),code+' originals')
                        attrs.update({'data-price':str(old),'data-sqm-price':str(unit)})
                snapshot.append((attrs,card.xpath('.//a/@href')))
            contract[5] = snapshot
        result[route] = sha(repr(contract).encode())
        print('CONTRACT',route,flush=True)
    return result


def cache(r):
    # The promotional page itself is never put into the regular listing transient.
    code = "if (!defined('WP_CLI') || !WP_CLI) throw new Exception(); delete_transient('harmat_lakas_redesign_markup_v17'); echo 'CLEARED';"
    require(r.run(H.WP+' eval '+shlex.quote(code)+' --skip-plugins --skip-themes')=='CLEARED','Listing cache')
    r.purge()


def restore(r, old, new, meta):
    for p in reversed(FILES):
        actual = r.read(remote(p))
        require(actual in (new[p],old[p]), 'Concurrent edit; manual recovery required')
        if actual==new[p]:
            Q.replace(r,remote(p),actual,old[p],meta[p])
    cache(r)
    print('RESTORED',flush=True)


def release(r, directory, rollback):
    r.directory(directory,private=True)
    old = {p:r.read(directory+'/'+prefix+'original.php',private=True) for p,prefix in FILES.items()}
    for p in FILES:
        baseline = subprocess.check_output(['git','show','2be0d6f:'+p],cwd=ROOT)
        require(old[p].replace(b'\r\n',b'\n')==baseline,'Unverified original')
    if rollback:
        receipt = json.loads(r.read(directory+'/manifest.json',private=True))
        new = {p:r.read(directory+'/'+prefix+'candidate.php',private=True) for p,prefix in FILES.items()}
        require({p:sha(new[p]) for p in FILES}==receipt['new'],'Backup hash mismatch')
        restore(r,old,new,receipt['metadata'])
        return
    for name in ('stage','stage-short'):
        checks = json.loads((OUT/(name+'.json')).read_text(encoding='utf-8'))
        require(len(checks)==(36 if name=='stage' else 4) and all(c['available70']==19 for c in checks if c['route']==SEARCH),'Preflight required')
    new,meta = {},{}
    for p,prefix in FILES.items():
        meta[p] = Q.metadata(r,remote(p),old[p])
        candidate = D['local'](p)
        if p==GUARD:
            def protected(source):
                return re.sub(rb'<script id="harmat-lakaskereso-search-patch">.*?</script>',b'',source,flags=re.S)
            require(protected(candidate)==protected(old[p].replace(b'\r\n',b'\n')),'Non-search guard change')
        new[p] = D['R']['OLD']['B']['raw_patch'](old[p],old[p].replace(b'\r\n',b'\n'),candidate)
        name = directory+'/'+prefix+'candidate.php'
        r.write_new(name,new[p])
        require(r.read(name,private=True)==new[p],'Candidate readback')
        r.lint(name)
    protected_hashes = {p:sha(r.read(remote(p))) for p in PROTECTED}
    before = contracts(False)
    record = dict(backup=directory,metadata=meta,old={p:sha(old[p]) for p in FILES},new={p:sha(new[p]) for p in FILES},
                  protected=protected_hashes,contracts=before)
    raw = json.dumps(record,indent=2).encode()
    r.write_new(directory+'/manifest.json',raw)
    require(r.read(directory+'/manifest.json',private=True)==raw,'Manifest readback')
    OUT.mkdir(exist_ok=True,parents=True)
    (OUT/'manifest.json').write_bytes(raw)
    print('VERIFIED_BACKUP_AND_CONTRACTS',flush=True)
    try:
        for p in FILES:
            Q.replace(r,remote(p),old[p],new[p],meta[p])
        cache(r)
        print('FILES_PUBLISHED_AND_CACHE_CLEARED',flush=True)
        after = contracts(True)
        require(before==after,'Unexpected contract change: '+str([k for k in before if before[k]!=after[k]]))
        require(all(sha(r.read(remote(p)))==s for p,s in protected_hashes.items()),'Protected source change')
        require(all(r.read(remote(p))==new[p] for p in FILES),'Unexpected final bytes')
        (OUT/'release.json').write_bytes(raw)
        print('RELEASED',flush=True)
    except BaseException:
        restore(r,old,new,meta)
        raise


if __name__=='__main__':
    args = argparse.ArgumentParser()
    args.add_argument('action',choices=['deploy','rollback'])
    args.add_argument('backup')
    p = args.parse_args()
    require(re.fullmatch(re.escape(PREFIX)+r'[0-9a-f]{32}',p.backup),'Expected dedicated backup')
    r = H.Remote()
    locks = []
    try:
        for lock in D['LOCKS']:
            r.mkdir(lock)
            locks.append(lock)
        release(r,p.backup,p.action=='rollback')
    finally:
        try:
            for lock in reversed(locks): r.sftp.rmdir(lock)
        finally:
            r.close()
