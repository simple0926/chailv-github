/* ============================================================
   差旅报销簿 — 应用层
   数据全部保存在本机 localStorage，无网络请求。
   ============================================================ */
'use strict';

const APP_VERSION = 'v3.0.0';
const objLink = window.URL.createObjectURL.bind(window.URL);
const dropLink = window.URL.revokeObjectURL.bind(window.URL);
const BUILD_DATE = '2026-11-02';
const STORE_KEY = 'chailv-baoxiao-v1';
const STORE_LIMIT = 5 * 1024 * 1024;

const CATS = {
  train:   { label: '火车',     full: '火车费' },
  flight:  { label: '飞机',     full: '飞机费' },
  bus:     { label: '汽车',     full: '汽车费' },
  ship:    { label: '船',       full: '船费' },
  luggage: { label: '行李',     full: '行李费' },
  hotel:   { label: '住宿',     full: '住宿费' },
  local:   { label: '市内交通', full: '市内交通费' },
  misc:    { label: '杂支',     full: '杂支费' }
};
const CAT_ORDER = ['train', 'flight', 'bus', 'ship', 'luggage', 'hotel', 'local', 'misc'];
const FORM_COLS = ['train', 'bus', 'ship', 'flight', 'luggage', 'local', 'misc'];
const STATUS = {
  draft: { label: '未报销', cls: 'draft' },
  paid:  { label: '已报销', cls: 'paid' }
};

