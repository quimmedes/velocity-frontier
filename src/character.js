import * as THREE from 'three';
const clamp = THREE.MathUtils.clamp;

// High-detail procedural hero: segmented quills, expressive face, articulated
// 4-finger gloves, sculpted shoes, spring-driven secondary motion.
function mat(color, rough = 0.6, metal = 0) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); }
const sph = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h);
const cap = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 4, seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);

export const HEROES = {
  zephyr: { name: 'ZEPHYR', fur: 0x2f7fe0, dark: 0x1c4f9e, skin: 0xf2c48d, glove: 0xf5f5f5, shoe: 0xe83232, accent: 0xffe66d, eye: 0x14213d, quill: 0x2f7fe0 },
  onyx:   { name: 'ONYX',   fur: 0x23262e, dark: 0x111318, skin: 0xd9a878, glove: 0x22242c, shoe: 0x8a1fd0, accent: 0x3fd0ff, eye: 0xff4d4d, quill: 0x2a2e38 },
};

export function buildHero(kind = 'zephyr') {
  const P = HEROES[kind] || HEROES.zephyr;
  const root = new THREE.Group(); root.rotation.order = 'YXZ';
  const body = new THREE.Group(); root.add(body);
  const furM = mat(P.fur, .55), darkM = mat(P.dark, .55), skinM = mat(P.skin, .7),
        gloveM = mat(P.glove, .45), shoeM = mat(P.shoe, .35), accentM = mat(P.accent, .3, .4),
        whiteM = mat(0xffffff, .3), blackM = mat(0x0c0c0c, .25);

  // Torso: sculpted chest + belly + belt + chest plate
  const chest = new THREE.Mesh(sph(.42, 28, 20), furM); chest.scale.set(1, 1.15, .85); chest.position.y = 1.22; body.add(chest);
  const pecL = new THREE.Mesh(sph(.17, 14, 10), furM); pecL.position.set(-.17, 1.28, .3); body.add(pecL);
  const pecR = pecL.clone(); pecR.position.x = .17; body.add(pecR);
  const belly = new THREE.Mesh(sph(.34, 20, 14), skinM); belly.scale.set(.9, 1.2, .55); belly.position.set(0, 1.02, .22); body.add(belly);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(.38, .075, 10, 24), darkM); belt.rotation.x = Math.PI / 2; belt.position.y = .84; body.add(belt);
  const buckle = new THREE.Mesh(box(.2, .14, .06), accentM); buckle.position.set(0, .84, .4); body.add(buckle);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.26, .06, 8, 18), accentM); collar.rotation.x = Math.PI / 2; collar.position.y = 1.56; body.add(collar);

  // Head
  const head = new THREE.Group(); head.position.set(0, 1.66, 0); body.add(head);
  const skull = new THREE.Mesh(sph(.44, 32, 24), furM); skull.castShadow = true; head.add(skull);
  const cheekL = new THREE.Mesh(sph(.16, 14, 10), furM); cheekL.position.set(-.3, -.1, .18); head.add(cheekL);
  const cheekR = cheekL.clone(); cheekR.position.x = .3; head.add(cheekR);
  const muzzle = new THREE.Mesh(sph(.25, 20, 14), skinM); muzzle.scale.set(1.2, .78, .95); muzzle.position.set(0, -.12, .34); head.add(muzzle);
  const nose = new THREE.Mesh(sph(.075, 14, 10), blackM); nose.scale.set(1.2, .8, .8); nose.position.set(0, -.05, .56); head.add(nose);
  const mouth = new THREE.Mesh(box(.22, .035, .03), blackM); mouth.position.set(0, -.24, .5); mouth.rotation.x = .3; head.add(mouth);
  const fang = new THREE.Mesh(new THREE.ConeGeometry(.025, .07, 8), whiteM); fang.position.set(-.06, -.2, .52); fang.rotation.x = Math.PI; head.add(fang);
  function eye(x) {
    const g = new THREE.Group(); g.position.set(x, .13, .37);
    const white = new THREE.Mesh(sph(.115, 18, 14), whiteM); white.scale.set(1, 1.3, .55); g.add(white);
    const iris = new THREE.Mesh(sph(.062, 14, 10), mat(P.eye, .15)); iris.scale.z = .5; iris.position.z = .06; g.add(iris);
    const pupil = new THREE.Mesh(sph(.032, 10, 8), blackM); pupil.scale.z = .5; pupil.position.z = .1; g.add(pupil);
    const hl = new THREE.Mesh(sph(.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(.03, .04, .1); g.add(hl);
    const brow = new THREE.Mesh(box(.22, .05, .045), darkM); brow.position.set(0, .2, .02); g.add(brow);
    head.add(g); return { g, brow, iris };
  }
  const eyeL = eye(-.18), eyeR = eye(.18);
  function ear(x) {
    const g = new THREE.Group(); g.position.set(x, .36, 0);
    const e = new THREE.Mesh(new THREE.ConeGeometry(.14, .38, 16), furM); e.position.y = .17; g.add(e);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(.075, .24, 12), skinM); inner.position.set(0, .14, .06); g.add(inner);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.045, .1, 8), accentM); tip.position.y = .38; g.add(tip);
    head.add(g); return g;
  }
  const earL = ear(-.27), earR = ear(.27);
  // Segmented quills: pivot groups, two tapered segments each, spring-driven
  const quills = [];
  const qDefs = [[0, .2, -.3, .62, 0, 0], [-.24, .12, -.22, .48, -.55, 0], [.24, .12, -.22, .48, .55, 0], [-.12, .24, -.32, .54, -.28, 0], [.12, .24, -.32, .54, .28, 0], [-.34, .02, -.12, .4, -.9, 0], [.34, .02, -.12, .4, .9, 0]];
  for (const [x, y, z, len, tilt, ] of qDefs) {
    const pivot = new THREE.Group(); pivot.position.set(x, y, z); head.add(pivot);
    const base = new THREE.Mesh(new THREE.ConeGeometry(.115, len * .6, 12), mat(P.quill, .55)); base.position.set(0, len * .28, 0); pivot.add(base);
    const tipG = new THREE.Group(); tipG.position.y = len * .55; pivot.add(tipG);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.07, len * .55, 10), mat(P.quill, .55)); tip.position.y = len * .26; tipG.add(tip);
    pivot.rotation.x = -1.15; pivot.rotation.z = tilt;
    quills.push({ pivot, tipG, baseTilt: tilt, vel: 0 });
  }
  // Arms: shoulder sphere, upper capsule, elbow, forearm, detailed 4-finger glove
  function arm(side) {
    const sh = new THREE.Group(); sh.position.set(.46 * side, 1.44, 0); body.add(sh);
    const pad = new THREE.Mesh(sph(.15, 14, 10), furM); sh.add(pad);
    const upper = new THREE.Mesh(cap(.1, .3), furM); upper.position.y = -.26; sh.add(upper);
    const el = new THREE.Group(); el.position.y = -.52; sh.add(el);
    const elbow = new THREE.Mesh(sph(.1, 12, 8), furM); el.add(elbow);
    const fore = new THREE.Mesh(cap(.09, .26), furM); fore.position.y = -.2; el.add(fore);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(.11, .05, 8, 16), accentM); cuff.rotation.x = Math.PI / 2; cuff.position.y = -.4; el.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -.5; el.add(hand);
    const palm = new THREE.Mesh(sph(.13, 14, 10), gloveM); palm.scale.set(1.05, 1.25, .85); hand.add(palm);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Group(); f.position.set(-.11 + i * .075, -.13, 0); hand.add(f);
      const seg = new THREE.Mesh(cap(.032, .09, 8), gloveM); seg.position.y = -.07; f.add(seg);
      fingers.push(f);
    }
    const thumb = new THREE.Group(); thumb.position.set(side * .13, -.05, .04); thumb.rotation.z = side * -.6; hand.add(thumb);
    const tseg = new THREE.Mesh(cap(.035, .08, 8), gloveM); tseg.position.y = -.06; thumb.add(tseg);
    return { sh, el, hand, fingers, thumb };
  }
  const armL = arm(-1), armR = arm(1);
  // Legs: hip, thigh, knee, shin, sculpted shoe with toe cap + straps
  function leg(side) {
    const hip = new THREE.Group(); hip.position.set(.23 * side, .82, 0); body.add(hip);
    const pad = new THREE.Mesh(sph(.15, 14, 10), furM); hip.add(pad);
    const thigh = new THREE.Mesh(cap(.13, .28), furM); thigh.position.y = -.22; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -.46; hip.add(knee);
    const kPad = new THREE.Mesh(sph(.11, 12, 8), furM); knee.add(kPad);
    const shin = new THREE.Mesh(cap(.1, .22), furM); shin.position.y = -.17; knee.add(shin);
    const sock = new THREE.Mesh(cyl(.105, .11, .1, 12), skinM); sock.position.y = -.34; knee.add(sock);
    const shoe = new THREE.Group(); shoe.position.set(0, -.4, .05); knee.add(shoe);
    const sole = new THREE.Mesh(box(.28, .1, .58), whiteM); sole.position.set(0, -.04, .07); shoe.add(sole);
    const upper = new THREE.Mesh(box(.26, .2, .52), shoeM); upper.position.set(0, .08, .06); shoe.add(upper);
    const toe = new THREE.Mesh(sph(.13, 14, 10), accentM); toe.scale.set(1, .7, 1.3); toe.position.set(0, .05, .32); shoe.add(toe);
    const heel = new THREE.Mesh(box(.26, .24, .12), darkM); heel.position.set(0, .07, -.2); shoe.add(heel);
    for (const zz of [.12, .24]) { const strap = new THREE.Mesh(box(.27, .07, .09), accentM); strap.position.set(0, .12, zz); shoe.add(strap); }
    return { hip, knee, shoe };
  }
  const legL = leg(-1), legR = leg(1);
  // Segmented tail
  const tailSegs = [];
  let tailParent = body, tz = -.34;
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.set(0, .98 - i * .05, tz); tailParent.add(g);
    const s = new THREE.Mesh(new THREE.ConeGeometry(.1 - i * .02, .3, 10), furM); s.rotation.x = 1.9; s.position.z = -.1; g.add(s);
    tailSegs.push(g); tailParent = g; tz = -.2;
  }
  // Spin ball: spiked aerodynamic sphere with face hint
  const ball = new THREE.Group();
  const ballMesh = new THREE.Mesh(sph(.56, 28, 20), furM); ballMesh.castShadow = true; ball.add(ballMesh);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(.09, .42, 8), mat(P.quill, .55));
    spike.position.set(Math.cos(a) * .48, Math.sin(a) * .48, -.25); spike.rotation.z = a - Math.PI / 2; spike.rotation.x = -.5; ball.add(spike);
  }
  const ballEye = new THREE.Mesh(sph(.08, 10, 8), whiteM); ballEye.position.set(-.15, .1, .5); ball.add(ballEye);
  ball.visible = false; root.add(ball);
  // Detailed snowboard
  const board = new THREE.Group(); board.visible = false; root.add(board);
  const deck = new THREE.Mesh(box(.36, .05, 1.2), accentM); board.add(deck);
  const boardNose = new THREE.Mesh(box(.36, .05, .25), accentM); boardNose.position.set(0, .06, .68); boardNose.rotation.x = -.4; board.add(boardNose);
  const tailB = boardNose.clone(); tailB.position.z = -.68; tailB.rotation.x = .4; board.add(tailB);
  const stripe = new THREE.Mesh(box(.37, .02, 1.1), darkM); stripe.position.y = .035; board.add(stripe);
  for (const bz of [-.25, .25]) { const bind = new THREE.Mesh(box(.3, .1, .3), darkM); bind.position.set(0, .07, bz); board.add(bind); }

  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, body, head, eyeL, eyeR, earL, earR, quills, armL, armR, legL, legR, ball, board, tailSegs, palette: P, mouth };
}

