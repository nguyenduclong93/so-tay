// Chạy thử toàn bộ Apps Script trên máy, với Google giả lập. node tests/run.js
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const code = fs.readFileSync(__dirname + '/../dist/Code.gs', 'utf8');

// ---- Google giả lập ----
const sheets = {}; const props = {}; const cache = {}; const sent = []; const triggers = [];
let msgId = 100;
const fbGot = []; let fbDown = false;
// giống Sheets: chuỗi bắt đầu bằng = + - @ thành công thức lỗi, dấu nháy đầu bị ẩn
// giống Sheets: chuỗi dạng ngày/giờ bị đổi thành kiểu ngày theo múi giờ CỦA SHEET (ở đây cố ý để New York, khác giờ VN),
// trừ cột đã định dạng chữ (@)
const SHEET_TZ = 'America/New_York', TZOFF = { 'America/New_York': -5, 'Asia/Ho_Chi_Minh': 7 };
const isStamp = x => /^\d{4}-\d\d-\d\d(T\d\d:\d\d:\d\d)?$/.test(x);
const cell = (x, text) => (typeof x !== 'string' ? x : x[0] === "'" ? x.slice(1) : /^[=+\-@]/.test(x) ? '#ERROR!' : !text && isStamp(x) ? new Date((x.length === 10 ? x + 'T00:00:00' : x) + '-05:00') : x);
function mkSheet(name) {
  const rows = [], textCols = new Set();
  const s = {
    rows,
    appendRow(r) { rows.push(r.map((x, j) => cell(x, textCols.has(j + 1)))); },
    setFrozenRows() { },
    getLastRow() { return rows.length; },
    getRange(r, c, nr = 1, nc = 1) {
      return {
        getValues() { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; out.push(Array.from({ length: nc }, (_, j) => row[c - 1 + j] ?? '')); } return out; },
        setValues(v) { v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, j) => rows[r - 1 + i][c - 1 + j] = cell(x, textCols.has(c + j))); }); },
        getFormulas() { const out = []; for (let i = 0; i < nr; i++) out.push(Array.from({ length: nc }, () => '')); return out; },
        setValue(x) { rows[r - 1] = rows[r - 1] || []; rows[r - 1][c - 1] = cell(x, textCols.has(c)); },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (rows[r - 1 + i]) rows[r - 1 + i][c - 1 + j] = ''; },
        setNumberFormat(f) { if (f === '@') for (let j = 0; j < nc; j++) textCols.add(c + j); }
      };
    },
    deleteRow(r) { rows.splice(r - 1, 1); },
    deleteRows(r, n) { rows.splice(r - 1, n); }
  };
  return s;
}
const fmtDate = (d, tz, f) => {
  const t = new Date(d.getTime() + (TZOFF[tz] ?? 7) * 3600e3), p = n => String(n).padStart(2, '0');
  return f.replace("yyyy", t.getUTCFullYear()).replace("MM", p(t.getUTCMonth() + 1)).replace("dd", p(t.getUTCDate())).replace("'T'", 'T').replace("HH", p(t.getUTCHours())).replace("mm", p(t.getUTCMinutes())).replace("ss", p(t.getUTCSeconds())).replace(/^H$/, String(t.getUTCHours()));
};
const ctx = {
  console,
  SpreadsheetApp: { getActive: () => ({ getSpreadsheetTimeZone: () => SHEET_TZ, getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)) }) },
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
      if (url.startsWith('https://fb.test/')) {
        const body = JSON.parse(opt.payload); fbGot.push(body);
        const code = fbDown ? 500 : 200, txt = fbDown ? 'loi' : JSON.stringify({ ok: body.k === 'fbkey', nhan: body.rows.length });
        return { getResponseCode: () => code, getContentText: () => txt };
      }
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

// 0. dữ liệu cũ (Money Lover, bộ 18 nhóm + thu/vay) có sẵn trước khi cài
const H = ['id', 'ngay', 'sotien', 'nhom', 'ghichu', 'nguon', 'taoluc', 'ref', 'thongbao'];
sheets.GiaoDich = mkSheet('GiaoDich'); sheets.GiaoDich.rows.push(H,
  ['o1', '2025-01-02', -50000, 'Vợ / Người yêu', 'hoa', 'ml', '', '', ''],
  ['o2', '2025-01-03', 30000000, 'Lương', '', 'ml', '', '', ''],
  ['o3', '2025-01-04', -5000000, 'Cho vay', 'bạn', 'ml', '', '', ''],
  ['o4', '2025-01-05', -90000, 'Phí & Phạt', 'phạt đi muộn', 'ml', '', '', ''],
  ['o5', '2025-01-06', -20000000, 'Others', '', 'ml', '', '', '']);
