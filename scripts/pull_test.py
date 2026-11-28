import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def click(sel, w=500):
            l = pg.locator(sel).first
            if await l.count(): await l.click(force=True); await pg.wait_for_timeout(w)
            else: print('missing', sel)
        await pg.goto('http://localhost:4173/'); await pg.wait_for_timeout(1500)
        await click('.title-menu .btn.primary', 700); await click('.debut-card .btn.primary', 3500)
        await click('.roll-card .btn.primary', 700); await click('.profile-card .btn.primary', 1500)
        for _ in range(8):
            if await pg.locator('.modal').count(): await click('.modal .opt, .modal .btn.primary, .modal .reason', 400)
        await pg.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('zto.save.v1'));s.tickets=99;s.pulls=49;s.stars=9999;s.tutorial=99;localStorage.setItem('zto.save.v1',JSON.stringify(s))}""")
        await pg.reload(); await pg.wait_for_timeout(2000)
        await click('.title-menu .btn.primary', 1800)
        for _ in range(4):
            if await pg.locator('.guide,.got,.modal').count(): await click('.guide .skip, .got, .modal .btn.primary', 300)
        await click('[data-tut=tab-cards]', 700)
        
        await click('[data-tut=pull1]', 500)
        for i,t in enumerate([700,800,600,500,1200,1600]):
            await pg.wait_for_timeout(t); await pg.screenshot(path=f'/tmp/pull{i}.png')
        print(errs); await b.close()
asyncio.run(main())
