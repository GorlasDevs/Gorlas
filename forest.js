// ================= GORLAS FOREST (Stage 3, Part A) =================
// Builds: hilly ground, boundary wall, big climbable trees, small pine trees.
// All trees are merged into ONE mesh so the Quest 3S stays fast.
(function () {

  // ---------- 1. HILLS ----------
  // Each hill is: [x, z, height, size]
  var HILLS = [
    [-25, -15, 6, 12],
    [28, 10, 8, 14],
    [0, 30, 4, 10],
    [-30, 25, 5, 9],
    [15, -30, 5, 10]
  ];

  // Height of the ground at any point (also used for walking on hills)
  function H(x, z) {
    var h = 0;
    for (var i = 0; i < HILLS.length; i++) {
      var dx = x - HILLS[i][0], dz = z - HILLS[i][1];
      h += HILLS[i][2] * Math.exp(-(dx * dx + dz * dz) / (HILLS[i][3] * HILLS[i][3]));
    }
    return h;
  }
  window.ForestHeight = H;

  // ---------- 2. HELPERS ----------
  function rngMaker(seed) {
    return function () {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
  }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

  // Things you can touch/climb (used by the climbing system in Stage 4)
  var colliders = [];
  var spots = []; // [x, z, radius] areas already used, so decorations don't overlap

  // ---------- 3. THE MERGER (combines many shapes into one mesh) ----------
  var _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(),
      _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(),
      _c = new THREE.Color();
  var UNIT_ICO = new THREE.IcosahedronGeometry(1, 1);
  var UNIT_CONE = new THREE.ConeGeometry(1, 1, 7, 1);

  function Builder(seed) {
    this.pos = []; this.nor = []; this.col = []; this.idx = [];
    this.rng = rngMaker(seed || 7);
  }

  Builder.prototype.add = function (geometry, matrix, color, jitter) {
    var g = geometry.clone();
    g.applyMatrix4(matrix);
    var p = g.attributes.position, n = g.attributes.normal;
    var base = this.pos.length / 3;
    _c.set(color);
    var k = 1 + (jitter || 0) * (this.rng() - 0.5) * 2;
    for (var i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(Math.min(1, _c.r * k), Math.min(1, _c.g * k), Math.min(1, _c.b * k));
    }
    if (g.index) {
      for (var a = 0; a < g.index.count; a++) this.idx.push(base + g.index.getX(a));
    } else {
      for (var b = 0; b < p.count; b++) this.idx.push(base + b);
    }
    g.dispose();
  };

  // A round tube from point a to point b (trunks, branches, logs)
  // rA = thickness at a, rB = thickness at b
  Builder.prototype.limb = function (a, b, rA, rB, color, solid) {
    _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    var len = _d.length();
    _q.setFromUnitVectors(_up, _d.clone().normalize());
    _p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    _s.set(1, len, 1);
    _m.compose(_p, _q, _s);
    var geo = new THREE.CylinderGeometry(rB, rA, 1, 8, 1);
    this.add(geo, _m, color, 0.08);
    geo.dispose();
    if (solid !== false) colliders.push({ kind: 'capsule', a: a.slice(), b: b.slice(), r0: rA, r1: rB });
  };

  // Any shape, placed and stretched
  Builder.prototype.shape = function (geo, x, y, z, sx, sy, sz, rotY, color, jitter) {
    _q.setFromAxisAngle(_up, rotY || 0);
    _p.set(x, y, z);
    _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    this.add(geo, _m, color, jitter);
  };

  // A round puffy blob (leaves)
  Builder.prototype.blob = function (x, y, z, r, color, squash) {
    this.shape(UNIT_ICO, x, y, z, r, r * (squash || 1), r, 0, color, 0.12);
  };

  Builder.prototype.build = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  };

  // Part B will use these too
  window.ForestKit = { H: H, Builder: Builder, rngMaker: rngMaker, pick: pick,
                       colliders: colliders, spots: spots, UNIT_ICO: UNIT_ICO, UNIT_CONE: UNIT_CONE };
  window.ForestColliders = colliders;

  // ---------- 4. THE GROUND ----------
  function makeGround() {
    var geo = new THREE.PlaneGeometry(110, 110, 64, 64);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var cols = new Float32Array(pos.count * 3);
    var grass = new THREE.Color('#55bf48'), light = new THREE.Color('#7fd957'),
        hill = new THREE.Color('#a4e35f'), dirt = new THREE.Color('#dcc68f'),
        c = new THREE.Color();
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i), y = H(x, z);
      pos.setY(i, y);
      var patch = 0.5 + 0.5 * Math.sin(x * 0.35) * Math.sin(z * 0.31);
      c.copy(grass).lerp(light, patch * 0.7);
      c.lerp(hill, Math.min(1, y / 7) * 0.6);
      var d = Math.hypot(x, z + 4);                   // sandy clearing at the start area
      var t = Math.max(0, Math.min(1, (8 - d) / 2));
      c.lerp(dirt, t);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  }

  // ---------- 5. BIG CLIMBABLE TREES ----------
  // [x, z, size]
  var BIG = [
    [-14, -6, 1.0], [-8, -16, 1.1], [-20, -20, 1.0], [10, -14, 1.05], [18, -24, 1.1],
    [6, -26, 1.0], [0, -36, 1.0], [16, 6, 1.1], [22, 15, 1.0], [6, 18, 1.05],
    [-4, 20, 1.0], [-24, 10, 1.1], [-18, 16, 1.0], [34, -6, 1.1], [33, -15, 1.0],
    [-34, -4, 1.0], [-31, -26, 1.1]
  ];
  var BARKS = ['#8b5a2b', '#7a4e28', '#9a6633'];
  var LEAVES = [
    ['#2e9e44', '#3fbf55', '#58d36a'],   // green
    ['#35b36a', '#58d36a', '#7cd44a'],   // light green
    ['#ff9f43', '#ffb347', '#e8c93a'],   // autumn
    ['#ff8fc7', '#ff6fb5', '#ffb3d9']    // blossom
  ];
  function leafSet(rng) {
    var r = rng();
    if (r < 0.4) return LEAVES[0];
    if (r < 0.7) return LEAVES[1];
    if (r < 0.88) return LEAVES[2];
    return LEAVES[3];
  }

  function addBranch(b, x, z, s, y, ang, len, bark, leaves, rng) {
    var ex = x + Math.cos(ang) * len, ez = z + Math.sin(ang) * len, ey = y + 0.5 + len * 0.1;
    b.limb([x, y, z], [ex, ey, ez], 0.45 * s, 0.2, bark);
    var t = 0.65; // leaf puff sits above the branch, leaving the tip free to land on
    b.blob(x + (ex - x) * t, y + (ey - y) * t + 1.0, z + (ez - z) * t, 1.15 + rng() * 0.4, pick(leaves, rng));
  }

  function buildBigTrees(b, rng) {
    var n = BIG.length, links = [], i, j;
    for (i = 0; i < n; i++) links.push([]);

    // Neighbouring trees get branches reaching toward each other with a jumpable gap
    var pairNo = 0;
    for (i = 0; i < n; i++) {
      for (j = i + 1; j < n; j++) {
        var dx = BIG[j][0] - BIG[i][0], dz = BIG[j][1] - BIG[i][1];
        var d = Math.sqrt(dx * dx + dz * dz);
        if (d > 13.5) continue;
        var L = Math.max(3.2, Math.min(6.2, (d - 2.6) / 2));
        var yAbs = Math.max(H(BIG[i][0], BIG[i][1]), H(BIG[j][0], BIG[j][1])) + 4.5 + (pairNo % 4) * 2.6;
        pairNo++;
        var ang = Math.atan2(dz, dx);
        links[i].push({ ang: ang, len: L, y: yAbs });
        links[j].push({ ang: ang + Math.PI, len: L, y: yAbs + 0.4 });
      }
    }

    for (i = 0; i < n; i++) {
      var x = BIG[i][0], z = BIG[i][1], s = BIG[i][2];
      var g = H(x, z), top = g + 18 * s;
      var bark = pick(BARKS, rng), leaves = leafSet(rng);

      // trunk + wide base
      b.limb([x, g - 1, z], [x, g + 1.5 * s, z], 2.1 * s, 1.55 * s, bark);
      b.limb([x, g + 1, z], [x, top, z], 1.55 * s, 0.85 * s, bark);

      // branches toward neighbours
      links[i].forEach(function (l) {
        var y = Math.max(g + 2.5, Math.min(l.y, top - 3));
        addBranch(b, x, z, s, y, l.ang, l.len, bark, leaves, rng);
      });

      // a low "step" branch to start climbing from
      addBranch(b, x, z, s, g + 2.6, rng() * Math.PI * 2, 3.2, bark, leaves, rng);

      // a few extra random branches
      var extra = 3 + Math.floor(rng() * 2);
      for (var k = 0; k < extra; k++) {
        addBranch(b, x, z, s, g + 3.5 + rng() * 11 * s, rng() * Math.PI * 2, 3 + rng() * 2.5, bark, leaves, rng);
      }

      // leafy crown
      var crown = [[0, 0.3, 0, 4.2], [3, -1.2, 1.5, 3.2], [-2.8, -1.0, 2, 3.2],
                   [1.5, -0.8, -3, 3.4], [-2, 1.4, -1.5, 2.8]];
      crown.forEach(function (c) {
        b.blob(x + c[0] * s, top + c[1] * s, z + c[2] * s, c[3] * s, pick(leaves, rng), 0.85);
      });

      spots.push([x, z, 7]);
    }
  }

  // ---------- 6. SMALL PINE TREES (filler) ----------
  var PINES = ['#1f8a4c', '#2aa05a', '#35b36a', '#2fbf9b'];
  function buildPines(b, rng) {
    var placed = 0, tries = 0;
    while (placed < 48 && tries < 800) {
      tries++;
      var a = rng() * Math.PI * 2, r = 12 + rng() * 34;
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x, z + 5) < 10) continue;
      var ok = true, i;
      for (i = 0; i < spots.length; i++) {
        if (Math.hypot(x - spots[i][0], z - spots[i][1]) < spots[i][2]) { ok = false; break; }
      }
      if (!ok) continue;
      placed++;
      var s = 0.8 + rng() * 0.7, g = H(x, z), col = pick(PINES, rng);
      b.limb([x, g - 0.5, z], [x, g + 3.2 * s, z], 0.5 * s, 0.35 * s, '#7a4e28');
      for (i = 0; i < 3; i++) {
        b.shape(UNIT_CONE, x, g + (3.2 + i * 1.5) * s, z, (2.2 - i * 0.6) * s, 2.4 * s, (2.2 - i * 0.6) * s, 0, col, 0.1);
      }
      spots.push([x, z, 2.5]);
    }
  }

  // ---------- 7. THE FOREST COMPONENT ----------
  AFRAME.registerComponent('forest-world', {
    init: function () {
      // ground with hills
      this.el.setObject3D('ground', makeGround());

      // boundary wall
      var wall = document.createElement('a-cylinder');
      wall.setAttribute('position', '0 10 0');
      wall.setAttribute('radius', 50);
      wall.setAttribute('height', 40);
      wall.setAttribute('open-ended', 'true');
      wall.setAttribute('segments-radial', 40);
      wall.setAttribute('material', 'color: #2f6b3f; side: back');
      this.el.appendChild(wall);

      // keep the start area clear
      spots.push([0, -5, 10]);

      // trees
      var b = new Builder(2024);
      var rng = rngMaker(777);
      buildBigTrees(b, rng);
      buildPines(b, rng);
      this.el.setObject3D('trees', b.build());
    }
  });

  // ---------- 8. PORTAL (walk into it to switch between lobby and forest) ----------
  AFRAME.registerComponent('portal-gate', {
    schema: { to: { default: 'forest' }, radius: { default: 1.1 } },
    init: function () {
      this.rig = document.querySelector('#rig');
      this.head = document.querySelector('#head');
      this.pos = new THREE.Vector3();
      this.hp = new THREE.Vector3();
      this.cool = 1500;
    },
    tick: function (time, delta) {
      if (this.cool > 0) { this.cool -= delta; return; }
      var tm = this.rig.components['temp-move'];
      if (!tm) return;
      this.el.object3D.getWorldPosition(this.pos);
      this.head.object3D.getWorldPosition(this.hp);
      if (Math.hypot(this.hp.x - this.pos.x, this.hp.z - this.pos.z) < this.data.radius) {
        this.cool = 2000;
        tm.goto(this.data.to);
      }
    }
  });

})();