sheets.Hoc = mkSheet('Hoc'); sheets.Hoc.rows.push(['cum', 'nhom', 'diem'], ['hoa', 'Vợ / Người yêu', 3], ['hoa', 'Gia đình', 2], ['luong', 'Lương', 5]);

// 1. cài đặt một lần
assert(G('doGet')({ parameter: {} }).html.includes('Cài đặt Sổ tay'));
const st = G('setupApp')();
// dữ liệu cũ đã gộp sang 9 nhóm chi; thu và vay/nợ dời sang LuuTru
assert.deepEqual(rows('GiaoDich').map(r => r[3]), ['Gia đình', 'Hoá đơn & Công việc', 'Others']);
assert.deepEqual(rows('LuuTru').map(r => r[0]), ['o2', 'o3']);
assert.deepEqual(rows('Hoc'), [['hoa', 'Gia đình', 5]]);
sheets.GiaoDich.rows.length = 1; sheets.Hoc.rows.length = 1;
assert(st.ok); assert(st.web.includes('?a=AKfyTEST#k=' + props.WEB_KEY));
const cfg = JSON.parse(Buffer.from(st.code, 'base64url').toString());
assert.equal(cfg.k, props.APP_KEY); assert.equal(cfg.w, props.WEB_KEY); assert(cfg.u.endsWith('/exec'));
assert.equal(G('setupApp')().ok, false, 'không cài lại được');
assert(!G('doGet')({ parameter: {} }).html.includes('Tạo khoá'), 'trang cài đặt tự khoá');
const K = props.WEB_KEY, api = b => JSON.parse(post({}, b).text);

// 2. khoá sai bị chặn
assert.equal(api({ act: 'boot' }).ok, false);
assert.equal(api({ act: 'list' }).ok, false);
assert.equal(api({ act: 'list', key: 'sai' + K.slice(3) }).ok, false);
assert.equal(api({ act: 'list', key: K }).ok, true);

// 3. ghi nhanh từ app: bóc tách rồi lưu
const items = api({ act: 'parse', key: K, text: 'ăn trưa 45k và gửi xe 5k' }).items;
assert.equal(items.length, 2);
let add = api({ act: 'add', key: K, items });
assert.equal(add.rows.length, 2); assert.equal(rows('GiaoDich')[0][2], -45000); assert.equal(rows('GiaoDich')[0][3], 'Ăn uống');
// sửa nhóm thì nhớ
assert(api({ act: 'update', key: K, id: add.rows[0].id, c: 'Hoá đơn & Công việc' }).ok);
assert.equal(rows('GiaoDich')[0][3], 'Hoá đơn & Công việc');
assert(rows('Hoc').some(r => r[0] === 'ăn trưa' && r[1] === 'Hoá đơn & Công việc'));

// 4. thông báo ngân hàng
const appKey = props.APP_KEY, noti = o => JSON.parse(post({}, Object.assign({ t: 'noti', k: appKey, app: 'com.vnpay.vpbankonline', title: 'VPBank' }, o)).text);
assert.equal(JSON.parse(post({}, { t: 'noti', k: 'sai', app: 'com.vnpay.vpbankonline', text: 'x' }).text).ok, false);
assert.equal(noti({ text: 'Ma OTP cua Quy khach la 123456' }).skip, 'otp'); assert.equal(sheets.ThongBao.rows.length, 1);
assert.equal(noti({ text: 'TK 123456789 -5,000 VND luc 11/12 12:01. SD: 1,000,000 VND. ND: GUI XE' }).status, 'moi');
assert.equal(rows('ThongBao')[0][7], 'khop', 'khớp với khoản gửi xe đã nhập');
noti({ ts: Date.now() - 40 * 60000, text: 'TK 123456789 -120,000 VND. SD: 880,000 VND. ND: THANH TOAN QR HIGHLANDS COFFEE' });
props.WORK_ACCT = '999988887777';
assert.equal(noti({ text: 'TK 999988887777 -2,000,000 VND. ND: chi phi' }).status, 'congviec');
assert.equal(noti({ text: 'TK 123456789 +3,000,000 VND. ND: luong' }).status, 'tienvao');
assert.equal(JSON.parse(post({}, { t: 'noti', k: appKey, app: 'com.zing.zalo', text: '-5,000 VND' }).text).skip, 'app');
// trùng y hệt trong 10 phút thì bỏ
assert.equal(noti({ text: 'TK 999988887777 -2,000,000 VND. ND: chi phi' }).skip, 'dup');

