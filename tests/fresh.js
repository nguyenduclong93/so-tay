// Khoản ngân hàng vừa có phải hiện ngay khi mở app, không chờ máy chủ. node tests/fresh.js <thư mục ảnh>
// Cầu nối Android giả lập làm đúng việc của Fresh.kt; máy chủ trễ GAS ms. HTML=<tệp> để chụp bản khác (so Trước/Sau).
const { G, props, sheets, post } = require('./run.js');
const path = require('path'), fs = require('fs'), assert = require('assert');
const { chromium } = require(require.resolve('playwright', { paths: [require('child_process').execSync('npm root -g').toString().trim()] }));
const out = process.argv[2] || '/tmp', GAS = +process.env.GAS || 2500, HTML = process.env.HTML, SHOT = process.env.SHOT || 'fresh';
const [vw, vh] = (process.env.VP || '390x844').split('x').map(Number);
const wait = ms => new Promise(r => setTimeout(r, ms));
const now = new Date(), ym = now.toISOString().slice(0, 7);
sheets.ThongBao.rows.splice(1); // bỏ các thông báo của run.js, bắt đầu sạch
props.PERSONAL_ACCT = '123456789'; props.WORK_ACCT = '';
G('addTx')([['ăn trưa', -45000, 'Ăn uống'], ['grab', -77000, 'Di chuyển'], ['xăng', -80000, 'Di chuyển'], ['phở', -50000, 'Ăn uống']].map(([n, a, c], i) => ({ d: ym + '-' + String(Math.max(1, now.getDate() - i)).padStart(2, '0'), a, c, n })), 'ml', '');
for (let m = 1; m <= now.getMonth(); m++) G('addTx')([{ d: now.getFullYear() + '-' + String(m).padStart(2, '0') + '-10', a: -(3e6 + m * 4e5), c: 'Ăn uống', n: 'demo' }], 'ml', '');

const nat = { t: 0, rows: [], fresh: [], wrote: [] }; // trạng thái phía điện thoại
const key = r => String(r.luc).slice(0, 19) + '|' + r.a;
const noti = (a, nd, ago) => { // ngân hàng báo: điện thoại biết ngay, máy chủ chưa nhận
  const ts = Math.floor((Date.now() - ago) / 1000) * 1000, luc = new Date(ts + 7 * 3600e3).toISOString().slice(0, 19), x = { k: luc + '|' + a, luc, a, nd, sent: 0, ts };
  nat.fresh.push(x); return x; };
const send = x => { post({}, { t: 'noti', k: props.APP_KEY, app: 'com.vnpay.vpbankonline', ts: x.ts, title: '- ' + Math.abs(x.a).toLocaleString('en-US') + ' đ', text: 'Tài khoản: 123456789\n' + x.nd }); x.sent = Date.now(); };
const natApi = {
  pend: () => JSON.stringify({ t: nat.t, rows: nat.rows, fresh: nat.fresh, wrote: nat.wrote.map(x => x.row), noti: !nat.off }),
  synced: j => { j = JSON.parse(j); nat.wrote = nat.wrote.filter(x => x.at >= j.t); if (j.t < nat.t) return; const ks = j.rows.map(key); nat.fresh = nat.fresh.filter(x => !ks.includes(x.k) && (!x.sent || x.sent > j.t)); nat.rows = j.rows; nat.t = j.t; },
  done: id => { nat.wrote = nat.wrote.filter(x => x.row.id !== id); const r = nat.rows.find(r => r.id === id), k = id.startsWith('L:') ? id.slice(2) : r && key(r); nat.rows = nat.rows.filter(r => r.id !== id && key(r) !== k); nat.fresh = nat.fresh.filter(x => x.k !== k); nat.t = Date.now(); } };

