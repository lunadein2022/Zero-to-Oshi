import asyncio, os, sys, json
from playwright.async_api import async_playwright
URL = 'http://localhost:4173/'
OUT = '/tmp/shots/'
W, H = int(os.environ.get('W', 390)), int(os.environ.get('H', 844))

MEASURE = """() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; };
  return { sh: document.scrollingElement.scrollHeight, ih: innerHeight,
    hud: r('.hud'), qb: r('.questbar'), tap: r('.tap-host'), dock: r('.phase-dock'), tab: r('.tabbar'), page: r('.page'), sheet: r('.sheet') };
}"""

async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        n = [0]
        async def shot(name, measure=True):
            n[0] += 1
            await pg.screenshot(path=f'{OUT}{n[0]:02d}_{name}.png')
            if measure:
                print(name, json.dumps(await pg.evaluate(MEASURE)))
        async def click(sel, wait=400):
            loc = pg.locator(sel).first
            if await loc.count():
                await loc.click(force=True)
                await pg.wait_for_timeout(wait)
                return True
            print('  !! missing', sel)
            return False
        async def dismiss():
            for _ in range(12):
                if await pg.locator('.got').count():
                    await click('.got', 300); continue
                if await pg.locator('.lvup').count():
                    await click('.lvup', 300); continue
                if await pg.locator('.cutin').count():
                    await click('.cutin', 300); continue
                if await pg.locator('.modal').count():
                    await click('.modal .opt, .modal .btn.primary, .modal .reason', 400); continue
                break

        await pg.goto(URL)
        await pg.wait_for_timeout(1600)
        await shot('title')
        await pg.wait_for_timeout(3200)
        await shot('title2', False)
        await click('.title-menu .btn.primary', 700)
        await shot('debut_look')
        await click('.nav-arrow.r', 700)
        await shot('debut_look2', False)
        await click('.debut-card .btn.primary', 900)
        await shot('debut_rolling', False)
        await pg.wait_for_timeout(2800)
        await shot('debut_roll')
        await click('.roll-card .btn.primary', 700)
        await shot('debut_profile')
        await click('.profile-card .btn.primary', 1500)
        await dismiss()
        await shot('hub_tut')
        for i in range(6):
            await pg.locator('.hub-avatar').click(force=True, position={'x': 120, 'y': 200})
            await pg.wait_for_timeout(120)
        await shot('hub_tap')
        await pg.wait_for_timeout(900)
        await click('[data-tut=side-mail]', 600)
        await shot('mail')
        await click('.mail-sheet .btn.primary', 500)
        await shot('got', False)
        await pg.wait_for_timeout(2000)
        await dismiss()
        await click('.x-btn', 400)
        await click('[data-tut=tab-cards]', 600)
        await shot('gacha')
        await click('[data-tut=pull1]', 400)
        await shot('pull_intro', False)
        await pg.wait_for_timeout(1500)
        await shot('pull_one', False)
        await click('.pull-btns .btn', 400)
        # 10연 (가능하면)
        await click('.btn.gacha.ten', 2600)
        await shot('pull_ten', False)
        await click('.pull-btns .btn', 400)
        await click('[data-tut=tab-gear]', 600)
        await shot('gear')
        await click('[data-tut=gear-up]', 500)
        await shot('gear_up', False)
        await dismiss()
        await click('.seg button:nth-child(2)', 400)
        await shot('gear_life', False)
        await click('[data-tut=tab-crew]', 500)
        await shot('crew')
        await click('[data-tut=tab-menu]', 500)
        await shot('menu')
        await click('[data-tut=tab-home]', 600)
        await dismiss()
        await click('[data-tut=side-dice]', 600)
        await shot('dice')
        await click('.dice-sheet .btn.primary:not([disabled])', 300)
        await shot('dice_roll', False)
        await pg.wait_for_timeout(1500)
        await shot('dice_res', False)
        await click('.x-btn', 400)
        await click('[data-tut=side-mission]', 600)
        await shot('mission')
        await click('.x-btn', 400)
        await click('[data-tut=side-attend]', 600)
        await shot('attend')
        await click('.attend-sheet .btn.primary', 400)
        await pg.wait_for_timeout(2000)
        await dismiss()
        await click('.x-btn', 400)
        await dismiss()
        await shot('hub_day')
        await click('.ptile', 800)
        await dismiss()
        await shot('hub_studio')
        await click('.btn.live', 500)
        # 라이브
        await pg.wait_for_timeout(2500)
        print('SKILL', await pg.evaluate("() => { const b=document.querySelector('.react.skill'); if(!b) return null; const c=[...b.children].map(e=>{const s=getComputedStyle(e); const r=e.getBoundingClientRect(); return [e.tagName,Math.round(r.left),Math.round(r.top),s.zIndex,s.position,s.color,Math.round(r.width),Math.round(r.height),e.textContent]}); const R=b.getBoundingClientRect(); return [b.className,Math.round(R.left),Math.round(R.top),Math.round(R.width), getComputedStyle(b,'::before').background.slice(0,80), c]; }"))
        t = 0
        shots = {8: 'live_early', 40: 'live_mid', 90: 'live_late'}
        for i in range(600):
            if await pg.locator('.live-end').count():
                break
            if await pg.locator('.event-card').count():
                if 'card' not in [s for s in shots.values()]:
                    await shot('live_card', False); shots[-1] = 'card'
                await pg.wait_for_timeout(300)
                await click('.opt:not([disabled])', 300)
                continue
            w = pg.locator('.react.want')
            if await w.count():
                await w.first.click(force=True)
            await pg.wait_for_timeout(150)
            t += 1
            if t in shots:
                await shot(shots[t], t == 8)
        await pg.wait_for_timeout(900)
        await shot('live_end', False)
        await click('.live-end .btn', 1500)
        await dismiss()
        await shot('recap')
        await click('.recap .btn', 700)
        await dismiss()
        await shot('evening')
        await click('.etile', 300)
        await click('.ev-detail .btn', 700)
        await dismiss()
        await shot('night')
        await click('.hud-prof', 700)
        await shot('channel')
        print('ERRORS', errs[:10])
        await b.close()

asyncio.run(main())