// 5. app hỏi khoản chờ, anh trả lời bằng một câu
const pend = api({ act: 'pending', key: K });
assert.equal(pend.rows.length, 1); assert.equal(pend.rows[0].a, -120000); assert(pend.rows[0].nd.includes('HIGHLANDS')); assert.equal(pend.askAfter, 30);
const rt = api({ act: 'resolveText', key: K, id: pend.rows[0].id, text: 'cafe với khách' });
assert(rt.ok); assert.equal(rt.row.a, -120000); assert.equal(rt.row.b, 1);
assert.equal(api({ act: 'resolveText', key: K, id: pend.rows[0].id, text: 'x' }).ok, false, 'không ghi hai lần');
assert.equal(api({ act: 'pending', key: K }).rows.length, 0);

{ const bt = api({ act: 'boot', key: K, from: '2026-12-01', to: '2026-12-31' });
  assert(bt.ok && bt.meta.cats && Array.isArray(bt.list.rows) && Array.isArray(bt.pending.rows)); }
// 6. nhập tay SAU thông báo -> tự khớp
noti({ text: 'TK 123456789 -77,000 VND. ND: GRAB' });
add = api({ act: 'add', key: K, items: api({ act: 'parse', key: K, text: 'grab 77k' }).items });
assert.equal(rows('ThongBao').slice(-1)[0][7], 'khop');
// bỏ qua / không tính
noti({ text: 'TK 123456789 -1,000,000 VND. ND: CK cho ban' });
const p2 = api({ act: 'pending', key: K }).rows[0];
assert(api({ act: 'resolve', key: K, id: p2.id, skip: 'x' }).ok); assert.equal(rows('ThongBao').slice(-1)[0][7], 'khongtinh');
assert.equal(api({ act: 'resolve', key: K, id: p2.id, c: 'Ăn uống' }).ok, false, 'khoản đã xử lý không ghi lại');
// xác nhận ngay trên thông báo: nút "Ghi <nhóm đoán>", sổ nhớ tên cửa hàng cho lần sau
noti({ text: 'TK 123456789 -86,000 VND. ND: THANH TOAN QR PHUC LONG' });
const p3 = api({ act: 'pending', key: K }).rows[0];
assert.equal(p3.g, '', 'chưa biết cửa hàng thì không đoán bừa (Others là nhóm riêng)');
const r3 = api({ act: 'resolve', key: K, id: p3.id, c: 'Ăn uống' });
assert(r3.ok); assert.equal(r3.row.a, -86000); assert.equal(r3.row.c, 'Ăn uống');
noti({ text: 'TK 123456789 -55,000 VND. ND: THANH TOAN QR PHUC LONG' });
assert.equal(api({ act: 'pending', key: K }).rows[0].g, 'Ăn uống', 'lần sau tự đoán đúng');
api({ act: 'resolve', key: K, id: api({ act: 'pending', key: K }).rows[0].id, skip: 's' });
// khoản không rõ nhóm: không ghi bừa, trả lại để app hỏi
const unk = api({ act: 'add', key: K, items: [{ d: '2026-12-11', a: -70000, c: '', n: 'linh tinh' }] });
assert.equal(unk.ok, false); assert.equal(unk.err, 'cat');
// VPBank NEO: số tiền ở tiêu đề, thân chỉ có tài khoản / số dư / nội dung
const savedP = props.PERSONAL_ACCT, savedW = props.WORK_ACCT; props.PERSONAL_ACCT = '123456789, 9942'; props.WORK_ACCT = '5555';
const neo = noti({ title: '- 70,000 đ', text: 'Tài khoản: ****42\nSố dư: 12,345,678 đ\nNGUYEN VAN A chuyen tien' });
assert.equal(neo.status, 'moi');
const pn = api({ act: 'pending', key: K }).rows.find(r => r.a === -70000);
assert(pn); assert.equal(pn.nd, 'NGUYEN VAN A chuyen tien');
api({ act: 'resolve', key: K, id: pn.id, skip: 's' }); props.PERSONAL_ACCT = savedP; props.WORK_ACCT = savedW;
// gộp: nhiều khoản cùng số tiền thì chọn khoản nhập gần giờ thông báo nhất
{ const tb = { luc: '2026-12-11T22:15:10' };
  const a = { ngay: '2026-12-11', taoluc: '2026-12-11T12:00:00' }, b = { ngay: '2026-12-11', taoluc: '2026-12-11T22:20:00' }, c = { ngay: '2026-12-10', taoluc: '2026-12-11T22:16:00' };
  assert.equal(G('nearest')([a, b, c], x => G('gapMs')(x, tb)), b); }
