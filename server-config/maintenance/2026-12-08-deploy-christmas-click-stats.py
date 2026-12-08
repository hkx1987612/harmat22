"""Back up the live source and add the two homepage detail click counters."""
import argparse
from datetime import date
import json
from pathlib import Path
import runpy
import shlex
import subprocess

from lxml import html


HERE = Path(__file__).resolve().parent
R = runpy.run_path(str(HERE / '2026-12-08-deploy-christmas-price-lead.py'))
QA, B, H, N, ROOT, MODULE, SITE, one, require = (
    R[key] for key in ('QA', 'B', 'H', 'N', 'ROOT', 'MODULE', 'SITE', 'one', 'require')
)
PREFIX = H.BACKUPS + '/christmas-click-stats-20261208-'
ENDPOINT = SITE + '/wp-json/harmat-christmas/v1/click'
CODES = ['A1-1-L2', 'A1-2-L2']


def verify_markers(doc, active):
    scripts = doc.xpath('//*[@id="hco-click-script"]')
    if not active:
        require(not scripts and not doc.xpath('//*[@data-hco-click or @data-hco-click-endpoint]'),
                'Click counter escaped its release scope')
        return
    promo = one(doc, 'harmat-christmas-offer')
    require(len(scripts) == 1 and scripts[0].getparent().tag == 'head'
            and doc.xpath('//*[@data-hco-click-endpoint]') == [promo]
            and promo.attrib.pop('data-hco-click-endpoint') == ENDPOINT, 'Expected one homepage counter')
    links = promo.xpath('.//a[@data-hco-click]')
    require(len(links) == len(doc.xpath('//*[@data-hco-click]')) == 4
            and [link.get('data-hco-click') for link in links] == CODES * 2, 'Unexpected click target')
    for link in links:
        code = link.attrib.pop('data-hco-click')
        require(link.get('href') == SITE + f'/property/{code.lower()}/', 'Unexpected destination: ' + code)


def preflight(pages):
    R['validate'](pages, price_led=True)
    verify_markers(html.fromstring(pages['/'].decode('utf-8')), active=False)


def proof(old, new, rollback):
    R['validate'](new, price_led=True)
    for route in old:
        source = (old[route].decode('utf-8'), new[route].decode('utf-8'))
        a, b = (N.D.Page(blob) for blob in source)
        x, y = (html.fromstring(blob) for blob in source)
        require(a.form and a.form == b.form and a.seo == b.seo and a.canonical == b.canonical,
                'Original form or SEO differs: ' + route)
        for doc, active in ((x, rollback), (y, not rollback)):
            verify_markers(doc, active=active and route == '/')
        for ident in ('masthead', 'colophon', 'h22-offer-modal', 'harmat-internal-language', 'hco-style', 'hco-script', 'hco-qa-style'):
            require([B['clean'](node) for node in x.xpath('//*[@id=$id]', id=ident)]
                    == [B['clean'](node) for node in y.xpath('//*[@id=$id]', id=ident)],
                    'Unrelated resource differs: ' + route + ' #' + ident)
        if route == '/lakaskereso/':
            require(B['cards'](old[route]) == B['cards'](new[route]), 'Ordinary apartment search cards changed')
        else:
            ident = 'content' if route.startswith('/property/') else 'main'
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Unrelated page content differs: ' + route)
    if not rollback:
        raw, mime = QA['Q'].get(SITE + '/wp-json/harmat-christmas/v1')
        methods = json.loads(raw)['routes']['/harmat-christmas/v1/click']['methods']
        require('json' in mime and methods == ['POST'], 'Only the expected POST route should exist')


def read_totals(values):
    days = [date.fromisoformat(value) for value in values]
    require(all(date(2026, 12, 8) <= day <= date(2026, 12, 31) for day in days), 'Date outside counter coverage')
    php = "if (!function_exists('harmat_hco_click_totals')) { throw new RuntimeException('Counter is not installed'); }"
    php += "$out=['as_of'=>wp_date(DATE_ATOM), 'days'=>[]];"
    for day in dict.fromkeys(days):
        value = day.isoformat()
        php += f"$out['days']['{value}']=harmat_hco_click_totals('{value}');"
    php += 'echo wp_json_encode($out);'
    remote = H.Remote()
    try:
        print(json.dumps(json.loads(remote.run(H.WP + ' eval ' + shlex.quote(php)))), flush=True)
    finally:
        remote.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    mode.add_argument('--read', nargs='+', metavar='YYYY-MM-DD')
    args = parser.parse_args()
    if args.read:
        read_totals(args.read)
        raise SystemExit(0)
    previous = subprocess.check_output(['git', 'show', '175b6d7:' + MODULE], cwd=ROOT)
    candidate = B['norm']((ROOT / MODULE).read_bytes())
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    subprocess.run(['php', str(HERE / '2026-12-07-test-christmas-offer.php'), MODULE,
                    '--without-qa-plans', '--price-led', '--click-stats'], cwd=ROOT, check=True)
    if args.deploy or args.rollback:
        QA['operate'](previous, candidate, args.rollback, prefix=PREFIX, check_before=preflight, check_after=proof)
