"""Hide only the two floor-plan figures in the homepage Christmas question."""
import argparse
from pathlib import Path
import runpy
import subprocess

from lxml import html


HERE = Path(__file__).resolve().parent
QA = runpy.run_path(str(HERE / '2026-12-07-deploy-christmas-qa.py'))
B, H, N, ROOT, MODULE, SITE, PLANS, CARD_CODES, one, require = (
    QA[k] for k in ('B', 'H', 'N', 'ROOT', 'MODULE', 'SITE', 'PLANS', 'CARD_CODES', 'one', 'require')
)
PREFIX = H.BACKUPS + '/christmas-qa-no-plans-20261208-'


def home(doc, with_plans):
    promo = one(doc, 'harmat-christmas-offer')
    qa = one(doc, 'hco-question-answer')
    one(doc, 'hco-qa-style')
    require(promo.xpath('.//*[@data-unit]/@data-unit') == CARD_CODES
            and len(promo.xpath('.//*[@data-unit]//img[not(ancestor::noscript)]')) == 3
            and promo.xpath('.//time/@datetime') == ['2026-12-31'], 'Existing Christmas cards or deadline changed')
    require(qa.getparent() is promo and qa.xpath('.//article/@data-plan') == list(PLANS),
            'Unexpected question card scope')
    for code in PLANS:
        card, = qa.xpath('.//article[@data-plan=$code]', code=code)
        detail = SITE + '/property/' + code.lower() + '/'
        figure = card.xpath('./figure')
        links = [QA['plan_url'](code), detail] if with_plans else [detail]
        price, = card.xpath('./p[@class="qa-price"]/strong')
        require(card.xpath('.//a/@href') == links and ' '.join(price.text_content().split()) == '60 228 000 Ft',
                'Unexpected price or link: ' + code)
        require(len(figure) == int(with_plans)
                and len(card.xpath('.//img[not(ancestor::noscript)]')) == int(with_plans)
                and len(card.xpath('.//*[@data-plan-full]')) == int(with_plans), 'Unexpected figure state: ' + code)
        if with_plans:
            figure[0].drop_tree()


def preflight(pages):
    home(html.fromstring(pages['/'].decode('utf-8')), with_plans=True)


def proof(old, new, rollback):
    for route in old:
        source = (old[route].decode('utf-8'), new[route].decode('utf-8'))
        a, b = (N.D.Page(blob) for blob in source)
        x, y = (html.fromstring(blob) for blob in source)
        require(a.form and a.form == b.form and a.seo == b.seo and a.canonical == b.canonical,
                'Native form or SEO differs: ' + route)
        for ident in ('masthead', 'colophon', 'h22-offer-modal', 'harmat-internal-language'):
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)), 'Native shell differs: ' + route)
        if route == '/':
            for ident in ('hco-style', 'hco-script'):
                require(html.tostring(one(x, ident)) == html.tostring(one(y, ident)), 'Promotion resource differs')
            home(x, with_plans=not rollback)
            home(y, with_plans=bool(rollback))
        if route == '/lakaskereso/':
            require(B['cards'](old[route]) == B['cards'](new[route]), 'Ordinary apartment search cards changed')
        else:
            ident = 'content' if route.startswith('/property/') else 'main'
            require(B['clean'](one(x, ident)) == B['clean'](one(y, ident)),
                    'Content outside the removed homepage figures differs: ' + route)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--deploy', action='store_true')
    mode.add_argument('--rollback')
    args = parser.parse_args()
    previous = subprocess.check_output(['git', 'show', '4b55fe9:' + MODULE], cwd=ROOT)
    candidate = B['norm']((ROOT / MODULE).read_bytes())
    subprocess.run(['php', '-l', MODULE], cwd=ROOT, check=True)
    subprocess.run(['php', str(HERE / '2026-12-07-test-christmas-offer.php'), MODULE, '--without-qa-plans'],
                   cwd=ROOT, check=True)
    if args.deploy or args.rollback:
        QA['operate'](previous, candidate, args.rollback, prefix=PREFIX, check_before=preflight, check_after=proof)
