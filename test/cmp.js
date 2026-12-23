// the owner's request: the desktop's warning for wrongly placed bricks, on the phone. Compare mode: differing bricks stay outlined in amber and a
// line counts them, following each place / take off / undo; off again hides both. It never shows where a brick belongs.
const X = require('./lib.js');
(async () => {
  for (const lang of ['tr', 'en']) {
    const P = await X.open({ seed: X.save(s => { s.lang = lang; }), ctx: { viewport: { width: 844, height: 390 } } }), { T, idle, tap, send } = P; let bad = 0;
    const ok = (c, m) => { console.log((c ? '  ok ' : 'FAIL ') + m); if (!c) bad++; };
    const st = () => T(() => ({ on: BF.mobil._t.cmp(), marks: BF.mobil._t.marks(), line: document.getElementById('cmpLine').hidden ? null : document.getElementById('cmpLine').innerText, cls: document.getElementById('cmpLine').className, pressed: document.getElementById('cmpBtn').getAttribute('aria-pressed'), n: BF.mobil._t.sub().pieces.length }));
    const tapAt = async q => { await send('touchStart', [q]); await send('touchEnd', []); await idle(); };
    await tap('.set[data-id=car]'); await idle();
    let s = await st(); ok(!s.on && s.line === null && s.pressed === 'false', lang + ': Compare is off at first, no line');
    await tap('#tiles .tile:not(.zero)'); await idle(); await tapAt([430, 150]); await tap('#placeBtn'); await idle();
    s = await st(); ok(s.n === 1 && s.line === null && !s.marks.length, 'a brick placed with Compare off: nothing is shown');
    await tap('#cmpBtn'); await idle(); s = await st(); const first = s;
    ok(s.on && s.pressed === 'true' && s.line && /41/.test(s.line), 'Compare on: the line appears: ' + JSON.stringify(s.line) + ' marks ' + s.marks.length);
    await P.shot('cmp_' + lang + '.png');
    // a second brick somewhere else: surely not the booklet's place for that part twice
    await tapAt([520, 210]); await tap('#placeBtn'); await idle(); s = await st();
    ok(s.n === 2 && s.on && s.line, 'the line follows a new brick: ' + JSON.stringify(s.line) + ' marks ' + JSON.stringify(s.marks));
    await P.shot('cmp_wrong_' + lang + '.png');
    const differs = s.marks.length; ok(differs >= 1 && s.cls === 'differ' && new RegExp('^' + differs + ' ').test(s.line), 'the differing bricks are outlined and counted (' + differs + ')');
    await tap('#undoBtn'); await idle(); const u = await st(); ok(u.n === 1 && u.marks.length === first.marks.length && u.line === first.line, 'undo: the line and the outlines go back');
    await tap('#cmpBtn'); await idle(); s = await st(); ok(!s.on && s.line === null && !s.marks.length && s.pressed === 'false', 'Compare off: line and outlines gone');
    await tap('#cmpBtn'); await idle(); await tap('#back'); await idle(); await tap('.set[data-id=boat]'); await idle(); s = await st();
    ok(!s.on && s.line === null, 'another set opens with Compare off');
    console.log('errors', JSON.stringify(P.errs)); console.log(bad || P.errs.length ? 'CMP FAIL ' + lang : 'CMP OK ' + lang); await P.close();
  }
})();