assert.equal(G('parseBank')('', 'Tài khoản: ****42\nSố dư: 12,345,678 đ\nabc'), null, 'không lấy số dư làm số tiền');
// tiêu đề là số tiền dưới 1.000 đ, thân có nguyên số tài khoản: không lấy nhầm số tài khoản làm số tiền
assert.equal(G('parseBank')('+ 321 ₫', 'Tài khoản: 31****31\nSố dư: 1,000,321 ₫\nNhan lai tu tai khoan 31413131-20260131').amt, 321);
assert.equal(G('parseBank')('- 500 đ', 'Tài khoản: ****42\nSố dư: 999,500 đ\nThanh toan phi 12345678').amt, -500);

// 7. luật riêng, xoá, dữ liệu xấu bị lọc
const bad = api({ act: 'add', key: K, items: [{ d: '2026-12-10', a: -30000, c: 'Ăn uống', n: 'phở' }, { d: 'bad', a: 1, c: 'X' }] });
assert.equal(bad.rows.length, 1);
api({ act: 'setRules', key: K, rules: [['pickleball', 'Giải trí & Du lịch']] });
assert.equal(api({ act: 'parse', key: K, text: 'pickleball 200k' }).items[0].c, 'Giải trí & Du lịch');
assert(api({ act: 'delete', key: K, id: bad.rows[0].id }).ok);
// thông báo không đọc được số tiền: chọn nhóm suông không ghi khoản 0đ; nói kèm số tiền thì ghi được
{ noti({ title: 'VPBank', text: 'Tài khoản: ****42 giao dịch mới' });
  const k = api({ act: 'pending', key: K }).rows.find(r => r.st === 'khongdoc');
  assert(k); const z = api({ act: 'resolve', key: K, id: k.id, c: 'Others' });
  assert.equal(z.ok, false); assert.equal(z.err, 'amt');
  assert(!rows('GiaoDich').some(r => r[5] === 'bank' && !+r[2]), 'không có khoản 0đ');
  const y = api({ act: 'resolveText', key: K, id: k.id, text: 'others 5 triệu' });
  assert(y.ok); assert.equal(y.row.a, -5000000); assert.equal(y.row.c, 'Others'); }
// xoá nhầm thì hoàn tác được, giữ id cũ
assert(rows('Xoa').some(r => r[0] === bad.rows[0].id));
const rs = api({ act: 'restore', key: K, id: bad.rows[0].id });
assert(rs.ok); assert.equal(rs.row.id, bad.rows[0].id); assert.equal(rs.row.a, -30000);
assert(!rows('Xoa').some(r => r[0] === bad.rows[0].id));
assert(api({ act: 'delete', key: K, id: bad.rows[0].id }).ok);
// web tự tạo id; gửi lại cùng id không ghi đôi
const n0 = rows('GiaoDich').length;
const w1 = api({ act: 'add', key: K, items: [{ id: 'webABC123', d: '2026-12-12', a: -180000, c: 'Gia đình', n: '- tiền chợ' }] });
const w2 = api({ act: 'add', key: K, items: [{ id: 'webABC123', d: '2026-12-12', a: -180000, c: 'Gia đình', n: '- tiền chợ' }] });
assert.equal(w1.rows[0].id, 'webABC123'); assert.equal(w2.rows[0].id, 'webABC123'); assert.equal(rows('GiaoDich').length, n0 + 1);
assert.equal(rows('GiaoDich').slice(-1)[0][4], '- tiền chợ', 'ghi chú bắt đầu bằng dấu trừ không thành công thức');
assert(api({ act: 'config', key: K, personal: '6789', work: '7777' }).ok); assert.equal(props.PERSONAL_ACCT, '6789');
assert.equal(noti({ text: 'TK 55551111 -9,000 VND. ND: la' }).status, 'congviec', 'TK lạ không phải cá nhân thì bỏ');

