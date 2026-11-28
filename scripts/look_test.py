import asyncio, json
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
        await pg.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('zto.save.v1'));s.wardrobe={};s.equip={};
          for(const c of ['luna','momo','mint','duke','butler','undine'])for(const l of ['a','b']){s.wardrobe['look_'+c+'_'+l]=1;}
          s.equip['look_'+s.outfit]='look_'+s.outfit+'_a';s.hearts=999;localStorage.setItem('zto.save.v1',JSON.stringify(s));return s.outfit}""")
        await pg.reload(); await pg.wait_for_timeout(2500)
        for _ in range(6):
            if await pg.locator('.modal,.got,.lvup').count(): await click('.modal .opt, .modal .btn.primary, .got, .lvup', 400)
        await click('.title-menu .btn.primary', 1800)
        for _ in range(8):
            if await pg.locator('.modal,.got,.lvup,.cutin').count(): await click('.modal .opt, .modal .btn.primary, .got, .lvup, .cutin', 400)
        await pg.screenshot(path='/tmp/look_hub.png')
        await click('[data-tut=tab-menu]', 600); await pg.screenshot(path='/tmp/look_menu.png')
        await click('text=꾸미기', 700); await pg.screenshot(path='/tmp/look_closet.png')
        print(errs)
        await b.close()
asyncio.run(main())
