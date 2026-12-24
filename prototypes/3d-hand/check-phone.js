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
  const b = await launch(), page = await open(b, { width: 390, height: 844 }); await page.waitForFunction(() => !window.__hand.busy, null, { timeout: 30000 });
  console.log('phone scroll width', await page.evaluate(() => document.documentElement.scrollWidth)); await page.screenshot({ path: out + '/phone.png' }); console.log(page.logs.join('\n') || 'no errors'); await b.close();
})();
