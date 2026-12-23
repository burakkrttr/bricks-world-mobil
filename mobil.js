/* Bricks World Mobil: the phone's building screen (landscape, touch). Logic: mobil-logic.js. Pictures and 3D: shared/render.js (a copy, never edited).
   Placing has two steps: one finger moves the brick in hand (drawn above the finger), lifting leaves it there; only "Place" puts it down. */
(function () {
  'use strict';
  var C = BF.core, R = BF.render, I = BF.i18n, L = BF.mlogic, LY = C.LY, clamp = L.clamp;
  function $(id) { return document.getElementById(id); }
  function T(k, v) { return I.t(k, v); }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = mk('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }

  var state = null, b = null, sub = null, ses = null, steps = [], views = null;      // the set on the table
  var hand = null, ori = {};                      // hand: { h (the part and its turn), g (where it is now), T (what it was aimed at, null once slid) }
  var offMode = false, cmpMode = false, marks = [], cam = null, anim = null, userCam = false;
  var gl = null, V = { W: 0, H: 0, free: { l: 0, t: 0, r: 1, b: 1 } };
  var dirty = { world: true, render: true }, raf = 0, saveT = 0, noteT = 0, finT = 0, placedAt = 0, spawnSoon = false;
  var stats = { frames: 0, frameMs: 0, errors: [] };

  // ---------------------------------------------------------------- small things
  function snd(n) { if (state.sound) try { BF.sound.play(n); } catch (e) {} }
  function unlock() { try { BF.sound.unlock(); BF.sound.setEnabled(!!state.sound); } catch (e) {} }
  function saveNow() { clearTimeout(saveT); saveT = 0; stash(); L.save(window.localStorage, state); }
  function saveSoon() { if (!saveT) saveT = setTimeout(saveNow, 400); }
  function stash() {
    if (!b) return;
    if (cam) sub.cam = { yaw: +cam.yaw.toFixed(4), pitch: +cam.pitch.toFixed(4), dist: +cam.dist.toFixed(3), tx: +cam.tx.toFixed(3), ty: +cam.ty.toFixed(3), tz: +cam.tz.toFixed(3), own: userCam };
    sub.hand = hand ? { key: hand.h.key, r: hand.h.r, u: hand.h.u, at: hand.g ? [hand.g.x, hand.g.y, hand.g.z] : null } : null;
    sub.ori = ori; sub.done = !!sub.pieces.length && ses.empty();
  }
  function note(text, off) {
    clearTimeout(noteT); var n = $('note');
    if (!text && offMode) { text = T('m.offHint'); off = true; }
    n.hidden = !text; n.className = off ? 'off' : ''; n.textContent = ''; if (text) n.appendChild(mk('span', '', text));
    if (text && !off) noteT = setTimeout(function () { note(''); }, 2600);
  }
  function dpr(max) { return Math.min(max, window.devicePixelRatio || 1); }
  function size(cv, w, h) { var k = dpr(2); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); }
  function hex(p) { return C.COLORS[p.c].hex; }
  function icon(cv, p, base, w, h) { size(cv, w, h); try { R.drawIcon(cv, p.k, hex(p), base, 0, p.u | 0); } catch (e) { stats.errors.push('icon ' + e.message); } }
  function partName(k, base, c) {
    var K = C.KINDS[k], sn = K.sizeNames && K.sizeNames[base.join('x')], name = sn ? sn[I.lang() === 'tr' ? 1 : 0] : I.d(K, 'name');
    var s = Math.min(base[0], base[2]) + '×' + Math.max(base[0], base[2]);
    return K.colorable === false ? T('piece.name', { size: s, kind: I.lower(name) }) : T('piece.nameC', { size: s, colour: I.lower(I.d(C.COLORS[c], 'name')), kind: I.lower(name) });
  }

  // ---------------------------------------------------------------- the sets
  var homeQ = [], homeDone = {};
  function renderHome() {
    var box = $('cards'), top = box.scrollTop; box.textContent = ''; homeQ = [];
    L.order().forEach(function (q) {
      var c = btn('set', null, function () { openSet(q.id); }), cv = mk('canvas'), sz = L.sizeNote(q), n = q.pieces.length, out = n - L.boxLeft(q, C.setState(state, q.id).pieces);
      c.dataset.id = q.id;
      c.appendChild(cv); c.appendChild(mk('strong', '', I.d(q, 'name')));
      c.appendChild(mk('span', 'count', (out ? T('m.outOf', { n: out, total: n }) : T('home.bricks', { n: n })) + (sz ? ' · ' + T('m.' + sz) : '')));
      box.appendChild(c);
      if (homeDone[q.id]) { cv.width = homeDone[q.id].width; cv.height = homeDone[q.id].height; cv.getContext('2d').drawImage(homeDone[q.id], 0, 0); } else homeQ.push([q, cv]);
    });
    box.scrollTop = top;
    setTimeout(homeTick, 30);
  }
  function homeTick() {
    if (b || !homeQ.length) return;
    var q = homeQ.shift(), cv = q[1], r = cv.getBoundingClientRect(); if (!r.width) return;
    size(cv, r.width, r.height);
    try {
      var h = R.modelPicture(q[0].pieces, q[0].pieces.map(function () { return true; }));
      if (h) {   // drawn twice as large and scaled down: on a small card the outlines would swallow the bricks
        var k = mk('canvas'); k.width = cv.width * 2; k.height = cv.height * 2; h.draw(k, L.frontYaw(q[0]) - Math.PI / 4, 0.5, { whole: true });
        var x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, cv.width, cv.height); k.width = cv.width; k.height = cv.height; k.getContext('2d').drawImage(cv, 0, 0); homeDone[q[0].id] = k;
      }
    } catch (e) { stats.errors.push('home ' + e.message); }
    setTimeout(homeTick, 40);
  }
  function goHome() {
    saveNow(); closeAll(); clearTimeout(finT);
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    b = sub = ses = null; hand = null; cam = null; anim = null; marks = []; clearGroup('ghostG'); clearGroup('markG'); cmpMode = false; liveCmp();
    document.body.className = 'home'; $('build').hidden = true; $('home').hidden = false; $('menuSet').hidden = true;
    renderHome(); snd('click');
  }
  // one tap may ask for the whole screen and for landscape; every refusal is fine
  function wholeScreen() {
    try {
      if (!window.matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
      var e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) return;
      var p = f.call(e, { navigationUI: 'hide' });
      if (p && p.then) p.then(function () { try { var q = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (q && q.catch) q.catch(function () {}); } catch (er) {} }, function () {});
    } catch (er) {}
  }

  function openSet(id, quiet) {
    if (!quiet) { unlock(); snd('click'); wholeScreen(); }
    b = L.byId(id); if (!b) return;
    state.current = id; state.seenStart = true; sub = C.setState(state, id); steps = L.steps(b); sub.step = clamp(sub.step, 0, steps.length - 1);
    ses = new L.Session(b, sub); views = new L.Views(b); pics = {}; marks = []; setOff(false); cmpMode = false; liveCmp();
    ori = sub.ori && typeof sub.ori === 'object' ? sub.ori : {}; hand = null; spawnSoon = false;
    var q = sub.hand;
    if (q && q.key && C.inventory(b).some(function (e) { return e.key === q.key; }) && ses.left(q.key) > 0) {
      hand = { h: L.hold(q.key, q.r, q.u), g: null, T: null };
      if (Array.isArray(q.at) && q.at.every(isFinite)) hand.g = L.pieceOf(hand.h, q.at[0] | 0, q.at[1] | 0, q.at[2] | 0);
    }
    document.body.className = 'build'; $('home').hidden = true; $('build').hidden = false; $('menuSet').hidden = false;
    names();
    if (!gl && !initGL()) { dialog([mk('h2', '', T('m.nogl')), mk('p', '', T('m.noglT'))], [[T('m.sets'), 'soft', function () { closeDialog(); goHome(); }]], 'nogl'); return; }
    ground(); layout(true);
    var c = sub.cam;
    userCam = false; anim = null;
    if (c && ['yaw', 'pitch', 'dist', 'tx', 'ty', 'tz'].every(function (k) { return typeof c[k] === 'number' && isFinite(c[k]); })) { cam = { yaw: c.yaw, pitch: clamp(c.pitch, 0.05, 1.55), dist: clamp(c.dist, 4, L.MAXD), tx: c.tx, ty: c.ty, tz: c.tz }; userCam = !!c.own; }
    else cam = L.stepPose(b, sub.step, ses.world, V);
    if (hand && !hand.g) spawn();
    dirty.world = true; showStep(); showHand(); schedule();
    saveSoon();
  }
  function names() {
    I.applyStatic(document);
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.lang === I.lang())); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sound]'), function (x) { x.setAttribute('aria-pressed', String((x.dataset.sound === '1') === !!state.sound)); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-gfx]'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.gfx === state.gfx)); });
    if (b) $('setName').textContent = I.d(b, 'name');
  }

  // ---------------------------------------------------------------- 3D
  function initGL() {
    try {
      R.setQuality(state.gfx);
      var r = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
      r.setClearColor(0xbfdcf0, 1);
      gl = { r: r, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(L.FOV, 2, 0.3, 700), ghosts: {}, keys: [] };
      ['groundG', 'worldG', 'ghostG', 'markG'].forEach(function (k) { gl[k] = new THREE.Group(); gl.scene.add(gl[k]); });
      $('gl').addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
      $('gl').addEventListener('webglcontextrestored', function () { clearGroup('worldG'); gl.world = null; dirty.world = true; setTimeout(schedule, 0); });
      return true;
    } catch (e) { gl = null; stats.errors.push('gl ' + e.message); return false; }
  }
  function clearGroup(k) { if (gl) while (gl[k].children.length) gl[k].remove(gl[k].children[0]); }
  var lowStud = null;
  function ground() {
    var key = b.id + state.gfx; if (gl.groundKey === key) return; gl.groundKey = key;
    R.setQuality(state.gfx);
    if (gl.sky) gl.sky.dispose();
    gl.sky = R.makeSky(gl.scene, { center: [b.plate.w / 2, b.plate.d / 2] }); gl.sky.setDay(true, true);
    gl.r.shadowMap.enabled = state.gfx === 'high';
    gl.groundG.traverse(function (o) { if (o.geometry && o.geometry !== lowStud && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose(); });
    clearGroup('groundG');
    var g = R.makeGround(b, { w: b.plate.w, d: b.plate.d });
    if (state.gfx === 'low') {   // the plate has thousands of studs: on low they get 8 sides instead of 16
      if (!lowStud) {
        var p = [], n = [], q = Math.PI / 4;
        for (var i = 0; i < 8; i++) {
          var a = i * q, a2 = a + q, x = Math.cos(a), z = Math.sin(a), X = Math.cos(a2), Z = Math.sin(a2);
          [[x, 0, z], [X, 1, Z], [X, 0, Z], [x, 0, z], [x, 1, z], [X, 1, Z]].forEach(function (v) { p.push(v[0], v[1], v[2]); n.push(v[0], 0, v[2]); });
          p.push(0, 1, 0, X, 1, Z, x, 1, z); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        }
        lowStud = new THREE.BufferGeometry(); lowStud.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lowStud.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      }
      g.traverse(function (o) { if (o.isInstancedMesh) o.geometry = lowStud; });
    }
    gl.groundG.add(g);
    gl.scene.traverse(function (o) { if (o.material) o.material.needsUpdate = true; });
    dirty.world = true;
  }
  function layout(force) {
    if (!b || !gl) return;
    var w = $('build').clientWidth, h = $('build').clientHeight; if (!w || !h) return;
    if (!force && w === V.W && h === V.H) return;
    V.W = w; V.H = h;
    var card = $('card').getBoundingClientRect(), tray = $('tray').getBoundingClientRect(), tools = $('tools').getBoundingClientRect();
    V.free = { l: card.right + 8, r: tools.left - 8, t: card.top - 4, b: tray.top - 6 };
    gl.r.setPixelRatio(dpr(state.gfx === 'high' ? 2 : 1.5)); gl.r.setSize(w, h, false);
    pics = {};
    if (cam && !userCam && !anim) cam = L.stepPose(b, sub.step, ses.world, V, cam.yaw);
    if (cam) { drawCard(); if (book) drawBook(); }
    dirty.render = true; schedule();
  }
  function schedule() { if (!raf && b && gl) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0; if (!b || !gl || !cam) return;
    var t0 = performance.now();
    try {
      if (dirty.world) {
        dirty.world = false; dirty.render = true;
        if (gl.world) gl.world.dispose();
        clearGroup('worldG');
        gl.world = R.buildWorld(ses.sub.pieces, { lod: true, lights: false }); gl.worldG.add(gl.world.group);
      }
      if (anim) {
        if (anim.t0 == null) anim.t0 = now;
        var k = clamp((now - anim.t0) / 480, 0, 1), e = k * k * (3 - 2 * k);
        for (var f in anim.to) cam[f] = anim.from[f] + (anim.to[f] - anim.from[f]) * e;
        dirty.render = true;
        if (k >= 1) { anim = null; if (spawnSoon) { spawnSoon = false; if (hand && !(hand.g && onScreen(hand.g))) spawn(); } saveSoon(); }
      }
      if (dirty.render) {
        dirty.render = false;
        var c = gl.cam, p = L.eye(cam), m = L.centre(V), fog = gl.scene.fog;
        c.position.set(p[0], p[1], p[2]); c.up.set(0, 1, 0); c.lookAt(cam.tx, cam.ty, cam.tz);
        c.near = Math.max(0.2, cam.dist * 0.02); c.far = cam.dist + 600; c.aspect = V.W / V.H;
        c.setViewOffset(V.W, V.H, V.W / 2 - m[0], V.H / 2 - m[1], V.W, V.H); c.updateMatrixWorld();
        if (fog && fog.near < cam.dist * 0.9) { fog.far += cam.dist * 0.9 - fog.near; fog.near = cam.dist * 0.9; }
        gl.world.update(0, { day: true, camera: c });
        gl.r.render(gl.scene, c);
        stats.frames++; stats.frameMs = performance.now() - t0;
      }
    } catch (er) { stats.errors.push('frame ' + er.message); if (window.console) console.error(er); }
    if (anim || dirty.world || dirty.render) schedule();
  }
  function redraw() { dirty.render = true; schedule(); }

  // ---------------------------------------------------------------- the camera
  function moveTo(pose) {
    var to = { yaw: pose.yaw, pitch: pose.pitch, dist: pose.dist, tx: pose.tx, ty: pose.ty, tz: pose.tz }, d = to.yaw - cam.yaw;
    to.yaw = cam.yaw + Math.atan2(Math.sin(d), Math.cos(d)); userCam = false;
    anim = { from: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, tx: cam.tx, ty: cam.ty, tz: cam.tz }, to: to, t0: null }; redraw();
  }
  function resetView() { spawnSoon = !!hand; moveTo(L.stepPose(b, sub.step, ses.world, V)); }
  function touched() { anim = null; userCam = true; if (spawnSoon) { spawnSoon = false; if (hand && !hand.g) spawn(); } saveSoon(); redraw(); }
  function orbit(dx, dy) { cam.yaw += dx * 0.0085; cam.pitch = clamp(cam.pitch + dy * 0.0085, 0.05, 1.55); touched(); }
  function pan(dx, dy) {
    var B = L.basis(cam), k = cam.dist * 2 * Math.tan(L.FOV * Math.PI / 360) / V.H;
    cam.tx = clamp(cam.tx + (-B.r[0] * dx + B.u[0] * dy) * k, -10, b.plate.w + 10); cam.ty = clamp(cam.ty + B.u[1] * dy * k, -2, C.GY * LY + 5); cam.tz = clamp(cam.tz + (-B.r[2] * dx + B.u[2] * dy) * k, -10, b.plate.d + 10);
    touched();
  }
  function zoom(f, x, y) {   // what is under (x, y) stays there
    var d = clamp(cam.dist * f, 5, L.MAXD), m = L.centre(V), q = (1 - d / cam.dist);
    pan(-(x - m[0]) * q, -(y - m[1]) * q); cam.dist = d; touched();
  }

  // ---------------------------------------------------------------- the brick in hand
  function setGhost() {
    clearGroup('ghostG');
    if (hand && hand.g) {
      var g = hand.g, bad = !ses.world.fits(g), key = [hand.h.key, g.r, g.u, bad].join('|'), o = gl.ghosts[key];
      if (!o) {
        o = gl.ghosts[key] = inHand(g, bad); gl.keys.push(key);
        if (gl.keys.length > 30) { var old = gl.keys.shift(); try { gl.ghosts[old].userData.dispose(); } catch (e) {} delete gl.ghosts[old]; }
      }
      o.position.set(g.x, g.y * LY, g.z); gl.ghostG.add(o);
    }
    redraw();
  }
  // the brick in hand: nearly solid, in a white frame (the frame shows faintly through what is in front), red where there is no room
  var handMats = null, frameGeo = null;
  function inHand(g, bad) {
    var o = R.makePiece({ k: g.k, x: 0, y: 0, z: 0, sx: g.sx, sy: g.sy, sz: g.sz, r: g.r, u: g.u, c: g.c }, { ghost: true, bad: bad }), m = R._mats();
    if (!handMats) {
      handMats = { a: m.ghost.clone(), b: m.ghostStud.clone(), l: new THREE.LineBasicMaterial({ color: 0xffffff }), f: new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthTest: false }) };
      handMats.a.opacity = handMats.b.opacity = 0.94; handMats.a.depthWrite = handMats.b.depthWrite = true; frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    }
    if (!bad) o.traverse(function (q) { if (q.material === m.ghost) q.material = handMats.a; else if (q.material === m.ghostStud) q.material = handMats.b; });
    [handMats.l, handMats.f].forEach(function (lm, i) { var l = new THREE.LineSegments(frameGeo, lm); l.scale.set(g.sx + 0.08, g.sy * LY + 0.08, g.sz + 0.08); l.position.set(g.sx / 2, g.sy * LY / 2, g.sz / 2); l.renderOrder = 10 + i; o.add(l); });
    return o;
  }
  function onScreen(g) { var q = L.project(cam, V, [g.x + g.sx / 2, (g.y + g.sy / 2) * LY, g.z + g.sz / 2]); return q.z > 0 && q.x > V.free.l && q.x < V.free.r && q.y > V.free.t && q.y < V.free.b; }
  function aim(x, y) {
    var t = ses.world.target(L.rayAt(cam, V, x, y)); if (!t) return false;
    var g = ses.world.settle(hand.h, t), o = hand.g; hand.T = t; hand.g = g;
    if (!o || o.x !== g.x || o.y !== g.y || o.z !== g.z) setGhost();
    return true;
  }
  // a brick just taken waits at the near edge of the view, never where the booklet wants it
  function spawn() { if (!aim((V.free.l + V.free.r) / 2, V.free.b - 40)) hand.g = L.pieceOf(hand.h, 0, 0, 0); hand.T = null; setGhost(); }
  function take(key) {
    unlock();
    if (hand && hand.h.key === key) { putAway(); snd('click'); return; }
    var n = ses.left(key), h, old = hand;
    if (n <= 0) { var e = C.inventory(b).filter(function (q) { return q.key === key; })[0]; snd('error'); note(I.tn('m.none', e.count)); return; }
    setOff(false); clearMarks();
    var o = ori[key] || [0, 0]; h = L.hold(key, o[0], o[1]);
    hand = { h: h, g: null, T: null };
    if (old && old.g && !anim) { hand.g = ses.world.turned(old.g, h); setGhost(); }
    else if (anim) { spawnSoon = true; setGhost(); }
    else spawn();
    snd('click'); note(''); showHand(); saveSoon();
  }
  function putAway() { hand = null; spawnSoon = false; setGhost(); showHand(); saveSoon(); }
  function rotate(flip) {
    if (!hand) return;
    var h = hand.h;
    hand.h = L.hold(h.key, flip ? h.r : h.r + 1, flip ? !h.u : h.u); ori[h.key] = [hand.h.r, hand.h.u];
    if (hand.g) hand.g = hand.T ? ses.world.settle(hand.h, hand.T) : ses.world.turned(hand.g, hand.h);
    snd('click'); setGhost(); saveSoon();
  }
  function nudge(sx, sz) {
    if (!hand || !hand.g || anim) return;
    var d = L.slideDir(cam.yaw, sx, sz), q = ses.world.nudge(hand.g, d[0], d[1]);
    if (!q) { snd('error'); note(T('m.edge')); return; }
    hand.g = q; hand.T = null; setGhost(); snd('click'); saveSoon();
  }
  function place() {
    if (!hand || !hand.g || Date.now() - placedAt < 250) return;   // a double tap places one brick, not two
    var g = hand.g, why = ses.place(g);
    if (why) { snd('error'); note(T('m.noRoom')); return; }
    placedAt = Date.now(); clearMarks(); dirty.world = true; snd('place'); note('');
    if (ses.left(hand.h.key) > 0) { hand.g = ses.world.rerest(L.clone(g), true) || g; hand.T = null; setGhost(); }   // the next one of the same part waits on top
    else { hand = null; setGhost(); }
    changed();
    if (ses.empty()) { clearTimeout(finT); finT = setTimeout(function () { if (b && ses.empty()) finish(); }, 700); }
  }
  function takeOff(x, y) {
    var i = ses.world.pieceUnder(L.rayAt(cam, V, x, y)); if (i < 0) return;
    ses.takeOff(i); clearMarks(); dirty.world = true; snd('erase'); changed();
  }
  function undo() {
    var s = sub.step, down = hand && hand.g && ses.world.rests(hand.g), op = ses.undo(); if (!op) return;
    if (down) { hand.g = ses.world.rerest(L.clone(hand.g), true) || hand.g; hand.T = null; }   // what it lay on may be gone
    clearTimeout(finT); clearMarks(); dirty.world = true; snd('erase');
    if (hand && ses.left(hand.h.key) <= 0) { hand = null; }
    if (sub.step !== s) showStep();
    setGhost(); changed();
  }
  function setOff(on) { offMode = on; if (on && hand) putAway(); $('offBtn').setAttribute('aria-pressed', String(on)); note(''); }
  function changed() { showTray(); showHand(); $('undoBtn').disabled = !ses.undoStack.length; liveCmp(); schedule(); saveSoon(); }
  // Compare mode, as on the desktop: while it is on, every brick that is not where the booklet has it (or has another colour) stays outlined
  // in amber, and a line counts them and the bricks still missing; it follows each place, take off and undo. It never shows where a brick goes.
  function liveCmp() {
    var el = $('cmpLine'); $('cmpBtn').setAttribute('aria-pressed', String(cmpMode));
    if (!cmpMode || !b) { el.hidden = true; return; }
    var c = L.compare(b, sub.pieces), miss = c.total - c.right; mark(c.list);
    el.textContent = ''; el.className = c.list.length ? 'differ' : ''; el.hidden = false;
    el.appendChild(mk('span', '', (c.list.length ? I.tn('m.liveDiff', c.list.length) : T('m.liveNone')) + (miss ? ' · ' + I.tn('m.liveMissing', miss) : '')));
  }
  function setCmp(on) { cmpMode = on; if (!on) clearMarks(); liveCmp(); redraw(); }
  function showHand() {
    ['nU', 'nD', 'nL', 'nR', 'placeBtn'].forEach(function (id) { $(id).disabled = !hand; });
    $('turnBtn').disabled = !hand || !L.canTurn(hand.h); $('flipBtn').disabled = !hand || !L.canFlip(hand.h); $('undoBtn').disabled = !ses.undoStack.length;
    if (tiles) Object.keys(tiles).forEach(function (k) { tiles[k].el.setAttribute('aria-pressed', String(!!hand && hand.h.key === k)); });
    setGhost();
  }

  // ---------------------------------------------------------------- the box: one strip, this step's parts first
  var tiles = null, tilesOf = '', iconQ = [];
  function showTray(reorder) {
    var box = $('tiles'), list = L.tray(b, sub.step, sub.pieces);
    if (tilesOf !== b.id + I.lang()) {
      tilesOf = b.id + I.lang(); tiles = {}; box.textContent = ''; iconQ = []; reorder = true;
      list.forEach(function (e) {
        var t = btn('tile', null, function () { take(e.key); }), cv = mk('canvas'), d = mk('div'), base = [e.sx, e.sy, e.sz];
        d.appendChild(mk('b')); d.appendChild(mk('small', '', L.footTxt(base))); t.appendChild(cv); t.appendChild(d); t.dataset.key = e.key;
        tiles[e.key] = { el: t, n: d.firstChild, name: partName(e.k, base, e.c) };
        iconQ.push(function () { var r = cv.getBoundingClientRect(); if (r.width) icon(cv, e, base, r.width, r.height); });
      });
      setTimeout(iconTick, 0);
    }
    var rest = false;
    list.forEach(function (e) {
      var t = tiles[e.key];
      t.n.textContent = e.left + 'x'; t.el.classList.toggle('zero', !e.left); t.el.classList.toggle('now', e.now); t.el.setAttribute('aria-label', T('m.tile', { name: t.name, n: e.left }));
      t.el.classList.toggle('rest1', !e.now && !rest); if (!e.now) rest = true;
      if (reorder) box.appendChild(t.el);
    });
    if (reorder) box.scrollLeft = 0;
  }
  function iconTick() { for (var i = 0; i < 6 && iconQ.length; i++) iconQ.shift()(); if (iconQ.length) setTimeout(iconTick, 12); }

  // ---------------------------------------------------------------- the booklet: a card on the left, and large
  var TURN = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="1.5" y="1.5" width="37" height="37" rx="8" fill="#f6cc2e" stroke="#1d2430" stroke-width="2"/><g fill="none" stroke="#1d2430" stroke-width="3" stroke-linecap="round"><path d="M10 17a11 6 0 0 1 20 0M30 23a11 6 0 0 1-20 0"/></g><path d="M30.5 11.5l.2 6.8-6.6-1.6zM9.5 28.5l-.2-6.8 6.6 1.6z" fill="#1d2430"/></svg>';
  var pics = {}, book = null, picT = 0;
  function fillParts(box, big) {
    var list = L.stepParts(b, sub.step); box.textContent = ''; box.className = 'parts n' + list.length;
    list.forEach(function (q) {
      var r = mk('div', 'part'), cv = mk('canvas'), d = mk('div', '', q.n + 'x'); d.appendChild(mk('small', '', L.footTxt(q.base)));
      cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', partName(q.E.k, q.base, q.E.c));
      r.appendChild(cv); r.appendChild(d); box.appendChild(r);
      var z = cv.getBoundingClientRect(); icon(cv, q.E, q.base, z.width || 60, z.height || 30);
    });
  }
  function number(el, n) { el.textContent = n; el.classList.toggle('d3', String(n).length > 2); }
  function showStep() {
    var n = sub.step, last = n >= steps.length - 1;
    $('stepNo').textContent = T('m.step', { s: n + 1, n: steps.length }); number($('cNum'), n + 1); $('cPage').textContent = (n + 1) + ' / ' + steps.length;
    fillParts($('cParts')); showTray(true); drawCard();
    $('cPrev').disabled = $('bPrev').disabled = n <= 0; $('cNext').disabled = $('bNext').disabled = last;
    if (book) showBook();
  }
  function picture(n, w, h) {   // the model after step n, drawn once per size
    var key = n + '|' + w + 'x' + h; if (pics[key]) return pics[key];
    var cv = mk('canvas'), m = L.stepModel(b, n), v = views.of(n); size(cv, w, h);
    try { var p = R.modelPicture(m.pieces, m.isNew); if (p) { p.draw(cv, v.yaw, v.pitch, m.plate ? { plate: { w: b.plate.w, d: b.plate.d, b: b } } : null); p.dispose(); } } catch (e) { stats.errors.push('pic ' + e.message); }
    if (Object.keys(pics).length > 24) pics = {};
    return pics[key] = cv;
  }
  function drawCard() {
    var r = $('cPic').getBoundingClientRect(), cv = $('cCv'), w = Math.round(r.width), h = Math.round(r.height); if (!w || !h) return;
    var p = picture(sub.step, w, h); cv.width = p.width; cv.height = p.height; cv.getContext('2d').drawImage(p, 0, 0);
    $('cTurn').innerHTML = TURN; $('cTurn').hidden = !views.of(sub.step).turned;
    clearTimeout(picT); var s = b;
    if (sub.step + 1 < steps.length) picT = setTimeout(function () { if (b === s && !anim && !gest) picture(Math.min(sub.step + 1, steps.length - 1), w, h); }, 900);   // the next page is ready when it is turned
  }
  // only the player turns the pages
  function go(d) {
    var n = clamp(sub.step + d, 0, steps.length - 1); if (n === sub.step) return;
    sub.step = n; clearMarks(); snd('click'); showStep(); showHand(); spawnSoon = !!hand; moveTo(L.stepPose(b, n, ses.world, V, cam.yaw)); saveSoon();
  }
  function goTo(n) { if (n !== sub.step) go(n - sub.step); else resetView(); }

  function openBook() { book = { z: 1, x: 0, y: 0, pts: {}, h: null, step: -1, T: 0 }; $('book').hidden = false; showBook(); snd('click'); }
  function closeBook() { if (!book) return; clearTimeout(book.T); book = null; $('book').hidden = true; }
  function showBook() {
    number($('bNum'), sub.step + 1); $('bChap').textContent = I.d(steps[sub.step].ch, 'name'); fillParts($('bParts')); $('bPage').textContent = (sub.step + 1) + ' / ' + steps.length;
    $('bTurn').innerHTML = TURN; $('bTurn').hidden = !views.of(sub.step).turned;
    if (book.step !== sub.step) { book.step = sub.step; book.z = 1; book.x = book.y = 0; var m = L.stepModel(b, sub.step); book.m = m; book.h = R.modelPicture(m.pieces, m.isNew); }
    drawBook();
  }
  function drawBook() {
    if (!book || !book.h) return; clearTimeout(book.T);
    var r = $('bPic').getBoundingClientRect(), cv = $('bCv'), v = views.of(sub.step); size(cv, r.width, r.height); cv.style.transform = '';
    var o = { zoom: book.z, panX: book.x, panY: book.y }; if (book.m.plate) o.plate = { w: b.plate.w, d: b.plate.d, b: b };
    try { book.h.draw(cv, v.yaw, v.pitch, o); } catch (e) { stats.errors.push('book ' + e.message); }
    book.at = { z: book.z, x: book.x, y: book.y, w: r.width, h: r.height };
  }
  // while the fingers move, the drawn picture is stretched and shifted (cheap); it is drawn sharp when they rest
  function bookMoved() {
    var m = 1 - 1 / book.z, a = book.at; book.x = clamp(book.x, -m, m); book.y = clamp(book.y, -m, m);
    var k = book.z / a.z, tx = (a.x - book.x) * book.z, ty = (a.y - book.y) * book.z;
    $('bCv').style.transform = 'translate(' + ((1 - k) * a.w / 2 + tx * a.w / 2) + 'px,' + ((1 - k) * a.h / 2 - ty * a.h / 2) + 'px) scale(' + k + ')';
    clearTimeout(book.T); book.T = setTimeout(drawBook, 180);
  }
  function bookZoom(f, x, y) {
    var r = $('bPic').getBoundingClientRect(), u = (x - r.left) / r.width * 2 - 1, v = 1 - (y - r.top) / r.height * 2, z = clamp(book.z * f, 1, 8);
    book.x += u * (1 / book.z - 1 / z); book.y += v * (1 / book.z - 1 / z); book.z = z; bookMoved();
  }
  function bookPan(dx, dy) { var r = $('bPic').getBoundingClientRect(); book.x -= dx / r.width * 2 / book.z; book.y += dy / r.height * 2 / book.z; bookMoved(); }
  function mid(p) { var k = Object.keys(p), a = p[k[0]], c = p[k[1]]; return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, d: Math.max(1, Math.hypot(a.x - c.x, a.y - c.y)) }; }
  function wireBook() {
    var el = $('bPic');
    el.addEventListener('pointerdown', function (e) { if (!book || e.target.closest('button')) return; e.preventDefault(); book.pts[e.pointerId] = { x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch (er) {} });
    el.addEventListener('pointermove', function (e) {
      var p = book && book.pts[e.pointerId]; if (!p) return;
      var two = Object.keys(book.pts).length === 2, a = two && mid(book.pts), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (two) { var c = mid(book.pts); bookPan(c.x - a.x, c.y - a.y); bookZoom(c.d / a.d, c.x, c.y); } else if (Object.keys(book.pts).length === 1) bookPan(dx, dy);
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function (e) { if (book) delete book.pts[e.pointerId]; }); });
    el.addEventListener('wheel', function (e) { e.preventDefault(); if (book) bookZoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
    function step(f) { return function () { var r = el.getBoundingClientRect(); bookZoom(f, r.left + r.width / 2, r.top + r.height / 2); }; }
    $('bIn').addEventListener('click', step(1.5)); $('bOut').addEventListener('click', step(1 / 1.5));
    $('bPrev').addEventListener('click', function () { go(-1); }); $('bNext').addEventListener('click', function () { go(1); });
    $('bClose').addEventListener('click', function () { closeBook(); snd('click'); });
  }

  // ---------------------------------------------------------------- menu, compare, finish
  function dialog(nodes, buttons, kind) {
    var x = $('dlgBox'), row = mk('div', 'btns'); x.textContent = ''; nodes.forEach(function (n) { x.appendChild(n); });
    buttons.forEach(function (q) { row.appendChild(btn(q[1], q[0], q[2])); }); x.appendChild(row); x.dataset.kind = kind || ''; $('dlg').hidden = false;
  }
  function closeDialog() { $('dlg').hidden = true; $('dlgBox').textContent = ''; $('dlgBox').dataset.kind = ''; }
  function closeMenu() { $('menu').hidden = true; }
  function closeAll() { closeDialog(); closeMenu(); closeBook(); }
  function clearMarks() { if (marks.length) { marks = []; clearGroup('markG'); redraw(); } }
  var markGeo = null;
  function mark(list) {
    clearMarks(); marks = list.map(function (d) { return d.placed; });
    if (!markGeo) { markGeo = new THREE.BoxGeometry(1, 1, 1); markGeo.edges = new THREE.EdgesGeometry(markGeo); markGeo.m1 = new THREE.MeshBasicMaterial({ color: 0xe8a020, transparent: true, opacity: 0.42, depthWrite: false }); markGeo.m2 = new THREE.LineBasicMaterial({ color: 0xe8a020, depthTest: false, transparent: true }); }
    marks.forEach(function (i) {
      var p = sub.pieces[i], g = new THREE.Group(), l = new THREE.LineSegments(markGeo.edges, markGeo.m2); l.renderOrder = 50; g.add(new THREE.Mesh(markGeo, markGeo.m1)); g.add(l);
      g.scale.set(p.sx + 0.12, p.sy * LY + 0.12, p.sz + 0.12); g.position.set(p.x + p.sx / 2, (p.y + p.sy / 2) * LY, p.z + p.sz / 2); gl.markG.add(g);
    });
    redraw();
  }
  // the bricks that differ, each with its picture, what differs and the step it belongs to (a tap opens that step: the player's choice)
  function diffList(cmp) {
    var box = mk('div', 'list scroll');
    cmp.list.forEach(function (d) {
      var p = sub.pieces[d.placed], base = L.baseOf(p), x = btn('diff', null, function () { if (d.step < 0) return; closeDialog(); goTo(d.step); mark(cmp.list); }), cv = mk('canvas'), s = mk('span', '', partName(p.k, base, p.c));
      s.appendChild(mk('small', '', T(d.colour ? 'm.otherColour' : 'm.otherPlace'))); x.appendChild(cv); x.appendChild(s);
      if (d.step >= 0) { x.appendChild(mk('b', '', T('fin.step', { n: d.step + 1 }))); x.setAttribute('aria-label', partName(p.k, base, p.c) + ', ' + T('m.openStep', { n: d.step + 1 })); }
      box.appendChild(x); icon(cv, p, base, 58, 32);
    });
    return box;
  }
  function compare() {
    closeMenu(); var c = L.compare(b, sub.pieces), out = [mk('h2', '', T('m.cmpTitle'))]; if (hand) putAway();
    mark(c.list);
    out.push(mk('p', '', !sub.pieces.length ? T('m.cmpNone') : (c.list.length ? I.tn('m.cmpDiff', c.list.length) + '. ' + T('m.cmpMarked') : T('m.cmpSame')) + (c.inBox ? ' ' + I.tn('m.inBox', c.inBox) : '')));
    if (c.list.length) out.push(diffList(c));
    dialog(out, [[T('m.close'), 'soft', function () { closeDialog(); snd('click'); }]], 'compare'); snd('click');
  }
  function finish() {
    setOff(false); closeAll();
    var c = L.compare(b, sub.pieces), cv = mk('canvas', 'shot'), body = mk('div', 'body'), t = mk('div', 'txt'), name = I.d(b, 'name');
    size(cv, 230, 172);
    try { var h = R.modelPicture(sub.pieces, sub.pieces.map(function () { return true; })); h.draw(cv, L.frontYaw(b) - Math.PI / 4, 0.55, { whole: true }); } catch (e) { stats.errors.push('fin ' + e.message); }
    if (c.same) t.appendChild(mk('p', '', T('m.finAll', { n: c.total })));
    else { t.appendChild(mk('p', '', T('m.finRight', { n: c.right, total: c.total }) + ' ' + I.tn('m.cmpDiff', c.list.length) + ':')); t.appendChild(diffList(c)); }
    body.appendChild(cv); body.appendChild(t);
    dialog([mk('h2', '', T('m.finPerfect', { name: name })), body], [[T('m.look'), 'soft', function () { closeDialog(); moveTo(L.wholePose(b, sub.pieces, V)); userCam = true; snd('click'); }], [T('m.sets'), 'go', goHome]], 'finish');
    snd('done'); saveSoon();
  }
  function askReset() {
    closeMenu();
    dialog([mk('h2', '', T('m.resetQ')), mk('p', '', T('m.resetT', { n: sub.pieces.length }))], [[T('m.keep'), 'soft', function () { closeDialog(); }], [T('m.resetYes'), 'warn', function () {
      closeDialog(); ses.reset(); hand = null; setOff(false); clearMarks(); dirty.world = true; showStep(); showHand(); snd('erase'); moveTo(L.stepPose(b, 0, ses.world, V)); changed();
    }]], 'reset');
  }
  function setLang(l) {
    state.lang = l; I.setLang(l); names();
    if (b) { showStep(); showHand(); note(''); } else renderHome();
    saveSoon(); snd('click');
  }
  function wireMenu() {
    Array.prototype.forEach.call(document.querySelectorAll('.menuBtn'), function (x) { x.addEventListener('click', function () { unlock(); names(); $('menu').hidden = false; if (b) { $('mReset').disabled = false; } snd('click'); }); });
    $('menu').addEventListener('click', function (e) { if (e.target === $('menu')) closeMenu(); });
    $('dlg').addEventListener('click', function (e) { if (e.target === $('dlg') && $('dlgBox').dataset.kind !== 'nogl') closeDialog(); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (x) { x.addEventListener('click', function () { setLang(x.dataset.lang); }); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sound]'), function (x) { x.addEventListener('click', function () { state.sound = x.dataset.sound === '1'; unlock(); names(); snd('click'); saveSoon(); }); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-gfx]'), function (x) { x.addEventListener('click', function () { if (state.gfx === x.dataset.gfx) return; state.gfx = x.dataset.gfx; names(); snd('click'); if (b && gl) { ground(); layout(true); } saveSoon(); }); });
    $('mCompare').addEventListener('click', compare); $('mReset').addEventListener('click', askReset);
  }

  // ---------------------------------------------------------------- fingers on the 3D view
  // one finger ON the brick in hand (or just below it, where the finger rests while holding it): moves the brick, drawn above the finger;
  // one finger anywhere else: turns the view, also with a brick in hand (the owner could not turn the view once a part was chosen);
  // a short tap with a brick in hand sends the brick to the tapped spot; two fingers: always zoom and slide the view
  var pts = {}, gest = null;
  function lift() {   // how far above the finger the brick is held: clear of the finger, a little more for a deep brick
    var g = hand.g || L.pieceOf(hand.h, 0, 0, 0), u = L.basis(cam).u, s = V.H / (2 * Math.tan(L.FOV * Math.PI / 360) * cam.dist);
    return clamp((Math.abs(u[0]) * g.sx + Math.abs(u[2]) * g.sz) / 2 * s + 40, 60, 120);
  }
  // the brick in hand as a box on the screen, and where it stands (the middle of its underside)
  function handBox() {
    var g = hand && hand.g; if (!g) return null;
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0, i, q;
    for (i = 0; i < 8; i++) { q = L.project(cam, V, [g.x + (i & 1 ? g.sx : 0), (g.y + (i & 2 ? g.sy : 0)) * LY, g.z + (i & 4 ? g.sz : 0)]); if (q.z <= 0) continue; n++; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    if (!n) return null;
    q = L.project(cam, V, [g.x + g.sx / 2, g.y * LY, g.z + g.sz / 2]);
    return { x0: x0, y0: y0, x1: x1, y1: y1, fx: q.x, fy: q.y };
  }
  // is the finger on the brick in hand? generous at the sides and above, and reaching below it by the height it is held above the finger
  function onHand(x, y) { var r = handBox(); if (!r) return null; return (x > r.x0 - 36 && x < r.x1 + 36 && y > r.y0 - 36 && y < r.y1 + lift() + 48) ? r : null; }
  function brickOn(g) {
    if (g.on) return; g.on = true; clearTimeout(g.timer); anim = null; spawnSoon = false; g.lift = lift();
    // the brick keeps its place under the finger's grip, but never sits under the finger: it is held at least `lift` above it
    g.ox = g.box ? clamp(g.box.fx - g.x0, -70, 70) : 0; g.oy = g.box ? Math.min(g.box.fy - g.y0, -g.lift) : -g.lift;
    aim(g.x + g.ox, g.y + g.oy);
  }
  function down(e) {
    if (!b || !gl) return; e.preventDefault(); unlock();
    if (e.pointerType === 'mouse' && e.button > 0) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY }; try { $('gl').setPointerCapture(e.pointerId); } catch (er) {}
    var n = Object.keys(pts).length;
    if (n === 1) {
      var box = hand && !offMode ? onHand(e.clientX, e.clientY) : null;
      gest = { kind: box ? 'brick' : 'look', id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: Date.now(), far: 0, box: box };
      if (box) { var g = gest; g.was = { g: hand.g, T: hand.T }; g.timer = setTimeout(function () { if (gest === g) brickOn(g); }, 130); }
    } else if (n === 2) {
      if (gest && gest.kind === 'brick') { clearTimeout(gest.timer); if (hand && gest.on && (Date.now() - gest.t < 260 || gest.far < 14)) { hand.g = gest.was.g; hand.T = gest.was.T; setGhost(); } }   // the first finger of a pinch does not move the brick
      gest = { kind: 'two', m: mid(pts) };
    } else gest = { kind: 'none' };
  }
  function move(e) {
    var p = pts[e.pointerId]; if (!p || !gest) return;
    p.x = e.clientX; p.y = e.clientY; var g = gest;
    if (g.kind === 'two') { var m = mid(pts); pan(m.x - g.m.x, m.y - g.m.y); zoom(g.m.d / m.d, m.x, m.y); g.m = m; return; }
    if (g.kind === 'none' || g.id !== e.pointerId) return;
    var dx = e.clientX - g.x, dy = e.clientY - g.y; g.far = Math.max(g.far, Math.hypot(e.clientX - g.x0, e.clientY - g.y0));
    if (g.kind === 'brick') { if (!hand) return; g.x = e.clientX; g.y = e.clientY; if (!g.on && g.far > 7) brickOn(g); else if (g.on) aim(g.x + g.ox, g.y + g.oy); return; }
    if (g.far > 7) { g.x = e.clientX; g.y = e.clientY; if (g.on) orbit(dx, dy); g.on = true; }
  }
  function up(e) {
    if (!pts[e.pointerId]) return; delete pts[e.pointerId];
    var g = gest, left = Object.keys(pts).length, ok = e.type === 'pointerup'; if (!g) return;
    if (g.kind === 'two' || g.kind === 'none') { gest = left ? { kind: 'none' } : null; return; }
    if (g.id !== e.pointerId) return;
    gest = null; clearTimeout(g.timer);
    if (g.kind === 'brick') { if (hand && !g.on && ok) { anim = null; spawnSoon = false; aim(e.clientX, e.clientY); } saveSoon(); }   // a short tap: the brick goes to the tapped spot (it is still not placed)
    else if (g.far <= 7 && ok) {
      if (offMode) takeOff(e.clientX, e.clientY);
      else if (hand) { if (e.clientX > V.free.l && e.clientX < V.free.r && e.clientY > V.free.t && e.clientY < V.free.b) { anim = null; spawnSoon = false; aim(e.clientX, e.clientY); saveSoon(); } }   // a short tap beside the brick, in the open part of the view: it goes to the tapped spot
      else if (!sub.pieces.length) note(T('m.takeFirst'));
    }
  }
  function wire() {
    var c = $('gl'); c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', function (e) { e.preventDefault(); if (b) zoom(Math.exp(clamp(e.deltaY, -300, 300) * 0.0013), e.clientX, e.clientY); }, { passive: false });
    [['turnBtn', function () { rotate(false); }], ['flipBtn', function () { rotate(true); }], ['undoBtn', undo], ['offBtn', function () { snd('click'); setOff(!offMode); }], ['placeBtn', place], ['back', goHome],
      ['cmpBtn', function () { snd('click'); setCmp(!cmpMode); }], ['viewBtn', function () { snd('click'); resetView(); }], ['nU', function () { nudge(0, 1); }], ['nD', function () { nudge(0, -1); }], ['nL', function () { nudge(-1, 0); }], ['nR', function () { nudge(1, 0); }],
      ['cPrev', function () { go(-1); }], ['cNext', function () { go(1); }], ['cPic', openBook]].forEach(function (q) { $(q[0]).addEventListener('click', function () { unlock(); q[1](); }); });
    $('tiles').addEventListener('wheel', function (e) { e.preventDefault(); $('tiles').scrollLeft += e.deltaY + e.deltaX; }, { passive: false });
    // the browser keeps its hands off: no page zoom, no bounce, no long-press menu, no selection
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
    document.addEventListener('touchmove', function (e) { if (!e.target.closest || !e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
    // no finger is on the glass any more: forget any the browser never told us about (a gesture cut short by the system)
    document.addEventListener('touchend', function (e) { if (!e.touches.length && Object.keys(pts).length) { pts = {}; if (gest) clearTimeout(gest.timer); gest = null; } });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!$('dlg').hidden) { if ($('dlgBox').dataset.kind !== 'nogl') closeDialog(); } else if (!$('menu').hidden) closeMenu(); else closeBook(); } });
    window.addEventListener('resize', function () { layout(); if (!b) renderHome(); });
    window.addEventListener('pagehide', saveNow); document.addEventListener('visibilitychange', function () { if (document.hidden) saveNow(); else redraw(); });
    wireBook(); wireMenu();
  }

  function init() {
    state = L.load(window.localStorage);
    if (state.lang) I.setLang(state.lang, true);
    names(); wire(); try { BF.sound.setEnabled(!!state.sound); } catch (e) {}
    document.body.className = 'home'; $('menuSet').hidden = true;
    // a reload in the middle of building opens the same set again
    var at = null; try { at = sessionStorage.getItem('bwm.open'); } catch (e) {}
    if (at && L.byId(at)) openSet(at, true); else renderHome();
    window.addEventListener('pagehide', function () { try { if (b) sessionStorage.setItem('bwm.open', b.id); else sessionStorage.removeItem('bwm.open'); } catch (e) {} });
  }
  // reading the screen's state, for the tests (they act through real touch)
  BF.mobil = { _t: {
    ready: true, stats: stats, state: function () { return state; }, set: function () { return b && b.id; }, sub: function () { return sub; }, hand: function () { return hand && L.clone({ h: hand.h, g: hand.g, ok: !!hand.g && ses.world.fits(hand.g) }); },
    cam: function () { var c = L.clone(cam); c.anim = !!anim; return c; }, view: function () { return L.clone(V); }, off: function () { return offMode; }, marks: function () { return marks.slice(); }, cmp: function () { return cmpMode; }, book: function () { return book && { z: book.z, x: book.x, y: book.y, step: book.step }; },
    project: function (q) { return L.project(cam, V, q); }, lift: function () { return hand ? lift() : 0; }, handBox: function () { return handBox(); }, grip: function () { return gest && gest.on && gest.kind === 'brick' ? { ox: gest.ox, oy: gest.oy } : null; }, busy: function () { return b ? !!(anim || raf || dirty.world || iconQ.length) : !!homeQ.length; },
    three: function (q) { var v = new THREE.Vector3(q[0], q[1], q[2]).project(gl.cam); return { x: (v.x + 1) / 2 * V.W, y: (1 - v.y) / 2 * V.H }; }, info: function () { return { calls: gl.r.info.render.calls, tris: gl.r.info.render.triangles, w: gl.r.domElement.width, h: gl.r.domElement.height }; }
  } };
  init();
})();