/* ---------------- 基础工具 ---------------- */
const pad2 = n => String(n).padStart(2, '0');
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, m => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]
  ));
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function fmtPlain(n) { return r2(Number(n) || 0).toFixed(2); }
function fmtNum(n) {
  const v = r2(Number(n) || 0);
  return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function money(n) { return '¥' + fmtNum(n); }

function isoToday() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function toISO(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function addDaysISO(iso, n) { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000) + 1; }
function fmtShort(iso) { const d = parseISO(iso); return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function fmtCN(iso) { const d = parseISO(iso); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; }
function fmtSlot(iso) { const d = parseISO(iso); return `${d.getMonth() + 1}月${d.getDate()}日`; }
function monthOf(iso) { return String(iso).slice(0, 7); }
function monthLabel(ym) { const [y, m] = ym.split('-'); return `${y}年${Number(m)}月`; }
function addMonths(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function weekdayCN(iso) {
  return '日一二三四五六'[parseISO(iso).getDay()];
}

/* ---------------- 人民币大写 ---------------- */
function upperMoney(amount) {
  const digits = '零壹贰叁肆伍陆柒捌玖';
  const units = ['', '拾', '佰', '仟'];
  const big = ['', '万', '亿', '兆'];
  let cents = Math.round((Math.abs(Number(amount) || 0)) * 100);
  const yuan = Math.floor(cents / 100);
  const jiao = Math.floor((cents % 100) / 10);
  const fen = cents % 10;

  if (yuan === 0 && jiao === 0 && fen === 0) return '零元整';

  const section = g => {
    if (!g) return '';
    const s = String(g).padStart(4, '0');
    let out = '', zero = false;
    for (let i = 0; i < 4; i++) {
      const d = Number(s[i]);
      const pos = 3 - i;
      if (d === 0) { if (out) zero = true; }
      else {
        if (zero) { out += '零'; zero = false; }
        out += digits[d] + units[pos];
      }
    }
    return out;
  };

  let groups = [];
  let n = yuan;
  if (n === 0) groups = [0];
  else { while (n > 0) { groups.push(n % 10000); n = Math.floor(n / 10000); } }

  let out = '';
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    if (out && g < 1000) out += '零';
    out += section(g) + big[i];
  }
  out = out ? out + '元' : '零元';
  if (jiao === 0 && fen === 0) out += '整';
  else if (jiao === 0) out += '零' + digits[fen] + '分';
  else out += digits[jiao] + '角' + (fen ? digits[fen] + '分' : '');
  return out;
}

/* ---------------- 图标 ---------------- */
const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.64 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06A2 2 0 1 1 7.07 4.14l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 19l-7-7 7-7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 19l-7-7 7-7"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.4"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2.5 20h19L12 3z"/><path d="M12 9v5M12 17.2v.2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 9 18 20 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h8l4 4v16H6z"/><path d="M14 2v4h4M9 12h6M9 16h6"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 11l5 5 5-5M4 21h16"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9M7 13l5-5 5 5M4 4h16"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.2"/></svg>'
};

/* ---------------- 数据层 ---------------- */
let storageOK = true;
let db = null;

function defaultDB() {
  return {
    version: 1,
    profile: { name: '', dept: '', title: '', mealStd: 30, hotelStd: 350 },
    trips: [],
    createdAt: new Date().toISOString()
  };
}
function normalizeDB(raw) {
  const base = defaultDB();
  if (!raw || typeof raw !== 'object') return base;
  const prof = raw.profile || {};
  base.profile = {
    name: String(prof.name || ''),
    dept: String(prof.dept || ''),
    title: String(prof.title || ''),
    mealStd: [30, 40].includes(Number(prof.mealStd)) ? Number(prof.mealStd) : (Number(prof.mealStd) >= 40 ? 40 : 30),
    hotelStd: Number.isFinite(Number(prof.hotelStd)) ? Number(prof.hotelStd) : 350
  };
  base.trips = (Array.isArray(raw.trips) ? raw.trips : []).map(t => ({
    id: String(t.id || uid()),
    dest: String(t.dest || ''),
    start: String(t.start || isoToday()),
    end: String(t.end || t.start || isoToday()),
    mealDays: t.mealDays === null || t.mealDays === undefined || t.mealDays === '' ? null : Number(t.mealDays),
    mealStd: [30, 40].includes(Number(t.mealStd)) ? Number(t.mealStd) : (Number(t.mealStd) >= 40 ? 40 : base.profile.mealStd),
    hotelStd: Number.isFinite(Number(t.hotelStd)) ? Number(t.hotelStd) : base.profile.hotelStd,
    status: t.status === 'paid' ? 'paid' : 'draft',
    createdAt: t.createdAt || new Date().toISOString(),
    paidAt: t.paidAt || null,
    demo: !!t.demo,
    receipts: (Array.isArray(t.receipts) ? t.receipts : []).filter(r => CATS[r.cat]).map(r => {
      const raw = Array.isArray(r.attachments) ? r.attachments : [];
      const atts = raw.map(a => {
        if (!a || typeof a.data !== 'string') return null;
        if (!/^data:(image\/|application\/pdf)/.test(a.data)) return null;
        return {
          role: a.role === 'itinerary' ? 'itinerary' : 'invoice',
          pair: Number.isInteger(a.pair) ? a.pair : 0,
          kind: attKind(a.data),
          data: a.data,
          name: String(a.name || '')
        };
      }).filter(Boolean).slice(0, 4);
      const legacy = typeof r.photo === 'string' && /^data:(image\/|application\/pdf)/.test(r.photo);
      if (!atts.length && legacy) {
        atts.push({ role: 'invoice', kind: attKind(r.photo), data: r.photo, name: String(r.fileName || '') });
      }
      return {
        id: String(r.id || uid()),
        cat: r.cat,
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
  } catch (e) {
    storageOK = false;
    return defaultDB();
  }
}
function saveDB() {
  if (!storageOK) return false;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    toast('本机存储空间不足：请删除部分票据附件，或先导出备份', 'err', 5200);
    return false;
  }
}
function storeSize() {
  try { return new Blob([JSON.stringify(db)]).size; } catch (e) { return 0; }
}
db = loadDB();

const state = {
  ui: { month: monthOf(isoToday()), filter: 'all', all: false, printKind: 'green' },
  modalOpen: false
};

/* ---------------- 计算 ---------------- */
function totals(t) {
  const days = Math.max(1, daysBetween(t.start, t.end));
  const nights = Math.max(0, days - 1);
  const by = {};
  CAT_ORDER.forEach(c => { by[c] = 0; });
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
  const transportCats = ['train', 'flight', 'bus', 'ship', 'luggage', 'local'];
  const transport = r2(transportCats.reduce((s, c) => s + by[c], 0));
  const misc = r2(by.misc);
  const total = r2(meal + hotel + transport + misc);
  const hotelStd = Number(t.hotelStd != null ? t.hotelStd : db.profile.hotelStd);
  const hotelOver = nights > 0 ? Math.max(0, r2(hotel - nights * hotelStd)) : 0;
  const hotelAvg = nights > 0 ? r2(hotel / nights) : 0;
  return {
    days, nights, by, sheets, atts, attInv, attIti, mealDays, mealStd, meal,
    hotel, transport, misc, total, hotelStd, hotelOver, hotelAvg,
    catSum: r2(hotel + transport + misc)
  };
}
function tripSheets(t) {
  return (t.receipts || []).reduce((s, r) => s + Number(r.sheets || 1), 0);
}

function tripsOfMonth(ym) {
  return db.trips.filter(t => monthOf(t.start) === ym);
}
function sortedTrips(list) {
  return list.slice().sort((a, b) => {
    if (a.start !== b.start) return a.start < b.start ? 1 : -1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}
function monthStats(ym) {
  const list = tripsOfMonth(ym);
  let total = 0, paid = 0, unpaid = 0, sheets = 0;
  const cats = { meal: 0 };
  CAT_ORDER.forEach(c => { cats[c] = 0; });
  list.forEach(t => {
    const p = totals(t);
    total += p.total; sheets += p.sheets;
    if (t.status === 'paid') paid += p.total;
    if (t.status !== 'paid') unpaid += p.total;
    cats.meal += p.meal;
    CAT_ORDER.forEach(c => { cats[c] += p.by[c]; });
  });
  return { list, count: list.length, total: r2(total), paid: r2(paid), unpaid: r2(unpaid), sheets, cats };
}

/* ---------------- 示例数据 ---------------- */
function buildDemoTrips() {
  const today = isoToday();
  const P = { mealStd: 30, hotelStd: 350 };
  const mk = (o, i) => ({
    id: 'demo-' + uid() + i,
    dest: o.dest,
    start: o.start,
    end: o.end,
    mealDays: null,
    mealStd: o.mealStd || P.mealStd,
    hotelStd: P.hotelStd,
    status: o.status,
    demo: true,
    createdAt: new Date().toISOString(),
    paidAt: o.paidAt || null,
    receipts: o.receipts.map((r, j) => ({
      id: 'demo-r' + uid() + j,
      cat: r.cat,
      amount: r.amount,
      date: r.date,
      place: r.place || o.dest,
      sheets: r.sheets || 1,
      note: r.note || '',
      photo: null
    }))
  });
  return [
    mk({
      dest: '杭州',
      start: addDaysISO(today, -1), end: today, mealStd: 30, status: 'draft',
      receipts: [
        { cat: 'train', amount: 117, date: addDaysISO(today, -1), note: 'G7501 杭州东 → 上海虹桥', sheets: 1 },
        { cat: 'train', amount: 117, date: today, note: 'G7598 返程', sheets: 1 },
        { cat: 'hotel', amount: 428, date: addDaysISO(today, -1), note: '西湖边酒店 · 1 晚', sheets: 1 },
        { cat: 'local', amount: 63, date: today, note: '地铁与打车', sheets: 2 },
        { cat: 'misc', amount: 30, date: today, note: '打印与行李寄存', sheets: 1 }
      ]
    }, 1),
    mk({
      dest: '上海',
      start: addDaysISO(today, -12), end: addDaysISO(today, -9), mealStd: 40, status: 'draft',
      receipts: [
        { cat: 'flight', amount: 1280, date: addDaysISO(today, -12), note: 'MU5138 首都T2 → 虹桥T2', sheets: 1 },
        { cat: 'train', amount: 553, date: addDaysISO(today, -9), note: 'G14 虹桥 → 北京南', sheets: 1 },
        { cat: 'hotel', amount: 310, date: addDaysISO(today, -12), note: '全季 · 第 1 晚', sheets: 1 },
        { cat: 'hotel', amount: 310, date: addDaysISO(today, -11), note: '全季 · 第 2 晚', sheets: 1 },
        { cat: 'hotel', amount: 310, date: addDaysISO(today, -10), note: '全季 · 第 3 晚', sheets: 1 },
        { cat: 'local', amount: 210, date: addDaysISO(today, -10), note: '客户园区往返打车', sheets: 4 },
        { cat: 'misc', amount: 68, date: addDaysISO(today, -9), note: '打印装订与快递', sheets: 2 }
      ]
    }, 2),
    mk({
      dest: '洛阳',
      start: addDaysISO(today, -40), end: addDaysISO(today, -38), mealStd: 30, status: 'paid',
      paidAt: addDaysISO(today, -34),
      receipts: [
        { cat: 'train', amount: 309.5, date: addDaysISO(today, -40), note: 'G651 北京西 → 洛阳龙门', sheets: 1 },
        { cat: 'train', amount: 309.5, date: addDaysISO(today, -38), note: 'G660 返程', sheets: 1 },
        { cat: 'hotel', amount: 310, date: addDaysISO(today, -40), note: '厂区附近酒店 · 第 1 晚', sheets: 1 },
        { cat: 'hotel', amount: 310, date: addDaysISO(today, -39), note: '厂区附近酒店 · 第 2 晚', sheets: 1 },
        { cat: 'local', amount: 86, date: addDaysISO(today, -39), note: '厂区通勤', sheets: 3 },
        { cat: 'misc', amount: 45, date: addDaysISO(today, -38), note: '安全帽与资料袋', sheets: 1 }
      ]
    }, 3),
    mk({
      dest: '深圳',
      start: addDaysISO(today, -75), end: addDaysISO(today, -72), mealStd: 40, status: 'paid',
      paidAt: addDaysISO(today, -68),
      receipts: [
        { cat: 'flight', amount: 980, date: addDaysISO(today, -75), note: 'ZH9102 首都T3 → 宝安T3', sheets: 1 },
        { cat: 'hotel', amount: 480, date: addDaysISO(today, -75), note: '会展中心酒店 · 第 1 晚', sheets: 1 },
        { cat: 'hotel', amount: 480, date: addDaysISO(today, -74), note: '会展中心酒店 · 第 2 晚', sheets: 1 },
        { cat: 'hotel', amount: 480, date: addDaysISO(today, -73), note: '会展中心酒店 · 第 3 晚', sheets: 1 },
        { cat: 'local', amount: 156, date: addDaysISO(today, -73), note: '供应商园区往返', sheets: 3 },
        { cat: 'misc', amount: 52, date: addDaysISO(today, -72), note: '寄存与证件复印', sheets: 1 }
      ]
    }, 4)
  ];
}
function loadDemo() {
  const hasDemo = db.trips.some(t => t.demo);
  if (hasDemo) { toast('示例数据已在列表里'); return; }
  db.trips = buildDemoTrips().concat(db.trips);
  if (saveDB()) {
    toast('已载入 4 条示例出差，可随时清除');
    render();
  }
}
function clearDemo() {
  const n = db.trips.filter(t => t.demo).length;
  if (!n) { toast('没有示例数据'); return; }
  confirmDialog({
    title: '清除示例数据',
    body: `将删除 ${n} 条示例出差及其票据。你自己录入的记录不受影响。`,
    confirmText: '清除示例',
    danger: true
  }).then(ok => {
    if (!ok) return;
    db.trips = db.trips.filter(t => !t.demo);
    saveDB();
    toast('示例数据已清除');
    render();
  });
}

/* ---------------- 渲染骨架 ---------------- */
const $ = sel => document.querySelector(sel);

function render() {
  renderSidebar();
  renderTabbar();
  renderView();
}

function renderSidebar() {
  const size = storeSize();
  const pct = clamp(Math.round(size / STORE_LIMIT * 100), 0, 100);
  const hash = location.hash || '#/home';
  const active = hash.startsWith('#/month') ? 'month' : hash.startsWith('#/settings') ? 'settings' : 'home';
  $('#sidebar').innerHTML = `
    <div class="brand">
      <div class="brand-mark">差</div>
      <div class="brand-text"><b>差旅报销簿</b><span>TRAVEL LEDGER</span></div>
    </div>
    <nav class="nav">
      <div class="nav-label">工作台</div>
      <a class="nav-item ${active === 'home' ? 'active' : ''}" href="#/home">${ICON.home}总览</a>
      <a class="nav-item ${active === 'month' ? 'active' : ''}" href="#/month">${ICON.chart}月度汇总</a>
      <a class="nav-item ${active === 'settings' ? 'active' : ''}" href="#/settings">${ICON.gear}设置与数据</a>
    </nav>
    <div class="sidebar-foot">
      <div class="store-card">
        <b>${ICON.doc}本机存储</b>
        <p>已用 ${(size / 1024).toFixed(0)} KB / 约 5 MB<br>数据只保存在这台设备</p>
        <div class="store-bar"><i style="width:${pct}%"></i></div>
      </div>
      <div class="sidebar-note">${APP_VERSION} · 离线单文件<br>建议每月导出一次备份</div>
    </div>`;
}

function renderTabbar() {
  const hash = location.hash || '#/home';
  const active = hash.startsWith('#/month') ? 'month' : hash.startsWith('#/settings') ? 'settings' : 'home';
  $('#tabbar').innerHTML = `
    <a class="tab ${active === 'home' ? 'active' : ''}" href="#/home"><span class="tab-ic">${ICON.home}</span>总览</a>
    <a class="tab ${active === 'month' ? 'active' : ''}" href="#/month"><span class="tab-ic">${ICON.chart}</span>月度</a>
    <a class="tab ${active === 'settings' ? 'active' : ''}" href="#/settings"><span class="tab-ic">${ICON.gear}</span>设置</a>`;
}

function renderView() {
  const hash = location.hash || '#/home';
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const view = $('#view');
  if (parts[0] === 'trip' && parts[1]) { view.innerHTML = viewTrip(parts[1]); }
  else if (parts[0] === 'month') { view.innerHTML = viewMonth(); }
  else if (parts[0] === 'settings') { view.innerHTML = viewSettings(); }
  else { view.innerHTML = viewHome(); }
  window.scrollTo(0, 0);
}

/* ---------------- 总览 ---------------- */
function tripCard(t) {
  const p = totals(t);
  const st = STATUS[t.status];
  const d = parseISO(t.start);
  const sheets = tripSheets(t);
  return `
    <article class="trip" role="button" tabindex="0" data-act="open-trip" data-id="${esc(t.id)}">
      <div class="trip-date"><b>${pad2(d.getDate())}</b><span>${d.getMonth() + 1}月</span></div>
      <div class="trip-main">
        <div class="trip-top">
          <h3>${esc(t.dest)}</h3>
          <span class="stamp ${st.cls}">${st.label}</span>
        </div>
        <div class="trip-meta">
          <span>${fmtShort(t.start)} → ${fmtShort(t.end)}</span>
          <span>${p.days} 天</span>
          <span>附件 ${p.atts} 张</span>
        </div>
      </div>
      <div class="trip-amt">
        <strong>${money(p.total)}</strong>
        ${t.status === 'paid'
          ? `<span class="pay-mark done">${ICON.check}已报销</span>`
          : `<button class="pay-mark" data-act="mark-paid-home" data-id="${esc(t.id)}" title="标记这笔为已报销">标记已报销</button>`}
      </div>
      <span class="trip-arrow">${ICON.right}</span>
    </article>`;
}

function viewHome() {
  const ym = state.ui.month;
  const all = state.ui.all;
  const stats = monthStats(ym);
  const scope = all ? sortedTrips(db.trips) : sortedTrips(stats.list);
  const f = state.ui.filter;
  const list = scope.filter(t => f === 'all' || t.status === f);
  const counts = {
    all: scope.length,
    draft: scope.filter(t => t.status === 'draft').length,
    paid: scope.filter(t => t.status === 'paid').length
  };
  const sheetCount = all ? db.trips.reduce((s, t) => s + tripSheets(t), 0) : stats.sheets;
  const unpaidTotal = all
    ? db.trips.filter(t => t.status !== 'paid').reduce((s, t) => s + totals(t).total, 0)
    : stats.unpaid;
  const demoN = db.trips.filter(t => t.demo).length;

  let listHTML = '';
  if (!list.length) {
    if (!scope.length) {
      listHTML = `
        <div class="empty">
          <div class="empty-mark">差</div>
          <h3>${all ? '还没有任何出差记录' : '这个月还没有出差记录'}</h3>
          <p>新建一条出差，逐张登记票据，<br>App 会自动算伙食补贴和合计。</p>
          <div class="empty-actions">
            <button class="btn btn-primary" data-act="new-trip">${ICON.plus}新建出差</button>
            <button class="btn btn-outline" data-act="load-demo">先看看示例</button>
          </div>
        </div>`;
    } else {
      listHTML = `<div class="empty" style="padding:34px 20px"><div class="empty-mark">滤</div><h3>没有符合条件的记录</h3><p>换个状态筛选，或回到全部记录。</p><div class="empty-actions"><button class="btn btn-outline" data-act="clear-filter">查看全部</button></div></div>`;
    }
  } else if (!all) {
    listHTML = `<div class="trip-list">${list.map(tripCard).join('')}</div>`;
  } else {
    const groups = {};
    list.forEach(t => { const k = monthOf(t.start); (groups[k] = groups[k] || []).push(t); });
    listHTML = Object.keys(groups).sort().reverse().map(k => {
      const sum = groups[k].reduce((s, t) => s + totals(t).total, 0);
      return `<div class="rg-head"><b>${monthLabel(k)}</b><span class="line"></span><span class="sum">${money(sum)}</span></div>
        <div class="trip-list">${groups[k].map(tripCard).join('')}</div>`;
    }).join('');
  }

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">${fmtCN(isoToday())} · 周${weekdayCN(isoToday())}</div>
        <h1 class="page-title">${all ? '全部出差记录' : '本月总览'}</h1>
        <p class="page-sub">${all ? `${db.trips.length} 次出差 · ${sheetCount} 张票据` : `${stats.count} 次出差 · ${sheetCount} 张票据`}</p>
      </div>
      <div class="head-actions">
        ${all ? `<button class="btn btn-ghost btn-sm" data-act="back-month">${ICON.left}回到本月</button>` : `
          <div class="month-switch">
            <button data-act="month" data-delta="-1" aria-label="上个月">${ICON.left}</button>
            <span>${monthLabel(ym)}</span>
            <button data-act="month" data-delta="1" aria-label="下个月">${ICON.right}</button>
          </div>`}
        <button class="btn btn-primary hide-sm" data-act="new-trip">${ICON.plus}新建出差</button>
      </div>
    </div>

    ${demoN ? `<div class="notice">${ICON.info}<span class="grow">列表中有 ${demoN} 条<b>示例数据</b>，方便你熟悉功能；它们和真实记录分开，可随时清除。</span><button data-act="clear-demo">清除示例</button></div>` : ''}

    <div class="stats">
      <div class="stat accent">
        <div class="k">${all ? '全部合计' : '本月合计'}</div>
        <div class="v"><small>¥</small>${fmtNum(all ? db.trips.reduce((s, t) => s + totals(t).total, 0) : stats.total)}</div>
        <div class="sub">${all ? '含补贴与全部票据' : `${stats.count} 次出差 · 含补贴`}</div>
      </div>
      <div class="stat">
        <div class="k"><span class="dot green"></span>已报销</div>
        <div class="v">${money(all ? db.trips.filter(t => t.status === 'paid').reduce((s, t) => s + totals(t).total, 0) : stats.paid)}</div>
        <div class="sub">${all ? db.trips.filter(t => t.status === 'paid').length : stats.list.filter(t => t.status === 'paid').length} 笔已归档</div>
      </div>
      <div class="stat">
        <div class="k"><span class="dot"></span>未报销</div>
        <div class="v">${money(unpaidTotal)}</div>
        <div class="sub">${all ? db.trips.filter(t => t.status !== 'paid').length : counts.draft} 笔待处理</div>
      </div>
      <div class="stat">
        <div class="k">单据张数</div>
        <div class="v">${sheetCount}<small>张</small></div>
        <div class="sub">${all ? '全部票据附件' : '本月票据附件'}</div>
      </div>
    </div>

    <div class="filters">
      ${['all', 'draft', 'paid'].map(k => `
        <button class="chip ${f === k ? 'active' : ''}" data-act="filter" data-filter="${k}">
          ${k === 'all' ? '全部' : STATUS[k].label}<b>${counts[k]}</b>
        </button>`).join('')}
      <span class="spacer"></span>
      <button class="chip ${all ? 'active' : ''}" data-act="toggle-all">全部月份</button>
    </div>

    <div class="home-grid">
      <div class="home-main">${listHTML}</div>
      ${homeAside(stats, scope, all)}
    </div>
    ${scope.length ? `<button class="fab" data-act="new-trip" aria-label="新建出差">${ICON.plus}</button>` : ''}`;
}

function homeAside(stats, scope, all) {
  const cats = all ? (() => {
    const o = { meal: 0 }; CAT_ORDER.forEach(c => o[c] = 0);
    db.trips.forEach(t => { const p = totals(t); o.meal += p.meal; CAT_ORDER.forEach(c => o[c] += p.by[c]); });
    return o;
  })() : stats.cats;
  const names = { meal: '伙食补助', ...Object.fromEntries(CAT_ORDER.map(c => [c, CATS[c].label])) };
  const entries = Object.entries(cats).filter(([k, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = Math.max(1, ...entries.map(e => e[1]));
  const unpaid = (all ? db.trips : stats.list).filter(t => t.status !== 'paid').slice(0, 4);
  return `<aside class="home-side">
    <section class="side-card">
      <div class="side-head"><h3>${all ? '全部构成' : '本月构成'}</h3><span>${entries.length ? '按类别' : ''}</span></div>
      ${entries.length ? entries.map(([k, v]) => `
        <div class="mini-cat">
          <div class="mc-top"><span>${names[k]}</span><b>${money(v)}</b></div>
          <div class="mc-bar"><i style="width:${(v / max * 100).toFixed(1)}%"></i></div>
        </div>`).join('') : `<p class="side-empty">还没有金额，登记票据后自动汇总。</p>`}
      <a class="side-link" href="#/month">打开月度汇总 ${ICON.right}</a>
    </section>
    <section class="side-card">
      <div class="side-head"><h3>未报销</h3><span>${unpaid.length} 笔</span></div>
      ${unpaid.length ? unpaid.map(t => {
        const p = totals(t);
        return `<a class="mini-trip" href="#/trip/${esc(t.id)}">
          <span class="mt-dot"></span>
          <span class="mt-main"><b>${esc(t.dest)}</b><em>${fmtShort(t.start)}–${fmtShort(t.end)}</em></span>
          <span class="mt-amt">${money(p.total)}</span>
        </a>`;
      }).join('') : `<p class="side-empty">没有未报销，清爽。</p>`}
    </section>
    <div class="side-note">数据只在这台设备 · 建议每月导出备份</div>
  </aside>`;
}

/* ---------------- 详情 ---------------- */
function receiptRow(t, r) {
  const cat = CATS[r.cat];
  const locked = t.status === 'paid';
  const atts = attachmentsOf(r);
  const primary = primaryAtt(r);
  const kind = attKind(primary && primary.data);
  const extra = Math.max(0, atts.length - 1);
  return `
    <div class="rrow">
      <button class="rthumb" data-act="${atts.length ? 'view-photo' : 'noop'}" data-id="${esc(r.id)}" ${atts.length ? '' : 'tabindex="-1" aria-hidden="true"'} title="${kind === 'pdf' ? '查看 PDF 附件' : kind === 'image' ? '查看票据照片' : cat.label}">
        ${kind === 'image' ? `<img src="${primary.data}" alt="${cat.label}票据照片">` : kind === 'pdf' ? `<span class="pdf-tag">PDF</span>` : `<span>${esc(cat.label.slice(0, 2))}</span>`}
        ${extra ? `<span class="att-count">+${extra}</span>` : ''}
      </button>
      <div class="rmain">
        <b>${esc(r.note || cat.full)}</b>
        <span>${esc(r.place || t.dest)} · ${r.sheets} 张${atts.length ? ` · ${atts.length} 个附件` : ''}</span>
      </div>
      <div class="ramt">${money(r.amount)}</div>
      <div class="ractions">
        ${atts.some(a => a.role === 'invoice') ? `<button class="icon-mini" data-act="export-invoice-pdf" data-id="${esc(r.id)}" aria-label="导出这张发票 PDF" title="导出这张发票 PDF">${ICON.download}</button>` : ''}
        ${locked ? '' : `
          <button class="icon-mini" data-act="edit-receipt" data-id="${esc(r.id)}" aria-label="编辑票据">${ICON.edit}</button>
          <button class="icon-mini danger" data-act="del-receipt" data-id="${esc(r.id)}" aria-label="删除票据">${ICON.trash}</button>`}
      </div>
    </div>`;
}

function receiptPanel(t) {
  if (!t.receipts.length) {
    return `<div class="receipt-empty"><b>还没有登记票据</b>可以逐张添加，也可以先只算补贴；图片或 PDF 附件可后补。</div>`;
  }
  const dates = [...new Set(t.receipts.map(r => r.date))].sort().reverse();
  return dates.map(d => {
    const rs = t.receipts.filter(r => r.date === d)
      .slice()
      .sort((a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat));
    const sum = r2(rs.reduce((n, r) => n + r.amount, 0));
    return `<div class="date-group">
      <div class="date-head"><b>${fmtSlot(d)}</b><span class="dow">周${weekdayCN(d)}</span><span class="line"></span><span class="sum">${rs.length} 笔 · ${money(sum)}</span></div>
      ${rs.map(r => receiptRow(t, r)).join('')}
    </div>`;
  }).join('');
}

function viewTrip(id) {
  const t = db.trips.find(x => x.id === id);
  if (!t) {
    return `<div class="empty" style="margin-top:40px"><div class="empty-mark">?</div><h3>找不到这条记录</h3><p>它可能已被删除。</p><div class="empty-actions"><a class="btn btn-outline" href="#/home">回到总览</a></div></div>`;
  }
  const p = totals(t);
  const st = STATUS[t.status];
  const paid = t.status === 'paid';
  const draft = t.status === 'draft';
  const sheets = tripSheets(t);
  const mealCustom = t.mealDays !== null && Number(t.mealDays) !== p.days;
  const overWarn = p.hotelOver > 0;
  const hasInvoice = t.receipts.some(r => attachmentsOf(r).some(a => a.role === 'invoice'));

  return `
    <a class="back" href="#/home">${ICON.back}返回总览</a>
    <div class="detail-head">
      <div>
        <div class="eyebrow">${fmtCN(t.start)} – ${fmtCN(t.end)} · ${p.days} 天</div>
        <h1>${esc(t.dest)}<span class="stamp ${st.cls} lg">${st.label}</span></h1>
        <div class="detail-meta">
          <span>${p.nights} 晚</span><i class="sep"></i>
          <span>附件 ${p.atts} 张</span><i class="sep"></i>
          <span>创建于 ${fmtCN(t.createdAt.slice(0, 10))}</span>
        </div>
      </div>
      <div class="head-tools">
        <button class="btn btn-outline btn-sm" data-act="edit-trip" data-id="${esc(t.id)}" ${paid ? 'disabled title="已报销记录只读，请先撤销"' : ''}>${ICON.edit}编辑</button>
        <button class="btn btn-ghost btn-sm" data-act="del-trip" data-id="${esc(t.id)}" aria-label="删除出差">${ICON.trash}</button>
      </div>
    </div>

    <section class="ledger">
      <div class="ledger-top">
        <div>
          <div class="k">本次差旅合计</div>
          <div class="big"><small>¥</small>${fmtNum(p.total)}</div>
        </div>
        <div class="ledger-side">
          <div class="row"><span>出差天数</span><b>${p.days} 天</b></div>
          <div class="row"><span>附件合计</span><b>${p.atts} 张</b></div>
        </div>
      </div>
      <div class="ledger-foot">
        <span>伙食补助 <b>${money(p.meal)}</b></span>
        <span>住宿 <b>${money(p.hotel)}</b></span>
        <span>交通及其他 <b>${money(r2(p.transport + p.misc))}</b></span>
        <span>发票 <b>${p.attInv}</b> · 行程单 <b>${p.attIti}</b></span>
        ${overWarn ? `<span class="over">住宿超标准 ${money(p.hotelOver)}</span>` : ''}
      </div>
    </section>

    <div class="action-row">
      ${paid ? `<button class="btn btn-outline" data-act="revert-paid" data-id="${esc(t.id)}">${ICON.left}撤销已报销</button>` : `<button class="btn btn-primary" data-act="add-receipt" data-id="${esc(t.id)}">${ICON.plus}添加票据</button>`}
      ${draft ? `<button class="btn btn-outline" data-act="mark-paid" data-id="${esc(t.id)}">${ICON.check}标记已报销</button>` : ''}
    </div>

    ${paid ? `<div class="notice">${ICON.info}<span class="grow">这笔已标记为<b>已报销</b>，记录已锁定。如需改金额或补票据，先“撤销已报销”。</span></div>` : ''}

    <section class="panel">
      <div class="panel-head">
        <h2>补贴与住宿</h2>
        <span class="hint">伙食标准可选 30 或 40 元/天</span>
      </div>
      <div class="allowance">
        <div class="al-row">
          <span class="name">途中伙食补助</span>
          <div class="formula">
            补助 <input class="meal-input" id="meal-days" type="number" min="0" max="120" step="1" value="${p.mealDays}" data-id="${esc(t.id)}" ${paid ? 'disabled' : ''} aria-label="伙食补助天数"> 天
            × <span class="rate-toggle" role="group" aria-label="伙食补助标准">
              <button type="button" class="${p.mealStd === 30 ? 'on' : ''}" data-act="set-meal-rate" data-id="${esc(t.id)}" data-std="30" ${paid ? 'disabled' : ''}>30</button>
              <button type="button" class="${p.mealStd === 40 ? 'on' : ''}" data-act="set-meal-rate" data-id="${esc(t.id)}" data-std="40" ${paid ? 'disabled' : ''}>40</button>
            </span>
            <span>元/天</span>
          </div>
          <div class="grow"></div>
          <span class="amt">${money(p.meal)}</span>
          <div class="sub ${mealCustom ? 'warn' : ''}">
            ${mealCustom ? `已手动改为 ${p.mealDays} 天（出差共 ${p.days} 天） · <button class="link-btn" data-act="reset-meal-days" data-id="${esc(t.id)}">恢复 ${p.days} 天</button>` : `按出差 ${p.days} 天自动计算 · ${p.mealStd} 元/天`}
          </div>
        </div>
        <div class="al-row">
          <span class="name">住宿费</span>
          <div class="formula">按实际票据 · ${p.nights} 晚${p.nights ? ` · 均 ${money(p.hotelAvg)}/晚` : ' · 当日往返无住宿'}</div>
          <div class="grow"></div>
          <span class="amt">${money(p.hotel)}</span>
          <div class="sub ${overWarn ? 'warn' : 'ok'}">
            ${p.nights === 0 ? '当天往返，不需要住宿票据' : overWarn
              ? `住宿标准 ${money(p.hotelStd)}/晚，超出 ${money(p.hotelOver)}（仅提示，按实际票据计入）`
              : `住宿标准 ${money(p.hotelStd)}/晚 · 未超标`}
          </div>
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2>票据明细</h2>
        <div class="panel-tools">
          <span class="hint">${t.receipts.length} 笔 · 附件 ${p.atts} 张</span>
          ${hasInvoice ? `<button class="link-btn" data-act="export-trip-invoices" data-id="${esc(t.id)}">导出全部发票 PDF</button>` : ''}
        </div>
      </div>
      ${receiptPanel(t)}
    </section>

    <div class="detail-foot">
      <span>记录编号 ${esc(t.id.slice(-6).toUpperCase())}</span>
      <span>${paid ? `报销于 ${fmtCN((t.paidAt || t.end).slice(0, 10))}` : '数据仅保存在本机，记得定期导出备份'}</span>
    </div>`;
}

/* ---------------- 月度 ---------------- */
function viewMonth() {
  const ym = state.ui.month;
  const s = monthStats(ym);
  const list = sortedTrips(s.list);
  const maxCat = Math.max(1, ...Object.values(s.cats));
  const catNames = { meal: '伙食补助', ...Object.fromEntries(CAT_ORDER.map(c => [c, CATS[c].full])) };
  const catOrder = ['meal', ...CAT_ORDER];
  const unpaid = s.list.filter(t => t.status !== 'paid').length;

  const table = list.length ? `
    <table class="sum-table">
      <thead><tr>
        <th>日期</th><th>目的地</th><th class="r">天数</th><th class="r">合计</th><th>状态</th>
      </tr></thead>
      <tbody>
        ${list.map(t => {
          const p = totals(t);
          return `<tr data-act="open-trip" data-id="${esc(t.id)}">
            <td class="num">${fmtShort(t.start)}–${fmtShort(t.end)}</td>
            <td class="dest">${esc(t.dest)}</td>
            <td class="r">${p.days}</td>
            <td class="r num">${money(p.total)}</td>
            <td><span class="stamp ${STATUS[t.status].cls}">${STATUS[t.status].label}</span></td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
    <div class="totals-row">
      <div><span>当月合计</span><b>${money(s.total)}</b></div>
      <div><span>已报销</span><b>${money(s.paid)}</b></div>
      <div><span>未报销</span><b>${money(s.unpaid)}</b></div>
      <div><span>票据张数</span><b>${s.sheets} 张</b></div>
    </div>` : `
    <div class="empty" style="padding:34px 20px">
      <div class="empty-mark">月</div>
      <h3>${monthLabel(ym)}没有记录</h3>
      <p>换个月份看看，或新建一条出差。</p>
      <div class="empty-actions"><button class="btn btn-primary" data-act="new-trip">${ICON.plus}新建出差</button></div>
    </div>`;

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">月度台账 · ${unpaid ? `${unpaid} 笔未报销` : '本月全部已报销'}</div>
        <h1 class="page-title">月度汇总</h1>
        <p class="page-sub">按出差开始日期归入月份，汇总补贴与全部票据。</p>
      </div>
      <div class="head-actions">
        <div class="month-switch">
          <button data-act="month" data-delta="-1" aria-label="上个月">${ICON.left}</button>
          <span>${monthLabel(ym)}</span>
          <button data-act="month" data-delta="1" aria-label="下个月">${ICON.right}</button>
        </div>
        <button class="btn btn-outline" data-act="export-csv" aria-label="导出 CSV" ${list.length ? '' : 'disabled'}>${ICON.download}<span class="btn-txt">导出 CSV</span></button>
      </div>
    </div>

    <div class="stats">
      <div class="stat accent">
        <div class="k">${monthLabel(ym)} 合计</div>
        <div class="v"><small>¥</small>${fmtNum(s.total)}</div>
        <div class="sub">${s.count} 次出差 · ${s.sheets} 张票据</div>
      </div>
      <div class="stat"><div class="k">已报销</div><div class="v">${money(s.paid)}</div><div class="sub">${s.list.filter(t => t.status === 'paid').length} 笔归档</div></div>
      <div class="stat"><div class="k">未报销</div><div class="v">${money(s.unpaid)}</div><div class="sub">${unpaid} 笔待处理</div></div>
      <div class="stat"><div class="k">单据张数</div><div class="v">${s.sheets}<small>张</small></div><div class="sub">本月票据附件</div></div>
    </div>

    <section class="panel">
      <div class="panel-head"><h2>分类构成</h2><span class="hint">含自动计算的伙食补助</span></div>
      <div class="catbars">
        ${catOrder.map(c => `
          <div class="catbar ${s.cats[c] ? '' : 'zero'}">
            <span class="cl">${catNames[c]}</span>
            <div class="track"><i style="width:${(s.cats[c] / maxCat * 100).toFixed(1)}%"></i></div>
            <b>${money(s.cats[c])}</b>
          </div>`).join('')}
      </div>
    </section>

    <section class="panel">
      <div class="panel-head"><h2>当月记录</h2><span class="hint">点击行进入详情</span></div>
      ${table}
    </section>`;
}

/* ---------------- 设置 ---------------- */
function viewSettings() {
  const p = db.profile;
  const trips = db.trips.length;
  const receipts = db.trips.reduce((s, t) => s + t.receipts.length, 0);
  const atts = db.trips.reduce((s, t) => s + t.receipts.reduce((n, r) => n + attachmentsOf(r).length, 0), 0);
  const pdfs = db.trips.reduce((s, t) => s + t.receipts.reduce((n, r) => n + attachmentsOf(r).filter(a => a.kind === 'pdf').length, 0), 0);
  const size = storeSize();
  const demoN = db.trips.filter(t => t.demo).length;

  return `
    <div class="page-head">
      <div>
        <div class="eyebrow">档案 · 标准 · 本机数据</div>
        <h1 class="page-title">设置与数据</h1>
        <p class="page-sub">档案用于打印单据抬头；标准只影响之后新建的出差。</p>
      </div>
    </div>

    <div class="settings">
      <form id="settings-form" class="panel">
        <div class="panel-head"><h2>个人档案</h2><span class="hint">打印在单据上</span></div>
        <div class="form-grid">
          <div class="field"><label>姓名</label><input class="input" name="name" maxlength="20" value="${esc(p.name)}" placeholder="如 王小明"></div>
          <div class="field"><label>职别</label><input class="input" name="title" maxlength="20" value="${esc(p.title)}" placeholder="如 产品经理"></div>
          <div class="field full"><label>部门 / 报销单位</label><input class="input" name="dept" maxlength="40" value="${esc(p.dept)}" placeholder="如 产品设计部"></div>
        </div>
        <div class="panel-head" style="margin-top:6px"><h2>默认标准</h2><span class="hint">创建出差时快照</span></div>
        <div class="form-grid">
          <div class="field">
            <label>伙食补助 <em>元 / 天</em></label>
            <select class="select" name="mealStd">
              <option value="30" ${Number(p.mealStd) === 30 ? 'selected' : ''}>30 元 / 天</option>
              <option value="40" ${Number(p.mealStd) === 40 ? 'selected' : ''}>40 元 / 天</option>
            </select>
          </div>
          <div class="field">
            <label>住宿标准 <em>元 / 晚</em></label>
            <input class="input" name="hotelStd" type="number" min="0" step="1" value="${Number(p.hotelStd)}">
          </div>
        </div>
        <button class="btn btn-primary" type="submit">${ICON.check}保存档案与标准</button>
      </form>

      <section class="panel">
        <div class="panel-head"><h2>本机数据</h2><span class="hint">localStorage</span></div>
        <div class="kv"><span>出差记录</span><b>${trips} 条</b></div>
        <div class="kv"><span>票据</span><b>${receipts} 笔</b></div>
        <div class="kv"><span>票据附件</span><b>${atts} 个${pdfs ? `（PDF ${pdfs}）` : ''}</b></div>
        <div class="kv"><span>占用空间</span><b>${(size / 1024).toFixed(0)} KB / 约 5 MB</b></div>
        <div class="kv"><span>数据版本</span><b>${APP_VERSION}</b></div>
        <div class="data-actions" style="margin-top:16px">
          <button class="btn btn-outline btn-sm" data-act="export-json">${ICON.download}导出备份</button>
          <label class="btn btn-outline btn-sm" for="import-file" style="cursor:pointer">${ICON.upload}导入备份</label>
          <input type="file" id="import-file" accept="application/json,.json" class="hidden">
          ${demoN
            ? `<button class="btn btn-ghost btn-sm" data-act="clear-demo">清除示例（${demoN}）</button>`
            : `<button class="btn btn-ghost btn-sm" data-act="load-demo">载入示例</button>`}
          <button class="btn btn-danger-soft btn-sm" data-act="clear-all">${ICON.trash}清空全部</button>
        </div>
        <div class="data-note">
          所有数据只写在当前浏览器的本机存储里，不上传、不联网。清理浏览器数据、换浏览器或换设备都会丢记录，请定期“导出备份”，换设备时用“导入备份”恢复。
        </div>
      </section>

      <section class="panel full" style="grid-column:1/-1">
        <div class="panel-head"><h2>关于</h2><span class="hint">离线 · 单文件</span></div>
        <div class="about">
          <p>差旅报销簿把两类纸质单据搬到本机：一条出差对应一张<b>票据粘贴单</b>（黑）和一张<b>差旅费报销单</b>（绿）。票据金额、补贴、合计自动计算，打印时按 A4 还原单据版式。</p>
          <p>计算口径：天数含首尾、同日往返计 1 天；住宿夜数 = 天数 − 1；伙食补助 = 补助天数 × 30 或 40 元/天；合计 = 伙食 + 住宿 + 交通 + 行李 + 市内 + 杂支。</p>
          <div class="data-actions" style="margin-top:6px"><button class="btn btn-ghost btn-sm" data-act="usage">${ICON.info}使用说明</button></div>
          <div class="ver">${APP_VERSION} · 基线 ${BUILD_DATE} · 无外部依赖</div>
        </div>
      </section>
    </div>`;
}

/* ---------------- 弹层与提示 ---------------- */
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

function openModal(html, cls = '', onClose = null) {
  modalRoot.innerHTML = `<div class="backdrop"><div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
  state.modalOpen = true;
  state.modalOnClose = onClose;
  const focusEl = modalRoot.querySelector('input:not([type=file]),select,textarea,button');
  if (focusEl) setTimeout(() => { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }, 60);
}
function closeModal() {
  if (!state.modalOpen) return;
  const cb = state.modalOnClose;
  state.modalOpen = false;
  state.modalOnClose = null;
  modalRoot.innerHTML = '';
  if (typeof cb === 'function') cb();
}
function toast(msg, type = '', ms = 2600) {
  toastRoot.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'err' ? ' err' : '');
  el.innerHTML = (type === 'err' ? ICON.alert : ICON.check) + `<span>${esc(msg)}</span>`;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .2s, transform .2s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    setTimeout(() => el.remove(), 220);
  }, ms);
}
function confirmDialog({ title, body, confirmText = '确认', cancelText = '取消', danger = false, extra = '' }) {
  return new Promise(resolve => {
    let settled = false;
    const finish = v => {
      if (settled) return;
      settled = true;
      state.modalOnClose = null;
      closeModal();
      resolve(v);
    };
    openModal(`
      <div class="sheet-head">
        <div><div class="eyebrow">请确认</div><h2>${esc(title)}</h2></div>
        <button class="sheet-close" data-act="close-modal" aria-label="关闭">${ICON.close}</button>
      </div>
      <div class="sheet-body">
        <p>${body}</p>
        ${extra ? `<div class="warn-line">${ICON.alert}<span>${extra}</span></div>` : ''}
      </div>
      <div class="sheet-foot">
        <button class="btn btn-ghost" type="button" data-confirm="cancel">${cancelText}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm="ok">${confirmText}</button>
      </div>`, 'confirm', () => { if (!settled) { settled = true; resolve(false); } });
    modalRoot.querySelector('[data-confirm="ok"]').onclick = () => finish(true);
    modalRoot.querySelector('[data-confirm="cancel"]').onclick = () => finish(false);
    modalRoot.querySelector('[data-act="close-modal"]').onclick = () => finish(false);
  });
}

/* ---------------- 出差弹层 ---------------- */
function fieldErr(name, msg) {
  const slot = modalRoot.querySelector(`[data-err="${name}"]`);
  const input = modalRoot.querySelector(`[name="${name}"]`);
  if (slot) slot.textContent = msg || '';
  if (input) input.classList.toggle('err', !!msg);
}
function openTripModal(tripId) {
  const t = tripId ? db.trips.find(x => x.id === tripId) : null;
  if (t && t.status === 'paid') { toast('已报销记录只读，请先撤销'); return; }
  const today = isoToday();
  const start = t ? t.start : today;
  const end = t ? t.end : today;
  openModal(`
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <div class="eyebrow">${t ? '编辑出差' : '新建出差'}</div>
        <h2>${t ? esc(t.dest) : '这次去哪儿？'}</h2>
      </div>
      <button class="sheet-close" data-act="close-modal" aria-label="关闭">${ICON.close}</button>
    </div>
    <form id="trip-form" class="sheet-body" novalidate>
      <div class="field">
        <label>目的地</label>
        <input class="input" name="dest" maxlength="30" value="${esc(t ? t.dest : '')}" placeholder="如 杭州" autocomplete="off">
        <div class="err-msg" data-err="dest"></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>开始日期</label><input class="input" name="start" type="date" value="${start}"><div class="err-msg" data-err="start"></div></div>
        <div class="field"><label>结束日期</label><input class="input" name="end" type="date" value="${end}"><div class="err-msg" data-err="end"></div></div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>伙食补助 <em>30 或 40 元/天</em></label>
          <select class="select" name="mealStd">
            <option value="30" ${Number(t ? t.mealStd : db.profile.mealStd) === 30 ? 'selected' : ''}>30 元 / 天</option>
            <option value="40" ${Number(t ? t.mealStd : db.profile.mealStd) === 40 ? 'selected' : ''}>40 元 / 天</option>
          </select>
        </div>
        <div class="field">
          <label>补助天数 <em>留空按天数</em></label>
          <div class="input-affix"><input class="input" name="mealDays" type="number" min="0" max="120" step="1" value="${t && t.mealDays !== null ? t.mealDays : ''}" placeholder="自动"><span class="unit">天</span></div>
          <div class="err-msg" data-err="mealDays"></div>
        </div>
      </div>
      <p class="data-note" style="margin-top:0;border-top:0;padding-top:0">天数按含首尾自然日计算，同日往返计 1 天。伙食补助按选定的 30 或 40 元/天自动计算，票据可随后逐张添加。</p>
    </form>
    <div class="sheet-foot">
      <button class="btn btn-ghost" type="button" data-act="close-modal">取消</button>
      <button class="btn btn-primary" type="submit" form="trip-form">${t ? '保存修改' : '创建出差'}</button>
    </div>`);

  const form = modalRoot.querySelector('#trip-form');
  form.addEventListener('input', ev => { if (ev.target.name) fieldErr(ev.target.name, ''); });
  form.addEventListener('change', ev => { if (ev.target.name) fieldErr(ev.target.name, ''); });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(form);
    const dest = String(fd.get('dest') || '').trim();
    const s = String(fd.get('start') || '');
    const e = String(fd.get('end') || '');
    const mealStd = Number(fd.get('mealStd') || 30);
    const mealRaw = String(fd.get('mealDays') || '').trim();

    ['dest', 'start', 'end', 'mealDays'].forEach(k => fieldErr(k, ''));
    let bad = false;
    if (!dest) { fieldErr('dest', '请填写目的地'); bad = true; }
    if (!s || !e) { fieldErr(!s ? 'start' : 'end', '请选择日期'); bad = true; }
    if (s && e && e < s) { fieldErr('end', '结束日期不能早于开始日期'); bad = true; }
    if (s && e && e >= s && daysBetween(s, e) > 90) { fieldErr('end', '单次出差请控制在 90 天以内'); bad = true; }
    if (![30, 40].includes(mealStd)) { toast('伙食补助标准只能是 30 或 40 元/天', 'err'); return; }
    let mealDays = null;
    if (mealRaw !== '') {
      mealDays = Number(mealRaw);
      if (!Number.isInteger(mealDays) || mealDays < 0 || mealDays > 120) { fieldErr('mealDays', '补助天数需为 0–120 的整数'); bad = true; }
    }
    if (bad) return;

    if (t) {
      Object.assign(t, { dest, start: s, end: e, mealStd, mealDays });
      saveDB();
      closeModal();
      toast('出差信息已更新');
      render();
    } else {
      const nt = {
        id: uid(), dest, start: s, end: e, mealDays,
        mealStd, hotelStd: Number(db.profile.hotelStd),
        status: 'draft', createdAt: new Date().toISOString(), paidAt: null, demo: false, receipts: []
      };
      db.trips.push(nt);
      saveDB();
      closeModal();
      toast('已创建，开始登记票据吧');
      location.hash = '#/trip/' + nt.id;
    }
  });
}

/* ---------------- 票据弹层 ---------------- */
function openReceiptModal(tripId, receiptId) {
  const t = db.trips.find(x => x.id === tripId);
  if (!t) return;
  if (t.status === 'paid') { toast('已报销记录只读，请先撤销'); return; }
  const r = receiptId ? t.receipts.find(x => x.id === receiptId) : null;
  let cat = r ? r.cat : 'train';
  let atts = r ? attachmentsOf(r).map(a => ({ ...a })) : [];
  let picking = { role: 'invoice', index: null };

  const seg = () => CAT_ORDER.map(c =>
    `<button type="button" class="${c === cat ? 'on' : ''}" data-pick-cat="${c}"><span class="c">${CATS[c].label.slice(0, 2)}</span></button>`
  ).join('');

  const invoiceCount = () => atts.filter(a => a.role === 'invoice').length;
  const sheetCount = () => Math.max(1, invoiceCount());

  const row = (a, index) => `<div class="att-row">
    ${a.kind === 'image'
      ? `<img class="att-thumb" src="${a.data}" alt="${ATT_ROLE[a.role]}预览">`
      : `<div class="att-thumb pdf">PDF</div>`}
    <div class="att-row-main">
      <b>${esc(a.name || (a.kind === 'pdf' ? '票据.pdf' : '票据图片'))}</b>
      <span>${ATT_ROLE[a.role]} · ${a.kind === 'pdf' ? 'PDF' : '图片'}</span>
    </div>
    <div class="att-row-actions">
      <button type="button" class="btn btn-sm btn-outline" data-act="pick-att" data-index="${index}">更换</button>
      <button type="button" class="btn btn-sm btn-ghost" data-act="remove-att" data-index="${index}">移除</button>
    </div>
  </div>`;

  const listHTML = role => {
    const rows = atts.map((a, index) => ({ a, index })).filter(x => x.a.role === role);
    return `${rows.map(x => row(x.a, x.index)).join('')}
      <button type="button" class="att-add" data-act="add-att" data-role="${role}">${ICON.plus} ${role === 'invoice' ? '添加发票' : '添加行程单（可选）'}</button>`;
  };

  openModal(`
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <div class="eyebrow">${r ? '编辑票据' : '添加票据'} · ${esc(t.dest)}</div>
        <h2>${r ? '修改这一张' : '记一张票据'}</h2>
      </div>
      <button class="sheet-close" data-act="close-modal" aria-label="关闭">${ICON.close}</button>
    </div>
    <form id="receipt-form" class="sheet-body" novalidate>
      <div class="field">
        <label>类别</label>
        <input type="hidden" name="cat" value="${cat}">
        <div class="seg" id="cat-seg">${seg()}</div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>金额 <em>必填</em></label>
          <div class="input-affix"><input class="input" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" value="${r ? r.amount : ''}" placeholder="0.00"><span class="unit">元</span></div>
          <div class="err-msg" data-err="amount"></div>
        </div>
        <div class="field">
          <label>票据日期</label>
          <input class="input" name="date" type="date" value="${r ? r.date : t.end}">
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>地点 <em>默认目的地</em></label>
          <input class="input" name="place" maxlength="20" value="${esc(r ? r.place : t.dest)}" placeholder="${esc(t.dest)}">
        </div>
        <div class="field">
          <label>张数 <em>按发票自动</em></label>
          <div class="count-box" id="sheet-count">${sheetCount()} 张</div>
        </div>
      </div>
      <div class="field">
        <label>备注 <em>如车次、酒店、用途</em></label>
        <input class="input" name="note" maxlength="60" value="${esc(r ? r.note : '')}" placeholder="G7501 杭州东 → 上海虹桥">
      </div>
      <div class="field">
        <label>票据附件 <em>发票可多张 · 行程单可选</em></label>
        <div class="att-section">
          <div class="att-section-head"><b>发票 / 票据</b><span>张数按这里统计</span></div>
          <div id="inv-slot">${listHTML('invoice')}</div>
        </div>
        <div class="att-section ${keepsItinerary(cat) ? '' : 'hidden'}" id="iti-wrap">
          <div class="att-section-head"><b>行程单</b><span>仅飞机 / 市内类别，可选</span></div>
          <div id="iti-slot">${listHTML('itinerary')}</div>
        </div>
        <input type="file" id="photo-file" accept="image/*,application/pdf,.pdf" class="hidden">
      </div>
      <p class="data-note" style="margin-top:0;border-top:0;padding-top:0">金额按票价/发票金额填写。点“添加发票”可继续加，每加一张发票，张数自动 +1；行程单按需添加，不影响张数。单个 PDF 请控制在 2MB 以内。</p>
    </form>
    <div class="sheet-foot">
      <button class="btn btn-ghost" type="button" data-act="close-modal">取消</button>
      <button class="btn btn-primary" type="submit" form="receipt-form">${r ? '保存修改' : '添加票据'}</button>
    </div>`);

  const renderAtts = () => {
    modalRoot.querySelector('#inv-slot').innerHTML = listHTML('invoice');
    modalRoot.querySelector('#iti-slot').innerHTML = listHTML('itinerary');
    const box = modalRoot.querySelector('#sheet-count');
    if (box) box.textContent = `${sheetCount()} 张`;
  };

  modalRoot.querySelector('#cat-seg').addEventListener('click', ev => {
    const b = ev.target.closest('[data-pick-cat]');
    if (!b) return;
    cat = b.dataset.pickCat;
    modalRoot.querySelector('input[name="cat"]').value = cat;
    if (!keepsItinerary(cat)) atts = atts.filter(a => a.role !== 'itinerary');
    const itiWrap = modalRoot.querySelector('#iti-wrap');
    if (itiWrap) itiWrap.classList.toggle('hidden', !keepsItinerary(cat));
    renderAtts();
    modalRoot.querySelectorAll('#cat-seg button').forEach(x => x.classList.toggle('on', x.dataset.pickCat === cat));
  });
  modalRoot.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'add-att') {
      picking = { role: b.dataset.role === 'itinerary' ? 'itinerary' : 'invoice', index: null };
      modalRoot.querySelector('#photo-file').click();
    }
    if (b.dataset.act === 'pick-att') {
      const idx = Number(b.dataset.index);
      if (Number.isInteger(idx) && atts[idx]) {
        picking = { role: atts[idx].role, index: idx };
        modalRoot.querySelector('#photo-file').click();
      }
    }
    if (b.dataset.act === 'remove-att') {
      const idx = Number(b.dataset.index);
      if (Number.isInteger(idx) && atts[idx]) {
        atts.splice(idx, 1);
        renderAtts();
      }
    }
  });
  modalRoot.querySelector('#photo-file').addEventListener('change', async ev => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      toast('正在处理附件…');
      const att = await readAttachment(file);
      const item = { ...att, role: picking.role };
      if (picking.index === null) atts.push(item);
      else atts[picking.index] = item;
      renderAtts();
      toast(att.kind === 'pdf' ? 'PDF 已就绪' : '图片已就绪');
    } catch (err) {
      toast(err.message || '附件读取失败', 'err');
    }
  });

  modalRoot.querySelector('#receipt-form').addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const amount = Number(fd.get('amount'));
    const date = String(fd.get('date') || t.end);
    const place = String(fd.get('place') || '').trim() || t.dest;
    const note = String(fd.get('note') || '').trim();
    fieldErr('amount', '');
    if (!Number.isFinite(amount) || amount <= 0) { fieldErr('amount', '请输入大于 0 的金额'); return; }
    if (amount > 999999) { fieldErr('amount', '金额过大'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('日期格式不正确', 'err'); return; }
    const data = {
      cat, amount: r2(amount), date, place,
      sheets: sheetCount(), note,
      attachments: atts.filter(a => keepsItinerary(cat) || a.role !== 'itinerary')
        .map(a => ({ role: a.role, kind: a.kind, data: a.data, name: a.name || '' }))
    };
    const before = r ? { ...r } : null;
    if (r) Object.assign(r, data);
    else t.receipts.push({ id: uid(), ...data });
    if (totals(t).total > 999999.99) {
      if (before) Object.assign(r, before);
      else t.receipts.pop();
      toast('单次差旅合计超过 99.99 万，请拆成多次出差记录', 'err', 4200);
      return;
    }
    saveDB();
    closeModal();
    toast(r ? '票据已更新' : '票据已添加，合计已更新');
    render();
  });
}

