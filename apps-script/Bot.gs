// ===== Telegram bot =====
function tok() { return prop('TG_TOKEN'); }
function tg(method, payload) {
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok() + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true
  });
  try { return JSON.parse(r.getContentText()); } catch (e) { return { ok: false }; }
}
function send(text, extra) {
  return tg('sendMessage', Object.assign({ chat_id: prop('OWNER_ID'), text: text, parse_mode: 'HTML', disable_web_page_preview: true }, extra || {}));
}
function apiId() { const m = /\/s\/([^/]+)\/exec/.exec(ScriptApp.getService().getUrl() || ''); return m ? m[1] : ''; }
function webUrl() { return (prop('WEB_URL') || 'https://nguyenduclong93.github.io/so-tay/') + '?a=' + apiId(); }

const CAT_NAMES = () => ViCore.CATS.map(c => c[0]);

function handleUpdate(u) {
  if (!u || !u.update_id) return;
  const cache = CacheService.getScriptCache();
  if (cache.get('u' + u.update_id)) return;      // Telegram gửi lặp thì bỏ
  cache.put('u' + u.update_id, '1', 21600);

  const owner = prop('OWNER_ID');
  if (u.callback_query) {
    const q = u.callback_query;
    if (!owner || String(q.from.id) !== owner) return;
    withLock(() => onButton(q));
    return;
  }
  const m = u.message;
  if (!m || !m.from || m.chat.type !== 'private') return;
  const text = (m.text || '').trim();

  // Nhận chủ lần đầu bằng mã một lần từ trang cài đặt
  if (!owner) {
    const claim = prop('CLAIM');
    if (claim && /^\/start\s+/.test(text) && safeEq(text.replace(/^\/start\s+/, ''), claim)) {
      PROPS.setProperty('OWNER_ID', String(m.from.id));
      PROPS.deleteProperty('CLAIM');
      send('Xong, bot giờ chỉ nghe anh.\n\nGõ hoặc nói kiểu: <i>ăn trưa 45k</i>, <i>hôm qua đổ xăng 80 nghìn và gửi xe 5k</i>.\n/app mở báo cáo · /homnay /tuan /thang · /xoa xoá khoản vừa ghi · /cho các khoản ngân hàng chưa nhập\n\nKhoá cho app Android (dán vào app khi được hỏi):\n<code>' + appConfigCode() + '</code>');
    }
    return;
  }
  if (String(m.from.id) !== owner) return;       // người lạ: im lặng
  if (!text) { send('Em chỉ đọc chữ. Anh nói qua Wispr rồi gửi chữ giúp em.'); return; }
  withLock(() => onText(m, text));
}

// Mã cấu hình cho APK: địa chỉ + khoá, gói trong một chuỗi để dán một lần
function appConfigCode() { return Utilities.base64EncodeWebSafe(JSON.stringify({ u: ScriptApp.getService().getUrl(), k: prop('APP_KEY') })); }

function onText(m, text) {
  const cmd = (/^\/(\w+)/.exec(text) || [])[1];
  if (cmd) return onCommand(cmd.toLowerCase(), text);

  // Trả lời vào tin bot hỏi về khoản ngân hàng
  if (m.reply_to_message) {
    const tb = readAll(SH.TB).filter(r => String(r.msg) === String(m.reply_to_message.message_id))[0];
    if (tb) return resolveNotiByText(tb, text);
  }
  const L = loadBrain();
  const items = ViCore.parseText(text, new Date(), L);
  if (!items.length) {
    // không có số tiền: nếu đang có đúng một khoản ngân hàng chờ hỏi thì gán luôn
    const wait = readAll(SH.TB).filter(r => r.trangthai === 'dahoi');
    if (wait.length === 1) return resolveNotiByText(wait[0], text);
    send('Em chưa thấy số tiền. Thử: <i>ăn trưa 45k</i>');
    return;
  }
  const rows = addTx(items, 'tele', 'm' + m.message_id);
  rows.forEach(r => matchTxToNoti(r));
  replyRows(rows);
}

function rowLine(r) {
  const k = catKind(r.nhom), sign = k === 1 || k === 3 ? '+' : '−';
  return sign + fmt(r.sotien) + ' · <b>' + esc(r.nhom) + '</b>' + (r.ghichu ? ' · ' + esc(r.ghichu) : '') + (r.ngay !== dayOf(new Date()) ? ' · ' + r.ngay.slice(8, 10) + '/' + r.ngay.slice(5, 7) : '') + (r.thongbao ? ' 🏦' : '');
}
function replyRows(rows) {
  const kb = rows.map((r, i) => [
    { text: (rows.length > 1 ? (i + 1) + '. ' : '') + 'Đổi nhóm', callback_data: 'n|' + r.id },
    { text: 'Xoá', callback_data: 'd|' + r.id }]);
  send(rows.map((r, i) => (rows.length > 1 ? (i + 1) + '. ' : '') + rowLine(r)).join('\n'), { reply_markup: { inline_keyboard: kb } });
}
function catKeyboard(prefix, id) {
  const names = CAT_NAMES(), kb = [];
  for (let i = 0; i < names.length; i += 3) kb.push(names.slice(i, i + 3).map((n, j) => ({ text: n, callback_data: prefix + '|' + id + '|' + (i + j) })));
  return kb;
}

