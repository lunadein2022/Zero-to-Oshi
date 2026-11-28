import asyncio, sys
from playwright.async_api import async_playwright

URL = 'http://localhost:4173/'
OUT = '/tmp/shots/'

async def main():
    import os
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.goto(URL)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + '01_title.png')
        await pg.get_by_text('새로 시작').click()
        await pg.wait_for_timeout(500)
        await pg.fill('input', '루나 데인')
        await pg.screenshot(path=OUT + '02_debut.png')
        await pg.get_by_text('루나 데인, 데뷔한다').click()
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + '03_intro.png')
        await pg.get_by_role('button', name='확인').click()
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT + '04_studio.png')
        await pg.get_by_text('● 방송 켜기').click()
        await pg.wait_for_timeout(300)
        await pg.get_by_role('button', name='4x').click()
        await pg.wait_for_timeout(5000)
        await pg.screenshot(path=OUT + '05_live.png')
        # 카드 기다리기
        for i in range(40):
            if await pg.locator('.event-card').count():
                break
            await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT + '06_card.png')
        await pg.locator('.opt').nth(1).click()
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=OUT + '07_after.png')
        for i in range(60):
            if await pg.get_by_text('방종하고 일지 보기').count():
                break
            if await pg.locator('.event-card').count():
                await pg.locator('.opt').first.click()
            await pg.wait_for_timeout(500)
        await pg.get_by_text('방종하고 일지 보기').click()
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT + '08_recap.png')
        await pg.get_by_text('저녁 시간으로').click()
        await pg.wait_for_timeout(400)
        await pg.get_by_text('클립 편집').click()
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '09_evening.png')
        await pg.get_by_text('클립 편집 하기').click()
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT + '10_night.png')
        await pg.get_by_text('잠자리에 든다').click()
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=OUT + '11_report.png')
        await pg.get_by_text('다음 날 아침').click()
        await pg.wait_for_timeout(400)
        while await pg.locator('.modal').count():
            btn = pg.locator('.modal .opt, .modal .btn.primary').first
            await btn.click()
            await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '12_day.png')
        await pg.get_by_role('button', name='채널').click()
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '13_channel.png')
        await pg.get_by_role('button', name='기록').click()
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT + '14_archive.png')
        # 배드엔딩 강제
        await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('zto.save.v1')); s.stamina = 1; s.phase='day'; s.dayAction=null; s.noticeQueue=[]; localStorage.setItem('zto.save.v1', JSON.stringify(s)); }""")
        await pg.reload()
        await pg.wait_for_timeout(800)
        await pg.get_by_text('이어하기').click()
        await pg.wait_for_timeout(300)
        await pg.get_by_text('알바 출근').click()
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + '15_bad.png', full_page=True)
        await pg.locator('.btn.snap').first.click()
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + '16_rewound.png')
        meta = await pg.evaluate("() => localStorage.getItem('zto.meta.v1')")
        print('meta', meta)
        print('errors', errs)
        await b.close()

asyncio.run(main())
