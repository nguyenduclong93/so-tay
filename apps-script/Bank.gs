// ===== Thông báo ngân hàng: lưới an toàn, không tự ghi =====
// APK gửi nguyên văn thông báo (đã lọc OTP trên máy). Ở đây: bóc số tiền, lọc tài khoản,
// khớp với khoản anh đã nhập tay; khoản nào không khớp thì sau ASK_AFTER_MIN phút bot hỏi.

const OTP_RE = /\b(otp|smart\s?otp|passcode|verification)\b|m[aã]\s*x[aá]c\s*(th[uự]c|nh[aậ]n)|m[aậ]t\s*kh[aẩ]u|kh[oô]ng\s*(chia\s*s[eẻ]|cung\s*c[aấ]p)/i;

function digits(s) { return String(s || '').replace(/\D/g, ''); }
function acctList(k) { return prop(k).split(/[,\s]+/).map(digits).filter(x => x.length >= 3); }
function acctMatch(acct, list) {
  const a = digits(acct); if (!a) return false;
  return list.some(x => a.endsWith(x.slice(-4)) || x.endsWith(a.slice(-4)));
}

// Bóc một thông báo biến động số dư (viết chung cho nhiều mẫu; thêm mẫu riêng khi có ảnh thật)
function parseBank(title, text) {
  const s = (String(title || '') + '\n' + String(text || '')).replace(/ /g, ' ');
  const u = ViCore.un(s);
  let amt = null, m;
  const NUM = '(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?:[.,]\\d{1,2})?';
  // 1) có dấu +/- ngay trước số tiền
  if ((m = new RegExp('([+-])\\s?' + NUM + '\\s*(?:vnd|d\\b|đ)', 'i').exec(u))) amt = (m[1] === '-' ? -1 : 1) * +m[2].replace(/[.,]/g, '');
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
  return { amt: amt, acct: acct.replace(/[^\dxX*]/g, ''), nd: nd.slice(0, 200) };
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
  if (!p) row.trangthai = 'khongdoc';
  else {
    const work = acctList('WORK_ACCT'), mine = acctList('PERSONAL_ACCT');
    if (work.length && acctMatch(p.acct, work)) row.trangthai = 'congviec';
    else if (mine.length && p.acct && !acctMatch(p.acct, mine)) row.trangthai = 'congviec';
    else if (p.amt > 0 && prop('ASK_INCOMING') !== '1') row.trangthai = 'tienvao';
  }
  sheet(SH.TB).appendRow(HDR.ThongBao.map(k => row[k]));
  row._row = sheet(SH.TB).getLastRow();
  if (row.trangthai === 'moi') matchNotiToTx(row);
  return { ok: true, status: row.trangthai };
}

// khoản nhập tay cùng số tiền, cùng ngày (±1), chưa gắn thông báo nào
function matchNotiToTx(tb) {
  const day = String(tb.luc).slice(0, 10), amt = +tb.sotien;
  const cands = readAll(SH.GD).filter(r => !r.thongbao && (r.nguon === 'tele' || r.nguon === 'web') && Math.abs(+r.sotien) === Math.abs(amt) && Math.sign(+r.sotien) === Math.sign(amt) && Math.abs(new Date(normDay(r.ngay)) - new Date(day)) <= 864e5);
  if (!cands.length) return false;
  const r = cands[cands.length - 1];
  setCells(SH.GD, r._row, { thongbao: tb.id });
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  return true;
}
function matchTxToNoti(tx) {
  const amt = +tx.sotien;
  const cands = readAll(SH.TB).filter(t => (t.trangthai === 'moi' || t.trangthai === 'dahoi') && +t.sotien === amt && Math.abs(new Date(String(t.luc).slice(0, 10)) - new Date(tx.ngay)) <= 864e5);
  if (!cands.length) return false;
  const t = cands[cands.length - 1];
  setCells(SH.TB, t._row, { trangthai: 'khop', giaodich: tx.id });
  const g = findRow(SH.GD, tx.id); if (g) setCells(SH.GD, g._row, { thongbao: t.id });
  tx.thongbao = t.id;
  if (t.msg) tg('editMessageText', { chat_id: prop('OWNER_ID'), message_id: +t.msg, text: '✓ Đã khớp: ' + fmt(amt) + (tx.ghichu ? ' · ' + tx.ghichu : ''), parse_mode: 'HTML' });
  return true;
}
function unlinkNoti(tx) {
  if (!tx.thongbao) return;
  const t = findRow(SH.TB, tx.thongbao);
  if (t) setCells(SH.TB, t._row, { trangthai: 'moi', giaodich: '', msg: '' });
}

