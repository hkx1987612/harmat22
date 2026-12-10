"""Publish the approved Hungarian and matching Chinese display copy, or restore it."""
import argparse
import json
from pathlib import Path
import re
import runpy
import subprocess
import uuid

from lxml import html

HERE = Path(__file__).resolve().parent
R = runpy.run_path(str(HERE/'2026-12-10-deploy-reviewed-copy.py'))
ROOT, H, Q, OUT, require, sha, capture, page_contract = (
    R[k] for k in ('ROOT', 'H', 'Q', 'OUT', 'require', 'sha', 'capture', 'page_contract'))
BASELINE = '82a1d0b'
PREFIX = H.BACKUPS + '/hungarian-copy-20261210-'
LOCKS = (R['OLD']['LOCK'], R['LOCK'])
MU = 'wp-mu-plugins/'
PUBLIC = 'wp-plugins/harmat-lakaskereso-redesign/harmat-lakaskereso-redesign.php'
REVIEWED, CONTROLLER = MU+R['REVIEWED'], MU+R['PHP']
PATHS = (MU+'zz-harmat-home-christmas-offer.php', MU+'harmat-migrated-snippets.php', PUBLIC,
         MU+'zz-harmat-construction-progress-video.php', MU+'zz-harmat-construction-updates.php', REVIEWED, CONTROLLER)
PROTECTED = (MU+'zz-harmat-public-payment-copy.php', MU+'004-harmat-lakaskereso-comfort.php',
             MU+R['BOOT'], MU+R['ASSET']+'runtime.js', MU+R['ASSET']+'patterns.js', MU+R['ASSET']+'zh-Hans.json')
JOURNAL_OLD = ('Helyszíni felvételek a falak, pillérek és födémek építéséről, majd egy rövid körkép a '
               'bemutatóterem burkolatmintáiról és fürdőszobai kiállítási darabjairól.')
JOURNAL_NEW = ('A videó a falak, pillérek és födémek építését mutatja be. A végén a bemutatóterem '
               'burkolatmintái és fürdőszobai mintadarabjai láthatók.')


def remote_path(path):
    prefix, filename = path.split('/', 1)
    return H.LIVE + '/wp-content/' + {'wp-mu-plugins': 'mu-plugins', 'wp-plugins': 'plugins'}[prefix] + '/' + filename


def local(path):
    return (ROOT/path).read_bytes().replace(b'\r\n', b'\n')


def previous_revision(path):
    return subprocess.check_output(['git', 'show', BASELINE+':'+path], cwd=ROOT)


def journal_media(source):
    doc = html.fromstring(source)
    attributes = ('data-hcu-video', 'data-hcu-poster', 'datetime', 'data-hcu-sound')
    return tuple(tuple(doc.xpath('//main//@'+name)) for name in attributes)


def price_filter_data(source):
    doc = html.fromstring(source)
    return [dict(card.attrib) for card in doc.xpath('//article[@data-card and @data-query]')]


def verify_pages(before, after, forward, asset):
    for route, data in after.items():
        left, right = before[route], data
        if route == '/epitesi-naplo/':
            old_summary, new_summary = (JOURNAL_OLD, JOURNAL_NEW) if forward else (JOURNAL_NEW, JOURNAL_OLD)
            require(old_summary in left and new_summary in right, 'Journal copy not found before/after')
            require(journal_media(left) == journal_media(right), 'Journal dates, audio or media references changed')
            right = right.replace(new_summary, old_summary)
        require(page_contract(left) == page_contract(right), 'Protected form, price, media or SEO differs: ' + route)
        require('reviewed-copy.js?ver='+sha(asset)[:16] in data, 'Cached or unexpected language assets: '+route)
        if route == '/lakaskereso/':
            old_cards, new_cards = price_filter_data(left), price_filter_data(right)
            require(len(old_cards) == 124 and old_cards == new_cards, 'Apartment data or filter semantics changed')
    get, _ = Q.get('https://harmat22.hu/wp-content/mu-plugins/'+R['REVIEWED']+'?ver='+sha(asset)[:16])
    require(get == asset, 'Served language asset bytes differ')


def lints():
    for name in PATHS:
        command = ['php', '-l'] if name.endswith('.php') else ['node', '--check']
        subprocess.run([*command, name], cwd=ROOT, check=True)
    for fixture, target, flags in (
        ('2026-12-07-test-christmas-offer.php', PATHS[0], ['--without-qa-plans', '--price-led', '--click-stats']),
        ('2026-11-27-test-narrated-journal.php', PATHS[4], ['2026-12-05-harmat-home-structure-51s-hu']),
        ('2026-11-28-test-home-construction-short.php', PATHS[4], ['2026-12-05-harmat-home-structure-51s-hu']),
        ('2026-10-17-test-internal-language-scope.php', CONTROLLER, ['public']),
    ):
        subprocess.run(['php', str(HERE/fixture), target, *flags], cwd=ROOT, check=True)
    require(sha(local(REVIEWED)).encode() in local(CONTROLLER), 'Unpinned language asset')