export function animateHero(H, st, dt) {
  const speed = Math.abs(st.speed || 0);
  if (st.spin) {
    H.ball.visible = true; H.body.visible = false;
    H.ball.rotation.x += dt * 24; H.ball.rotation.z += dt * 6; H.ball.position.y = .56;
    return;
  }
  H.ball.visible = false; H.body.visible = true;
  H.board.visible = !!st.board;
  if (st.board) { H.board.position.y = .07; H.board.rotation.y = (st.boardTilt || 0) * .3; }
  const ph = st.runPhase || 0;
  const squash = st.squash || 0; // -1 landing squash, +1 stretch
  H.body.scale.set(1 + squash * .12, 1 - squash * .1, 1 + squash * .08);
  if (!st.grounded && st.glide) {
    H.legL.hip.rotation.x = .5; H.legR.hip.rotation.x = -.3;
    H.legL.knee.rotation.x = -.6; H.legR.knee.rotation.x = -.9;
    H.armL.sh.rotation.x = -.9; H.armR.sh.rotation.x = -.9;
    H.armL.sh.rotation.z = .75; H.armR.sh.rotation.z = -.75;
    H.armL.el.rotation.x = -.3; H.armR.el.rotation.x = -.3;
    H.body.rotation.x = -.22; H.head.rotation.x = .12;
  } else if (!st.grounded) {
    const rise = clamp(st.vy || 0, -1, 1) * .2;
    H.legL.hip.rotation.x = .7 - rise; H.legR.hip.rotation.x = -.45 + rise;
    H.legL.knee.rotation.x = -1.15; H.legR.knee.rotation.x = -.5;
    H.armL.sh.rotation.x = -2.2; H.armR.sh.rotation.x = -2.2;
    H.armL.el.rotation.x = -.5; H.armR.el.rotation.x = -.5;
    H.body.rotation.x = -.14;
  } else if (st.charge > 0) {
    const c = st.charge;
    H.legL.hip.rotation.x = .55; H.legR.hip.rotation.x = -.45;
    H.legL.knee.rotation.x = -1.25; H.legR.knee.rotation.x = -1.05;
    H.armL.sh.rotation.x = -2.4 + Math.sin(ph * 6) * .2 * c; H.armR.sh.rotation.x = -2.4 - Math.sin(ph * 6) * .2 * c;
    H.armL.el.rotation.x = -.4; H.armR.el.rotation.x = -.4;
    H.body.position.y = -.06 * c; H.body.rotation.x = .12;
  } else if (speed > .5) {
    const a = Math.min(1, speed / 13);
    // stride-matched gait with knee lift curve
    H.legL.hip.rotation.x = Math.sin(ph) * 1.2 * a;
    H.legR.hip.rotation.x = Math.sin(ph + Math.PI) * 1.2 * a;
    H.legL.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 1.6 * a + .12;
    H.legR.knee.rotation.x = Math.max(0, -Math.sin(ph + Math.PI)) * 1.6 * a + .12;
    H.legL.shoe.rotation.x = Math.max(0, Math.sin(ph)) * .5 * a;
    H.legR.shoe.rotation.x = Math.max(0, Math.sin(ph + Math.PI)) * .5 * a;
    H.armL.sh.rotation.x = Math.sin(ph + Math.PI) * 1.0 * a;
    H.armR.sh.rotation.x = Math.sin(ph) * 1.0 * a;
    H.armL.sh.rotation.z = .12; H.armR.sh.rotation.z = -.12;
    H.armL.el.rotation.x = -.55 - Math.max(0, Math.sin(ph)) * .45;
    H.armR.el.rotation.x = -.55 - Math.max(0, Math.sin(ph + Math.PI)) * .45;
    H.body.rotation.x = .07 + a * .24; H.body.rotation.z = Math.sin(ph) * .05 * a;
    H.body.position.y = Math.abs(Math.sin(ph)) * .07;
    H.head.rotation.x = -.08 - a * .14; H.head.rotation.y = Math.sin(ph) * .05;
  } else {
    const b = Math.sin(st.time * 2.2) * .045;
    H.legL.hip.rotation.x *= .82; H.legR.hip.rotation.x *= .82;
    H.legL.knee.rotation.x *= .82; H.legR.knee.rotation.x *= .82;
    H.armL.sh.rotation.x = Math.sin(st.time * 2.2) * .08; H.armR.sh.rotation.x = -Math.sin(st.time * 2.2) * .08;
    H.armL.sh.rotation.z = .1; H.armR.sh.rotation.z = -.1;
    H.armL.el.rotation.x = -.35; H.armR.el.rotation.x = -.35;
    H.body.position.y = b; H.body.rotation.x = 0; H.body.rotation.z = 0; H.head.rotation.x = 0;
  }
  if (st.homing) { H.armL.sh.rotation.x = -1.5; H.armR.sh.rotation.x = -1.5; H.armL.sh.rotation.z = .55; H.armR.sh.rotation.z = -.55; }
  // Quill springs: lag behind acceleration for physical secondary motion
  const accelLag = (st.accel || 0);
  for (const q of H.quills) {
    q.vel += ((-Math.sin(st.time * 5 + q.baseTilt * 3) * .04 - accelLag * .001 - q.pivot.rotation.x + -1.15) * 40 - q.vel * 8) * dt * 8;
    q.pivot.rotation.x = -1.15 + Math.sin(st.time * 5 + q.baseTilt * 3) * .05 + accelLag * .002 + q.vel * .01;
    q.tipG.rotation.x = Math.sin(st.time * 6 + q.baseTilt * 4) * .12 + accelLag * .003;
  }
  H.earL.rotation.z = .12 + Math.sin(st.time * 5) * .07 - accelLag * .002;
  H.earR.rotation.z = -.12 - Math.sin(st.time * 5 + 1) * .07 + accelLag * .002;
  H.tailSegs.forEach((s, i) => { s.rotation.y = Math.sin(st.time * 3 - i * .6) * (.28 - i * .05); });
  H.armL.fingers.forEach((f, i) => f.rotation.x = Math.sin(st.time * 8 + i) * .15);
  H.armR.fingers.forEach((f, i) => f.rotation.x = Math.sin(st.time * 8 + i + 2) * .15);
  // Facial expression: determined at speed, hurt flash, blink
  const determined = speed > 15;
  H.eyeL.brow.rotation.z = determined ? .45 : .1;
  H.eyeR.brow.rotation.z = determined ? -.45 : -.1;
  H.eyeL.brow.position.y = st.hurt ? .26 : .2; H.eyeR.brow.position.y = st.hurt ? .26 : .2;
  const blink = (st.time % 3.4) < .12;
  H.eyeL.g.scale.y = blink ? .15 : 1; H.eyeR.g.scale.y = blink ? .15 : 1;
  const look = Math.min(.035, speed * .002);
  H.eyeL.iris.position.y = -look; H.eyeR.iris.position.y = -look;
  if (H.mouth) H.mouth.scale.x = determined ? .7 : 1;
}

