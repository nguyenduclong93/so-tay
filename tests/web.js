// Mở web app thật trong Chromium, nối vào Apps Script giả lập. node tests/web.js <thư mục ảnh>
const { G, props, sheets } = require('./run.js');
const path = require('path'), fs = require('fs');
const { chromium } = require(require.resolve('playwright', { paths: [require('child_process').execSync('npm root -g').toString().trim()] }));
const out = process.argv[2] || '/tmp';
// thêm ít dữ liệu tháng này cho đẹp
const now = new Date(), ym = now.toISOString().slice(0, 7);
const demo = [['ăn trưa', -45000, 'Ăn uống'], ['grab', -77000, 'Di chuyển'], ['cafe với vợ', -120000, 'Vợ / Người yêu'], ['tiền nhà', -15000000, 'Gia đình'], ['xăng', -80000, 'Di chuyển'], ['cắt tóc', -100000, 'Chăm sóc cá nhân'], ['others', -20000000, 'Others'], ['phở', -50000, 'Ăn uống']];
G('addTx')(demo.map(([n, a, c], i) => ({ d: ym + '-' + String(Math.max(1, now.getDate() - i)).padStart(2, '0'), a, c, n })), 'ml', '');
for (let m = 1; m <= now.getMonth(); m++) G('addTx')([{ d: now.getFullYear() + '-' + String(m).padStart(2, '0') + '-10', a: -(3e6 + m * 4e5), c: 'Ăn uống', n: 'demo' }], 'ml', '');

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 });
  const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  await page.route('https://telegram.org/**', r => r.fulfill({ body: '' }));
  await page.route('https://script.google.com/**', async r => {
    const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } });
    await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: res.text });
  });
  await page.route('http://site.test/**', r => {
    const f = path.join(__dirname, '../docs', new URL(r.request().url()).pathname.replace(/^\/so-tay\/?/, '') || 'index.html');
    r.fulfill({ body: fs.readFileSync(fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(__dirname, '../docs/index.html')), contentType: 'text/html' });
  });
  await page.goto('http://site.test/so-tay/?a=AKfyTEST1234567890abcdef#k=' + props.WEB_KEY);
  await page.waitForSelector('.tx'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/web-thang.png', fullPage: false });
  // ghi nhanh
  await page.fill('#say', 'bún chả 55k và trà đá 5k'); await page.click('#go');
  await page.waitForSelector('#dok'); await page.screenshot({ path: out + '/web-ghinhanh.png' });
  await page.click('#dok'); await page.waitForTimeout(400);
  const n = sheets.GiaoDich.rows.filter(r => r[5] === 'web').length;
  await page.click('nav [data-v=year]'); await page.waitForSelector('#cols div'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/web-nam.png' });
  await page.click('nav [data-v=wait]'); await page.waitForTimeout(300); await page.screenshot({ path: out + '/web-cho.png' });
  await page.click('nav [data-v=set]'); await page.waitForTimeout(300); await page.screenshot({ path: out + '/web-caidat.png' });
  // khoá sai bị chặn
  const p2 = await b.newPage(); await p2.route('https://telegram.org/**', r => r.fulfill({ body: '' }));
  await p2.route('https://script.google.com/**', async r => { const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } }); await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: res.text }); });
  await p2.route('http://site.test/**', r => r.fulfill({ body: fs.readFileSync(path.join(__dirname, '../docs/index.html')), contentType: 'text/html' }));
  await p2.goto('http://site.test/so-tay/?a=AKfyTEST1234567890abcdef#k=khoasai1234567890');
  await p2.waitForTimeout(800);
  const leaked = await p2.$$eval('.tx', x => x.length);
  console.log(JSON.stringify({ webRowsSaved: n, errors: errs, wrongKeyRows: leaked }));
  await b.close();
})();
