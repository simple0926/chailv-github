/* 网页端 UI：与 core.js 共用数据/计算/PDF */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const state = { ym: monthOf(isoToday()), all: false, filter: 'all', query: '', selectedId: null };
let webSheet = null;
let fileMode = 'invoice';

function toast(text, type = '', ms = 2400) {
  const el = $('#toast'); if (!el) return;
  el.textContent = text; el.classList.add('on');
  el.style.background = type === 'err' ? 'var(--red)' : '';
  clearTimeout(toast._t); toast._t = setTimeout(() => { el.classList.remove('on'); el.style.background=''; }, ms);
}
function stamp(t, small = false) { return `<span class="stamp ${t.status === 'paid' ? 'green' : 'red'} ${small ? 'small' : ''}">${t.status === 'paid' ? '已报销' : '未报销'}</span>`; }
function scopeTrips() { return state.all ? sortedTrips(db.trips) : sortedTrips(db.trips.filter(t => monthOf(t.start) === state.ym)); }
function visibleTrips() {
  return scopeTrips().filter(t => (state.filter === 'all' || t.status === state.filter) && (!state.query || (t.dest + (t.note || '')).includes(state.query)));
}
function tripAtts(t) { return (t.receipts || []).reduce((s,r) => s + attachmentsOf(r).length, 0); }
function render() {
  const scope = scopeTrips();
  const list = visibleTrips();
  const draft = scope.filter(t => t.status === 'draft'), paid = scope.filter(t => t.status === 'paid');
  const unpaid = draft.reduce((s,t) => s + totals(t).total, 0);
  const paidTotal = paid.reduce((s,t) => s + totals(t).total, 0);
  const draftAtts = draft.reduce((s,t) => s + tripAtts(t), 0);
  const atts = scope.reduce((s,t) => s + tripAtts(t), 0);

  const totalAtts = db.trips.reduce((s,t) => s + tripAtts(t), 0);
  const size = storeSize();
  $('#storage-size').textContent = `${totalAtts} 张附件 · 约 ${(size/1024/1024).toFixed(1)} MB`;
  $('#storage-pct').textContent = Math.min(100, Math.round(size/STORE_LIMIT*100)) + '%';
  $('#storage-bar').style.width = Math.min(100, Math.round(size/STORE_LIMIT*100)) + '%';
  $('#profile-name').textContent = db.profile.name || '未设置';
  $('#profile-dept').textContent = db.profile.dept || '个人账簿';
  $('#profile-avatar').textContent = (db.profile.name || '账').slice(0,1);
  const td = $('#top-date');
  if (td) td.innerHTML = `${fmtCN(isoToday())} <span>${weekdayCN(isoToday())}</span>`;
  $('#month-label').textContent = state.all ? '全部' : state.ym.replace('-', ' / ');
  $('#month-scope').textContent = state.all ? '全部记录' : '本月';
  $('#all-toggle').textContent = state.all ? '只看单月' : '全部月份';
  $('#export-csv-label').textContent = state.all ? '导出全部 CSV' : '导出本月 CSV';
  $('#hero-amount').textContent = money(unpaid);
  $('#hero-meta').textContent = `${draft.length} 次未结 · ${draftAtts} 张附件 · 已报销 ${money(paidTotal)}${state.all ? ` · 共 ${atts} 张附件` : ''}`;
  $('#nav-all').textContent = scope.length;
  $('#nav-draft').textContent = draft.length;
  $('#nav-paid').textContent = paid.length;
  $('#tab-all').textContent = scope.length;
  $('#tab-draft').textContent = draft.length;
  $('#tab-paid').textContent = paid.length;
  $('#result-count').textContent = `${list.length} 条记录`;
  $('#foot-count').textContent = list.length;
  $('#foot-total').textContent = money(list.reduce((s,t) => s + totals(t).total, 0));

  if (!scope.find(t => t.id === state.selectedId)) state.selectedId = list[0]?.id || scope[0]?.id || null;
  $('#trip-rows').innerHTML = list.map(t => {
    const p = totals(t);
    return `<tr data-id="${t.id}" class="${t.id === state.selectedId ? 'selected' : ''}" tabindex="0">
      <td class="c-date"><div class="date-main">${fmtShort(t.start)}</div></td>
      <td class="c-dest"><div class="dest"><b>${esc(t.dest)}</b><span>${esc(t.note || '无备注')}</span></div></td>
      <td class="c-days"><span class="num">${p.days}</span></td>
      <td class="c-att"><span class="att"><svg><use href="#i-paperclip"/></svg>${p.atts}</span></td>
      <td class="c-total"><span class="num strong">${money(p.total)}</span></td>
      <td class="c-state">${stamp(t, true)}</td>
      <td class="c-act"><span class="row-go"><svg><use href="#i-arrow"/></svg></span></td>
    </tr>`;
  }).join('');
  const empty = !list.length;
  $('#table-empty').hidden = !empty;
  $('.ledger-table').hidden = empty;
  $('#table-empty').innerHTML = `<span class="empty-mark">${scope.length ? '空' : '账'}</span><b>${scope.length ? '没有符合条件的记录' : '这个月还没有出差'}</b><p>${scope.length ? '换个筛选，或切到全部月份。' : '新建一条，或先看看示例。'}</p><div class="empty-actions">${!db.trips.length ? '<button class="primary" data-action="load-demo">看示例</button>' : '<button class="primary" data-action="new-trip">新建出差</button>'}</div>`;
  $$('.rail-item[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === state.filter));
  $$('.seg [data-filter]').forEach(b => b.classList.toggle('on', b.dataset.filter === state.filter));
  renderMonthStrip(scope);
  renderDetail();
}
function renderMonthStrip(scope) {
  const sums = { transport:0, hotel:0, local:0, misc:0, meal:0 };
  let total = 0, paid = 0, unpaid = 0;
  scope.forEach(t => {
    const p = totals(t);
    sums.transport += p.by.train + p.by.flight + p.by.bus + p.by.ship + p.by.luggage;
    sums.hotel += p.by.hotel; sums.local += p.by.local; sums.misc += p.by.misc;
    sums.meal += p.meal;
    total += p.total; if (t.status === 'paid') paid += p.total; else unpaid += p.total;
  });
  const parts = [['交通',sums.transport],['住宿',sums.hotel],['市内',sums.local],['杂支',sums.misc],['伙食',sums.meal]];
  const denom = parts.reduce((s,x)=>s+x[1],0) || 1;
  $('.strip-head .mono').textContent = state.all ? '全部' : state.ym.replace('-', '.');
  $('.composition').innerHTML = parts.map(([name,v]) => `<div class="comp-row"><span>${name}</span><i><em style="width:${Math.round(v/denom*100)}%"></em></i><b>${money(v)}</b></div>`).join('');
  $('.strip-note').innerHTML = `<p>${scope.length} 次出差 · 已报销 ${money(paid)} · 未报销 ${money(unpaid)}；按票据 + 自动补助汇总。</p>`;
}
function renderDetail() {
  $('#demo-bar').hidden = !db.trips.some(t => t.demo);
  const t = getTrip(state.selectedId);
  if (!t) { $('#detail').innerHTML = `<div class="detail-empty" style="margin:40px 10px">选中一条出差查看账页。</div>`; return; }
  const p = totals(t);
  const groups = {};
  t.receipts.forEach(r => (groups[r.date] ||= []).push(r));
  const groupHtml = Object.entries(groups).map(([date,list]) => `<div class="date-group">
    <div class="date-group-head"><b>${fmtShort(date)}</b><span>${list.length} 笔 · ${money(list.reduce((s,r)=>s+r.amount,0))}</span></div>
    ${list.map(r => `<div class="receipt-line" data-receipt="${t.id}|${r.id}" tabindex="0">
      <span class="cat-mark">${CATS[r.cat].short}</span>
      <div class="rl-main"><b>${esc(r.note || CATS[r.cat].label)}</b><small>${r.sheets} 张发票 · ${attachmentsOf(r).length} 个附件${attachmentsOf(r).some(a=>a.role==='itinerary')?' · 含行程单':''}</small></div>
      <span class="amt">${money(r.amount)}</span>
    </div>`).join('')}
  </div>`).join('');
  $('#detail').innerHTML = `<div class="detail-inner">
    <div class="detail-top"><div><div class="detail-kicker">${t.start.replaceAll('-','.')} — ${t.end.replaceAll('-','.')}</div><h2>${esc(t.dest)}</h2></div>
      <div class="detail-tools"><button data-action="edit-trip" title="编辑出差">编辑</button><button data-action="delete-trip" title="删除出差">删除</button></div>
    </div>
    <div class="detail-meta">${esc(t.note || '无备注')} · ${p.days} 天 · ${p.atts} 张附件</div>
    <div class="detail-stamp">${stamp(t)}<span class="detail-meta" style="margin:0">${t.status==='paid'?'已报销，可撤销':'可修改'}</span></div>
    <div class="detail-total"><small>本次差旅合计</small><strong><em>¥</em>${fmtNum(p.total).replace(/\.00$/,'')}<span style="font-size:13px;color:var(--muted)">.00</span></strong>
      <div class="detail-formula">票据 ${money(receiptTotal(t))} + 自动补助 ${money(p.meal)}</div>
      <div class="detail-break"><div><span>伙食补助</span><b>${money(p.meal)}</b></div><div><span>住宿</span><b>${money(p.hotel)}</b></div><div><span>交通及其他</span><b>${money(p.transport + p.misc)}</b></div></div>
    </div>
    ${p.hotelOver > 0 ? `<div class="over-tip">住宿超标准 ${money(p.hotelOver)} · 仅提示，按票据计入</div>` : ''}
    <section class="detail-sec">
      <div class="sec-head"><h3>票据明细</h3><span class="sec-right"><em>${t.receipts.length} 笔 · ${p.atts} 张附件</em><button class="sec-add" data-action="add-receipt">＋ 补一张</button></span></div>
      ${t.receipts.length ? groupHtml : `<div class="detail-empty">还没有票据。点“补一张”开始。</div>`}
    </section>
    <div class="detail-actions">
      ${t.status === 'draft'
        ? `<button class="btn-solid" data-action="mark-paid"><svg><use href="#i-stamp"/></svg>标记已报销</button><button class="btn-line" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button>`
        : `<button class="btn-solid" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button><button class="btn-line" data-action="revert-paid">撤销已报销</button>`}
    </div>
    <div class="detail-foot-note"><span>记录编号 ${t.id.toUpperCase()}</span><span>合计含自动伙食补助</span></div>
  </div>`;
}
function selectTrip(id) {
  state.selectedId = id; render();
}
function openTripModal(edit = false) {
  const t = edit ? getTrip(state.selectedId) : null;
  openModal(`<div class="modal-head"><div><h3>${edit ? '编辑出差' : '新建一次出差'}</h3><p>一条记录对应一次出差，票据之后再补。</p></div><button class="modal-close" data-action="close-modal" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <form id="trip-form">
      <div class="field"><label>目的地</label><input name="dest" required value="${t ? esc(t.dest) : ''}" placeholder="例如 杭州" autofocus></div>
      <div class="form-grid"><div class="field"><label>开始日期</label><input name="start" type="date" value="${t ? t.start : isoToday()}" required></div><div class="field"><label>结束日期</label><input name="end" type="date" value="${t ? t.end : addDaysISO(isoToday(),1)}" required></div></div>
      <div class="form-grid"><div class="field"><label>伙食标准</label><select name="mealStd"><option value="30" ${t&&t.mealStd==30?'selected':''}>30 元 / 天</option><option value="40" ${t&&t.mealStd==40?'selected':''}>40 元 / 天</option></select></div><div class="field"><label>住宿标准 / 晚</label><input name="hotelStd" type="number" min="0" step="10" value="${t ? t.hotelStd : db.profile.hotelStd}"></div></div>
      <div class="field"><label>备注</label><input name="note" value="${t ? esc(t.note || '') : ''}" placeholder="客户、项目、事由"></div>
      <div class="modal-foot"><button type="button" class="btn-line" data-action="close-modal">取消</button><button class="primary" type="submit">${edit ? '保存修改' : '创建出差'}</button></div>
    </form>`);
  $('#trip-form').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const dest = String(fd.get('dest') || '').trim();
    const start = String(fd.get('start')), end = String(fd.get('end'));
    if (!dest) { toast('先填写目的地', 'err'); return; }
    if (!start || !end || end < start) { toast('结束日期不能早于开始日期', 'err'); return; }
    const data = { dest, start, end, days: Math.max(1, daysBetween(start,end)), mealStd: Number(fd.get('mealStd')) === 40 ? 40 : 30, hotelStd: Number(fd.get('hotelStd')) || 350, note: String(fd.get('note') || '').trim() };
    let trip;
    if (edit) { trip = getTrip(state.selectedId); Object.assign(trip, data); }
    else { trip = { id: uid(), ...data, mealDays: null, status:'draft', createdAt:new Date().toISOString(), paidAt:null, receipts:[] }; db.trips.unshift(trip); state.selectedId = trip.id; }
    saveDB(); closeModal(); render(); toast(edit ? '出差已更新' : '已创建，去补第一张票据');
  });
}

