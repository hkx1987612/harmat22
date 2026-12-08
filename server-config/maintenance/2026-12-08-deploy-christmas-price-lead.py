"""Release the price-led homepage offer after a source-only backup."""
import argparse
from pathlib import Path
import runpy
import subprocess

from lxml import html


HERE = Path(__file__).resolve().parent
R = runpy.run_path(str(HERE / '2026-12-08-remove-christmas-qa-plans.py'))
QA, B, H, N, ROOT, MODULE, SITE, PLANS, one, require = (
    R[key] for key in ('QA', 'B', 'H', 'N', 'ROOT', 'MODULE', 'SITE', 'PLANS', 'one', 'require')
)
PREFIX = H.BACKUPS + '/christmas-price-lead-20261208-'


def visible(node):
    return ' '.join(node.text_content().split())


def validate(pages, price_led):
    homepage = html.fromstring(pages['/'].decode('utf-8'))
    R['home'](homepage, with_plans=False)
    promo = one(homepage, 'harmat-christmas-offer')
    intro, = promo.xpath('./div[contains(concat(" ",normalize-space(@class)," ")," hco-intro ")]')
    heading = one(intro, 'hco-title')
    qa = one(homepage, 'hco-question-answer')
    if price_led:
        require('bruttó 1 050 000 Ft/m²' in visible(heading)
                and '105 万福林/㎡' in heading[0].get('data-hco-zh', '')
                and '60 228 000 Ft' in visible(intro)
                and '1,1 millió Ft/m² alatt' in visible(qa)
                and '57,36 m²-es értékesítési terület' in visible(qa)
                and not qa.xpath('.//form|.//input|.//iframe'), 'Featured copy is not ready')
    else:
        require(visible(heading) == 'Karácsonyi lakásajánlat', 'Previous banner is not the expected version')
        one(qa, 'hco-qa-title')
    for code in PLANS:
        card, = promo.xpath('.//*[@data-unit=$code]', code=code)
        link, = qa.xpath('.//article[@data-plan=$code]//a', code=code)
        route = f'/property/{code.lower()}/'
        require(card.get('data-status') == 'current' and link.get('href') == SITE + route
                and (not price_led or code in visible(link)), 'Check availability and link: ' + code)
        detail_doc = html.fromstring(pages[route].decode('utf-8'))
        detail = one(detail_doc, 'harmat-christmas-detail')
        for node in (card, detail):
            for kind, expected in [('offer-total', '60 228 000 Ft'), ('offer-unit', '1 050 000 Ft/m²')]:
                value, = node.xpath('.//*[@data-hco-price=$kind]/dd', kind=kind)
                require(visible(value) == expected, 'Unexpected price or sales area: ' + code)


def proof(old, new, rollback):
    validate(old, price_led=rollback)
    validate(new, price_led=not rollback)
    for route in old:
        source = (old[route].decode('utf-8'), new[route].decode('utf-8'))
        a, b = (N.D.Page(blob) for blob in source)
        x, y = (html.fromstring(blob) for blob in source)
        require(a.form and a.form == b.form and a.seo == b.seo and a.canonical == b.canonical,
                'Native form or SEO differs: ' + route)
        for ident in ('masthead', 'colophon', 'h22-offer-modal', 'harmat-internal-language', 'hco-style', 'hco-script'):
            require([B['clean'](node) for node in x.xpath('//*[@id=$id]', id=ident)]
                    == [B['clean'](node) for node in y.xpath('//*[@id=$id]', id=ident)],
                    'Unrelated resource differs: ' + route + ' #' + ident)
        if route == '/':
            for doc in (x, y):
                promo = one(doc, 'harmat-christmas-offer')
                intro, = promo.xpath('./div[contains(concat(" ",normalize-space(@class)," ")," hco-intro ")]')
                intro.drop_tree()
                one(doc, 'hco-question-answer').drop_tree()
        if route == '/lakaskereso/':
            require(B['cards'](old[route]) == B['cards'](new[route]), 'Ordinary apartment search cards changed')
        else:
            ident = 'content' if route.startswith('/property/') else 'main'
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Unrelated page content differs: ' + route)
    if not rollback:
        subprocess.run(['python', str(HERE / '2026-12-07-check-christmas-qa-browser.py'), '--price-led'],
                       cwd=ROOT, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    previous = subprocess.check_output(['git', 'show', 'daee5f8:' + MODULE], cwd=ROOT)
    candidate = B['norm']((ROOT / MODULE).read_bytes())
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    subprocess.run(['php', str(HERE / '2026-12-07-test-christmas-offer.php'), MODULE, '--without-qa-plans', '--price-led'],
                   cwd=ROOT, check=True)
    if args.deploy or args.rollback:
        QA['operate'](previous, candidate, args.rollback, prefix=PREFIX,
                      check_before=lambda pages: validate(pages, price_led=False), check_after=proof)
