/* 差旅报销簿 · 共用核心：数据、计算、附件、PDF、备份 */
const APP_VERSION = 'v4.0.0';
const STORE_KEY = document.documentElement.dataset.store || 'chailv-web-v1';
const STORE_LIMIT = 5 * 1024 * 1024;
const BUILD_DATE = '2026-11-02';

const CATS = {
  train:  { label: '火车', short: '火车' },
  flight: { label: '飞机', short: '飞机' },
  bus:    { label: '汽车', short: '汽车' },
  ship:   { label: '船',   short: '船' },
  luggage:{ label: '行李', short: '行李' },
  hotel:  { label: '住宿', short: '住宿' },
  local:  { label: '市内', short: '市内' },
  misc:   { label: '杂支', short: '杂支' }
};
const CAT_ORDER = ['train', 'flight', 'bus', 'ship', 'luggage', 'hotel', 'local', 'misc'];
const STATUS = {
  draft: { label: '未报销' },
  paid:  { label: '已报销' }
};
const ATT_ROLE = { invoice: '发票/票据', itinerary: '行程单' };
const keepsItinerary = cat => cat === 'flight' || cat === 'local';
const DEMO_IMG = 'data:image/jpeg;base64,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';

const pad2 = n => String(n).padStart(2, '0');
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function fmtNum(n) {
  const v = r2(Number(n) || 0);
  return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
const money = n => '¥' + fmtNum(n);
function isoToday() { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; }
function parseISO(s) { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, (m||1)-1, d||1); }
function toISO(d) { return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; }
function addDaysISO(iso, n) { const d = parseISO(iso); d.setDate(d.getDate()+n); return toISO(d); }
function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000) + 1; }
function fmtShort(iso) { const d = parseISO(iso); return `${pad2(d.getMonth()+1)}.${pad2(d.getDate())}`; }
function fmtCN(iso) { const d = parseISO(iso); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`; }
function monthOf(iso) { return String(iso).slice(0, 7); }
function monthLabel(ym) { const [y,m] = ym.split('-'); return `${y}年${Number(m)}月`; }
function weekdayCN(iso) { return ['周日','周一','周二','周三','周四','周五','周六'][parseISO(iso).getDay()]; }

function defaultDB() {
  return {
    version: 2,
    profile: { name: '', dept: '', title: '', mealStd: 30, hotelStd: 350 },
    trips: [],
    createdAt: new Date().toISOString()
  };
}
function normalizeDB(raw) {
  const base = defaultDB();
  if (!raw || typeof raw !== 'object') return base;
  const p = raw.profile || {};
  base.profile = {
    name: String(p.name || ''), dept: String(p.dept || ''), title: String(p.title || ''),
    mealStd: [30,40].includes(Number(p.mealStd)) ? Number(p.mealStd) : (Number(p.mealStd) >= 40 ? 40 : 30),
    hotelStd: Number.isFinite(Number(p.hotelStd)) ? Number(p.hotelStd) : 350
  };
  base.trips = (Array.isArray(raw.trips) ? raw.trips : []).map(t => ({
    id: String(t.id || uid()),
    dest: String(t.dest || ''),
    start: String(t.start || isoToday()),
    end: String(t.end || t.start || isoToday()),
    mealDays: t.mealDays == null || t.mealDays === '' ? null : Number(t.mealDays),
    mealStd: [30,40].includes(Number(t.mealStd)) ? Number(t.mealStd) : (Number(t.mealStd) >= 40 ? 40 : base.profile.mealStd),
    hotelStd: Number.isFinite(Number(t.hotelStd)) ? Number(t.hotelStd) : base.profile.hotelStd,
    status: t.status === 'paid' ? 'paid' : 'draft',
    createdAt: t.createdAt || new Date().toISOString(),
    paidAt: t.paidAt || null,
    demo: !!t.demo,
    receipts: (Array.isArray(t.receipts) ? t.receipts : []).filter(r => CATS[r.cat]).map(r => {
      const rawAtts = Array.isArray(r.attachments) ? r.attachments : [];
      let atts = rawAtts.map(a => {
        if (!a || typeof a.data !== 'string' || !/^data:(image\/|application\/pdf)/.test(a.data)) return null;
        return { role: a.role === 'itinerary' ? 'itinerary' : 'invoice', kind: attKind(a.data), data: a.data, name: String(a.name || '') };
      }).filter(Boolean);
      if (!atts.length && typeof r.photo === 'string' && /^data:(image\/|application\/pdf)/.test(r.photo)) {
        atts.push({ role: 'invoice', kind: attKind(r.photo), data: r.photo, name: String(r.fileName || '') });
      }
      return {
        id: String(r.id || uid()), cat: r.cat,
        amount: r2(Math.max(0, Number(r.amount) || 0)),
        date: String(r.date || t.start || isoToday()),
        place: String(r.place || ''),
        sheets: Math.max(1, Math.round(Number(r.sheets) || 1)),
        note: String(r.note || ''),
        attachments: atts
      };
    })
  }));
  return base;
}
function loadDB() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? normalizeDB(JSON.parse(raw)) : defaultDB();
  } catch (e) { return defaultDB(); }
}
let db = loadDB();
function saveDB() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    if (typeof toast === 'function') toast('本机存储空间不足：请删除部分附件，或先导出备份', 'err', 5200);
    return false;
  }
}
function storeSize() { try { return new Blob([JSON.stringify(db)]).size; } catch (e) { return 0; } }
function getTrip(id) { return db.trips.find(t => t.id === id); }

function sortedTrips(list) {
  return list.slice().sort((a,b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : (a.createdAt < b.createdAt ? 1 : -1)));
}
function totals(t) {
  const days = Math.max(1, daysBetween(t.start, t.end));
  const nights = Math.max(0, days - 1);
  const by = {}; CAT_ORDER.forEach(c => by[c] = 0);
  let sheets = 0, atts = 0, attInv = 0, attIti = 0;
  (t.receipts || []).forEach(r => {
    by[r.cat] = r2((by[r.cat] || 0) + Number(r.amount || 0));
    sheets += Number(r.sheets || 1);
    const list = attachmentsOf(r);
    atts += list.length;
    list.forEach(a => { if (a.role === 'itinerary') attIti++; else attInv++; });
  });
  const mealDays = t.mealDays === null ? days : clamp(Number(t.mealDays) || 0, 0, 120);
  const rawStd = Number(t.mealStd != null ? t.mealStd : db.profile.mealStd);
  const mealStd = rawStd === 40 ? 40 : rawStd >= 40 ? 40 : 30;
  const meal = r2(mealDays * mealStd);
  const hotel = r2(by.hotel);
  const transport = r2(['train','flight','bus','ship','luggage','local'].reduce((s,c) => s + by[c], 0));
  const misc = r2(by.misc);
  const total = r2(meal + hotel + transport + misc);
  const hotelStd = Number(t.hotelStd != null ? t.hotelStd : db.profile.hotelStd);
  const hotelOver = nights > 0 ? Math.max(0, r2(hotel - nights * hotelStd)) : 0;
  const hotelAvg = nights > 0 ? r2(hotel / nights) : 0;
  return { days, nights, by, sheets, atts, attInv, attIti, mealDays, mealStd, meal, hotel, transport, misc, total, hotelStd, hotelOver, hotelAvg };
}
function tripSheets(t) { return (t.receipts || []).reduce((s,r) => s + Number(r.sheets || 1), 0); }
function monthStats(ym) {
  const list = sortedTrips(db.trips.filter(t => monthOf(t.start) === ym));
  let total=0, paid=0, unpaid=0, sheets=0, atts=0;
  const cats = {}; CAT_ORDER.forEach(c => cats[c] = 0);
  list.forEach(t => {
    const p = totals(t);
    total += p.total; sheets += p.sheets; atts += p.atts;
    if (t.status === 'paid') paid += p.total; else unpaid += p.total;
    CAT_ORDER.forEach(c => cats[c] += p.by[c]);
  });
  return { ym, list, count: list.length, total: r2(total), paid: r2(paid), unpaid: r2(unpaid), sheets, atts, cats };
}

function buildDemoTrips() {
  const ym = monthOf(isoToday());
  const d = n => `${ym}-${pad2(n)}`;
  const mk = (id,dest,start,end,mealStd,status,items,demo=true) => ({
    id, dest, start, end, mealDays: null, mealStd, hotelStd: 350, status,
    createdAt: new Date().toISOString(), paidAt: status === 'paid' ? end : null, demo,
    receipts: items.map((x,i) => ({
      id: id + '-r' + i, cat: x[0], amount: x[1], date: addDaysISO(start, x[2] || 0),
      place: dest, sheets: 1, note: x[3] || '', attachments: []
    }))
  });
  const trips = [
    mk('demo-hz','杭州', d(1), d(2), 30, 'draft', [
      ['train',73,0,'G7562 上海虹桥 → 杭州东'],['hotel',960,0,'西湖边 · 全季'],
      ['local',46,1,'地铁 2 号线'],['train',73,1,'G7501 杭州东 → 上海虹桥'],['misc',35,1,'打印与行李寄存']
    ]),
    mk('demo-cd','成都', d(5), d(7), 30, 'draft', [
      ['flight',1180,0,'CA4512 成都天府 → 杭州萧山'],['hotel',380,0,'全季 · 高新区'],
      ['hotel',380,1,'全季 · 高新区'],['local',68,2,'天府机场 → 高新区'],['local',42,2,'客户园区往返']
    ]),
    mk('demo-bj','北京', d(12), d(15), 30, 'paid', [
      ['train',553,0,'G10 上海虹桥 → 北京南'],['hotel',600,0,'北辰 · 全季'],
      ['hotel',600,1,'北辰 · 全季'],['hotel',600,2,'北辰 · 全季'],['train',553,3,'G14 北京南 → 上海虹桥'],
      ['local',86,3,'国家会议中心 → 北京南'],['local',38,0,'虹桥 → 国家会议中心'],['misc',300,0,'展会资料打印']
    ]),
    mk('demo-sz','深圳', d(20), d(21), 30, 'paid', [
      ['flight',680,0,'ZH9102 深圳宝安 → 杭州萧山'],['hotel',240,0,'海上世界 · 亚朵']
    ])
  ];
  const notes = { 'demo-hz':'客户走访 · 西湖区', 'demo-cd':'供应商评审 · 高新区', 'demo-bj':'行业展会 · 国家会议中心', 'demo-sz':'设计周 · 海上世界' };
  trips.forEach(t => { t.note = notes[t.id] || ''; });
  const demoAtt = { role:'invoice', kind:'image', data:DEMO_IMG, name:'demo-invoice.jpg' };
  trips.forEach(t => t.receipts.forEach(r => { r.attachments = [{ ...demoAtt }]; }));
  trips.find(t => t.id === 'demo-hz').receipts[2].attachments.push({ ...demoAtt });
  trips.find(t => t.id === 'demo-sz').receipts[0].attachments.push({ ...demoAtt });
  return trips;
}
function loadDemo() {
  db.trips = db.trips.filter(t => !t.demo).concat(buildDemoTrips());
  saveDB();
}
function clearDemo() { db.trips = db.trips.filter(t => !t.demo); saveDB(); }

function attachmentsOf(r) { return r && Array.isArray(r.attachments) ? r.attachments : []; }
function attKind(data) { return /^data:application\/pdf/.test(String(data)) ? 'pdf' : 'image'; }
function primaryAtt(r) { const list = attachmentsOf(r); return list.find(a => a.role === 'invoice') || list[0] || null; }
function dataURLToBlob(dataURL) {
  const [head, body] = String(dataURL).split(',');
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  const bin = atob(body || '');
  const bytes = new Uint8Array(bin.length);
  for (let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
function dataURLBytes(dataURL) {
  const body = String(dataURL).split(',')[1] || '';
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  return bytes;
}
function readFileData(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}
function compressImage(file) {
  return new Promise((resolve,reject) => {
    if (!file.type || !file.type.startsWith('image/')) return reject(new Error('请选择图片文件'));
    if (file.size > 12*1024*1024) return reject(new Error('图片大于 12MB，请先裁剪'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 1000;
        let w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
        const scale = Math.min(1, max/Math.max(w,h));
        w=Math.max(1,Math.round(w*scale)); h=Math.max(1,Math.round(h*scale));
        const c=document.createElement('canvas'); c.width=w; c.height=h;
        const ctx=c.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h); ctx.drawImage(img,0,0,w,h);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg',0.62));
      } catch(e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片无法读取')); };
    img.src = url;
  });
}
async function readAttachment(file) {
  if (!file) throw new Error('没有选择文件');
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    if (file.size > 2*1024*1024) throw new Error('PDF 不能超过 2MB');
    return { kind:'pdf', data: await readFileData(file), name: file.name };
  }
  if (!file.type.startsWith('image/')) throw new Error('只支持图片或 PDF');
  return { kind:'image', data: await compressImage(file), name: file.name };
}

function downloadBlob(name, blob) {
  const bridge = window.AndroidBridge;
  if (bridge && typeof bridge.saveBase64 === 'function') {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const b64 = String(reader.result || '').split(',')[1] || '';
        bridge.saveBase64(name, blob.type || 'application/octet-stream', b64);
      } catch (e) { /* 原生保存失败时保持页面不崩 */ }
    };
    reader.readAsDataURL(blob);
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function downloadPdfBytes(name, bytes) { downloadBlob(name, new Blob([bytes], { type:'application/pdf' })); }
function safeName(v) { return String(v||'').replace(/[\\/:*?"<>|]/g,'_').slice(0,45); }
async function addAttachmentToPdf(pdf, att) {
  if (att.kind === 'pdf') {
    const src = await PDFLib.PDFDocument.load(dataURLBytes(att.data));
    const pages = await pdf.copyPages(src, src.getPageIndices());
    pages.forEach(p => pdf.addPage(p));
    return;
  }
  const bytes = dataURLBytes(att.data);
  const isPng = /^data:image\/png/.test(att.data);
  const img = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
  const page = pdf.addPage([595.28, 841.89]);
  const margin = 36;
  const maxW = page.getWidth() - margin*2, maxH = page.getHeight() - margin*2;
  const scale = Math.min(maxW/img.width, maxH/img.height, 1);
  page.drawImage(img, { x:(page.getWidth()-img.width*scale)/2, y:(page.getHeight()-img.height*scale)/2, width:img.width*scale, height:img.height*scale });
}
async function exportReceiptPdf(trip, receipt) {
  let invoices = attachmentsOf(receipt).filter(a => a.role === 'invoice');
  if (!invoices.length) invoices = attachmentsOf(receipt).slice(0,1);
  if (!invoices.length) throw new Error('这张票据还没有发票附件');
  const name = `发票_${receipt.date}_${CATS[receipt.cat].label}_${safeName(trip.dest)}.pdf`;
  if (invoices.length === 1 && invoices[0].kind === 'pdf') {
    downloadPdfBytes(name, dataURLBytes(invoices[0].data));
  } else {
    const pdf = await PDFLib.PDFDocument.create();
    for (const inv of invoices) await addAttachmentToPdf(pdf, inv);
    downloadPdfBytes(name, await pdf.save());
  }
  return invoices.length;
}
async function exportTripPdf(trip) {
  const rows = trip.receipts.slice().sort((a,b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const items = [];
  let missing = 0;
  rows.forEach(r => {
    const inv = attachmentsOf(r).filter(a => a.role === 'invoice');
    if (!inv.length) { missing++; return; }
    inv.forEach(att => items.push(att));
  });
  if (!items.length) throw new Error('没有可导出的发票');
  const pdf = await PDFLib.PDFDocument.create();
  for (const att of items) await addAttachmentToPdf(pdf, att);
  const name = `差旅发票_${safeName(trip.dest)}_${trip.start}.pdf`;
  downloadPdfBytes(name, await pdf.save());
  return { count: items.length, missing };
}
function receiptTotal(t) { return r2(t.receipts.reduce((s,r) => s + Number(r.amount||0), 0)); }
function tripsCsv(list) {
  const rows = [['日期','目的地','类别','金额','票据张数','备注']];
  let total = 0, sheets = 0;
  list.forEach(t => t.receipts.forEach(r => {
    rows.push([r.date,t.dest,CATS[r.cat].label,r.amount,r.sheets,r.note]);
    total += Number(r.amount||0); sheets += Number(r.sheets||1);
  }));
  rows.push([]);
  rows.push(['合计','', '', r2(total), sheets, '']);
  return '\ufeff' + rows.map(row => row.map(v => `"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
}
function monthCsv(ym) { return tripsCsv(monthStats(ym).list); }
function backupJson() {
  return JSON.stringify({ ...db, exportedAt: new Date().toISOString(), appVersion: APP_VERSION }, null, 2);
}
function importBackup(text) {
  const raw = JSON.parse(text);
  if (!raw || !Array.isArray(raw.trips)) throw new Error('不是有效的差旅报销备份');
  db = normalizeDB(raw);
  saveDB();
  return db;
}
