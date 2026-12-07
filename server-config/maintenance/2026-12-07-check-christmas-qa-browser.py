"""Verify the live homepage in isolated Chrome contexts without form submission."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


SITE = 'https://harmat22.hu/'
OUT = Path(__file__).resolve().parents[2] / 'outputs/2026-12-07-christmas-qa-release'
CHROME = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
CODES = ('A1-1-L2', 'A1-2-L2')


def allow_get(route):
    if route.request.method in ('GET', 'HEAD') and urlsplit(route.request.url).netloc == 'harmat22.hu':
        route.continue_()
    else:
        route.abort()


def layout(qa, width):
    expect(qa).to_be_visible()
    plans = qa.locator('.qa-plans article')
    expect(plans).to_have_count(2)
    for code, card in zip(CODES, plans.all()):
        expect(card).to_have_attribute('data-plan', code)
        expect(card.locator('.qa-price strong')).to_have_text('60 228 000 Ft')
        expect(card.locator('.qa-details')).to_have_attribute('href', SITE + f'property/{code.lower()}/')
        image = card.locator('img:not(noscript img)')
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


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        options = {'executable_path': str(CHROME)} if CHROME.is_file() else {}
        browser = pw.chromium.launch(**options)
        for width, label in ((1440, 'desktop'), (390, 'mobile'), (320, 'narrow')):
            context = browser.new_context(viewport={'width': width, 'height': 920})
            context.route('**/*', allow_get)
            page = context.new_page()
            page.set_default_timeout(12000)
            response = page.goto(SITE, wait_until='domcontentloaded', timeout=40000)
            assert response.ok and 'no-store' in response.headers['cache-control']
            cookie = page.locator('[data-hm-cookie-necessary]:visible').first
            if cookie.is_visible():
                cookie.click()
            qa = page.locator('#hco-question-answer')
            title = qa.locator('#hco-qa-title')
            lang = page.locator('#harmat-internal-language')
            expect(title).to_contain_text('Milyen erkélyes új lakást')
            expect(qa.locator('time')).to_have_attribute('datetime', '2026-12-31')
            layout(qa, width)
            lang.locator('[data-hil-language="zh-Hans"]').click()
            expect(title).to_have_text('在布达佩斯第十区，6,022.8万福林能买到怎样的带阳台新房？')
            expect(qa.locator('time')).to_have_text('2026年12月31日（含）')
            expect(qa.locator('.hco-terms')).to_contain_text('提交询价不算认购')
            layout(qa, width)
            expect(page.locator('#harmat-christmas-offer [data-unit]')).to_have_count(3)
            capture(page, qa, label, 'zh')
            if label == 'desktop':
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
            expect(title).to_contain_text('Milyen erkélyes új lakást')
            expect(page.locator('#h22-offer-form')).to_have_count(1)
            capture(page, qa, label, 'hu')
            context.close()
            print(f'LIVE PASS {width}px: HU to ZH to HU, both plans, intact cards and form', flush=True)
        browser.close()


if __name__ == '__main__':
    main()
