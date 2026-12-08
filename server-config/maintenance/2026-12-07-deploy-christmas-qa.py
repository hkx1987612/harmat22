"""Replace only the reviewed Christmas homepage copy; no business-data writes."""
import argparse
import json
from pathlib import Path
import re
import runpy
import subprocess
from urllib.request import Request, urlopen
import uuid

from lxml import html


HERE = Path(__file__).resolve().parent
C = runpy.run_path(str(HERE / '2026-12-07-deploy-christmas-offer.py'))
B, H, Q, N, require, sha, one = (C[k] for k in ('B', 'H', 'Q', 'N', 'require', 'sha', 'one'))
ROOT = HERE.parents[1]
MODULE = 'wp-mu-plugins/' + C['NAME']
TARGET = C['MU'] + C['NAME']
BASE = '90636f4'
PREFIX = H.BACKUPS + '/christmas-qa-20261207-'
SITE = 'https://harmat22.hu'
PLANS = {
    'A1-1-L2': '480b966dedfff6440efa0eb81cd2cf2513c2a8dff9d41b825541bd37bf724309',
    'A1-2-L2': '8615e3ffe84e0f430a6c8dca24c72b33433ab09ca8f3c203cb213facd82665bd',
}
CARD_CODES = ['A1-F-L2', *PLANS]


def sources():
    previous = subprocess.check_output(['git', 'show', BASE + ':' + MODULE], cwd=ROOT)
    candidate = B['norm']((ROOT / MODULE).read_bytes())
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    subprocess.run(['php', str(HERE / '2026-12-07-test-christmas-offer.php'), MODULE], cwd=ROOT, check=True)
    return previous, candidate


def plan_url(code):
    return SITE + '/wp-content/uploads/2026/05/' + code + '-cn-floorplan-display.jpg'


def preflight(pages):
    home = html.fromstring(pages['/'].decode('utf-8'))
    promo = one(home, 'harmat-christmas-offer')
    require(promo.xpath('.//*[@data-unit]/@data-unit') == CARD_CODES
            and promo.xpath('.//time/@datetime') == ['2026-12-31'], 'Original promotional scope changed')
    for code, digest in PLANS.items():
        (card,) = promo.xpath('.//*[@data-unit=$code]', code=code)
        route = f'/property/{code.lower()}/'
        page = html.fromstring(pages[route].decode('utf-8'))
        detail = one(page, 'harmat-christmas-detail')
        facts = page.xpath('//dl[contains(concat(" ", normalize-space(@class), " "), " harmat-property-hero-grid ")]/div/dd/text()')
        require(card.get('data-status') == 'current'
                and 'El\u00e9rhet\u0151' in facts and '49,46 m²' in facts and '15,81 m²' in facts
                and '57,36 m²' in facts and '2 szoba' in facts, 'Stock or floor plan facts changed: ' + code)
        for node in (card, detail):
            price, = node.xpath('.//*[@data-hco-price="offer-total"]/dd')
            require(' '.join(price.text_content().split()) == '60 228 000 Ft', 'Approved price changed: ' + code)
        url = plan_url(code)
        require(page.xpath('//img[@src=$url or @data-src=$url]', url=url), 'Unconfirmed official image: ' + code)
        blob, mime = Q.get(url)
        require(mime.startswith('image/jpeg') and sha(blob) == digest, 'Preview image changed: ' + code)


def promo_without_terms(doc, active):
    promo = one(doc, 'harmat-christmas-offer')
    require(promo.xpath('.//time/@datetime') == ['2026-12-31'], 'Offer deadline differs')
    if not active:
        terms, = promo.xpath('./p[@class="hco-terms"]')
        require(not doc.xpath('//*[@id="hco-question-answer" or @id="hco-qa-style"]'), 'Unexpected prior question')
        terms.drop_tree()
        return
    qa = one(doc, 'hco-question-answer')
    one(doc, 'hco-qa-style')
    require(qa.getparent() is promo and qa.getnext().get('class') == 'hco-grid'
            and qa.xpath('.//article/@data-plan') == list(PLANS)
            and not qa.xpath('.//form|.//input|.//iframe'), 'Question placement or content differs')
    for code in PLANS:
        (plan,) = qa.xpath('.//*[@data-plan=$code]', code=code)
        (image,) = plan.xpath('.//img[not(ancestor::noscript)]')
        require((image.get('data-src') or image.get('src')) == plan_url(code)
                and plan.xpath('.//a/@href') == [plan_url(code), SITE + f'/property/{code.lower()}/']
                and ' '.join(plan.xpath('.//*[@class="qa-price"]/strong')[0].text_content().split()) == '60 228 000 Ft',
                'Visible plan or price differs: ' + code)
    qa.drop_tree()


