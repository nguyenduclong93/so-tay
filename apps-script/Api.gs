// ===== API cho web app / Telegram mini app =====
// Xác thực bằng WEB_KEY (app Android đưa vào, hoặc link mở trên máy tính).

function authed(b) {
  if (b.key && prop('WEB_KEY') && safeEq(b.key, prop('WEB_KEY'))) return true;
  return false;
}

// ngày hỏng thì lấy ngày tạo, để khoản không bao giờ biến khỏi app
function pub(r) { const d = normDay(r.ngay); return { id: r.id, d: isDay(d) ? d : normDay(r.taoluc), a: +r.sotien, c: ViCore.remap(String(r.nhom)), n: r.ghichu, s: r.nguon, b: r.thongbao ? 1 : 0 }; }

function api(b) {
  if (!authed(b)) {
    // chậm lại một chút để đoán khoá vô ích
    Utilities.sleep(800);
    return { ok: false, err: 'auth' };
  }
  const act = b.act || b.api;
  if (!prop('FIX_DAY')) try { withLock(repairDays); } catch (e) { log('sua-ngay-loi', e.stack || e); }
  try {
    // một lượt cho lần mở app: meta + list + pending (Apps Script khởi động nguội chậm, gọi gộp nhanh hơn 3 lượt)
    if (act === 'boot') {
      const sub = a => api(Object.assign({}, b, { act: a }));
      const m = sub('meta'), l = sub('list'), p = sub('pending'), no = sub('debts');
      return { ok: m.ok && l.ok && p.ok, meta: m, list: l, pending: p, no: no.ok ? no : null };
    }
    const dr = debtApi(act, b); if (dr) return dr;
    if (act === 'meta') return { ok: true, cats: ViCore.CATS, personal: prop('PERSONAL_ACCT'), work: prop('WORK_ACCT'), askAfter: prop('ASK_AFTER_MIN') };
    if (act === 'list') {
      const from = String(b.from || '0000'), to = String(b.to || '9999');
      return { ok: true, rows: readAll(SH.GD).map(pub).filter(r => r.c && r.d >= from && r.d <= to) };
    }
    if (act === 'parse') { const L = loadBrain(); return { ok: true, items: ViCore.parseText(String(b.text || ''), new Date(), L) }; }
    if (act === 'add') return withLock(() => {
      // khoản chưa có nhóm: trả lại để app hỏi anh chọn, không ghi bừa vào Others
      const need = (b.items || []).map((t, i) => (t && !t.c && isFinite(+t.a) ? i : -1)).filter(i => i >= 0);
      if (need.length) return { ok: false, err: 'cat', need };
      // web có thể tự tạo id (để hoàn tác ngay); gửi lại cùng id thì không ghi đôi
      const have = {}; readAll(SH.GD).forEach(r => have[r.id] = r);
      const dup = [], items = [];
      (b.items || []).filter(t => t && ViCore.CAT[t.c] && /^\d{4}-\d\d-\d\d$/.test(t.d) && isFinite(+t.a)).forEach(t => {
        const id = /^[A-Za-z0-9_-]{6,40}$/.test(String(t.id || '')) ? String(t.id) : '';
        if (id && have[id]) { dup.push(have[id]); return; }
        items.push({ id: id, d: t.d, a: Math.round(+t.a), c: t.c, n: String(t.n || '').slice(0, 300) });
      });
      const rows = addTx(items, 'web', '').concat(dup);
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
      // không xoá hẳn: dời sang tab Xoa để còn hoàn tác (act restore)
      unlinkNoti(r);
      sheet('Xoa').appendRow(HDR.Xoa.map(k => txt(k === 'xoaluc' ? nowIso() : k === 'ngay' ? normDay(r.ngay) : r[k])));
      sheet(SH.GD).deleteRow(r._row); return { ok: true };
    });
    if (act === 'restore') return withLock(() => {
      const x = findRow('Xoa', b.id); if (!x) return { ok: false, err: 'notfound' };
      if (findRow(SH.GD, b.id)) { sheet('Xoa').deleteRow(x._row); return { ok: true, row: pub(findRow(SH.GD, b.id)) }; }
      const r = addTx([{ id: x.id, d: normDay(x.ngay), a: +x.sotien, c: x.nhom, n: x.ghichu }], x.nguon || 'web', x.ref)[0];
      sheet('Xoa').deleteRow(x._row);
      matchTxToNoti(r);
      return { ok: true, row: pub(r) };
    });
    if (act === 'rules') return { ok: true, rules: readAll(SH.LUAT).map(r => [r.tukhoa, r.nhom]) };
    if (act === 'setRules') return withLock(() => {
      const list = (b.rules || []).filter(x => x && x[0] && ViCore.CAT[x[1]]).map(x => [String(x[0]).slice(0, 60), x[1]]);
      const s = sheet(SH.LUAT); if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 2).clearContent();
      if (list.length) s.getRange(2, 1, list.length, 2).setValues(list);
      return { ok: true };
    });
    if (act === 'pending') {
      withLock(reparseNoti);
      const L = loadBrain();
      // g = nhóm đoán từ nội dung chuyển khoản, để nút "Ghi <nhóm>" trên thông báo
      // khoản anh treo lại (kèm việc cần nhắc) chỉ trả cho web (held), APK không nhắc lại
      const open = b.held ? /^(moi|dahoi|khongdoc|treo)$/ : /^(moi|dahoi|khongdoc)$/;
      return { ok: true, rows: readAll(SH.TB).filter(t => open.test(t.trangthai)).map(t => { const nd = (parseBank(t.tieude, t.noidung) || {}).nd || String(t.noidung).slice(0, 120); const o = { id: t.id, luc: stamp(t.luc), a: +t.sotien || 0, st: t.trangthai, nd, g: ViCore.classify(nd, L) }; if (t.trangthai === 'treo') o.nh = String(t.nhac || ''); return o; }), askAfter: +prop('ASK_AFTER_MIN') || 30, no: b.no ? dueDebts() : undefined, today: dayOf(new Date()) };
    }
    // treo khoản lại, chưa ghi, kèm một việc cần nhắc; off = bỏ treo
    if (act === 'hold') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t || !/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      const s = sheet(SH.TB), col = HDR.ThongBao.indexOf('nhac') + 1;
      if (s.getRange(1, col).getValues()[0][0] !== 'nhac') s.getRange(1, col).setValue('nhac'); // Sheet cũ chưa có cột
      setCells(SH.TB, t._row, b.off ? { trangthai: 'dahoi', nhac: '' } : { trangthai: 'treo', nhac: String(b.n || '').slice(0, 200) });
      return { ok: true };
    });
    if (act === 'resolve') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t) return { ok: false };
      if (!/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      if (b.skip) { setCells(SH.TB, t._row, { trangthai: b.skip === 'x' ? 'khongtinh' : 'boqua' }); return { ok: true }; }
      if (!ViCore.CAT[b.c]) return { ok: false };
      const r = notiToTx(t, b.c, String(b.n || ''));
      if (!r) return { ok: false, err: 'amt' }; // thông báo không có số tiền: cần nói kèm số tiền
      return { ok: true, row: pub(r) };
    });
    if (act === 'resolveText') return withLock(() => {
      const t = findRow(SH.TB, b.id); if (!t || !/^(moi|dahoi|khongdoc|treo)$/.test(t.trangthai)) return { ok: false, err: 'done' };
      const r = notiFromText(t, String(b.text || '').slice(0, 300));
      if (r.err) return { ok: false, err: r.err };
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
