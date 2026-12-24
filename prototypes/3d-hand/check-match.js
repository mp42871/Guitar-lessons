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
  const b = await launch(), page = await open(b, { width: 1280, height: 860 }), want = JSON.parse(fs.readFileSync(D + 'hand2/check.json'));
  const r = await page.evaluate(want => { const H = window.__hand, g = H.handMesh.geometry, first = new Map(), vid = (() => { const s = atob(window.HAND2.vid), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Uint16Array(u.buffer); })();
    vid.forEach((v, i) => { if (!first.has(v)) first.set(v, i); }); const res = {}, v = new THREE.Vector3();
    H.setView('front', true);
    for (const k in want) { const [c, s] = k.split('|'); H.applyX(H.poses[c][s], H.lightOf(c, s === 'pressed' ? 1 : 0)); H.scene.updateMatrixWorld(true); H.handMesh.skeleton.update(); let m = 0;
      want[k].forEach((p, i) => { const a = first.get(i * 200); if (a === undefined) return; v.fromBufferAttribute(g.attributes.position, a); H.handMesh.boneTransform(a, v); m = Math.max(m, Math.hypot(v.x - p[0], v.y - p[1], v.z - p[2])); }); res[k] = +(m * 10).toFixed(3); }
    return res; }, want);
  console.log('biggest gap between the live hand and the solved hand, mm', JSON.stringify(r)); console.log(page.logs.join('\n') || 'no errors'); await b.close();
})();