/* ---------------- 图片压缩 ---------------- */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type || !file.type.startsWith('image/')) return reject(new Error('请选择图片文件'));
    if (file.size > 12 * 1024 * 1024) return reject(new Error('图片大于 12MB，请先裁剪'));
    const url = objLink(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 1000;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        const scale = Math.min(1, max / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const toJpeg = canvas.toDataURL.bind(canvas);
        const out = toJpeg('image/jpeg', 0.62);
        dropLink(url);
        resolve(out);
      } catch (err) {
        dropLink(url);
        reject(new Error('照片处理失败'));
      }
    };
    img.onerror = () => { dropLink(url); reject(new Error('照片读取失败')); };
    img.src = url;
  });
}

/* ---------------- 附件：图片 / PDF ---------------- */
function attKind(data) {
  if (!data) return null;
  return data.indexOf('data:application/pdf') === 0 ? 'pdf' : 'image';
}
const ATT_ROLE = { invoice: '发票/票据', itinerary: '行程单' };
const keepsItinerary = cat => cat === 'flight' || cat === 'local';
function attachmentsOf(r) { return r && Array.isArray(r.attachments) ? r.attachments : []; }
function primaryAtt(r) {
  const atts = attachmentsOf(r);
  return atts.find(a => a.role === 'invoice') || atts[0] || null;
}
function readFileData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader['readAsDataURL'](file);
  });
}
async function readAttachment(file) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (isPdf) {
    if (file.size > 2 * 1024 * 1024) throw new Error('PDF 请控制在 2MB 以内');
    let data = await readFileData(file);
    if (data.indexOf('data:application/pdf') !== 0) {
      const comma = data.indexOf(',');
      data = 'data:application/pdf' + data.slice(comma);
    }
    return { kind: 'pdf', data, name: file.name || '票据.pdf', size: file.size };
  }
  if (file.type && file.type.indexOf('image/') === 0) {
    return { kind: 'image', data: await compressImage(file), name: file.name || '票据图片', size: file.size };
  }
  throw new Error('只支持图片或 PDF 文件');
}
function dataURLToBlob(dataURL) {
  const parts = String(dataURL).split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'application/octet-stream';
  const bin = atob(parts[1] || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
function openAttachmentData(data) {
  if (!data) return;
  const url = objLink(dataURLToBlob(data));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => dropLink(url), 60000);
}
function dataURLBytes(dataURL) {
  const parts = String(dataURL).split(',');
  const bin = atob(parts[1] || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function downloadPdfBytes(name, bytes) {
  const url = objLink(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => dropLink(url), 3000);
}
function safeName(value) {
  return String(value || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 45);
}
async function addAttachmentToPdf(pdf, att) {
  const bytes = dataURLBytes(att.data);
  if (att.kind === 'pdf') {
    const src = await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = await pdf.copyPages(src, src.getPageIndices());
    pages.forEach(page => pdf.addPage(page));
    return;
  }
  const img = att.data.indexOf('data:image/png') === 0 ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
  const page = pdf.addPage([595.28, 841.89]);
  const margin = 28;
  const maxW = 595.28 - margin * 2;
  const maxH = 841.89 - margin * 2;
  const scale = Math.min(maxW / img.width, maxH / img.height, 1);
  const w = img.width * scale;
  const h = img.height * scale;
  page.drawImage(img, { x: (595.28 - w) / 2, y: (841.89 - h) / 2, width: w, height: h });
}
async function exportInvoicePdf(tripId, receiptId) {
  const t = getTrip(tripId);
  const r = t && t.receipts.find(x => x.id === receiptId);
  if (!t || !r) return;
  const atts = attachmentsOf(r);
  let invoices = atts.filter(a => a.role === 'invoice');
  if (!invoices.length) invoices = atts.slice(0, 1);
  if (!invoices.length) { toast('这张票据还没有发票附件', 'err'); return; }
  const name = `发票_${r.date}_${CATS[r.cat].label}_${safeName(t.dest)}.pdf`;
  try {
    if (invoices.length === 1 && invoices[0].kind === 'pdf') {
      downloadPdfBytes(name, dataURLBytes(invoices[0].data));
    } else {
      if (typeof PDFLib === 'undefined') throw new Error('PDF 组件未加载');
      const pdf = await PDFLib.PDFDocument.create();
      for (const inv of invoices) await addAttachmentToPdf(pdf, inv);
      downloadPdfBytes(name, await pdf.save());
    }
    toast(invoices.length > 1 ? `已合并导出 ${invoices.length} 张发票` : '发票 PDF 已导出');
  } catch (err) {
    toast('生成 PDF 失败：' + (err.message || '文件读取异常'), 'err', 4200);
  }
}
async function exportAllInvoicesPdf(tripId) {
  const t = getTrip(tripId);
  if (!t) return;
  const rows = t.receipts.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const items = [];
  let missing = 0;
  rows.forEach(r => {
    const inv = attachmentsOf(r).filter(a => a.role === 'invoice');
    if (!inv.length) { missing++; return; }
    inv.forEach(att => items.push({ r, att }));
  });
  if (!items.length) { toast('这笔出差还没有发票附件', 'err'); return; }
  if (typeof PDFLib === 'undefined') { toast('PDF 组件未加载，无法合并', 'err'); return; }
  toast('正在生成全部发票 PDF…');
  try {
    const pdf = await PDFLib.PDFDocument.create();
    for (const item of items) {
      await addAttachmentToPdf(pdf, item.att);
    }
    if (!pdf.getPageCount()) throw new Error('没有可导出的页面');
    const name = `差旅发票_${safeName(t.dest)}_${t.start}.pdf`;
    downloadPdfBytes(name, await pdf.save());
    toast(`已导出 ${items.length} 张发票${missing ? `，${missing} 张票据没有发票已跳过` : ''}`, '', 3600);
  } catch (err) {
    toast('生成 PDF 失败：' + (err.message || '文件读取异常'), 'err', 4200);
  }
}
function downloadAttachmentData(att) {
  if (!att || !att.data) return;
  const url = objLink(dataURLToBlob(att.data));
  const a = document.createElement('a');
  a.href = url;
  a.download = att.name || (attKind(att.data) === 'pdf' ? '票据.pdf' : '票据.jpg');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => dropLink(url), 3000);
}

/* ---------------- 操作 ---------------- */
function getTrip(id) { return db.trips.find(x => x.id === id); }

async function markPaid(id, quick = false) {
  const t = getTrip(id);
  if (!t || t.status === 'paid') return;
  if (!quick) {
    const p = totals(t);
    const ok = await confirmDialog({
      title: '标记为已报销？',
      body: `确认「${esc(t.dest)}」的 <b>${money(p.total)}</b> 已到账。<br>标记后记录只读，需要修改时可再撤销。`,
      confirmText: '已到账'
    });
    if (!ok) return;
  }
  t.status = 'paid';
  t.paidAt = isoToday();
  saveDB();
  toast('已标记为已报销，可在详情撤销');
  render();
}
async function revertPaid(id) {
  const t = getTrip(id);
  if (!t) return;
  const ok = await confirmDialog({
    title: '撤销已报销？',
    body: `「${esc(t.dest)}」将回到<b>未报销</b>，可以重新修改票据和金额。`,
    confirmText: '撤销'
  });
  if (!ok) return;
  t.status = 'draft';
  t.paidAt = null;
  saveDB();
  toast('已撤销，回到未报销');
  render();
}
async function deleteTrip(id) {
  const t = getTrip(id);
  if (!t) return;
  const p = totals(t);
  const ok = await confirmDialog({
    title: '删除这条出差？',
    body: `将删除「${esc(t.dest)}」及其 ${t.receipts.length} 笔票据、${p.sheets} 张单据记录，无法恢复。`,
    confirmText: '删除',
    danger: true,
    extra: '删除后不能找回；如果只是还没报完，可以先留在“记录中”。'
  });
  if (!ok) return;
  db.trips = db.trips.filter(x => x.id !== id);
  saveDB();
  toast('已删除');
  location.hash = '#/home';
  render();
}

/* ---------------- 打印 ---------------- */
const PRINT_LABEL = { green: '差旅费报销单', black: '票据粘贴单', summary: '月度汇总' };

function digitsHTML(amount, labels) {
  const a = Math.max(0, r2(Number(amount) || 0));
  return labels.map((lb, i) => {
    const place = labels.length - 1 - i;
    let v = 0;
    if (place === 0) v = Math.round(a * 100) % 10;
    else if (place === 1) v = Math.floor(a * 10) % 10;
    else v = Math.floor(a / Math.pow(10, place - 2)) % 10;
    return `<div class="cell"><span>${lb}</span><b class="${v ? '' : 'z'}">${v}</b></div>`;
  }).join('');
}

function greenRows(t, p) {
  const zero = () => { const o = {}; CAT_ORDER.forEach(c => { o[c] = 0; }); return o; };
  const primary = t.dest || '—';
  const rows = [{
    place: primary, mealDays: p.mealDays, mealStd: p.mealStd, meal: p.meal,
    nights: p.nights, hotelStd: p.hotelStd, hotel: p.hotel, cats: zero(), sheets: 0
  }];
  t.receipts.forEach(r => {
    if (r.cat === 'hotel') { rows[0].sheets += r.sheets; return; }
    const pl = (r.place || '').trim() || primary;
    let row = rows.find(x => x.place === pl);
    if (!row) {
      row = { place: pl, mealDays: 0, mealStd: 0, meal: 0, nights: 0, hotelStd: 0, hotel: 0, cats: zero(), sheets: 0 };
      rows.push(row);
    }
    row.cats[r.cat] = r2(row.cats[r.cat] + r.amount);
    row.sheets += r.sheets;
  });
  rows.forEach(r => {
    r.total = r2(r.meal + r.hotel + CAT_ORDER.reduce((s, c) => s + r.cats[c], 0));
  });
  return rows.slice(0, 7);
}

function digitLabels(amount) {
  return Number(amount) >= 100000
    ? ['十万', '万', '仟', '佰', '拾', '元', '角', '分']
    : ['万', '仟', '佰', '拾', '元', '角', '分'];
}
function greenDoc(t) {
  const p = totals(t);
  const rows = greenRows(t, p);
  const sum = { meal: 0, hotel: 0, sheets: 0, total: 0, cats: {} };
  CAT_ORDER.forEach(c => { sum.cats[c] = 0; });
  rows.forEach(r => {
    sum.meal = r2(sum.meal + r.meal);
    sum.hotel = r2(sum.hotel + r.hotel);
    sum.sheets += r.sheets;
    sum.total = r2(sum.total + r.total);
    CAT_ORDER.forEach(c => { sum.cats[c] = r2(sum.cats[c] + r.cats[c]); });
  });
  const used = rows.length;
  const blanks = Math.max(0, 13 - used);
  const cell = v => v ? fmtPlain(v) : '';
  const dataRow = r => `
    <tr class="row">
      <td class="place">${esc(r.place)}</td>
      <td>${r.mealDays || ''}</td>
      <td>${r.mealStd ? fmtNum(r.mealStd).replace('.00', '') : ''}</td>
      <td class="amt">${cell(r.meal)}</td>
      <td>${r.nights || ''}</td>
      <td>${r.hotelStd ? fmtNum(r.hotelStd).replace('.00', '') : ''}</td>
      <td class="amt">${cell(r.hotel)}</td>
      ${FORM_COLS.map(c => `<td class="amt">${cell(r.cats[c])}</td>`).join('')}
      <td>${r.sheets || ''}</td>
      <td class="amt">${cell(r.total)}</td>
    </tr>`;
  const blankRows = Array.from({ length: blanks }, () =>
    `<tr class="blank"><td>&nbsp;</td>${'<td></td>'.repeat(15)}</tr>`).join('');
  const totalRow = `
    <tr class="total">
      <td>合 计</td><td></td><td></td><td class="amt">${cell(sum.meal)}</td>
      <td></td><td></td><td class="amt">${cell(sum.hotel)}</td>
      ${FORM_COLS.map(c => `<td class="amt">${cell(sum.cats[c])}</td>`).join('')}
      <td>${sum.sheets || ''}</td><td class="amt">${cell(sum.total)}</td>
    </tr>`;
  const profile = db.profile;

  return `
  <div class="gf doc">
    <div class="doc-title">差旅费报销单</div>
    <div class="gf-sub"><span class="unit">报销单位：${esc(profile.dept || '—')}</span><span>填制日期：${fmtCN(isoToday())}</span></div>
    <table class="gf-info">
      <colgroup>
        <col style="width:14mm"><col style="width:28mm"><col style="width:14mm"><col style="width:22mm">
        <col style="width:16mm"><col style="width:56mm"><col style="width:9mm"><col style="width:9mm"><col style="width:8mm">
      </colgroup>
      <tr>
        <td class="k">姓名</td><td class="v">${esc(profile.name || '—')}</td>
        <td class="k">职别</td><td class="v">${esc(profile.title || '—')}</td>
        <td class="k">起止日期</td><td class="v">${fmtSlot(t.start)} 至 ${fmtSlot(t.end)}</td>
        <td class="k">共</td><td class="v c">${p.days}</td><td class="k">天</td>
      </tr>
    </table>
    <table class="gf-table">
      <colgroup>
        <col class="col-place"><col class="col-d"><col class="col-s"><col class="col-m">
        <col class="col-d"><col class="col-s"><col class="col-m">
        ${'<col class="col-t">'.repeat(7)}
        <col class="col-sheet"><col class="col-sum">
      </colgroup>
      <thead>
        <tr>
          <th rowspan="2">起讫或<br>中途停留地点</th>
          <th colspan="3">途中伙食补助</th>
          <th colspan="3">住 宿 费</th>
          <th colspan="7">车 船 杂 支 费</th>
          <th rowspan="2">单据<br>张数</th>
          <th rowspan="2">金 额</th>
        </tr>
        <tr>
          <th>天数</th><th>标准</th><th>金额</th>
          <th>天数</th><th>标准</th><th>金额</th>
          <th>火车费</th><th>汽车费</th><th>船费</th><th>飞机费</th><th>行李费</th><th>市内交通</th><th>杂支费</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(dataRow).join('')}
        ${blankRows}
        ${totalRow}
      </tbody>
    </table>
    <div class="gf-bottom">
      <div class="gf-caps"><span class="lbl">合计人民币（大写）</span><span class="val">${upperMoney(p.total)}</span></div>
      <div class="gf-digits">${digitsHTML(p.total, digitLabels(p.total))}</div>
      <div class="gf-amount-line">
        <span>报销金额（小写）</span><b>¥ ${fmtNum(p.total)}</b><span class="lbl">元</span>
      </div>
      <div class="gf-sign">
        <span>主管：<em>＿＿＿＿</em></span>
        <span>会计：<em>＿＿＿＿</em></span>
        <span>出差人员签名盖章：<em>${esc(profile.name || '＿＿＿＿')}</em></span>
        <span class="att">附件 ${sum.sheets || 0} 张</span>
      </div>
      <div class="gf-with"><span>本单据由「差旅报销簿」生成 · 记录编号 ${esc(t.id.slice(-6).toUpperCase())}</span><span>${APP_VERSION}</span></div>
    </div>
  </div>`;
}

function blackDoc(t) {
  const p = totals(t);
  const profile = db.profile;
  const slipRows = [];
  t.receipts.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).forEach(r => {
    const atts = attachmentsOf(r).slice().sort((a, b) => (a.role === 'invoice' ? 0 : 1) - (b.role === 'invoice' ? 0 : 1));
    if (!atts.length) { slipRows.push({ r, att: null, primary: true }); return; }
    const primary = primaryAtt(r);
    atts.forEach(a => slipRows.push({ r, att: a, primary: a === primary }));
  });
  const slips = slipRows.slice(0, 12);
  const slipsHTML = slips.length ? slips.map(({ r, att, primary }) => {
    const cat = CATS[r.cat];
    const kind = att ? att.kind : null;
    const label = att && att.role === 'itinerary' ? '行程单' : cat.full;
    return `<div class="slip">
      <div class="ph">${kind === 'image'
        ? `<img src="${att.data}" alt="${label}">`
        : kind === 'pdf'
          ? `<div class="ph-inner pdf"><span class="fallback">PDF</span><em>${esc(att.name || '票据 PDF')}</em></div>`
          : `<div class="ph-inner"><span class="fallback">${cat.label}</span>${r.note ? `<em>${esc(r.note)}</em>` : ''}</div>`}</div>
      <div class="cap">
        <div class="l1"><span>${label}</span><span class="amt">${primary ? money(r.amount) : '附件'}</span></div>
        <div class="l2"><span>${fmtShort(r.date)} · ${r.sheets} 张</span><span>${esc(r.place || t.dest)}</span></div>
      </div>
    </div>`;
  }).join('') : `<div class="ph-label" style="position:static;margin:auto;text-align:center">暂无票据附件，可先在详情页逐张登记</div>`;
  const more = slipRows.length > 12 ? `<span class="ph-label">另有 ${slipRows.length - 12} 个附件已装订</span>` : `<span class="ph-label">票据粘贴处 · 240×140mm</span>`;
  return `
  <div class="bf doc">
    <div class="bf-inner">
      <div class="bf-head">
        <div><div class="t">票据粘贴单</div><div class="s">差旅费报销附件 · 一条出差一张</div></div>
        <div class="sheetno">单据编号 <b>${esc(t.id.slice(-6).toUpperCase())}</b><br>报销人 <b>${esc(profile.name || '—')}</b><br>附件 <b>${p.sheets} 张</b></div>
      </div>
      <div class="bf-info">
        <div class="l">
          <div class="row"><span class="k">日　期</span><span class="v">${fmtSlot(t.start)} 至 ${fmtSlot(t.end)} · ${p.days} 天</span></div>
          <div class="row"><span class="k">目的地</span><span class="v">${esc(t.dest)}</span></div>
          <div class="row"><span class="k">单　位</span><span class="v">${esc(profile.dept || '—')}</span></div>
        </div>
        <div class="r">
          <div class="row"><span class="k">填单日期</span><span class="v">${fmtCN(isoToday())}</span></div>
          <div class="row"><span class="k">单据共</span><span class="v">${p.sheets} 张</span></div>
          <div class="row"><span class="k">合计金额</span><span class="v">${money(p.total)}</span></div>
        </div>
      </div>
      <div class="bf-paste">${slipsHTML}${more}</div>
      <div class="bf-footgrid">
        <div class="bf-caps">
          <span class="lbl">人民币（大写）</span>
          <span class="val">${upperMoney(p.total)}</span>
          <div class="bf-digits">${digitsHTML(p.total, ['十万', '万', '千', '百', '十', '元', '角', '分'])}</div>
        </div>
        <div class="bf-approve"><span>领导批示</span><i></i></div>
      </div>
      <div class="bf-sign">
        <span>报销人：<u>${esc(profile.name || '　　')}</u></span>
        <span>经手人：<u>　　　</u></span>
        <span class="sp"></span>
        <span>日期：<u>　　</u> 年 <u>　　</u> 月 <u>　　</u> 日</span>
      </div>
    </div>
  </div>`;
}

function monthDoc(ym) {
  const s = monthStats(ym);
  const list = sortedTrips(s.list);
  const profile = db.profile;
  const rows = list.slice(0, 12).map((t, i) => {
    const p = totals(t);
    return `<tr>
      <td>${i + 1}</td>
      <td>${fmtShort(t.start)}–${fmtShort(t.end)}</td>
      <td class="l">${esc(t.dest)}</td>
      <td class="r">${p.meal ? fmtNum(p.meal) : '—'}</td>
      <td class="r">${p.hotel ? fmtNum(p.hotel) : '—'}</td>
      <td class="r">${(p.transport + p.misc) ? fmtNum(p.transport + p.misc) : '—'}</td>
      <td class="r">${fmtNum(p.total)}</td>
      <td class="r">${tripSheets(t)}</td>
      <td>${STATUS[t.status].label}</td>
    </tr>`;
  }).join('');
  const blanks = Math.max(0, 12 - list.length);
  const blankRows = Array.from({ length: blanks }, () => `<tr>${'<td>&nbsp;</td>'.repeat(9)}</tr>`).join('');
  const sheetTotal = s.list.reduce((n, t) => n + tripSheets(t), 0);
  return `
  <div class="ms doc">
    <div class="doc-title">差旅费报销月度汇总</div>
    <div class="ms-meta">
      <span>月份：${monthLabel(ym)}</span>
      <span>姓名：${esc(profile.name || '—')}</span>
      <span>部门：${esc(profile.dept || '—')}</span>
      <span>制表：${fmtCN(isoToday())}</span>
    </div>
    <table class="ms-table">
      <colgroup>
        <col style="width:5%"><col style="width:15%"><col style="width:20%"><col style="width:10%">
        <col style="width:10%"><col style="width:12%"><col style="width:12%"><col style="width:8%">
        <col style="width:8%">
      </colgroup>
      <thead><tr>
        <th>序</th><th>出差日期</th><th>目的地</th><th>伙食</th><th>住宿</th><th>交通杂支</th><th>合计</th><th>张数</th><th>状态</th>
      </tr></thead>
      <tbody>
        ${rows}${blankRows}
        <tr class="total">
          <td colspan="3">合 计</td>
          <td class="r">${fmtNum(s.cats.meal)}</td>
          <td class="r">${fmtNum(s.cats.hotel)}</td>
          <td class="r">${fmtNum(Object.keys(s.cats).filter(k => k !== 'meal' && k !== 'hotel').reduce((n, k) => n + s.cats[k], 0))}</td>
          <td class="r">${fmtNum(s.total)}</td>
          <td class="r">${sheetTotal}</td>
          <td>${s.count} 条</td>
        </tr>
      </tbody>
    </table>
    <div class="ms-caps"><span>合计人民币（大写）</span><b>${upperMoney(s.total)}</b></div>
    <div class="ms-cat">
      <div><span>伙食补助</span><b>${money(s.cats.meal)}</b></div>
      <div><span>住宿费</span><b>${money(s.cats.hotel)}</b></div>
      <div><span>交通费</span><b>${money(['train', 'flight', 'bus', 'ship', 'luggage', 'local'].reduce((n, k) => n + s.cats[k], 0))}</b></div>
      <div><span>杂支费</span><b>${money(s.cats.misc)}</b></div>
      <div><span>出差次数</span><b>${s.count} 次</b></div>
      <div><span>单据张数</span><b>${sheetTotal} 张</b></div>
      <div><span>已报销</span><b>${s.list.filter(t => t.status === 'paid').length} 笔</b></div>
      <div><span>未报销</span><b>${s.list.filter(t => t.status !== 'paid').length} 笔</b></div>
    </div>
    <div class="ms-tips">
      <b>贴票顺序</b>
      <span>① 按日期顺序整理票据</span>
      <span>② 一条出差对应一张票据粘贴单</span>
      <span>③ 本汇总单放在最上面</span>
      <span>④ 核对单据张数与金额</span>
    </div>
    <div class="ms-remarks"><span>备注</span><i></i><i></i><i></i><i></i></div>
    <div class="ms-sign">
      <span>制表人：<u>${esc(profile.name || '　　　')}</u></span>
      <span>部门负责人：<u>　　　</u></span>
      <span>财务审核：<u>　　　</u></span>
      <span>日期：<u>　　　</u></span>
    </div>
    <div class="ms-note">本汇总用于月底贴票与台账留档，由「差旅报销簿」生成；逐笔报销仍以对应的差旅费报销单与票据粘贴单为准。${list.length > 12 ? ` 当月共 ${list.length} 条，本页列示前 12 条。` : ''}</div>
  </div>`;
}

function renderPrint(parts) {
  const root = document.getElementById('print-root');
  const isMonth = parts[1] === 'month';
  const tripId = !isMonth ? parts[2] : null;
  const kind = isMonth ? 'summary' : (parts[3] || 'green');
  const t = tripId ? getTrip(tripId) : null;
  if (!isMonth && !t) {
    root.innerHTML = `<div class="print-overlay"><div class="print-toolbar"><a class="back" href="#/home">${ICON.back}返回</a><div class="title">找不到这条记录</div></div><div class="print-stage"><div class="empty" style="background:#fff;min-width:min(520px,100%)"><div class="empty-mark">?</div><h3>单据无法生成</h3><p>记录可能已被删除。</p><div class="empty-actions"><a class="btn btn-outline" href="#/home">回到总览</a></div></div></div></div>`;
    return;
  }

  let docHTML = '';
  let title = '';
  let tabs = '';
  let backHref = '#/home';
  if (isMonth) {
    docHTML = monthDoc(state.ui.month);
    title = `${monthLabel(state.ui.month)} · 月度汇总`;
    tabs = `<button class="on">月度汇总</button>`;
    backHref = '#/month';
  } else {
    docHTML = kind === 'black' ? blackDoc(t) : greenDoc(t);
    title = PRINT_LABEL[kind] + ' · ' + t.dest;
    tabs = `<button data-nav="#/print/trip/${esc(t.id)}/green" class="${kind === 'green' ? 'on' : ''}">差旅费报销单</button>
            <button data-nav="#/print/trip/${esc(t.id)}/black" class="${kind === 'black' ? 'on' : ''}">票据粘贴单</button>`;
    backHref = '#/trip/' + t.id;
  }

  root.innerHTML = `
    <div class="print-overlay">
      <div class="print-toolbar">
        <a class="back" href="${backHref}">${ICON.back}<span class="back-txt">返回</span></a>
        <div class="title">${title}</div>
        <div class="grow"></div>
        <div class="doc-tabs">${tabs}</div>
        <button class="btn btn-primary btn-sm" data-act="do-print">${ICON.print}<span class="pt-full">打印 / 存为 PDF</span><span class="pt-short">打印</span></button>
      </div>
      <div class="print-stage" id="print-stage">
        <div class="page">${docHTML}</div>
        <div class="page-hint">A4 210×297mm · 打印对话框里选“另存为 PDF”即可导出 · 只输出当前这一张单据</div>
      </div>
    </div>`;
  requestAnimationFrame(fitPrint);
}
function fitPrint() {
  const stage = document.getElementById('print-stage');
  if (!stage) return;
  const avail = stage.clientWidth - 28;
  const z = clamp(avail / 793.7, 0.28, 1);
  stage.style.setProperty('--zoom', z.toFixed(3));
}
window.addEventListener('resize', () => { if (document.getElementById('print-stage')) fitPrint(); });

/* ---------------- 路由 ---------------- */
function route() {
  if (state.modalOpen) closeModal();
  const hash = location.hash || '#/home';
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'print') {
    location.hash = '#/home';
    return;
  }
  document.body.style.overflow = '';
  document.getElementById('print-root').innerHTML = '';
  render();
}

