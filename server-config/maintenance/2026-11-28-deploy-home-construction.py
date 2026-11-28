"""Release the existing November 27 journal recording on the homepage only."""
import argparse
import json
from pathlib import Path
import re
import runpy
import subprocess
import uuid

from lxml import html

HERE = Path(__file__).resolve().parent
BASE = runpy.run_path(str(HERE / '2026-11-22-deploy-site-maintenance.py'))
B, H, Q, N = (BASE[key] for key in ('B', 'H', 'Q', 'N'))
require, sha, norm = (BASE[key] for key in ('require', 'sha', 'norm'))
ROOT = HERE.parents[1]
MODULE = 'wp-mu-plugins/zz-harmat-construction-updates.php'
TARGET = H.LIVE + '/wp-content/mu-plugins/' + Path(MODULE).name
PREFIX = H.BACKUPS + '/home-construction-20261128-'
LOCK = H.BACKUPS + '/.home-family.lock'
MEDIA = 'https://harmat22.hu/wp-content/uploads/2026/10/construction-updates/'
RECORDS = {
    False: ('2026-10-30', '2026-10-30-harmat-site'),
    True: ('2026-11-27', '2026-11-27-harmat-epitkezes-hu'),
}


def bundle():
    previous = subprocess.check_output(['git', 'show', '30e3b85:' + MODULE], cwd=ROOT)
    candidate = norm((ROOT / MODULE).read_bytes())
    require(sha(candidate) == 'fe6dbcc382cd2ef5083c24202ee07d11dffaf73519558b4725b1be1277097455',
            'Candidate differs from the reviewed source')
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    subprocess.run(['php', str(HERE / '2026-11-27-test-narrated-journal.php'), MODULE], cwd=ROOT, check=True)
    return previous, candidate


def single(doc, ident):
    nodes = doc.xpath('//*[@id=$ident]', ident=ident)
    require(len(nodes) == 1, 'Missing or duplicate #' + ident)
    return nodes[0]


def home_teaser(doc, active):
    date, file = RECORDS[active]
    teaser = single(doc, 'hhf-epitesi-naplo')
    require(teaser.xpath('.//time/@datetime') == [date]
            and teaser.xpath('.//*[@data-hcu-player]/@data-hcu-video') == [MEDIA + file + '.mp4']
            and teaser.xpath('.//*[@data-hcu-player]/@data-hcu-poster') == [MEDIA + file + '.jpg']
            and teaser.xpath('.//a[contains(@href,"/epitesi-naplo/#")]/@href') == [
                'https://harmat22.hu/epitesi-naplo/#construction-' + date]
            and not teaser.xpath('.//video|.//source|.//iframe'), 'Unexpected homepage video or eager loading')
    if active:
        require(teaser.xpath('.//time/@data-hcu-hu')[0].startswith('K\u00f6zz\u00e9t\u00e9ve: '),
                'Homepage date must be identified as publication')
    return teaser


def proof(before, after, active, teaser=home_teaser):
    journal = 'construction-' + RECORDS[True][0]
    for route, old in before.items():
        a, b = (N.D.Page(page.decode()) for page in (old, after[route]))
        require(a.form and a.form == b.form and a.seo == b.seo and a.canonical == b.canonical,
                'Native form or metadata changed: ' + route)
        x, y = (html.fromstring(page.decode()) for page in (old, after[route]))
        for ident in ('masthead', 'colophon', 'h22-offer-modal', 'harmat-internal-language'):
            require(B['clean'](single(x, ident)) == B['clean'](single(y, ident)),
                    'Native shell changed: ' + route + ' #' + ident)
        if route == '/':
            teaser(x, not active).drop_tree()
            teaser(y, active).drop_tree()
        elif route == '/epitesi-naplo/':
            single(x, journal)
            single(y, journal)
        ident = 'content' if route.startswith('/property/') else 'main'
        require(B['clean'](single(x, ident)) == B['clean'](single(y, ident)),
                'Non-owned content changed: ' + route)
    return {'routes': len(before), 'native_forms_metadata_and_other_content_unchanged': True}


def operate(previous, candidate, rollback, *, prefix=PREFIX, teaser=home_teaser, stage_media=None):
    if rollback:
        require(re.fullmatch(re.escape(prefix) + '[a-f0-9]{32}', rollback), 'Invalid backup path')
    backup = rollback or prefix + uuid.uuid4().hex
    remote = H.Remote()
    locked = attempted = False
    try:
        remote.directory(H.BACKUPS)
        remote.mkdir(LOCK)
        locked = True
        current = remote.read(TARGET)
        if rollback:
            remote.directory(backup, private=True)
            original = remote.read(backup + '/original.php', private=True)
        else:
            original = current
        updated = B['raw_patch'](original, previous, candidate)
        have, want = (updated, original) if rollback else (original, updated)
        require(current == have, 'Live source no longer matches the reviewed state')
        metadata = Q.metadata(remote, TARGET, current)
        before = B['pages']()
        teaser(html.fromstring(before['/'].decode()), bool(rollback))
        if not rollback:
            remote.mkdir(backup)
            remote.write_new(backup + '/original.php', original)
            remote.write_new(backup + '/candidate.php', updated)
            remote.lint(backup + '/candidate.php')
            print('BACKUP_VERIFIED ' + backup, flush=True)
            if stage_media:
                stage_media(remote)
        attempted = True
        Q.replace(remote, TARGET, have, want, metadata)
        remote.purge()
        require(remote.read(TARGET) == want, 'Live source does not match replacement')
        checks = proof(before, B['pages'](), not rollback, teaser)
        print(json.dumps({'status': 'ROLLED_BACK' if rollback else 'RELEASED',
                          'backup': backup, 'sha256': sha(want), **checks}), flush=True)
    except BaseException:
        if attempted:
            current = remote.read(TARGET)
            require(current in (want, have), 'Foreign edit preserved; inspect before rollback')
            if current == want:
                Q.replace(remote, TARGET, want, have, metadata)
                remote.purge()
                print('PREVIOUS_SOURCE_RESTORED ' + backup, flush=True)
        raise
    finally:
        try:
            if locked:
                remote.sftp.rmdir(LOCK)
        finally:
            remote.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    source = bundle()
    if args.deploy or args.rollback:
        operate(*source, args.rollback)
    else:
        print('OFFLINE_PASS')
