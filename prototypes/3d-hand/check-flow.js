const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const D = '/tmp/claude-0/s/939347365559/scratchpad/', site = process.env.SITE || D + 'hand2/site', pkg = D + 'hand3d/pkgs/three-0.147.0/package', out = D + 'hand2/out';
async function open(browser, vp) {
  const page = await browser.newPage({ viewport: vp }); page.logs = [];
  page.on('pageerror', e => page.logs.push('pageerror: ' + e.message)); page.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) page.logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.147.0/**', r => r.fulfill({ path: path.join(pkg, r.request().url().split('three@0.147.0/')[1]), contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await page.route('http://hand.test/**', r => { const f = path.join(site, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); });
  await page.goto('http://hand.test/index.html'); await page.waitForFunction(() => window.__hand, null, { timeout: 60000 }); return page;
}
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
(async () => {
  const voice = false, b = await launch(), page = await open(b, { width: 1280, height: 860 }); await page.waitForFunction(() => !window.__hand.busy, null, { timeout: 30000 });
  if (!voice) await page.click('#voice');
  await page.click('[data-s="1"]');
  const t0 = Date.now();
  await page.click('#play');
  let lastCap = '', shots = 0;
  const want = [/Ring finger leads|ring finger leads/, /index finger lead/, /Count in/, /Change to <b>C/, /Change to <b>D/, /Nice work/];
  while (Date.now() - t0 < (voice ? 60000 : 200000)) {
    const s = await page.evaluate(() => ({ cap: document.querySelector('#caption').innerHTML, step: document.querySelector('[aria-current=step] b') && document.querySelector('[aria-current=step] b').textContent, chord: window.__hand.cur, play: document.querySelector('#play').textContent }));
    const capText = s.cap.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (capText !== lastCap) { console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), '|', s.step, '|', s.chord, '|', capText.slice(0, 90), '|', s.play); lastCap = capText; }
    for (let i = 0; i < want.length; i++) if (want[i] && want[i].test(s.cap)) { await page.waitForTimeout(i >= 3 ? 450 : 900); await page.locator('#view').screenshot({ path: `${out}/flow-${i}.png` }); if (i === 2 || i === 5) await page.locator('main').screenshot({ path: `${out}/flow-main-${i}.png` }); want[i] = null; }
    if (s.play === 'Play again') break;
    await page.waitForTimeout(150);
  }
  // pause / resume check
  await page.click('[data-i="2"]'); await page.waitForTimeout(1500);
  await page.click('#play'); await page.waitForTimeout(300);
  console.log('after pause:', await page.evaluate(() => [document.querySelector('#play').textContent, document.querySelector('#caption').textContent]));
  console.log(page.logs.join('\n') || 'no errors');
  await b.close();
})();
