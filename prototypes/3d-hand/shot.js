const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
// shot.js out prefix "G:angle,C:front" [scale] : clean stills of the live page
(async () => {
  const D = '/tmp/claude-0/s/939347365559/scratchpad/', site = D + 'hand2/site', pkg = D + 'hand3d/pkgs/three-0.147.0/package', [out, prefix, list, sc, js] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: +(sc || 1) }); const logs = [];
  page.on('pageerror', e => logs.push('pageerror: ' + e.message)); page.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) logs.push(m.type() + ': ' + m.text().slice(0, 1200)); });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.147.0/**', r => r.fulfill({ path: path.join(pkg, r.request().url().split('three@0.147.0/')[1]), contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await page.route('http://hand.test/**', r => { const f = path.join(site, new URL(r.request().url()).pathname); fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); });
  const t0 = Date.now(); await page.goto('http://hand.test/index.html'); await page.waitForFunction(() => window.__hand, null, { timeout: 60000 }).catch(() => logs.push('never ready'));
  if (logs.length) console.log(logs.join('\n')); if (logs.some(l => /never/.test(l))) { console.log(await page.locator('#status').textContent()); await browser.close(); return; }
  console.log('ready in', (Date.now() - t0) / 1000, 's'); await page.addStyleTag({ content: '#views,#badge,#hint{display:none!important}' });
  if (js) await page.evaluate(js);
  for (const it of list.split(',')) { const [c, v] = it.split(':');
    await page.evaluate(([c, v]) => { const H = window.__hand, up = c.endsWith('up'), k = c[0]; H.snapTo(k, !up); H.applyX(H.poses[k][up ? 'lifted' : 'pressed'], H.lightOf(k, up ? 0 : 1)); H.setView(v, true); }, [c, v]);
    await page.waitForTimeout(250); await page.locator('#view').screenshot({ path: `${out}/${prefix}-${c}-${v}.png` }); }
  if (logs.length) console.log([...new Set(logs)].join('\n')); await browser.close();
})();
