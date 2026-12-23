// ===== Sổ nợ: ai nợ anh, anh nợ ai; nhắc khi đến hạn =====
// Tách khỏi chi tiêu: khoản nợ không vào GiaoDich, không vào báo cáo chi.
// Mỗi dòng là một khoản nợ. chieu: 'cho' = người ta nợ anh (anh cho vay), 'no' = anh nợ người ta.
// han: ngày đến hạn (trống = không hạn, không nhắc). nhac: hoãn nhắc tới ngày này. xong: ngày trả đủ.
// lichsu: các lần trả, dạng "2026-12-20 500000; ..." (chỉ để anh xem lại).

HDR.SoNo = ['id', 'chieu', 'ten', 'sotien', 'datra', 'han', 'ghichu', 'taoluc', 'xong', 'nhac', 'thongbao', 'lichsu'];
const NO_DAYS = ['han', 'xong', 'nhac'];
const NO_EVERY = 3; // quá hạn thì cứ 3 ngày nhắc lại

function pubDebt(r) {
  const d = k => { const v = normDay(r[k]); return isDay(v) ? v : ''; };
  return { id: String(r.id), k: r.chieu === 'no' ? 'no' : 'cho', t: String(r.ten || ''), a: Math.abs(+r.sotien || 0), p: Math.abs(+r.datra || 0), h: d('han'), n: String(r.ghichu || ''), c: stamp(r.taoluc), x: d('xong'), r: d('nhac'), tb: String(r.thongbao || ''), l: String(r.lichsu || '') };
}
// Ngày nhắc kế tiếp: hạn, hoặc ngày hoãn nếu anh bấm "Nhắc sau"
function debtNext(o) { return o.x || !o.h ? '' : (o.r && o.r > o.h ? o.r : o.h); }
function addDays(day, n) { const t = new Date(day + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

function debtRow(o) {
  return { id: o.id, chieu: o.k, ten: o.t, sotien: o.a, datra: o.p, han: o.h, ghichu: o.n, taoluc: o.c || nowIso(), xong: o.x, nhac: o.r, thongbao: o.tb, lichsu: o.l };
}
// ghi đè cả dòng (web gửi nguyên bản ghi, nên gửi lại bao nhiêu lần cũng ra cùng kết quả)
function putDebt(o) {
  const s = sheet('SoNo'), cur = findRow('SoNo', o.id), row = cur ? cur._row : s.getLastRow() + 1;
  NO_DAYS.forEach(k => s.getRange(row, HDR.SoNo.indexOf(k) + 1).setNumberFormat('@')); // để Sheets không đổi ngày thành kiểu Date
  const r = debtRow(o);
  s.getRange(row, 1, 1, HDR.SoNo.length).setValues([HDR.SoNo.map(k => txt(r[k] == null ? '' : r[k]))]);
}
function cleanDebt(d) {
  if (!d || !/^[A-Za-z0-9_-]{6,40}$/.test(String(d.id || ''))) return null;
  const a = Math.round(Math.abs(+d.a)), p = Math.round(Math.abs(+d.p || 0));
  if (!isFinite(a) || !a || !isFinite(p)) return null;
  const day = v => isDay(String(v || '')) ? String(v) : '';
  return { id: String(d.id), k: d.k === 'no' ? 'no' : 'cho', t: String(d.t || '').trim().slice(0, 60) || 'Không tên', a, p: Math.min(p, a), h: day(d.h), n: String(d.n || '').slice(0, 300), c: /^\d{4}-\d\d-\d\dT/.test(String(d.c || '')) ? String(d.c) : '', x: day(d.x), r: day(d.r), tb: String(d.tb || '').slice(0, 40), l: String(d.l || '').slice(0, 1000) };
}
// mở lại khoản ngân hàng (hoàn tác "Ghi nợ")
function reopenNoti(id) { const t = id && findRow(SH.TB, id); if (t && t.trangthai === 'sono') setCells(SH.TB, t._row, { trangthai: 'dahoi', giaodich: '' }); }

function debtApi(act, b) {
  if (act === 'debts') return { ok: true, rows: readAll('SoNo').filter(r => r.id).map(pubDebt), today: dayOf(new Date()) };
  if (act === 'debtSave') return withLock(() => {
    const o = cleanDebt(b.d); if (!o) return { ok: false, err: 'bad' };
    // ghi nợ từ khoản ngân hàng đang chờ: khoản đó thôi chờ, không thành khoản chi
    if (b.tb) {
      const t = findRow(SH.TB, b.tb);
      if (!t || !/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      setCells(SH.TB, t._row, { trangthai: 'sono', giaodich: o.id });
    }
    if (b.untb) reopenNoti(b.untb);
    putDebt(o);
    return { ok: true, row: pubDebt(debtRow(o)) };
  });
  if (act === 'debtDel') return withLock(() => {
    const r = findRow('SoNo', b.id); if (!r) return { ok: true };
    log('xoa-no', JSON.stringify(pubDebt(r)));
    if (b.untb) reopenNoti(b.untb);
    sheet('SoNo').deleteRow(r._row); return { ok: true };
  });
  // nút trên thông báo nhắc nợ (APK): đã trả đủ / nhắc sau 3 ngày
  if (act === 'debtAct') return withLock(() => {
    const r = findRow('SoNo', b.id); if (!r) return { ok: false, err: 'notfound' };
    const o = pubDebt(r), today = dayOf(new Date());
    if (b.op === 'paid') { if (o.p < o.a) o.l = (o.l ? o.l + '; ' : '') + today + ' ' + (o.a - o.p); o.p = o.a; o.x = today; }
    else if (b.op === 'snooze') o.r = addDays(today, NO_EVERY);
    else return { ok: false, err: 'op' };
    putDebt(o); return { ok: true, row: o };
  });
  return null;
}
// Khoản đang mở có hạn, để app Android tự tính lúc nào nhắc (gửi kèm lượt hỏi khoản chờ 15 phút một lần)
function dueDebts() {
  return readAll('SoNo').filter(r => r.id).map(pubDebt).filter(o => !o.x && o.h && o.p < o.a).map(o => ({ id: o.id, k: o.k, t: o.t, a: o.a - o.p, h: o.h, nx: debtNext(o) }));
}
