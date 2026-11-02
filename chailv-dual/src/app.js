/* App 端 UI：与 core.js 共用数据/计算/PDF */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const escUI = esc;
const state = { filter: 'all', ym: monthOf(isoToday()), selectedId: null };
let editSheet = null;
let fileMode = 'invoice';

function toast(text, type = '', ms = 2400) {
  const el = $('#toast'); if (!el) return;
  el.textContent = text; el.classList.add('on');
  el.style.background = type === 'err' ? 'var(--red)' : '';
  clearTimeout(toast._t); toast._t = setTimeout(() => { el.classList.remove('on'); el.style.background=''; }, ms);
}
function stamp(t) { return `<span class="stamp ${t.status === 'paid' ? 'green' : 'red'}">${t.status === 'paid' ? '已报销' : '未报销'}</span>`; }
function range(t) { return `${fmtShort(t.start)} – ${fmtShort(t.end)}`; }
function tripAtts(t) { return (t.receipts || []).reduce((s,r) => s + attachmentsOf(r).length, 0); }
function monthList() { return sortedTrips(db.trips.filter(t => monthOf(t.start) === state.ym)); }

/* ---------- 首页 ---------- */
function renderHome() {
  const list = monthList();
  const shown = list.filter(t => state.filter === 'all' || t.status === state.filter);
  const draft = list.filter(t => t.status === 'draft');
  const paid = list.filter(t => t.status === 'paid');
  const unpaid = draft.reduce((s,t) => s + totals(t).total, 0);
  const paidTotal = paid.reduce((s,t) => s + totals(t).total, 0);
  const draftAtts = draft.reduce((s,t) => s + tripAtts(t), 0);
  const ratio = unpaid + paidTotal ? Math.round(paidTotal / (unpaid + paidTotal) * 100) : 0;

  $('#app-date-text').textContent = `${fmtCN(isoToday())} · ${weekdayCN(isoToday())}`;
  const demoChip = $('#demo-chip'); if (demoChip) demoChip.hidden = !db.trips.some(t => t.demo);
  if ($('.avatar-btn')) $('.avatar-btn').textContent = (db.profile.name || '账').slice(0,1);
  $('.balance-amount').innerHTML = `¥${fmtNum(unpaid).replace(/\.00$/,'')}<span>.00</span>`;
  $('.balance-meta').textContent = `${draftAtts} 张附件 · 已报销 ${money(paidTotal)}`;
  $('.balance-count').textContent = `${draft.length} 次`;
  $('.balance-bar i').style.width = ratio + '%';
  $('.balance-labels').innerHTML = `<span>全部 ${list.length} 笔 · 已报 ${ratio}%</span><span>已报 ¥${fmtNum(paidTotal).replace(/\.00$/,'')}</span>`;
  $$('.filter').forEach(b => b.classList.toggle('on', b.dataset.filter === state.filter));
  $('[data-filter="all"] b').textContent = list.length;
  $('[data-filter="draft"] b').textContent = draft.length;
  $('[data-filter="paid"] b').textContent = paid.length;

  $('#trip-list').innerHTML = shown.length ? shown.map(t => {
    const p = totals(t);
    return `<button class="trip-card ${t.status === 'paid' ? 'paid' : ''}" data-trip="${t.id}">
      <span class="date-rail"><b>${t.start.slice(8)}</b><span>${Number(t.start.slice(5,7))}月</span></span>
      <span class="card-main">
        <span class="card-top"><h3>${esc(t.dest)}</h3>${stamp(t)}</span>
        <p class="card-sub">${range(t)} · ${p.days} 天 · ${esc(t.note || '无备注')}</p>
        <span class="card-foot"><span class="card-att"><svg><use href="#i-paperclip"/></svg>${p.atts} 张附件</span><span class="card-money"><small>合计</small>${money(p.total)}</span></span>
      </span>
    </button>`;
  }).join('') : `<div class="empty-home"><span>空</span><b>${state.filter === 'all' ? '这个月还没有出差' : '没有符合条件的记录'}</b><p>新建一条，或先看看示例。</p><div><button class="mini-solid" data-action="new-trip">新建出差</button><button class="mini-line" data-action="load-demo">看示例</button></div></div>`;
}
function openTrip(id) {
  const t = getTrip(id); if (!t) return;
  state.selectedId = id; showView('detail');
}
function showView(name) {
  $('#view-home').hidden = name !== 'home';
  $('#view-detail').hidden = name !== 'detail';
  if (name === 'detail') { renderDetail(); $$('.tab').forEach(t => t.classList.remove('on')); }
  else { $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.nav === 'home')); }
}
function renderDetail() {
  const t = getTrip(state.selectedId); if (!t) { showView('home'); return; }
  const p = totals(t);
  const groups = {};
  t.receipts.forEach(r => (groups[r.date] ||= []).push(r));
  $('#detail-scroll').innerHTML = `
    <div class="detail-title">
      <div><span class="detail-date">${t.start.replaceAll('-','.')} — ${t.end.replaceAll('-','.')}</span><h1>${esc(t.dest)}</h1><p>${esc(t.note || '无备注')} · ${p.days} 天 · ${p.atts} 张附件</p></div>
      ${stamp(t)}
    </div>
    <section class="total-card">
      <small>本次差旅合计</small>
      <strong><em>¥</em>${fmtNum(p.total).replace(/\.00$/,'')}<span style="font-size:12px;color:var(--muted)">.00</span></strong>
      <div class="total-formula">票据 ${money(receiptTotal(t))} + 自动补助 ${money(p.meal)}</div>
      <div class="total-break">
        <div><span>伙食补助</span><b>${money(p.meal)}</b></div>
        <div><span>住宿</span><b>${money(p.hotel)}</b></div>
        <div><span>交通及其他</span><b>${money(p.transport + p.misc)}</b></div>
      </div>
    </section>
    ${p.hotelOver > 0 ? `<div class="over-tip">住宿超标准 ${money(p.hotelOver)}（仅提示，按票据计入）</div>` : ''}
    <section class="detail-sec">
      <div class="sec-title"><h2>票据明细</h2><span class="sec-right"><em>${t.receipts.length} 笔 · ${p.atts} 张附件</em><button data-action="add-receipt">＋ 补一张</button></span></div>
      ${t.receipts.length ? Object.entries(groups).map(([date,list]) => `<div class="date-group"><div class="date-group-head"><b>${fmtShort(date)}</b><span>${list.length} 笔 · ${money(list.reduce((s,r)=>s+r.amount,0))}</span></div>${list.map(r => `<button class="receipt-row" data-receipt="${r.id}"><span class="cat-ico">${CATS[r.cat].short}</span><span class="receipt-main"><b>${esc(r.note || r.title || CATS[r.cat].label)}</b><span>${r.sheets} 张发票 · ${attachmentsOf(r).length} 个附件${attachmentsOf(r).some(a=>a.role==='itinerary')?' · 含行程单':''}</span></span><span class="receipt-money">${money(r.amount)}</span></button>`).join('')}</div>`).join('') : `<div class="empty-home" style="padding:24px 8px"><span>票</span><b>还没有票据</b><p>点右上“补一张”开始。</p></div>`}
    </section>
    <div class="detail-note"><span>记录编号 ${t.id.toUpperCase()}</span><span>合计含自动补助</span></div>`;
  $('#detail-bottom').innerHTML = `
    ${t.status === 'draft'
      ? `<button class="secondary" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button><button class="primary" data-action="mark-paid"><svg><use href="#i-stamp"/></svg>标记已报销</button>`
      : `<button class="secondary" data-action="revert-paid">撤销已报销</button><button class="primary" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button>`}`;
}

