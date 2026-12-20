import * as THREE from 'three';

export const STAGES = [
  { id: 'city', name: 'SUNSET METROPOLIS', type: 'SPEED', music: 'city', par: 55, desc: 'Downtown highways, skyscraper loops and grinding rails at golden hour.', sky: { top: 0x2a5fa8, bottom: 0xff9a4d, fog: 0xe8906a, sun: 0xffc27a, amb: 0x8899bb } },
  { id: 'jungle', name: 'EMERALD JUNGLE DOWNHILL', type: 'BOARDING', music: 'jungle', par: 50, desc: 'Carve a tropical mountainside on your snowboard. Rivers, vines and waterfalls.', sky: { top: 0x3fa8e0, bottom: 0xbfe8a0, fog: 0xa8d8a0, sun: 0xfff2c0, amb: 0xaacc99 } },
  { id: 'pyramid', name: 'PYRAMID OF THE SLEEPING SUN', type: 'TREASURE', music: 'pyramid', par: 95, desc: 'Climb, glide and dig through ancient ruins to recover the Chaos Emerald.', sky: { top: 0x4a9ad8, bottom: 0xf5d98a, fog: 0xe8cf9a, sun: 0xffe9a0, amb: 0xccbb99 } },
  { id: 'volcano', name: 'MAGMA FORGE', type: 'SPEED', music: 'volcano', par: 60, desc: 'A collapsing industrial volcano. Lava, moving platforms and crumbling bridges.', sky: { top: 0x1a1028, bottom: 0xff5a1e, fog: 0x6a2a1a, sun: 0xff7a30, amb: 0x776655 } },
  { id: 'orbital', name: 'ORBITAL FORTRESS: VOID TITAN', type: 'MECH COMBAT', music: 'orbital', par: 130, desc: 'Pilot a combat mech above Earth. Missile barrages, drone swarms and a boss.', sky: { top: 0x02030a, bottom: 0x0a1a3a, fog: 0x050a18, sun: 0xddeeff, amb: 0x445577 } },
  { id: 'night', name: 'NEON HIGHWAY RIVAL RACE', type: 'RACE', music: 'night', par: 55, desc: 'A rival race under neon lights. Beat Onyx to the finish on the elevated highway.', sky: { top: 0x0a0a2e, bottom: 0x3a1a6a, fog: 0x1a1040, sun: 0x9a7aff, amb: 0x554488 } },
];

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const gauss = (x, z, cx, cz, amp, r) => amp * Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / (r * r)));
const smooth = (z, a, b) => THREE.MathUtils.smoothstep(-z, a, b); // -z = distance travelled

function std(color, rough = .7, metal = 0, tex = null, emissive = 0, ei = 0) {
  const p = { color, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei };
  if (tex) { p.map = tex; if (typeof T !== 'undefined' && T.bump) { p.bumpMap = T.bump; p.bumpScale = .35; } }
  return new THREE.MeshStandardMaterial(p);
}
function box(parent, w, h, d, m, x, y, z, ry = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function cyl(parent, rt, rb, h, m, x, y, z, seg = 14) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
}