(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
  await ctx.route('https://script.google.com/**', async r => { await wait(GAS); const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: res.text }).catch(() => {}); });
  await ctx.route('http://site.test/**', r => { const p = new URL(r.request().url()).pathname.replace(/^\/so-tay\/?/, '') || 'index.html', f = path.join(__dirname, '../docs', p);
    r.fulfill({ body: fs.readFileSync(p === 'index.html' && HTML ? HTML : f), contentType: p.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const errs = [];
  // cầu nối của Android trả kết quả ngay (đồng bộ), nên giữ một bản trạng thái trong trang và báo lại cho Node
  const state = () => JSON.stringify(nat);
  const open = async () => { const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e)));
    await page.exposeFunction('__nat', (f, a) => { natApi[f](a); return state(); });
    await page.addInitScript(([k, st, src]) => { const nat = window.__st = JSON.parse(st), key = r => String(r.luc).slice(0, 19) + '|' + r.a, api = new Function('nat', 'key', 'return ' + src)(nat, key);
      window.SoTayNative = { api: () => 'AKfyTEST1234567890abcdef', key: () => k, listen() {}, notiSettings() {}, pend: () => api.pend(), synced: j => { api.synced(j); __nat('synced', j) }, done: id => { api.done(id); __nat('done', id) } }; },
      [props.WEB_KEY, state(), '{' + Object.entries(natApi).map(([n, f]) => n + ':' + f).join(',') + '}']);
    const t0 = Date.now(); await page.goto('http://site.test/so-tay/'); await page.waitForSelector('#hero .big'); page.t0 = t0; return page; };
  const push = page => page.evaluate(s => { Object.assign(window.__st, JSON.parse(s)); window.nativeFresh && nativeFresh() }, state());
  const synced = page => page.waitForFunction(() => !document.getElementById('sync').classList.contains('busy'), null, { timeout: 30000 });
  const drain = page => page.waitForFunction(() => (localStorage.getItem('st.out.v1') || '[]') === '[]', null, { timeout: 40000 });
  const amt = page => page.$eval('#pin', e => e.textContent).catch(() => '');
  const row = a => sheets.GiaoDich.rows.filter(r => r[2] === a), tb = a => sheets.ThongBao.rows.filter(r => r[5] === a);

  let page = await open(); await synced(page); await page.close(); // lần đầu: có bộ đệm
  // 1) quẹt thẻ, máy chủ đã nhận nhưng web chưa hỏi; mở app
  const x1 = noti(-67300, 'THANH TOAN QR PHUC LONG', 20000); if (HTML || process.env.SENT) send(x1);
  page = await open(); if (!HTML) await page.waitForSelector('#pin .pinc'); const ms = Date.now() - page.t0; await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${SHOT}-ngay.png` });
  if (HTML) { await page.waitForSelector('#pin .pinc'); console.log(JSON.stringify({ hienKhoanMoi_ms: Date.now() - page.t0 })); return b.close(); }
  assert(/67\.300/.test(await amt(page)), 'khoản mới phải hiện ngay'); assert(await page.$('#sync.busy'), 'lúc đó máy chủ chưa trả lời');
  // 2) máy chủ nhận xong: đổi sang id thật, không nhân đôi
  await synced(page); if (!x1.sent) send(x1); await push(page); await page.waitForTimeout(8100);
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForFunction(() => !document.querySelector('#pin [data-pid^="L:"]') && document.querySelector('#pin .pinc'), null, { timeout: 15000 });
  assert.equal(await page.$eval('#wn', e => e.textContent), '1', 'chỉ một khoản'); assert.equal(nat.fresh.length, 0);
  // 3) khoản tạm ghi ngay khi điện thoại chưa gửi xong: chờ gửi rồi ghi đúng một dòng, có khớp ngân hàng
  await page.click('#pin [data-pc="Ăn uống"]'); await drain(page); assert.equal(row(-67300).length, 1);
  const x2 = noti(-91300, 'GRAB', 3000); await push(page); await page.waitForTimeout(200); assert(/91\.300/.test(await amt(page)), 'sổ đang mở cũng hiện ngay');
  await page.click('#pin [data-pc="Di chuyển"]'); await page.waitForTimeout(8500); assert.equal(row(-91300).length, 0, 'chưa gửi thì chưa ghi');
  send(x2); await push(page); await drain(page); assert.equal(row(-91300).length, 1); assert.equal(row(-91300)[0][5], 'bank'); assert.equal(tb(-91300)[0][7], 'khop');
  await page.waitForTimeout(GAS + 1800); assert(!/91\.300/.test(await amt(page)), 'ghi rồi không hiện lại');
  // 4) ghi từ nút trên thông báo trong lúc sổ đang mở: khoản rời khay ngay
  const x3 = noti(-33700, 'GUI XE', 2000); await push(page); await page.waitForTimeout(150); assert(/33\.700/.test(await amt(page)));
  send(x3); const id3 = tb(-33700)[0][0]; G('api')({ key: props.WEB_KEY, act: 'resolve', id: id3, c: 'Di chuyển' }); natApi.done('L:' + x3.k); await push(page); await page.waitForTimeout(150);
  assert(!/33\.700/.test(await amt(page)), 'ghi từ thông báo thì khay hết');
  // 5) khoản tạm bị xử lý ở chỗ khác trước khi web gửi: không ghi đôi
  const x4 = noti(-22900, 'NUOC', 1000); await push(page); await page.waitForTimeout(150); send(x4); await push(page);
  await page.click('#pin [data-pc="Ăn uống"]'); G('api')({ key: props.WEB_KEY, act: 'resolve', id: tb(-22900)[0][0], c: 'Ăn uống' }); await drain(page); assert.equal(row(-22900).length, 1, 'không ghi đôi');
  // 6) treo khoản tạm
  const x5 = noti(-55800, 'AN TOI', 1000); await push(page); await page.waitForTimeout(150); send(x5); await push(page);
  await page.click('#pin [data-x=hold]'); await page.fill('#ht', 'đòi lại'); await page.click('#hgo'); await drain(page); assert.equal(tb(-55800)[0][7], 'treo');
  // 6b) ghi nợ từ khoản tạm khi máy chủ vừa nhận: khoản rời khay chờ, không thành khoản chi
  const x6 = noti(-44700, 'CHO MUON', 500); await push(page); await page.waitForTimeout(150); send(x6); await push(page); await page.evaluate(k => window.openPending('L:' + k), x6.k); await page.waitForTimeout(200);
  await page.click('#pin [data-x=debt]'); await page.waitForTimeout(400); await page.fill('#sheet input', 'Bạn Giả'); await page.$$eval('#sheet .btn.pri', b => b[b.length - 1].click()); await drain(page);
  assert.equal(tb(-44700)[0][7], 'sono'); assert.equal(row(-44700).length, 0);
  // 6c) đóng sổ, ghi bằng nút trên thông báo, mở lại: khoản đã nằm trong sổ ngay, đồng bộ xong vẫn một dòng; xoá rồi không hiện lại
  await page.close(); const x7 = noti(-10300, 'CHUYEN TIEN', 500); send(x7);
  const w7 = G('api')({ key: props.WEB_KEY, act: 'resolve', id: tb(-10300)[0][0], c: 'Ăn uống' }).row; natApi.done('L:' + x7.k); nat.wrote.push({ row: JSON.parse(JSON.stringify(w7)), at: Date.now() });
  page = await open(); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${SHOT}-ghi-tu-thong-bao.png` });
  const n7 = () => page.$$eval('#todayList .tx', a => a.filter(x => /10\.300/.test(x.textContent)).length);
  assert(await page.$('#sync.busy'), 'máy chủ chưa trả lời'); assert.equal(await n7(), 1, 'ghi từ thông báo phải thấy ngay');
  await synced(page); await page.waitForTimeout(200); assert.equal(await n7(), 1); assert.equal(nat.wrote.length, 0);
  // 7) điện thoại tắt thông báo của app: nói rõ và có nút bật
  nat.off = true; await push(page); await page.waitForSelector('#pendTop [data-x=noti]'); await page.waitForTimeout(5000); await page.screenshot({ path: `${out}/${SHOT}-tat-thong-bao.png` });
  assert.deepEqual(errs, []); console.log(JSON.stringify({ ok: true, hienKhoanMoi_ms: ms })); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