/* 票据弹层 */
function openReceipt(receiptId = null) {
  const t = getTrip(state.selectedId); if (!t) return;
  const r = receiptId ? t.receipts.find(x => x.id === receiptId) : null;
  const atts = r ? attachmentsOf(r) : [];
  webSheet = { trip:t, receipt:r, cat:r ? r.cat : 'train', invoices:atts.filter(a=>a.role==='invoice').map(a=>({...a})), itineraries:atts.filter(a=>a.role==='itinerary').map(a=>({...a})) };
  openModal(`<div class="modal-head"><div><h3>${r ? '修改票据' : '补一张票据'}</h3><p>${esc(t.dest)} · ${r ? fmtShort(r.date) : '今天'}</p></div><button class="modal-close" data-action="close-modal" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="receipt-form">
      <div class="field"><label>类别</label><div class="cat-grid">${CAT_ORDER.map(k => `<button type="button" class="cat-chip ${k===webSheet.cat?'on':''}" data-cat="${k}">${CATS[k].label}</button>`).join('')}</div></div>
      <div class="form-grid"><div class="field"><label>金额</label><div class="amount-box"><span>¥</span><input id="amount" inputmode="decimal" value="${r ? r.amount : ''}" placeholder="0.00"></div></div><div class="field"><label>票据日期</label><input id="date" type="date" value="${r ? r.date : isoToday()}"></div></div>
      <div class="form-grid"><div class="field"><label>地点</label><input id="place" value="${r ? esc(r.place) : esc(t.dest)}"></div><div class="field"><label>备注</label><input id="receipt-note" value="${r ? esc(r.note) : ''}" placeholder="车次、酒店、用途"></div></div>
      <div class="att-section"><div class="att-head"><b>发票附件</b><span class="count-pill" id="sheet-count">${Math.max(1, webSheet.invoices.length)} 张</span></div><div id="inv-list"></div><button type="button" class="att-add" data-action="add-invoice"><svg><use href="#i-plus"/></svg>添加发票</button><p class="att-hint">可多张；图片或 PDF，单个 PDF ≤2MB。</p></div>
      <div class="att-section" id="iti-section"><div class="att-head"><b>行程单</b><span>飞机 / 市内可传，可选</span></div><div id="iti-list"></div><button type="button" class="att-add" data-action="add-itinerary"><svg><use href="#i-plus"/></svg>添加行程单</button></div>
    </div>
    <div class="modal-foot"><button type="button" class="btn-line" data-action="close-modal">取消</button>${r ? `<button type="button" class="btn-line" data-action="delete-receipt">删除</button><button type="button" class="btn-line" data-action="export-receipt">导出这张</button>` : ''}<button type="button" class="btn-solid" data-action="save-receipt">保存票据</button></div>`, 'wide');
  renderWebAtts();
}
function webAttRow(a, i, role) {
  return `<div class="att-row">${a.kind==='image'?`<img class="att-thumb" src="${a.data}" alt="附件预览">`:`<div class="att-thumb pdf">PDF</div>`}<div class="att-info"><b>${esc(a.name || (a.kind==='pdf'?'票据.pdf':'票据图片'))}</b><span>${role==='invoice'?'发票':'行程单'} · ${a.kind==='pdf'?'PDF':'图片'}</span></div><button type="button" class="att-act" data-action="remove-${role}" data-i="${i}">移除</button></div>`;
}
function renderWebAtts() {
  if (!webSheet) return;
  $('#inv-list').innerHTML = webSheet.invoices.map((a,i)=>webAttRow(a,i,'invoice')).join('');
  $('#iti-list').innerHTML = webSheet.itineraries.map((a,i)=>webAttRow(a,i,'itinerary')).join('');
  $('#iti-section').style.display = keepsItinerary(webSheet.cat) ? 'block' : 'none';
  $('#sheet-count').textContent = Math.max(1, webSheet.invoices.length) + ' 张';
}
function saveReceipt() {
  if (!webSheet) return;
  const t = webSheet.trip;
  const amount = Number($('#amount').value), date = $('#date').value, place = $('#place').value.trim() || t.dest, note = $('#receipt-note').value.trim();
  if (!Number.isFinite(amount) || amount <= 0) { toast('请输入大于 0 的金额', 'err'); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('日期格式不正确', 'err'); return; }
  if (!keepsItinerary(webSheet.cat)) webSheet.itineraries = [];
  const attachments = [...webSheet.invoices.map(a=>({role:'invoice',kind:a.kind,data:a.data,name:a.name||''})), ...webSheet.itineraries.map(a=>({role:'itinerary',kind:a.kind,data:a.data,name:a.name||''}))];
  const data = { cat:webSheet.cat, amount:r2(amount), date, place, note, sheets:Math.max(1,webSheet.invoices.length), attachments };
  if (webSheet.receipt) Object.assign(webSheet.receipt, data); else t.receipts.unshift({ id:uid(), ...data });
  saveDB(); closeModal(); render(); toast('票据已保存');
}
function exportReceipt() {
  if (!webSheet || !webSheet.receipt) return;
  exportReceiptPdf(webSheet.trip, webSheet.receipt).then(n => toast(n > 1 ? `已合并导出 ${n} 张发票` : '发票 PDF 已导出')).catch(err => toast('生成 PDF 失败：' + (err.message||'文件读取异常'), 'err', 4200));
}
function deleteReceipt() {
  if (!webSheet || !webSheet.receipt || !confirm('删除这张票据？')) return;
  webSheet.trip.receipts = webSheet.trip.receipts.filter(r => r.id !== webSheet.receipt.id);
  saveDB(); closeModal(); render(); toast('票据已删除');
}

