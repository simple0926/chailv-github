const money = n => '¥' + Number(n).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const CAT = {train:'火车',flight:'飞机',car:'汽车',ship:'船',hotel:'住宿',local:'市内',misc:'杂支',luggage:'行李'};
const itineraryCats = ['flight','local'];

let trips = [
  {id:'hangzhou',dest:'杭州',start:'2026-11-01',end:'2026-11-02',days:2,atts:6,total:1247,status:'draft',meal:60,hotel:960,transport:227,note:'客户走访 · 西湖区',
   receipts:[
    {id:'hz1',date:'11.02',cat:'local',title:'地铁 2 号线 · 凤起路',sub:'2 张发票',amount:46,atts:2},
    {id:'hz2',date:'11.02',cat:'train',title:'G7501 杭州东 → 上海虹桥',sub:'1 张发票',amount:73,atts:1},
    {id:'hz3',date:'11.01',cat:'hotel',title:'西湖边 · 全季',sub:'1 张发票',amount:960,atts:1},
    {id:'hz4',date:'11.01',cat:'train',title:'G7562 上海虹桥 → 杭州东',sub:'1 张发票',amount:73,atts:1},
    {id:'hz5',date:'11.01',cat:'misc',title:'打印与行李寄存',sub:'1 张发票',amount:35,atts:1}
   ]},
  {id:'chengdu',dest:'成都',start:'2026-11-05',end:'2026-11-07',days:3,atts:5,total:2140,status:'draft',meal:90,hotel:760,transport:1290,note:'供应商评审 · 高新区',
   receipts:[
    {id:'cd1',date:'11.07',cat:'flight',title:'CA4512 成都天府 → 杭州萧山',sub:'1 张发票 + 行程单',amount:1180,atts:2},
    {id:'cd2',date:'11.07',cat:'local',title:'天府机场 → 高新区',sub:'1 张发票',amount:68,atts:1},
    {id:'cd3',date:'11.06',cat:'hotel',title:'全季 · 高新区店',sub:'1 张发票',amount:380,atts:1},
    {id:'cd4',date:'11.05',cat:'hotel',title:'全季 · 高新区店',sub:'1 张发票',amount:380,atts:1},
    {id:'cd5',date:'11.05',cat:'local',title:'客户园区往返',sub:'1 张发票',amount:42,atts:1}
   ]},
  {id:'beijing',dest:'北京',start:'2026-11-12',end:'2026-11-15',days:4,atts:8,total:3450,status:'paid',meal:120,hotel:1800,transport:1530,note:'行业展会 · 国家会议中心',
   receipts:[
    {id:'bj1',date:'11.15',cat:'train',title:'G14 北京南 → 上海虹桥',sub:'1 张发票',amount:553,atts:1},
    {id:'bj2',date:'11.15',cat:'local',title:'国家会议中心 → 北京南',sub:'2 张发票',amount:86,atts:2},
    {id:'bj3',date:'11.14',cat:'hotel',title:'北辰 · 全季',sub:'1 张发票',amount:600,atts:1},
    {id:'bj4',date:'11.13',cat:'hotel',title:'北辰 · 全季',sub:'1 张发票',amount:600,atts:1},
    {id:'bj5',date:'11.12',cat:'hotel',title:'北辰 · 全季',sub:'1 张发票',amount:600,atts:1},
    {id:'bj6',date:'11.12',cat:'train',title:'G10 上海虹桥 → 北京南',sub:'1 张发票',amount:553,atts:1},
    {id:'bj7',date:'11.12',cat:'local',title:'虹桥 → 国家会议中心',sub:'1 张发票',amount:38,atts:1},
    {id:'bj8',date:'11.12',cat:'misc',title:'展会资料打印',sub:'1 张发票',amount:300,atts:1}
   ]},
  {id:'shenzhen',dest:'深圳',start:'2026-11-20',end:'2026-11-21',days:2,atts:3,total:980,status:'paid',meal:60,hotel:240,transport:680,note:'设计周 · 海上世界',
   receipts:[
    {id:'sz1',date:'11.21',cat:'flight',title:'ZH9102 深圳宝安 → 杭州萧山',sub:'1 张发票 + 行程单',amount:680,atts:2},
    {id:'sz2',date:'11.21',cat:'hotel',title:'海上世界 · 亚朵',sub:'1 张发票',amount:240,atts:1}
   ]}
];
let state = {filter:'all', selectedId:'hangzhou'};
let sheet = null;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const app = $('#app');

