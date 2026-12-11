// ===== Sổ tay: bộ não chạy trên Google Apps Script, gắn với Google Sheet của anh =====
// Không gọi AI. Mọi khoá bí mật nằm trong Script Properties, không nằm trong code.

const TZ = 'Asia/Ho_Chi_Minh';
const SH = { GD: 'GiaoDich', TB: 'ThongBao', HOC: 'Hoc', LUAT: 'Luat', LOG: 'NhatKy' };
const HDR = {
  GiaoDich: ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'],
  ThongBao: ['id', 'luc', 'app', 'tieude', 'noidung', 'sotien', 'taikhoan', 'trangthai', 'giaodich', 'msg'],
  Hoc: ['cum', 'nhom', 'diem'],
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
function setCells(name, row, obj) {
  const s = sheet(name), h = HDR[name];
  for (const k in obj) { const j = h.indexOf(k); if (j >= 0) s.getRange(row, j + 1).setValue(obj[k]); }
}
function normDay(v) { return v instanceof Date ? dayOf(v) : String(v).slice(0, 10); }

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
  if (fresh.length) s.getRange(s.getLastRow() + 1, 1, fresh.length, 3).setValues(fresh);
}

// ---------- giao dịch ----------
function addTx(items, source, ref) {
  const s = sheet(SH.GD), out = [];
  const rows = items.map(t => {
    const r = { id: uid(), ngay: t.d, sotien: t.a, nhom: t.c, ghichu: t.n || '', nguon: source, taoluc: nowIso(), ref: ref || '', thongbao: t.tb || '' };
    out.push(r); return HDR.GiaoDich.map(k => r[k]);
  });
  if (rows.length) {
    const start = s.getLastRow() + 1;
    s.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
    s.getRange(start, 2, rows.length, 1).setNumberFormat('@');
  }
  return out;
}
function catKind(c) { const x = ViCore.CAT[c]; return x ? x.i : 0; }

// ---------- web: điểm vào ----------
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!prop('OWNER_ID')) return HtmlService.createHtmlOutput(SETUP_HTML).setTitle('Cài đặt Sổ tay').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">Sổ tay đã cài đặt xong. Mở bot Telegram để dùng.</p>');
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  const body = (e && e.postData && e.postData.contents) || '';
  // Telegram gọi vào kèm ?k=TG_KEY. Trả HtmlOutput (không phải ContentService) để tránh lỗi 302 khiến Telegram gửi lặp.
  if (p.k && prop('TG_KEY') && safeEq(p.k, prop('TG_KEY'))) {
    try { handleUpdate(JSON.parse(body)); } catch (err) { log('tg-loi', err.stack || err); }
    return HtmlService.createHtmlOutput('ok');
  }
  let b = {};
  try { b = JSON.parse(body); } catch (err) { return json({ ok: false }); }
  if (b.t === 'noti') {
    if (!prop('APP_KEY') || !safeEq(b.k, prop('APP_KEY'))) return json({ ok: false });
    try { return json(withLock(() => handleNoti(b))); } catch (err) { log('noti-loi', err.stack || err); return json({ ok: false }); }
  }
  return json(api(b, p));
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- trang cài đặt lần đầu (chỉ dùng được khi chưa có chủ) ----------
const SETUP_HTML = `<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui,sans-serif;max-width:520px;margin:24px auto;padding:0 16px;color:#222}input,button{font:inherit;padding:10px;width:100%;box-sizing:border-box;margin:6px 0}button{background:#1a7f5a;color:#fff;border:0;border-radius:8px}#out{margin-top:16px;line-height:1.5}a.big{display:block;text-align:center;background:#2a8bd8;color:#fff;padding:14px;border-radius:8px;text-decoration:none;margin-top:8px}</style>
<h2>Cài đặt Sổ tay</h2><p>Dán token bot lấy từ BotFather vào đây. Token chỉ lưu trong Apps Script của anh.</p>
<input id="t" placeholder="1234567890:AA..." autocomplete="off"><button id="b">Kết nối bot</button><div id="out"></div>
<script>document.getElementById('b').onclick=function(){var o=document.getElementById('out');o.textContent='Đang kết nối...';google.script.run.withSuccessHandler(function(r){if(!r.ok){o.textContent=r.msg;return}o.innerHTML='Xong. Bấm nút dưới để mở bot và nhận quyền chủ (chỉ dùng được một lần):<a class="big" target="_blank" href="'+r.link+'">Mở @'+r.bot+'</a>'}).withFailureHandler(function(e){o.textContent='Lỗi: '+e.message}).setupBot(document.getElementById('t').value.trim())}</script>`;

function setupBot(token) {
  if (prop('OWNER_ID')) return { ok: false, msg: 'Đã có chủ, không cài lại được từ đây.' };
  if (!/^\d{6,12}:[A-Za-z0-9_-]{30,}$/.test(token || '')) return { ok: false, msg: 'Token không đúng dạng.' };
  const me = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/getMe', { muteHttpExceptions: true }).getContentText());
  if (!me.ok) return { ok: false, msg: 'Telegram không nhận token này.' };
  const tgKey = randKey(40), claim = randKey(24);
  PROPS.setProperties({ TG_TOKEN: token, TG_KEY: tgKey, CLAIM: claim, BOT_USER: me.result.username });
  if (!prop('APP_KEY')) PROPS.setProperty('APP_KEY', randKey(40));
  if (!prop('WEB_KEY')) PROPS.setProperty('WEB_KEY', randKey(40));
  if (!prop('BANK_APPS')) PROPS.setProperty('BANK_APPS', DEFAULT_BANK_APPS);
  if (!prop('ASK_AFTER_MIN')) PROPS.setProperty('ASK_AFTER_MIN', '30');
  Object.values(SH).forEach(sheet);
  const url = ScriptApp.getService().getUrl();
  const r = tg('setWebhook', { url: url + '?k=' + tgKey, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true, max_connections: 1 });
  if (!r.ok) return { ok: false, msg: 'Không đặt được webhook: ' + r.description };
  ensureTrigger();
  return { ok: true, bot: me.result.username, link: 'https://t.me/' + me.result.username + '?start=' + claim };
}
function ensureTrigger() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'askPending'))
    ScriptApp.newTrigger('askPending').timeBased().everyMinutes(10).create();
}
// Chạy tay trong trình soạn thảo nếu cần đặt lại webhook sau khi Deploy phiên bản mới
function resetWebhook() {
  const url = ScriptApp.getService().getUrl();
  Logger.log(JSON.stringify(tg('setWebhook', { url: url + '?k=' + prop('TG_KEY'), allowed_updates: ['message', 'callback_query'], max_connections: 1 })));
}
