// Chạy thử toàn bộ Apps Script trên máy, với Google giả lập. node tests/run.js
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const code = fs.readFileSync(__dirname + '/../dist/Code.gs', 'utf8');

// ---- Google giả lập ----
const sheets = {}; const props = {}; const cache = {}; const sent = []; const triggers = [];
let msgId = 100;
function mkSheet(name) {
  const rows = [];
  const s = {
    rows,
    appendRow(r) { rows.push(r.slice()); },
    setFrozenRows() { },
    getLastRow() { return rows.length; },
    getRange(r, c, nr = 1, nc = 1) {
      return {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] ?? '')); } return out; },
        setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, j) => rows[r - 1 + i][c - 1 + j] = x); }); },
        setValue(x) { rows[r - 1] = rows[r - 1] || []; rows[r - 1][c - 1] = x; },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (rows[r - 1 + i]) rows[r - 1 + i][c - 1 + j] = ''; },
        setNumberFormat() { }
      };
    },
    deleteRow(r) { rows.splice(r - 1, 1); }
  };
  return s;
}
const fmtDate = (d, tz, f) => {
  const t = new Date(d.getTime() + 7 * 3600e3), p = n => String(n).padStart(2, '0');
  return f.replace("yyyy", t.getUTCFullYear()).replace("MM", p(t.getUTCMonth() + 1)).replace("dd", p(t.getUTCDate())).replace("'T'", 'T').replace("HH", p(t.getUTCHours())).replace("mm", p(t.getUTCMinutes())).replace("ss", p(t.getUTCSeconds())).replace(/^H$/, String(t.getUTCHours()));
};
const ctx = {
  console,
  SpreadsheetApp: { getActive: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => props[k] = v, setProperties: o => Object.assign(props, o), deleteProperty: k => delete props[k] }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => cache[k] = v }) },
  LockService: { getScriptLock: () => ({ waitLock() { }, releaseLock() { } }) },
  Utilities: {
    getUuid: () => crypto.randomUUID(),
    DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' },
    computeDigest: (a, s) => [...crypto.createHash(a).update(s).digest()].map(b => b > 127 ? b - 256 : b),
    base64EncodeWebSafe: x => Buffer.from(Array.isArray(x) ? x.map(b => b & 255) : x).toString('base64url'),
    base64Encode: x => Buffer.from(Array.isArray(x) ? x.map(b => b & 255) : x).toString('base64'),
    formatDate: fmtDate,
    parseDate: (s) => new Date(s + '+07:00'),
    newBlob: s => ({ getBytes: () => [...Buffer.from(s)].map(b => b > 127 ? b - 256 : b) }),
    computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', Buffer.from(k.map(b => b & 255))).update(Buffer.from(v.map(b => b & 255))).digest()].map(b => b > 127 ? b - 256 : b),
    sleep() { }
  },
  UrlFetchApp: {
    fetch(url, opt) {
      const m = /bot([^/]+)\/(\w+)/.exec(url), method = m[2], body = opt && opt.payload ? JSON.parse(opt.payload) : {};
      let res = { ok: true, result: true };
      if (method === 'getMe') res = m[1].startsWith('123456') ? { ok: true, result: { username: 'sotay_test_bot' } } : { ok: false };
      if (method === 'sendMessage') { res = { ok: true, result: { message_id: ++msgId } }; }
      sent.push({ method, body });
      return { getContentText: () => JSON.stringify(res) };
    }
  },
  ScriptApp: {
    getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/AKfyTEST/exec' }),
    getProjectTriggers: () => triggers,
    newTrigger: h => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => triggers.push({ getHandlerFunction: () => h }) }) }) })
  },
  HtmlService: { createHtmlOutput: s => ({ html: s, setTitle() { return this; }, addMetaTag() { return this; } }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ text: s, setMimeType() { return this; } }) },
  Logger: { log: console.log }
};
vm.createContext(ctx);
vm.runInContext(code, ctx);
const G = (expr) => vm.runInContext(expr, ctx);
const post = (params, body) => G('doPost')({ parameter: params, postData: { contents: JSON.stringify(body) } });
const lastSend = () => sent.filter(s => s.method === 'sendMessage').slice(-1)[0];
let upd = 1;
const tgMsg = (text, from = 42, extra = {}) => post({ k: props.TG_KEY }, { update_id: upd++, message: Object.assign({ message_id: upd + 500, from: { id: from }, chat: { id: from, type: 'private' }, text }, extra) });
const tgBtn = (data, mid = 1) => post({ k: props.TG_KEY }, { update_id: upd++, callback_query: { id: 'q' + upd, from: { id: 42 }, data, message: { message_id: mid, chat: { id: 42 }, text: 'x' } } });
const rows = n => sheets[n].rows.slice(1);

