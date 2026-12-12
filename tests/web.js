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
    r.fulfill({ body: fs.readFileSync(fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(__dirname, '../docs/index.html')), contentType: 'text/html' });
  });
  // một khoản ngân hàng chưa nhập, 40 phút trước
  post({}, { t: 'noti', k: props.APP_KEY, app: 'com.vnpay.vpbankonline', ts: Date.now() - 40 * 60000, title: 'VPBank', text: 'TK 123456789 -64,000 VND. ND: THANH TOAN QR PHUC LONG' });
  // chế độ app Android: cầu nối giả lập
  await page.addInitScript(k => { window.SoTayNative = { api: () => 'AKfyTEST1234567890abcdef', key: () => k, listen: () => setTimeout(() => window.onNativeSpeech('bún chả 55k và trà đá 5k', false), 300) }; }, props.WEB_KEY);
  await page.goto('http://site.test/so-tay/');
  await page.waitForSelector('#hero .big'); await page.waitForSelector('#pendTop .pend');
  if (await page.$('#splash:not(.hide)')) { await page.screenshot({ path: out + '/sau-man-cho.png' }); await page.waitForSelector('#splash', { state: 'hidden' }); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/sau-mo-app.png' });
  // nói qua nút mic -> bấm "Lưu ngay" khi còn đang nhận diện
  await page.click('#mic'); await page.waitForSelector('#lsave:not([disabled])'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/sau-dang-nghe.png' });
  await page.click('#lsave'); await page.waitForSelector('#todayList .tx.new'); await page.waitForTimeout(400);
  const n = sheets.GiaoDich.rows.filter(r => r[5] === 'web').length;
  await page.screenshot({ path: out + '/sau-da-ghi.png' });
  await page.waitForTimeout(6500);
  // trả lời khoản chờ: "Khoản khác" -> gõ -> Ghi
  await page.click('#pendTop .pend [data-x=say]'); await page.fill('#pt', 'trà sữa với đồng nghiệp'); await page.click('#pgo'); await page.waitForTimeout(600);
  const pendLeft = await page.$$eval('#pendTop .pend', x => x.length);
  await page.click('nav [data-v=rp]'); await page.waitForSelector('#rp .hfig svg path'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/web-thang.png' });
  await page.click('#dn [data-lv="1"]'); await page.waitForTimeout(200);
  await page.$eval('#dn path:nth-child(2)', e => e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await page.waitForTimeout(450);
  await page.$eval('#dn', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/web-banh.png' });
  await page.evaluate(() => scrollTo(0, 0));
  await page.click('#cal [data-d="' + (now.getDate() - 1) + '"]'); await page.waitForSelector('#daybox .daybox');
  await page.$eval('#daybox', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-cham-ngay.png' });
  await page.evaluate(() => scrollTo(0, 0));
  await page.click('.seg [data-mode=y]'); await page.waitForSelector('#ybars .col'); await page.waitForTimeout(200);
  await page.click('#ybars .col:last-of-type'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-nam.png' });
  await page.click('nav [data-v=tx]'); await page.waitForSelector('#txList .tx'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-giaodich.png' });
  await page.click('#txList .tx'); await page.waitForSelector('#sheet .cpick'); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/web-sua.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('nav [data-v=set]'); await page.waitForTimeout(300); await page.screenshot({ path: out + '/web-caidat.png' });
  // khoá sai bị chặn
  const p2 = await b.newPage();   await p2.route('https://script.google.com/**', async r => { const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: res.text }); });
  await p2.route('http://site.test/**', r => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '../docs/index.html')), contentType: 'text/html' }));
  await p2.goto('http://site.test/so-tay/?a=AKfyTEST1234567890abcdef#k=khoasai1234567890');
  await p2.waitForTimeout(800);
  const leaked = await p2.$$eval('button.tx', x => x.length);
  console.log(JSON.stringify({ webRowsSaved: n, pendLeft, bankRows: sheets.GiaoDich.rows.filter(r => r[5] === 'bank').length, errors: errs, wrongKeyRows: leaked }));
  await b.close();
})();