/* ---------------- 事件 ---------------- */
document.addEventListener('click', ev => {
  if (ev.target.classList && ev.target.classList.contains('backdrop')) { closeModal(); return; }
  const navEl = ev.target.closest('[data-nav]');
  if (navEl) { location.hash = navEl.dataset.nav; return; }
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  if (act === 'noop') return;

  if (act === 'close-modal') { closeModal(); return; }
  if (act === 'new-trip') { openTripModal(); return; }
  if (act === 'open-trip') { if (state.modalOpen) return; location.hash = '#/trip/' + id; return; }
  if (act === 'month') {
    state.ui.month = addMonths(state.ui.month, Number(el.dataset.delta) || 0);
    render();
    return;
  }
  if (act === 'filter') { state.ui.filter = el.dataset.filter; render(); return; }
  if (act === 'toggle-all') { state.ui.all = !state.ui.all; state.ui.filter = 'all'; render(); return; }
  if (act === 'back-month') { state.ui.all = false; state.ui.month = monthOf(isoToday()); render(); return; }
  if (act === 'clear-filter') { state.ui.filter = 'all'; render(); return; }
  if (act === 'clear-demo') { clearDemo(); return; }
  if (act === 'load-demo') { loadDemo(); return; }
  if (act === 'add-receipt') { openReceiptModal(id); return; }
  if (act === 'edit-receipt') { openReceiptModal(location.hash.split('/')[2], id); return; }
  if (act === 'del-receipt') {
    const trip = getTrip(location.hash.split('/')[2]);
    if (!trip) return;
    const r = trip.receipts.find(x => x.id === id);
    if (!r) return;
    confirmDialog({
      title: '删除这张票据？',
      body: `「${CATS[r.cat].full} ${money(r.amount)}」将从这笔出差中移除，合计会同步重算。`,
      confirmText: '删除',
      danger: true
    }).then(ok => {
      if (!ok) return;
      trip.receipts = trip.receipts.filter(x => x.id !== id);
      saveDB();
      toast('票据已删除');
      render();
    });
    return;
  }
  if (act === 'view-photo') {
    const trip = getTrip(location.hash.split('/')[2]);
    const r = trip && trip.receipts.find(x => x.id === id);
    const atts = attachmentsOf(r);
    if (!r || !atts.length) return;
    openModal(`
      <div class="sheet-handle"></div>
      <div class="sheet-head"><div><div class="eyebrow">票据附件 · ${atts.length} 个</div><h2>${esc(CATS[r.cat].full)} ${money(r.amount)}</h2></div><button class="sheet-close" data-act="close-modal">${ICON.close}</button></div>
      <div class="sheet-body">
        ${atts.map((a, i) => `
          <div class="att-block">
            <div class="att-head"><b>${ATT_ROLE[a.role] || '附件'}</b><span>${a.kind === 'pdf' ? 'PDF' : '图片'}${a.name ? ' · ' + esc(a.name) : ''}</span></div>
            ${a.kind === 'image'
              ? `<img src="${a.data}" alt="${ATT_ROLE[a.role] || '票据'}照片">`
              : `<div class="pdf-box">
                   <div class="badge">PDF</div>
                   <div class="pdf-meta"><b>${esc(a.name || '票据.pdf')}</b><span>${fmtCN(r.date)} · ${esc(r.place || trip.dest)}</span></div>
                 </div>
                 <div class="att-actions">
                   <button class="btn btn-outline btn-sm" type="button" data-act="download-att" data-id="${esc(r.id)}" data-index="${i}">${ICON.download}下载</button>
                   <button class="btn btn-primary btn-sm" type="button" data-act="open-att" data-id="${esc(r.id)}" data-index="${i}">${ICON.doc}打开 PDF</button>
                 </div>`}
          </div>`).join('')}
      </div>
      <div class="sheet-foot">
        <span class="muted" style="font-size:12px">${fmtCN(r.date)} · ${esc(r.place || trip.dest)} · ${r.sheets} 张</span>
        <button class="btn btn-outline" data-act="close-modal" style="flex:0 0 auto">关闭</button>
      </div>`);
    return;
  }
  if (act === 'open-att' || act === 'download-att') {
    const trip = getTrip(location.hash.split('/')[2]);
    const r = trip && trip.receipts.find(x => x.id === id);
    const atts = attachmentsOf(r);
    const att = atts[Number(el.dataset.index) || 0];
    if (act === 'open-att') openAttachmentData(att && att.data);
    else downloadAttachmentData(att);
    return;
  }
  if (act === 'export-invoice-pdf') { exportInvoicePdf(location.hash.split('/')[2], id); return; }
  if (act === 'export-trip-invoices') { exportAllInvoicesPdf(id); return; }
  if (act === 'edit-trip') { openTripModal(id); return; }
  if (act === 'del-trip') { deleteTrip(id); return; }
  if (act === 'mark-paid') { markPaid(id); return; }
  if (act === 'mark-paid-home') { markPaid(id, true); return; }
  if (act === 'revert-paid') { revertPaid(id); return; }
  if (act === 'set-meal-rate') {
    const trip = getTrip(id);
    const std = Number(el.dataset.std);
    if (!trip || ![30, 40].includes(std) || trip.status === 'paid') return;
    trip.mealStd = std;
    saveDB();
    render();
    return;
  }
  if (act === 'reset-meal-days') {
    const trip = getTrip(id);
    if (!trip) return;
    trip.mealDays = null;
    saveDB();
    render();
    return;
  }
  if (act === 'export-csv') { exportCSV(); return; }
  if (act === 'export-json') { exportJSON(); return; }
  if (act === 'clear-all') { clearAll(); return; }
  if (act === 'do-print') { window.print(); return; }
  if (act === 'usage') { openUsage(); return; }
  if (el.dataset.nav) { location.hash = el.dataset.nav; return; }
});