function stamp(t){return `<span class="stamp ${t.status==='paid'?'green':'red'}">${t.status==='paid'?'已报销':'未报销'}</span>`}
function range(t){return t.start.slice(5).replace('-','.')+' – '+t.end.slice(5).replace('-','.')}
function toast(text){
  const el=$('#toast'); el.textContent=text; el.classList.add('on');
  clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove('on'),2200);
}
function renderHome(){
  const list=trips.filter(t=>state.filter==='all'||t.status===state.filter);
  const draft=trips.filter(t=>t.status==='draft');
  const paid=trips.filter(t=>t.status==='paid');
  const unpaid=draft.reduce((s,t)=>s+t.total,0);
  const paidTotal=paid.reduce((s,t)=>s+t.total,0);
  $('#trip-list').innerHTML=list.map(t=>`
    <button class="trip-card ${t.status==='paid'?'paid':''}" data-trip="${t.id}">
      <span class="date-rail"><b>${t.start.slice(8)}</b><span>${Number(t.start.slice(5,7))}月</span></span>
      <span class="card-main">
        <span class="card-top"><h3>${t.dest}</h3>${stamp(t)}</span>
        <p class="card-sub">${range(t)} · ${t.days} 天 · ${t.note}</p>
        <span class="card-foot"><span class="card-att"><svg><use href="#i-paperclip"/></svg>${t.atts} 张附件</span><span class="card-money"><small>合计</small>${money(t.total)}</span></span>
      </span>
    </button>`).join('') || `<div class="home-note"><span class="mini-mark">空</span><p>这个筛选下没有记录。</p></div>`;
  $('.balance-amount').innerHTML='¥'+Number(unpaid).toLocaleString('zh-CN')+'<span>.00</span>';
  const draftAtts=trips.filter(t=>t.status==='draft').reduce((s,t)=>s+t.atts,0);
  $('.balance-meta').textContent=`${draftAtts} 张附件 · 已报销 ${money(paidTotal)}`;
  $('.balance-count').textContent=`${draft.length} 次`;
  const ratio=trips.length?Math.round(paidTotal/(unpaid+paidTotal)*100):0;
  $('.balance-bar i').style.width=ratio+'%';
  $('.balance-labels').innerHTML=`<span>全部 ${trips.length} 笔 · 已报 ${ratio}%</span><span>已报 ¥${paidTotal.toLocaleString('zh-CN')}</span>`;
  $$('.filter').forEach(b=>b.classList.toggle('on',b.dataset.filter===state.filter));
  $('[data-filter="all"] b').textContent=trips.length;
  $('[data-filter="draft"] b').textContent=draft.length;
  $('[data-filter="paid"] b').textContent=paid.length;
}
function groupReceipts(t){
  const groups={};
  t.receipts.forEach(r=>{(groups[r.date]||=[]).push(r)});
  return Object.entries(groups).map(([date,list])=>`
    <div class="date-group">
      <div class="date-group-head"><b>${date}</b><span>${list.length} 笔 · ${money(list.reduce((s,r)=>s+r.amount,0))}</span></div>
      ${list.map(r=>`<button class="receipt-row" data-receipt="${r.id}">
        <span class="cat-ico">${CAT[r.cat]||'票'}</span>
        <span class="receipt-main"><b>${r.title}</b><span>${r.sub}</span></span>
        <span class="receipt-money">${money(r.amount)}</span>
      </button>`).join('')}
    </div>`).join('');
}
function renderDetail(){
  const t=trips.find(x=>x.id===state.selectedId);
  if(!t) return;
  $('#detail-scroll').innerHTML=`
    <div class="detail-title">
      <div><span class="detail-date">${t.start.replaceAll('-','.')} — ${t.end.replaceAll('-','.')}</span><h1>${t.dest}</h1><p>${t.note} · ${t.days} 天 · ${t.atts} 张附件</p></div>
      ${stamp(t)}
    </div>
    <section class="total-card">
      <small>本次差旅合计</small>
      <strong><em>¥</em>${Number(t.total).toLocaleString('zh-CN')}<span style="font-size:12px;color:var(--muted)">.00</span></strong>
      <div class="total-formula">票据 ${money(t.receipts.reduce((s,r)=>s+r.amount,0))} + 自动补助 ${money(t.meal)}</div>
      <div class="total-break">
        <div><span>伙食补助</span><b>${money(t.meal)}</b></div>
        <div><span>住宿</span><b>${money(t.hotel)}</b></div>
        <div><span>交通及其他</span><b>${money(t.transport)}</b></div>
      </div>
    </section>
    <section class="detail-sec">
      <div class="sec-title"><h2>票据明细</h2><span class="sec-right"><em>${t.receipts.length} 笔 · ${t.atts} 张附件</em><button data-action="add-receipt">＋ 补一张</button></span></div>
      ${t.receipts.length?groupReceipts(t):`<div class="home-note" style="margin:8px 0 0;border-top:0"><span class="mini-mark">票</span><p>还没有票据，点下方“补一张”开始。</p></div>`}
    </section>
    <div class="detail-note"><span>记录编号 ${t.id.toUpperCase()}-2026</span><span>合计含自动补助</span></div>`;
  $('#detail-bottom').innerHTML=`
    ${t.status==='draft'
      ? `<button class="secondary" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button><button class="primary" data-action="mark-paid"><svg><use href="#i-stamp"/></svg>标记已报销</button>`
      : `<button class="secondary" data-action="revert-paid">撤销已报销</button><button class="primary" data-action="export"><svg><use href="#i-download"/></svg>导出本次发票</button>`}`;
}
function showView(name){
  $('#view-home').hidden=name!=='home';
  $('#view-detail').hidden=name!=='detail';
  if(name==='detail'){renderDetail();$$('.tab').forEach(t=>t.classList.remove('on'));}
  else {$$('.tab').forEach(t=>t.classList.toggle('on',t.dataset.nav==='home'));}
}
function openTrip(id){state.selectedId=id;showView('detail');}
function closeSheet(){const r=$('#sheet-root');r.classList.remove('on');r.innerHTML='';sheet=null;}