// 9. bóc tách nhiều mẫu thông báo
const P = G('parseBank');
const cases = [
  ['VPBank', 'TK 1234xxx789 -150,000VND luc 10:22 11/12/2026. SD: 2,350,000VND. ND: MBVCB.123 chuyen tien', -150000, 'MBVCB.123 chuyen tien'],
  ['Biến động số dư', 'Tài khoản 123456789 vừa giảm 2.500.000 VND vào 11/12/2026 09:00. Số dư 10.000.000 VND. Nội dung: Thanh toan hoa don dien', -2500000, 'Thanh toan hoa don dien'],
  ['VPBank NEO', 'Tài khoản 123456789 vừa tăng 5.000.000 VND. Nội dung: NGUYEN VAN A chuyen khoan', 5000000, 'NGUYEN VAN A chuyen khoan'],
  ['', 'Ghi nợ 89.000 VND tại SHOPEEPAY lúc 20:10', -89000, '']
];
for (const [t, x, amt, nd] of cases) { const p = P(t, x); assert(p, x); assert.equal(p.amt, amt, x); if (nd) assert.equal(p.nd, nd, x); }
// 12/12: Sheet đặt múi giờ khác giờ VN, giờ thông báo bị đọc thành "Sun Dec 13" -> khoản ngân hàng ghi ngày hỏng, biến khỏi app
{ const r1 = rows('GiaoDich').find(r => r[5] === 'bank');
  assert(/^\d{4}-\d\d-\d\d$/.test(r1[1]), 'khoản từ thông báo phải có ngày dạng yyyy-mm-dd, đang là ' + r1[1]);
  const ls = api({ act: 'list', key: K, from: '2000-01-01', to: '9999-12-31' }).rows;
  assert(ls.some(x => x.id === r1[0]), 'khoản ngân hàng phải hiện trong danh sách');
  noti({ text: 'TK 123456789 -64,000 VND. ND: PHO' });
  const pl = api({ act: 'pending', key: K }).rows.find(x => x.a === -64000);
  assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(pl.luc), 'giờ khoản chờ đúng dạng, đang là ' + pl.luc);
  // khoản cũ đã hỏng ngày: lần gọi đầu sau khi cập nhật tự sửa theo giờ thông báo
  const tb = rows('ThongBao').find(r => r[0] === pl.id);
  sheets.GiaoDich.rows.push(['hong1', 'Sun Dec 13', -64000, 'Ăn uống', 'PHO', 'bank', tb[1], pl.id, pl.id]);
  sheets.GiaoDich.rows.push(['hong2', 'Sat Dec 12', -9000, 'Ăn uống', 'trà đá', 'web', new Date('2026-12-12T11:45:29-05:00'), '', '']);
  assert(api({ act: 'list', key: K, from: '2000-01-01', to: '9999-12-31' }).rows.some(x => x.id === 'hong2'), 'ngày hỏng vẫn hiện (lấy ngày tạo)');
  delete props.FIX_DAY; api({ act: 'meta', key: K });
  const want = G('normDay')(tb[1]);
  assert.equal(rows('GiaoDich').find(r => r[0] === 'hong1')[1], want);
  assert.equal(rows('GiaoDich').find(r => r[0] === 'hong2')[1], '2026-12-12');
  assert.equal(props.FIX_DAY, '1'); }
