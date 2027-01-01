// ===== Thông báo ngân hàng: lưới an toàn, không tự ghi =====
// APK gửi nguyên văn thông báo (đã lọc OTP trên máy). Ở đây: bóc số tiền, lọc tài khoản,
// khớp với khoản anh đã nhập tay; khoản nào không khớp thì sau ASK_AFTER_MIN phút app trên điện thoại nhắc.

const OTP_RE = /\b(otp|smart\s?otp|passcode|verification)\b|m[aã]\s*x[aá]c\s*(th[uự]c|nh[aậ]n)|m[aậ]t\s*kh[aẩ]u|kh[oô]ng\s*(chia\s*s[eẻ]|cung\s*c[aấ]p)/i;

function digits(s) { return String(s || '').replace(/\D/g, ''); }
function acctList(k) { return prop(k).split(/[,\s]+/).map(digits).filter(x => x.length >= 2); } // VPBank NEO chỉ hiện 2 số cuối
function acctMatch(acct, list) {
  const a = digits(acct); if (!a) return false;
  return list.some(x => a.endsWith(x.slice(-4)) || x.endsWith(a.slice(-4)));
}

// Bóc một thông báo biến động số dư (viết chung cho nhiều mẫu; thêm mẫu riêng khi có ảnh thật)
function parseBank(title, text) {
  // chuẩn hoá: các kiểu dấu trừ, khoảng trắng đặc biệt, ký hiệu ₫ (VPBank NEO để số tiền ở tiêu đề: "- 70,000 đ")
  const s = (String(title || '') + '\n' + String(text || '')).replace(/[\u00a0\u2007\u2009\u202f]/g, ' ').replace(/[\u2012\u2013\u2014\u2212\ufe63\uff0d]/g, '-').replace(/₫/g, 'đ');
  const u = ViCore.un(s);
  let amt = null, m;
  const NUM = '(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?:[.,]\\d{1,2})?';
  // 0) cả tiêu đề chỉ là số tiền có dấu: lấy luôn, kể cả dưới 1.000 đ, không dò tiếp trong thân (thân có thể chứa số tài khoản)
  if ((m = /^\s*([+-])\s*(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(?:vnd|d|đ)\s*(?:\n|$)/i.exec(u))) amt = (m[1] === '-' ? -1 : 1) * +m[2].replace(/[.,]/g, '');
  // 1) có dấu +/- ngay trước số tiền
  if (amt === null && (m = new RegExp('([+-])\\s?' + NUM + '\\s*(?:vnd|d\\b|đ)', 'i').exec(u))) amt = (m[1] === '-' ? -1 : 1) * +m[2].replace(/[.,]/g, '');
  // 2) có chữ chỉ chiều tiền
  if (amt === null && (m = new RegExp('(ghi no|tru|giam|chi|thanh toan|chuyen di|debit|ghi co|cong|tang|nhan|credit)[^\\d\\n]{0,25}' + NUM, 'i').exec(u))) {
    const out = /ghi no|tru|giam|chi|thanh toan|chuyen di|debit/.test(m[1]);
    amt = (out ? -1 : 1) * +m[2].replace(/[.,]/g, '');
  }
  if (amt === null) return null;
  const acct = (/(?:tk|tai khoan|account|the|card)\s*(?:so)?\s*[:.]?\s*([\dxX*.]{4,})/i.exec(u) || [])[1] || '';
  // nội dung giao dịch: phần sau ND / Noi dung
  let nd = '';
  if ((m = /(?:^|\s)(?:nd|noi dung|nội dung|content|desc)\s*[:.]\s*/i.exec(s))) nd = s.slice(m.index + m[0].length).split(/\n|\s(?:sd|so du|số dư)\b/i)[0].trim();
  // không có nhãn ND (kiểu VPBank NEO): lấy dòng cuối không phải số tiền / tài khoản / số dư
  if (!nd) {
    const lines = String(text || '').split(/\n/).map(x => x.trim()).filter(x => x && !/^[+\-\u2212\u2013]?\s*[\d.,]+\s*(vnd|đ|₫|d)?$/i.test(x) && !/^(tai khoan|tài khoản|tk|so du|số dư|sd|account|balance)\b/i.test(x));
    nd = lines.length ? lines[lines.length - 1] : '';
  }
  return { amt: amt, acct: acct.replace(/[^\dxX*]/g, ''), nd: nd.slice(0, 200) };
}

// trạng thái ban đầu của một thông báo theo kết quả đọc
function notiStatus(p) {
  if (!p) return 'khongdoc';
  const work = acctList('WORK_ACCT'), mine = acctList('PERSONAL_ACCT');
  if (work.length && acctMatch(p.acct, work)) return 'congviec';
  if (mine.length && p.acct && !acctMatch(p.acct, mine)) return 'congviec';
  if (p.amt > 0) return 'tienvao'; // chỉ quản lý chi: tiền vào bỏ qua
  return 'moi';
}
// đọc lại các thông báo trước đây không đọc được (sau khi bộ đọc được sửa)
function reparseNoti() {
  repairFormulas();
  readAll(SH.TB).filter(t => t.trangthai === 'khongdoc').forEach(t => {
    const p = parseBank(t.tieude, t.noidung); if (!p) return;
    const st = notiStatus(p);
    setCells(SH.TB, t._row, { sotien: p.amt, taikhoan: p.acct, trangthai: st });
    if (st === 'moi') { t.sotien = p.amt; t.trangthai = st; matchNotiToTx(t); }
  });
  fbFlush();
}

function handleNoti(b) {
  const apps = (prop('BANK_APPS') || DEFAULT_BANK_APPS).split(/[,\s]+/);
  if (apps.indexOf(String(b.app)) < 0) return { ok: true, skip: 'app' };
  const title = String(b.title || '').slice(0, 300), text = String(b.text || '').slice(0, 1500);
  if (OTP_RE.test(title + ' ' + text)) return { ok: true, skip: 'otp' };   // lớp chặn thứ hai, phòng khi APK sót
  // chống trùng: cùng app + cùng nội dung trong 10 phút
  const sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, b.app + '|' + title + '|' + text));
  const cache = CacheService.getScriptCache();
  if (cache.get('n' + sig)) return { ok: true, skip: 'dup' };
  cache.put('n' + sig, '1', 600);

  const p = parseBank(title, text);
  const when = b.ts ? new Date(+b.ts) : new Date();
  const row = { id: uid(), luc: Utilities.formatDate(when, TZ, "yyyy-MM-dd'T'HH:mm:ss"), app: b.app, tieude: title, noidung: text, sotien: p ? p.amt : '', taikhoan: p ? p.acct : '', trangthai: 'moi', giaodich: '', msg: '' };
  row.trangthai = notiStatus(p);
  sheet(SH.TB).appendRow(HDR.ThongBao.map(k => txt(row[k])));
  row._row = sheet(SH.TB).getLastRow();
  if (row.trangthai === 'moi') matchNotiToTx(row);
  if (row.trangthai === 'congviec') fbFlush();
  return { ok: true, status: row.trangthai };
}

