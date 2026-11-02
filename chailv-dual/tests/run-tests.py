from playwright.sync_api import sync_playwright
from pypdf import PdfReader
from pathlib import Path
import json, re

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
WEB = (DIST / '差旅报销簿_网页端.html').resolve()
APP = (DIST / '差旅报销簿_App端.html').resolve()
FIX = ROOT / 'tests' / 'fixtures'
OUT = ROOT / 'tests' / 'out'
OUT.mkdir(exist_ok=True)
results=[]
def check(name, cond, detail=''):
    results.append({'name':name,'ok':bool(cond),'detail':str(detail)[:300]})

def setup(pg):
    pg.on('dialog', lambda d: d.accept())

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')

    # ---------- WEB ----------
    ctx=b.new_context(viewport={'width':1440,'height':900}, accept_downloads=True)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); setup(pg)
    pg.goto(WEB.as_uri()); pg.wait_for_timeout(400)
    check('W1 空态', pg.locator('[data-action="load-demo"]').count() >= 1)
    pg.locator('[data-action="load-demo"]').first.click(); pg.wait_for_timeout(350)
    check('W2 示例 4 条', pg.locator('#trip-rows tr').count() == 4)
    check('W3 未报销金额', pg.inner_text('#hero-amount').strip() == '¥3,387.00', pg.inner_text('#hero-amount'))
    check('W4 全部月份切换', (pg.locator('[data-action="toggle-all"]').click() or True) and pg.locator('#trip-rows tr').count() == 4)
    pg.locator('#trip-rows tr[data-id="demo-hz"]').click(); pg.wait_for_timeout(250)
    check('W5 选中杭州', pg.locator('#detail h2').inner_text() == '杭州')
    check('W6 合计与公式', '1,247.00' in pg.inner_text('#detail') and '票据 ¥1,187.00 + 自动补助 ¥60.00' in pg.inner_text('#detail'))
    pg.locator('#detail [data-action="add-receipt"]').click(); pg.wait_for_timeout(250)
    pg.fill('#amount','88'); pg.fill('#receipt-note','测试发票')
    with pg.expect_file_chooser() as fc: pg.locator('[data-action="add-invoice"]').click()
    fc.value.set_files(str(FIX/'receipt.png')); pg.wait_for_timeout(900)
    with pg.expect_file_chooser() as fc2: pg.locator('[data-action="add-invoice"]').click()
    fc2.value.set_files(str(FIX/'invoice.pdf')); pg.wait_for_timeout(900)
    check('W7 多张发票张数', pg.inner_text('#sheet-count').strip() == '2 张', pg.inner_text('#sheet-count'))
    pg.locator('[data-action="save-receipt"]').click(); pg.wait_for_timeout(350)
    check('W8 票据入库', pg.locator('#detail .receipt-line').count() == 6)
    check('W9 附件入库', pg.evaluate("db.trips.find(t=>t.id==='demo-hz').receipts[0].attachments.length") == 2)
    with pg.expect_download() as d1:
        pg.locator('#detail [data-action="export"]').click(); pg.wait_for_timeout(150); pg.locator('[data-action="export-trip"]').first.click()
    p1=OUT/'web-all.pdf'; d1.value.save_as(str(p1)); pg.wait_for_timeout(500)
    check('W10 全部发票 PDF', len(PdfReader(str(p1)).pages) == 8 and d1.value.suggested_filename.startswith('差旅发票_'), d1.value.suggested_filename)
    pg.locator('#detail [data-receipt]').first.click(); pg.wait_for_timeout(250)
    with pg.expect_download() as d2:
        pg.locator('[data-action="export-receipt"]').click()
    p2=OUT/'web-one.pdf'; d2.value.save_as(str(p2)); pg.wait_for_timeout(300)
    check('W11 单张合并 PDF', len(PdfReader(str(p2)).pages) == 2)
    pg.locator('.modal-close').click(); pg.wait_for_timeout(150)
    pg.locator('#detail [data-action="mark-paid"]').click(); pg.wait_for_timeout(300)
    check('W12 标记已报销', '已报销' in pg.inner_text('#detail .stamp'))
    check('W13 存储写入', pg.evaluate("JSON.parse(localStorage.getItem('chailv-web-v1')).trips.find(t=>t.id==='demo-hz').status") == 'paid')
    pg.locator('#detail [data-action="revert-paid"]').click(); pg.wait_for_timeout(250)
    check('W14 撤销', '未报销' in pg.inner_text('#detail .stamp'))
    with pg.expect_download() as d3:
        pg.locator('[data-action="export-csv"]').first.click()
    csvp=OUT/'web.csv'; d3.value.save_as(str(csvp))
    check('W15 CSV', '杭州' in csvp.read_text(encoding='utf-8') and d3.value.suggested_filename.endswith('.csv'))
    pg.locator('[data-action="new-trip"]').first.click(); pg.wait_for_timeout(200)
    pg.fill('#trip-form input[name="dest"]','南京'); pg.locator('#trip-form button[type="submit"]').click(); pg.wait_for_timeout(300)
    check('W16 新建出差', '南京' in pg.inner_text('#detail h2'))
    pg.locator('#detail [data-action="delete-trip"]').click(); pg.wait_for_timeout(300)
    check('W17 删除出差', '南京' not in pg.inner_text('#trip-rows'))
    pg.reload(); pg.wait_for_timeout(400)
    check('W18 刷新持久化', pg.locator('#trip-rows tr').count() == 4 and '南京' not in pg.inner_text('#trip-rows'))
    check('W19 无控制台错误', len(errs)==0, errs[:2])
    ctx.close()

    # ---------- APP ----------
    ctx=b.new_context(viewport={'width':390,'height':844}, accept_downloads=True)
    pg=ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); setup(pg)
    pg.goto(APP.as_uri()); pg.wait_for_timeout(400)
    pg.locator('[data-action="load-demo"]').first.click(); pg.wait_for_timeout(350)
    check('A1 示例 4 条', pg.locator('.trip-card').count() == 4)
    check('A2 未报销金额', pg.inner_text('.balance-amount').strip() == '¥3,387.00', pg.inner_text('.balance-amount'))
    pg.locator('[data-trip="demo-hz"]').click(); pg.wait_for_timeout(250)
    check('A3 详情', '杭州' in pg.inner_text('#detail-scroll h1'))
    check('A4 公式', '票据 ¥1,187.00 + 自动补助 ¥60.00' in pg.inner_text('#detail-scroll'))
    pg.locator('#detail-scroll [data-action="add-receipt"]').click(); pg.wait_for_timeout(250)
    pg.fill('#amount','88'); pg.fill('#receipt-note','测试发票')
    with pg.expect_file_chooser() as fc: pg.locator('[data-action="add-invoice"]').click()
    fc.value.set_files(str(FIX/'receipt.png')); pg.wait_for_timeout(900)
    with pg.expect_file_chooser() as fc2: pg.locator('[data-action="add-invoice"]').click()
    fc2.value.set_files(str(FIX/'invoice.pdf')); pg.wait_for_timeout(900)
    check('A5 多张发票', pg.inner_text('#sheet-count').strip() == '2 张')
    pg.locator('[data-cat="train"]').click(); pg.wait_for_timeout(150)
    check('A6 火车隐藏行程单', not pg.locator('#itinerary-section').is_visible())
    pg.locator('[data-cat="flight"]').click(); pg.wait_for_timeout(150)
    check('A7 飞机显示行程单', pg.locator('#itinerary-section').is_visible())
    pg.locator('[data-action="save-receipt"]').click(); pg.wait_for_timeout(350)
    check('A8 票据入库', pg.locator('.receipt-row').count() == 6)
    check('A9 附件入库', pg.evaluate("db.trips.find(t=>t.id==='demo-hz').receipts[0].attachments.length") == 2)
    with pg.expect_download() as d4:
        pg.locator('#detail-bottom [data-action="export"]').click(); pg.wait_for_timeout(200); pg.locator('[data-action="do-export"]').click()
    p4=OUT/'app-all.pdf'; d4.value.save_as(str(p4)); pg.wait_for_timeout(500)
    check('A10 导出 PDF', len(PdfReader(str(p4)).pages) == 8)
    pg.locator('#detail-bottom [data-action="mark-paid"]').click(); pg.wait_for_timeout(300)
    check('A11 标记已报销', '已报销' in pg.inner_text('#detail-scroll'))
    check('A12 存储写入', pg.evaluate("JSON.parse(localStorage.getItem('chailv-app-v1')).trips.find(t=>t.id==='demo-hz').status") == 'paid')
    pg.locator('[data-action="back"]').click(); pg.wait_for_timeout(250)
    check('A13 首页印章同步', '已报销' in pg.inner_text('[data-trip="demo-hz"]'))
    pg.locator('[data-nav="settings"]').click(); pg.wait_for_timeout(200)
    with pg.expect_download() as d5:
        pg.locator('[data-action="export-backup"]').click()
    backp=OUT/'app-backup.json'; d5.value.save_as(str(backp))
    check('A14 备份 JSON', len(json.loads(backp.read_text())['trips']) == 4)
    pg.locator('.sheet-close').first.click(); pg.wait_for_timeout(150)
    pg.reload(); pg.wait_for_timeout(400)
    check('A15 刷新持久化', '已报销' in pg.inner_text('[data-trip="demo-hz"]'))
    check('A16 独立存储 key', pg.evaluate("localStorage.getItem('chailv-web-v1')") is None)
    check('A17 无控制台错误', len(errs)==0, errs[:2])
    ctx.close()
    b.close()

passed=sum(1 for r in results if r['ok'])
print(f'{passed}/{len(results)} passed')
for r in results:
    print(('PASS' if r['ok'] else 'FAIL'), r['name'], '' if r['ok'] else r['detail'])
(OUT/'results.json').write_text(json.dumps({'passed':passed,'total':len(results),'results':results}, ensure_ascii=False, indent=2))