/* ---------- 通用弹层 ---------- */
function openSheet(html) {
  const r = $('#sheet-root');
  r.innerHTML = `<div class="sheet-back" data-action="close-sheet"></div><div class="sheet">${html}</div>`;
  r.classList.add('on');
}
function closeSheet() { const r=$('#sheet-root'); r.classList.remove('on'); r.innerHTML=''; editSheet=null; }

/* ---------- 票据 ---------- */
function openReceipt(receiptId = null) {
  const t = getTrip(state.selectedId); if (!t) return;
  const r = receiptId ? t.receipts.find(x => x.id === receiptId) : null;
  const atts = r ? attachmentsOf(r) : [];
  editSheet = {
    trip: t, receipt: r, cat: r ? r.cat : 'train',
    invoices: atts.filter(a => a.role === 'invoice').map(a => ({ ...a })),
    itineraries: atts.filter(a => a.role === 'itinerary').map(a => ({ ...a }))
  };
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>${r ? '修改票据' : '补一张票据'}</h2><p>${esc(t.dest)} · ${r ? fmtShort(r.date) : '今天'}</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body">
      <div class="field-label">类别 <em>发票张数自动统计</em></div>
      <div class="cat-grid">${CAT_ORDER.map(k => `<button class="cat-chip ${k===editSheet.cat?'on':''}" data-cat="${k}">${CATS[k].label}</button>`).join('')}</div>
      <div class="field-label">金额 <em>必填</em></div>
      <div class="amount-box"><span>¥</span><input id="amount" value="${r ? r.amount : ''}" inputmode="decimal" placeholder="0.00" aria-label="金额"></div>
      <div class="form-two" style="margin-top:10px">
        <div class="field"><label>票据日期</label><input id="date" type="date" value="${r ? r.date : isoToday()}"></div>
        <div class="field"><label>地点</label><input id="place" value="${r ? r.place : t.dest}"></div>
      </div>
      <div class="att-section">
        <div class="att-head"><b>发票附件</b><span class="count-pill" id="sheet-count">${Math.max(1, editSheet.invoices.length)} 张</span></div>
        <div id="invoice-list"></div>
        <button class="att-add" data-action="add-invoice"><svg><use href="#i-plus"/></svg>添加发票</button>
        <p class="att-hint">可多张；图片或 PDF，单个 PDF ≤2MB。</p>
      </div>
      <div class="att-section" id="itinerary-section">
        <div class="att-head"><b>行程单</b><span>飞机 / 市内可传，可选</span></div>
        <div id="itinerary-list"></div>
        <button class="att-add" data-action="add-itinerary"><svg><use href="#i-plus"/></svg>添加行程单</button>
      </div>
      <div class="sheet-section">
        <div class="field-label">备注 <em>车次、酒店、用途</em></div>
        <input class="note-input" id="receipt-note" value="${r ? esc(r.note) : ''}" placeholder="例如 G7501 杭州东 → 上海虹桥">
      </div>
      ${r ? `<div class="sheet-section"><button class="danger-link" data-action="delete-receipt">删除这张票据</button></div>` : ''}
    </div>
    <div class="sheet-foot"><button class="cancel" data-action="close-sheet">取消</button>${r ? `<button class="cancel" data-action="export-receipt">导出</button>` : ''}<button class="save" data-action="save-receipt"><svg><use href="#i-check"/></svg>保存票据</button></div>`);
  renderAtts();
}
function attRow(a, idx, role) {
  return `<div class="att-row">
    ${a.kind === 'image' ? `<img class="att-thumb" src="${a.data}" alt="发票预览">` : `<div class="att-thumb pdf">PDF</div>`}
    <div class="att-info"><b>${esc(a.name || (a.kind==='pdf'?'票据.pdf':'票据图片'))}</b><span>${role==='invoice'?'发票':'行程单'} · ${a.kind==='pdf'?'PDF':'图片'}</span></div>
    <button class="att-act" data-action="remove-${role}" data-i="${idx}">移除</button>
  </div>`;
}
function renderAtts() {
  if (!editSheet) return;
  $('#invoice-list').innerHTML = editSheet.invoices.map((a,i) => attRow(a,i,'invoice')).join('');
  $('#itinerary-list').innerHTML = editSheet.itineraries.map((a,i) => attRow(a,i,'itinerary')).join('');
  const showIti = keepsItinerary(editSheet.cat);
  $('#itinerary-section').style.display = showIti ? 'block' : 'none';
  $('#sheet-count').textContent = Math.max(1, editSheet.invoices.length) + ' 张';
}
async function pickFile(mode) {
  fileMode = mode;
  const input = $('#file-input'); input.value='';
  input.click();
}
$('#file-input').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value='';
  if (!file || !editSheet) return;
  try {
    toast('正在处理附件…');
    const a = await readAttachment(file);
    if (fileMode === 'invoice') editSheet.invoices.push(a);
    else editSheet.itineraries.push(a);
    renderAtts();
    toast(a.kind === 'pdf' ? 'PDF 已就绪' : '图片已就绪');
  } catch (err) { toast(err.message || '附件读取失败', 'err'); }
});
function saveReceipt() {
  if (!editSheet) return;
  const t = editSheet.trip;
  const amount = Number($('#amount').value);
  const date = $('#date').value;
  const place = $('#place').value.trim() || t.dest;
  const note = $('#receipt-note').value.trim();
  if (!Number.isFinite(amount) || amount <= 0) { toast('请输入大于 0 的金额', 'err'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('日期格式不正确', 'err'); return; }
  if (!keepsItinerary(editSheet.cat)) editSheet.itineraries = [];
  const attachments = [
    ...editSheet.invoices.map(a => ({ role:'invoice', kind:a.kind, data:a.data, name:a.name||'' })),
    ...editSheet.itineraries.map(a => ({ role:'itinerary', kind:a.kind, data:a.data, name:a.name||'' }))
  ];
  const data = { cat: editSheet.cat, amount: r2(amount), date, place, note, sheets: Math.max(1, editSheet.invoices.length), attachments };
  if (editSheet.receipt) Object.assign(editSheet.receipt, data);
  else t.receipts.unshift({ id: uid(), ...data });
  saveDB();
  closeSheet(); renderHome(); showView('detail'); renderDetail(); toast('票据已保存');
}
function removeReceipt() {
  if (!editSheet || !editSheet.receipt) return;
  const t = editSheet.trip;
  if (!confirm('删除这张票据？')) return;
  t.receipts = t.receipts.filter(r => r.id !== editSheet.receipt.id);
  saveDB(); closeSheet(); renderDetail(); renderHome(); toast('票据已删除');
}

/* ---------- 出差 ---------- */
function openTripSheet(edit = false) {
  const t = edit ? getTrip(state.selectedId) : null;
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>${edit ? '编辑出差' : '新建一次出差'}</h2><p>一条记录对应一次出差，票据之后再补。</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <form class="sheet-body" id="trip-form">
      <div class="field-label">目的地 <em>必填</em></div>
      <input class="note-input" name="dest" required value="${t ? esc(t.dest) : ''}" placeholder="例如 杭州">
      <div class="form-two" style="margin-top:10px">
        <div class="field"><label>开始日期</label><input name="start" type="date" value="${t ? t.start : isoToday()}"></div>
        <div class="field"><label>结束日期</label><input name="end" type="date" value="${t ? t.end : addDaysISO(isoToday(),1)}"></div>
      </div>
      <div class="form-two" style="margin-top:10px">
        <div class="field"><label>伙食标准</label><select name="mealStd"><option value="30" ${t&&t.mealStd==30?'selected':''}>30 元 / 天</option><option value="40" ${t&&t.mealStd==40?'selected':''}>40 元 / 天</option></select></div>
        <div class="field"><label>住宿标准 / 晚</label><input name="hotelStd" type="number" min="0" step="10" value="${t ? t.hotelStd : db.profile.hotelStd}"></div>
      </div>
      <div class="sheet-section"><div class="field-label">备注 <em>客户、项目、事由</em></div><input class="note-input" name="note" value="${t ? esc(t.note || '') : ''}" placeholder="例如 客户走访 · 西湖区"></div>
      ${t ? `<div class="sheet-section"><button type="button" class="danger-link" data-action="delete-trip">删除这次出差</button></div>` : ''}
    </form>
    <div class="sheet-foot"><button class="cancel" data-action="close-sheet">取消</button><button class="save" data-action="save-trip" data-edit="${edit?1:0}"><svg><use href="#i-check"/></svg>${edit ? '保存修改' : '创建出差'}</button></div>`);
}
function saveTrip(edit) {
  const fd = new FormData($('#trip-form'));
  const dest = String(fd.get('dest') || '').trim();
  const start = String(fd.get('start') || ''), end = String(fd.get('end') || '');
  if (!dest) { toast('先填写目的地', 'err'); return; }
  if (!start || !end || end < start) { toast('结束日期不能早于开始日期', 'err'); return; }
  const data = { dest, start, end, days: Math.max(1, daysBetween(start,end)), mealStd: Number(fd.get('mealStd')) === 40 ? 40 : 30, hotelStd: Number(fd.get('hotelStd')) || 350, note: String(fd.get('note') || '').trim() };
  let t;
  if (edit) { t = getTrip(state.selectedId); Object.assign(t, data); }
  else { t = { id: uid(), ...data, mealDays: null, status: 'draft', createdAt: new Date().toISOString(), paidAt: null, receipts: [] }; db.trips.unshift(t); state.selectedId = t.id; }
  saveDB(); closeSheet(); renderHome(); showView('detail'); renderDetail(); toast(edit ? '出差已更新' : '已创建，去补第一张票据');
}
function deleteTrip() {
  const t = getTrip(state.selectedId); if (!t) return;
  if (!confirm(`删除「${t.dest}」及全部票据？`)) return;
  db.trips = db.trips.filter(x => x.id !== t.id);
  saveDB(); state.selectedId = null; closeSheet(); showView('home'); renderHome(); toast('出差已删除');
}
async function markPaid() {
  const t = getTrip(state.selectedId); if (!t || t.status === 'paid') return;
  if (!confirm(`标记「${t.dest}」为已报销？`)) return;
  t.status = 'paid'; t.paidAt = isoToday(); saveDB(); renderDetail(); renderHome(); toast('已标记为已报销');
}
function revertPaid() {
  const t = getTrip(state.selectedId); if (!t) return;
  if (!confirm('撤销已报销，回到未报销？')) return;
  t.status = 'draft'; t.paidAt = null; saveDB(); renderDetail(); renderHome(); toast('已撤销，回到未报销');
}

