"""Test the standalone game offline with real browser frames, automatic throttle and a touch viewport."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import os

root = Path(__file__).resolve().parents[1]
(root/'screenshots').mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('VX_CHROMIUM'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':844,'height':390}, is_mobile=True, has_touch=True)
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text[:350]) if e.type=='error' else None)
    page.context.set_offline(True)
    page.goto(next(p for p in [root/'Velocity-X-6-Play.html',root.parent/'Velocity-X-6-Play.html'] if p.exists()).as_uri())
    page.locator('[data-action=settings]:visible').first.tap()
    page.locator('#quality').select_option('Eco')
    page.locator('#showFPS').check()
    page.locator('[data-action=close]:visible').first.tap()
    page.locator('[data-action=start]:visible').first.tap()
    page.wait_for_selector('#speed',state='attached')
    page.wait_for_function("Number(document.querySelector('#speed')?.textContent)>0",timeout=35000)
    result=page.evaluate("""()=>new Promise(resolve=>{
      let ts=[],t0=performance.now(),last=t0;
      function frame(t){
        if(t<=last)return requestAnimationFrame(frame);
        ts.push(t-last);last=t;
        const lap=document.querySelector('#lap')?.textContent||'';
        if(!lap.startsWith('2')&&t-t0<75000)return requestAnimationFrame(frame);
        ts.sort((a,b)=>a-b);
        resolve({fps:ts.length*1000/(t-t0),ms:t-t0,frames:ts.length,median:ts[ts.length>>1],
          p95:ts[Math.floor(.95*ts.length)],max:ts.at(-1),lap,hud:document.querySelector('#perf').textContent,
          speed:document.querySelector('#speed').textContent,
          renderer:document.querySelector('#view canvas').getContext('2d')?'Canvas2D':'3D'})
      }requestAnimationFrame(frame)
    })""")
    print(json.dumps(result))
    page.screenshot(path=str(root/'screenshots'/'eco-lap.jpg'), quality=94)
    browser.close()
    assert result['lap'].startswith('2') and result['renderer']=='Canvas2D', result
    assert not errors, errors