// khoản nhập tay cùng số tiền, cùng ngày (±1), chưa gắn thông báo nào
// Gộp khoản nói/gõ với thông báo ngân hàng: cùng số tiền, cùng chiều, ngày lệch tối đa 1;
// nhiều ứng viên thì chọn khoản gần giờ nhất (giờ nhập tay so với giờ thông báo). Gộp sai thì xoá/sửa khoản là tách ra.
function gapMs(tx, tb) {
  const tn = Date.parse(stamp(tb.luc)), te = Date.parse(stamp(tx.taoluc));
  const sameDay = normDay(tx.ngay) === normDay(tb.luc);
  if (!isNaN(tn) && !isNaN(te) && sameDay) return Math.abs(te - tn);
  return 864e5 + Math.abs(Date.parse(normDay(tx.ngay)) - Date.parse(normDay(tb.luc)));
}
function nearest(arr, f) { return arr.reduce((a, b) => (f(b) < f(a) ? b : a)); }
function matchNotiToTx(tb) {
  const day = normDay(tb.luc), amt = +tb.sotien;
  const cands = readAll(SH.GD).filter(r => !r.thongbao && (r.nguon === 'tele' || r.nguon === 'web') && Math.abs(+r.sotien) === Math.abs(amt) && Math.sign(+r.sotien) === Math.sign(amt) && Math.abs(new Date(normDay(r.ngay)) - new Date(day)) <= 864e5);
  if (!cands.length) return false;
  const r = nearest(cands, x => gapMs(x, tb));
  setCells(SH.GD, r._row, { thongbao: tb.id });
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  return true;
}
function matchTxToNoti(tx) {
  const amt = +tx.sotien;
  const cands = readAll(SH.TB).filter(t => /^(moi|dahoi|treo)$/.test(t.trangthai) && +t.sotien === amt && Math.abs(new Date(normDay(t.luc)) - new Date(normDay(tx.ngay))) <= 864e5);
  if (!cands.length) return false;
  const t = nearest(cands, x => gapMs(tx, x));
  setCells(SH.TB, t._row, { trangthai: 'khop', giaodich: tx.id });
  const g = findRow(SH.GD, tx.id); if (g) setCells(SH.GD, g._row, { thongbao: t.id });
  tx.thongbao = t.id;
  return true;
}
function unlinkNoti(tx) {
  if (!tx.thongbao) return;
  const t = findRow(SH.TB, tx.thongbao);
  if (t) setCells(SH.TB, t._row, { trangthai: 'moi', giaodich: '', msg: '' });
}