export function buildStage(scene, T, stageDef) {
  const S = { def: stageDef, platforms: [], rails: [], loops: [], walls: [], springs: [], enemies: [], rings: [], checkpoints: [], digSpots: [], pits: [], group: new THREE.Group(), update: null, goalZ: -300, emerald: null, bossZone: -200, rival: null };
  scene.add(S.group);
  const M = {
    asphalt: std(0xffffff, .95, 0, T.asphalt), grass: std(0xffffff, .95, 0, T.grass),
    sand: std(0xffffff, .95, 0, T.sand), metal: std(0xffffff, .45, .8, T.metal),
    windows: std(0xffffff, .4, .5, T.windows), stone: std(0xffffff, .9, 0, T.stone),
    lava: std(0xffffff, .85, 0, T.lavaRock), tech: std(0xffffff, .5, .6, T.techFloor),
    gold: std(0xffd23f, .3, .9, null, 0xffaa00, .6), red: std(0xd93a3a, .5, .2), dark: std(0x22262e, .5, .6),
    wood: std(0x8a5a2e, .85, 0), leaf: std(0x2f9e44, .8, 0), leaf2: std(0x57c04d, .8, 0),
    trunk: std(0x6b4423, .9, 0), white: std(0xf2f2f2, .6, 0), blue: std(0x3fa8e0, .4, .3),
  };
  const L = stageDef.id;
  // ---------- ground height functions ----------
  if (L === 'city') {
    S.ground = (x, z) => {
      let y = z * 0.055 + Math.sin(z * 0.045) * 1.1 * smooth(z, 20, 80) + gauss(x, z, 0, -120, 3.2, 26) + gauss(x, z, -6, -210, 4.2, 30) + gauss(x, z, 4, -285, 2.6, 22);
      if (Math.abs(x) > 16) y += (Math.abs(x) - 16) * 0.35;
      return y;
    };
    S.goalZ = -300;
  } else if (L === 'jungle') {
    S.ground = (x, z) => {
      let y = z * 0.26 + Math.sin(z * 0.09) * 1.4 * smooth(z, 10, 60) + Math.sin(x * 0.15 + z * 0.05) * .6;
      if (Math.abs(x) > 20) y += (Math.abs(x) - 20) * 0.8;
      return y;
    };
    S.goalZ = -320;
  } else if (L === 'pyramid') {
    S.ground = (x, z) => z * 0.02 + Math.sin(x * 0.09) * 1.1 + Math.sin(z * 0.06) * 1.3 * smooth(z, 20, 90) + gauss(x, z, 0, -180, 2.5, 30);
    S.goalZ = -300;
  } else if (L === 'volcano') {
    S.ground = (x, z) => {
      let y = z * 0.04 + gauss(x, z, -8, -110, 3, 24) + gauss(x, z, 8, -220, 3.5, 26) + Math.sin(z * 0.07) * 1.2 * smooth(z, 20, 80);
      if (Math.abs(x) > 17) y += (Math.abs(x) - 17) * 0.4;
      // lava pits
      if ((z < -95 && z > -115 && Math.abs(x) < 12) || (z < -235 && z > -255 && Math.abs(x) < 12)) return -30;
      return y;
    };
    S.goalZ = -300;
  } else if (L === 'orbital') {
    S.ground = (x, z) => {
      if ((z < -70 && z > -92 && Math.abs(x) > 4 && Math.abs(x) < 15) || (z < -150 && z > -172 && Math.abs(x) < 13) || (z < -225 && z > -245 && Math.abs(x) > 4 && Math.abs(x) < 15)) return -30;
      return 0;
    };
    S.goalZ = -265;
  } else { // night highway
    S.ground = (x, z) => z * 0.08 + Math.sin(z * 0.05) * 2.2 * smooth(z, 20, 90) + gauss(x, z, 0, -160, 3, 28);
    S.goalZ = -320;
  }
  const gy = (x, z) => S.ground(x, z);

  // ---------- ground mesh ----------
  const gw = 150, gl = Math.abs(S.goalZ) + 120;
  const gGeo = new THREE.PlaneGeometry(gw, gl, 60, 150);
  gGeo.rotateX(-Math.PI / 2);
  const posA = gGeo.attributes.position;
  for (let i = 0; i < posA.count; i++) {
    const x = posA.getX(i), z = posA.getZ(i) - gl / 2 + 40;
    posA.setZ(i, z); posA.setY(i, gy(x, z));
  }
  gGeo.computeVertexNormals();
  const gMat = L === 'city' ? M.asphalt : L === 'jungle' ? M.grass : L === 'pyramid' ? M.sand : L === 'volcano' ? M.lava : L === 'orbital' ? M.tech : M.asphalt;
  const groundMesh = new THREE.Mesh(gGeo, gMat); groundMesh.receiveShadow = true; S.group.add(groundMesh);
  // lava glow pools (volcano pits)
  if (L === 'volcano') for (const [cx, cz] of [[0, -105], [0, -245]]) {
    const lava = new THREE.Mesh(new THREE.CircleGeometry(13, 24), new THREE.MeshBasicMaterial({ color: 0xff6a1e }));
    lava.rotation.x = -Math.PI / 2; lava.position.set(cx, -2, cz); S.group.add(lava);
    const glow = new THREE.PointLight(0xff6a1e, 60, 40); glow.position.set(cx, 4, cz); S.group.add(glow);
  }

  // ---------- helpers ----------
  function addPlatform(cx, cz, w, d, top, mat = M.metal, opts = {}) {
    const y0 = gy(cx, cz);
    const mesh = box(S.group, w, Math.max(1, top - y0), d, mat, cx, (top + y0) / 2, cz);
    const p = { cx, cz, w, d, top, mesh, baseTop: top, baseX: cx, baseZ: cz, move: opts.move || null, phase: Math.random() * 6.28, type: opts.type || 'static', collapseT: 0, alive: true };
    S.platforms.push(p); return p;
  }
  function addRail(points, color = 0xffd23f) {
    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .14, 8), std(color, .3, .9, null, color, .5));
    S.group.add(tube);
    for (let i = 0; i <= 4; i++) { const p = curve.getPoint(i / 4); cyl(S.group, .08, .08, p.y - gy(p.x, p.z), M.dark, p.x, (p.y + gy(p.x, p.z)) / 2, p.z); }
    const r = { curve, mesh: tube, length: curve.getLength(), color }; S.rails.push(r); return r;
  }
  function addLoop(x, z, r = 7) {
    const cy = gy(x, z) + r;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r, .42, 10, 36), std(0xffd23f, .35, .7, null, 0xffaa00, .5));
    torus.rotation.y = Math.PI / 2; torus.position.set(x, cy, z); torus.castShadow = true; S.group.add(torus);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(r, .5, 8, 36, Math.PI * .5), std(0x3fd0ff, .3, .8, null, 0x22aaff, .8));
    trim.rotation.y = Math.PI / 2; trim.position.set(x, cy, z); S.group.add(trim);
    for (const sx of [-1, 1]) { const leg = cyl(S.group, .25, .35, r * 2, M.dark, x + sx * 1.2, cy - r + r, z); leg.rotation.z = sx * .2; }
    S.loops.push({ x, z, r, cy, done: false });
  }
  function addSpring(x, z, power = 20, dir = 'up') {
    const y = gy(x, z);
    cyl(S.group, .5, .6, .35, M.dark, x, y + .18, z);
    const pad = cyl(S.group, .55, .55, .14, std(dir === 'up' ? 0xffd23f : 0x3fd0ff, .3, .7, null, 0xffaa00, .8), x, y + .45, z, 18);
    S.springs.push({ x, z, y: y + .5, power, dir, pad, cooldown: 0 });
  }
  function addWall(x, z, w, d, h) {
    const y = gy(x, z);
    box(S.group, w, h, d, M.windows, x, y + h / 2, z);
    S.walls.push({ x, z, w, d, h, y0: y });
  }
  function addRing(x, y, z) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(.55, .14, 10, 22), M.gold);
    m.position.set(x, y, z); S.group.add(m);
    const r = { mesh: m, x, y, z, taken: false, respawn: 0 }; S.rings.push(r); return r;
  }
  function ringLine(x0, z0, x1, z1, yOff = 1.2, n = 8, arc = 0) {
    // Keep rings near the main path (x ≈ midpoint) so a straight run collects them
    const cx = (x0 + x1) / 2;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = cx + (x1 - x0) * (t - .5) * .4, z = z0 + (z1 - z0) * t;
      addRing(x, gy(x, z) + yOff + Math.sin(t * Math.PI) * arc, z);
    }
  }
  function addEnemy(x, z, type = 'bot') {
    const g = new THREE.Group(); const y = gy(x, z);
    const bodyMat = std(0xd93a3a, .4, .45), darkM = std(0x22262e, .45, .65), accentM = std(0xffe66d, .3, .6, null, 0xffaa00, .5);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.66, 24, 18), bodyMat); dome.scale.set(1, .88, 1); dome.position.y = 1.05; dome.castShadow = true; g.add(dome);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(.42, 16, 12), std(0xf2f2f2, .4, .2)); belly.scale.set(.9, .7, .6); belly.position.set(0, .95, .38); g.add(belly);
    const light = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00cc99, emissiveIntensity: 2 })); light.position.set(0, .95, .72); g.add(light);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff0000, emissiveIntensity: 2.4 })); eye.position.set(0, 1.22, .52); g.add(eye);
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(.24, .05, 8, 18), darkM); eyeRing.position.set(0, 1.22, .5); g.add(eyeRing);
    const stalk = cyl(g, .06, .06, .45, darkM, 0, 1.65, 0, 8); stalk.rotation.x = .45;
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3344 })); antTip.position.set(0, 1.88, -.18); g.add(antTip);
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8), darkM); pad.scale.set(1, .7, 1); pad.position.set(sx * .62, 1.25, 0); g.add(pad);
      const arm = cyl(g, .07, .06, .5, darkM, sx * .68, .95, .1, 8); arm.rotation.z = sx * .5;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(.08, .22, 8), accentM); claw.position.set(sx * .82, .7, .1); claw.rotation.z = sx * .5; g.add(claw);
    }
    if (type === 'fly') {
      const rotorG = new THREE.Group(); rotorG.position.y = 2.05; g.add(rotorG);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2, .06, .32), darkM); rotorG.add(blade);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(.32, .06, 2), darkM); rotorG.add(blade2);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .16, 10), accentM); rotorG.add(hub);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(.14, .5, 10), new THREE.MeshBasicMaterial({ color: 0xffaa33 })); jet.position.set(0, .55, -.3); jet.rotation.x = Math.PI; g.add(jet);
      g.userData.rotor = rotorG;
      g.position.set(x, y + 1.7, z);
    } else {
      for (const sx of [-1, 1]) {
        const l = cyl(g, .09, .08, .75, darkM, sx * .36, .38, 0, 8); l.rotation.z = sx * .22;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .5), accentM); foot.position.set(sx * .36, .06, .06); g.add(foot);
      }
      g.position.set(x, y, z);
    }
    S.group.add(g);
    S.enemies.push({ mesh: g, x, z, y, baseY: g.position.y, type, hp: 1, alive: true, phase: Math.random() * 6.28, vx: 0, vz: 0 });
  }
  // ---- density helpers ----
  S.traffic = []; S.destructibles = [];
  function addCrate(x, z, s = 1) {
    const y = gy(x, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.2 * s, 1.2 * s, 1.2 * s), std(0xffffff, .85, 0, T.crate));
    m.position.set(x, y + .6 * s, z); m.rotation.y = Math.random() * .6; m.castShadow = true; S.group.add(m);
    S.destructibles.push({ mesh: m, x, z, y, hp: 1, alive: true, kind: 'crate' });
  }
  function addBillboard(x, z, texKey = 'billboard') {
    const y = gy(x, z);
    const pole = cyl(S.group, .18, .22, 7, M.dark, x, y + 3.5, z, 8);
    const board = new THREE.Mesh(new THREE.BoxGeometry(7, 3.4, .3), std(0xffffff, .5, .2, T[texKey]));
    board.position.set(x, y + 8.4, z); board.rotation.y = x > 0 ? -.4 : .4; board.castShadow = true; S.group.add(board);
    const glow = new THREE.PointLight(0xffcc66, 12, 18); glow.position.set(x, y + 8, z); S.group.add(glow);
  }
  function addSkyline() {
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1, z = -20 - Math.random() * 320;
      const h = 30 + Math.random() * 55;
      box(S.group, 12 + Math.random() * 10, h, 12 + Math.random() * 10, M.windows, side * (55 + Math.random() * 30), h / 2 - 2, z);
    }
  }
  function addTrafficCar(x, z, dir, color) {
    const g = new THREE.Group();
    const bodyM = std(color, .3, .8);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, .7, 4.2), bodyM); body.position.y = .65; body.castShadow = true; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, .6, 2), std(0x111820, .15, .9)); cabin.position.set(0, 1.25, -.2); g.add(cabin);
    const lightF = new THREE.Mesh(new THREE.BoxGeometry(1.6, .18, .1), new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffee99, emissiveIntensity: 2 })); lightF.position.set(0, .7, 2.12); g.add(lightF);
    const lightB = new THREE.Mesh(new THREE.BoxGeometry(1.6, .18, .1), new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff0022, emissiveIntensity: 2 })); lightB.position.set(0, .7, -2.12); g.add(lightB);
    for (const [wx, wz] of [[-.85, 1.4], [.85, 1.4], [-.85, -1.4], [.85, -1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .3, 12), M.dark); w.rotation.z = Math.PI / 2; w.position.set(wx, .38, wz); g.add(w); }
    g.position.set(x, gy(x, z), z); S.group.add(g);
    S.traffic.push({ mesh: g, x, z, dir, speed: 14 + Math.random() * 8, alive: true });
  }
  function addCheckpoint(x, z) {
    const y = gy(x, z);
    cyl(S.group, .12, .12, 4, M.dark, x - 2, y + 2, z, 8);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshStandardMaterial({ color: 0x3fd0ff, side: THREE.DoubleSide, emissive: 0x2288cc, emissiveIntensity: .6 }));
    flag.position.set(x - .8, y + 3.2, z); S.group.add(flag);
    S.checkpoints.push({ x, z, active: false, flag });
  }
  function addGoal() {
    const z = S.goalZ, y = gy(0, z);
    box(S.group, 1, 9, 1, M.dark, -6, y + 4.5, z); box(S.group, 1, 9, 1, M.dark, 6, y + 4.5, z);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.2), new THREE.MeshStandardMaterial({ color: 0xffe66d, side: THREE.DoubleSide, emissive: 0xffaa00, emissiveIntensity: .4 }));
    banner.position.set(0, y + 7.6, z); S.group.add(banner);
    const goalRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, .18, 10, 28), M.gold); goalRing.position.set(0, y + 3, z); S.group.add(goalRing);
    S.goalRing = goalRing;
  }

  // ---------- stage-specific decoration & layout ----------
  if (L === 'city') {
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1, z = -18 - i * 9.2, h = 18 + Math.random() * 34, w = 10 + Math.random() * 8;
      const b = box(S.group, w, h, w, M.windows, side * (22 + Math.random() * 14), gy(side * 22, z) + h / 2, z);
      if (Math.random() < .4) cyl(S.group, .3, .3, 4, M.dark, b.position.x, b.position.y + h / 2 + 2, z);
    }
    // street lamps
    for (let z = -20; z > -290; z -= 22) for (const sx of [-1, 1]) {
      cyl(S.group, .1, .1, 5, M.dark, sx * 13, gy(sx * 13, z) + 2.5, z, 8);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.35, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffcc44, emissiveIntensity: 2.4 }));
      bulb.position.set(sx * 13, gy(sx * 13, z) + 5.2, z); S.group.add(bulb);
    }
    addLoop(0, -120, 7.5); addLoop(-4, -215, 7.5);
    addRail([V3(-10, gy(-10, -40) + 3, -40), V3(-6, gy(-6, -70) + 4, -70), V3(0, gy(0, -95) + 3, -95), V3(8, gy(8, -120) + 3, -120)]);
    addRail([V3(10, gy(10, -150) + 3, -150), V3(4, gy(4, -180) + 4, -180), V3(-6, gy(-6, -205) + 3, -205), V3(-2, gy(-2, -230) + 3, -230)]);
    addPlatform(-8, -55, 6, 6, gy(-8, -55) + 2.5); addPlatform(7, -85, 6, 6, gy(7, -85) + 2.5);
    addPlatform(-7, -160, 7, 7, gy(-7, -160) + 2.5); addPlatform(8, -250, 6, 6, gy(8, -250) + 2.5);
    addSpring(0, -160, 22); addSpring(5, -262, 22, 'fwd');
    addWall(-13, -80, 2, 24, 14); addWall(13, -190, 2, 24, 14);
    for (let i = 0; i < 16; i++) addEnemy((Math.random() - .5) * 18, -30 - i * 18, i % 3 === 0 ? 'fly' : 'bot');
    addSkyline();
    for (const [bx, bz] of [[-20, -45], [20, -95], [-20, -160], [20, -230]]) addBillboard(bx, bz);
    for (const [cx, cz] of [[5, -35], [-6, -75], [6, -140], [-5, -200], [5, -265]]) addCrate(cx, cz, 1 + Math.random() * .5);
    for (let i = 0; i < 8; i++) addTrafficCar(i % 2 ? 14 : -14, -20 - i * 38, i % 2 ? -1 : 1, [0x3a7bd5, 0xd93a3a, 0xffe66d, 0x3fd0ff][i % 4]);
    ringLine(-6, -20, 6, -60, 1.2, 9); ringLine(0, -130, 0, -150, 1.2, 7, 2); ringLine(-8, -180, 8, -230, 1.2, 11);
    for (let i = 0; i < 8; i++) addRing((Math.random() - .5) * 14, gy((Math.random() - .5) * 14, -40 - i * 32) + 1.2, -40 - i * 32);
  }
  if (L === 'jungle') {
    function palm(x, z, s = 1) {
      const y = gy(x, z);
      const trunk = cyl(S.group, .25 * s, .4 * s, 6 * s, M.trunk, x, y + 3 * s, z, 8); trunk.rotation.z = (Math.random() - .5) * .2;
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(.35 * s, 3.4 * s, 6), i % 2 ? M.leaf : M.leaf2);
        leaf.position.set(x + Math.cos(i) * .7, y + 6 * s, z + Math.sin(i) * .7);
        leaf.rotation.set(Math.sin(i) * 1.2, 0, Math.cos(i) * 1.2); leaf.castShadow = true; S.group.add(leaf);
      }
    }
    for (let i = 0; i < 46; i++) palm((Math.random() < .5 ? -1 : 1) * (14 + Math.random() * 22), -15 - Math.random() * 300, .8 + Math.random() * .6);
    for (let i = 0; i < 22; i++) { // bushes
      const x = (Math.random() - .5) * 30, z = -20 - Math.random() * 290;
      const b = new THREE.Mesh(new THREE.SphereGeometry(1 + Math.random(), 10, 8), M.leaf); b.position.set(x, gy(x, z) + .7, z); b.castShadow = true; S.group.add(b);
    }
    const river = new THREE.Mesh(new THREE.PlaneGeometry(10, 90), new THREE.MeshStandardMaterial({ color: 0x2fa8d8, roughness: .1, metalness: .4, emissive: 0x116688, emissiveIntensity: .5 }));
    river.rotation.x = -Math.PI / 2; river.position.set(16, gy(16, -180) + .4, -180); S.group.add(river);
    for (const [cx, cz] of [[5, -40], [-5, -120], [5, -210]]) addCrate(cx, cz);
    // waterfall + river glow
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(6, 18), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: .7 }));
    fall.position.set(-16, gy(-16, -140) + 8, -140); S.group.add(fall);
    addLoop(2, -130, 7); addLoop(-3, -250, 7);
    addRail([V3(-9, gy(-9, -45) + 3, -45), V3(-4, gy(-4, -75) + 3.5, -75), V3(4, gy(4, -105) + 3, -105)]);
    addRail([V3(9, gy(9, -190) + 3, -190), V3(3, gy(3, -220) + 3.5, -220), V3(-5, gy(-5, -250) + 3, -250)]);
    addPlatform(8, -60, 6, 6, gy(8, -60) + 2.5); addPlatform(-8, -165, 6, 6, gy(-8, -165) + 2.5);
    addSpring(0, -100, 22); addSpring(0, -285, 22, 'fwd');
    addWall(-12, -90, 2, 22, 12); addWall(12, -210, 2, 22, 12);
    for (let i = 0; i < 14; i++) addEnemy((Math.random() - .5) * 16, -35 - i * 22, i % 2 ? 'fly' : 'bot');
    ringLine(-5, -15, 5, -55, 1.2, 9); ringLine(0, -140, 0, -165, 1.2, 7, 2); ringLine(-6, -200, 6, -270, 1.2, 12);
  }
  if (L === 'pyramid') {
    function pyramid(x, z, size, h) {
      const y = gy(x, z);
      const geo = new THREE.ConeGeometry(size, h, 4); const m = new THREE.Mesh(geo, M.stone);
      m.position.set(x, y + h / 2, z); m.rotation.y = Math.PI / 4; m.castShadow = true; S.group.add(m);
    }
    pyramid(-30, -60, 22, 30); pyramid(30, -130, 26, 38); pyramid(-32, -220, 20, 26); pyramid(28, -280, 24, 32);
    for (let i = 0; i < 20; i++) { // obelisks
      const x = (Math.random() < .5 ? -1 : 1) * (14 + Math.random() * 14), z = -20 - Math.random() * 280;
      cyl(S.group, .7, 1, 7 + Math.random() * 4, M.stone, x, gy(x, z) + 4, z, 4);
    }
    for (let i = 0; i < 14; i++) { // ruins blocks
      const x = (Math.random() - .5) * 36, z = -20 - Math.random() * 280;
      box(S.group, 3 + Math.random() * 3, 1.5 + Math.random() * 2, 3 + Math.random() * 3, M.stone, x, gy(x, z) + 1, z, Math.random() * .5);
    }
    // climbable stepped platforms toward a high emerald ledge
    for (let i = 0; i < 6; i++) addPlatform((i % 2 ? 6 : -6), -60 - i * 12, 6, 6, gy(0, -60 - i * 12) + 2 + i * 1.6);
    addPlatform(0, -180, 10, 10, gy(0, -180) + 8); // emerald ledge
    addRail([V3(-9, gy(-9, -110) + 3, -110), V3(0, gy(0, -135) + 4, -135), V3(9, gy(9, -160) + 3, -160)]);
    addSpring(0, -95, 24); addSpring(-4, -200, 22, 'fwd');
    addWall(-13, -150, 2, 22, 12);
    for (let i = 0; i < 12; i++) addEnemy((Math.random() - .5) * 16, -35 - i * 24, 'bot');
    ringLine(-5, -15, 5, -50, 1.2, 8); ringLine(0, -120, 0, -150, 1.2, 8, 2); ringLine(-6, -210, 6, -280, 1.2, 12);
    // dig spots
    for (const [x, z] of [[6, -40], [-6, -90], [5, -150], [-5, -215], [0, -265]]) {
      const y = gy(x, z);
      const d = new THREE.Mesh(new THREE.CircleGeometry(1.4, 18), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 1 }));
      d.rotation.x = -Math.PI / 2; d.position.set(x, y + .06, z); S.group.add(d);
      S.digSpots.push({ x, z, y, dug: false, mesh: d });
    }
    for (const [cx, cz] of [[5, -55], [-5, -130], [5, -230]]) addCrate(cx, cz);
    // Chaos Emerald
    const em = new THREE.Mesh(new THREE.OctahedronGeometry(1.4), new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x00cc66, emissiveIntensity: 1.6, roughness: .15, metalness: .3 }));
    em.position.set(0, gy(0, -180) + 10.5, -180); S.group.add(em); S.emerald = em;
  }
  if (L === 'volcano') {
    for (let i = 0; i < 26; i++) { // smokestacks / industrial
      const x = (Math.random() < .5 ? -1 : 1) * (18 + Math.random() * 14), z = -15 - Math.random() * 280;
      cyl(S.group, 1.2, 1.6, 10 + Math.random() * 12, M.metal, x, gy(x, z) + 6, z, 10);
      const tip = cyl(S.group, .2, .2, 2, std(0xff6a1e, .5, 0, null, 0xff4400, 1.4), x, gy(x, z) + 13, z, 6);
    }
    for (let i = 0; i < 16; i++) { // rocks
      const x = (Math.random() - .5) * 34, z = -20 - Math.random() * 280;
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + Math.random() * 1.6), M.lava); r.position.set(x, gy(x, z) + .5, z); r.rotation.set(Math.random(), Math.random(), Math.random()); r.castShadow = true; S.group.add(r);
    }
    addLoop(0, -60, 7); addLoop(0, -180, 7);
    addRail([V3(-10, gy(-10, -40) + 3, -40), V3(-5, gy(-5, -65) + 3.5, -65), V3(5, gy(5, -90) + 3, -90)]);
    addRail([V3(10, gy(10, -200) + 3, -200), V3(4, gy(4, -230) + 3.5, -230), V3(-6, gy(-6, -258) + 3, -258)]);
    addPlatform(0, -105, 9, 9, -1.0, M.metal, { move: { axis: 'x', amp: 6, speed: .7 } }); // over lava pit (just above pit-edge ground ~-2.5)
    addPlatform(0, -245, 9, 9, -5.0, M.metal, { move: { axis: 'x', amp: 6, speed: .8 } }); // over lava pit (pit-edge ground ~-6.3)
    addPlatform(-8, -140, 7, 7, gy(-8, -140) + 2.5, M.metal, { type: 'bridge' });
    addPlatform(8, -210, 7, 7, gy(8, -210) + 2.5, M.metal, { type: 'bridge' });
    addSpring(0, -150, 22); addSpring(0, -275, 22, 'fwd');
    addWall(-13, -90, 2, 22, 13); addWall(13, -210, 2, 22, 13);
    for (let i = 0; i < 16; i++) addEnemy((Math.random() - .5) * 16, -30 - i * 18, i % 3 === 0 ? 'fly' : 'bot');
    for (const [cx, cz] of [[5, -45], [-5, -125], [5, -265]]) addCrate(cx, cz);
    ringLine(-6, -15, 6, -50, 1.2, 9); ringLine(0, -70, 0, -95, 1.2, 7, 2); ringLine(-6, -190, 6, -230, 1.2, 11);
  }
  if (L === 'orbital') {
    // Earth below
    const earth = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 24), new THREE.MeshStandardMaterial({ map: T.earth, roughness: .8 }));
    earth.position.set(0, -190, -140); S.group.add(earth);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(166, 32, 24), new THREE.MeshBasicMaterial({ color: 0x4aaaff, transparent: true, opacity: .12, side: THREE.BackSide }));
    atmo.position.copy(earth.position); S.group.add(atmo);
    // station ring / towers
    const ring = new THREE.Mesh(new THREE.TorusGeometry(34, 1.2, 10, 40), M.metal); ring.rotation.x = Math.PI / 2; ring.position.set(0, 10, -120); S.group.add(ring); S.stationRing = ring;
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      box(S.group, 3, 8, 3, M.windows, Math.cos(a) * 34, 8, -120 + Math.sin(a) * 34);
    }
    for (let i = 0; i < 18; i++) {
      const x = (Math.random() < .5 ? -1 : 1) * (20 + Math.random() * 18), z = -15 - Math.random() * 240;
      box(S.group, 4 + Math.random() * 3, 12 + Math.random() * 16, 4 + Math.random() * 3, M.windows, x, 6, z);
    }
    for (let i = 0; i < 40; i++) { // stars
      const s = new THREE.Mesh(new THREE.SphereGeometry(.5, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      s.position.set((Math.random() - .5) * 400, 40 + Math.random() * 120, -60 - Math.random() * 300); S.group.add(s);
    }
    addPlatform(0, -81, 8, 8, 2.5, M.tech, { move: { axis: 'x', amp: 5, speed: .6 } });
    addPlatform(0, -161, 8, 8, 2.5, M.tech, { move: { axis: 'x', amp: 5, speed: .7 } });
    addPlatform(0, -235, 8, 8, 2.5, M.tech, { move: { axis: 'x', amp: 5, speed: .7 } });
    addPlatform(-9, -45, 6, 6, 3.5); addPlatform(9, -110, 6, 6, 3.5); addPlatform(-9, -195, 6, 6, 3.5);
    addRail([V3(-10, 4, -35), V3(-4, 5, -60), V3(5, 4, -85)]);
    addSpring(0, -130, 22); addSpring(0, -255, 22, 'fwd');
    for (let i = 0; i < 14; i++) addEnemy((Math.random() - .5) * 16, -30 - i * 17, 'fly');
    ringLine(-6, -15, 6, -55, 1.4, 9); ringLine(0, -95, 0, -125, 1.4, 8, 2); ringLine(-6, -190, 6, -240, 1.4, 11);
    S.bossZone = -200;
  }
  if (L === 'night') {
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1, z = -15 - i * 11, h = 16 + Math.random() * 30;
      box(S.group, 9 + Math.random() * 6, h, 9 + Math.random() * 6, M.windows, side * (24 + Math.random() * 12), gy(side * 24, z) + h / 2, z);
    }
    for (let z = -20; z > -310; z -= 18) for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff2d95, emissive: 0xff2d95, emissiveIntensity: 2.5 }));
      p.position.set(sx * 14, gy(sx * 14, z) + 5, z); S.group.add(p);
    }
    addLoop(0, -110, 7.5); addLoop(0, -240, 7.5);
    addRail([V3(-10, gy(-10, -40) + 3, -40), V3(-5, gy(-5, -70) + 4, -70), V3(5, gy(5, -100) + 3, -100)]);
    addRail([V3(10, gy(10, -170) + 3, -170), V3(4, gy(4, -200) + 4, -200), V3(-6, gy(-6, -230) + 3, -230)]);
    addPlatform(-8, -55, 6, 6, gy(-8, -55) + 2.5); addPlatform(8, -150, 6, 6, gy(8, -150) + 2.5);
    addPlatform(-8, -280, 6, 6, gy(-8, -280) + 2.5);
    addSpring(0, -165, 22); addSpring(0, -295, 22, 'fwd');
    addWall(-13, -90, 2, 22, 13); addWall(13, -205, 2, 22, 13);
    for (let i = 0; i < 14; i++) addEnemy((Math.random() - .5) * 16, -30 - i * 22, i % 2 ? 'fly' : 'bot');
    addSkyline();
    for (const [bx, bz] of [[-20, -50], [20, -120], [-20, -210]]) addBillboard(bx, bz, 'neon');
    for (const [cx, cz] of [[5, -40], [-5, -140], [5, -250]]) addCrate(cx, cz);
    for (let i = 0; i < 8; i++) addTrafficCar(i % 2 ? 14 : -14, -20 - i * 40, i % 2 ? -1 : 1, [0xff2d95, 0x3fd0ff, 0xffe66d, 0x8a1fd0][i % 4]);
    ringLine(-6, -15, 6, -55, 1.2, 9); ringLine(0, -120, 0, -145, 1.2, 7, 2); ringLine(-6, -210, 6, -300, 1.2, 12);
  }
  // shared checkpoints + goal
  const nCp = Math.floor(Math.abs(S.goalZ) / 75);
  for (let i = 1; i <= nCp; i++) addCheckpoint((i % 2 ? -4 : 4), -i * 75);
  addGoal();
  S.update = (dt, t) => {
    for (const p of S.platforms) {
      if (p.move) {
        const off = Math.sin(t * p.move.speed + p.phase) * p.move.amp;
        if (p.move.axis === 'x') { p.cx = p.baseX + off; p.mesh.position.x = p.cx; }
        else { p.cz = p.baseZ + off; p.mesh.position.z = p.cz; }
      }
      if (p.type === 'bridge' && p.alive) {
        // sink handled by game via collapseT
        p.mesh.position.y = (p.top + gy(p.cx, p.cz)) / 2 - Math.min(1.2, p.collapseT * 1.4);
      }
    }
    for (const r of S.rings) { if (!r.taken && r.mesh) r.mesh.rotation.y += dt * 3; }
    for (const c of S.traffic) {
      if (!c.alive) continue;
      c.z += c.dir * c.speed * dt;
      if (c.z < -340) c.z = 20; if (c.z > 30) c.z = -330;
      c.mesh.position.set(c.x, gy(c.x, c.z), c.z);
      c.mesh.rotation.y = c.dir > 0 ? 0 : Math.PI;
    }
    if (S.stationRing) S.stationRing.rotation.z += dt * .15;
    if (S.goalRing) S.goalRing.rotation.z += dt * .8;
    for (const e of S.enemies) {
      if (!e.alive) continue;
      if (e.type === 'fly') { e.mesh.position.y = e.baseY + Math.sin(t * 2 + e.phase) * .7; e.mesh.rotation.y += dt * 1.5; }
      else { e.mesh.position.y = e.y + Math.abs(Math.sin(t * 3 + e.phase)) * .15; e.mesh.rotation.y = Math.sin(t + e.phase) * .4; }
      const rot = e.mesh.userData.rotor; if (rot) rot.rotation.y += dt * 30;
    }
    if (S.emerald) { S.emerald.rotation.y += dt; S.emerald.position.y += Math.sin(t * 2) * dt * .4; }
    if (S.goalRing) S.goalRing.rotation.z += dt * .8;
    for (const s of S.springs) s.cooldown = Math.max(0, s.cooldown - dt);
  };
  return S;
}
