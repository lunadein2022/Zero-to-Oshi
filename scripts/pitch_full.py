from playwright.sync_api import sync_playwright
import time,sys
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium')
    for i in range(1,22):
        pg=b.new_page(viewport={'width':1600,'height':900})
        pg.goto(f'http://localhost:4180/Zero-to-Oshi/pitch/index.html#{i}'); time.sleep(1.2)
        for _ in range(8):
            if pg.eval_on_selector('#cnt','e=>e.textContent').startswith('%02d'%i):
                pg.evaluate("()=>{}")
            pg.keyboard.press('ArrowRight'); time.sleep(.15)
            if not pg.eval_on_selector('#cnt','e=>e.textContent').startswith('%02d'%i):
                pg.keyboard.press('ArrowLeft'); break
        time.sleep(2.8); pg.screenshot(path=f'/tmp/pf_{i:02d}.png'); pg.close()
    b.close()