/* 导出菜单 */
function openExportMenu(anchor) {
  closeExport();
  const t = getTrip(state.selectedId); if (!t) return;
  const count = t.receipts.reduce((s,r)=>s+attachmentsOf(r).filter(a=>a.role==='invoice').length,0);
  if (!count) { toast('还没有可导出的发票', 'err'); return; }
  const pop = document.createElement('div'); pop.className='export-pop on'; pop.id='export-pop';
  pop.innerHTML = `<b>${esc(t.dest)} · ${count} 张发票</b><button class="export-opt" data-action="export-trip">合并为 1 个 PDF <span>${t.receipts.length} 页</span></button><button class="export-opt" data-action="export-trip">保存到下载 <span>PDF</span></button>`;
  anchor.parentElement.appendChild(pop);
}
function closeExport() { const p=$('#export-pop'); if(p) p.remove(); }
async function exportTrip() {
  const t = getTrip(state.selectedId); if (!t) return;
  closeExport(); toast('正在生成全部发票 PDF…');
  try { const r = await exportTripPdf(t); toast(`已导出 ${r.count} 张发票${r.missing?`，${r.missing} 笔无发票已跳过`:''}`, '', 3600); }
  catch (err) { toast('生成 PDF 失败：' + (err.message||'文件读取异常'), 'err', 4200); }
}

