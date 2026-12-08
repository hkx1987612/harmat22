"""Verify the live homepage in isolated Chrome contexts without form submission."""
import argparse
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


SITE = 'https://harmat22.hu/'
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'outputs/2026-12-07-christmas-qa-release'
CHROME = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
CODES = ('A1-1-L2', 'A1-2-L2')


def allow_get(route):
    if route.request.method in ('GET', 'HEAD') and urlsplit(route.request.url).netloc == 'harmat22.hu':
        route.continue_()
    else:
        route.abort()


def layout(qa, width, with_plans):
    expect(qa).to_be_visible()
    plans = qa.locator('.qa-plans article')
    expect(plans).to_have_count(2)
    for code, card in zip(CODES, plans.all()):
        expect(card).to_have_attribute('data-plan', code)
        expect(card.locator('.qa-price strong')).to_have_text('60 228 000 Ft')
        expect(card.locator('.qa-details')).to_have_attribute('href', SITE + f'property/{code.lower()}/')
        image = card.locator('img:not(noscript img)')
        if not with_plans:
            expect(image).to_have_count(0)
            expect(card.locator('.qa-details')).to_contain_text(code)
            continue
        image.scroll_into_view_if_needed()
        expect(image).to_be_visible()
        image.evaluate('(img) => img.decode()')
        assert image.evaluate('(img) => img.naturalWidth === 640 && img.naturalHeight === 844')
    a, b = [card.bounding_box() for card in plans.all()]
    assert (a['y'] == b['y'] and a['x'] + a['width'] < b['x'] if width > 580
            else a['x'] == b['x'] and a['y'] + a['height'] < b['y'])
    assert qa.evaluate('el => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth')


def capture(page, qa, label, lang):
    dest = OUT / f'{label}-{lang}.png'
    if label == 'desktop':
        qa.screenshot(path=dest)
    elif label == 'mobile':
        qa.evaluate('el => window.scrollTo({top: scrollY + el.getBoundingClientRect().top - 100, behavior: "instant"})')
        page.screenshot(path=dest)


def fixture_route():
    fixture = subprocess.check_output([
        'php', str(Path(__file__).with_name('2026-12-07-test-christmas-offer.php')),
        str(ROOT / 'wp-mu-plugins/zz-harmat-home-christmas-offer.php'),
        '--without-qa-plans', '--price-led', '--render-fixture',
    ]).decode('utf-8')
    section = r'<section id="harmat-christmas-offer"[^>]*>.*?</section>(?=<div class="hhf-apartment-grid")'
    style = r'<style id="hco-qa-style">.*?</style>'
    blocks = [(pattern, re.search(pattern, fixture, re.S).group()) for pattern in (section, style)]

    def respond(route):
        response = route.fetch()
        content = response.body().decode('utf-8')
        for pattern, block in blocks:
            content, count = re.subn(pattern, lambda _: block, content, flags=re.S)
            assert count == 1, 'Expected exactly one homepage block to replace in isolated preview'
        route.fulfill(response=response, body=content)

    return respond


def main(price_led=False, preview=False):
    global OUT
    if price_led:
        OUT = ROOT / 'outputs/2026-12-08-christmas-price-lead' / ('preview' if preview else 'live')
    OUT.mkdir(parents=True, exist_ok=True)
    hu = ('Két erkélyes új lakás Kőbányán, bruttó 1 050 000 Ft/m² áron' if price_led
          else 'Milyen erkélyes új lakást')
    zh = ('布达佩斯第十区：两套带阳台新房，含税 105 万福林/㎡' if price_led
          else '在布达佩斯第十区，6,022.8万福林能买到怎样的带阳台新房？')
    with sync_playwright() as pw:
        options = {'executable_path': str(CHROME)} if CHROME.is_file() else {}
        browser = pw.chromium.launch(**options)
        for width, label in ((1440, 'desktop'), (390, 'mobile'), (320, 'narrow')):
            context = browser.new_context(viewport={'width': width, 'height': 920})
            context.route('**/*', allow_get)
            page = context.new_page()
            if preview:
                page.route(SITE, fixture_route())
            page.set_default_timeout(12000)
            response = page.goto(SITE, wait_until='domcontentloaded', timeout=40000)
            assert response.ok and 'no-store' in response.headers['cache-control']
            cookie = page.locator('[data-hm-cookie-necessary]:visible').first
            if cookie.is_visible():
                cookie.click()
            qa = page.locator('#hco-question-answer')
            featured = page.locator('#harmat-christmas-offer .hco-featured')
            title = featured.locator('#hco-title') if price_led else qa.locator('#hco-qa-title')
            lang = page.locator('#harmat-internal-language')
            expect(title).to_contain_text(hu)
            expect(qa.locator('time')).to_have_attribute('datetime', '2026-12-31')
            if price_led:
                expect(qa.locator('.qa-answer')).to_contain_text('1,1 millió Ft/m² alatt')
                expect(featured.locator('.hco-start')).to_contain_text('60 228 000 Ft')
            layout(qa, width, with_plans=not price_led)
            lang.locator('[data-hil-language="zh-Hans"]').click()
            expect(title).to_have_text(zh)
            expect(qa.locator('time')).to_have_text('2026年12月31日（含）')
            expect(qa.locator('.hco-terms')).to_contain_text('提交询价不算认购')
            layout(qa, width, with_plans=not price_led)
            expect(page.locator('#harmat-christmas-offer [data-unit]')).to_have_count(3)
            if price_led:
                expect(qa.locator('.qa-answer')).to_contain_text('含税单价低于 110 万福林/㎡')
                assert featured.evaluate('el => el.scrollWidth <= el.clientWidth')
            capture(page, featured if price_led else qa, label, 'zh')
            if label == 'desktop' and not price_led:
                qa.locator('[data-plan-full]').first.click()
                match = 'img[src$="/A1-1-L2-cn-floorplan-display.jpg"]'
                if len(context.pages) > 1:
                    enlarged = context.pages[-1]
                    enlarged.wait_for_url('**/A1-1-L2-cn-floorplan-display.jpg')
                    expect(enlarged.locator('img')).to_be_visible()
                    enlarged.close()
                else:
                    # The site theme may open standalone image links in its own lightbox.
                    lightbox = page.locator(f'{match}:visible:not(#hco-question-answer img)').first
                    expect(lightbox).to_be_visible()
                    page.keyboard.press('Escape')
                    expect(lightbox).not_to_be_visible()
            lang.locator('[data-hil-language="hu"]').click()
            expect(title).to_contain_text(hu)
            expect(page.locator('#h22-offer-form')).to_have_count(1)
            capture(page, featured if price_led else qa, label, 'hu')
            if price_led and label != 'narrow':
                for code in CODES:
                    qa.locator(f'[data-plan="{code}"] .qa-details').click()
                    page.wait_for_url(SITE + f'property/{code.lower()}/', wait_until='domcontentloaded')
                    expect(page.locator('.harmat-property-hero h1')).to_have_text(code)
                    expect(page.locator('#harmat-christmas-detail [data-hco-price="offer-unit"] dd')).to_have_text('1 050 000 Ft/m²')
                    page.go_back(wait_until='domcontentloaded')
            context.close()
            mode = 'PREVIEW' if preview else 'LIVE'
            print(f'{mode} PASS {width}px: HU to ZH to HU, detail links, intact cards and form', flush=True)
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--price-led', action='store_true')
    parser.add_argument('--preview', action='store_true')
    args = parser.parse_args()
    main(price_led=args.price_led or args.preview, preview=args.preview)
