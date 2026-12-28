// Mở web app thật trong Chromium, nối vào Apps Script giả lập. node tests/web.js <thư mục ảnh>
const { G, props, sheets, post } = require('./run.js');
const path = require('path'), fs = require('fs');
const { chromium } = require(require.resolve('playwright', { paths: [require('child_process').execSync('npm root -g').toString().trim()] }));
const out = process.argv[2] || '/tmp';
// thêm ít dữ liệu tháng này cho đẹp
const now = new Date(), ym = now.toISOString().slice(0, 7);
const demo = [['ăn trưa', -45000, 'Ăn uống'], ['grab', -77000, 'Di chuyển'], ['cafe với vợ', -120000, 'Gia đình'], ['tiền nhà', -15000000, 'Gia đình'], ['xăng', -80000, 'Di chuyển'], ['cắt tóc', -100000, 'Sức khỏe & Cá nhân'], ['others', -20000000, 'Others'], ['phở', -50000, 'Ăn uống']];
G('addTx')(demo.map(([n, a, c], i) => ({ d: ym + '-' + String(Math.max(1, now.getDate() - i)).padStart(2, '0'), a, c, n })), 'ml', '');
for (let m = 1; m <= now.getMonth(); m++) G('addTx')([{ d: now.getFullYear() + '-' + String(m).padStart(2, '0') + '-10', a: -(3e6 + m * 4e5), c: 'Ăn uống', n: 'demo' }], 'ml', '');