/* 设置 */
function openSettings() {
  openModal(`<div class="modal-head"><div><h3>设置</h3><p>只保存在这台电脑的浏览器里。</p></div><button class="modal-close" data-action="close-modal" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="form-grid"><div class="field"><label>姓名</label><input id="profile-name" value="${esc(db.profile.name)}"></div><div class="field"><label>部门 / 职别</label><input id="profile-dept" value="${esc(db.profile.dept)}"></div></div>
    <div class="form-grid"><div class="field"><label>默认伙食</label><select id="profile-meal"><option value="30" ${db.profile.mealStd==30?'selected':''}>30 元 / 天</option><option value="40" ${db.profile.mealStd==40?'selected':''}>40 元 / 天</option></select></div><div class="field"><label>住宿标准 / 晚</label><input id="profile-hotel" type="number" value="${db.profile.hotelStd}"></div></div>
    <div class="setting-line"><span>本机数据</span><b>${db.trips.length} 次出差 · ${(storeSize()/1024/1024).toFixed(2)} MB</b></div>
    <div class="setting-actions"><button class="btn-line" data-action="load-demo">载入示例</button><button class="btn-line" data-action="clear-demo">清除示例</button><button class="btn-line" data-action="export-backup">导出备份</button><button class="btn-line" data-action="import-backup">导入备份</button><button class="btn-line danger" data-action="clear-all">清空全部</button></div>
    <div class="modal-foot"><button class="btn-line" data-action="close-modal">取消</button><button class="btn-solid" data-action="save-settings">保存设置</button></div>`);
}

