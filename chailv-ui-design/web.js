const money = n => '¥' + Number(n).toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2});
const moneyInt = n => '¥' + Number(n).toLocaleString('zh-CN');
const CAT = {train:'火车', flight:'飞机', car:'汽车', ship:'船', hotel:'住宿', local:'市内', misc:'杂支', luggage:'行李'};

let trips = [
  {id:'hangzhou', dest:'杭州', start:'2026-11-01', end:'2026-11-02', days:2, atts:6, total:1247, status:'draft',
   meal:60, hotel:960, transport:227, note:'客户走访 · 西湖区',
   receipts:[
    {date:'11.02', cat:'local', title:'地铁 2 号线 · 凤起路', sub:'2 张发票', amount:46, atts:2},
    {date:'11.02', cat:'train', title:'G7501 杭州东 → 上海虹桥', sub:'1 张发票', amount:73, atts:1},
    {date:'11.01', cat:'hotel', title:'西湖边 · 全季', sub:'1 张发票', amount:960, atts:1},
    {date:'11.01', cat:'train', title:'G7562 上海虹桥 → 杭州东', sub:'1 张发票', amount:73, atts:1},
    {date:'11.01', cat:'misc', title:'打印与行李寄存', sub:'1 张发票', amount:35, atts:1}
   ]},
  {id:'chengdu', dest:'成都', start:'2026-11-05', end:'2026-11-07', days:3, atts:5, total:2140, status:'draft',
   meal:90, hotel:760, transport:1290, note:'供应商评审 · 高新区',
   receipts:[
    {date:'11.07', cat:'flight', title:'CA4512 成都天府 → 杭州萧山', sub:'1 张发票 + 行程单', amount:1180, atts:2},
    {date:'11.07', cat:'local', title:'天府机场 → 高新区', sub:'1 张发票', amount:68, atts:1},
    {date:'11.06', cat:'hotel', title:'全季 · 高新区店', sub:'1 张发票', amount:380, atts:1},
    {date:'11.05', cat:'hotel', title:'全季 · 高新区店', sub:'1 张发票', amount:380, atts:1},
    {date:'11.05', cat:'local', title:'客户园区往返', sub:'1 张发票', amount:42, atts:1}
   ]},
  {id:'beijing', dest:'北京', start:'2026-11-12', end:'2026-11-15', days:4, atts:8, total:3450, status:'paid',
   meal:120, hotel:1800, transport:1530, note:'行业展会 · 国家会议中心',
   receipts:[
    {date:'11.15', cat:'train', title:'G14 北京南 → 上海虹桥', sub:'1 张发票', amount:553, atts:1},
    {date:'11.15', cat:'local', title:'国家会议中心 → 北京南', sub:'2 张发票', amount:86, atts:2},
    {date:'11.14', cat:'hotel', title:'北辰 · 全季', sub:'1 张发票', amount:600, atts:1},
    {date:'11.13', cat:'hotel', title:'北辰 · 全季', sub:'1 张发票', amount:600, atts:1},
    {date:'11.12', cat:'hotel', title:'北辰 · 全季', sub:'1 张发票', amount:600, atts:1},
    {date:'11.12', cat:'train', title:'G10 上海虹桥 → 北京南', sub:'1 张发票', amount:553, atts:1},
    {date:'11.12', cat:'local', title:'虹桥 → 国家会议中心', sub:'1 张发票', amount:38, atts:1},
    {date:'11.12', cat:'misc', title:'展会资料打印', sub:'1 张发票', amount:300, atts:1}
   ]},
  {id:'shenzhen', dest:'深圳', start:'2026-11-20', end:'2026-11-21', days:2, atts:3, total:980, status:'paid',
   meal:60, hotel:240, transport:680, note:'设计周 · 海上世界',
   receipts:[
    {date:'11.21', cat:'flight', title:'ZH9102 深圳宝安 → 杭州萧山', sub:'1 张发票 + 行程单', amount:680, atts:2},
    {date:'11.21', cat:'hotel', title:'海上世界 · 亚朵', sub:'1 张发票', amount:240, atts:1}
   ]}
];

