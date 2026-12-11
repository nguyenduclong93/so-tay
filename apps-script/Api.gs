// ===== API cho web app / Telegram mini app =====
// Xác thực: chữ ký Telegram (initData, mở trong Telegram) hoặc WEB_KEY (mở trên trình duyệt).

function hex(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function verifyInit(init) {
  if (!init || !tok() || !prop('OWNER_ID')) return false;
  const pairs = String(init).split('&').map(kv => { const i = kv.indexOf('='); return [decodeURIComponent(kv.slice(0, i)), decodeURIComponent(kv.slice(i + 1).replace(/\+/g, '%20'))]; });
  const hash = (pairs.find(p => p[0] === 'hash') || [])[1];
  if (!hash) return false;
  const check = pairs.filter(p => p[0] !== 'hash').sort((a, b) => a[0] < b[0] ? -1 : 1).map(p => p[0] + '=' + p[1]).join('\n');
  const secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(tok()).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  const sig = hex(Utilities.computeHmacSha256Signature(Utilities.newBlob(check).getBytes(), secret));
  if (!safeEq(sig, hash)) return false;
  const user = JSON.parse((pairs.find(p => p[0] === 'user') || [])[1] || '{}');
  const authDate = +((pairs.find(p => p[0] === 'auth_date') || [])[1] || 0);
  return String(user.id) === prop('OWNER_ID') && (Date.now() / 1000 - authDate) < 7 * 86400;
}
function authed(b) {
  if (b.key && prop('WEB_KEY') && safeEq(b.key, prop('WEB_KEY'))) return true;
  if (b.init && verifyInit(b.init)) return true;
  return false;
}

function pub(r) { return { id: r.id, d: normDay(r.ngay), a: +r.sotien, c: r.nhom, n: r.ghichu, s: r.nguon, b: r.thongbao ? 1 : 0 }; }

function api(b) {
  if (!authed(b)) {
    // chậm lại một chút để đoán khoá vô ích
    Utilities.sleep(800);
    return { ok: false, err: 'auth' };
  }
  const act = b.act || b.api;
  try {
    if (act === 'meta') return { ok: true, cats: ViCore.CATS, bot: prop('BOT_USER'), personal: prop('PERSONAL_ACCT'), work: prop('WORK_ACCT'), askAfter: prop('ASK_AFTER_MIN') };
    if (act === 'list') {
      const from = String(b.from || '0000'), to = String(b.to || '9999');
      return { ok: true, rows: readAll(SH.GD).map(pub).filter(r => r.d >= from && r.d <= to) };
    }
    if (act === 'parse') { const L = loadBrain(); return { ok: true, items: ViCore.parseText(String(b.text || ''), new Date(), L) }; }
    if (act === 'add') return withLock(() => {
      const items = (b.items || []).filter(t => t && ViCore.CAT[t.c] && /^\d{4}-\d\d-\d\d$/.test(t.d) && isFinite(+t.a)).map(t => ({ d: t.d, a: Math.round(+t.a), c: t.c, n: String(t.n || '').slice(0, 300) }));
      const rows = addTx(items, 'web', '');
      rows.forEach(r => matchTxToNoti(r));
      return { ok: true, rows: rows.map(pub) };
    });
    if (act === 'update') return withLock(() => {
      const r = findRow(SH.GD, b.id); if (!r) return { ok: false, err: 'notfound' };
      const f = {};
      if (b.c && ViCore.CAT[b.c]) { f.nhom = b.c; if (b.c !== r.nhom) learn(b.n != null ? b.n : r.ghichu, b.c); }
      if (b.n != null) f.ghichu = String(b.n).slice(0, 300);
      if (b.d && /^\d{4}-\d\d-\d\d$/.test(b.d)) f.ngay = b.d;
      if (b.a != null && isFinite(+b.a)) f.sotien = Math.round(+b.a);
      const cat = f.nhom || r.nhom, k = catKind(cat), v = Math.abs(f.sotien != null ? f.sotien : +r.sotien);
      f.sotien = (k === 1 || k === 3) ? v : -v;
      setCells(SH.GD, r._row, f);
      return { ok: true };
    });
    if (act === 'delete') return withLock(() => {
      const r = findRow(SH.GD, b.id); if (!r) return { ok: false, err: 'notfound' };
      unlinkNoti(r); sheet(SH.GD).deleteRow(r._row); return { ok: true };
    });
    if (act === 'rules') return { ok: true, rules: readAll(SH.LUAT).map(r => [r.tukhoa, r.nhom]) };
    if (act === 'setRules') return withLock(() => {
      const list = (b.rules || []).filter(x => x && x[0] && ViCore.CAT[x[1]]).map(x => [String(x[0]).slice(0, 60), x[1]]);
      const s = sheet(SH.LUAT); if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 2).clearContent();
      if (list.length) s.getRange(2, 1, list.length, 2).setValues(list);
      return { ok: true };
    });
    if (act === 'pending') return { ok: true, rows: readAll(SH.TB).filter(t => t.trangthai === 'moi' || t.trangthai === 'dahoi' || t.trangthai === 'khongdoc').map(t => ({ id: t.id, luc: String(t.luc), a: +t.sotien || 0, st: t.trangthai, nd: (parseBank(t.tieude, t.noidung) || {}).nd || String(t.noidung).slice(0, 120) })) };
    if (act === 'resolve') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t) return { ok: false };
      if (b.skip) { setCells(SH.TB, t._row, { trangthai: b.skip === 'x' ? 'khongtinh' : 'boqua' }); return { ok: true }; }
      if (!ViCore.CAT[b.c]) return { ok: false };
      const r = notiToTx(t, b.c, String(b.n || ''));
      if (t.msg) tg('editMessageText', { chat_id: prop('OWNER_ID'), message_id: +t.msg, text: notiLine(t) + '\n→ đã ghi trên web', parse_mode: 'HTML' });
      return { ok: true, row: pub(r) };
    });
    if (act === 'config') {
      const f = {};
      if (b.personal != null) f.PERSONAL_ACCT = String(b.personal).replace(/[^\d,\s]/g, '').slice(0, 100);
      if (b.work != null) f.WORK_ACCT = String(b.work).replace(/[^\d,\s]/g, '').slice(0, 100);
      if (b.askAfter != null) f.ASK_AFTER_MIN = String(Math.max(5, Math.min(1440, +b.askAfter || 30)));
      PROPS.setProperties(f); return { ok: true };
    }
    return { ok: false, err: 'act' };
  } catch (e) { log('api-loi', e.stack || e); return { ok: false, err: 'server' }; }
}
