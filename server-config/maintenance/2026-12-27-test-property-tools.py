"""Exercise the original detail script on isolated public-shape fixtures. No network."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


ROOT = Path(__file__).resolve().parents[2]
TOOLS = ROOT / 'wp-plugins/harmat-lakaskereso-redesign'
BASE = 'https://preview.invalid/property/'
SCRIPT = (TOOLS / 'apartment-tools.js').read_text(encoding='utf-8')
CSS = (TOOLS / 'apartment-tools.css').read_text(encoding='utf-8')


def fixture(status):
    row = dict(building='A1', floor='1', rooms='2', inside='53 m²', sales='54 m²', outdoor='2 m²')
    units = {'a1-1-l2': row, 'a1-1-l3': dict(row, price=80000000, sqmPrice=1481481)}
    if status == 'current':
        units['a1-1-l1'] = dict(row, price=65000000, sqmPrice=1203704,
                                regular=69000000, regularSqm=1277778)
    return f"""<!doctype html><html lang="hu"><meta charset="utf-8">
      <style>{CSS}</style><body class="single-property">
      <section class="harmat-property-hero harmat-property-hero-{status}">
        <div class="harmat-property-hero-head"></div><div class="harmat-property-hero-actions"></div>
      </section>
      <script type="application/json" id="hl-compare-data">{json.dumps(units)}</script>
      <script>{SCRIPT}</script></body></html>"""


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 360, 'height': 820})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        def intercept(route):
            req = route.request
            if not req.url.startswith(BASE) or req.method != 'GET' or req.resource_type != 'document':
                errors.append('Unexpected request')
                return route.abort()
            status = 'reserved' if 'reserved' in req.url else 'current'
            route.fulfill(body=fixture(status), content_type='text/html; charset=utf-8')

        page.route('**/*', intercept)
        page.goto(BASE + 'a1-1-l1/')
        assert page.evaluate('sessionStorage.length') == 0
        find = page.locator
        expect(find('.hl-jump')).to_have_count(0)
        assert page.evaluate('localStorage.length') == 0
        find('.hl-star').click()
        page.reload()
        expect(find('.hl-star')).to_have_attribute('aria-pressed', 'true')
        find('.hl-saved-toggle').click()
        expect(find('.hl-saved-row')).to_contain_text('A1-1-L1')
        find('.hl-saved-row button').click()
        assert page.evaluate('localStorage.length') == 0
        assert page.evaluate('sessionStorage.length') == 0
        find('.hl-toggle').click()
        find('.hl-history input').check()
        find('.hl-view').first.click()
        find('.hl-add').select_option('a1-1-l3')
        expect(find('.hl-sheet')).to_contain_text('+15 000 000 Ft')
        find('.hl-sheet td .hl-quiet').last.click()
        find('.hl-add').select_option('a1-1-l2')
        expect(find('.hl-sheet')).not_to_contain_text('Árkülönbség')
        expect(find('.hl-price strong').nth(1)).to_have_text('Egyeztetés alapján')
        page.evaluate("document.documentElement.lang='zh-Hans'")
        expect(find('.hl-price strong').nth(1)).to_have_text('价格面议')
        expect(find('.hl-price del')).to_have_count(2)
        page.evaluate("""() => {
            document.querySelector('#hl-compare-data').dataset.validUntil='1';
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        expect(find('.hl-price del')).to_have_count(0)
        expect(find('.hl-price strong').first).to_have_text('69 000 000')
        expect(find('.hl-links')).to_contain_text('69 000 000')
        page.keyboard.press('Escape')
        page.goto(BASE + 'a1-1-l1/?reserved=1')
        expect(find('.hl-choice')).to_have_count(0)
        expect(find('.hl-star')).to_have_count(0)
        find('.hl-controls .hl-view').click()
        expect(find('.hl-sheet a')).to_have_text('A1-1-L2')
        expect(find('.hl-add option[value="a1-1-l1"]')).to_have_count(0)
        assert not errors, errors
        browser.close()
    print('No matches, opt-in, hidden prices, seasonal expiry and reserved selection passed.')


if __name__ == '__main__':
    run()