function openSheet(html){
  const r=$('#sheet-root');
  r.innerHTML=`<div class="sheet-back" data-action="close-sheet"></div><div class="sheet">${html}</div>`;
  r.classList.add('on');
}

function openReceipt(receiptId){
  const t=trips.find(x=>x.id===state.selectedId);
  const r=receiptId?t.receipts.find(x=>x.id===receiptId):null;
  const invoiceCount=r?(r.cat==='flight'?1:r.atts):0;
  const itinerary=r?(r.cat==='flight'?1:0):0;
  sheet={cat:r?r.cat:'train',invoiceCount,itinerary,receipt:r};
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>${r?'修改票据':'补一张票据'}</h2><p>${t.dest} · ${r?r.date:'今天'}</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body">
      <div class="field-label">类别 <em>一张票据一组</em></div>
      <div class="cat-grid" id="cat-grid">${Object.entries(CAT).map(([k,v])=>`<button class="cat-chip ${k===sheet.cat?'on':''}" data-cat="${k}">${v}</button>`).join('')}</div>
      <div class="field-label">金额 <em>必填</em></div>
      <div class="amount-box"><span>¥</span><input id="amount" value="${r?r.amount:''}" inputmode="decimal" aria-label="金额" placeholder="0.00"></div>
      <div class="form-two" style="margin-top:10px">
        <div class="field"><label>票据日期</label><input id="date" value="2026-11-02"></div>
        <div class="field"><label>地点</label><input id="place" value="${t.dest}"></div>
      </div>
      <div class="att-section">
        <div class="att-head"><b>发票附件</b><span class="count-pill" id="sheet-count">2 张</span></div>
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
        <input class="note-input" id="receipt-note" value="${r?r.title:''}" placeholder="例如 G7501 杭州东 → 上海虹桥">
      </div>
    </div>
    <div class="sheet-foot"><button class="cancel" data-action="close-sheet">取消</button><button class="save" data-action="save-receipt"><svg><use href="#i-check"/></svg>保存票据</button></div>`);
  renderInvoiceRows();
  updateItinerary();
}

function renderInvoiceRows(){
  const n=sheet.invoiceCount;
  const rows=Array.from({length:n},(_,i)=>{
    const pdf=i%2===0;
    return `<div class="att-row">
      ${pdf?`<div class="att-thumb pdf">PDF</div>`:`<div class="att-thumb" style="background:linear-gradient(135deg,#f3ead8,#e7dcc4);display:grid;place-items:center;color:#9b8e73;font-family:var(--serif);font-size:9px">票</div>`}
      <div class="att-info"><b>${pdf?'taxi_20261102_'+String(i+1).padStart(2,'0')+'.pdf':'invoice_'+String(i+1).padStart(2,'0')+'.jpg'}</b><span>发票 · ${pdf?'PDF':'图片'}</span></div>
      <button class="att-act" data-action="remove-invoice" data-i="${i}">移除</button>
    </div>`;
  }).join('');
  $('#invoice-list').innerHTML=rows;
  const count=Math.max(1,n);
  $('#sheet-count').textContent=count+' 张';
}
function updateItinerary(){
  const show=itineraryCats.includes(sheet.cat);
  $('#itinerary-section').style.display=show?'block':'none';
  if(!show){sheet.itinerary=0;return;}
  $('#itinerary-list').innerHTML=sheet.itinerary?`<div class="att-row"><div class="att-thumb pdf">PDF</div><div class="att-info"><b>itinerary_20261102.pdf</b><span>行程单 · PDF</span></div><button class="att-act" data-action="remove-itinerary">移除</button></div>`:'';
}
function openExport(){
  const t=trips.find(x=>x.id===state.selectedId);
  const pages=Math.max(1,t.receipts.length);
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>导出本次发票</h2><p>${t.dest} · ${t.receipts.length} 笔票据</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body">
      <div class="total-card" style="margin-top:0"><small>将生成</small><strong style="font-size:23px">差旅发票_${t.dest}_${t.start}.pdf</strong>
        <div class="mini-list"><div class="mini-row"><span>合并发票</span><b>${t.receipts.length} 张</b></div><div class="mini-row"><span>文件页数</span><b>${pages} 页</b></div><div class="mini-row"><span>保存位置</span><b>下载 / 差旅报销簿</b></div></div>
      </div>
      <p class="att-hint" style="margin-top:12px">图片发票会转成 A4 页；PDF 发票保留原页。行程单不参与发票导出。</p>
    </div>
    <div class="sheet-foot"><button class="cancel" data-action="close-sheet">取消</button><button class="save" data-action="save-pdf"><svg><use href="#i-download"/></svg>保存 PDF</button></div>`);
}
function openMonth(){
  const draft=trips.filter(t=>t.status==='draft').reduce((s,t)=>s+t.total,0);
  const paid=trips.filter(t=>t.status==='paid').reduce((s,t)=>s+t.total,0);
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>2026 年 11 月</h2><p>月度台账 · 4 次出差</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body"><div class="month-summary"><div class="big">${money(draft+paid)}</div><div class="sub">本月合计 · 已报销 ${money(paid)} · 未报销 ${money(draft)}</div>
      <div class="bar-row"><span>交通</span><i><em style="width:52%"></em></i><b>¥4,060</b></div>
      <div class="bar-row"><span>住宿</span><i><em style="width:33%"></em></i><b>¥2,580</b></div>
      <div class="bar-row"><span>市内</span><i><em style="width:9%"></em></i><b>¥701</b></div>
      <div class="bar-row"><span>杂支</span><i><em style="width:6%"></em></i><b>¥476</b></div>
    </div></div>
    <div class="sheet-foot"><button class="save" data-action="close-sheet">返回总览</button></div>`);
}
function openSettings(){
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>我的</h2><p>沈予安 · 产品设计部</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <div class="sheet-body">
      <div class="setting-row"><span>默认伙食标准</span><b>30 元 / 天</b></div>
      <div class="setting-row"><span>住宿标准</span><b>350 元 / 晚</b></div>
      <div class="setting-row"><span>本机附件</span><b>22 张 · 3.2 MB</b></div>
      <div class="setting-row"><span>数据备份</span><b style="color:var(--ink-2)">导出 JSON</b></div>
      <p class="att-hint" style="margin-top:14px">数据只存在这台手机，换设备前先导出备份。</p>
    </div>
    <div class="sheet-foot"><button class="save" data-action="close-sheet">完成</button></div>`);
}
function openNewTrip(edit=false){
  const t=edit?trips.find(x=>x.id===state.selectedId):null;
  openSheet(`<div class="sheet-grab"></div>
    <div class="sheet-head"><div><h2>${edit?'编辑出差':'新建一次出差'}</h2><p>一条记录对应一次出差，票据之后再补。</p></div><button class="sheet-close" data-action="close-sheet" aria-label="关闭"><svg><use href="#i-close"/></svg></button></div>
    <form class="sheet-body" id="trip-form">
      <div class="field-label">目的地 <em>必填</em></div>
      <input class="note-input" name="dest" required value="${t?t.dest:''}" placeholder="例如 杭州">
      <div class="form-two" style="margin-top:10px">
        <div class="field"><label>开始日期</label><input name="start" type="date" value="${t?t.start:'2026-11-02'}"></div>
        <div class="field"><label>结束日期</label><input name="end" type="date" value="${t?t.end:'2026-11-03'}"></div>
      </div>
      <div class="field-label">伙食补助</div>
      <div class="cat-grid" style="grid-template-columns:1fr 1fr">
        <button type="button" class="cat-chip on">30 元 / 天</button><button type="button" class="cat-chip">40 元 / 天</button>
      </div>
    </form>
    <div class="sheet-foot"><button class="cancel" data-action="close-sheet">取消</button><button class="save" data-action="save-trip" data-edit="${edit?1:0}"><svg><use href="#i-check"/></svg>${edit?'保存修改':'创建出差'}</button></div>`);
}