/* ---------- 导出 ---------- */
function openExport() {
  const t = getTrip(state.selectedId); if (!t) return;
  const invoices = t.receipts.reduce((s,r) => s + attachmentsOf(r).filter(a=>a.role==='invoice').length, 0);
  if (!invoices) { toast('还没有可导出的发票', 'err'); return; }
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>导出本次发票</h2><p>${esc(t.dest)} · ${t.receipts.length} 笔票据</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body"><div class="total-card" style="margin-top:0"><small>将生成</small><strong style="font-size:20px">差旅发票_${esc(t.dest)}_${t.start}.pdf</strong><div class="mini-list"><div class="mini-row"><span>合并发票</span><b>${invoices} 张</b></div><div class="mini-row"><span>保存位置</span><b>下载</b></div></div></div><p class="att-hint" style="margin-top:12px">图片发票转 A4 页，PDF 保留原页；行程单不参与发票导出。</p></div>
    <div class="sheet-foot"><button class="cancel" data-action="close-sheet">取消</button><button class="save" data-action="do-export"><svg><use href="#i-download"/></svg>保存 PDF</button></div>`);
}
async function doExport() {
  const t = getTrip(state.selectedId); if (!t) return;
  toast('正在生成全部发票 PDF…');
  try { const r = await exportTripPdf(t); closeSheet(); toast(`已导出 ${r.count} 张发票${r.missing ? `，${r.missing} 笔无发票已跳过` : ''}`, '', 3600); }
  catch (err) { toast('生成 PDF 失败：' + (err.message || '文件读取异常'), 'err', 4200); }
}
async function exportReceipt() {
  if (!editSheet || !editSheet.receipt) return;
  try { const n = await exportReceiptPdf(editSheet.trip, editSheet.receipt); toast(n > 1 ? `已合并导出 ${n} 张发票` : '发票 PDF 已导出'); }
  catch (err) { toast('生成 PDF 失败：' + (err.message || '文件读取异常'), 'err', 4200); }
}

/* ---------- 月度 / 设置 / 备份 ---------- */
function openMonth() {
  const s = monthStats(state.ym);
  const mealSum = s.list.reduce((a,t) => a + totals(t).meal, 0);
  const totalCats = Object.values(s.cats).reduce((a,b) => a+b, 0) + mealSum || 1;
  const bars = CAT_ORDER.filter(c => s.cats[c] > 0).map(c => `<div class="bar-row"><span>${CATS[c].label}</span><i><em style="width:${Math.round(s.cats[c]/totalCats*100)}%"></em></i><b>${money(s.cats[c])}</b></div>`).join('') + `<div class="bar-row"><span>伙食</span><i><em style="width:${Math.round(mealSum/totalCats*100)}%"></em></i><b>${money(mealSum)}</b></div>`;
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>${monthLabel(state.ym)}</h2><p>月度台账 · ${s.count} 次出差</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body"><div class="month-summary"><div class="big">${money(s.total)}</div><div class="sub">已报销 ${money(s.paid)} · 未报销 ${money(s.unpaid)}</div>${bars || '<p class="att-hint">这个月还没有票据。</p>'}</div>
    <div class="month-nav"><button class="mini-line" data-action="month-prev">← 上月</button><button class="mini-line" data-action="month-next">下月 →</button></div>
    <div class="sheet-section"><button class="mini-solid" data-action="export-csv" style="width:100%">导出本月 CSV</button></div>
    </div>
    <div class="sheet-foot"><button class="save" data-action="close-sheet">返回总览</button></div>`);
}
function openSettings() {
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>我的</h2><p>只保存在这台设备</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body">
      <div class="field-label">姓名</div><input class="note-input" id="profile-name" value="${esc(db.profile.name)}" placeholder="姓名">
      <div class="field-label">部门 / 职别</div><input class="note-input" id="profile-dept" value="${esc(db.profile.dept)}" placeholder="部门">
      <div class="form-two" style="margin-top:10px">
        <div class="field"><label>默认伙食</label><select id="profile-meal"><option value="30" ${db.profile.mealStd==30?'selected':''}>30 元/天</option><option value="40" ${db.profile.mealStd==40?'selected':''}>40 元/天</option></select></div>
        <div class="field"><label>住宿标准/晚</label><input id="profile-hotel" type="number" value="${db.profile.hotelStd}"></div>
      </div>
      <div class="setting-row"><span>本机数据</span><b>${db.trips.length} 次出差 · ${(storeSize()/1024/1024).toFixed(2)} MB</b></div>
      <div class="setting-row"><span>恢复示例</span><button class="link-btn" data-action="load-demo">载入</button></div>
      <div class="setting-row"><span>清除示例</span><button class="link-btn" data-action="clear-demo">清除</button></div>
      <div class="setting-row"><span>导出备份</span><button class="link-btn" data-action="export-backup">JSON</button></div>
      <div class="setting-row"><span>导入备份</span><button class="link-btn" data-action="import-backup">选择文件</button></div>
      <div class="setting-row"><span style="color:var(--red)">清空全部记录</span><button class="link-btn danger" data-action="clear-all">清空</button></div>
      <p class="att-hint" style="margin-top:12px">清空会删除出差和附件，但保留姓名与标准。换设备前先导出备份。</p>
    </div>
    <div class="sheet-foot"><button class="save" data-action="save-settings"><svg><use href="#i-check"/></svg>保存</button></div>`);
}
$('#import-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value='';
  if (!f) return;
  try { const text = await f.text(); importBackup(text); closeSheet(); renderHome(); toast('备份已导入'); }
  catch (err) { toast('导入失败：' + (err.message || '文件格式不对'), 'err', 4200); }
});

/* ---------- 事件 ---------- */
$('#app').addEventListener('click', e => {
  const trip = e.target.closest('[data-trip]');
  if (trip) { openTrip(trip.dataset.trip); return; }
  const filter = e.target.closest('[data-filter]');
  if (filter) { state.filter = filter.dataset.filter; renderHome(); return; }
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    if (nav.dataset.nav === 'home') { showView('home'); renderHome(); }
    if (nav.dataset.nav === 'month') openMonth();
    if (nav.dataset.nav === 'settings') openSettings();
    return;
  }
  const receipt = e.target.closest('[data-receipt]');
  if (receipt) { openReceipt(receipt.dataset.receipt); return; }
  const cat = e.target.closest('[data-cat]');
  if (cat) {
    editSheet.cat = cat.dataset.cat;
    if (!keepsItinerary(editSheet.cat)) editSheet.itineraries = [];
    $$('.cat-chip').forEach(x => x.classList.toggle('on', x.dataset.cat === editSheet.cat));
    renderAtts(); return;
  }
  const act = e.target.closest('[data-action]');
  if (!act) return;
  const a = act.dataset.action;
  if (a === 'back') { showView('home'); renderHome(); }
  if (a === 'new-trip') openTripSheet(false);
  if (a === 'edit-trip') openTripSheet(true);
  if (a === 'close-sheet') closeSheet();
  if (a === 'add-receipt') openReceipt();
  if (a === 'mark-paid') markPaid();
  if (a === 'revert-paid') revertPaid();
  if (a === 'export') openExport();
  if (a === 'do-export') doExport();
  if (a === 'export-receipt') exportReceipt();
  if (a === 'add-invoice') pickFile('invoice');
  if (a === 'add-itinerary') pickFile('itinerary');
  if (a === 'remove-invoice') { editSheet.invoices.splice(Number(act.dataset.i),1); renderAtts(); }
  if (a === 'remove-itinerary') { editSheet.itineraries.splice(Number(act.dataset.i),1); renderAtts(); }
  if (a === 'save-receipt') saveReceipt();
  if (a === 'delete-receipt') removeReceipt();
  if (a === 'save-trip') saveTrip(act.dataset.edit === '1');
  if (a === 'delete-trip') deleteTrip();
  if (a === 'month-prev') { state.ym = addMonths(state.ym,-1); openMonth(); }
  if (a === 'month-next') { state.ym = addMonths(state.ym,1); openMonth(); }
  if (a === 'load-demo') { loadDemo(); closeSheet(); renderHome(); toast('示例已载入'); }
  if (a === 'clear-demo') { clearDemo(); closeSheet(); renderHome(); toast('示例已清除'); }
  if (a === 'export-csv') { downloadBlob(`差旅明细_${state.ym}.csv`, new Blob([monthCsv(state.ym)], {type:'text/csv;charset=utf-8'})); toast('CSV 已导出'); }
  if (a === 'export-backup') { downloadBlob(`差旅报销备份_${isoToday()}.json`, new Blob([backupJson()], {type:'application/json'})); toast('备份已导出'); }
  if (a === 'import-backup') $('#import-file').click();
  if (a === 'save-settings') {
    db.profile.name = $('#profile-name').value.trim();
    db.profile.dept = $('#profile-dept').value.trim();
    db.profile.mealStd = Number($('#profile-meal').value) === 40 ? 40 : 30;
    db.profile.hotelStd = Number($('#profile-hotel').value) || 350;
    saveDB(); closeSheet(); renderHome(); toast('设置已保存');
  }
  if (a === 'clear-all') {
    if (!confirm('清空全部出差和票据？此操作不可撤销。')) return;
    db.trips = []; saveDB(); closeSheet(); renderHome(); toast('已清空');
  }
});
function addMonths(ym, delta) { const [y,m] = ym.split('-').map(Number); const d = new Date(y, m-1+delta, 1); return `${d.getFullYear()}-${pad2(d.getMonth()+1)}`; }

renderHome();


/* Android WebView 返回键：先关弹层，再回总览，最后交给系统 */
window.androidBack = function () {
  const root = document.getElementById('sheet-root');
  if (root && root.classList.contains('on')) { closeSheet(); return true; }
  const detail = document.getElementById('view-detail');
  if (detail && !detail.hidden) { showView('home'); renderHome(); return true; }
  return false;
};
