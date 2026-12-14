"""Exercise the counter in Chromium with all requests fulfilled by local fixtures."""
import json
from pathlib import Path
import subprocess
from urllib.parse import quote, urlsplit

from playwright.sync_api import sync_playwright


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ORIGIN = 'https://harmat22.hu'
ENDPOINT = ORIGIN + '/wp-json/harmat-christmas/v1/click'
CHROME = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')


def main():
    fixture = subprocess.check_output([
        'php', str(HERE / '2026-12-07-test-christmas-offer.php'),
        str(ROOT / 'wp-mu-plugins/zz-harmat-home-christmas-offer.php'),
        '--without-qa-plans', '--price-led', '--click-stats', '--render-fixture',
    ]).decode('utf-8')
    observed = []

    def intercept(route):
        req = route.request
        if req.url == ENDPOINT:
            assert req.method == 'POST' and req.header_value('origin') == ORIGIN
            data = req.post_data_json
            assert set(data) == {'unit'}, 'Only the public unit code belongs in the body'
            observed.append(data['unit'])
            route.fulfill(status=204, body='')
        elif req.url in (ORIGIN, ORIGIN + '/'):
            route.fulfill(status=200, body=fixture, content_type='text/html; charset=utf-8')
        elif req.is_navigation_request() and urlsplit(req.url).path.startswith('/property/'):
            route.fulfill(status=200, body='Property fixture', content_type='text/html')
        else:
            route.abort()

    with sync_playwright() as pw:
        options = {'executable_path': str(CHROME)} if CHROME.is_file() else {}
        browser = pw.chromium.launch(**options)
        for width in (1440, 390):
            observed.clear()
            context = browser.new_context(viewport={'width': width, 'height': 850})
            context.route('**/*', intercept)
            page = context.new_page()
            page.on('pageerror', lambda error: print(f'Fixture script error: {error}', flush=True))
            page.add_init_script("Date.now = () => Date.parse('2026-12-08T19:00:00Z')")
            page.goto(ORIGIN)
            a = page.locator('.qa-details[data-hco-click="A1-1-L2"]')
            a.click()
            page.wait_for_url('**/property/a1-1-l2/')
            assert not observed, 'Navigation must work without emitting a click before consent'

            context.add_cookies([{'name':'harmat_cookie_consent_v1', 'value':quote(json.dumps({'analytics':True})),
                                  'url':ORIGIN}])
            page.goto(ORIGIN)
            assert page.evaluate("document.cookie.includes('harmat_cookie_consent_v1=')"), 'Missing fixture consent cookie'
            a.evaluate("el => { el.addEventListener('click', e => e.preventDefault(), {once:true}); el.click(); }")
            with context.expect_event('request', predicate=lambda req: req.url == ENDPOINT, timeout=8000):
                a.press('Enter')
            page.wait_for_url('**/property/a1-1-l2/')

            page.goto(ORIGIN)
            b = page.locator('.hco-detail[data-hco-click="A1-2-L2"]')
            with context.expect_event('request', predicate=lambda req: req.url == ENDPOINT, timeout=8000):
                b.click()
            page.wait_for_url('**/property/a1-2-l2/')
            for selector in ('.qa-details[data-plan="A1-F-L2"]', '[data-unit="A1-F-L2"] .hco-detail'):
                page.goto(ORIGIN)
                with context.expect_event('request', predicate=lambda req: req.url == ENDPOINT, timeout=8000):
                    page.locator(selector).click()
                page.wait_for_url('**/property/a1-f-l2/')
            assert observed == ['A1-1-L2', 'A1-2-L2', 'A1-F-L2', 'A1-F-L2'], 'One event per genuine click'
            context.close()
            print(f'Isolated Chromium passed at {width}px: consent, independent clicks and native navigation', flush=True)
        browser.close()


if __name__ == '__main__':
    main()
