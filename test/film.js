// The short film m_place.mp4: the real page with a virtual clock (/home/claude/test/vt.js), real touch, a visible finger. 844 x 390 at 2x, 30 fps.
const X = require('./lib.js'), V = require('/home/claude/test/vt.js'), { L, C } = X, fs = require('fs'), { execFileSync } = require('child_process');
const DIR = '/tmp/bwm_film'; fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
(async () => {
  const car = L.byId('car'), S = L.steps(car), P = await X.open({ init: V.init, seed: X.save(s => { s.lang = 'tr'; s.sets.car.pieces = X.upto(car, 7); s.sets.car.step = 7; }) }), { p, T, send } = P; let n = 0;
  await T(() => { const d = document.createElement('div'); d.id = 'finger'; d.style.cssText = 'position:fixed;left:-99px;top:-99px;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.45);border:3px solid #fff;box-shadow:0 0 0 2px rgba(29,36,48,.55);z-index:99999;pointer-events:none'; document.body.appendChild(d); window.__curShow = false; });
  const fin = (x, y, on) => T(a => { const d = document.getElementById('finger'); d.style.left = a[0] + 'px'; d.style.top = a[1] + 'px'; d.style.transform = a[2] ? 'scale(.85)' : 'scale(1.1)'; d.style.opacity = a[2] ? 1 : 0.55; }, [x, y, on]);
  const pump = async k => { for (let i = 0; i < k; i++) await T(() => window.__vt.step(1000 / 30)); };
  const snap = async (k = 1) => { for (let i = 0; i < k; i++) { await pump(1); await p.screenshot({ path: DIR + '/' + String(n++).padStart(5, '0') + '.jpg', type: 'jpeg', quality: 92 }); } };
  const ease = t => t * t * (3 - 2 * t); let at = [600, 330];
  const fly = async (x, y, k) => { const a = at; for (let i = 1; i <= k; i++) { const e = ease(i / k); at = [a[0] + (x - a[0]) * e, a[1] + (y - a[1]) * e]; await fin(at[0], at[1], false); await snap(); } };
  const press = async sel => { const b = await p.locator(sel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await fly(x, y, 11); await fin(x, y, true); await send('touchStart', [[x, y]]); await snap(2); await send('touchEnd', []); await fin(x, y, false); await snap(7); };
  const drag = async (to, k) => { await fin(at[0], at[1], true); await send('touchStart', [at]); await snap(2); const a = at; for (let i = 1; i <= k; i++) { const e = ease(i / k); at = [a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e]; await fin(at[0], at[1], true); await send('touchMove', [at]); await snap(); } await snap(5); await send('touchEnd', []); await fin(at[0], at[1], false); await snap(9); };
  await X.sleep(2500); await p.locator('.set[data-id=car]').tap(); for (let i = 0; i < 25; i++) { await pump(2); await X.sleep(60); }
  await fin(at[0], at[1], false); await snap(20);
  const st = await T(() => [BF.mobil._t.cam(), BF.mobil._t.view()]), E = car.pieces[S[7].pieces[0]], key = C.partKey(E);
  await press(`.tile[data-key="${key}"]`);
  // drag it over the middle of its place, one stud off; turn it; one or two arrows; place
  const lift = await T(() => BF.mobil._t.lift()), a = L.project(st[0], st[1], [E.x + 2.5, E.y * C.LY, E.z + 3.5]);
  await fly(430, 285, 9); await drag([a.x, a.y + lift], 34);
  await press('#turnBtn');
  for (let i = 0; i < 6; i++) { const g = await T(() => BF.mobil._t.hand().g), dx = Math.sign(E.x - g.x), dz = Math.sign(E.z - g.z); if (!dx && !dz) break; const id = [['nR', 1, 0], ['nL', -1, 0], ['nU', 0, 1], ['nD', 0, -1]].find(q => { const d = L.slideDir(st[0].yaw, q[1], q[2]); return dx ? d[0] === dx : d[1] === dz; })[0]; await press('#' + id); }
  await press('#placeBtn'); await snap(8);
  const E2 = car.pieces[S[7].pieces[1]], b = L.project(st[0], st[1], [E2.x + 0.5, E2.y * C.LY, E2.z + 2.5]), l2 = await T(() => BF.mobil._t.lift()); await fly(470, 290, 10); await drag([b.x, b.y + l2], 26); await press('#placeBtn'); await fly(600, 300, 10); await snap(22);
  const ps = await T(() => BF.mobil._t.sub().pieces); console.log('frames', n, 'seconds', (n / 30).toFixed(1), 'both placed right', S[7].pieces.slice(0, 2).every(i => ps.some(q => C.samePiece(q, car.pieces[i]))), 'errors', JSON.stringify(P.errs)); await P.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', DIR + '/%05d.jpg', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', X.OUT + 'm_place.mp4']);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', X.OUT + 'm_place.mp4', '-vf', 'fps=1,scale=560:-1,tile=3x5', '-frames:v', '1', X.OUT + 'd_film.png']);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
