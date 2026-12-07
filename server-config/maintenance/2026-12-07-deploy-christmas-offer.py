"""Publish the approved, read-only Christmas offer on the homepage only."""
import argparse
import errno
import json
from pathlib import Path
import re
import runpy
import shlex
import subprocess
import uuid

from urllib.request import Request, urlopen
from lxml import html

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = runpy.run_path(str(HERE / '2026-11-28-deploy-home-construction.py'))
B, H, Q, N, require, sha = (BASE[k] for k in ('B', 'H', 'Q', 'N', 'require', 'sha'))
MU = H.LIVE + '/wp-content/mu-plugins/'
NAME = 'zz-harmat-home-christmas-offer.php'
ART = 'harmat-home-christmas-offer/garland.webp'
PREFIX = H.BACKUPS + '/christmas-offer-20261207-'
LOCK = BASE['LOCK']
PROTECTED = ('zz-harmat-home-family.php', 'zz-harmat-home-apartment-rotation.php',
             'zz-harmat-construction-updates.php', 'harmat-homepage-nocache.php')
ROWS = {
    'A1-F-L2': ('77 940 450 Ft', '70 696 831 Ft', '7 243 619 Ft'),
    'A1-1-L2': ('70 995 750 Ft', '60 228 000 Ft', '10 767 750 Ft'),
    'A1-2-L2': ('72 143 400 Ft', '60 228 000 Ft', '11 915 400 Ft'),
    'A2-F-L2': ('74 585 700 Ft', '68 185 000 Ft', '6 400 700 Ft'),
    'A2-1-L2': ('72 143 400 Ft', '60 228 000 Ft', '11 915 400 Ft'),
    'A2-2-L2': ('73 290 000 Ft', '60 228 000 Ft', '13 062 000 Ft'),
}
ROUTES = (*B['ROUTES'], *('/property/'+unit.lower()+'/' for unit in ROWS))


def bundle():
    plugin = ROOT / 'wp-mu-plugins' / NAME
    subprocess.run(['php', '-l', str(plugin)], check=True)
    subprocess.run(['php', str(HERE / '2026-12-07-test-christmas-offer.php'), str(plugin)], check=True)
    art = (ROOT / 'wp-mu-plugins' / ART).read_bytes()
    require(len(art) < 400000 and art[:4] == b'RIFF' and art[8:12] == b'WEBP', 'Invalid release artwork')
    return plugin.read_bytes().replace(b'\r\n', b'\n'), art


def pages():
    captured = {}
    for route in ROUTES:
        body, mime = Q.get('https://harmat22.hu'+route)
        require('text/html' in mime and not re.search(rb'Fatal error:|Parse error:|critical error on this website', body), 'Route failed: '+route)
        captured[route] = body
    return captured


def absent(remote, path):
    try:
        remote.info(path)
    except OSError as err:
        if err.errno == errno.ENOENT:
            return True
        raise
    return False


def publish_new(remote, path, data, lint=False):
    require(absent(remote, path), 'Existing file will not be overwritten: '+Path(path).name)
    stage = path+'.'+uuid.uuid4().hex+'.stage'
    try:
        remote.write_new(stage, data)
        if lint:
            remote.lint(stage)
        remote.sftp.chmod(stage, 0o644)
        remote.sftp.rename(stage, path)
        require(remote.read(path) == data, 'Published bytes differ')
    finally:
        if not absent(remote, stage):
            remote.sftp.remove(stage)


def restore(remote, candidate):
    if not absent(remote, MU+NAME):
        require(remote.read(MU+NAME) == candidate, 'Changed source preserved; do not remove')
        remote.sftp.remove(MU+NAME)
    remote.purge()


def one(doc, ident):
    return BASE['single'](doc, ident)


def promo(doc, art):
    section = one(doc, 'harmat-christmas-offer')
    require(section.xpath('.//time/@datetime') == ['2026-12-31'], 'Incorrect promotion deadline')
    items = section.xpath('.//article')
    require([a.get('data-unit') for a in items] == list(ROWS), 'Price or stock changed on one of the six units')
    images = []
    for item in items:
        unit = item.get('data-unit')
        require(item.get('data-status') == 'current'
                and ' '.join(item.xpath('.//*[@class="hco-status"]')[0].text_content().split()) == 'El\u00e9rhet\u0151',
                'Availability changed: '+unit)
        values = tuple(' '.join(item.xpath(x)[0].text_content().split()) for x in
                       ('.//del', './/*[@class="hco-offer"]'))
        require(values == ROWS[unit][:2]
                and ' '.join(item.xpath('.//*[@class="hco-saving"]')[0].text_content().split()).endswith(ROWS[unit][2])
                and item.xpath('.//a/@href') == ['https://harmat22.hu/property/'+unit.lower()+'/'],
                'Incorrect promotion details: '+unit)
        img = item.xpath('.//img[not(ancestor::noscript)]')[0]
        images.append(img.get('data-src') or img.get('src'))
    require(len(set(images)) == 6 and all(url and url.startswith('https://harmat22.hu/wp-content/uploads/') for url in images),
            'Gallery assets differ')
    for url in images:
        blob, mime = Q.get(url)
        require(mime.startswith('image/') and len(blob) > 20000, 'Gallery rendering did not load')
    blob, mime = Q.get('https://harmat22.hu/wp-content/mu-plugins/'+ART)
    require(mime.startswith('image/') and blob == art, 'Artwork does not match local release')
    require(not section.xpath('.//form|.//input'), 'Campaign must not own a form')
    section.drop_tree()