def proof(old, new, rollback):
    for route in old:
        source = (old[route].decode('utf-8'), new[route].decode('utf-8'))
        x, y = (html.fromstring(blob) for blob in source)
        a, b = (N.D.Page(blob) for blob in source)
        require(a.form and a.form == b.form and a.seo == b.seo and a.canonical == b.canonical,
                'Native form or SEO differs: ' + route)
        for ident in ('masthead', 'colophon', 'h22-offer-modal', 'harmat-internal-language'):
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Native shell differs: ' + route + ' #' + ident)
        if route == '/':
            for ident in ('hco-style', 'hco-script'):
                require(html.tostring(one(x, ident)) == html.tostring(one(y, ident)), 'Existing promotion resource changed')
            promo_without_terms(x, rollback)
            promo_without_terms(y, not rollback)
        else:
            require(not y.xpath('//*[@id="hco-question-answer" or @id="hco-qa-style"]'), 'Question escaped homepage scope')
        if route == '/lakaskereso/':
            require(len(B['cards'](old[route])) == 124 and B['cards'](old[route]) == B['cards'](new[route]),
                    'Apartment-search inventory differs')
        else:
            ident = 'content' if route.startswith('/property/') else 'main'
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Non-question page content differs: ' + route)
    with urlopen(Request(SITE+'/', headers={'User-Agent':'Mozilla/5.0'}), timeout=20) as res:
        require('no-store' in res.headers.get('Cache-Control', '').lower()
                and (b'id="hco-question-answer"' in res.read()) == (not rollback), 'Fresh homepage no-store/visibility failed')


def operate(previous, candidate, rollback, *, prefix=PREFIX, check_before=preflight, check_after=proof):
    if rollback:
        require(re.fullmatch(re.escape(prefix) + '[0-9a-f]{32}', rollback), 'Wrong private backup path')
    backup = rollback or prefix + uuid.uuid4().hex
    remote = H.Remote()
    locked = attempted = False
    try:
        remote.directory(H.BACKUPS)
        remote.mkdir(C['LOCK'])
        locked = True
        current = remote.read(TARGET)
        if rollback:
            remote.directory(backup, private=True)
            original = remote.read(backup + '/original.php', private=True)
        else:
            original = current
        updated = B['raw_patch'](original, previous, candidate)
        have, want = (updated, original) if rollback else (original, updated)
        require(current == have, 'Live source drift; do not overwrite')
        meta = Q.metadata(remote, TARGET, have)
        old = C['pages']()
        if not rollback:
            check_before(old)
            remote.mkdir(backup)
            remote.write_new(backup + '/original.php', original)
            remote.write_new(backup + '/candidate.php', updated)
            require(remote.read(backup + '/original.php', private=True) == original, 'Backup verification failed')
            remote.lint(backup + '/candidate.php')
            print('BACKUP_VERIFIED ' + backup, flush=True)
        attempted = True
        Q.replace(remote, TARGET, have, want, meta)
        remote.purge()
        check_after(old, C['pages'](), bool(rollback))
        require(remote.read(TARGET) == want, 'Unexpected live file after verification')
        print(json.dumps({'status':'ROLLED_BACK' if rollback else 'RELEASED', 'backup':backup,
                          'sha256':sha(want), 'routes':len(old), 'native_forms_and_prices_unchanged':True}), flush=True)
    except BaseException:
        if attempted:
            current = remote.read(TARGET)
            require(current in (want, have), 'Unrelated source drift; no automatic overwrite')
            if current == want:
                Q.replace(remote, TARGET, want, have, meta)
                remote.purge()
                print('PREVIOUS_SOURCE_RESTORED ' + backup, flush=True)
        raise
    finally:
        try:
            if locked:
                remote.sftp.rmdir(C['LOCK'])
        finally:
            remote.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    baseline, new = sources()
    if args.deploy or args.rollback:
        operate(baseline, new, args.rollback)
