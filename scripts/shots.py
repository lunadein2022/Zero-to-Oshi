import asyncio, os
from playwright.async_api import async_playwright

URL = 'http://localhost:4173/'
OUT = '/tmp/shots/'


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(URL)
        await pg.wait_for_timeout(1800)
        await pg.screenshot(path=OUT + '01_title.png')
        await pg.get_by_text('새로 시작').click(force=True)
        await pg.wait_for_timeout(700)
        await pg.screenshot(path=OUT + '02_select_luna.png')
        await pg.locator('.nav-arrow.r').click(force=True)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + '03_select_momo.png')
        await pg.locator('.nav-arrow.r').click(force=True)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + '04_select_mint.png')
        await pg.locator('.nav-arrow.r').click(force=True)  # 다시 루나... 모모로 플레이
        await pg.locator('.nav-arrow.r').click(force=True)
        await pg.wait_for_timeout(400)
        await pg.locator('.debut-card .btn.primary').click(force=True)
        await pg.wait_for_timeout(700)
        await pg.screenshot(path=OUT + '05_intro.png')
        while await pg.locator('.modal').count():
            await pg.locator('.modal .opt, .modal .btn.primary').first.click(force=True)
            await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '06_studio.png')
        await pg.locator('.btn.live').click(force=True)
        await pg.wait_for_timeout(300)
        # 실시간 반응: 대기 중인 무드 버튼 누르기
        shot = 0
        for i in range(400):
            if await pg.locator('.live-end').count():
                break
            if await pg.locator('.event-card').count():
                if shot == 1:
                    await pg.screenshot(path=OUT + '08_card.png'); shot = 2
                await pg.wait_for_timeout(300)
                await pg.locator('.opt:not([disabled])').first.click(force=True)
                continue
            want = pg.locator('.react.want')
            if await want.count():
                await want.first.click(force=True)
            if await pg.locator('.react.skill.ready').count() and i % 5 == 0:
                await pg.locator('.react.skill').click(force=True)
                await pg.wait_for_timeout(700)
                if shot == 0:
                    await pg.screenshot(path=OUT + '07_live_aim.png')
                await pg.locator('.react.skill').click(force=True)
            if i == 40:
                await pg.screenshot(path=OUT + '07b_live.png')
                if shot == 0: shot = 1
            if i == 41 and shot == 0:
                shot = 1
            await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + '09_live_end.png')
        await pg.locator('.live-end .btn.primary').click(force=True)
        await pg.wait_for_timeout(1400)
        await pg.screenshot(path=OUT + '10_recap.png')
        await pg.locator('.btn.primary.big').click(force=True)
        await pg.wait_for_timeout(400)
        await pg.get_by_text('세팅 작업').click(force=True)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '11_evening.png')
        await pg.get_by_text('휴식').first.click(force=True)
        await pg.wait_for_timeout(200)
        await pg.locator('.panel .btn.primary.big').click(force=True)
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + '12_night.png')
        await pg.get_by_text('잠자기').click(force=True)
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT + '13_report.png')
        for _ in range(10):
            if not await pg.locator('.modal, .cutin').count():
                break
            if await pg.locator('.cutin').count():
                await pg.locator('.cutin').click(force=True)
            else:
                await pg.locator('.modal .opt, .modal .btn.primary').first.click(force=True)
            await pg.wait_for_timeout(350)
        await pg.screenshot(path=OUT + '14_day.png')
        await pg.get_by_role('button', name='채널').click(force=True)
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT + '15_channel.png')
        await pg.get_by_role('button', name='도감').click(force=True)
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT + '16_collect.png')
        await pg.get_by_text('🎁 굿즈').click(force=True)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '17_goods.png')
        # 장 승급 컷인 + 배드엔딩 강제
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('zto.save.v1')); s.stamina = 1; s.phase='day'; s.dayAction=null; s.noticeQueue=[]; localStorage.setItem('zto.save.v1', JSON.stringify(s)); }""")
        await pg.reload()
        await pg.wait_for_timeout(900)
        await pg.get_by_text('이어하기').click(force=True)
        await pg.wait_for_timeout(300)
        await pg.get_by_text('알바 출근').click(force=True)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + '18_bad.png')
        await pg.locator('.btn.snap').first.click(force=True)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + '19_rewound.png')
        print('errors', errs)
        await b.close()

asyncio.run(main())
