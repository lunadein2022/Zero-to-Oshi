import asyncio, json, sys
from playwright.async_api import async_playwright
URL = sys.argv[1]; SAFE = sys.argv[2] if len(sys.argv) > 2 else '0px'; TAG = sys.argv[3] if len(sys.argv) > 3 else 'm'
JS = """() => {
  const R = (e) => { if(!e) return null; const b=e.getBoundingClientRect(); return {top:+b.top.toFixed(1), bottom:+b.bottom.toFixed(1), h:+b.height.toFixed(1)}; };
  const q = (s) => document.querySelector(s);
  const ih = innerHeight, vv = visualViewport ? visualViewport.height : null;
  const probe = [2, 6, 14, 30].map(d => { const e = document.elementFromPoint(200, ih - d); return [d, e ? e.tagName + '.' + String(e.className).slice(0,30) : null, e ? getComputedStyle(e).backgroundColor : null]; });
  return { innerHeight: ih, visualViewportH: vv, docClientH: document.documentElement.clientHeight,
    html: R(document.documentElement), body: R(document.body), root: R(q('#root')), app: R(q('.app')), tabbar: R(q('.tabbar')),
    safeB: getComputedStyle(document.documentElement).getPropertyValue('--safe-b'), tabbarPadB: getComputedStyle(q('.tabbar')).paddingBottom,
    htmlBg: getComputedStyle(document.documentElement).backgroundColor, bodyBg: getComputedStyle(document.body).backgroundColor, probe };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=3, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(1800)
        if SAFE != '0px':
            await pg.add_style_tag(content=f":root{{--safe-b:{SAFE} !important;--safe-t:62px !important}}")
        async def click(sel, w=500):
            l = pg.locator(sel).first
            if await l.count(): await l.click(force=True); await pg.wait_for_timeout(w)
        await click('.title-menu .btn.primary', 800)
        await click('.debut-card .btn.primary', 900); await pg.wait_for_timeout(2800)
        await click('.roll-card .btn.primary', 700); await click('.profile-card .btn.primary', 1800)
        for _ in range(8):
            if await pg.locator('.got,.lvup,.cutin,.modal').count():
                await click('.got,.lvup,.cutin', 300); await click('.modal .opt, .modal .btn.primary', 300)
        await pg.wait_for_timeout(500)
        print(json.dumps(await pg.evaluate(JS), indent=1))
        await pg.screenshot(path=f'/tmp/{TAG}.png')
        await b.close()
asyncio.run(main())
