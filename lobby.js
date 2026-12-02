// ---------- Simple seeded random so the lobby looks the same every time ----------
function makeRng(seed) {
  return function () {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// ---------- TEMPORARY walking (replaced by arm-swing movement in Stage 4) ----------
// Left stick = walk, right stick = turn. On Chromebook: W A S D + drag mouse.
AFRAME.registerComponent('temp-move', {
  schema: { speed: { default: 3 }, turnSpeed: { default: 100 }, limit: { default: 19 } },
  init: function () {
    this.l = { x: 0, y: 0 };
    this.r = { x: 0, y: 0 };
    this.head = this.el.querySelector('#head');
    this.fwd = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    var self = this;
    this.el.querySelector('#leftHand').addEventListener('thumbstickmoved', function (e) {
      self.l.x = e.detail.x; self.l.y = e.detail.y;
    });
    this.el.querySelector('#rightHand').addEventListener('thumbstickmoved', function (e) {
      self.r.x = e.detail.x; self.r.y = e.detail.y;
    });
  },
  tick: function (time, delta) {
    var dt = Math.min(delta, 50) / 1000;
    var dead = 0.15;
    var rig = this.el.object3D;

    // Turn with right stick
    if (Math.abs(this.r.x) > dead) {
      rig.rotation.y -= THREE.MathUtils.degToRad(this.data.turnSpeed) * this.r.x * dt;
    }

    // Walk with left stick, relative to where the head is looking
    if (Math.hypot(this.l.x, this.l.y) > dead) {
      this.head.object3D.getWorldQuaternion(this.q);
      this.fwd.set(0, 0, -1).applyQuaternion(this.q);
      this.fwd.y = 0;
      if (this.fwd.length() > 0.01) {
        this.fwd.normalize();
        var rx = -this.fwd.z, rz = this.fwd.x; // right vector
        var amt = this.data.speed * dt;
        rig.position.x += (this.fwd.x * -this.l.y + rx * this.l.x) * amt;
        rig.position.z += (this.fwd.z * -this.l.y + rz * this.l.x) * amt;
      }
    }

    // Stay inside the lobby wall
    var d = Math.hypot(rig.position.x, rig.position.z);
    if (d > this.data.limit) {
      rig.position.x *= this.data.limit / d;
      rig.position.z *= this.data.limit / d;
    }
  }
});

// ---------- Build trees, rocks and flowers ----------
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