// ---- Mech: panelled combat machine with missile pods & thruster flames ----
export function buildMech(scale = 1, color = 0x3a7bd5, accent = 0xffe66d, boss = false) {
  const root = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: .32, metalness: .78 });
  const m2 = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(.6), roughness: .4, metalness: .7 });
  const a = new THREE.MeshStandardMaterial({ color: accent, roughness: .3, metalness: .5, emissive: accent, emissiveIntensity: .5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: .45, metalness: .75 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x66eaff, emissive: 0x22ccff, emissiveIntensity: 1.8, roughness: .1, metalness: .4 });
  const torso = new THREE.Mesh(box(2.3, 1.9, 1.5), m); torso.position.y = 3.4; root.add(torso);
  const chestPlate = new THREE.Mesh(box(1.7, 1.1, .25), m2); chestPlate.position.set(0, 3.55, .8); root.add(chestPlate);
  for (const vx of [-.5, .5]) { const vent = new THREE.Mesh(box(.35, .7, .1), dark); vent.position.set(vx, 3.3, .9); root.add(vent); }
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, .22, 24), a); core.rotation.x = Math.PI / 2; core.position.set(0, 3.4, .95); root.add(core);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 8, 24), dark); coreRing.position.set(0, 3.4, .95); root.add(coreRing);
  const head = new THREE.Group(); head.position.set(0, 4.75, 0); root.add(head);
  const helm = new THREE.Mesh(box(1, .75, 1), dark); head.add(helm);
  const crest = new THREE.Mesh(box(.16, .5, .9), a); crest.position.set(0, .55, 0); head.add(crest);
  const visor = new THREE.Mesh(box(.75, .17, .06), glass); visor.position.set(0, .05, .52); head.add(visor);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.2, 6), a); ant.position.set(.4, .8, 0); head.add(ant);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3344 })); antTip.position.set(.4, 1.4, 0); head.add(antTip);
  const backpack = new THREE.Mesh(box(1.6, 1.4, .6), m2); backpack.position.set(0, 3.6, -.95); root.add(backpack);
  for (const bx of [-.5, .5]) { const stack = new THREE.Mesh(cyl(.22, .26, .8, 12), dark); stack.position.set(bx, 4.5, -.95); root.add(stack); }
  function arm(side) {
    const sh = new THREE.Group(); sh.position.set(1.45 * side, 4.15, 0); root.add(sh);
    const pad = new THREE.Mesh(sph(.55, 16, 12), m2); pad.scale.set(1, .7, 1); sh.add(pad);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(.32, .28, 1.35, 14), m); up.position.y = -.68; sh.add(up);
    const el = new THREE.Group(); el.position.y = -1.35; sh.add(el);
    const joint = new THREE.Mesh(sph(.3, 12, 8), dark); el.add(joint);
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, 1.7, 14), dark); cannon.rotation.x = Math.PI / 2; cannon.position.set(0, -.35, .55); el.add(cannon);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(.28, .24, .3, 14), m2); muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, -.35, 1.35); el.add(muzzle);
    const pod = new THREE.Mesh(box(.75, .85, 1.15), m); pod.position.set(0, -.3, -.35); el.add(pod);
    for (let i = 0; i < 3; i++) { const tube = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .3, 8), dark); tube.position.set(-.18 + i * .18, .15, -.35); el.add(tube); }
    return { sh, el };
  }
  const armL = arm(-1), armR = arm(1);
  function leg(side) {
    const hip = new THREE.Group(); hip.position.set(.75 * side, 2.55, 0); root.add(hip);
    const th = new THREE.Mesh(new THREE.CylinderGeometry(.38, .32, 1.45, 14), m); th.position.y = -.72; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -1.45; hip.add(knee);
    const kPad = new THREE.Mesh(sph(.36, 12, 8), m2); knee.add(kPad);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(.3, .36, 1.1, 14), m2); shin.position.y = -.55; knee.add(shin);
    const foot = new THREE.Mesh(box(.85, .35, 1.6), dark); foot.position.set(0, -1.15, .28); knee.add(foot);
    const toe = new THREE.Mesh(box(.85, .3, .4), m); toe.position.set(0, -1.12, 1.05); knee.add(toe);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(.22, .9, 10), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: .8 }));
    flame.position.set(0, -.5, -.45); flame.rotation.x = Math.PI; knee.add(flame);
    return { hip, knee, flame };
  }
  const legL = leg(-1), legR = leg(1);
  if (boss) {
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(box(2.2, .18, 1), m2); wing.position.set(side * 1.9, 4.3, -.4); wing.rotation.z = side * -.25; root.add(wing);
      const fin = new THREE.Mesh(box(.15, 1, .8), a); fin.position.set(side * 2.9, 4.6, -.4); root.add(fin);
    }
    const extra = new THREE.Mesh(box(1.2, .5, 1), dark); extra.position.set(0, 2.4, .8); root.add(extra);
  }
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  root.scale.setScalar(scale);
  return { root, armL, armR, legL, legR, head, core, coreRing };
}