function onButton(q) {
  const [act, id, x] = String(q.data || '').split('|');
  const msg = q.message, edit = (text, kb) => tg('editMessageText', { chat_id: msg.chat.id, message_id: msg.message_id, text: text, parse_mode: 'HTML', reply_markup: kb ? { inline_keyboard: kb } : undefined });
  const ack = t => tg('answerCallbackQuery', { callback_query_id: q.id, text: t || '' });

  if (act === 'n') { edit(msg.text ? esc(msg.text) + '\n\nChọn nhóm:' : 'Chọn nhóm:', catKeyboard('c', id)); return ack(); }
  if (act === 'c') {
    const r = findRow(SH.GD, id), cat = CAT_NAMES()[+x];
    if (!r || !cat) return ack('Không thấy khoản này');
    const k = catKind(cat), amt = Math.abs(+r.sotien) * (k === 1 || k === 3 ? 1 : -1);
    setCells(SH.GD, r._row, { nhom: cat, sotien: amt });
    learn(r.ghichu, cat);
    r.nhom = cat; r.sotien = amt; r.ngay = normDay(r.ngay);
    edit('✓ ' + rowLine(r), [[{ text: 'Đổi nhóm', callback_data: 'n|' + id }, { text: 'Xoá', callback_data: 'd|' + id }]]);
    return ack('Đã đổi, lần sau em nhớ');
  }
  if (act === 'd') {
    const r = findRow(SH.GD, id);
    if (r) { unlinkNoti(r); sheet(SH.GD).deleteRow(r._row); }
    edit('<s>' + esc(msg.text || '') + '</s>\nĐã xoá.');
    return ack('Đã xoá');
  }
  // các nút trên tin hỏi khoản ngân hàng
  if (act === 'k' || act === 's' || act === 'x' || act === 'm') {
    const tb = findRow(SH.TB, id);
    if (!tb || (tb.trangthai !== 'dahoi' && tb.trangthai !== 'moi')) { edit(esc(msg.text || '') + '\n(đã xử lý)'); return ack(); }
    if (act === 'm') { edit(esc(msg.text || '') + '\n\nChọn nhóm:', catKeyboard('k', id)); return ack(); }
    if (act === 's') { setCells(SH.TB, tb._row, { trangthai: 'boqua' }); edit(esc(msg.text || '') + '\n→ Bỏ qua.'); return ack(); }
    if (act === 'x') { setCells(SH.TB, tb._row, { trangthai: 'khongtinh' }); edit(esc(msg.text || '') + '\n→ Không tính vào chi tiêu.'); return ack(); }
    const cat = CAT_NAMES()[+x];
    const r = notiToTx(tb, cat, '');
    edit('✓ ' + rowLine(r), [[{ text: 'Đổi nhóm', callback_data: 'n|' + r.id }, { text: 'Xoá', callback_data: 'd|' + r.id }]]);
    return ack('Đã ghi');
  }
  ack();
}

function onCommand(cmd, text) {
  if (cmd === 'start' || cmd === 'help') return send('Gõ hoặc nói: <i>ăn trưa 45k</i>, <i>hôm qua cafe với vợ 120k</i>, <i>nhận lương 30 triệu</i>.\n/app mở báo cáo · /homnay /tuan /thang · /xoa xoá khoản vừa ghi · /cho khoản ngân hàng chưa nhập · /khoa lấy lại mã cho app Android');
  if (cmd === 'homnay') return send(report(dayOf(new Date()), dayOf(new Date()), 'Hôm nay'));
  if (cmd === 'tuan') { const d = new Date(); const back = (d.getDay() + 6) % 7; const s = new Date(d.getTime() - back * 864e5); return send(report(dayOf(s), dayOf(d), 'Tuần này')); }
  if (cmd === 'thang') { const t = dayOf(new Date()); return send(report(t.slice(0, 8) + '01', t, 'Tháng ' + (+t.slice(5, 7)))); }
  if (cmd === 'xoa') {
    const all = readAll(SH.GD).filter(r => r.nguon === 'tele' || r.nguon === 'web' || r.nguon === 'bank');
    const r = all[all.length - 1];
    if (!r) return send('Chưa có khoản nào.');
    r.ngay = normDay(r.ngay);
    return send('Xoá khoản này?\n' + rowLine(r), { reply_markup: { inline_keyboard: [[{ text: 'Xoá', callback_data: 'd|' + r.id }]] } });
  }
  if (cmd === 'cho') {
    const w = readAll(SH.TB).filter(r => r.trangthai === 'moi' || r.trangthai === 'dahoi');
    if (!w.length) return send('Không có khoản ngân hàng nào đang chờ.');
    w.forEach(askOne);
    return;
  }
  if (cmd === 'app') return send('Mở sổ:', { reply_markup: { inline_keyboard: [[{ text: 'Mở trong Telegram', web_app: { url: webUrl() } }], [{ text: 'Mở trên trình duyệt', url: webUrl() + '#k=' + prop('WEB_KEY') }]] } });
  if (cmd === 'khoa') return send('Mã cho app Android:\n<code>' + appConfigCode() + '</code>');
  send('Em không biết lệnh này. Gõ /help.');
}

function report(from, to, title) {
  const rows = readAll(SH.GD).filter(r => { const d = normDay(r.ngay); return d >= from && d <= to; });
  const by = {}; let chi = 0, thu = 0;
  rows.forEach(r => { const k = catKind(r.nhom), v = Math.abs(+r.sotien); if (k === 0) { chi += v; by[r.nhom] = (by[r.nhom] || 0) + v; } else if (k === 1) thu += v; });
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const big = (by['Gia đình'] || 0) + (by['Others'] || 0);
  let s = '<b>' + title + '</b>: chi ' + fmt(chi) + (thu ? ' · thu ' + fmt(thu) : '');
  if (big && big < chi) s += '\nKhông tính Gia đình & Others: ' + fmt(chi - big);
  if (top.length) s += '\n\n' + top.map(([c, v]) => esc(c) + ': ' + fmt(v)).join('\n');
  return s;
}