/* 通用弹层 */
function openModal(html, cls='') {
  $('#modal-root').innerHTML = `<div class="modal-back" data-action="close-modal"></div><div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  $('#modal-root').classList.add('on');
}
function closeModal() { $('#modal-root').classList.remove('on'); $('#modal-root').innerHTML=''; webSheet=null; }

/* 事件 */
$('#search').addEventListener('input', e => { state.query = e.target.value.trim(); render(); });
$('#file-input').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value='';
  if (!file || !webSheet) return;
  try { toast('正在处理附件…'); const a = await readAttachment(file); if (fileMode==='invoice') webSheet.invoices.push(a); else webSheet.itineraries.push(a); renderWebAtts(); toast(a.kind==='pdf'?'PDF 已就绪':'图片已就绪'); }
  catch (err) { toast(err.message || '附件读取失败', 'err'); }
});
$('#import-file').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value='';
  if (!f) return;
  try { importBackup(await f.text()); closeModal(); render(); toast('备份已导入'); }
  catch (err) { toast('导入失败：' + (err.message || '文件格式不对'), 'err', 4200); }
});

document.addEventListener('click', e => {
  const filter = e.target.closest('[data-filter]');
  if (filter) { state.filter = filter.dataset.filter; render(); return; }
  const row = e.target.closest('#trip-rows tr');
  if (row) { selectTrip(row.dataset.id); return; }
  const rc = e.target.closest('[data-receipt]');
  if (rc) { const [tid,rid] = rc.dataset.receipt.split('|'); if (tid === state.selectedId) openReceipt(rid); return; }
  const cat = e.target.closest('[data-cat]');
  if (cat) { webSheet.cat = cat.dataset.cat; if (!keepsItinerary(webSheet.cat)) webSheet.itineraries=[]; $$('.cat-chip').forEach(x=>x.classList.toggle('on',x.dataset.cat===webSheet.cat)); renderWebAtts(); return; }
  const act = e.target.closest('[data-action]');
  if (!act) { closeExport(); return; }
  const a = act.dataset.action;
  if (a === 'new-trip') openTripModal(false);
  if (a === 'edit-trip') openTripModal(true);
  if (a === 'delete-trip') { const t=getTrip(state.selectedId); if(t && confirm(`删除「${t.dest}」及全部票据？`)){ db.trips=db.trips.filter(x=>x.id!==t.id); state.selectedId=null; saveDB(); render(); toast('出差已删除'); } }
  if (a === 'close-modal') closeModal();
  if (a === 'prev-month') { state.all=false; state.ym=addMonths(state.ym,-1); render(); }
  if (a === 'next-month') { state.all=false; state.ym=addMonths(state.ym,1); render(); }
  if (a === 'toggle-all') { state.all=!state.all; render(); }
  if (a === 'add-receipt') openReceipt();
  if (a === 'save-receipt') saveReceipt();
  if (a === 'add-invoice') { fileMode='invoice'; $('#file-input').value=''; $('#file-input').click(); }
  if (a === 'add-itinerary') { fileMode='itinerary'; $('#file-input').value=''; $('#file-input').click(); }
  if (a === 'remove-invoice') { webSheet.invoices.splice(Number(act.dataset.i),1); renderWebAtts(); }
  if (a === 'remove-itinerary') { webSheet.itineraries.splice(Number(act.dataset.i),1); renderWebAtts(); }
  if (a === 'export-receipt') exportReceipt();
  if (a === 'delete-receipt') deleteReceipt();
  if (a === 'export') openExportMenu(act);
  if (a === 'export-trip') exportTrip();
  if (a === 'mark-paid') { const t=getTrip(state.selectedId); if(t && confirm(`标记「${t.dest}」为已报销？`)){ t.status='paid'; t.paidAt=isoToday(); saveDB(); render(); toast('已标记为已报销'); } }
  if (a === 'revert-paid') { const t=getTrip(state.selectedId); if(t && confirm('撤销已报销，回到未报销？')){ t.status='draft'; t.paidAt=null; saveDB(); render(); toast('已撤销，回到未报销'); } }
  if (a === 'settings') openSettings();
  if (a === 'load-demo') { loadDemo(); closeModal(); render(); toast('示例已载入'); }
  if (a === 'clear-demo') { clearDemo(); closeModal(); render(); toast('示例已清除'); }
  if (a === 'export-backup') { downloadBlob(`差旅报销备份_${isoToday()}.json`, new Blob([backupJson()],{type:'application/json'})); toast('备份已导出'); }
  if (a === 'import-backup') { $('#import-file').value=''; $('#import-file').click(); }
  if (a === 'save-settings') { db.profile.name=$('#profile-name').value.trim(); db.profile.dept=$('#profile-dept').value.trim(); db.profile.mealStd=Number($('#profile-meal').value)===40?40:30; db.profile.hotelStd=Number($('#profile-hotel').value)||350; saveDB(); closeModal(); render(); toast('设置已保存'); }
  if (a === 'clear-all') { if(confirm('清空全部出差和票据？此操作不可撤销。')){ db.trips=[]; saveDB(); closeModal(); render(); toast('已清空'); } }
  if (a === 'export-csv') { const list = state.all ? scopeTrips() : monthStats(state.ym).list; downloadBlob(`差旅明细_${state.all?'全部':state.ym}.csv`, new Blob([tripsCsv(list)],{type:'text/csv;charset=utf-8'})); toast('CSV 已导出'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeExport(); } });
$('#trip-rows').addEventListener('keydown', e => { const tr=e.target.closest('tr'); if(tr && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); selectTrip(tr.dataset.id); } });
function addMonths(ym, delta) { const [y,m] = ym.split('-').map(Number); const d = new Date(y, m-1+delta, 1); return `${d.getFullYear()}-${pad2(d.getMonth()+1)}`; }
render();
