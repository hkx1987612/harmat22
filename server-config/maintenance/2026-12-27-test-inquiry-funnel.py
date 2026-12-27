"""Offline test of the actual offer modal and the manager-only inquiry funnel."""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
def render(*args):
    return subprocess.check_output(['php', str(Path(__file__).with_suffix('.php')), *args]).decode('utf8')

def check_tracker(page, device):
    source = subprocess.check_output(['php', str(here/'2026-12-27-test-home-finder.php'), '--html', '--detail']).decode()
    source = source.replace('<body>', '<body class="harmat-property-hero-current">')
    mock = """<script>
      window.steps=[]; window.posted=[];
      window.fetch = async (url,opt) => {
        if(typeof opt.body==='string')steps.push(JSON.parse(opt.body));
        else posted.push(opt.body.get('_hif_session'));
        return {ok:false,json:async()=>({})};
      };
      </script>"""
    page.route('**/*',lambda r: r.fulfill(body=source+mock+render('--tracker'),content_type='text/html; charset=utf-8')
               if r.request.url=='https://preview.invalid/property/a1-1-l1/' and r.request.method=='GET' else r.abort())
    page.goto('https://preview.invalid/property/a1-1-l1/')
    assert page.evaluate('steps.length')==0
    page.evaluate("""() => {
      document.cookie='harmat_cookie_consent_v1='+encodeURIComponent(JSON.stringify({analytics:true,policyVersion:'fixture'}))+';path=/';
      window.dispatchEvent(new Event('pageshow'));
    }""")
    page.locator('#current').click()
    page.keyboard.press('Escape')
    page.locator('#current').click()
    page.locator('[name=your-name]').fill('Offline Example')
    page.locator('[name=your-email]').fill('demo@example.invalid')
    page.locator('[name=privacy-acceptance]').check()
    page.locator('#h22-offer-form button[type=submit]').click()
    rows=page.evaluate('steps')
    assert [r['mask'] for r in rows]==[1,3,7],rows
    assert all(r['device']==device and set(r)=={'device','mask','token'} for r in rows)
    assert len({r['token'] for r in rows})==1
    assert page.evaluate('posted')==[rows[0]['token']+':'+device+':7']
    page.evaluate("""() => {
      document.cookie='harmat_cookie_consent_v1=;path=/;Max-Age=0';
      window.dispatchEvent(new Event('pageshow'));
    }""")
    assert page.evaluate('steps[3].forget===steps[0].token && !sessionStorage.getItem("hif-tab-v1")')

def check_picks(page, device):
    source = """<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
        <div id="hhf-apartment-grid"><article class="hhf-apartment" data-code="A1-1-L6" data-status="current">
        <a href="/property/a1-1-l6/"><span>Plan</span></a>
        <a href="/property/a1-1-l6/">Details</a>
        <a href="/property/a2-2-l1/">Mismatch</a></article></div>
        <a href="/property/a1-1-l6/">Outside</a>
        <script>
        window.clicks=[];
        window.fetch=async (url,opt)=>clicks.push(JSON.parse(opt.body));
        document.addEventListener('click',e=>e.preventDefault());
        </script>""" + render('--tracker')
    url='https://preview.invalid/'
    page.route(url,lambda r:r.fulfill(body=source,content_type='text/html'))
    page.goto(url)
    page.get_by_text('Plan').click()
    page.evaluate("""document.cookie='harmat_cookie_consent_v1='+encodeURIComponent(JSON.stringify({analytics:true,policyVersion:'fixture'}))+';path=/'""")
    page.get_by_text('Outside').click()
    page.get_by_text('Mismatch').click()
    page.get_by_text('Plan').evaluate('el=>el.click()')
    assert page.evaluate('clicks.length')==0
    page.get_by_text('Plan').click()
    page.get_by_text('Details').press('Enter')
    page.evaluate("document.cookie='harmat_cookie_consent_v1=;path=/;Max-Age=0'")
    page.get_by_text('Details').click()
    assert page.evaluate('clicks')==[{'featured':'A1-1-L6','device':device}]*2
    assert not page.evaluate('sessionStorage.getItem("hif-tab-v1")')

def check_report(page,lang,source):
    page.set_content('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+source)
    host=page.locator('#harmat-inquiry-report')
    assert host.locator('#heading').inner_text()==('询价转化漏斗' if lang=='zh' else 'Érdeklődési tölcsér')
    for size in (7,14,30):
        host.locator('select').select_option(str(size))
        assert host.locator('.daily tbody tr').count()==size
        assert host.locator('.metric strong').last.inner_text()==str(5*size)
        for group,expected in [('mobile',2),('desktop',3),('both',5)]:
            host.locator('[data-device='+group+']').click()
            assert host.locator('tfoot td').nth(4).text_content()==str(size*expected)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    host.locator('[data-mode=lost]').click()
    assert host.locator('tr.worst').count()==2
    with page.expect_download() as e:host.locator('#export').click()
    assert 'Harmat-funnel-' in e.value.suggested_filename

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        for w,device in [(390,'mobile'),(1440,'desktop')]:
            ctx=browser.new_context(viewport={'width':w,'height':844},offline=True,is_mobile=w<600,has_touch=w<600,
                service_workers='block',user_agent='Android Mobile' if w<600 else 'Windows NT')
            errors=[]
            page=ctx.new_page()
            page.set_default_timeout(3000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            check_tracker(page,device)
            check_picks(page,device)
            for lang in ['zh','hu']:
                check_report(page,lang,render('--report','--'+lang))
            assert not errors,errors
            print(w,'PASS: tracker, featured clicks, consent, anonymous fields, HU/ZH report, periods and CSV')
            ctx.close()
        browser.close()