if (fs.readFileSync(path.join(__dirname, '../core/parser.js'), 'utf8') !== fs.readFileSync(path.join(__dirname, '../docs/parser.js'), 'utf8')) { console.error('docs/parser.js khác core/parser.js: chạy scripts/build-gs.sh'); process.exit(1); }
(async () => {
  const b = await chromium.launch();
  const [vw, vh] = (process.env.VP || '400x860').split('x').map(Number);
  const page = await b.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2 });
  const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await page.route('https://script.google.com/**', async r => {
    const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } });
    await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: res.text });
  });
  await page.route('http://site.test/**', r => {
    const f = path.join(__dirname, '../docs', new URL(r.request().url()).pathname.replace(/^\/so-tay\/?/, '') || 'index.html');
    const ff = fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(__dirname, '../docs/index.html');
    r.fulfill({ body: fs.readFileSync(ff), contentType: ff.endsWith('.js') ? 'text/javascript' : 'text/html' });
  });
  // một khoản ngân hàng chưa nhập, 40 phút trước
  post({}, { t: 'noti', k: props.APP_KEY, app: 'com.vnpay.vpbankonline', ts: Date.now() - 40 * 60000, title: 'VPBank', text: 'TK 123456789 -64,000 VND. ND: THANH TOAN QR PHUC LONG' });
  // chế độ app Android: cầu nối giả lập
  await page.addInitScript(k => { window.SoTayNative = { api: () => 'AKfyTEST1234567890abcdef', key: () => k, listen: () => setTimeout(() => window.onNativeSpeech('bún chả 55k và trà đá 5k', false), 300), widget: j => { window.__w = JSON.parse(j); } }; }, props.WEB_KEY);
  await page.goto('http://site.test/so-tay/');
  await page.waitForSelector('#hero .big'); await page.waitForSelector('#pin .pinc');
  if (await page.$('#splash:not(.hide)')) { await page.screenshot({ path: out + '/sau-man-cho.png' }); await page.waitForSelector('#splash', { state: 'hidden' }); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/sau-mo-app.png' });
  // nói qua nút mic -> bấm "Lưu ngay" khi còn đang nhận diện
  await page.click('#mic'); await page.waitForSelector('#lsave:not([disabled])'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/sau-dang-nghe.png' });
  const drain = () => page.waitForFunction(() => (localStorage.getItem('st.out.v1') || '[]') === '[]', null, { timeout: 30000 });
  const t0 = Date.now(); await page.click('#lsave'); await page.waitForSelector('#todayList .tx.new'); const instantMs = Date.now() - t0; await page.waitForTimeout(400);
  await drain(); const n = sheets.GiaoDich.rows.filter(r => r[5] === 'web').length;
  // widget heo đất: web đưa số tóm tắt cho app (hôm nay gồm 2 khoản vừa nói, có khoản chờ)
  await page.waitForTimeout(500); const w = await page.evaluate(() => window.__w);
  const widget = !!w && w.today >= 60000 && w.cur >= 60000 && w.pend >= 1 && /^\d{4}-\d{2}$/.test(w.m) && w.hide === 0;
  await page.click('#setBtn'); await page.waitForSelector('#wcard:not(.hide)'); await page.click('#wshow'); await page.waitForTimeout(600);
  const wHide = (await page.evaluate(() => window.__w.hide)) === 1;
  await page.$eval('#wcard', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.screenshot({ path: out + '/sau-cai-dat-widget.png' });
  await page.click('#wshow'); await page.waitForTimeout(600); await page.click('[data-go=home]'); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/sau-da-ghi.png' });
  await page.waitForTimeout(6500);
  // treo khoản chờ kèm việc cần nhắc: khay thu thành một dòng, chạm mở lại; bỏ treo thì về như cũ
  await page.click('#pin [data-x=hold]'); await page.waitForSelector('#ht'); await page.fill('#ht', 'đòi lại tiền bạn'); await page.waitForTimeout(350);
  await page.screenshot({ path: out + '/sau-treo-nhap.png' });
  await page.click('#hgo'); await page.waitForTimeout(700);
  await page.screenshot({ path: out + '/sau-treo-khoan-ke.png' }); // khoản treo xếp sau, khoản kế tiếp hiện lên
  await page.waitForTimeout(4500);
  await page.click('#pin [data-x=hold]'); await page.waitForSelector('#ht'); await page.fill('#ht', 'hỏi lại phí này'); await page.click('#hgo');
  await page.waitForSelector('#pin .pinc.pmini'); await drain(); await page.waitForTimeout(4800); // chờ thông báo nổi tắt để ảnh rõ
  const heldOk = sheets.ThongBao.rows.filter(r => r[7] === 'treo').length === 2 && sheets.ThongBao.rows.some(r => r[10] === 'đòi lại tiền bạn') && await page.$eval('#wn', e => e.classList.contains('hide'));
  await page.screenshot({ path: out + '/sau-treo-khay.png' });
  await page.click('#pin .pinc.pmini'); await page.waitForSelector('#pin .nh'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/sau-treo-mo.png' });
  await page.click('#pin [data-x=hold]'); await page.waitForSelector('#hoff'); await page.waitForTimeout(350); await page.click('#hoff'); await page.waitForTimeout(300); await drain();
  const unheld = !(await page.$('#pin .pinc.pmini')) && sheets.ThongBao.rows.filter(r => r[7] === 'treo').length === 1;
  await page.waitForTimeout(4500);
  // trả lời khoản chờ: "Khoản khác" -> gõ -> Ghi
  await page.click('#pin [data-x=say]'); await page.fill('#pt', 'trà sữa với đồng nghiệp'); await page.click('#pgo'); await page.waitForTimeout(600);
  const pendLeft = await page.$$eval('#pin .pinc', x => x.length);
  await page.click('nav [data-v=rp]'); await page.waitForSelector('#rp .hfig svg path'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/web-thang.png' });
  await page.click('#dn [data-lv="1"]'); await page.waitForTimeout(200);
  await page.$eval('#dn path:nth-child(2)', e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await page.waitForTimeout(450);
  await page.$eval('#dn', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/web-banh.png' });
  await page.evaluate(() => scrollTo(0, 0));
  await page.click('#cal [data-d="' + (now.getDate() - 1) + '"]'); await page.waitForSelector('#daybox .daybox');
  const calSum = await page.evaluate(() => { const e = document.querySelector('#cal .sel small'), d = t => t.replace(/\D/g, ''); return !!e && /k$/.test(e.textContent) && +d(e.textContent) === Math.round(d(document.querySelector('#daybox .dh .num').textContent) / 1000) && new Set([...document.querySelectorAll('#cal small')].map(x => x.style.transform)).size === 1 && [...document.querySelectorAll('#cal small')].every(x => x.getBoundingClientRect().width <= x.parentNode.getBoundingClientRect().width); });
  await page.$eval('#daybox', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-cham-ngay.png' });
  await page.evaluate(() => scrollTo(0, 0));
  await page.click('.seg [data-mode=y]'); await page.waitForSelector('#ybars .col'); await page.waitForTimeout(200);
  await page.click('#ybars .col:last-of-type'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-nam.png' });
  await page.click('nav [data-v=tx]'); await page.waitForSelector('#txList .tx'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-giaodich.png' });
  // lọc nhóm: đủ 9 nhóm + Ngân hàng trong khung nhìn, không kéo ngang; chạm là lọc, Bỏ lọc là về đủ
  const all0 = await page.$$eval('#txList .tx', x => x.length);
  const noScroll = await page.$eval('#fchips', e => e.scrollWidth <= e.clientWidth && e.children.length === 10 && [...e.children].every(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && c.querySelector('.l').scrollWidth <= c.querySelector('.l').clientWidth; }));
  await page.click('#fchips [data-c="Di chuyển"]'); await page.waitForTimeout(300);
  const some = await page.$$eval('#txList .tx', x => x.length);
  await page.screenshot({ path: out + '/web-loc-nhom.png' });
  await page.click('#fsum [data-f=all]'); await page.waitForTimeout(150);
  const filterOk = noScroll && some > 0 && some < all0 && await page.$$eval('#txList .tx', x => x.length) === all0 && await page.$eval('#fsum', e => e.classList.contains('hide'));
  // đang nghe mà không tiện nói: Gõ tay mở ô gõ, giữ chữ đã nghe
  await page.click('#mic'); await page.waitForSelector('#lsave:not([disabled])'); await page.click('#ltype'); await page.waitForSelector('#tt'); await page.waitForTimeout(400);
  const typeOk = (await page.inputValue('#tt')).includes('bún chả') && await page.$eval('#listen', e => e.classList.contains('hide'));
  await page.screenshot({ path: out + '/web-go-tay.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await drain(); // khoản ngân hàng vừa được máy chủ nhận (id đổi): chạm vào vẫn phải mở được ngay
  await page.click('#txList .tx'); await page.waitForSelector('#sheet .cpick', { timeout: 3000 }); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/web-sua.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('nav [data-v=home]'); await page.waitForTimeout(300); await page.click('#setBtn'); await page.waitForTimeout(400); await page.screenshot({ path: out + '/web-caidat.png' });
  // hoàn tác: xoá rồi hoàn tác thì sổ còn nguyên; xoá thật thì sổ bớt một dòng; ghi rồi hoàn tác thì sổ không thêm
  const cnt = () => sheets.GiaoDich.rows.length;
  await page.click('nav [data-v=tx]'); await page.waitForTimeout(300); await drain();
  const c0 = cnt();
  await page.click('#txList .tx'); await page.waitForSelector('#edel'); await page.waitForTimeout(350); await page.$eval('#edel', e => e.click()); await page.waitForTimeout(250);
  await page.screenshot({ path: out + '/sau-xoa-hoan-tac.png' });
  await page.click('#snackB'); await page.waitForTimeout(300); await drain();
  const undoDel = cnt() === c0 && await page.$$eval('#txList .tx', x => x.length);
  await page.click('#txList .tx'); await page.waitForSelector('#edel'); await page.waitForTimeout(350); await page.$eval('#edel', e => e.click()); await drain();
  const realDel = cnt() === c0 - 1;
  await page.click('nav [data-v=home]'); await page.waitForTimeout(300);
  await page.click('#typeBtn'); await page.fill('#tt', 'nước 10k'); await page.click('#tgo'); await page.waitForSelector('#todayList .tx.new'); await page.click('#snackB'); await page.waitForTimeout(300); await drain();
  const undoAdd = cnt() === c0 - 1 && !(await page.$('#todayList .tx.new'));
  await page.click('#typeBtn'); await page.fill('#tt', 'nước 10k'); await page.click('#tgo'); await page.waitForSelector('#todayList .tx.new'); await drain();
  const add2 = cnt() === c0 && sheets.GiaoDich.rows.some(r => String(r[0]).startsWith('w'));
  // sổ nợ: ghi nợ từ khoản ngân hàng chờ (không thành khoản chi), ghi tay, trả một phần, nhắc khi đến hạn
  const gd0 = cnt();
  post({}, { t: 'noti', k: props.APP_KEY, app: 'com.vnpay.vpbankonline', ts: Date.now() - 5 * 60000, title: '- 450,000 đ', text: 'Tài khoản: ****42\nSố dư: 1,000,000 đ\nCHUYEN TIEN CHO BAN VAY' });
  const vay = G('api')({ act: 'pending', key: props.WEB_KEY }).rows.find(r => r.a === -450000);
  await page.click('nav [data-v=home]'); await page.evaluate(id => window.openPending(id), vay.id); await page.waitForSelector('#pin [data-x=debt]'); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/sau-khay-ghi-no.png' });
  await page.click('#pin [data-x=debt]'); await page.waitForSelector('#ft'); await page.fill('#ft', 'Bạn A'); await page.click('#fh [data-h="14"]'); await page.waitForTimeout(350);
  await page.screenshot({ path: out + '/sau-ghi-no-tu-khay.png' });
  await page.click('#fgo'); await page.waitForTimeout(300); await drain();
  const so = () => (sheets.SoNo ? sheets.SoNo.rows.slice(1) : []);
  const fromPend = so().filter(r => r[2] === 'Bạn A' && +r[3] === 450000 && r[10] === vay.id).length === 1 && cnt() === gd0 && sheets.ThongBao.rows.find(r => r[0] === vay.id)[7] === 'sono' && !(await page.$$eval('#pin .pinc', x => x.some(e => e.dataset.pid === undefined)));
  await page.waitForTimeout(4500);
  await page.click('#noBtn'); await page.waitForSelector('#noBody .tx'); await page.click('#noAdd'); await page.waitForSelector('#fk');
  await page.click('#fk [data-k=no]'); await page.fill('#ft', 'Cửa hàng xe'); await page.fill('#fa', '1tr2'); await page.fill('#fn', 'sửa xe ghi nợ'); await page.waitForTimeout(350);
  await page.screenshot({ path: out + '/sau-ghi-no-tay.png' });
  await page.click('#fgo'); await page.waitForTimeout(300); await drain(); await page.waitForTimeout(4500);
  await page.screenshot({ path: out + '/sau-so-no.png' });
  await page.click('#noBody [data-d]'); await page.waitForSelector('#sheet [data-a=part]'); await page.waitForTimeout(350);
  await page.screenshot({ path: out + '/sau-no-chi-tiet.png' });
  const first = await page.$eval('#sheet h3', e => e.textContent);
  await page.click('#sheet [data-a=part]'); await page.fill('#pa', '200k'); await page.click('#pgo2'); await page.waitForTimeout(300); await drain();
  const part = so().some(r => r[2] === first && +r[4] === 200000);
  // khoản đến hạn: mở app là hiện bảng nhắc (một lần mỗi ngày)
  const yest = new Date(Date.now() - 864e5 + 7 * 36e5).toISOString().slice(0, 10);
  G('api')({ act: 'debtSave', key: props.WEB_KEY, d: { id: 'wduetest1', k: 'cho', t: 'Anh Nam', a: 3000000, h: yest, n: 'mượn mua điện thoại' } });
  await page.evaluate(() => localStorage.removeItem('st.noSeen')); await page.reload(); await page.waitForSelector('#sheet.on [data-a=open]', { timeout: 15000 }); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/sau-popup-den-han.png' });
  await page.click('#sheet [data-a=later]'); await page.waitForTimeout(400);
  await page.$eval('#noCard', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/sau-the-so-no.png' });
  await page.reload(); await page.waitForTimeout(1500); const once = !(await page.$('#sheet.on'));
  const debtOk = { fromPend, part, once, rows: so().length };
  // khoá sai bị chặn
  const p2 = await b.newPage();   await p2.route('https://script.google.com/**', async r => { const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: res.text }); });
  await p2.route('http://site.test/**', r => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '../docs/index.html')), contentType: 'text/html' }));
  await p2.goto('http://site.test/so-tay/?a=AKfyTEST1234567890abcdef#k=khoasai1234567890');
  await p2.waitForTimeout(800);
  const leaked = await p2.$$eval('button.tx', x => x.length);
  console.log(JSON.stringify({ filterOk, typeOk, calSum, debtOk, widget, wHide, heldOk, unheld, instantMs, undoDel, realDel, undoAdd, add2, webRowsSaved: n, pendLeft, bankRows: sheets.GiaoDich.rows.filter(r => r[5] === 'bank').length, errors: errs, wrongKeyRows: leaked }));
  await b.close();
})();