// 10. tài khoản công việc: chỉ dòng khớp đúng WORK_ACCT được chuyển sang máy chủ FarmBlock
{ props.PERSONAL_ACCT = '0742'; props.WORK_ACCT = '31413131';
  noti({ title: '- 1,500,000 đ', text: 'Tài khoản: ****31\nSố dư: 2,000,000 đ\nung tien cong tac' }); // trước khi bật: không gửi
  assert.equal(fbGot.length, 0, 'chưa có FB_URL/FB_KEY thì không gửi gì');
  props.FB_URL = 'https://fb.test/api/tk3131'; props.FB_KEY = 'fbkey';
  noti({ title: '+ 50,000,000 đ', text: 'Tài khoản: ****31\nSố dư: 52,000,000 đ\nCONG TY ABC CK THANH TOAN HD 01' });
  assert.equal(fbGot.length, 1);
  const sentRows = fbGot[0].rows;
  assert.equal(sentRows.length, 2, 'gửi bù cả dòng nhận trước khi bật');
  assert(sentRows.every(r => /31$/.test(r.taikhoan)), 'chỉ dòng tài khoản công việc');
  assert(sentRows.some(r => r.sotien === 50000000) && sentRows.some(r => r.sotien === -1500000));
  // tài khoản cá nhân, tài khoản lạ (bị gắn congviec vì không phải cá nhân), không đọc được tài khoản: không gửi
  noti({ title: '- 45,000 đ', text: 'Tài khoản: ****42\nSố dư: 1,000,000 đ\nAN TRUA' });
  noti({ text: 'TK 55551111 -9,500 VND. ND: tk la' });
  noti({ title: 'VPBank', text: 'Giao dich moi -30,000 VND' });
  assert.equal(fbGot.length, 1, 'không có gì mới của tài khoản công việc thì không gọi máy chủ');
  assert(!JSON.stringify(fbGot).includes('AN TRUA') && !JSON.stringify(fbGot).includes('tk la'), 'không lộ giao dịch khác');
  // máy chủ lỗi: giữ lại, lần sau gửi bù; gửi lại không đổi id
  fbDown = true;
  noti({ title: '- 3,000,000 đ', text: 'Tài khoản: ****31\nSố dư: 49,000,000 đ\ntt hop dong 01' });
  assert.equal(fbGot.length, 2); fbDown = false;
  api({ act: 'pending', key: K }); // mở app thì gửi bù
  assert.equal(fbGot.length, 3); assert.equal(fbGot[2].rows.length, 1); assert.equal(fbGot[2].rows[0].id, fbGot[1].rows[0].id);
  api({ act: 'pending', key: K }); assert.equal(fbGot.length, 3, 'đã gửi xong thì không gửi lại');
  // khoá sai: máy chủ trả ok false, coi như chưa gửi
  props.FB_KEY = 'sai'; noti({ title: '- 10,000 đ', text: 'Tài khoản: ****31\nSố dư: 48,990,000 đ\nphi' });
  assert(rows('ThongBao').filter(r => /fb:ok/.test(r[9] || '')).length === 3, 'khoá sai không đánh dấu đã gửi');
  delete props.FB_URL; delete props.FB_KEY; }
assert.equal(sent.length, 0, 'không còn gọi Telegram');
// treo khoản chờ kèm việc cần nhắc: web vẫn thấy (held), APK không nhắc lại; vẫn ghi được về sau
{ noti({ title: '- 200,000 đ', text: 'Tài khoản: ****42\nSố dư: 800,000 đ\nung tien giup ban' });
  const pid = () => api({ act: 'pending', key: K, held: 1 }).rows.find(r => r.nd.includes('ung tien giup'));
  const h = pid(); assert(h && h.st !== 'treo');
  assert(api({ act: 'hold', key: K, id: h.id, n: '= đòi lại tiền bạn' }).ok);
  assert.equal(sheets.ThongBao.rows[0][10], 'nhac', 'Sheet cũ được thêm tiêu đề cột nhắc');
  assert.equal(pid().st, 'treo'); assert.equal(pid().nh, '= đòi lại tiền bạn', 'chuỗi đầu = không thành công thức');
  assert(!api({ act: 'pending', key: K }).rows.some(r => r.id === h.id), 'APK không thấy khoản treo');
  assert(api({ act: 'hold', key: K, id: h.id, off: 1 }).ok); assert.equal(pid().st, 'dahoi'); assert.equal(pid().nh, undefined);
  api({ act: 'hold', key: K, id: h.id, n: 'đòi lại' });
  const r = api({ act: 'resolve', key: K, id: h.id, c: 'Quan hệ & Quà' }); assert(r.ok && r.row.a === -200000, 'khoản treo vẫn ghi được');
  assert(!pid(), 'ghi xong thì hết treo');
  assert.equal(api({ act: 'hold', key: K, id: h.id, n: 'x' }).err, 'done', 'khoản đã ghi không treo lại'); }
