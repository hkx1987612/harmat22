from pathlib import Path
import sys
work=Path.cwd()
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import json,base64
root=work/'web/minute'
dest=work/'grove-build'
with sync_playwright() as pw,pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu','--enable-webgl','--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']) as b:
    p=b.new_page(viewport=dict(width=1440,height=900))
    def serve(r):
        path=urlsplit(r.request.url)
        if path.hostname!='viewer.test':return r.abort()
        name=path.path[1:]
        if name=='app.js':return r.fulfill(path=dest/'baker.js')
        f=root/name
        if name in ('index.html','entry.css'):return r.fulfill(path=dest/name)
        if not f.is_file() or not f.resolve().is_relative_to(root):return r.abort()
        r.fulfill(path=f)
    p.route('**/*',serve)
    failures=[]
    p.on('pageerror',lambda e:failures.append(str(e)[:220]))
    p.on('console',lambda msg:failures.append(msg.text[:600]) if msg.type=='error' or 'INVALID_' in msg.text else None)
    p.goto('https://viewer.test/index.html#zh')
    p.wait_for_function("window.bakeFrame && document.querySelector('canvas[data-quality=detailed]')",timeout=40000)
    p.wait_for_timeout(500)
    assert not failures,failures[:2]
    if 'soil' in sys.argv:
        baked=p.evaluate('window.bakeGarden()')
        img=base64.b64decode(baked.pop('webp'))
        assert img[8:12]==b'WEBP' and len(img)>10000
        print('Baked plot:',baked,len(img))
        (dest/'soil.webp').write_bytes(img)
        sys.exit(0)
    for k in (map(int,sys.argv[1:]) if sys.argv[1:] else range(12)):
        data=p.evaluate('k=>window.bakeFrame(k)',k)
        assert not failures,failures[:2]
        img=base64.b64decode(data.pop('webp'))
        assert img[8:12]==b'WEBP' and len(img)>20000 and b'ALPH' not in img[:1024]
        (dest/f'view-{k}.webp').write_bytes(img)
        (dest/f'view-{k}.json').write_text(json.dumps(data,separators=(',',':')))
        print(k,data['w'],data['h'],len(img),sum(map(len,data['paths'])),flush=True)
