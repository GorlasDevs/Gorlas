// ================= GORLAS FOREST (Stage 3, Part B) =================
// Adds: rocks, logs, stumps, a big fallen tree, hiding spots, a pond, flowers, grass.
// Needs forest.js to load first. Everything is merged into ONE mesh for speed.
(function () {
  var K = window.ForestKit;
  if (!K) { console.error('forest2.js must load AFTER forest.js'); return; }

  var H = K.H, Builder = K.Builder, rngMaker = K.rngMaker, pick = K.pick;
  var colliders = K.colliders, spots = K.spots, ICO = K.UNIT_ICO, CONE = K.UNIT_CONE;
  var LOW = new THREE.IcosahedronGeometry(1, 0);   // simple shape for rocks and flower heads

  var _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(),
      _s = new THREE.Vector3(), _e = new THREE.Euler();

  // ---------- COLORS ----------
  var ROCKS = ['#9aa0a8', '#868c96', '#a9aeb6', '#7d8a8f', '#7fa07a'];
  var BARK = ['#8b5a2b', '#7a4e28', '#9a6633'];
  var BUSH = ['#2e9e44', '#3fbf55', '#58d36a', '#35b36a'];
  var LEAF = [['#2e9e44', '#3fbf55', '#58d36a'], ['#ff9f43', '#ffb347', '#e8c93a'], ['#ff8fc7', '#ff6fb5', '#ffb3d9']];
  var MUSH = ['#ff4d4d', '#b76cff', '#ff9f43', '#ff5ea8', '#2d9bf0'];
  var FLOWER = ['#ff5ea8', '#ffd93b', '#ffffff', '#b76cff', '#ff9f43', '#4dd2ff'];
  var GRASS = ['#4fbf3f', '#6fd44a', '#8be05a'];

  // ---------- PLACEMENT HELPERS ----------
  // Is this spot free (not on a tree, the start area, the pond, or another feature)?
  function free(x, z, r) {
    if (Math.hypot(x, z) > 41) return false;
    for (var i = 0; i < spots.length; i++) {
      var sr = spots[i][2];
      var eff = (spots[i][3] || sr >= 10) ? sr : Math.min(sr, 3.6);
      if (Math.hypot(x - spots[i][0], z - spots[i][1]) < eff + r) return false;
    }
    return true;
  }

  // Find a free random spot between distance minD and maxD from the forest center
  function place(rng, r, minD, maxD) {
    for (var t = 0; t < 80; t++) {
      var a = rng() * Math.PI * 2, d = minD + rng() * (maxD - minD);
      var x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (free(x, z, r)) return [x, z];
    }
    return null;
  }

  // Find a free straight line on fairly flat ground (for logs)
  function placeLine(rng, len, clear, minD, maxD) {
    for (var t = 0; t < 120; t++) {
      var a = rng() * Math.PI * 2, d = minD + rng() * (maxD - minD);
      var cx = Math.cos(a) * d, cz = Math.sin(a) * d, ang = rng() * Math.PI * 2;
      var dx = Math.cos(ang), dz = Math.sin(ang);
      var h0 = H(cx - dx * len / 2, cz - dz * len / 2), h1 = H(cx + dx * len / 2, cz + dz * len / 2);
      var ok = true;
      for (var i = 0; i <= 5; i++) {
        var f = i / 5, x = cx + dx * len * (f - 0.5), z = cz + dz * len * (f - 0.5);
        if (!free(x, z, clear) || Math.abs(H(x, z) - (h0 + (h1 - h0) * f)) > 0.5) { ok = false; break; }
      }
      if (ok) return { x: cx, z: cz, ang: ang };
    }
    return null;
  }

  // ---------- ROCKS ----------
  function rock(b, rng, x, z, rad, color) {
    var y = H(x, z) + rad * 0.45;
    _e.set((rng() - 0.5) * 0.5, rng() * 6.28, (rng() - 0.5) * 0.5);
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(rad * (0.9 + rng() * 0.35), rad * (0.65 + rng() * 0.3), rad * (0.9 + rng() * 0.35));
    _m.compose(_p, _q, _s);
    b.add(rad > 1.4 ? ICO : LOW, _m, color || pick(ROCKS, rng), 0.1);
    colliders.push({ kind: 'sphere', c: [x, y, z], r: rad });
  }

  function boulderPile(b, rng, x, z) {
    rock(b, rng, x, z, 2.2 + rng() * 1.2);
    var n = 3 + Math.floor(rng() * 3);
    for (var i = 0; i < n; i++) {
      var a = rng() * 6.28, d = 2.2 + rng() * 1.6;
      rock(b, rng, x + Math.cos(a) * d, z + Math.sin(a) * d, 0.7 + rng() * 1.2);
    }
    spots.push([x, z, 5]);
  }

  // ---------- LOGS AND STUMPS ----------
  function fallenLog(b, rng, x, z, ang, len, r) {
    var dx = Math.cos(ang) * len / 2, dz = Math.sin(ang) * len / 2;
    var ax = x - dx, az = z - dz, bx = x + dx, bz = z + dz;
    var ga = H(ax, az), gb = H(bx, bz);
    b.limb([ax, ga + r * 0.75, az], [bx, gb + r * 0.75, bz], r, r * 0.9, pick(BARK, rng));
    b.blob(x, (ga + gb) / 2 + r * 1.6, z, r * 0.9, '#5fb04a', 0.3);   // moss on top
    spots.push([x, z, len / 2]);
  }

  function logPile(b, rng, x, z, ang) {
    var r = 0.5, len = 5, nx = -Math.sin(ang), nz = Math.cos(ang);
    fallenLog(b, rng, x + nx * 0.55, z + nz * 0.55, ang, len, r);
    fallenLog(b, rng, x - nx * 0.55, z - nz * 0.55, ang, len, r);
    var g = H(x, z), dx = Math.cos(ang) * len / 2, dz = Math.sin(ang) * len / 2;
    b.limb([x - dx, g + 1.2, z - dz], [x + dx, g + 1.2, z + dz], r, r * 0.9, pick(BARK, rng));
  }

  function stump(b, rng, x, z) {
    var g = H(x, z), r = 0.7 + rng() * 0.5, h = 0.7 + rng() * 0.9;
    b.limb([x, g - 0.3, z], [x, g + h, z], r * 1.15, r, pick(BARK, rng));
    b.limb([x, g + h, z], [x, g + h + 0.06, z], r * 0.95, r * 0.95, '#ecd09a', false);
    spots.push([x, z, 1.5]);
  }

  // One huge fallen tree with a root ball and leafy branches
  function fallenTree(b, rng, ln) {
    var len = 14, dx = Math.cos(ln.ang), dz = Math.sin(ln.ang);
    var ax = ln.x - dx * len / 2, az = ln.z - dz * len / 2;
    var bx = ln.x + dx * len / 2, bz = ln.z + dz * len / 2;
    var ay = H(ax, az) + 1.2, by = H(bx, bz) + 1.2;
    var bark = pick(BARK, rng), leaves = pick(LEAF, rng);

    b.limb([ax, ay, az], [bx, by, bz], 1.25, 0.8, bark);

    // root ball with roots sticking up
    var cx = ax - dx * 0.4, cz = az - dz * 0.4;
    b.shape(ICO, cx, ay + 0.6, cz, 2.3, 2.1, 2.3, 0, '#6b4a2f', 0.1);
    colliders.push({ kind: 'sphere', c: [cx, ay + 0.6, cz], r: 2.1 });
    for (var i = 0; i < 6; i++) {
      var a = i * 1.05 + rng();
      b.limb([cx + Math.cos(a) * 1.4, ay + 1.2, cz + Math.sin(a) * 1.4],
             [cx + Math.cos(a) * 2.4, ay + 3 + rng() * 1.2, cz + Math.sin(a) * 2.4], 0.3, 0.08, '#5a3d22');
    }

    // leafy branches (stand on them or hide under them)
    [0.3, 0.55, 0.8].forEach(function (t, k) {
      var tx = ax + (bx - ax) * t, ty = ay + (by - ay) * t, tz = az + (bz - az) * t;
      var a2 = ln.ang + (k % 2 ? 1 : -1) * 1.2;
      var ex = tx + Math.cos(a2) * 2.8, ez = tz + Math.sin(a2) * 2.8, ey = ty + 2.6;
      b.limb([tx, ty, tz], [ex, ey, ez], 0.4, 0.15, bark);
      b.blob(ex, ey + 0.8, ez, 1.4, pick(leaves, rng), 0.9);
    });
    spots.push([ln.x, ln.z, 4]);
  }

  // ---------- HIDING SPOTS ----------
  // Bushes are NOT solid: you can walk inside them and hide
  function bush(b, rng, x, z, size) {
    var n = 4 + Math.floor(rng() * 3), col = pick(BUSH, rng);
    var berries = rng() < 0.6 ? pick(['#ff4d6d', '#b76cff', '#ffd93b'], rng) : null;
    for (var i = 0; i < n; i++) {
      var a = rng() * 6.28, d = rng() * 0.9 * size;
      var bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, rr = (0.9 + rng() * 0.5) * size;
      var by = H(bx, bz) + rr * 0.8;
      b.blob(bx, by, bz, rr, rng() < 0.3 ? pick(BUSH, rng) : col, 0.85);
      if (berries) {
        for (var k = 0; k < 2; k++) {
          var a2 = rng() * 6.28;
          b.shape(LOW, bx + Math.cos(a2) * rr * 0.95, by + rr * 0.3, bz + Math.sin(a2) * rr * 0.95,
                  0.11, 0.11, 0.11, 0, berries, 0.05);
        }
      }
    }
    spots.push([x, z, 2.2 * size]);
  }

  // A ring of bushes with one opening, like a little room
  function hedgeRoom(b, rng, x, z) {
    var open = rng() * 6.28, step = (6.283 - 1.4) / 8;
    for (var i = 0; i < 9; i++) {
      var a = open + 0.7 + i * step;
      bush(b, rng, x + Math.cos(a) * 3, z + Math.sin(a) * 3, 1.1);
    }
    spots.push([x, z, 4]);
  }

  // A rock cave: two side rocks, a back rock, and a log for a roof
  function caveDen(b, rng, x, z) {
    var ang = rng() * 6.28, ax = Math.cos(ang), az = Math.sin(ang), nx = -az, nz = ax;
    var g = H(x, z);
    rock(b, rng, x + ax * 3, z + az * 3, 1.8);
    rock(b, rng, x - ax * 3, z - az * 3, 1.8);
    rock(b, rng, x - nx * 3, z - nz * 3, 2.0);
    b.limb([x - ax * 4.2, g + 2.5, z - az * 4.2], [x + ax * 4.2, g + 2.5, z + az * 4.2], 0.55, 0.5, pick(BARK, rng));
    b.limb([x - ax * 4 + nx * 0.9, g + 2.4, z - az * 4 + nz * 0.9],
           [x + ax * 4 + nx * 0.9, g + 2.4, z + az * 4 + nz * 0.9], 0.45, 0.4, pick(BARK, rng));
    spots.push([x, z, 5]);
  }

  // A stick tepee with a gap to walk in
  function tepee(b, rng, x, z) {
    var g = H(x, z), open = rng() * 6.28;
    for (var i = 0; i < 8; i++) {
      var a = open + 0.5 + i * 0.7;
      var sx = x + Math.cos(a) * 2, sz = z + Math.sin(a) * 2;
      b.limb([sx, H(sx, sz) - 0.1, sz], [x, g + 3.8, z], 0.14, 0.07, pick(BARK, rng));
    }
    b.blob(x, g + 4.0, z, 0.6, pick(pick(LEAF, rng), rng), 0.8);
    spots.push([x, z, 3.2]);
  }

  // ---------- DECORATIONS ----------
  function mushroom(b, rng, x, z, h) {
    var g = H(x, z), capR = h * 0.55 + 0.4, col = pick(MUSH, rng);
    b.limb([x, g - 0.2, z], [x, g + h, z], 0.32, 0.26, '#f6ecd8');
    b.shape(ICO, x, g + h, z, capR, capR * 0.55, capR, 0, col, 0.06);
    for (var k = 0; k < 4; k++) {
      var a = rng() * 6.28, rr = capR * 0.5 * (0.3 + rng() * 0.7);
      var off = capR * 0.55 * Math.sqrt(1 - (rr / capR) * (rr / capR));
      b.blob(x + Math.cos(a) * rr, g + h + off * 0.9, z + Math.sin(a) * rr, capR * 0.14, '#ffffff', 0.6);
    }
    colliders.push({ kind: 'sphere', c: [x, g + h, z], r: capR * 0.8 });
  }

  function mushroomGrove(b, rng, x, z) {
    var n = 3 + Math.floor(rng() * 3);
    for (var i = 0; i < n; i++) {
      var a = rng() * 6.28, d = i === 0 ? 0 : 1 + rng() * 1.4;
      mushroom(b, rng, x + Math.cos(a) * d, z + Math.sin(a) * d, 1 + rng() * 2.2);
    }
    spots.push([x, z, 3]);
  }

  function flowerPatch(b, rng, x, z) {
    var n = 8 + Math.floor(rng() * 7), col = pick(FLOWER, rng);
    for (var i = 0; i < n; i++) {
      var a = rng() * 6.28, d = rng() * 2.2;
      var fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d, g = H(fx, fz), hh = 0.35 + rng() * 0.3;
      b.limb([fx, g, fz], [fx, g + hh, fz], 0.025, 0.02, '#3a9a3a', false);
      b.shape(LOW, fx, g + hh + 0.04, fz, 0.13, 0.09, 0.13, 0, rng() < 0.75 ? col : pick(FLOWER, rng), 0.05);
    }
  }

  // Tall grass: some clumps are tall enough to hide behind
  function grassClump(b, rng, x, z) {
    var col = pick(GRASS, rng), n = 6 + Math.floor(rng() * 3), tall = rng() < 0.4 ? 1.6 : 1;
    for (var i = 0; i < n; i++) {
      var a = rng() * 6.28, d = rng() * 0.7, gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d;
      var h = (0.8 + rng() * 0.8) * tall;
      b.shape(CONE, gx, H(gx, gz) + h / 2, gz, 0.13, h, 0.13, 0, col, 0.12);
    }
  }

  // ---------- THE POND ----------
  function buildPond(b, rng, el) {
    var px = -9, pz = 6, g = H(px, pz);
    spots.push([px, pz, 6.2, true]);

    var geo = new THREE.CircleGeometry(4.6, 32);
    geo.rotateX(-Math.PI / 2);
    var water = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#4fc3f7', transparent: true, opacity: 0.85 }));
    water.position.set(px, g + 0.1, pz);
    el.setObject3D('pond', water);

    for (var i = 0; i < 12; i++) {                       // rocks around the edge
      var a = (i + 0.5) * 0.5236;
      rock(b, rng, px + Math.cos(a) * 4.8, pz + Math.sin(a) * 4.8, 0.5 + rng() * 0.4);
    }
    // a log bridge across the pond
    b.limb([px - 6.2, g + 0.5, pz], [px + 6.2, g + 0.5, pz], 0.5, 0.45, '#8b5a2b');
    b.blob(px, g + 1.0, pz, 0.8, '#5fb04a', 0.3);
  }

  // ---------- WELCOME SIGN ----------
  function mk(parent, tag, attrs) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }
  function buildSign(el) {
    var s = mk(el, 'a-entity', { position: '3 0 5', rotation: '0 200 0' });
    mk(s, 'a-box', { position: '0 1 0', width: 0.15, height: 2, depth: 0.15, color: '#6b4a2f' });
    mk(s, 'a-box', { position: '0 2 0.05', width: 2.8, height: 1.1, depth: 0.1, color: '#c89b5a' });
    mk(s, 'a-text', { value: 'CLIMB THE TREES!\nDon\'t get tagged!', align: 'center',
      position: '0 2 0.12', width: 2.5, color: '#3b2a1a' });
  }

  // ---------- THE COMPONENT ----------
  AFRAME.registerComponent('forest-extras', {
    init: function () {
      var self = this;
      // wait until forest-world has finished building the trees
      if (this.el.hasLoaded) this.build();
      else this.el.addEventListener('loaded', function () { self.build(); });
    },

    build: function () {
      var b = new Builder(4242), rng = rngMaker(9091), i, p, ln;

      buildPond(b, rng, this.el);
      buildSign(this.el);

      ln = placeLine(rng, 14, 2.6, 8, 34);                       // 1 big fallen tree
      if (ln) fallenTree(b, rng, ln);

      for (i = 0; i < 3; i++) { p = place(rng, 6, 12, 36); if (p) caveDen(b, rng, p[0], p[1]); }
      for (i = 0; i < 5; i++) { p = place(rng, 5, 10, 38); if (p) boulderPile(b, rng, p[0], p[1]); }
      for (i = 0; i < 3; i++) { p = place(rng, 5, 8, 36); if (p) hedgeRoom(b, rng, p[0], p[1]); }
      for (i = 0; i < 2; i++) { p = place(rng, 3.5, 8, 36); if (p) tepee(b, rng, p[0], p[1]); }
      for (i = 0; i < 5; i++) { p = place(rng, 3, 8, 38); if (p) mushroomGrove(b, rng, p[0], p[1]); }

      for (i = 0; i < 3; i++) { ln = placeLine(rng, 5.2, 2, 8, 38); if (ln) logPile(b, rng, ln.x, ln.z, ln.ang); }
      for (i = 0; i < 9; i++) {
        ln = placeLine(rng, 4 + rng() * 3, 1.5, 8, 40);
        if (ln) fallenLog(b, rng, ln.x, ln.z, ln.ang, 4 + rng() * 3, 0.45 + rng() * 0.35);
      }
      for (i = 0; i < 8; i++) { p = place(rng, 1.5, 8, 40); if (p) stump(b, rng, p[0], p[1]); }
      for (i = 0; i < 10; i++) { p = place(rng, 2, 8, 40); if (p) bush(b, rng, p[0], p[1], 0.9 + rng() * 0.5); }
      for (i = 0; i < 28; i++) { p = place(rng, 0.8, 6, 40); if (p) rock(b, rng, p[0], p[1], 0.25 + rng() * 0.4); }
      for (i = 0; i < 16; i++) { p = place(rng, 2.2, 6, 40); if (p) flowerPatch(b, rng, p[0], p[1]); }
      for (i = 0; i < 55; i++) { p = place(rng, 0.8, 6, 41); if (p) grassClump(b, rng, p[0], p[1]); }

      this.el.setObject3D('extras', b.build());
    }
  });
})();