function notiToTx(tb, cat, note, amtHint) {
  const p = parseBank(tb.tieude, tb.noidung) || {};
  // số tiền: từ thông báo; thông báo không đọc được thì lấy số anh nói; không có thì không ghi (tránh khoản 0đ)
  const amt = -Math.abs(+tb.sotien || +p.amt || +amtHint || 0);
  if (!amt) return null;
  const r = addTx([{ d: normDay(tb.luc), a: amt, c: cat, n: note || p.nd || '', tb: tb.id }], 'bank', tb.id)[0];
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  if (note || p.nd) learn(note || p.nd, cat); // nhớ cả tên cửa hàng trong nội dung chuyển khoản
  return r;
}
// gán khoản ngân hàng theo một câu nói; dùng chung cho bot và app
function notiFromText(tb, text) {
  const L = loadBrain();
  const parsed = ViCore.parseText(text, new Date(), L)[0];
  let cat, note, a;
  if (parsed) { cat = parsed.c; note = parsed.n; a = parsed.a; }
  else { cat = ViCore.parseText('1k ' + text, new Date(), L)[0].c; note = text.charAt(0).toUpperCase() + text.slice(1); }
  if (!cat) return { err: 'cat' }; // không đoán được nhóm: hỏi lại anh
  return notiToTx(tb, cat, note, a) || { err: 'amt' };
}

// ===== Tài khoản công việc: chuyển riêng sang máy chủ FarmBlock =====
// Chỉ gửi thông báo khớp ĐÚNG số trong WORK_ACCT (cả tiền vào lẫn tiền ra). Không gửi thông báo của tài khoản cá nhân,
// của tài khoản lạ, hay thông báo không đọc được tài khoản. Bật khi có đủ hai thuộc tính FB_URL và FB_KEY
// (anh tự dán trong Cài đặt dự án › Thuộc tính tập lệnh); thiếu một trong hai thì không gửi gì.
// Gửi xong ghi "fb:ok <giờ>" vào cột msg; lỗi thì để nguyên, lần nhận thông báo sau hoặc lần mở app sau gửi lại.
// Máy chủ nhận theo id nên gửi lại không bị ghi đôi.
function fbOn() { return !!(prop('FB_URL') && prop('FB_KEY') && acctList('WORK_ACCT').length); }
function fbIsWork(t) { return t.trangthai === 'congviec' && acctMatch(t.taikhoan, acctList('WORK_ACCT')); }
function fbFlush() {
  if (!fbOn()) return 0;
  try {
    const rows = readAll(SH.TB).filter(t => fbIsWork(t) && !/^fb:ok/.test(String(t.msg || ''))).slice(0, 50);
    if (!rows.length) return 0;
    const items = rows.map(t => ({ id: String(t.id), luc: stamp(t.luc), app: String(t.app), tieude: String(t.tieude), noidung: String(t.noidung), sotien: +t.sotien || 0, taikhoan: String(t.taikhoan) }));
    const res = UrlFetchApp.fetch(prop('FB_URL'), { method: 'post', contentType: 'application/json', payload: JSON.stringify({ k: prop('FB_KEY'), rows: items }), muteHttpExceptions: true, followRedirects: true });
    let ok = false;
    try { ok = res.getResponseCode() < 300 && JSON.parse(res.getContentText()).ok === true; } catch (e) { }
    if (!ok) { log('fb-loi', 'Máy chủ FarmBlock trả ' + res.getResponseCode()); return 0; }
    const mark = 'fb:ok ' + nowIso();
    rows.forEach(t => setCells(SH.TB, t._row, { msg: mark }));
    return rows.length;
  } catch (e) { log('fb-loi', e.stack || e); return 0; }
}
