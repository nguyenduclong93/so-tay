// Đo thời gian mở app trong điều kiện mạng giả lập (chế độ app Android). node tests/speed.js
// Trang GitHub Pages trễ PAGE ms, font trễ FONT ms, Apps Script trễ GAS ms mỗi lượt gọi.
const { G, props } = require('./run.js');
const path = require('path'), fs = require('fs');
const { chromium } = require(require.resolve('playwright', { paths: [require('child_process').execSync('npm root -g').toString().trim()] }));
const PAGE = +process.env.PAGE || 500, FONT = +process.env.FONT || 400, GAS = +process.env.GAS || 2500;
const now = new Date();
for (let m = 0; m < 12; m++) { const d = new Date(now.getFullYear(), now.getMonth() - m, 5); G('addTx')(Array.from({ length: 120 }, (_, i) => ({ d: d.toISOString().slice(0, 8) + String(1 + i % 27).padStart(2, '0'), a: -50000 - i * 100, c: 'Ăn uống', n: 'demo ' + i })), 'ml', ''); }
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
  let gasBytes = 0, gasCalls = 0;
  await ctx.route('https://script.google.com/**', async r => { await wait(GAS); const res = G('doPost')({ parameter: {}, postData: { contents: r.request().postData() } }); gasBytes += res.text.length; gasCalls++; await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: res.text }); });
  await ctx.route('https://fonts.googleapis.com/**', async r => { await wait(FONT); r.fulfill({ body: '/* font */', contentType: 'text/css' }); });
  await ctx.route('https://fonts.gstatic.com/**', r => r.abort());
  await ctx.route('https://site.test/**', async r => { await wait(PAGE); const p = new URL(r.request().url()).pathname.replace(/^\/so-tay\/?/, '') || 'index.html'; const f = path.join(__dirname, '../docs', p);
    const ok = fs.existsSync(f) && fs.statSync(f).isFile(); r.fulfill({ body: fs.readFileSync(ok ? f : path.join(__dirname, '../docs/index.html')), contentType: p.endsWith('.js') ? 'text/javascript' : p.endsWith('.json') || p.endsWith('webmanifest') ? 'application/json' : p.endsWith('.png') ? 'image/png' : 'text/html' }); });
  await ctx.addInitScript(k => { window.SoTayNative = { api: () => 'AKfyTEST1234567890abcdef', key: () => k, listen() {} }; }, props.WEB_KEY);
  const out = {};
  for (const lan of ['lần đầu', 'lần 2', 'lần 3']) {
    const page = await ctx.newPage(); gasBytes = 0; gasCalls = 0; const t0 = Date.now();
    await page.goto('https://site.test/so-tay/', { waitUntil: 'commit' });
    await page.waitForFunction(() => { const e = document.querySelector('#hero .big'); const s = document.getElementById('splash'); return e && e.offsetParent && (!s || s.classList.contains('hide')); }, null, { timeout: 30000, polling: 20 });
    const seen = Date.now() - t0;
    await page.waitForFunction(() => /đã đồng bộ/.test(document.getElementById('sync').textContent), null, { timeout: 30000, polling: 50 });
    out[lan] = { thaySo_ms: seen, dongBoXong_ms: Date.now() - t0, goiAppsScript: gasCalls, KB: Math.round(gasBytes / 1024) };
    await page.waitForTimeout(500); await page.close();
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
