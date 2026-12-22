// Measures every control at every size, in both languages: 44 px targets, nothing overlaps, nothing is cut off; also with a notch.
const X = require('./lib.js'), { L } = X; const SIZES = [[640, 360], [667, 375], [844, 390], [915, 412], [1180, 820], [740, 322]];
const measure = () => {
  const out = [], W = innerWidth, H = innerHeight, vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => Math.round(v * 10) / 10); }, name = e => e.id || e.className + ':' + e.textContent.slice(0, 12);
  const top = !document.getElementById('dlg').hidden ? '#dlg' : !document.getElementById('menu').hidden ? '#menu' : !document.getElementById('book').hidden ? '#book' : document.getElementById('home').hidden ? '#build' : '#home', root = document.querySelector(top);
  const btns = [...root.querySelectorAll('button')].filter(vis);
  btns.forEach(e => { const b = box(e); if (b[2] - b[0] < 43.9 || b[3] - b[1] < 43.9) out.push('small ' + name(e) + ' ' + b); if (!e.closest('.scroll') && (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H)) out.push('off screen ' + name(e) + ' ' + b); });
  const cross = (a, b) => a[0] < b[2] - 0.5 && b[0] < a[2] - 0.5 && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5;
  const blocks = top === '#build' ? ['back', 'pill', 'viewBtn', 'buildMenu', 'card', 'tray', 'turnBtn', 'flipBtn', 'undoBtn', 'offBtn', 'nU', 'nL', 'nR', 'nD', 'placeBtn', 'note'].map(i => document.getElementById(i)) : top === '#book' ? [root.querySelector('.panel'), ...['bPrev', 'bNext', 'bClose'].map(i => document.getElementById(i))] : btns.filter(e => !e.closest('.scroll'));
  const bl = blocks.filter(e => e && vis(e)); for (let i = 0; i < bl.length; i++) for (let j = i + 1; j < bl.length; j++) if (cross(box(bl[i]), box(bl[j]))) out.push('overlap ' + name(bl[i]) + ' / ' + name(bl[j]) + ' ' + box(bl[i]) + ' | ' + box(bl[j]));
  bl.forEach(e => { const b = box(e); if (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H) out.push('off screen ' + name(e) + ' ' + b); });
  // texts: nothing wider or taller than its box (a set's name may end in …)
  root.querySelectorAll('button, #pill, .parts, .part, .side, .txt, .box, .sheet, .row, h1, h2, p, .need, .nav, .num, .chap').forEach(e => { if (!vis(e) || e.closest('#tiles')) return; if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('text cut ' + name(e) + ' ' + e.scrollWidth + '>' + e.clientWidth); if (e.scrollHeight > e.clientHeight + 2 && e.clientHeight && !e.matches('#cPic')) out.push('too tall ' + name(e) + ' ' + e.scrollHeight + '>' + e.clientHeight); });
  root.querySelectorAll('.parts, #cPic, .nav, .side > *, .panel > *').forEach(e => { const b = box(e), q = box(e.parentElement); if (vis(e) && (b[2] > q[2] + 0.5 || b[3] > q[3] + 0.5)) out.push('sticks out ' + name(e) + ' ' + b + ' of ' + q); });
  root.querySelectorAll('.tile').forEach(e => { const b = box(e); [...e.children].forEach(c => { const d = box(c); if (d[2] > b[2] || d[0] < b[0]) out.push('tile ' + e.dataset.key); }); const [c, d] = e.children; if (cross(box(c), box(d))) out.push('tile overlap ' + e.dataset.key); });
  if (top === '#build') { const c = box(document.getElementById('cPic')); out.pic = [Math.round(c[2] - c[0]), Math.round(c[3] - c[1])]; }
  return { top, out, pic: out.pic, n: btns.length };
};
(async () => {
  let bad = 0; const errs = [];
  for (const [W, H] of SIZES) for (const lang of ['tr', 'en']) for (const notch of (W === 844 ? [0, 47] : [0])) {
    // a step with three different parts in a large set with a long name
    const wm = L.byId('windmill'), at = L.steps(wm).findIndex((s, i) => i > 9 && L.stepParts(wm, i).length === 3), cs = L.byId('castle'), at2 = L.steps(cs).findIndex((s, i) => i > 99 && L.stepParts(cs, i).length === 3);
    const P = await X.open({ fonts: true, seed: X.save(s => { s.lang = lang; s.sets.windmill.pieces = X.upto(wm, at); s.sets.windmill.step = at; s.sets.castle.step = at2; s.sets.car.pieces = X.upto(L.byId('car'), 6).concat([Object.assign({}, L.byId('car').pieces[41], { x: 0, y: 0, z: 0 })]); s.sets.car.step = 6; }), ctx: { viewport: { width: W, height: H } } }), { p, T, tap, idle } = P;
    if (notch) await p.addStyleTag({ content: `:root{--sl:${notch}px;--sr:${notch}px;--sb:21px}` });
    const rep = async (what) => { const r = await T(measure); if (r.out.length) { bad += r.out.length; console.log('  ' + [W, H, lang, notch, what].join(' ') + '\n    ' + r.out.join('\n    ')); } return r; };
    await idle(); await T(() => document.fonts.ready); await rep('home'); if (W === 640 && lang === 'en') await P.shot('d_home_640_en.png');
    if (W === 1180 && lang === 'tr') await P.shot('d_home_tab.png');
    await tap('.set[data-id=windmill]'); await idle(); const r = await rep('build, three parts'); if (lang === 'tr') console.log(W + 'x' + H + (notch ? ' notch' : ''), 'step picture', r.pic, 'free view', JSON.stringify(await T(() => BF.mobil._t.view().free)));
    await tap('.tile.now'); await idle(); if (lang === 'tr') await P.shot((notch ? 'd_notch' : 'd_' + W) + '.png'); await tap('.tile[aria-pressed=true]');
    await tap('#offBtn'); await rep('take off'); await tap('#offBtn'); await tap('#cPic'); await X.sleep(250); await rep('booklet'); if (lang === 'tr' && !notch) await P.shot('d_book_' + W + '.png'); await tap('#bClose');
    await tap('#buildMenu'); await rep('menu'); await tap('#mReset'); await rep('reset'); await tap('#dlgBox .soft'); await tap('#back'); await X.sleep(150);
    await tap('.set[data-id=castle]'); await idle(); await rep('castle step ' + (at2 + 1)); await tap('#cPic'); await X.sleep(200); await rep('castle booklet'); await tap('#bClose'); await tap('#back'); await X.sleep(150);
    await tap('.set[data-id=car]'); await idle(); await tap('#buildMenu'); await tap('#mCompare'); await X.sleep(200); await rep('compare'); if (W === 640) await P.shot('d_cmp_' + lang + '.png');
    errs.push(...P.errs, ...(await T(() => BF.mobil._t.stats.errors))); await P.close();
  }
  console.log(bad ? bad + ' layout problems' : 'layout: no problem at any size', '| errors', JSON.stringify([...new Set(errs)])); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