document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && state.modalOpen) { closeModal(); return; }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('trip')) {
    ev.preventDefault();
    location.hash = '#/trip/' + ev.target.dataset.id;
  }
});

document.addEventListener('change', ev => {
  if (ev.target.id === 'meal-days') {
    const trip = getTrip(ev.target.dataset.id);
    if (!trip) return;
    const raw = Number(ev.target.value);
    if (!Number.isInteger(raw) || raw < 0 || raw > 120) { toast('补助天数需为 0–120 的整数', 'err'); render(); return; }
    const days = totals(trip).days;
    trip.mealDays = raw === days ? null : raw;
    saveDB();
    render();
  }
  if (ev.target.id === 'import-file') {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    importJSON(file);
  }
});

document.addEventListener('submit', ev => {
  if (ev.target.id === 'settings-form') {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const mealStd = Number(fd.get('mealStd'));
    const hotelStd = Number(fd.get('hotelStd'));
    if (![30, 40].includes(mealStd)) {
      toast('伙食补助标准只能选 30 或 40 元/天', 'err');
      return;
    }
    if (!Number.isFinite(hotelStd) || hotelStd < 0) {
      toast('住宿标准需为不小于 0 的数字', 'err');
      return;
    }
    db.profile = {
      name: String(fd.get('name') || '').trim(),
      dept: String(fd.get('dept') || '').trim(),
      title: String(fd.get('title') || '').trim(),
      mealStd,
      hotelStd: r2(hotelStd)
    };
    saveDB();
    toast('档案与标准已保存');
    render();
  }
});

