// ===== Sổ tay: bộ não chạy trên Google Apps Script, gắn với Google Sheet của anh =====
// Không gọi AI. Mọi khoá bí mật nằm trong Script Properties, không nằm trong code.

const TZ = 'Asia/Ho_Chi_Minh';
const SH = { GD: 'GiaoDich', TB: 'ThongBao', HOC: 'Hoc', LUAT: 'Luat', LOG: 'NhatKy' };
const HDR = {
  GiaoDich: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'],
  ThongBao: ['id', 'luc', 'app', 'tieude', 'noidung', 'sotien', 'taikhoan', 'trangthai', 'giaodich', 'msg', 'nhac'],
  Hoc: ['cum', 'nhom', 'diem'],
  Xoa: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao', 'xoaluc'],
  LuuTru: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'],
  Luat: ['tukhoa', 'nhom'],
  NhatKy: ['luc', 'loai', 'chitiet']
};
const DEFAULT_BANK_APPS = 'com.vnpay.vpbankonline';
const PROPS = PropertiesService.getScriptProperties();
const prop = k => PROPS.getProperty(k) || '';

// ---------- tiện ích ----------
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function randKey(n) {
  const b = Utilities.getUuid() + Utilities.getUuid();
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b + Date.now())).replace(/[^A-Za-z0-9]/g, '').slice(0, n || 32);
}
function nowIso() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function dayOf(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function fmt(v) { return Math.abs(Math.round(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
function safeEq(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function log(type, detail) {
  try { sheet(SH.LOG).appendRow([nowIso(), type, String(detail).slice(0, 1000)]); } catch (e) { }
}
function withLock(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(25000);
  try { return fn(); } finally { l.releaseLock(); }
}

// ---------- Sheet ----------
function ss() { return SpreadsheetApp.getActive(); }
function sheet(name) {
  let s = ss().getSheetByName(name);
  if (!s) { s = ss().insertSheet(name); s.appendRow(HDR[name]); s.setFrozenRows(1); }
  return s;
}
function readAll(name) {
  const s = sheet(name), n = s.getLastRow();
  if (n < 2) return [];
  const h = HDR[name];
  return s.getRange(2, 1, n - 1, h.length).getValues().map((r, i) => {
    const o = { _row: i + 2 }; h.forEach((k, j) => o[k] = r[j]); return o;
  });
}
function findRow(name, id) {
  const s = sheet(name), n = s.getLastRow();
  if (n < 2) return null;
  const ids = s.getRange(2, 1, n - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(id)) {
    const h = HDR[name], v = s.getRange(i + 2, 1, 1, h.length).getValues()[0];
    const o = { _row: i + 2 }; h.forEach((k, j) => o[k] = v[j]); return o;
  }
  return null;
}
// chuỗi bắt đầu bằng = + - @ sẽ bị Sheets hiểu là công thức (vd tiêu đề VPBank "- 70,000 đ"): thêm dấu nháy
function txt(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function setCells(name, row, obj) {
  const s = sheet(name), h = HDR[name];
  for (const k in obj) { const j = h.indexOf(k); if (j >= 0) s.getRange(row, j + 1).setValue(txt(obj[k])); }
}
// Ô ngày giờ: Sheets tự đổi chuỗi "2026-12-12T12:54:02" thành kiểu ngày theo MÚI GIỜ CỦA SHEET (có thể khác giờ VN).
// Đọc lại phải định dạng theo đúng múi giờ đó mới ra lại đúng chữ đã ghi; String(Date) sẽ ra "Sun Dec 13" và lệch ngày.
let SSTZ_ = '';
function sheetTz() { if (!SSTZ_) { try { SSTZ_ = ss().getSpreadsheetTimeZone() || TZ; } catch (e) { SSTZ_ = TZ; } } return SSTZ_; }
function stamp(v) { return Object.prototype.toString.call(v) === '[object Date]' ? Utilities.formatDate(v, sheetTz(), "yyyy-MM-dd'T'HH:mm:ss") : String(v == null ? '' : v); }
function normDay(v) { return stamp(v).slice(0, 10); }
const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s);
// Sửa một lần các khoản bị ghi ngày hỏng (vd "Sun Dec 13") khiến app không thấy: lấy ngày từ thông báo ngân hàng, không có thì ngày tạo
function repairDays() {
  if (prop('FIX_DAY')) return 0;
  let n = 0;
  readAll(SH.GD).forEach(r => {
    if (isDay(normDay(r.ngay))) return;
    const t = r.thongbao ? findRow(SH.TB, r.thongbao) : null, d = normDay(t ? t.luc : r.taoluc);
    if (!isDay(d)) return;
    setCells(SH.GD, r._row, { ngay: d }); sheet(SH.GD).getRange(r._row, 2).setNumberFormat('@'); n++;
  });
  if (n) log('sua-ngay', n + ' khoản');
  PROPS.setProperty('FIX_DAY', '1');
  return n;
}

// Luật riêng + bộ nhớ học, nạp vào lõi bóc tách
function loadBrain() {
  const rules = readAll(SH.LUAT).filter(r => r.tukhoa && r.nhom).map(r => [r.tukhoa, r.nhom]);
  ViCore.setCustomRules(rules);
  const L = {};
  for (const r of readAll(SH.HOC)) { if (!r.cum) continue; (L[r.cum] = L[r.cum] || {})[r.nhom] = +r.diem || 0; }
  return L;
}
function learn(note, cat) {
  if (!note || !ViCore.CAT[cat]) return;
  const add = ViCore.learnInto({}, note, cat, 1);
  const s = sheet(SH.HOC), rows = readAll(SH.HOC), idx = {};
  rows.forEach(r => idx[r.cum + '\u0001' + r.nhom] = r);
  const fresh = [];
  for (const k in add) for (const c in add[k]) {
    const r = idx[k + '\u0001' + c];
    if (r) s.getRange(r._row, 3).setValue((+r.diem || 0) + add[k][c] * 3); else fresh.push([k, c, add[k][c] * 3]);
  }
  if (fresh.length) s.getRange(s.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh.map(r => [txt(r[0]), r[1], r[2]]));
}

// ---------- giao dịch ----------
function addTx(items, source, ref) {
  const s = sheet(SH.GD), out = [];
  const rows = items.map(t => {
    const r = { id: t.id || uid(), ngay: t.d, sotien: t.a, nhom: t.c, ghichu: t.n || '', nguon: source, taoluc: nowIso(), ref: ref || '', thongbao: t.tb || '' };
    out.push(r); return HDR.GiaoDich.map(k => txt(r[k]));
  });
  if (rows.length) {
    const start = s.getLastRow() + 1;
    s.getRange(start, 2, rows.length, 1).setNumberFormat('@'); // định dạng chữ TRƯỚC khi ghi, để ngày không bị đổi kiểu
    s.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  }
  return out;
}
// Sửa một lần các ô chữ đã bị Sheets hiểu nhầm là công thức (#ERROR!): lấy lại chữ gốc từ công thức
function repairFormulas() {
  if (prop('FIX_F1')) return;
  [[SH.TB, ['tieude', 'noidung', 'msg']], [SH.GD, ['ghichu']]].forEach(([name, cols]) => {
    const s = sheet(name), n = s.getLastRow(); if (n < 2) return;
    cols.forEach(k => {
      const j = HDR[name].indexOf(k) + 1, rg = s.getRange(2, j, n - 1, 1), f = rg.getFormulas();
      if (!f.some(r => r[0])) return;
      const v = rg.getValues().map((r, i) => [f[i][0] ? "'" + String(f[i][0]).replace(/^=/, '') : r[0]]);
      rg.setValues(v);
    });
  });
  // khoản 0đ sinh ra khi ghi thông báo không đọc được số tiền: dời sang Xoa, trả thông báo về hàng chờ để đọc lại
  readAll(SH.GD).filter(r => r.nguon === 'bank' && !+r.sotien).reverse().forEach(r => {
    if (r.thongbao) { const t = findRow(SH.TB, r.thongbao); if (t) setCells(SH.TB, t._row, { trangthai: 'khongdoc', giaodich: '' }); }
    sheet('Xoa').appendRow(HDR.Xoa.map(k => txt(k === 'xoaluc' ? nowIso() : k === 'ngay' ? normDay(r.ngay) : r[k])));
    sheet(SH.GD).deleteRow(r._row);
  });
  PROPS.setProperty('FIX_F1', '1');
}
// Chuyển dữ liệu cũ sang bộ 9 nhóm chi; khoản thu, vay/nợ dời sang tab LuuTru (không mất, không vào báo cáo). Chạy một lần.
function migrateSpend() {
  if (prop('MIG_SPEND')) return { ok: true, skip: true };
  const s = sheet(SH.GD), n = s.getLastRow();
  let moved = 0;
  if (n > 1) {
    const w = HDR.GiaoDich.length, vals = s.getRange(2, 1, n - 1, w).getValues(), ci = HDR.GiaoDich.indexOf('nhom');
    const keep = [], arch = [];
    vals.forEach(r => { const c = ViCore.remap(String(r[ci])); if (c) { r[ci] = c; keep.push(r); } else arch.push(r); });
    if (arch.length) {
      const a = sheet('LuuTru');
      a.getRange(a.getLastRow() + 1, 1, arch.length, w).setValues(arch);
    }
    s.getRange(2, 1, n - 1, w).clearContent();
    if (keep.length) { s.getRange(2, 1, keep.length, w).setValues(keep); s.getRange(2, 2, keep.length, 1).setNumberFormat('@'); }
    if (arch.length) s.deleteRows(keep.length + 2, arch.length);
    moved = arch.length;
  }
  const h = sheet(SH.HOC), m = h.getLastRow();
  if (m > 1) {
    const agg = {};
    h.getRange(2, 1, m - 1, 3).getValues().forEach(([k, c, x]) => { const nc = ViCore.remap(String(c)); if (!k || !nc) return; const key = k + '\u0001' + nc; agg[key] = (agg[key] || 0) + (+x || 1); });
    const rows = Object.keys(agg).map(key => { const [k, c] = key.split('\u0001'); return [k, c, agg[key]]; });
    h.getRange(2, 1, m - 1, 3).clearContent();
    if (rows.length) h.getRange(2, 1, rows.length, 3).setValues(rows);
    if (m - 1 > rows.length) h.deleteRows(rows.length + 2, m - 1 - rows.length);
  }
  PROPS.setProperty('MIG_SPEND', '1');
  return { ok: true, moved };
}
function catKind(c) { const x = ViCore.CAT[c]; return x ? x.i : 0; }

// ---------- web: điểm vào ----------
function apiId() { const m = /\/s\/([^/]+)\/exec/.exec(ScriptApp.getService().getUrl() || ''); return m ? m[1] : ''; }
// Địa chỉ web app (GitHub Pages của repo). Người tự triển khai đặt thuộc tính tập lệnh WEB_URL = https://<tên GitHub>.github.io/so-tay/
// Thiếu WEB_URL thì dùng địa chỉ mặc định bên dưới (web của repo gốc, vẫn dùng được vì dữ liệu đi theo ?a= về Apps Script của chính bạn).
const DEFAULT_WEB_URL = 'https://nguyenduclong93.github.io/so-tay/';
function webUrl() { return (prop('WEB_URL') || DEFAULT_WEB_URL) + '?a=' + apiId(); }
// Mã cấu hình cho APK: địa chỉ + khoá gửi thông báo + khoá đọc sổ
function appConfigCode() { return Utilities.base64EncodeWebSafe(JSON.stringify({ u: ScriptApp.getService().getUrl(), k: prop('APP_KEY'), w: prop('WEB_KEY') })); }

function doGet(e) {
  if (!prop('OWNER_SET')) return HtmlService.createHtmlOutput(SETUP_HTML).setTitle('Cài đặt Sổ tay').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">Sổ tay đã cài đặt xong.</p>');
}

function doPost(e) {
  const body = (e && e.postData && e.postData.contents) || '';
  let b = {};
  try { b = JSON.parse(body); } catch (err) { return json({ ok: false }); }
  if (b.t === 'noti') {
    if (!prop('APP_KEY') || !safeEq(b.k, prop('APP_KEY'))) return json({ ok: false });
    try { return json(withLock(() => handleNoti(b))); } catch (err) { log('noti-loi', err.stack || err); return json({ ok: false }); }
  }
  return json(api(b));
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- trang cài đặt lần đầu: chỉ chạy được một lần ----------
const SETUP_HTML = `<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui,sans-serif;max-width:520px;margin:24px auto;padding:0 16px;color:#222}button{font:inherit;padding:12px;width:100%;background:#1a7f5a;color:#fff;border:0;border-radius:8px}#out{margin-top:16px;line-height:1.5}#qr{margin:12px auto;width:260px}a{color:#1a7f5a}code{word-break:break-all;font-size:12px;background:#f2f2f2;padding:6px;display:block}</style>
<h2>Cài đặt Sổ tay</h2><p>Bấm nút dưới để tạo khoá. Chỉ làm được một lần, sau đó trang này tự khoá.</p>
<button id="b">Tạo khoá kết nối</button><div id="out"></div>
<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
<script>document.getElementById('b').onclick=function(){var o=document.getElementById('out');this.disabled=true;o.textContent='Đang tạo...';google.script.run.withSuccessHandler(function(r){if(!r.ok){o.textContent=r.msg;return}
var link='sotay://connect?c='+r.code;var q='';try{var qr=qrcode(0,'M');qr.addData(link);qr.make();q=qr.createSvgTag({cellSize:5,margin:2})}catch(e){}
o.innerHTML='<b>1. Trên điện thoại:</b> dùng camera quét mã này, máy sẽ mở app Sổ tay và tự kết nối:<div id="qr">'+q+'</div>Không quét được thì sao chép mã dưới, mở app, bấm <i>Dán mã</i>:<code>'+r.code+'</code><p><b>2. Trên máy tính:</b> <a target="_blank" href="'+r.web+'">mở sổ trên trình duyệt</a>, rồi lưu vào dấu trang.</p><p>Đóng trang này khi xong. Mã chỉ hiện một lần.</p>'}).withFailureHandler(function(e){o.textContent='Lỗi: '+e.message}).setupApp()}</script>`;

function setupApp() {
  return withLock(() => {
    if (prop('OWNER_SET')) return { ok: false, msg: 'Đã cài rồi. Muốn tạo khoá mới thì xoá OWNER_SET trong Thuộc tính tập lệnh.' };
    PROPS.setProperties({ APP_KEY: randKey(40), WEB_KEY: randKey(40), OWNER_SET: '1' });
    if (!prop('BANK_APPS')) PROPS.setProperty('BANK_APPS', DEFAULT_BANK_APPS);
    if (!prop('ASK_AFTER_MIN')) PROPS.setProperty('ASK_AFTER_MIN', '30');
    Object.values(SH).forEach(sheet);
    migrateSpend();
    return { ok: true, code: appConfigCode(), web: webUrl() + '#k=' + prop('WEB_KEY') };
  });
}