def restore(r, previous, files, meta):
    for path in reversed(PATHS):
        target = remote_path(path)
        current = r.read(target)
        require(current in (previous[path], files[path]), 'Refusing to overwrite an unrelated live edit: ' + path)
        if current == files[path]:
            Q.replace(r, target, current, previous[path], meta[path])
    r.purge()


def deploy(r, backup):
    observations = json.loads((OUT/'hu-local-browser.json').read_text(encoding='utf-8'))
    require(len(observations) == 2*len(R['ROUTES']) and all(row['pass'] for row in observations), 'Local bilingual test required')
    previous, files, meta = {}, {}, {}
    for path in PATHS:
        current = r.read(remote_path(path))
        previous[path] = current
        files[path] = R['OLD']['B']['raw_patch'](current, previous_revision(path), local(path))
        meta[path] = Q.metadata(r, remote_path(path), current)
    protected = {path: sha(r.read(remote_path(path))) for path in PROTECTED}
    before = capture()
    r.mkdir(backup)
    for i, path in enumerate(PATHS):
        for label, blob in (('original', previous[path]), ('candidate', files[path])):
            dest = f'{backup}/{label}-{i}'
            r.write_new(dest, blob)
            require(r.read(dest, private=True) == blob, 'Backup verification failed: ' + path)
            if label == 'candidate' and path.endswith('.php'):
                r.lint(dest)
    record = {'paths': PATHS, 'backup': backup, 'metadata': meta, 'protected_sha256': protected,
              'original_sha256': {path: sha(previous[path]) for path in PATHS},
              'candidate_sha256': {path: sha(files[path]) for path in PATHS}}
    r.write_new(backup+'/manifest.json', json.dumps(record, indent=2).encode())
    print('BACKUP_VERIFIED ' + backup, flush=True)
    try:
        for path in PATHS:
            Q.replace(r, remote_path(path), previous[path], files[path], meta[path])
        r.purge()
        verify_pages(before, capture(), True, files[REVIEWED])
        subprocess.run(['node', str(HERE/'2026-12-10-test-reviewed-copy.cjs'), '--live', '--hu-draft'], cwd=ROOT, check=True, timeout=220)
        require({path: sha(r.read(remote_path(path))) for path in PROTECTED} == protected, 'Protected live files changed')
        require(all(r.read(remote_path(path)) == files[path] for path in PATHS), 'Unexpected final file bytes')
        receipt = {'status': 'RELEASED', 'routes': len(R['ROUTES']), **record}
        (OUT/'hu-release.json').write_text(json.dumps(receipt, indent=2), encoding='utf-8')
        r.write_new(backup+'/release.json', json.dumps(receipt, indent=2).encode())
        print('RELEASED ' + backup, flush=True)
    except BaseException:
        restore(r, previous, files, meta)
        print('RESTORED_PREVIOUS_SOURCE ' + backup, flush=True)
        raise


def rollback(r, backup):
    r.directory(backup, private=True)
    record = json.loads(r.read(backup+'/manifest.json', private=True))
    require(tuple(record['paths']) == PATHS, 'Wrong rollback backup')
    previous = {path: r.read(f'{backup}/original-{i}', private=True) for i, path in enumerate(PATHS)}
    files = {path: r.read(f'{backup}/candidate-{i}', private=True) for i, path in enumerate(PATHS)}
    for path in PATHS:
        require(previous[path].replace(b'\r\n', b'\n') == previous_revision(path), 'Unexpected original source')
        require(sha(files[path]) == record['candidate_sha256'][path], 'Candidate backup mismatch')
    before = capture()
    restore(r, previous, files, record['metadata'])
    verify_pages(before, capture(), False, previous[REVIEWED])
    print('ROLLED_BACK ' + backup, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    if not args.rollback:
        lints()
    if args.deploy or args.rollback:
        backup = args.rollback or PREFIX+uuid.uuid4().hex
        require(re.fullmatch(re.escape(PREFIX)+r'[0-9a-f]{32}', backup), 'Exact rollback path required')
        r = H.Remote()
        acquired = []
        try:
            r.directory(H.BACKUPS)
            for lock in LOCKS:
                r.mkdir(lock)
                acquired.append(lock)
            (rollback if args.rollback else deploy)(r, backup)
        finally:
            try:
                for lock in reversed(acquired):
                    r.sftp.rmdir(lock)
            finally:
                r.close()