function notiLine(t) {
  const hm = String(t.luc).slice(11, 16), d = String(t.luc).slice(8, 10) + '/' + String(t.luc).slice(5, 7);
  const p = parseBank(t.tieude, t.noidung) || {};
  return '🏦 ' + (+t.sotien < 0 ? '−' : '+') + fmt(t.sotien) + ' lúc ' + hm + ' ' + d + (p.nd ? '\n<i>' + esc(p.nd) + '</i>' : '');
}
function askOne(t) {
  const p = parseBank(t.tieude, t.noidung) || {};
  loadBrain();
  const guess = p.nd ? ViCore.parseText('1k ' + p.nd)[0] : null;
  const names = CAT_NAMES(), row1 = [];
  if (guess && guess.c !== 'Khác') row1.push({ text: guess.c, callback_data: 'k|' + t.id + '|' + names.indexOf(guess.c) });
  row1.push({ text: 'Chọn nhóm…', callback_data: 'm|' + t.id });
  const r = send(notiLine(t) + '\nKhoản gì anh? Trả lời tin này bằng chữ hoặc giọng.', { reply_markup: { inline_keyboard: [row1, [{ text: 'Không tính', callback_data: 'x|' + t.id }, { text: 'Bỏ qua', callback_data: 's|' + t.id }]] } });
  if (r && r.ok) setCells(SH.TB, t._row, { trangthai: 'dahoi', msg: r.result.message_id });
}
// chạy mỗi 10 phút
function askPending() {
  if (!prop('OWNER_ID')) return;
  const h = +Utilities.formatDate(new Date(), TZ, 'H');
  if (h < 7 || h >= 23) return;                 // không làm phiền ban đêm
  const wait = (+prop('ASK_AFTER_MIN') || 30) * 60000, now = Date.now();
  withLock(() => {
    readAll(SH.TB).filter(t => t.trangthai === 'moi').forEach(t => {
      const at = Utilities.parseDate(String(t.luc), TZ, "yyyy-MM-dd'T'HH:mm:ss").getTime();
      if (now - at >= wait) askOne(t);
    });
  });
}

function notiToTx(tb, cat, note) {
  const k = catKind(cat), amt = Math.abs(+tb.sotien) * (k === 1 || k === 3 ? 1 : -1);
  const p = parseBank(tb.tieude, tb.noidung) || {};
  const r = addTx([{ d: String(tb.luc).slice(0, 10), a: amt, c: cat, n: note || p.nd || '', tb: tb.id }], 'bank', tb.id)[0];
  setCells(SH.TB, tb._row, { trangthai: 'khop', giaodich: r.id });
  if (note) learn(note, cat);
  return r;
}
function resolveNotiByText(tb, text) {
  const L = loadBrain();
  const parsed = ViCore.parseText(text, new Date(), L)[0];
  let cat, note;
  if (parsed) { cat = parsed.c; note = parsed.n; }
  else { cat = ViCore.parseText('1k ' + text, new Date(), L)[0].c; note = text.charAt(0).toUpperCase() + text.slice(1); }
  const r = notiToTx(tb, cat, note);
  if (tb.msg) tg('editMessageText', { chat_id: prop('OWNER_ID'), message_id: +tb.msg, text: notiLine(tb) + '\n→ đã ghi', parse_mode: 'HTML' });
  replyRows([r]);
}
