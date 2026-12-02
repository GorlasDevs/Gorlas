// ---------- Simple seeded random so the lobby looks the same every time ----------
function makeRng(seed) {
  return function () {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// ---------- ZONES: the lobby and the forest are two areas in the same world ----------
// x, z = center of the zone, r = how far you can walk from the center
// spawn = where you appear (relative to the center), yaw = which way you face
window.ZONES = {
  lobby: {
    name: 'lobby', x: 0, z: 0, r: 19, spawn: [0, 5], yaw: 0, speed: 3, height: null,
    fog: { type: 'linear', color: '#bfe8ff', near: 30, far: 90 }
  },
  forest: {
    name: 'forest', x: 200, z: 0, r: 47, spawn: [0, -4], yaw: 180, speed: 4,
    height: function (x, z) { return window.ForestHeight ? window.ForestHeight(x, z) : 0; },
    fog: { type: 'linear', color: '#bfe8ff', near: 40, far: 110 }
  }
};

// ---------- TEMPORARY walking (replaced by arm-swing movement in Stage 4) ----------
// VR: left stick = walk, right stick = turn.
// Chromebook: W A S D = walk, arrow keys left/right = turn, drag mouse = look.
// TEMPORARY float: hold A (or R key) to go up, hold B (or F key) to go down.
AFRAME.registerComponent('temp-move', {
  schema: { turnSpeed: { default: 100 } },
  init: function () {
    var self = this;
    this.zone = window.ZONES.lobby;
    this.l = { x: 0, y: 0 };
    this.r = { x: 0, y: 0 };
    this.lift = 0;
    this.liftUp = 0;
    this.liftDown = 0;
    this.keys = {};
    this.head = this.el.querySelector('#head');
    this.fwd = new THREE.Vector3();
    this.q = new THREE.Quaternion();

    var left = this.el.querySelector('#leftHand');
    var right = this.el.querySelector('#rightHand');
    left.addEventListener('thumbstickmoved', function (e) { self.l.x = e.detail.x; self.l.y = e.detail.y; });
    right.addEventListener('thumbstickmoved', function (e) { self.r.x = e.detail.x; self.r.y = e.detail.y; });
    right.addEventListener('abuttondown', function () { self.liftUp = 1; });
    right.addEventListener('abuttonup', function () { self.liftUp = 0; });
    right.addEventListener('bbuttondown', function () { self.liftDown = 1; });
    right.addEventListener('bbuttonup', function () { self.liftDown = 0; });

    window.addEventListener('keydown', function (e) { self.keys[e.code] = true; });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    window.addEventListener('blur', function () { self.keys = {}; });
  },

  // Move the player to a zone ('lobby' or 'forest')
  goto: function (name) {
    var z = window.ZONES[name];
    if (!z) return;
    this.zone = z;
    this.lift = 0;
    var rig = this.el.object3D;
    var h = z.height ? z.height(z.spawn[0], z.spawn[1]) : 0;
    rig.position.set(z.x + z.spawn[0], h, z.z + z.spawn[1]);
    rig.rotation.y = THREE.MathUtils.degToRad(z.yaw);
    this.el.sceneEl.setAttribute('fog', z.fog);
    this.el.sceneEl.emit('zonechange', { zone: name });
  },

  tick: function (time, delta) {
    var dt = Math.min(delta, 50) / 1000;
    var dead = 0.15;
    var rig = this.el.object3D;
    var z = this.zone;
    var k = this.keys;

    // Turn
    var turn = Math.abs(this.r.x) > dead ? this.r.x : 0;
    if (k.ArrowLeft) turn -= 1;
    if (k.ArrowRight) turn += 1;
    if (turn !== 0) {
      rig.rotation.y -= THREE.MathUtils.degToRad(this.data.turnSpeed) * turn * dt;
    }

    // Walk (relative to where the head is looking)
    var ix = this.l.x, iy = this.l.y;
    if (Math.hypot(ix, iy) < dead) { ix = 0; iy = 0; }
    if (k.KeyW) iy -= 1;
    if (k.KeyS) iy += 1;
    if (k.KeyA) ix -= 1;
    if (k.KeyD) ix += 1;
    var mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; mag = 1; }
    if (mag > 0) {
      this.head.object3D.getWorldQuaternion(this.q);
      this.fwd.set(0, 0, -1).applyQuaternion(this.q);
      this.fwd.y = 0;
      if (this.fwd.length() > 0.01) {
        this.fwd.normalize();
        var rx = -this.fwd.z, rz = this.fwd.x; // right direction
        var amt = z.speed * dt;
        rig.position.x += (this.fwd.x * -iy + rx * ix) * amt;
        rig.position.z += (this.fwd.z * -iy + rz * ix) * amt;
      }
    }

    // Stay inside the zone boundary
    var lx = rig.position.x - z.x, lz = rig.position.z - z.z;
    var d = Math.hypot(lx, lz);
    if (d > z.r) {
      lx *= z.r / d; lz *= z.r / d;
      rig.position.x = z.x + lx;
      rig.position.z = z.z + lz;
    }

    // Follow the ground (hills) + temporary float
    var up = ((this.liftUp || k.KeyR) ? 1 : 0) - ((this.liftDown || k.KeyF) ? 1 : 0);
    this.lift = Math.max(0, Math.min(30, this.lift + up * 5 * dt));
    var target = (z.height ? z.height(lx, lz) : 0) + this.lift;
    rig.position.y += (target - rig.position.y) * Math.min(1, dt * 10);
  }
});

// ---------- Build lobby trees, rocks and flowers ----------
document.addEventListener('DOMContentLoaded', function () {
  var scene = document.querySelector('a-scene');
  var rng = makeRng(12345);
  var keepClear = [[0, -9], [-10, -4], [10, -4]]; // computer, board, portal
  var leafColors = ['#2e9e44', '#3fbf55', '#58d36a', '#ff9f43', '#e8c93a'];

  function nearSpecial(x, z, dist) {
    for (var i = 0; i < keepClear.length; i++) {
      if (Math.hypot(x - keepClear[i][0], z - keepClear[i][1]) < dist) return true;
    }
    return false;
  }

  function add(parent, tag, attrs) {
    var el = document.createElement(tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    parent.appendChild(el);
    return el;
  }

  // Trees
  var made = 0;
  while (made < 38) {
    var a = rng() * Math.PI * 2;
    var r = 11 + rng() * 9;
    var x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (nearSpecial(x, z, 4.5)) continue;
    made++;
    var s = 0.8 + rng() * 0.9;
    var leaf = leafColors[Math.floor(rng() * leafColors.length)];
    var tree = add(scene, 'a-entity', { position: x + ' 0 ' + z });
    add(tree, 'a-cylinder', { radius: 0.35 * s, height: 3 * s, position: '0 ' + (1.5 * s) + ' 0',
      color: '#8b5a2b', 'segments-radial': 8 });
    for (var i = 0; i < 3; i++) {
      add(tree, 'a-cone', { 'radius-bottom': (2.0 - i * 0.5) * s, 'radius-top': 0,
        height: 2.2 * s, position: '0 ' + ((3 + i * 1.3) * s) + ' 0',
        color: leaf, 'segments-radial': 8 });
    }
  }

  // Rocks
  for (var j = 0; j < 14; j++) {
    var ra = rng() * Math.PI * 2, rr = 9 + rng() * 11;
    var rx = Math.cos(ra) * rr, rz = Math.sin(ra) * rr;
    if (nearSpecial(rx, rz, 3)) continue;
    var rs = 0.4 + rng() * 0.7;
    add(scene, 'a-dodecahedron', { position: rx + ' ' + (rs * 0.4) + ' ' + rz, radius: rs,
      color: '#9aa0a8', scale: '1 0.7 1', rotation: '0 ' + (rng() * 360) + ' 0' });
  }

  // Flowers
  var flowerColors = ['#ff5ea8', '#ffd93b', '#ffffff', '#b76cff'];
  for (var f = 0; f < 40; f++) {
    var fa = rng() * Math.PI * 2, fr = 3 + rng() * 17;
    var fx = Math.cos(fa) * fr, fz = Math.sin(fa) * fr;
    if (nearSpecial(fx, fz, 3)) continue;
    add(scene, 'a-sphere', { position: fx + ' 0.15 ' + fz, radius: 0.12,
      color: flowerColors[Math.floor(rng() * flowerColors.length)], segments: 8 });
  }
});