/* ---------------- 导入导出 ---------------- */
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = objLink(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => dropLink(url), 1500);
}
function exportJSON() {
  const payload = JSON.stringify({ ...db, exportedAt: new Date().toISOString(), appVersion: APP_VERSION }, null, 2);
  downloadFile(`差旅报销备份_${isoToday()}.json`, payload, 'application/json');
  toast('备份已导出，请保存到云盘或相册外的地方');
}
function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let parsed = null;
    try { parsed = JSON.parse(String(reader.result)); } catch (e) { toast('文件不是有效的 JSON', 'err'); return; }
    if (!parsed || !Array.isArray(parsed.trips)) { toast('备份文件缺少 trips 记录', 'err'); return; }
    confirmDialog({
      title: '导入备份？',
      body: `备份含 ${parsed.trips.length} 条出差记录。导入会<b>替换</b>当前 ${db.trips.length} 条记录，姓名与标准也会一并覆盖。`,
      confirmText: '导入并替换',
      danger: true
    }).then(ok => {
      if (!ok) return;
      db = normalizeDB(parsed);
      saveDB();
      toast(`已导入 ${db.trips.length} 条记录`);
      location.hash = '#/home';
      render();
    });
  };
  reader.onerror = () => toast('文件读取失败', 'err');
  reader.readAsText(file);
}
function clearAll() {
  confirmDialog({
    title: '清空全部数据？',
    body: `将删除全部 ${db.trips.length} 条出差与所有票据附件，只保留姓名和标准。这个操作无法撤销。`,
    confirmText: '清空',
    danger: true,
    extra: '建议先“导出备份”再清空。'
  }).then(ok => {
    if (!ok) return;
    db.trips = [];
    saveDB();
    state.ui.month = monthOf(isoToday());
    state.ui.all = false;
    toast('已清空全部出差记录');
    location.hash = '#/home';
    render();
  });
}
function exportCSV() {
  const ym = state.ui.month;
  const list = sortedTrips(tripsOfMonth(ym));
  if (!list.length) { toast('当月没有可导出的记录', 'err'); return; }
  const rows = [['日期', '目的地', '类别', '金额', '票据张数', '状态', '备注']];
  list.forEach(t => {
    const p = totals(t);
    rows.push([t.start, t.dest, '伙食补助', fmtNum(p.meal), '', STATUS[t.status].label, `${p.mealDays} 天 × ${p.mealStd} 元`]);
    t.receipts.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(r => {
      rows.push([r.date, t.dest, CATS[r.cat].full, fmtNum(r.amount), r.sheets, STATUS[t.status].label, r.note || '']);
    });
    rows.push([t.end, t.dest, '本次合计', fmtNum(p.total), p.sheets, STATUS[t.status].label, `${p.days} 天 · 共 ${tripSheets(t)} 张`]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  downloadFile(`差旅报销_${ym}.csv`, '\ufeff' + csv, 'text/csv;charset=utf-8');
  toast('当月明细已导出 CSV');
}
function openUsage() {
  openModal(`
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div><div class="eyebrow">使用说明</div><h2>三分钟上手</h2></div>
      <button class="sheet-close" data-act="close-modal">${ICON.close}</button>
    </div>
    <div class="sheet-body" style="font-size:13px;line-height:1.8;color:var(--ink-2)">
      <p><b>1 · 新建出差</b><br>填写目的地、起止日期，选择伙食补助 30 或 40 元/天。天数含首尾，同日往返计 1 天。</p>
      <p><b>2 · 登记票据</b><br>按火车/飞机/住宿等八类逐张记金额，可拍照留存。合计和伙食补助会实时计算。</p>
      <p><b>3 · 打印单据</b><br>每条出差有两张 A4 单据：绿色「差旅费报销单」与黑色「票据粘贴单」。打印时只输出当前单据，可在打印对话框另存 PDF。</p>
      <p><b>4 · 状态流转</b><br>未报销 → 已报销。首页每张出差卡片点“标记已报销”即可；已报销只读，需要改先进详情撤销。</p>
      <p><b>5 · 月度与备份</b><br>月度页可看分类构成、打印月度汇总、导出 CSV；设置页可导出/导入 JSON 备份。</p>
      <p style="color:var(--amber)"><b>注意</b><br>数据存在本机浏览器里。清理浏览器数据、换浏览器或换设备都会丢记录，请每月导出一次备份。</p>
    </div>
    <div class="sheet-foot"><button class="btn btn-primary" data-act="close-modal">知道了</button></div>`);
}

/* ---------------- 启动 ---------------- */
if (!location.hash) location.hash = '#/home';
window.addEventListener('hashchange', route);
route();
if (!storageOK) toast('浏览器禁止了本机存储，本次改动无法保存', 'err', 6000);
