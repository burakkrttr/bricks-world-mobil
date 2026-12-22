// Shared by the touch scripts: a server for /home/claude/bw-mobil on 127.0.0.1, a touch phone, real touch input through CDP.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/home/claude/bw-mobil';
exports.ROOT = ROOT; exports.OUT = ROOT + '/test/out/';
exports.C = require(ROOT + '/shared/core.js'); exports.L = require(ROOT + '/mobil-logic.js');
exports.sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
exports.serve = () => new Promise(res => {   // the server lives in this process and ends with it
  const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
  s.listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port + '/', stop: () => s.close() }));
});
exports.open = async (o = {}) => {
  const srv = await exports.serve();
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await br.newContext(Object.assign({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'tr-TR' }, o.ctx || {}));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => o.fonts ? r.continue() : r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  if (o.init) await ctx.addInitScript(o.init);
  await ctx.addInitScript(v => { if (!sessionStorage.getItem('seeded')) { for (const k in v) localStorage.setItem(k, v[k]); sessionStorage.setItem('seeded', '1'); } }, o.seed || {});
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('dialog', d => { errs.push('DIALOG'); d.dismiss(); });
  p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) errs.push(m.type() + ' ' + m.text()); });
  p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const cdp = await ctx.newCDPSession(p);
  await p.goto(srv.url); await p.waitForFunction(() => window.BF && BF.mobil && BF.mobil._t.ready, null, { polling: 50 });
  const T = (fn, a) => p.evaluate(fn, a);
  const idle = () => p.waitForFunction(() => !BF.mobil._t.busy(), null, { timeout: 120000, polling: 30 });
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i + 1, radiusX: 8, radiusY: 8 })) });
  const drag = async (path, o2 = {}) => { await send('touchStart', [path[0]]); for (const q of path.slice(1)) { await send('touchMove', [q]); if (o2.pause) await exports.sleep(o2.pause); } if (o2.hold) await o2.hold(); await send('touchEnd', []); };
  const line = (a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  const pinch = async (a0, b0, a1, b1, n = 8) => { await send('touchStart', [a0]); await send('touchStart', [a0, b0]); const A = line(a0, a1, n), B = line(b0, b1, n); for (let i = 1; i <= n; i++) await send('touchMove', [A[i], B[i]]); await send('touchEnd', []); };
  const tap = async sel => { await p.locator(sel).first().tap(); };
  return { p, T, idle, send, drag, line, pinch, tap, errs, ctx, br, srv, cdp, shot: n => p.screenshot({ path: exports.OUT + n }), close: async () => { await br.close(); srv.stop(); } };
};
exports.upto = (b, n) => exports.L.steps(b).slice(0, n).flatMap(s => s.pieces.map(i => Object.assign({}, b.pieces[i])));
exports.save = fn => { const s = exports.L.fresh(); s.sound = false; fn(s); return { 'bricksworld.mobil.v1': JSON.stringify(s) }; };