// sổ nợ: tách khỏi chi; ghi nợ từ khoản ngân hàng chờ; nhắc khi đến hạn; nút trên thông báo
{ const n0 = rows('GiaoDich').length, today = G('dayOf')(new Date());
  noti({ title: '- 500,000 đ', text: 'Tài khoản: ****42\nSố dư: 300,000 đ\nchuyen tien cho ban vay' });
  const p = api({ act: 'pending', key: K }).rows.find(r => r.nd.includes('cho ban vay'));
  const d = { id: 'wno1abc', k: 'cho', t: '=Bạn A', a: 500000, h: '2026-01-05', n: 'mượn tạm', tb: p.id };
  const r = api({ act: 'debtSave', key: K, d, tb: p.id }); assert(r.ok, JSON.stringify(r));
  assert.equal(r.row.t, '=Bạn A', 'tên đầu = không thành công thức');
  assert.equal(rows('GiaoDich').length, n0, 'ghi nợ không thành khoản chi');
  assert(!api({ act: 'pending', key: K, held: 1 }).rows.some(x => x.id === p.id), 'khoản ngân hàng thôi chờ');
  assert.equal(api({ act: 'debtSave', key: K, d, tb: p.id }).err, 'done', 'không ghi nợ hai lần từ một khoản');
  // ngày hạn không bị Sheets đổi kiểu, đọc ra đúng chữ
  const L = () => api({ act: 'debts', key: K }).rows.find(x => x.id === 'wno1abc');
  assert.equal(L().h, '2026-01-05'); assert.equal(L().k, 'cho'); assert.equal(L().p, 0);
  // boot có kèm sổ nợ; APK hỏi khoản chờ kèm khoản nợ có hạn
  assert(api({ act: 'boot', key: K, from: '2000-01-01', to: '9999-12-31' }).no.rows.some(x => x.id === 'wno1abc'));
  const due = api({ act: 'pending', key: K, no: 1 }); assert.equal(due.today, today);
  assert.deepEqual(due.no.find(x => x.id === 'wno1abc'), { id: 'wno1abc', k: 'cho', t: '=Bạn A', a: 500000, h: '2026-01-05', nx: '2026-01-05' });
  assert.equal(api({ act: 'pending', key: K }).no, undefined, 'web cũ không nhận thêm');
  // nhắc sau: hoãn 3 ngày
  const s = api({ act: 'debtAct', key: K, id: 'wno1abc', op: 'snooze' }); assert(s.ok && s.row.r > today);
  assert.equal(api({ act: 'pending', key: K, no: 1 }).no.find(x => x.id === 'wno1abc').nx, s.row.r);
  // trả một phần (web gửi nguyên bản ghi), rồi bấm "đã trả" trên thông báo
  assert(api({ act: 'debtSave', key: K, d: Object.assign({}, L(), { p: 200000, l: today + ' 200000' }) }).ok);
  assert.equal(api({ act: 'pending', key: K, no: 1 }).no.find(x => x.id === 'wno1abc').a, 300000, 'còn lại 300.000đ');
  assert(api({ act: 'debtAct', key: K, id: 'wno1abc', op: 'paid' }).ok);
  assert.equal(L().x, today); assert.equal(L().p, 500000); assert(/200000; .* 300000$/.test(L().l));
  assert(!api({ act: 'pending', key: K, no: 1 }).no.some(x => x.id === 'wno1abc'), 'trả đủ thì thôi nhắc');
  // không hạn thì không nhắc; dữ liệu xấu bị chặn
  assert(api({ act: 'debtSave', key: K, d: { id: 'wno2abc', k: 'no', t: 'Cửa hàng', a: 90000 } }).ok);
  assert(!api({ act: 'pending', key: K, no: 1 }).no.some(x => x.id === 'wno2abc'));
  assert.equal(api({ act: 'debtSave', key: K, d: { id: 'x', a: 1 } }).err, 'bad');
  assert.equal(api({ act: 'debtSave', key: K, d: { id: 'wno3abc', a: 0 } }).err, 'bad');
  // xoá kèm mở lại khoản ngân hàng (hoàn tác "Ghi nợ")
  assert(api({ act: 'debtDel', key: K, id: 'wno1abc', untb: p.id }).ok); assert(!L());
  assert(api({ act: 'pending', key: K }).rows.some(x => x.id === p.id), 'khoản ngân hàng về lại hàng chờ');
  assert(rows('NhatKy').some(r => r[1] === 'xoa-no'), 'xoá vẫn còn dấu trong nhật ký');
  api({ act: 'resolve', key: K, id: p.id, skip: 'x' }); }
console.log('TẤT CẢ ĐỀU QUA: ' + rows('GiaoDich').length + ' giao dịch, ' + rows('ThongBao').length + ' thông báo');
module.exports = { G, props, post, ctx, sheets };