app.addEventListener('click',e=>{
  const trip=e.target.closest('[data-trip]');
  if(trip){openTrip(trip.dataset.trip);return;}
  const filter=e.target.closest('[data-filter]');
  if(filter){state.filter=filter.dataset.filter;renderHome();return;}
  const nav=e.target.closest('[data-nav]');
  if(nav){
    if(nav.dataset.nav==='home'){showView('home');renderHome();}
    if(nav.dataset.nav==='month')openMonth();
    if(nav.dataset.nav==='settings')openSettings();
    return;
  }
  const receipt=e.target.closest('[data-receipt]');
  if(receipt){openReceipt(receipt.dataset.receipt);return;}
  const cat=e.target.closest('[data-cat]');
  if(cat){
    sheet.cat=cat.dataset.cat;
    $$('.cat-chip[data-cat]').forEach(x=>x.classList.toggle('on',x.dataset.cat===sheet.cat));
    updateItinerary();renderInvoiceRows();return;
  }
  const act=e.target.closest('[data-action]');
  if(!act)return;
  const a=act.dataset.action;
  if(a==='back'){showView('home');renderHome();}
  if(a==='new-trip')openNewTrip(false);
  if(a==='edit-trip')openNewTrip(true);
  if(a==='close-sheet')closeSheet();
  if(a==='settings')openSettings();
  if(a==='export')openExport();
  if(a==='add-receipt'){openReceipt();}
  if(a==='mark-paid'){const t=trips.find(x=>x.id===state.selectedId);t.status='paid';renderDetail();renderHome();toast('已标记为已报销 · 可在顶部撤销');}
  if(a==='revert-paid'){const t=trips.find(x=>x.id===state.selectedId);t.status='draft';renderDetail();renderHome();toast('已撤销，回到未报销');}
  if(a==='add-invoice'){sheet.invoiceCount++;renderInvoiceRows();}
  if(a==='remove-invoice'){sheet.invoiceCount=Math.max(0,sheet.invoiceCount-1);renderInvoiceRows();}
  if(a==='add-itinerary'){sheet.itinerary=1;updateItinerary();}
  if(a==='remove-itinerary'){sheet.itinerary=0;updateItinerary();}
  if(a==='save-receipt'){
    const t=trips.find(x=>x.id===state.selectedId);
    const amount=Number($('#amount').value)||0;
    const note=$('#receipt-note').value.trim()||'未命名票据';
    const atts=Math.max(1,sheet.invoiceCount)+sheet.itinerary;
    const sub=`${Math.max(1,sheet.invoiceCount)} 张发票${sheet.itinerary?' + 行程单':''}`;
    if(sheet.receipt){Object.assign(sheet.receipt,{cat:sheet.cat,amount,title:note,sub,atts});}
    else{t.receipts.unshift({id:'r'+Date.now(),date:'11.02',cat:sheet.cat,title:note,sub,amount,atts});}
    t.atts=t.receipts.reduce((s,x)=>s+x.atts,0);
    t.total=t.receipts.reduce((s,x)=>s+x.amount,0)+t.meal;
    closeSheet();renderDetail();renderHome();toast('票据已保存');
  }
  if(a==='save-pdf'){closeSheet();toast('已保存 差旅发票_杭州_2026-11-01.pdf');}
  if(a==='save-trip'){
    const edit=act.dataset.edit==='1';
    const fd=new FormData($('#trip-form'));
    const dest=String(fd.get('dest')).trim();if(!dest){toast('先填写目的地');return;}
    const start=String(fd.get('start')),end=String(fd.get('end'));
    const days=Math.max(1,Math.round((new Date(end)-new Date(start))/86400000)+1);
    if(edit){const t=trips.find(x=>x.id===state.selectedId);Object.assign(t,{dest,start,end,days});closeSheet();renderDetail();renderHome();toast('出差已更新');}
    else{const id='trip'+Date.now();trips.unshift({id,dest,start,end,days,atts:0,total:0,status:'draft',meal:days*30,hotel:0,transport:0,note:'新出差',receipts:[]});state.selectedId=id;closeSheet();showView('detail');renderHome();toast('已创建，去补第一张票据');}
  }
});

renderHome();
