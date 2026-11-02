from playwright.sync_api import sync_playwright
from pypdf import PdfReader
from datetime import date, timedelta
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / '差旅报销簿.html').as_uri()
SHOTS = ROOT / 'docs' / 'images'
SHOTS.mkdir(exist_ok=True)
results = []
console_errors = []

def check(name, cond, detail=''):
    results.append({'test': name, 'ok': bool(cond), 'detail': str(detail)[:400]})
    print(('PASS ' if cond else 'FAIL ') + name + ((' | ' + str(detail)[:160]) if detail and not cond else ''))

def run(pg):
    # T1 empty
    pg.goto(URL); pg.wait_for_timeout(300)
    today = pg.evaluate('isoToday()')
    yday = (date.fromisoformat(today) - timedelta(days=1)).isoformat()
    pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(300)
    empty = pg.inner_text('#view')
    check('T1 空态引导', '这个月还没有出差记录' in empty and '先看看示例' in empty)

    # T2 demo
    pg.click('button[data-act="load-demo"]')
    pg.wait_for_timeout(400)
    check('T2 载入示例', pg.locator('.trip').count() >= 1 and '示例数据' in pg.inner_text('#view'))
    check('T2b 示例 4 条', pg.evaluate('db.trips.length') == 4)

    # T3 新建出差
    pg.click('.fab')
    pg.wait_for_timeout(250)
    check('T3 出差弹层打开', pg.locator('#trip-form').count() == 1)
    pg.click('button[form="trip-form"]')
    pg.wait_for_timeout(200)
    check('T3b 必填校验', '请填写目的地' in pg.inner_text('#trip-form') and pg.locator('#trip-form').count() == 1)
    pg.fill('input[name="dest"]', '成都')
    pg.fill('input[name="start"]', yday)
    pg.fill('input[name="end"]', today)
    pg.select_option('select[name="mealStd"]', '30')
    pg.evaluate("document.getElementById('toast-root').innerHTML=''")
    pg.screenshot(path=str(SHOTS / '12-new-trip-modal.png'))
    pg.click('button[form="trip-form"]')
    pg.wait_for_timeout(400)
    check('T3c 创建后进入详情', '成都' in pg.inner_text('#view') and '/trip/' in pg.url)
    detail = pg.inner_text('#view')
    check('T3d 天数与补贴', '2 天' in detail and '¥60.00' in detail, detail[:160])
    check('T3e 无预借与应补', '预借' not in detail and '应补' not in detail and '应退' not in detail)

    # T4 添加票据
    pg.click('button[data-act="add-receipt"]')
    pg.wait_for_timeout(250)
    pg.click('#cat-seg button[data-pick-cat="flight"]')
    pg.fill('input[name="amount"]', '1200')
    pg.fill('input[name="note"]', 'CA4102 首都T3 → 天府T2')
    pg.click('button[form="receipt-form"]')
    pg.wait_for_timeout(350)
    detail = pg.inner_text('#view')
    check('T4 票据计入合计', '¥1,260.00' in detail and 'CA4102' in detail)

    # T5 照片上传
    pg.click('button[data-act="add-receipt"]')
    pg.wait_for_timeout(250)
    pg.click('#cat-seg button[data-pick-cat="local"]')
    pg.fill('input[name="amount"]', '50')
    pg.fill('input[name="note"]', '机场往返打车')
    pg.set_input_files('#photo-file', str(ROOT / 'tests' / 'fixtures' / 'receipt.png'))
    pg.wait_for_timeout(900)
    check('T5 照片预览', pg.locator('.att-row img.att-thumb').count() == 1)
    pg.evaluate("document.getElementById('toast-root').innerHTML=''")
    pg.screenshot(path=str(SHOTS / '13-receipt-modal-photo.png'))
    pg.click('button[form="receipt-form"]')
    pg.wait_for_timeout(400)
    check('T5b 列表缩略图', pg.locator('.rthumb img').count() >= 1)
    check('T5c 合计更新', '¥1,310.00' in pg.inner_text('#view'))
    pg.locator('.rthumb img').first.click()
    pg.wait_for_timeout(250)
    check('T5d 照片查看', pg.locator('#modal-root img').count() >= 1)
    pg.click('[data-act="close-modal"]')
    pg.wait_for_timeout(200)

    # T7 首页标记已报销
    trip_id = pg.evaluate("db.trips.find(t=>t.dest==='成都').id")
    pg.goto(URL + '#/home'); pg.wait_for_timeout(350)
    pg.locator(f'.trip [data-act="mark-paid-home"][data-id="{trip_id}"]').click()
    pg.wait_for_timeout(400)
    check('T7 首页标记已报销', pg.evaluate("db.trips.find(t=>t.dest==='成都').status") == 'paid' and '已报销' in pg.inner_text('.trip'))
    pg.goto(URL + '#/trip/' + trip_id); pg.wait_for_timeout(350)
    check('T7b 详情显示已报销', '已报销' in pg.inner_text('.stamp'))
    check('T7c 已报销只读', pg.locator('button[data-act="add-receipt"]').count() == 0 and pg.locator('button[data-act="edit-trip"]').is_disabled())
    pg.evaluate("document.getElementById('toast-root').innerHTML=''")
    pg.screenshot(path=str(SHOTS / '16-paid-locked.png'), full_page=True)
    pg.click('button[data-act="revert-paid"]')
    pg.wait_for_timeout(250)
    pg.click('[data-confirm="ok"]')
    pg.wait_for_timeout(300)
    check('T7d 撤销回未报销', '未报销' in pg.inner_text('.stamp'))

    # T8 持久化
    pg.reload(); pg.wait_for_timeout(400)
    check('T8 刷新后数据仍在', pg.evaluate("!!db.trips.find(t=>t.dest==='成都')"))

    # T9 删除票据
    pg.goto(URL + '#/trip/' + trip_id); pg.wait_for_timeout(350)
    before = pg.locator('.rrow').count()
    pg.locator('.rrow [data-act="del-receipt"]').last.click()
    pg.wait_for_timeout(250)
    pg.click('[data-confirm="ok"]')
    pg.wait_for_timeout(300)
    after = pg.locator('.rrow').count()
    check('T9 删除票据与重算', after == before - 1 and '¥1,260.00' in pg.inner_text('#view'), f'{before}->{after}')

    # T10 月度 + CSV
    pg.goto(URL + '#/month'); pg.wait_for_timeout(400)
    month = pg.inner_text('#view')
    check('T10 月度汇总', '月度汇总' in month and '分类构成' in month and '成都' in month)
    with pg.expect_download() as dl:
        pg.click('button[data-act="export-csv"]')
    csv = dl.value
    csv_path = ROOT / 'tests' / 'export-test.csv'
    csv.save_as(str(csv_path))
    text = csv_path.read_text(encoding='utf-8-sig')
    check('T10b CSV 导出', '成都' in text and '飞机费' in text and text.count('\n') >= 2, text[:80])
    pg.screenshot(path=str(SHOTS / '17-month.png'), full_page=True)

    # T11 JSON 备份 / 恢复
    with pg.expect_download() as dl2:
        pg.goto(URL + '#/settings'); pg.wait_for_timeout(300)
        pg.click('button[data-act="export-json"]')
    backup = ROOT / 'tests' / 'backup-test.json'
    dl2.value.save_as(str(backup))
    data = json.loads(backup.read_text(encoding='utf-8'))
    check('T11 备份内容', len(data['trips']) >= 5)
    pg.goto(URL + '#/settings'); pg.wait_for_timeout(250)
    pg.click('button[data-act="clear-all"]')
    pg.wait_for_timeout(250)
    pg.click('[data-confirm="ok"]')
    pg.wait_for_timeout(300)
    check('T11b 清空', pg.evaluate('db.trips.length') == 0)
    pg.goto(URL + '#/settings'); pg.wait_for_timeout(300)
    pg.set_input_files('#import-file', str(backup))
    pg.wait_for_timeout(400)
    pg.click('[data-confirm="ok"]')
    pg.wait_for_timeout(400)
    check('T11c 导入恢复', pg.evaluate("!!db.trips.find(t=>t.dest==='成都')"))

    # T12 设置保存
    pg.goto(URL + '#/settings'); pg.wait_for_timeout(300)
    pg.fill('input[name="name"]', '王小明')
    pg.fill('input[name="dept"]', '产品设计部')
    pg.fill('input[name="title"]', '产品经理')
    pg.select_option('select[name="mealStd"]', '40')
    pg.fill('input[name="hotelStd"]', '400')
    pg.click('#settings-form button[type="submit"]')
    pg.wait_for_timeout(300)
    prof = pg.evaluate('db.profile')
    check('T12 档案与标准保存', prof['name'] == '王小明' and prof['mealStd'] == 40 and prof['hotelStd'] == 400, prof)
    check('T12b 旧记录标准不变', pg.evaluate("db.trips.find(t=>t.dest==='成都').mealStd") == 30)
    pg.evaluate("document.getElementById('toast-root').innerHTML=''")
    pg.screenshot(path=str(SHOTS / '18-settings.png'), full_page=True)

    # T15 离线
    pg.goto(URL + '#/home'); pg.wait_for_timeout(300)
    pg.context.set_offline(True)
    pg.reload(); pg.wait_for_timeout(500)
    check('T15 断网可用', pg.locator('.trip').count() >= 1 and '本月总览' in pg.inner_text('#view'))
    pg.context.set_offline(False)

    # T16 移动端横向溢出
    over = pg.evaluate("({w:document.documentElement.scrollWidth, i:window.innerWidth})")
    check('T16 无横向溢出（总览）', over['w'] <= over['i'], over)
    for route in ['#/month', '#/settings', '#/trip/' + trip_id]:
        pg.goto(URL + route); pg.wait_for_timeout(300)
        o = pg.evaluate("({w:document.documentElement.scrollWidth, i:window.innerWidth})")
        check('T16 无横向溢出 ' + route, o['w'] <= o['i'], o)

    # T19 示例数据清除
    pg.goto(URL + '#/home'); pg.wait_for_timeout(300)
    if pg.locator('button[data-act="clear-demo"]').count():
        pg.click('button[data-act="clear-demo"]'); pg.wait_for_timeout(250)
        pg.click('[data-confirm="ok"]'); pg.wait_for_timeout(350)
    check('T19 清除示例保留真实记录', pg.evaluate("db.trips.every(t=>!t.demo) && !!db.trips.find(t=>t.dest==='成都')"))

    # T20 已删除字段与 30/40 伙食标准
    pg.goto(URL + '#/home'); pg.wait_for_timeout(250)
    pg.click('.fab'); pg.wait_for_timeout(250)
    form_text = pg.inner_text('#trip-form')
    check('T20 出差表单无已删字段', '出差事由' not in form_text and '预借' not in form_text
          and pg.locator('#trip-form input[name="purpose"], #trip-form input[name="advance"]').count() == 0)
    check('T20b 伙食标准可选 30/40', pg.locator('#trip-form select[name="mealStd"] option').count() == 2)
    pg.click('[data-act="close-modal"]'); pg.wait_for_timeout(200)
    pg.goto(URL + '#/trip/' + trip_id); pg.wait_for_timeout(300)
    check('T20c 详情有 30/40 切换', pg.locator('.rate-toggle button').count() == 2)
    pg.click('.rate-toggle button[data-std="40"]'); pg.wait_for_timeout(300)
    check('T20d 切换标准重算补贴', pg.evaluate("db.trips.find(t=>t.dest==='成都').mealStd") == 40 and '¥1,280.00' in pg.inner_text('#view'))
    pg.goto(URL + '#/month'); pg.wait_for_timeout(300)
    check('T20g 月度表已移除事由列', '事由' not in pg.inner_text('.sum-table'))

    # T21 PDF 附件
    pg.goto(URL + '#/trip/' + trip_id); pg.wait_for_timeout(300)
    pg.click('button[data-act="add-receipt"]'); pg.wait_for_timeout(250)
    pg.click('#cat-seg button[data-pick-cat="misc"]')
    pg.fill('input[name="amount"]', '88')
    pg.fill('input[name="note"]', '电子发票 PDF')
    pg.set_input_files('#photo-file', str(ROOT / 'tests' / 'fixtures' / 'invoice.pdf'))
    pg.wait_for_timeout(900)
    check('T21 PDF 附件预览', pg.locator('.att-thumb.pdf').count() == 1)
    pg.evaluate("document.getElementById('toast-root').innerHTML=''")
    pg.screenshot(path=str(SHOTS / '19-receipt-pdf.png'))
    pg.click('button[form="receipt-form"]'); pg.wait_for_timeout(400)
    check('T21b PDF 入列表并计入合计', pg.locator('.rthumb .pdf-tag').count() >= 1 and '¥1,368.00' in pg.inner_text('#view'))
    check('T21c PDF 原样存储', pg.evaluate("db.trips.find(t=>t.dest==='成都').receipts.slice(-1)[0].attachments[0].data").startswith('data:application/pdf'))
    pg.locator('.rthumb .pdf-tag').first.click(); pg.wait_for_timeout(300)
    check('T21d PDF 查看弹层', pg.locator('.pdf-box').count() == 1)
    with pg.expect_download() as pdf_dl:
        pg.click('button[data-act="download-att"]')
    check('T21e PDF 下载', pdf_dl.value.suggested_filename.endswith('.pdf'), pdf_dl.value.suggested_filename)
    pg.click('[data-act="close-modal"]'); pg.wait_for_timeout(200)
    # T22 发票可多张 + 行程单可选
    pg.goto(URL + '#/trip/' + trip_id); pg.wait_for_timeout(300)
    pg.locator('.rrow [data-act="edit-receipt"]').last.click(); pg.wait_for_timeout(300)
    check('T22 非飞机/市内不显示行程单', pg.locator('#iti-wrap.hidden').count() == 1)
    check('T22a 发票添加入口', pg.locator('.att-add[data-role="invoice"]').count() == 1)
    with pg.expect_file_chooser() as fc:
        pg.click('.att-add[data-role="invoice"]')
    fc.value.set_files(str(ROOT / 'tests' / 'fixtures' / 'receipt.png'))
    pg.wait_for_timeout(900)
    check('T22b 加一张发票张数变 2', '2 张' in pg.inner_text('#sheet-count'))
    pg.click('#cat-seg button[data-pick-cat="local"]'); pg.wait_for_timeout(250)
    check('T22c 市内类别显示行程单', pg.locator('#iti-wrap:not(.hidden)').count() == 1)
    with pg.expect_file_chooser() as fc2:
        pg.click('.att-add[data-role="itinerary"]')
    fc2.value.set_files(str(ROOT / 'tests' / 'fixtures' / 'receipt.png'))
    pg.wait_for_timeout(900)
    check('T22d 行程单不影响张数', pg.locator('.att-row').count() == 3 and '2 张' in pg.inner_text('#sheet-count'))
    pg.evaluate("document.getElementById('toast-root').innerHTML=''")
    pg.screenshot(path=str(SHOTS / '21-receipt-dual-attach.png'))
    pg.click('button[form="receipt-form"]'); pg.wait_for_timeout(400)
    check('T22e 存入 3 个附件且张数为 2', pg.evaluate("db.trips.find(t=>t.dest==='成都').receipts.slice(-1)[0].attachments.length") == 3 and pg.evaluate("db.trips.find(t=>t.dest==='成都').receipts.slice(-1)[0].sheets") == 2)
    pg.locator('.rthumb .att-count').first.click(); pg.wait_for_timeout(300)
    check('T22f 附件画廊三项', pg.locator('.att-block').count() == 3)
    pg.click('[data-act="close-modal"]'); pg.wait_for_timeout(200)

    # T23 票据按日期分组
    check('T23 票据按日期分组', pg.locator('.date-head').count() >= 1 and '11月2日' in pg.inner_text('.date-head'))
    check('T23b 日期组显示笔数与金额', '2 笔' in pg.inner_text('.date-head') and '¥1,288.00' in pg.inner_text('.date-head'))

    # T24 单张发票导出 PDF
    with pg.expect_download() as d1:
        pg.locator('.rrow [data-act="export-invoice-pdf"]').first.click()
    p1 = ROOT / 'tests' / 'export-single.pdf'
    d1.value.save_as(str(p1))
    check('T24 单张票据的多张发票合并 PDF', len(PdfReader(str(p1)).pages) == 2 and d1.value.suggested_filename.startswith('发票_'), d1.value.suggested_filename)

    # T25 全部发票合并导出
    pg.locator('.rrow [data-act="edit-receipt"]').first.click(); pg.wait_for_timeout(300)
    with pg.expect_file_chooser() as fc2:
        pg.click('.att-add[data-role="invoice"]')
    fc2.value.set_files(str(ROOT / 'tests' / 'fixtures' / 'receipt.png'))
    pg.wait_for_timeout(900)
    pg.click('button[form="receipt-form"]'); pg.wait_for_timeout(400)
    with pg.expect_download() as d2:
        pg.click('[data-act="export-trip-invoices"]')
    p2 = ROOT / 'tests' / 'export-all.pdf'
    d2.value.save_as(str(p2))
    check('T25 全部发票合并 PDF', len(PdfReader(str(p2)).pages) == 3 and d2.value.suggested_filename.startswith('差旅发票_'), d2.value.suggested_filename)
    check('T25b 导出按钮存在', pg.locator('[data-act="export-invoice-pdf"]').count() == 2)
    detail = pg.inner_text('#view')
    check('T26 出差附件合计含行程单', '附件合计' in detail and '4 张' in detail and '发票 3' in detail and '行程单 1' in detail, detail[:260])

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, accept_downloads=True)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: console_errors.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: console_errors.append('console: ' + m.text) if m.type == 'error' else None)
        try:
            run(pg)
        except Exception as e:
            check('运行中断', False, repr(e))
            pg.screenshot(path=str(ROOT / 'docs' / 'images' / 'error-state.png'))
        finally:
            check('T18 控制台无错误', len(console_errors) == 0, console_errors[:5])
            b.close()
    passed = sum(1 for r in results if r['ok'])
    out = {'total': len(results), 'passed': passed, 'failed': len(results) - passed, 'results': results, 'console_errors': console_errors}
    (ROOT / 'tests' / 'results.json').write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f"\n{passed}/{len(results)} passed")
    return 0 if passed == len(results) else 1

if __name__ == '__main__':
    sys.exit(main())