// 1. trang cài đặt khi chưa có chủ
assert(G('doGet')({ parameter: {} }).html.includes('Cài đặt Sổ tay'));
assert.equal(G('setupBot')('bad').ok, false);
const st = G('setupBot')('123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
assert(st.ok, JSON.stringify(st)); assert(st.link.includes('?start='));
assert(sent.some(s => s.method === 'setWebhook' && s.body.url.includes('?k=' + props.TG_KEY)));
assert.equal(triggers.length, 1);

// 2. người lạ và mã sai không nhận được quyền chủ
tgMsg('/start sai'); assert(!props.OWNER_ID);
post({ k: 'sai' }, { update_id: 999, message: { message_id: 1, from: { id: 7 }, chat: { id: 7, type: 'private' }, text: '/start ' + props.CLAIM } });
assert(!props.OWNER_ID, 'webhook sai khoá không được xử lý');
tgMsg('/start ' + props.CLAIM); assert.equal(props.OWNER_ID, '42'); assert(!props.CLAIM);
assert.equal(G('setupBot')('123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA').ok, false, 'không cài lại khi đã có chủ');
const n0 = sent.length; tgMsg('ăn trưa 45k', 7); assert.equal(sent.length, n0, 'người lạ bị bỏ qua');

// 3. nhập chi tiêu
tgMsg('ăn trưa 45k và gửi xe 5k');
let g = rows('GiaoDich'); assert.equal(g.length, 2); assert.equal(g[0][2], -45000); assert.equal(g[0][3], 'Ăn uống');
assert(lastSend().body.text.includes('45.000đ'));
// gửi lặp cùng update_id thì không ghi đôi
upd--; tgMsg('ăn trưa 45k và gửi xe 5k'); assert.equal(rows('GiaoDich').length, 2);

// 4. đổi nhóm bằng nút, bot nhớ
const id0 = g[0][0];
tgBtn('c|' + id0 + '|' + G('CAT_NAMES()').indexOf('Công việc'));
assert.equal(rows('GiaoDich')[0][3], 'Công việc');
assert(rows('Hoc').some(r => r[0] === 'ăn trưa' && r[1] === 'Công việc'));

// 5. thông báo ngân hàng
const appKey = props.APP_KEY;
assert.equal(JSON.parse(post({}, { t: 'noti', k: 'sai', app: 'com.vnpay.vpbankonline', text: 'x' }).text).ok, false);
const bad = JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', title: 'VPBank', text: 'Ma OTP cua Quy khach la 123456' }).text);
assert.equal(bad.skip, 'otp'); assert.equal((sheets.ThongBao.rows.length), 1);
// khớp với khoản đã nhập tay (gửi xe 5k)
let r = JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', title: 'VPBank', text: 'TK 123456789 -5,000 VND luc 11/12 12:01. SD: 1,000,000 VND. ND: GUI XE' }).text);
assert.equal(r.status, 'moi'); assert.equal(rows('ThongBao')[0][7], 'khop');
// không khớp: chờ rồi hỏi
r = JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', ts: Date.now() - 40 * 60000, title: 'VPBank', text: 'TK 123456789 -120,000 VND. SD: 880,000 VND. ND: THANH TOAN QR HIGHLANDS COFFEE' }).text);
assert.equal(rows('ThongBao')[1][7], 'moi');
// tài khoản công việc bị bỏ
props.WORK_ACCT = '999988887777';
r = JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', title: 'VPBank', text: 'TK 999988887777 -2,000,000 VND. ND: chi phi' }).text);
assert.equal(r.status, 'congviec');
// tiền vào mặc định không hỏi
r = JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', title: 'VPBank', text: 'TK 123456789 +3,000,000 VND. ND: luong' }).text);
assert.equal(r.status, 'tienvao');
// app khác bị bỏ
r = JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.zing.zalo', text: '-5,000 VND' }).text); assert.equal(r.skip, 'app');

// hỏi (giả lập 10h sáng)
const realNow = Date.now; Date.now = () => new Date('2026-12-11T03:00:00Z').getTime() + 3600e3 * 24 * 0;
const RealDate = Date;
ctx.Utilities.formatDate = (d, tz, f) => f === 'H' ? '10' : fmtDate(d, tz, f);
Date.now = realNow;
G('askPending')();
const ask = lastSend(); assert(ask.body.text.includes('120.000đ'), ask.body.text); assert(ask.body.text.includes('HIGHLANDS'));
const tbRow = rows('ThongBao')[1]; assert.equal(tbRow[7], 'dahoi');
// gợi ý nhóm từ nội dung: Highlands -> Ăn uống
assert(JSON.stringify(ask.body.reply_markup).includes('Ăn uống'));
// anh trả lời tin hỏi
tgMsg('cafe với khách', 42, { reply_to_message: { message_id: tbRow[9] } });
const last = rows('GiaoDich').slice(-1)[0];
assert.equal(last[2], -120000); assert.equal(last[5], 'bank'); assert.equal(rows('ThongBao')[1][7], 'khop');

// 6. nhập tay SAU khi đã có thông báo -> tự khớp, sửa tin hỏi
post({}, { t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', title: 'VPBank', text: 'TK 123456789 -77,000 VND. ND: GRAB' });
tgMsg('grab 77k');
assert.equal(rows('ThongBao').slice(-1)[0][7], 'khop');

// 7. API web
assert.equal(G('api')({ act: 'list' }).ok, false);
assert.equal(G('api')({ act: 'list', key: props.WEB_KEY }).ok, true);
assert(G('api')({ act: 'list', key: props.WEB_KEY }).rows.length >= 4);
// initData hợp lệ từ Telegram
function initData(uid, token) {
  const data = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'AAA', user: JSON.stringify({ id: uid, first_name: 'L' }) };
  const check = Object.keys(data).sort().map(k => k + '=' + data[k]).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = crypto.createHmac('sha256', secret).update(check).digest('hex');
  return Object.entries(Object.assign(data, { hash })).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
}
assert.equal(G('api')({ act: 'meta', init: initData(42, props.TG_TOKEN) }).ok, true);
assert.equal(G('api')({ act: 'meta', init: initData(7, props.TG_TOKEN) }).ok, false, 'user khác');
assert.equal(G('api')({ act: 'meta', init: initData(42, '999:fake') }).ok, false, 'chữ ký sai');
const add = G('api')({ act: 'add', key: props.WEB_KEY, items: [{ d: '2026-12-10', a: -30000, c: 'Ăn uống', n: 'phở' }, { d: 'bad', a: 1, c: 'X' }] });
assert.equal(add.rows.length, 1);
assert.equal(G('api')({ act: 'update', key: props.WEB_KEY, id: add.rows[0].id, c: 'Others' }).ok, true);
assert.equal(rows('GiaoDich').slice(-1)[0][3], 'Others');
G('api')({ act: 'setRules', key: props.WEB_KEY, rules: [['pickleball', 'Giải trí & Thể thao']] });
tgMsg('pickleball 200k'); assert.equal(rows('GiaoDich').slice(-1)[0][3], 'Giải trí & Thể thao');
assert(G('api')({ act: 'delete', key: props.WEB_KEY, id: add.rows[0].id }).ok);

// 8. báo cáo
tgMsg('/thang'); assert(lastSend().body.text.includes('Tháng'));
tgMsg('/app'); assert(JSON.stringify(lastSend().body).includes('web_app'));

// 9. bóc tách nhiều mẫu thông báo
const P = G('parseBank');
const cases = [
  ['VPBank', 'TK 1234xxx789 -150,000VND luc 10:22 11/12/2026. SD: 2,350,000VND. ND: MBVCB.123 chuyen tien', -150000, 'MBVCB.123 chuyen tien'],
  ['Biến động số dư', 'Tài khoản 123456789 vừa giảm 2.500.000 VND vào 11/12/2026 09:00. Số dư 10.000.000 VND. Nội dung: Thanh toan hoa don dien', -2500000, 'Thanh toan hoa don dien'],
  ['VPBank NEO', 'Tài khoản 123456789 vừa tăng 5.000.000 VND. Nội dung: NGUYEN VAN A chuyen khoan', 5000000, 'NGUYEN VAN A chuyen khoan'],
  ['', 'Ghi nợ 89.000 VND tại SHOPEEPAY lúc 20:10', -89000, '']
];
for (const [t, x, amt, nd] of cases) { const p = P(t, x); assert(p, x); assert.equal(p.amt, amt, x); if (nd) assert.equal(p.nd, nd, x); }
console.log('TẤT CẢ ĐỀU QUA: ' + rows('GiaoDich').length + ' giao dịch, ' + rows('ThongBao').length + ' thông báo, ' + sent.length + ' lời gọi Telegram');
module.exports = { G, props, post, ctx, sheets };