let state = {filter:'all', selectedId:'hangzhou', query:''};
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const rows = $('#trip-rows');
const detail = $('#detail');

function visibleTrips(){
  return trips.filter(t => {
    if (state.filter !== 'all' && t.status !== state.filter) return false;
    if (state.query && !(t.dest + t.note).includes(state.query)) return false;
    return true;
  });
}
function dateRange(t){
  const s = t.start.slice(5).replace('-', '.');
  const e = t.end.slice(5).replace('-', '.');
  return s + ' – ' + e;
}
function stamp(t, small=false){
  return `<span class="stamp ${t.status === 'paid' ? 'green' : 'red'} ${small ? 'small' : ''}">${t.status === 'paid' ? '已报销' : '未报销'}</span>`;
}
function render(){
  const list = visibleTrips();
  const unpaid = trips.filter(t => t.status === 'draft').reduce((s,t)=>s+t.total,0);
  const paid = trips.filter(t => t.status === 'paid').reduce((s,t)=>s+t.total,0);
  const draftAtts = trips.filter(t=>t.status==='draft').reduce((s,t)=>s+t.atts,0);
  $('#hero-amount').textContent = money(unpaid);
  $('#hero-meta').textContent = `${trips.filter(t=>t.status==='draft').length} 次未结 · ${draftAtts} 张附件 · 已报销 ${money(paid)}`;
  $('#nav-all').textContent = trips.length;
  $('#nav-draft').textContent = trips.filter(t=>t.status==='draft').length;
  $('#nav-paid').textContent = trips.filter(t=>t.status==='paid').length;
  $('#tab-all').textContent = trips.length;
  $('#tab-draft').textContent = trips.filter(t=>t.status==='draft').length;
  $('#tab-paid').textContent = trips.filter(t=>t.status==='paid').length;
  $('#result-count').textContent = `${list.length} 条记录`;
  $('#foot-count').textContent = list.length;
  $('#foot-total').textContent = money(list.reduce((s,t)=>s+t.total,0));
  rows.innerHTML = list.map(t => {
    const d = t.start.slice(8);
    const mon = t.start.slice(5,7);
    return `<tr data-id="${t.id}" class="${t.id===state.selectedId?'selected':''}" tabindex="0" aria-label="${t.dest} ${dateRange(t)} ${money(t.total)}">
      <td class="c-date"><div class="date-main">${mon}.${d}</div></td>
      <td class="c-dest"><div class="dest"><b>${t.dest}</b><span>${t.note}</span></div></td>
      <td class="c-days"><span class="num">${t.days}</span></td>
      <td class="c-att"><span class="att"><svg><use href="#i-paperclip"/></svg>${t.atts}</span></td>
      <td class="c-total"><span class="num strong">${money(t.total)}</span></td>
      <td class="c-state">${stamp(t,true)}</td>
      <td class="c-act"><span class="row-go"><svg><use href="#i-arrow"/></svg></span></td>
    </tr>`;
  }).join('');
  $('#table-empty').hidden = list.length > 0;
  rows.closest('table').hidden = list.length === 0;
  if (!trips.find(t=>t.id===state.selectedId)) state.selectedId = list[0]?.id || trips[0]?.id;
  renderDetail();
  $$('.rail-item[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === state.filter));
  $$('.seg [data-filter]').forEach(b => b.classList.toggle('on', b.dataset.filter === state.filter));
}
function renderDetail(){
  const t = trips.find(x => x.id === state.selectedId);
  if (!t) { detail.innerHTML = ''; return; }
  const groups = {};
  t.receipts.forEach(r => { (groups[r.date] ||= []).push(r); });
  const groupHtml = Object.entries(groups).map(([date, list]) => `
    <div class="date-group">
      <div class="date-group-head"><b>${date}</b><span>${list.length} 笔 · ${money(list.reduce((s,r)=>s+r.amount,0))}</span></div>
      ${list.map(r=>`<div class="receipt-line">
        <span class="cat-mark">${CAT[r.cat] || '票'}</span>
        <div class="rl-main"><b>${r.title}</b><small>${r.sub}</small></div>
        <span class="amt">${money(r.amount)}</span>
      </div>`).join('')}
    </div>`).join('');
  detail.innerHTML = `<div class="detail-inner">
    <div class="detail-top">
      <div><div class="detail-kicker">${t.start.replaceAll('-','.')} — ${t.end.replaceAll('-','.')}</div><h2>${t.dest}</h2></div>
      <button class="detail-close" data-action="close-detail" aria-label="关闭详情"><svg><use href="#i-close"/></svg></button>
    </div>
    <div class="detail-meta">${t.note} · ${t.days} 天 · ${t.atts} 张附件</div>
    <div class="detail-stamp">${stamp(t)}<span class="detail-meta" style="margin:0">${t.status==='paid'?'已报销，可撤销':'可修改'}</span></div>
    <div class="detail-total"><small>本次差旅合计</small><strong><em>¥</em>${Number(t.total).toLocaleString('zh-CN')}<span style="font-size:13px;color:var(--muted)">.00</span></strong>
      <div class="detail-formula">票据 ${money(t.receipts.reduce((s,r)=>s+r.amount,0))} + 自动补助 ${money(t.meal)}</div>
      <div class="detail-break">
        <div><span>伙食补助</span><b>${money(t.meal)}</b></div>
        <div><span>住宿</span><b>${money(t.hotel)}</b></div>
        <div><span>交通及其他</span><b>${money(t.transport)}</b></div>
      </div>
    </div>
    <section class="detail-sec">
      <div class="sec-head"><h3>票据明细</h3><span>${t.receipts.length} 笔 · ${t.atts} 张附件</span></div>
      ${t.receipts.length ? groupHtml : `<div class="detail-empty">还没有票据。先在 App 或详情里补一张发票。</div>`}
    </section>
    <div class="detail-actions">
      ${t.status==='draft'
        ? `<button class="btn-solid" data-action="mark-paid"><svg><use href="#i-stamp"/></svg>标记已报销</button><button class="btn-line" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button>`
        : `<button class="btn-solid" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button><button class="btn-line" data-action="revert-paid">撤销已报销</button>`}
    </div>
    <div class="detail-foot-note"><span>记录编号 ${t.id.toUpperCase()}-2026</span><span>合计含自动伙食补助</span></div>
  </div>`;
  detail.classList.toggle('open', true);
}
function selectTrip(id){
  state.selectedId = id;
  $$('#trip-rows tr').forEach(tr=>tr.classList.toggle('selected', tr.dataset.id === id));
  renderDetail();
  if (window.innerWidth <= 1080) detail.classList.add('open');
}
function toast(msg){
  const el = $('#toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(()=>el.classList.remove('on'), 2200);
}
function openModal(html){
  $('#modal-root').innerHTML = `<div class="modal-back" data-action="close-modal"></div><div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  $('#modal-root').classList.add('on');
}
function closeModal(){ $('#modal-root').classList.remove('on'); $('#modal-root').innerHTML=''; }

document.addEventListener('click', e => {
  const filter = e.target.closest('[data-filter]');
  if (filter) { state.filter = filter.dataset.filter; render(); return; }
  const row = e.target.closest('#trip-rows tr');
  if (row) { selectTrip(row.dataset.id); return; }
  const act = e.target.closest('[data-action]');
  if (!act) return;
  const a = act.dataset.action;
  if (a === 'new-trip') openNewTrip();
  if (a === 'settings') openSettings();
  if (a === 'close-modal') closeModal();
  if (a === 'close-detail') detail.classList.remove('open');
  if (a === 'mark-paid') { const t=trips.find(x=>x.id===state.selectedId); t.status='paid'; render(); toast('已标记为已报销 · 可在详情撤销'); }
  if (a === 'revert-paid') { const t=trips.find(x=>x.id===state.selectedId); t.status='draft'; render(); toast('已撤销，回到未报销'); }
  if (a === 'export') exportMenu(act);
  if (a === 'export-csv') toast('已导出 2026-11 差旅明细.csv');
  if (a === 'export-merge') { closeExport(); toast('已生成 差旅发票_杭州_2026-11-01.pdf'); }
  if (a === 'export-each') { closeExport(); toast('已生成 6 个发票 PDF'); }
  if (a === 'scroll-month') $('#month').scrollIntoView({behavior:'smooth'});
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeExport(); detail.classList.remove('open'); }
});
$('#search').addEventListener('input', e => { state.query = e.target.value.trim(); render(); });
document.addEventListener('click', e => {
  const m = e.target.closest('[data-scroll="month"]');
  if (m) $('#month').scrollIntoView({behavior:'smooth'});
});

function exportMenu(anchor){
  closeExport();
  const t = trips.find(x=>x.id===state.selectedId);
  const pop = document.createElement('div');
  pop.className = 'export-pop on'; pop.id='export-pop';
  pop.innerHTML = `<b>${t.dest} · ${t.atts} 张附件</b>
    <button class="export-opt" data-action="export-merge">合并为 1 个 PDF <span>${t.receipts.length} 页</span></button>
    <button class="export-opt" data-action="export-each">逐张导出 <span>${t.receipts.length} 个文件</span></button>`;
  anchor.parentElement.appendChild(pop);
}
function closeExport(){ const p=$('#export-pop'); if(p) p.remove(); }

function openNewTrip(){
  openModal(`<div class="modal-head"><div><h3>新建一次出差</h3><p>一张报销单对应一次出差，票据之后再补。</p></div><button class="modal-close" data-action="close-modal" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <form id="new-trip-form">
      <div class="field"><label>目的地</label><input name="dest" required placeholder="例如 杭州" autofocus></div>
      <div class="form-grid">
        <div class="field"><label>开始日期</label><input name="start" type="date" value="2026-11-02" required></div>
        <div class="field"><label>结束日期</label><input name="end" type="date" value="2026-11-03" required></div>
      </div>
      <div class="field"><label>伙食补助标准</label><select name="mealStd"><option value="30">30 元 / 天</option><option value="40">40 元 / 天</option></select></div>
      <div class="modal-foot"><button type="button" class="btn-line" data-action="close-modal">取消</button><button class="primary" type="submit">创建出差</button></div>
    </form>`);
  $('#new-trip-form').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const dest = String(fd.get('dest')).trim();
    const start = String(fd.get('start')), end = String(fd.get('end'));
    const days = Math.max(1, Math.round((new Date(end) - new Date(start))/86400000)+1);
    const id = 'trip' + Date.now();
    trips.unshift({id,dest,start,end,days,atts:0,total:0,status:'draft',meal:days*(Number(fd.get('mealStd'))||30),hotel:0,transport:0,note:'新出差',receipts:[]});
    state.selectedId=id; closeModal(); render(); toast('已创建，去补第一张票据');
  });
}
function openSettings(){
  openModal(`<div class="modal-head"><div><h3>设置</h3><p>只保存在这台电脑的浏览器里。</p></div><button class="modal-close" data-action="close-modal" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="form-grid">
      <div class="field"><label>姓名</label><input value="沈予安"></div>
      <div class="field"><label>部门</label><input value="产品设计部"></div>
    </div>
    <div class="field"><label>默认伙食标准</label><select><option>30 元 / 天</option><option>40 元 / 天</option></select></div>
    <div class="modal-foot"><button class="btn-line" data-action="close-modal">取消</button><button class="primary" data-action="save-settings">保存</button></div>`);
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-action="save-settings"]')) { closeModal(); toast('设置已保存'); }
});

render();
