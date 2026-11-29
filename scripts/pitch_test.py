from playwright.sync_api import sync_playwright
import time
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium')
    pg=b.new_page(viewport={'width':1600,'height':900})
    errs=[]; pg.on('console',lambda m: m.type=='error' and errs.append(m.text)); pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('http://localhost:4180/Zero-to-Oshi/pitch/index.html'); time.sleep(2.5)
    shots=[]
    for i in range(80):
        n=pg.eval_on_selector('#cnt','e=>e.textContent')
        k=n.split('/')[0].strip()
        if k not in shots:
            shots.append(k)
        pg.keyboard.press('ArrowRight'); time.sleep(0.25)
        n2=pg.eval_on_selector('#cnt','e=>e.textContent')
        if n2!=n:
            time.sleep(2.2); pg.screenshot(path=f'/tmp/pt_{n2.split("/")[0].strip()}.png')
        if n2.startswith('21') and i>60: break
    # final steps
    for _ in range(6): pg.keyboard.press('ArrowRight'); time.sleep(.5)
    time.sleep(1.5); pg.screenshot(path='/tmp/pt_last.png')
    pg.goto('http://localhost:4180/Zero-to-Oshi/pitch/index.html#1'); time.sleep(3); pg.screenshot(path='/tmp/pt_01.png')
    m=b.new_page(viewport={'width':844,'height':390}); m.goto('http://localhost:4180/Zero-to-Oshi/pitch/index.html#15')
    time.sleep(3)
    for _ in range(6): m.keyboard.press('ArrowRight'); time.sleep(.6)
    m.screenshot(path='/tmp/pt_m15.png')
    print('errors',errs)
    b.close()
