"""Release or restore only the reviewed Chinese display assets."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import runpy
import subprocess
import uuid

from lxml import html

HERE = Path(__file__).resolve().parent
OLD = runpy.run_path(str(HERE / '2026-12-07-deploy-christmas-offer.py'))
ROOT, H, Q, N, MU, require, absent, publish_new = (
    OLD[k] for k in ('ROOT', 'H', 'Q', 'N', 'MU', 'require', 'absent', 'publish_new'))
OUT = ROOT / 'outputs/2026-12-10-zh-copy-release'
ASSET = 'harmat-internal-language/'
PHP = 'zz-harmat-internal-language.php'
BOOT = ASSET + 'bootstrap.js'
REVIEWED = ASSET + 'reviewed-copy.js'
BASELINE = '489c69fd9fe1'
PREFIX = H.BACKUPS + '/reviewed-zh-copy-20261210-'
LOCK = H.BACKUPS + '/.reviewed-zh-copy.lock'
PROTECTED = (ASSET+'runtime.js', ASSET+'patterns.js', ASSET+'zh-Hans.json', ASSET+'runtime.css',
             'zz-harmat-home-christmas-offer.php', 'zz-harmat-construction-updates.php',
             'zz-harmat-public-payment-copy.php', '004-harmat-lakaskereso-comfort.php')
ROUTES = ('/', '/lakaskereso/', '/property/a1-f-l2/', '/property/a1-1-l2/', '/property/a1-2-l2/',
          '/property/a1-2-l5/', '/property/a1-1-l3/', '/epitesi-naplo/', '/finanszirozas/', '/harmat-lakopark/',
          '/virtualis-lakasvalaszto/', '/elerhetosegeink/')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def sources():
    files = {name: (ROOT/'wp-mu-plugins'/name).read_bytes().replace(b'\r\n', b'\n') for name in (PHP, BOOT, REVIEWED)}
    for name in (BOOT, REVIEWED):
        require(sha(files[name]).encode() in files[PHP], 'Unpinned language asset ' + name)
    return files


def baseline(name):
    return subprocess.check_output(['git', 'show', BASELINE + ':wp-mu-plugins/' + name], cwd=ROOT)


def capture():
    pages = {}
    for route in ROUTES:
        data, content_type = Q.get('https://harmat22.hu'+route)
        require('text/html' in content_type and not re.search(rb'Fatal error:|Parse error:|critical error on this website', data), route)
        pages[route] = data.decode('utf-8')
    return pages


def page_contract(source):
    doc = html.fromstring(source)
    page = N.D.Page(source)
    require(page.form, 'Native form missing')
    clean = lambda item: html.tostring(item, encoding='unicode', with_tail=False)
    facts = lambda nodes: [' '.join(node.text_content().split()) for node in nodes]
    sections = ['harmat-public-payment-copy', 'harmat-christmas-offer', 'harmat-christmas-detail']
    return (page.form, page.seo, page.canonical, doc.get('lang'),
            [clean(node) for section in sections for node in doc.xpath('//*[@id=$id]', id=section)],
            [(node.get('data-query'), node.get('data-price'), node.get('data-status'), node.get('data-rooms'))
             for node in doc.xpath('//article[@data-card and @data-query]')],
            facts(doc.xpath('//article[@data-card]//div[contains(@class,"hm-lakas-price")]')),
            [href for href in doc.xpath('//a/@href') if re.search(r'\.pdf(?:[?#]|$)', href, re.I)],
            doc.xpath('//*[starts-with(@id,"hcu-")]//video/@src|//*[starts-with(@id,"hcu-")]//source/@src'))


def verify_pages(before, after, active, files):
    for route, data in after.items():
        require(page_contract(before[route]) == page_contract(data), 'Protected form, price, media or SEO differs: ' + route)
        mark = 'id="harmat-reviewed-chinese-copy-js"'
        require(data.count(mark) == int(active), 'Wrong reviewed-script marker on ' + route)
        if active:
            require('reviewed-copy.js?ver='+sha(files[REVIEWED])[:16] in data, 'Cached or unexpected release: ' + route)
    if active:
        for name in (BOOT, REVIEWED):
            data, _ = Q.get('https://harmat22.hu/wp-content/mu-plugins/' + name + '?ver=' + sha(files[name])[:16])
            require(data == files[name], 'Served bytes differ: ' + name)


def run_lints():
    subprocess.run(['php', '-l', str(ROOT/'wp-mu-plugins'/PHP)], cwd=ROOT, check=True)
    subprocess.run(['php', str(HERE/'2026-10-17-test-internal-language-scope.php'), str(ROOT/'wp-mu-plugins'/PHP), 'public'], cwd=ROOT, check=True)
    for name in (BOOT, REVIEWED):
        subprocess.run(['node', '--check', str(ROOT/'wp-mu-plugins'/name)], cwd=ROOT, check=True)


def deploy(files):
    scan = json.loads((OUT/'site-scan/manifest.json').read_text(encoding='utf-8'))
    browser = json.loads((OUT/'local-browser.json').read_text(encoding='utf-8'))
    require(len(scan) == 145 and all(row['status'] == 200 for row in scan), 'Whole-site scan incomplete')
    require(len(browser) == 2*len(ROUTES) and all(row['pass'] for row in browser), 'Local browser preflight incomplete')
    backup = PREFIX + uuid.uuid4().hex
    previous = {name: baseline(name) for name in (PHP, BOOT)}
    r = H.Remote()
    locked = False
    touched = False
    try:
        r.directory(H.BACKUPS)
        r.mkdir(LOCK)
        locked = True
        require(absent(r, MU+REVIEWED), 'Reviewed asset already exists; preserve live edits')
        meta = {name: Q.metadata(r, MU+name, previous[name]) for name in previous}
        pinned = {name: sha(r.read(MU+name)) for name in PROTECTED}
        require(all(pinned[name].encode() in files[PHP] for name in PROTECTED if name.startswith(ASSET)), 'Live runtime asset drift')
        before = capture()
        r.mkdir(backup)
        for index, name in enumerate(previous):
            dest = backup + '/original-' + str(index)
            r.write_new(dest, previous[name]); require(r.read(dest, private=True) == previous[name], 'Verified original required')
        for index, name in enumerate(files):
            dest = backup + '/release-' + str(index)
            r.write_new(dest, files[name]); require(r.read(dest, private=True) == files[name], 'Verified candidate required')
            if name == PHP:
                r.lint(dest)
        record = {'original': list(previous), 'release': list(files), 'source_sha256': {name: sha(value) for name, value in files.items()},
                  'protected_sha256': pinned, 'new_file': REVIEWED, 'metadata': meta}
        r.write_new(backup+'/manifest.json', json.dumps(record, indent=2).encode())
        print('BACKUP_VERIFIED ' + backup, flush=True)
        touched = True
        publish_new(r, MU+REVIEWED, files[REVIEWED])
        Q.replace(r, MU+BOOT, previous[BOOT], files[BOOT], meta[BOOT])
        Q.replace(r, MU+PHP, previous[PHP], files[PHP], meta[PHP])
        r.purge()
        verify_pages(before, capture(), True, files)
        subprocess.run(['node', str(HERE/'2026-12-10-test-reviewed-copy.cjs'), '--live'], cwd=ROOT, check=True, timeout=220)
        require({name: sha(r.read(MU+name)) for name in PROTECTED} == pinned, 'Unrelated live source drift')
        require(all(r.read(MU+name) == data for name, data in files.items()), 'Live source drift')
        receipt = {'status': 'RELEASED', 'backup': backup, 'routes': len(ROUTES), 'sitemap': len(scan), **record}
        (OUT/'release.json').write_text(json.dumps(receipt, indent=2), encoding='utf-8')
        r.write_new(backup+'/release.json', json.dumps(receipt, indent=2).encode())
        print(json.dumps(receipt), flush=True)
    except BaseException:
        if touched:
            restore(r, previous, files, meta)
            print('RESTORED_PREVIOUS_SOURCE ' + backup, flush=True)
        raise
    finally:
        try:
            if locked:
                r.sftp.rmdir(LOCK)
        finally:
            r.close()


def restore(r, previous, files, meta):
    for name in (PHP, BOOT):
        current = r.read(MU+name)
        require(current in (previous[name], files[name]), 'Live file externally changed; refuse overwrite: ' + name)
        if current == files[name]:
            Q.replace(r, MU+name, current, previous[name], meta[name])
    if not absent(r, MU+REVIEWED):
        r.remove_owned(MU+REVIEWED, files[REVIEWED])
    r.purge()


def rollback(backup):
    require(re.fullmatch(re.escape(PREFIX) + r'[0-9a-f]{32}', backup), 'Exact backup required')
    r = H.Remote()
    locked = False
    try:
        r.directory(backup, private=True)
        r.mkdir(LOCK)
        locked = True
        m = json.loads(r.read(backup+'/manifest.json', private=True))
        require(m['original'] == [PHP, BOOT] and m['release'] == [PHP, BOOT, REVIEWED], 'Backup identity mismatch')
        previous = {name: r.read(backup+'/original-'+str(i), private=True) for i, name in enumerate(m['original'])}
        files = {name: r.read(backup+'/release-'+str(i), private=True) for i, name in enumerate(m['release'])}
        require(previous == {name: baseline(name) for name in (PHP, BOOT)}, 'Rollback source is not the verified baseline')
        before = capture()
        restore(r, previous, files, m['metadata'])
        verify_pages(before, capture(), False, files)
        print('ROLLED_BACK ' + backup, flush=True)
    finally:
        try:
            if locked:
                r.sftp.rmdir(LOCK)
        finally:
            r.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    if args.rollback:
        rollback(args.rollback)
    else:
        run_lints()
        if args.deploy:
            deploy(sources())
