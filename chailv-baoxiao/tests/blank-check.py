from playwright.sync_api import sync_playwright
import pathlib
normal=(pathlib.Path('dist')/'差旅报销簿.html').resolve().as_uri()
blank=(pathlib.Path('dist')/'差旅报销簿_空白版.html').resolve().as_uri()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    ctx=b.new_context(viewport={'width':390,'height':844})
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(normal); pg.wait_for_timeout(300)
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(300)
    pg.click('button[data-act="load-demo"]'); pg.wait_for_timeout(300)
    pg.evaluate("db.profile.name='私有数据'; db.trips[0].dest='私有出差'; saveDB()")
    print('normal trips', pg.evaluate('db.trips.length'), 'key', pg.evaluate("localStorage.getItem('chailv-baoxiao-v1') ? 'yes':'no'"))
    pg.goto(blank); pg.wait_for_timeout(500)
    print('blank trips', pg.evaluate('db.trips.length'), 'profile', pg.evaluate('db.profile.name'), 'version', pg.evaluate('APP_VERSION'))
    print('blank key', pg.evaluate("localStorage.getItem('chailv-baoxiao-blank-v1') ? 'yes':'no'"))
    print('empty text', '这个月还没有出差记录' in pg.inner_text('#view'))
    # create a trip in blank version
    pg.click('.empty button[data-act="new-trip"]'); pg.wait_for_timeout(250)
    pg.fill('input[name="dest"]','测试'); pg.fill('input[name="start"]','2026-11-02'); pg.fill('input[name="end"]','2026-11-02')
    pg.click('button[form="trip-form"]'); pg.wait_for_timeout(300)
    pg.reload(); pg.wait_for_timeout(300)
    print('blank persist', pg.evaluate("db.trips.length"), pg.evaluate("db.trips[0] && db.trips[0].dest"))
    print('errors', errs)
    b.close()
