import asyncio, json
from playwright.async_api import async_playwright
M="""()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom)]};return {ih:innerHeight,sh:document.scrollingElement.scrollHeight,sy:scrollY,app:r('.app'),tab:r('.tabbar'),lv:r('.lvup'),body:document.body.scrollTop}}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        async def click(sel, w=500):
            l = pg.locator(sel).first
            if await l.count(): await l.click(force=True); await pg.wait_for_timeout(w)
        await pg.goto('http://localhost:4173/'); await pg.wait_for_timeout(1500)
        await click('.title-menu .btn.primary', 700); await click('.debut-card .btn.primary', 3500)
        await click('.roll-card .btn.primary', 700); await click('.profile-card .btn.primary', 1500)
        for _ in range(8):
            if await pg.locator('.modal').count(): await click('.modal .opt, .modal .btn.primary, .modal .reason', 400)
        await pg.evaluate("""()=>{const s=JSON.parse(localStorage.getItem('zto.save.v1'));s.lv=45;s.chapter=5;s.followers=8000;s.skills=Object.fromEntries(['talk','game','song'].map(k=>[k,9]));s.missionLog=[];s.money=33000000;s.hearts=99999999;s.stars=9999999;s.p=88888;s.tickets=999;s.gear=Object.fromEntries(Object.keys(s.gear||{}).map(k=>[k,18]));s.crew=Object.fromEntries(Object.keys(s.crew||{}).map(k=>[k,15]));localStorage.setItem('zto.save.v1',JSON.stringify(s))}""")
        await pg.reload(); await pg.wait_for_timeout(2000)
        await click('.title-menu .btn.primary', 1800)
        await click('.x-btn', 300)
        for i,tab in enumerate(['gear','cards','crew','menu']):
            await click(f'[data-tut=tab-{tab}]', 700); await pg.screenshot(path=f'/tmp/tab{i}.png'); print(tab, await pg.evaluate(M))
        await b.close()
asyncio.run(main())
