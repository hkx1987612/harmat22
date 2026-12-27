"""Exercise the real finder and offer modal without a WordPress server or network."""
from pathlib import Path
import subprocess
from playwright.sync_api import expect, sync_playwright


def main():
    fixture = subprocess.check_output(['php', str(Path(__file__).with_suffix('.php')), '--html'])
    long_list = subprocess.check_output(['php', str(Path(__file__).with_suffix('.php')), '--html', '--long'])
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 390, 'height': 844})
        page.set_default_timeout(3000)
        page.route('**/*', lambda r: r.fulfill(body=fixture, content_type='text/html; charset=utf-8')
                   if r.request.is_navigation_request() else r.abort())
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto('https://preview.invalid/lakaskereso/?utm_source=fixture&budgetMax=50')
        cards = page.locator('[data-card]:visible')
        assert cards.count() == 1 and cards.first.get_attribute('data-query') == 'a1-1-l6'
        assert not page.locator('[data-filter=sort]').is_visible()
        page.locator('[data-max="90"]').click()
        assert cards.count() == 1 and cards.first.get_attribute('data-query') == 'a1-1-l7'
        assert 'utm_source=fixture' in page.url and 'budgetMin=70' in page.url
        page.reload()
        assert cards.count() == 1 and cards.first.get_attribute('data-query') == 'a1-1-l7'
        page.locator('[data-max="90"]').click()
        assert cards.count() == 5 and 'budgetMin=' not in page.url
        page.locator('button[data-status=reserved]').click()
        assert cards.count() == 1 and not cards.locator('a[href*="opal-contactform"]').count()
        page.locator('button[data-status=current]').click()
        page.locator('[data-more]').click()
        page.locator('[data-filter=query]').fill('a11l6')
        assert cards.count() == 1
        cards.first.locator('a[href*="opal-contactform"]').click()
        picker = page.locator('#h22-offer-apartment')
        assert picker.input_value() == 'A1-1-L6', (page.url, errors, picker.inner_html())
        page.keyboard.press('Escape')
        assert not picker.locator('option[value="A1-1-L2"]').count()
        page.locator('[data-filter=query]').fill('a1-1-l999')
        assert cards.count() == 0
        page.locator('[data-clear-search]').click()
        assert cards.count() == 5 and page.locator('[data-filter=query]').input_value() == ''
        page.route('https://preview.invalid/lakaskereso/**', lambda r: r.fulfill(
            body=long_list, content_type='text/html; charset=utf-8'))
        page.route('https://preview.invalid/property/**', lambda r: r.fulfill(
            body='<title>Detail</title>', content_type='text/html'))
        page.goto('https://preview.invalid/lakaskereso/?utm_content=demo')
        for tier, expected in [('50', ['a1-1-l6','a1-1-l55']), ('70', ['a1-1-l1','a1-1-l56']),
                               ('90', ['a1-1-l7','a1-1-l57'])]:
            page.locator('[data-max="' + tier + '"]').click()
            assert cards.evaluate_all('els => els.map(el => el.dataset.query)') == expected
        page.locator('[data-min="90"]').click()
        assert page.locator('[data-count]').inner_text() == '47'
        page.locator('[data-more]').click()
        page.locator('[data-filter=query]').fill('A1')
        page.locator('[data-filter=sort]').select_option('price-desc')
        page.locator('[data-more]').click()
        page.locator('[data-hm-lakas-more]').click()
        assert cards.count() == 47 and 'utm_content=demo' in page.url and 'A1' not in page.url
        page.reload()
        expect(cards).to_have_count(47)
        assert page.locator('[data-filter=query]').input_value().lower() == 'a1'
        item = cards.nth(38)
        code = item.get_attribute('data-query')
        item.locator('.hm-lakas-media').click()
        assert '/property/' + code + '/' in page.url
        page.go_back()
        expect(cards).to_have_count(47)
        expect(item).to_be_in_viewport()
        assert item.get_attribute('data-query') == code
        assert page.locator('[data-filter=query]').input_value().lower() == 'a1'
        assert page.locator('[data-filter=sort]').input_value() == 'price-desc'
        assert not page.locator('[data-filter=sort]').is_visible()
        assert page.locator('[data-filter-total]').inner_text() == '(2)'
        page.locator('[data-min="90"]').click()
        assert cards.count() == 24
        page.locator('[data-more]').click()
        page.locator('[data-filter=budgetMin]').fill('90')
        assert page.locator('[data-count]').inner_text() == '48' and 'budgetOpen=' not in page.url
        assert not errors, errors
        browser.close()
    print('Browser: price tiers, back navigation, pagination, empty state, parameters, status and available offer links passed.')


if __name__ == '__main__':
    main()
