/* Bricks World Mobil: the logic of the phone building screen, without a page and without THREE (also runs in Node for test/run.js).
   Needs BF.core (shared/core.js). Everything here works on plain data:
   save    load(storage), save(storage, state): the phone game's own key, never the desktop game's
   sets    order(), steps(b), stepParts(b, n), tray(b, n, pieces), compare(b, pieces)
   Session one set being built: place, takeOff, undo, reset, counts
   World   where a held brick rests: the desktop builder's settle rule (march, edgeSnap, restBest), nudge, turned
   View    camera arithmetic: a pose and the free part of the screen -> rays, projection, the first view of a step */
var BF = (typeof window !== 'undefined') ? (window.BF = window.BF || {}) : { core: require('./shared/core.js') };
(function () {
  'use strict';
  var C = BF.core, GX = C.GX, GY = C.GY, GZ = C.GZ, LY = C.LY, BS = 3;
  var KEY = 'bricksworld.mobil.v1';
  var FOV = 40, TAN = Math.tan(FOV * Math.PI / 360), MAXD = 230;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------------------------------------------------------------- the save
  function fresh() { var s = C.defaultState(); s.gfx = 'low'; return s; }
  function load(storage) {
    var raw = null;
    try { raw = storage.getItem(KEY); if (raw) raw = JSON.parse(raw); } catch (e) { raw = null; }
    if (!raw) return fresh();
    var s = C.sanitize(raw);
    if (s.gfx !== 'high') s.gfx = 'low';          // a phone starts on low; there is no "auto" here
    return s;
  }
  function save(storage, state) { try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; } }

  // ---------------------------------------------------------------- sets, steps, the box
  function order() { return C.BUILDINGS.slice().sort(function (a, b) { return a.pieces.length - b.pieces.length; }); }
  function byId(id) { return C.BUILDINGS.filter(function (b) { return b.id === id; })[0] || null; }
  function sizeNote(b) { var n = b.pieces.length; return n >= 600 ? 'huge' : n >= 300 ? 'big' : ''; }
  function steps(b) {
    var out = [];
    b.chapters.forEach(function (ch, ci) { ch.steps.forEach(function (s) { out.push({ n: out.length, ci: ci, ch: ch, pieces: s.pieces }); }); });
    return out;
  }
  function rotN(k) { var K = C.KINDS[k]; return K.turn === false ? 1 : clamp(K.rot | 0 || 1, 1, 4); }
  function baseOf(p) {   // the part's size as it lies in the box (r = 0)
    var ss = C.KINDS[p.k].sizes, i, o;
    for (var r = 0; r < 2; r++) for (i = 0; i < ss.length; i++) { o = C.orientSize(p.k, ss[i], (p.r | 0) + r); if (o[0] === p.sx && o[1] === p.sy && o[2] === p.sz) return ss[i].slice(); }
    return [p.sx, p.sy, p.sz];
  }
  // the parts a step needs, in the order the step names them: [{ key, n, E (a booklet piece), base }]
  function stepParts(b, n) {
    var S = steps(b)[n], by = {}, out = [];
    if (S) S.pieces.forEach(function (i) {
      var E = b.pieces[i], key = C.partKey(E);
      if (!by[key]) { by[key] = { key: key, n: 0, E: E, base: baseOf(E) }; out.push(by[key]); }
      by[key].n++;
    });
    return out;
  }
  // the box as one strip: this step's parts first, then the rest as the box is sorted; [{ key, k, sx, sy, sz, c, count, left, now }]
  function tray(b, n, pieces) {
    var left = C.remaining(b, pieces), now = {}, first = [], rest = [], inv = {};
    C.inventory(b).forEach(function (e) { e.left = Math.max(0, left[e.key]); e.now = false; inv[e.key] = e; });
    stepParts(b, n).forEach(function (q) { var e = inv[q.key]; if (e && !now[q.key]) { now[q.key] = 1; e.now = true; first.push(e); } });
    C.inventory(b).forEach(function (e) { if (!now[e.key]) rest.push(inv[e.key]); });
    return first.concat(rest);
  }
  function footTxt(s) { return Math.min(s[0], s[2]) + '\u00d7' + Math.max(s[0], s[2]); }
  function boxLeft(b, pieces) { var r = C.remaining(b, pieces), n = 0; Object.keys(r).forEach(function (k) { n += Math.max(0, r[k]); }); return n; }

  /* How the build differs from the booklet:
     { total, right, inBox, match (0..1), same (the whole set, exactly), list: [{ placed (index into pieces), step (0-based, or -1), colour }] }
     list holds the placed bricks that are not where the booklet has them (BF.core.differences) and those in another colour; `step` is the first
     step that still lacks that very part. */
  function compare(b, pieces) {
    var df = C.differences(b, pieces), pr = C.progress(b, pieces), S = steps(b), stepOf = {}, want = {}, list = [];
    S.forEach(function (s) { s.pieces.forEach(function (i) { stepOf[i] = s.n; }); });
    df.missing.slice().sort(function (a, c) { return stepOf[a] - stepOf[c]; }).forEach(function (i) { var k = C.partKey(b.pieces[i]); (want[k] = want[k] || []).push(stepOf[i]); });
    df.extra.forEach(function (j) { var w = want[C.partKey(pieces[j])]; list.push({ placed: j, step: w && w.length ? w.shift() : -1, colour: false }); });
    if (pr.colour) S.forEach(function (s) { C.stepStatus(b, s.n, pieces).colour.forEach(function (c) { list.push({ placed: c.placed, step: s.n, colour: true }); }); });
    list.sort(function (a, c) { return (a.step < 0 ? 1e6 : a.step) - (c.step < 0 ? 1e6 : c.step) || a.placed - c.placed; });
    return { total: pr.total, right: pr.done, inBox: boxLeft(b, pieces), match: pr.match, list: list, same: pr.done === pr.total && !list.length };
  }

  // ---------------------------------------------------------------- one set being built
  function Session(b, sub) { this.b = b; this.sub = sub; this.undoStack = []; this.world = new World(b, sub.pieces); }
  Session.prototype = {
    changed: function () { this.world = new World(this.b, this.sub.pieces); },
    push: function (op) { this.undoStack.push(op); if (this.undoStack.length > 300) this.undoStack.shift(); },
    left: function (key) { var r = C.remaining(this.b, this.sub.pieces); return r.hasOwnProperty(key) ? Math.max(0, r[key]) : 0; },
    empty: function () { return boxLeft(this.b, this.sub.pieces) === 0; },
    // any brick of the box may go anywhere it fits; '' = placed, else why not
    place: function (g) {
      if (!g) return 'nothing';
      if (this.left(C.partKey(g)) <= 0) return 'none';
      if (!this.world.fits(g)) return 'room';
      var p = { k: g.k, x: g.x, y: g.y, z: g.z, sx: g.sx, sy: g.sy, sz: g.sz, r: g.r | 0, u: g.u | 0, c: g.c | 0 };
      this.sub.pieces.push(p); this.push({ t: 'place' }); this.changed();
      return '';
    },
    takeOff: function (i) {
      var p = this.sub.pieces[i]; if (!p) return null;
      this.sub.pieces.splice(i, 1); this.push({ t: 'take', i: i, p: p }); this.changed();
      return p;
    },
    reset: function () {
      if (!this.sub.pieces.length && !this.sub.step) return;
      this.push({ t: 'reset', pieces: this.sub.pieces.slice(), step: this.sub.step });
      this.sub.pieces.length = 0; this.sub.step = 0; this.changed();
    },
    undo: function () {
      var op = this.undoStack.pop(), ps = this.sub.pieces; if (!op) return null;
      if (op.t === 'place') op.p = ps.pop();
      else if (op.t === 'take') ps.splice(op.i, 0, op.p);
      else { ps.length = 0; op.pieces.forEach(function (p) { ps.push(p); }); this.sub.step = op.step; }
      this.changed();
      return op;
    }
  };

  // ---------------------------------------------------------------- the held brick: a part and the way the player turned it
  function hold(key, r, u) {
    var e = null, i; for (i = 0; i < C.BUILDINGS.length && !e; i++) e = C.inventory(C.BUILDINGS[i]).filter(function (q) { return q.key === key; })[0] || null;
    if (!e) return null;
    var K = C.KINDS[e.k];
    return { key: key, k: e.k, base: [e.sx, e.sy, e.sz], c: e.c, r: ((r | 0) % rotN(e.k) + rotN(e.k)) % rotN(e.k), u: K.flip && u ? 1 : 0 };
  }
  function pieceOf(h, x, y, z) { var s = C.orientSize(h.k, h.base, h.r); return { k: h.k, x: x, y: y, z: z, sx: s[0], sy: s[1], sz: s[2], r: h.r, u: h.u, c: h.c }; }
  function canTurn(h) { return !!h && rotN(h.k) > 1; }
  function canFlip(h) { return !!h && !!C.KINDS[h.k].flip; }

  // ---------------------------------------------------------------- where a brick rests
  // the cells along o + t d (grid space: x studs, y layers, z studs); visit(x, y, z, t, axis, step) returns true to stop
  function dda(o, d, tA, tB, visit) {
    var G = [GX, GY, GZ], t0 = tA, t1 = tB, ax = -1, a, ta, tb, tt;
    for (a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-12) { if (o[a] < 0 || o[a] > G[a]) return; continue; }
      ta = -o[a] / d[a]; tb = (G[a] - o[a]) / d[a]; if (ta > tb) { tt = ta; ta = tb; tb = tt; }
      if (ta > t0) { t0 = ta; ax = a; }
      if (tb < t1) t1 = tb;
    }
    if (t0 > t1) return;
    var cell = [], step = [], tm = [], td = [], t = t0;
    for (a = 0; a < 3; a++) {
      cell[a] = clamp(Math.floor(o[a] + d[a] * (t0 + 1e-7)), 0, G[a] - 1);
      step[a] = d[a] > 0 ? 1 : d[a] < 0 ? -1 : 0;
      tm[a] = step[a] > 0 ? (cell[a] + 1 - o[a]) / d[a] : step[a] < 0 ? (cell[a] - o[a]) / d[a] : Infinity;
      td[a] = step[a] ? Math.abs(1 / d[a]) : Infinity;
    }
    for (var n = 0; n < 400; n++) {
      if (visit(cell[0], cell[1], cell[2], t, ax, step)) return;
      var m = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2);
      t = tm[m]; if (t > t1) return;
      cell[m] += step[m]; if (cell[m] < 0 || cell[m] >= G[m]) return;
      tm[m] += td[m]; ax = m;
    }
  }
  function World(b, pieces) { this.b = b; this.ps = pieces; this.PW = Math.min(b.plate.w, GX); this.PD = Math.min(b.plate.d, GZ); this.occ = null; }
  World.prototype = {
    at: function (x, y, z) {
      if (x < 0 || y < 0 || z < 0 || x >= GX || y >= GY || z >= GZ) return -1;
      if (!this.occ) this.occ = C.occupancy(this.ps);
      return this.occ[x + GX * (y + GY * z)];
    },
    fits: function (g) { return !!g && g.x >= 0 && g.y >= 0 && g.z >= 0 && g.x + g.sx <= this.PW && g.z + g.sz <= this.PD && g.y + g.sy <= GY && C.canPlace(this.ps, g, this.b); },
    // the first brick (or the plate) along a ray given in view space { o, d } (y in studs)
    march: function (ray, withPlate) {
      var o = [ray.o[0], ray.o[1] / LY, ray.o[2]], d = [ray.d[0], ray.d[1] / LY, ray.d[2]], best = null, me = this;
      if (withPlate && d[1] < -1e-9 && o[1] > 0) {
        var tp = -o[1] / d[1], px = o[0] + d[0] * tp, pz = o[2] + d[2] * tp;
        if (px >= 0 && pz >= 0 && px < this.PW && pz < this.PD) best = { plate: true, t: tp, idx: -1, n: [0, 1, 0], adj: [Math.floor(px), 0, Math.floor(pz)] };
      }
      dda(o, d, 0, Infinity, function (x, y, z, t, ax, step) {
        if (best && t > best.t + 1e-6) return true;
        var i = me.at(x, y, z); if (i < 0 || ax < 0) return false;
        var n = [0, 0, 0]; n[ax] = -step[ax];
        best = { plate: false, t: t, idx: i, py: me.ps[i].y, n: n, adj: [x + n[0], y + n[1], z + n[2]] };
        return true;
      });
      return best;
    },
    // passing close to the edge of a raised brick: beside it at its height, instead of the plate far below (desktop rule)
    edgeSnap: function (ray) {
      var o = [ray.o[0], ray.o[1] / LY, ray.o[2]], d = [ray.d[0], ray.d[1] / LY, ray.d[2]], best = null;
      if (Math.abs(d[1]) < 1e-9) return null;
      for (var i = 0; i < this.ps.length; i++) {
        var p = this.ps[i]; if (p.y <= 0) continue;
        var t = (p.y + p.sy / 2 - o[1]) / d[1]; if (!(t > 0)) continue;
        var px = o[0] + d[0] * t, pz = o[2] + d[2] * t, dx = Math.max(p.x - px, 0, px - (p.x + p.sx)), dz = Math.max(p.z - pz, 0, pz - (p.z + p.sz)), dist = Math.max(dx, dz);
        if (dist <= 0 || dist > 0.9) continue;
        var n = [0, 0, 0]; if (dx >= dz) n[0] = px < p.x ? -1 : 1; else n[2] = pz < p.z ? -1 : 1;
        var ax = clamp(Math.floor(px), p.x, p.x + p.sx - 1) + n[0], az = clamp(Math.floor(pz), p.z, p.z + p.sz - 1) + n[2];
        if (ax < 0 || az < 0 || ax >= this.PW || az >= this.PD || this.at(ax, p.y, az) >= 0) continue;
        var sc = dist + t * 1e-4;
        if (!best || sc < best.sc) best = { sc: sc, plate: false, snap: true, t: t, idx: i, py: p.y, n: n, adj: [ax, p.y, az] };
      }
      return best;
    },
    /* what an aim ray points at. Off the plate the brick follows along the plate's edge; null only when the ray never comes down. */
    target: function (ray) {
      var T = this.march(ray, true);
      if (!T || T.plate) T = this.edgeSnap(ray) || T;
      if (T) return T;
      if (ray.d[1] > -1e-6) return null;
      var t = -ray.o[1] / ray.d[1], x = clamp(Math.floor(ray.o[0] + ray.d[0] * t), 0, this.PW - 1), z = clamp(Math.floor(ray.o[2] + ray.d[2] * t), 0, this.PD - 1), y = 0;
      while (this.at(x, y, z) >= 0) y++;
      return { plate: y === 0, t: t, idx: -1, n: [0, 1, 0], adj: [x, y, z] };
    },
    /* the desktop's settle rule: of the spots where the brick still sits on the stud aimed at, the one resting on the most studs;
       ties go to the one most centred on the aim. Only what is already built counts, never the booklet. */
    restBest: function (h, mn, adj) {
      var y = mn[1], g0 = pieceOf(h, 0, y, 0), foot = [], best = null, bs = -1, bd = 1e9, me = this;
      C.pieceCells(g0).forEach(function (c) { if (c.y === y) foot.push([c.x, c.z]); });
      for (var x = adj[0] - g0.sx + 1; x <= adj[0]; x++) for (var z = adj[2] - g0.sz + 1; z <= adj[2]; z++) {
        if (x < 0 || z < 0 || x + g0.sx > this.PW || z + g0.sz > this.PD) continue;
        var on = false, sup = 0;
        for (var i = 0; i < foot.length; i++) {
          var fx = x + foot[i][0], fz = z + foot[i][1];
          if (fx === adj[0] && fz === adj[2]) on = true;
          if (y === 0 || me.at(fx, y - 1, fz) >= 0) sup++;
        }
        if (!on) continue;
        var d = Math.abs(x - mn[0]) + Math.abs(z - mn[2]);
        if (sup > bs || (sup === bs && d < bd)) { var g = pieceOf(h, x, y, z); if (me.fits(g)) { best = g; bs = sup; bd = d; } }
      }
      return best;
    },
    // the held brick at a target: on a top face it settles (restBest); against a side it lines up with that brick's rows and slides to the nearest room
    settle: function (h, T) {
      var g0 = pieceOf(h, 0, 0, 0), s = [g0.sx, g0.sy, g0.sz], G = [this.PW, GY, this.PD], mn = [], a, y;
      for (a = 0; a < 3; a++) {
        if (T.n[a] > 0) mn[a] = T.adj[a];
        else if (T.n[a] < 0) mn[a] = T.adj[a] - s[a] + 1;
        else if (a === 1) { y = T.adj[1]; if (s[1] % BS === 0) { var by = T.py != null ? T.py : y; y = by + BS * Math.floor((y - by) / BS); } mn[a] = y; }
        else mn[a] = T.adj[a] - Math.floor((s[a] - 1) / 2);
        mn[a] = clamp(mn[a], 0, G[a] - s[a]);
      }
      if (T.n[1] > 0) { var best = this.restBest(h, mn, T.adj); if (best) return best; }
      var g = pieceOf(h, mn[0], mn[1], mn[2]), p = this.ps[T.idx];
      if (T.snap && p) { var bk = T.n[0] ? 'z' : 'x', sk = T.n[0] ? 'sz' : 'sx'; if (g[sk] <= p[sk]) g[bk] = clamp(g[bk], p[bk], p[bk] + p[sk] - g[sk]); g.y = p.y; }
      if (this.fits(g)) return g;
      var base = [g.x, g.y, g.z], lo = [], hi = [], cand = [];
      for (a = 0; a < 3; a++) {
        if (T.n[a] || (a === 1 && !T.n[1])) { lo[a] = hi[a] = base[a]; continue; }
        lo[a] = Math.max(0, T.adj[a] - s[a]); hi[a] = Math.min(G[a] - s[a], T.adj[a] + 1);
      }
      for (var x = lo[0]; x <= hi[0]; x++) for (y = lo[1]; y <= hi[1]; y++) for (var z = lo[2]; z <= hi[2]; z++) {
        var pos = [x, y, z], out = 0;
        for (a = 0; a < 3; a++) if (lo[a] !== hi[a] && (T.adj[a] < pos[a] || T.adj[a] >= pos[a] + s[a])) out++;
        if (out < 2) cand.push([Math.abs(x - base[0]) + Math.abs(y - base[1]) + Math.abs(z - base[2]) + out * 100, x, y, z]);
      }
      cand.sort(function (q, r) { return q[0] - r[0]; });
      for (var i = 0; i < cand.length; i++) { var t = pieceOf(h, cand[i][1], cand[i][2], cand[i][3]); if (this.fits(t)) return t; }
      return g;   // no room anywhere near: shown red
    },
    rests: function (g) { if (g.y === 0) return true; var q = clone(g); q.y--; return !this.fits(q); },
    // after a slide or a turn: a brick that was resting rests again (down to what is under it now, or up onto what is in the way);
    // one that hung at a wall keeps its height. null = no room there
    rerest: function (q, was) {
      if (this.fits(q)) { if (was) while (!this.rests(q)) q.y--; return q; }
      if (!was) return null;
      for (q.y++; q.y + q.sy <= GY; q.y++) if (this.fits(q)) return q;
      return null;
    },
    nudge: function (g, dx, dz) {
      var q = clone(g), was = !this.fits(g) || this.rests(g);
      q.x += dx; q.z += dz;
      if (q.x < 0 || q.z < 0 || q.x + q.sx > this.PW || q.z + q.sz > this.PD) return null;
      return this.rerest(q, was);
    },
    // the brick in its new turn `h`, on the same middle stud as `g`
    turned: function (g, h) {
      var q = pieceOf(h, 0, g.y, 0), was = !this.fits(g) || this.rests(g);
      q.x = clamp(g.x + Math.floor((g.sx - 1) / 2) - Math.floor((q.sx - 1) / 2), 0, this.PW - q.sx);
      q.z = clamp(g.z + Math.floor((g.sz - 1) / 2) - Math.floor((q.sz - 1) / 2), 0, this.PD - q.sz);
      return this.rerest(clone(q), was) || q;
    },
    pieceUnder: function (ray) { var h = this.march(ray, false); return h ? h.idx : -1; }
  };
  // one stud in x / z for an arrow: sx = right (+1) / left (-1) on the screen, sz = away (+1) / nearer (-1)
  function slideDir(yaw, sx, sz) {
    var fx = -Math.cos(yaw), fz = -Math.sin(yaw);
    if (Math.abs(fx) >= Math.abs(fz)) return [Math.sign(fx) * sz || 0, Math.sign(fx) * sx || 0];
    return [-Math.sign(fz) * sx || 0, Math.sign(fz) * sz || 0];
  }

  // ---------------------------------------------------------------- the camera
  // pose { yaw, pitch, dist, tx, ty, tz }; view { W, H, free: { l, t, r, b } }: the pose's target is drawn in the middle of the free part
  function basis(p) {
    var cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    return { o: [cp * cy, sp, cp * sy], r: [sy, 0, -cy], u: [-sp * cy, cp, -sp * sy] };
  }
  function eye(p) { var o = basis(p).o; return [p.tx + p.dist * o[0], p.ty + p.dist * o[1], p.tz + p.dist * o[2]]; }
  function centre(v) { return [(v.free.l + v.free.r) / 2, (v.free.t + v.free.b) / 2]; }
  function rayAt(p, v, x, y) {
    var B = basis(p), f = v.H / 2 / TAN, c = centre(v), a = (x - c[0]) / f, b = -(y - c[1]) / f, d = [0, 1, 2].map(function (i) { return -B.o[i] + B.r[i] * a + B.u[i] * b; });
    return { o: eye(p), d: d };
  }
  function project(p, v, q) {
    var B = basis(p), e = eye(p), f = v.H / 2 / TAN, c = centre(v), w = [q[0] - e[0], q[1] - e[1], q[2] - e[2]];
    function dot(a) { return a[0] * w[0] + a[1] * w[1] + a[2] * w[2]; }
    var z = -dot(B.o); return { x: c[0] + f * dot(B.r) / z, y: c[1] - f * dot(B.u) / z, z: z };
  }
  function boxOf(list) {
    var b = null;
    list.forEach(function (p) {
      var q = [p.x, p.y * LY, p.z, p.x + p.sx, (p.y + p.sy) * LY, p.z + p.sz];
      b = b ? b.map(function (v, i) { return i < 3 ? Math.min(v, q[i]) : Math.max(v, q[i]); }) : q;
    });
    return b;
  }
  function fitPose(yaw, pitch, b, v) {
    var t = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], B = basis({ yaw: yaw, pitch: pitch }), d = 6;
    var th = TAN * (v.free.r - v.free.l) / v.H, tv = TAN * (v.free.b - v.free.t) / v.H;
    for (var i = 0; i < 8; i++) {
      var q = [(i & 1 ? b[3] : b[0]) - t[0], (i & 2 ? b[4] : b[1]) - t[1], (i & 4 ? b[5] : b[2]) - t[2]];
      var dt = function (a) { return a[0] * q[0] + a[1] * q[1] + a[2] * q[2]; }, z = dt(B.o);
      d = Math.max(d, z + Math.abs(dt(B.r)) / th, z + Math.abs(dt(B.u)) / tv);
    }
    return { yaw: yaw, pitch: pitch, dist: Math.min(d * 1.04, MAXD), tx: t[0], ty: t[1], tz: t[2] };
  }
  function wholeBox(b, pieces) { var q = boxOf(b.pieces.concat(pieces || [])); return [q[0] - 1, 0, q[2] - 1, q[3] + 1, q[4] + 0.5, q[5] + 1]; }
  // which side of the model is its front: where the path to it comes from
  function frontYaw(b) {
    var q = boxOf(b.pieces), cx = (q[0] + q[3]) / 2, cz = (q[2] + q[5]) / 2, s = C.spawn(b);
    return Math.abs(s.x - cx) + Math.abs(s.z - cz) > 0.5 ? Math.atan2(s.z - cz, s.x - cx) : Math.PI / 2;
  }
  function wholePose(b, pieces, v) { return fitPose(frontYaw(b) - 0.6, 0.55, wholeBox(b, pieces), v); }
  function samples(p) {   // points on a piece worth seeing: some top cells and the middle
    var cs = C.pieceCells(p), top = -1, out = [];
    cs.forEach(function (c) { top = Math.max(top, c.y); });
    var tops = cs.filter(function (c) { return c.y === top; }), st = Math.max(1, Math.ceil(tops.length / 4));
    for (var i = 0; i < tops.length; i += st) out.push(tops[i]);
    out.push(cs[cs.length >> 1]);
    return out;
  }
  function blocked(w, e, c) {
    var o = [e[0], e[1] / LY, e[2]], d = [c.x + 0.5 - o[0], c.y + 0.5 - o[1], c.z + 0.5 - o[2]], hit = false;
    dda(o, d, 0, 1, function (x, y, z) { if (x === c.x && y === c.y && z === c.z) return true; if (w.at(x, y, z) >= 0) { hit = true; return true; } return false; });
    return hit;
  }
  /* The first view of a step: the region its pieces go to fills the free part of the screen and is not hidden behind what is built (the desktop's
     scoring). The view is a little off square-on, so depth reads and the four arrows still point along the screen. */
  function stepPose(b, n, w, v, near) {
    var S = steps(b)[n], all = S.pieces.map(function (i) { return b.pieces[i]; }), st = C.stepStatus(b, n, w.ps), whole = wholeBox(b, w.ps), fy = Math.round(frontYaw(b) / (Math.PI / 2)) * Math.PI / 2;
    var focus = st.missing.length ? st.missing.map(function (i) { return all[i]; }) : all, q = boxOf(all), base = near == null ? fy - 0.4 : near;
    var cx = (q[0] + q[3]) / 2, cz = (q[2] + q[5]) / 2, wx = (whole[0] + whole[3]) / 2, wz = (whole[2] + whole[5]) / 2;
    var hx = Math.max(4.5, (q[3] - q[0]) / 2 + 1.5), hz = Math.max(4.5, (q[5] - q[2]) / 2 + 1.5), box = [cx - hx, Math.max(0, q[1] - 0.5), cz - hz, cx + hx, q[4] + 1, cz + hz];
    var lx = q[3] - q[0], lz = q[5] - q[2], best = null;
    for (var k = 0; k < 8; k++) [0.65, 0.9, 1.2].forEach(function (pitch) {
      var yaw = fy + (k >> 1) * Math.PI / 2 + (k & 1 ? 0.4 : -0.4), P = fitPose(yaw, pitch, box, v), e = eye(P), hid = 0, ns = 0, nb = 0;
      focus.forEach(function (E) { var ss = samples(E), m = 0; ss.forEach(function (c) { ns++; if (blocked(w, e, c)) { nb++; m++; } }); if (m === ss.length) hid++; });
      var turn = Math.abs(Math.atan2(Math.sin(yaw - base), Math.cos(yaw - base))), out = Math.cos(yaw - Math.atan2(cz - wz, cx - wx));
      var along = lx > lz * 1.5 ? Math.abs(Math.cos(yaw)) : lz > lx * 1.5 ? Math.abs(Math.sin(yaw)) : 0;
      var score = hid * 10 + 3 * nb / ns + along * 1.2 + turn * 0.5 + (pitch - 0.65) * 1.2 - (Math.abs(cx - wx) + Math.abs(cz - wz) > 2 ? out * 0.6 : 0);
      if (!best || score < best.score) best = { score: score, pose: P };
    });
    return best.pose;
  }

  // ---------------------------------------------------------------- which way the booklet looks at the model, step by step
  // keeps the previous side; turns to the best of the four corners when most new pieces would be hidden (then the turn sign is shown)
  var PIC_PITCH = 0.6;
  function Views(b) { var f = frontYaw(b), q = Math.PI / 4; this.b = b; this.S = steps(b); this.yaws = [f - q, f + q, f + 3 * q, f - 3 * q]; this.occ = new Int16Array(GX * GY * GZ).fill(-1); this.list = []; this.prev = 0; }
  Views.prototype.of = function (n) {
    while (this.list.length <= n && this.list.length < this.S.length) {
      var s = this.S[this.list.length], b = this.b, occ = this.occ, me = this;
      s.pieces.forEach(function (i) { C.pieceCells(b.pieces[i]).forEach(function (c) { occ[c.x + GX * (c.y + GY * c.z)] = i; }); });
      var hid = this.yaws.map(function (y) { return me.hidden(s, y); }), pick = this.prev;
      if (hid[pick] * 2 >= s.pieces.length) [1, 3, 2].forEach(function (d) { var v = (me.prev + d) % 4; if (hid[v] < hid[pick]) pick = v; });
      this.list.push({ yaw: this.yaws[pick], pitch: PIC_PITCH, turned: this.list.length > 0 && pick !== this.prev });
      this.prev = pick;
    }
    return this.list[n];
  };
  Views.prototype.hidden = function (s, yaw) {
    var d = [Math.cos(PIC_PITCH) * Math.cos(yaw) * 0.3, Math.sin(PIC_PITCH) / LY * 0.3, Math.cos(PIC_PITCH) * Math.sin(yaw) * 0.3], occ = this.occ, b = this.b, n = 0;
    s.pieces.forEach(function (i) {
      var cs = C.pieceCells(b.pieces[i]), seen = 0;
      cs.forEach(function (c) {
        for (var x = c.x + 0.5, y = c.y + 0.5, z = c.z + 0.5, t = 0; t < 400; t++) {
          x += d[0]; y += d[1]; z += d[2];
          if (x < 0 || z < 0 || x >= GX || y >= GY || z >= GZ) break;
          var o = occ[(x | 0) + GX * ((y | 0) + GY * (z | 0))]; if (o >= 0 && o !== i) return;
        }
        seen++;
      });
      if (seen < Math.max(1, cs.length * 0.25)) n++;
    });
    return n;
  };
  function stepModel(b, n) {
    var S = steps(b), pieces = [], isNew = [], plate = false;
    for (var i = 0; i <= n; i++) S[i].pieces.forEach(function (j) { pieces.push(b.pieces[j]); isNew.push(i === n); if (i === n && b.pieces[j].y === 0) plate = true; });
    return { pieces: pieces, isNew: isNew, plate: plate };
  }

  BF.mlogic = { KEY: KEY, FOV: FOV, MAXD: MAXD, fresh: fresh, load: load, save: save, order: order, byId: byId, sizeNote: sizeNote, steps: steps, stepParts: stepParts, tray: tray,
    baseOf: baseOf, footTxt: footTxt, boxLeft: boxLeft, compare: compare, Session: Session, World: World, hold: hold, pieceOf: pieceOf, canTurn: canTurn, canFlip: canFlip, rotN: rotN,
    slideDir: slideDir, basis: basis, eye: eye, centre: centre, rayAt: rayAt, project: project, boxOf: boxOf, fitPose: fitPose, wholePose: wholePose, stepPose: stepPose, frontYaw: frontYaw,
    Views: Views, stepModel: stepModel, clamp: clamp, clone: clone };
})();
if (typeof module !== 'undefined') module.exports = BF.mlogic;