def proof(before, after, art, active):
    for route in ROUTES:
        a, b = [N.D.Page(p.decode()) for p in (before[route], after[route])]
        require(a.form and a.form == b.form and a.seo == b.seo and a.canonical == b.canonical,
                'Native forms or SEO differ: '+route)
        x, y = [html.fromstring(p.decode()) for p in (before[route], after[route])]
        for ident in ('masthead', 'colophon', 'h22-offer-modal', 'harmat-internal-language'):
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Native shell differs: '+route+' #'+ident)
        require(not x.xpath('//*[@id="harmat-christmas-offer"]'), 'Unexpected prior campaign')
        if active and route == '/':
            promo(y, art)
            for ident in ('hco-style', 'hco-script'):
                one(y, ident)
        else:
            require(not y.xpath('//*[@id="harmat-christmas-offer"]'), 'Offer appears outside approved scope')
        if route == '/lakaskereso/':
            require(len(B['cards'](before[route])) == 124 and B['cards'](before[route]) == B['cards'](after[route]),
                    'Apartment-search data changed')
        else:
            ident = 'content' if route.startswith('/property/') else 'main'
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Non-promotion content differs: '+route)
    if active:
        with urlopen(Request('https://harmat22.hu/', headers={'User-Agent':'Mozilla/5.0'}), timeout=18) as response:
            require('no-store' in response.headers.get('Cache-Control', '').lower()
                    and b'id="harmat-christmas-offer"' in response.read(), 'Homepage must not cache live promotion stock or prices')


def deploy(candidate, art, rollback):
    if rollback:
        require(re.fullmatch(re.escape(PREFIX)+'[a-f0-9]{32}', rollback), 'Invalid private backup path')
    backup = rollback or PREFIX+uuid.uuid4().hex
    remote = H.Remote()
    locked = activated = False
    try:
        remote.directory(H.BACKUPS)
        remote.directory(MU.rstrip('/'))
        remote.mkdir(LOCK)
        locked = True
        if rollback:
            remote.directory(backup, private=True)
            candidate = remote.read(backup+'/candidate.php', private=True)
            restore(remote, candidate)
            require(b'id="harmat-christmas-offer"' not in Q.get('https://harmat22.hu/')[0], 'Removed promotion still visible')
            print('ROLLED_BACK '+backup, flush=True)
            return
        require(absent(remote, MU+NAME), 'Promotion already installed; do not repeat deployment')
        before = pages()
        require(b'id="harmat-home-family"' in before['/'] and b'id="harmat-christmas-offer"' not in before['/'],
                'Homepage baseline is not the expected version')
        originals = {name:remote.read(MU+name) for name in PROTECTED}
        remote.mkdir(backup)
        for name, blob in originals.items():
            remote.write_new(backup+'/'+name, blob)
        for i, body in enumerate(before.values()):
            remote.write_new(backup+f'/page-{i}.html', body)
        remote.write_new(backup+'/candidate.php', candidate)
        remote.lint(backup+'/candidate.php')
        code = 'require '+json.dumps(backup+'/candidate.php')+'; $out=[]; foreach(harmat_hco_rows() as $key=>$row){$out[$key]=$row["status"];} echo wp_json_encode($out);'
        statuses = json.loads(remote.run(H.WP+' eval '+shlex.quote(code)))
        require(statuses == dict.fromkeys(ROWS, 'current'), 'Live source of truth did not confirm six available approved units')
        print('BACKUP_VERIFIED '+backup, flush=True)
        directory = MU+ART.rsplit('/',1)[0]
        if absent(remote, directory):
            remote.sftp.mkdir(directory, 0o755)
            remote.sftp.chmod(directory, 0o755)
        remote.directory(directory)
        if absent(remote, MU+ART):
            publish_new(remote, MU+ART, art)
        else:
            require(remote.read(MU+ART) == art, 'Existing artwork differs')
        activated = True
        publish_new(remote, MU+NAME, candidate, lint=True)
        remote.purge()
        proof(before, pages(), art, True)
        require(all(remote.read(MU+name) == blob for name,blob in originals.items()), 'Original sources changed')
        print(json.dumps({'status':'RELEASED','backup':backup,'sha256':sha(candidate),'routes':len(ROUTES),
                          'cards':6,'native_forms_unchanged':True,'crm_or_price_write':False}), flush=True)
    except BaseException:
        if activated:
            restore(remote, candidate)
            print('CAMPAIGN_REMOVED '+backup, flush=True)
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
    source, art = bundle()
    if args.deploy or args.rollback:
        deploy(source, art, args.rollback)
