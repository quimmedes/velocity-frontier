import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHero, animateHero, buildMech, HEROES } from './character.js';
import { buildStage, STAGES } from './world.js';
import { Effects } from './effects.js';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
function angleLerp(a, b, t) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;

export class Game {
  constructor(canvas, textures, audio, callbacks) {
    this.canvas = canvas; this.T = textures; this.audio = audio; this.cb = callbacks;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, 1, .1, 900);
    this.camera.position.set(0, 4, 8);
    this.effects = new Effects(this.scene, textures);
    this.keys = new Set(); this.pressed = new Set(); this.touchVec = { x: 0, y: 0 };
    this.state = 'menu'; this.heroKind = 'zephyr'; this.quality = 'high';
    this.projectiles = []; this.boss = null; this.rival = null; this.hero = null; this.mech = null;
    this.camYaw = Math.PI; this.camPitch = 0; this.shake = 0; this.time = 0;
    this._edgeDone = new Set(); this._physAcc = 0; this.lastGroundT = -9; this.jumpBufferT = 0; this.squashT = 0; this.prevSpeed = 0;
    // soft contact shadow blob (follows hero/mech, scales with altitude)
    this.blobShadow = new THREE.Mesh(new THREE.CircleGeometry(.9, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .38, depthWrite: false }));
    this.blobShadow.rotation.x = -Math.PI / 2; this.blobShadow.visible = false; this.scene.add(this.blobShadow);
    this.setupComposer();
    this.buildMenuBackdrop();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }
  setupComposer() {
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), .55, .65, .82);
      this.composer.addPass(this.bloom);
      // Cinematic grade: contrast/saturation lift, vignette, speed chromatic aberration
      this.grade = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, uSpeed: { value: 0 }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform float uSpeed; uniform float uTime; varying vec2 vUv;
          void main(){
            vec2 d = (vUv - .5) * uSpeed * .012;
            vec3 col;
            col.r = texture2D(tDiffuse, vUv + d).r;
            col.g = texture2D(tDiffuse, vUv).g;
            col.b = texture2D(tDiffuse, vUv - d).b;
            col = (col - .5) * 1.08 + .5;                       // contrast
            float lum = dot(col, vec3(.299, .587, .114));
            col = mix(vec3(lum), col, 1.12);                    // saturation
            float vig = smoothstep(.95, .35, length(vUv - .5) * 1.35);
            col *= mix(.82, 1.0, vig);
            col += vec3(.012, .008, .02) * (1.0 - vig);          // cool edge tint
            gl_FragColor = vec4(col, 1.0);
          }`,
      });
      this.composer.addPass(this.grade);
      this.composer.addPass(new OutputPass());
    } catch (e) { this.composer = null; }
    // Image-based lighting for PBR reflections
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
      this.scene.environmentIntensity = .55;
    } catch (e) {}
  }
  setQuality(q) {
    this.quality = q;
    const pr = q === 'ultra' ? Math.min(2, devicePixelRatio) : q === 'high' ? Math.min(1.5, devicePixelRatio) : q === 'medium' ? 1 : .75;
    this.renderer.setPixelRatio(pr); if (this.composer) this.composer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== 'low';
    this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h); if (this.composer) this.composer.setSize(w, h);
  }
  buildMenuBackdrop() {
    this.scene.fog = new THREE.Fog(0x2a5fa8, 40, 220);
    this.scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x334466, .9));
    const sun = new THREE.DirectionalLight(0xffe0b0, 2.2); sun.position.set(30, 50, 20); sun.castShadow = true; this.scene.add(sun); this.sun = sun;
    this.makeSky(0x2a5fa8, 0xff9a4d);
    this.hero = buildHero('zephyr'); this.hero.root.position.set(0, 0, 0); this.scene.add(this.hero.root);
    this.menuT = 0;
  }
  makeSky(top, bottom) {
    if (this.skyMesh) { this.scene.remove(this.skyMesh); this.skyMesh.geometry.dispose(); }
    const geo = new THREE.SphereGeometry(420, 24, 14);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
      vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h=normalize(vP).y*.5+.5; gl_FragColor=vec4(mix(bottom,top,pow(h,1.1)),1.0); }`,
    });
    this.skyMesh = new THREE.Mesh(geo, mat); this.skyMesh.frustumCulled = false; this.scene.add(this.skyMesh);
    // sun disc sprite
    if (this.sunSprite) this.scene.remove(this.sunSprite);
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.glow, color: 0xffe9a0, transparent: true, depthWrite: false }));
    this.sunSprite.scale.setScalar(90); this.sunSprite.position.set(120, 130, -350); this.scene.add(this.sunSprite);
  }
  makeClouds() {
    this.clouds = [];
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .85, roughness: 1, emissive: 0xffffff, emissiveIntensity: .25 });
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      for (let j = 0; j < 3; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(4 + Math.random() * 4, 10, 8), cm); s.position.set(j * 5 - 5, Math.random(), Math.random() * 3); s.scale.y = .45; g.add(s); }
      g.position.set((Math.random() - .5) * 160, 42 + Math.random() * 26, -Math.random() * 340);
      this.scene.add(g); this.clouds.push(g);
    }
  }

  // ---------------- stage lifecycle ----------------
  startStage(idx, heroKind) {
    this.heroKind = heroKind;
    this.cleanupStage();
    const def = STAGES[idx]; this.stageIdx = idx; this.stageDef = def;
    this.scene.fog = new THREE.Fog(def.sky.fog, 55, 240);
    this.makeSky(def.sky.top, def.sky.bottom);
    this.scene.traverse(o => { if (o.isDirectionalLight) { o.color.set(def.sky.sun); o.intensity = 2.2; } if (o.isHemisphereLight) { o.color.set(def.sky.amb); o.intensity = .9; } });
    if (this.clouds) this.clouds.forEach(c => this.scene.remove(c));
    if (def.id !== 'orbital') this.makeClouds();
    this.stage = buildStage(this.scene, this.T, def);
    this.hero = buildHero(heroKind); this.scene.add(this.hero.root);
    this.mech = null;
    this.isMech = def.type === 'MECH COMBAT';
    if (this.isMech) { this.mech = buildMech(1, heroKind === 'onyx' ? 0x6a2fd0 : 0x3a7bd5, 0xffe66d); this.scene.add(this.mech.root); }
    this.resetPlayer({ x: 0, z: 6 });
    // Face the level (-Z) immediately at spawn, not just once gameplay starts
    if (this.hero) { this.hero.root.position.copy(this.pos); this.hero.root.rotation.set(0, this.facing, 0); }
    if (this.mech) { this.mech.root.position.copy(this.pos); this.mech.root.rotation.set(0, this.facing, 0); }
    this.state = 'intro'; this.introT = 0; this.elapsed = 0; this.running = false;
    this.audio.startMusic(def.music);
    this.cb.onStageStart?.(def);
    this.showMsg(def.name, 2400);
  }
  cleanupStage() {
    if (this.stage) { this.scene.remove(this.stage.group); this.stage = null; }
    if (this.hero) { this.scene.remove(this.hero.root); this.hero = null; }
    if (this.mech) { this.scene.remove(this.mech.root); this.mech = null; }
    if (this.rival) { this.scene.remove(this.rival.root); this.rival = null; }
    if (this.boss) { this.scene.remove(this.boss.root); this.boss = null; }
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = []; this.boss = null; this.rival = null;
  }
  resetPlayer(spawn) {
    const S = this.stage;
    this.pos = new THREE.Vector3(spawn.x, S.ground(spawn.x, spawn.z), spawn.z);
    this.vel = new THREE.Vector3(); this.facing = Math.PI; this.camYaw = Math.PI;
    this.grounded = true; this.spin = false; this.charge = 0; this.charging = false;
    this.grinding = null; this.loop = null; this.wallRun = null; this.homing = null;
    this.boarding = false; this.hover = false; this.mechJump = 0; this.invuln = 0; this.runPhase = 0;
    this.standingPlatform = null; this.digTimer = 0; this.trickCD = 0; this.combo = 0; this.comboT = 0;
    this.mechHP = 100; this.bossSpawned = false; this.bossDefeated = false;
    if (spawn.checkpoint) { this.lives = Math.max(1, this.lives || 3); this.rings = 0; }
    else { this.rings = 0; this.score = 0; this.lives = 3; this.elapsed = 0; this.enemiesKilled = 0; this.checkpointIdx = -1; }
    this.updateHUD();
  }
  respawn() {
    const cp = this.checkpointIdx >= 0 ? this.stage.checkpoints[this.checkpointIdx] : { x: 0, z: 6 };
    this.resetPlayer({ x: cp.x, z: cp.z, checkpoint: true });
    this.state = 'playing'; this.running = true; this.showMsg('BACK IN THE RACE!', 1400);
  }
  loseLife() {
    this.audio.sfx('explode'); this.effects.shockwave(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xff8844, 4);
    this.lives--; this.updateHUD();
    if (this.lives <= 0) { this.cb.onGameOver?.(); this.startStage(this.stageIdx, this.heroKind); return; }
    this.state = 'dead'; this.deadT = 0;
  }
  hurt() {
    if (this.invuln > 0 || this.state !== 'playing') return;
    if (this.isMech) { this.mechHP -= 12; this.audio.sfx('hit'); this.shake = .5; this.updateHUD(); if (this.mechHP <= 0) this.loseLife(); return; }
    this.invuln = 2; this.spin = false; this.audio.sfx('hurt');
    if (this.rings > 0) {
      // Drop only half the rings on a hit, so collections aren't wiped out
      const n = Math.min(12, Math.max(1, Math.floor(this.rings / 2)));
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.TorusGeometry(.55, .14, 10, 22), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffaa00, emissiveIntensity: .6, metalness: .9, roughness: .3 }));
        m.position.copy(this.pos).add(new THREE.Vector3(0, 1, 0)); this.scene.add(m);
        this.projectiles.push({ mesh: m, vel: new THREE.Vector3((Math.random() - .5) * 10, 7 + Math.random() * 5, (Math.random() - .5) * 10), friendly: 'droppedRing', t: 0, life: 6 });
      }
      this.rings -= n;
    }
    this.vel.y = 8; this.vel.multiplyScalar(.4); this.updateHUD();
  }
  destroyEnemy(e) {
    e.alive = false; e.mesh.removeFromParent();
    this.enemiesKilled++; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 3;
    const pts = 100 * Math.max(1, this.combo); this.score += pts;
    this.audio.sfx('explode'); this.shake = Math.max(this.shake, .25);
    this.effects.burst(e.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xff8844, 20, 8, .7, 1.6, 10);
    this.effects.shockwave(e.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xffaa33, 3, .4);
    this.showMsg(this.combo > 1 ? `COMBO x${this.combo}  +${pts}` : `+${pts}`, 900);
  }
  addRing() { this.rings++; this.score += 10; this.audio.sfx('ring'); this.updateHUD(); }
  showMsg(txt, ms = 1600) { this.cb.onMsg?.(txt, ms); }
  finish() {
    if (this.state !== 'playing') return;
    this.state = 'results'; this.running = false; this.audio.sfx('goal'); this.audio.stopMusic();
    const t = this.elapsed;
    // No timing or race rules: every finish is a clear with top rank.
    this.cb.onResults?.({ time: t, rings: this.rings, score: this.score, enemies: this.enemiesKilled, rank: 'S', stage: this.stageDef, raceWon: null });
  }

  // ---------------- input ----------------
  bindInput() {
    addEventListener('keydown', e => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { this.keys.add(e.code); this.pressed.add(e.code); }
      if (e.code === 'KeyM') this.cb.onToggleMute?.();
      if (e.code === 'KeyP' && this.state === 'playing') this.pause();
      if (e.code === 'KeyR' && (this.state === 'playing' || this.state === 'paused')) this.startStage(this.stageIdx, this.heroKind);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  edge(code) { if (this.pressed.has(code) && !this._edgeDone.has(code)) { this._edgeDone.add(code); return true; } return false; }
  pause() { if (this.state === 'playing') { this.state = 'paused'; this.cb.onPause?.(); } }
  resume() { if (this.state === 'paused') { this.state = 'playing'; this.cb.onResume?.(); } }
  get inputVec() {
    let x = 0, y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    x += this.touchVec.x; y += -this.touchVec.y;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  // ---------------- main update ----------------
  update(dt) {
    this.time += dt;
    if (this.state === 'menu') {
      this.menuT += dt;
      this.hero.root.position.y = Math.sin(this.menuT * 2) * .1;
      this.hero.root.rotation.y = Math.sin(this.menuT * .4) * .5;
      animateHero(this.hero, { speed: 0, grounded: true, time: this.menuT, runPhase: 0 }, dt);
      this.camera.position.set(Math.sin(this.menuT * .3) * 6, 2.6, Math.cos(this.menuT * .3) * 6 + 2);
      this.camera.lookAt(0, 1.3, 0);
      this.effects.update(dt); this.render(); return;
    }
    if (!this.stage) { this.effects.update(dt); this.render(); return; }
    const S = this.stage;
    if (this.state === 'intro') {
      this.introT += dt;
      // Keep the hero/mech at the spawn point, facing down the level (-Z) during the intro
      if (this.hero) { this.hero.root.position.copy(this.pos); this.hero.root.rotation.set(0, this.facing, 0); }
      if (this.mech) { this.mech.root.position.copy(this.pos); this.mech.root.rotation.set(0, this.facing, 0); }
      const k = Math.min(1, this.introT / 2.6);
      const a = lerp(-1.1, Math.PI, k * k * (3 - 2 * k));
      this.camera.position.set(this.pos.x + Math.sin(a) * 10, this.pos.y + 3 + k * 1.5, this.pos.z + Math.cos(a) * 10);
      this.camera.lookAt(this.pos.x, this.pos.y + 1.4, this.pos.z - 6);
      if (this.introT > 2.6) { this.state = 'playing'; this.running = true; this.showMsg('GO!', 900); this.audio.sfx('power'); }
      this.render(); return;
    }
    if (this.state === 'paused' || this.state === 'results') { this.render(); return; }
    if (this.state === 'dead') {
      this.deadT += dt; this.effects.update(dt);
      if (this.deadT > 1.2) this.respawn();
      this.render(); return;
    }
    if (this.running) this.elapsed += dt;
    this.stage.update(dt, this.time);
    // Fixed 120 Hz physics substeps � no tunneling or speed loss at extreme velocity
    this._edgeDone = new Set();
    this._physAcc = Math.min(.12, this._physAcc + dt);
    let steps = 0;
    while (this._physAcc >= 1 / 120 && steps < 10) {
      this._physAcc -= 1 / 120; steps++;
      if (this.isMech) this.updateMech(1 / 120); else this.updatePlayer(1 / 120);
      this.updateProjectiles(1 / 120);
      this.updateBoss(1 / 120);
      if (this.stageDef.id === 'night') this.updateRival(1 / 120);
      if (this.state !== 'playing') break;
    }
    if (this.grade) { this.grade.uniforms.uSpeed.value = clamp(Math.hypot(this.vel.x, this.vel.z) / 38, 0, 1); this.grade.uniforms.uTime.value = this.time; }
    this.updateCamera(dt);
    this.effects.update(dt);
    this.audio.setWind(clamp(this.vel.length() / 38, 0, 1));
    this.audio.setGrind?.(!!this.grinding);
    this.audio.setIntensity?.(clamp(Math.hypot(this.vel.x, this.vel.z) / 38, 0, 1));
    this.updateHUD();
    this.pressed.clear();
    this.render();
  }
  render() {
    if (this.composer && this.quality !== 'low') this.composer.render(); else this.renderer.render(this.scene, this.camera);
  }

  // ---------------- normal player ----------------
  updatePlayer(dt) {
    const S = this.stage, inp = this.inputVec;
    this.invuln = Math.max(0, this.invuln - dt); this.trickCD = Math.max(0, this.trickCD - dt);
    this.comboT = Math.max(0, this.comboT - dt); if (this.comboT === 0) this.combo = 0;
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const maxSpeed = this.boarding ? 38 : this.spin ? 36 : boost ? 30 : 16;
    // camera-relative move direction
    const fwd = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    const right = new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    const moveDir = new THREE.Vector3().addScaledVector(fwd, inp.y).addScaledVector(right, inp.x);
    if (moveDir.lengthSq() > 0.001) moveDir.normalize();

    if (this.loop) { this.updateLoop(dt); this.syncHero(dt); this.postMove(dt); return; }
    if (this.grinding) { this.updateGrind(dt); this.syncHero(dt); this.postMove(dt); return; }
    if (this.homing) { this.updateHoming(dt); this.syncHero(dt); this.postMove(dt); return; }

    // charging spin dash
    if (this.edge('KeyX') && this.grounded && !this.spin) this.charging = true;
    if (this.charging && this.grounded) {
      this.charge = Math.min(1, this.charge + dt / 1.1);
      this.vel.x *= Math.pow(.001, dt); this.vel.z *= Math.pow(.001, dt);
      if (!this.keys.has('KeyX')) {
        this.charging = false; this.spin = true; this.grounded = false;
        const dir = moveDir.lengthSq() > 0 ? moveDir : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
        const sp = 20 + this.charge * 16;
        this.vel.set(dir.x * sp, 3, dir.z * sp); this.charge = 0; this.audio.sfx('spin');
        this.effects.shockwave(this.pos.clone().add(new THREE.Vector3(0, .6, 0)), 0x7ee7ff, 3, .35);
      }
      this.syncHero(dt); this.postMove(dt); return;
    }
    if (!this.grounded && !this.keys.has('KeyX')) this.charging = false;

    // homing / spin trigger
    if (this.edge('KeyX')) {
      if (!this.grounded) this.tryHoming();
      else if (!this.spin) { this.spin = true; this.vel.y = 3.5; this.grounded = false; this.audio.sfx('spin'); }
    }
    if (this.edge('KeyC')) this.boarding = !this.boarding;
    // jump buffering + coyote time
    if (this.edge('Space')) this.jumpBufferT = .13; else this.jumpBufferT = Math.max(0, this.jumpBufferT - dt);
    if (this.wallRun && this.jumpBufferT > 0) {
      this.vel.y = 12.5; this.vel.x += this.wallRun.side * 11; this.wallRun = null; this.grounded = false;
      this.jumpBufferT = 0; this.audio.sfx('jump'); this.effects.dust(this.pos, 4);
    } else if (this.jumpBufferT > 0 && (this.grounded || this.time - this.lastGroundT < .11)) {
      this.vel.y = 16.5; this.grounded = false; this.jumpBufferT = 0; this.audio.sfx('jump');
      this.effects.dust(this.pos, 5);
    }
    // dig / trick
    if (this.edge('KeyZ')) {
      if (!this.grounded && this.trickCD <= 0) { this.trickCD = .6; this.score += 100; this.audio.sfx('power'); this.showMsg('TRICK +100', 800); }
      else if (this.grounded) this.tryDig();
    }
    // horizontal accel
    const accel = this.grounded ? 55 : 26;
    if (moveDir.lengthSq() > 0) {
      this.vel.x += moveDir.x * accel * dt; this.vel.z += moveDir.z * accel * dt;
      const h = Math.hypot(this.vel.x, this.vel.z);
      if (h > maxSpeed) { const k = maxSpeed / h; if (this.grounded || this.spin) { this.vel.x *= k; this.vel.z *= k; } }
      this.facing = angleLerp(this.facing, Math.atan2(this.vel.x, this.vel.z), Math.min(1, dt * 10));
    } else if (this.grounded && !this.spin) {
      const dec = Math.pow(this.boarding ? .35 : .02, dt);
      this.vel.x *= dec; this.vel.z *= dec;
    }
    // slope momentum (grounded)
    if (this.grounded && !this.spin) {
      const dir = moveDir.lengthSq() > 0 ? moveDir : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
      const ahead = S.ground(this.pos.x + dir.x * 2.2, this.pos.z + dir.z * 2.2);
      const behind = S.ground(this.pos.x - dir.x * 2.2, this.pos.z - dir.z * 2.2);
      const slope = (behind - ahead) / 4.4; // positive = downhill ahead
      this.vel.x += dir.x * slope * (this.boarding ? 26 : 15) * dt;
      this.vel.z += dir.z * slope * (this.boarding ? 26 : 15) * dt;
    }
    if (!this.grounded && !this.spin && !this.homing) { this.vel.x *= (1 - .04 * dt); this.vel.z *= (1 - .04 * dt); }
    // gravity / glide
    const gliding = !this.grounded && this.keys.has('Space') && this.stageDef.type === 'TREASURE';
    if (this.wallRun) {
      this.vel.y = Math.max(this.vel.y - 32 * .12 * dt, -2.5);
      this.pos.x = this.wallRun.wall.x + this.wallRun.side * (this.wallRun.wall.w / 2 + .9);
    } else if (gliding) {
      this.vel.y = Math.max(this.vel.y - 32 * dt, -3.2);
    } else {
      this.vel.y = Math.max(this.vel.y - 32 * dt, -46);
    }
    // integrate
    const prevY = this.pos.y;
    this.pos.addScaledVector(this.vel, dt);
    this.checkGround(prevY);
    this.checkRailSnap();
    this.checkLoopEnter();
    this.checkWallRun();
    this.syncHero(dt);
    this.postMove(dt);
  }
  checkGround(prevY) {
    const S = this.stage;
    let gy = S.ground(this.pos.x, this.pos.z);
    let plat = null;
    for (const p of S.platforms) {
      if (!p.alive) continue;
      if (Math.abs(this.pos.x - p.cx) < p.w / 2 + .3 && Math.abs(this.pos.z - p.cz) < p.d / 2 + .3 && prevY >= p.top - .4 && this.pos.y <= p.top + .2 && this.vel.y <= 0) {
        if (p.top > gy) { gy = p.top; plat = p; }
      }
    }
    if (this.pos.y <= gy && this.vel.y <= 0) {
      const impact = -this.vel.y;
      if (!this.grounded && impact > 12) {
        this.effects.dust(this.pos, Math.min(14, 4 + impact * .4)); this.shake = Math.max(this.shake, .18);
        this.squashT = .22; this.audio.sfx('land');
      }
      this.pos.y = gy; this.vel.y = 0;
      if (!this.grounded && this.spin) this.spin = false;
      this.grounded = true; this.standingPlatform = plat; this.lastGroundT = this.time;
    } else if (this.pos.y > gy + .05) { this.grounded = false; if (!plat) this.standingPlatform = null; }
    if (this.standingPlatform?.type === 'bridge' && this.grounded) {
      this.standingPlatform.collapseT += 1 / 60;
      if (this.standingPlatform.collapseT > 1.1 && this.standingPlatform.alive) {
        this.standingPlatform.alive = false; this.standingPlatform.collapseT = 0; this.standingPlatform.respawnT = 4;
        this.audio.sfx('hit'); this.showMsg('BRIDGE COLLAPSED!', 1200);
      }
    }
    // Death only from real pits (ground function returns -30 in volcano/orbital)
    // or falling far below the local surface — never from legitimately low terrain
    // (e.g. the jungle downhill reaches y ≈ -83).
    if ((gy <= -20 && (S.def.id === 'volcano' || S.def.id === 'orbital')) || this.pos.y < gy - 12) this.loseLife();
  }
  checkRailSnap() {
    if (this.grounded || this.grinding) return;
    let best = null, bestT = 0, bestD = 1.7;
    for (const r of this.stage.rails) {
      for (let i = 0; i <= 20; i++) {
        const t = i / 20, p = r.curve.getPointAt(t);
        const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
        if (d < bestD && Math.abs(p.y - this.pos.y) < 1.6) { bestD = d; best = r; bestT = t; }
      }
    }
    if (best) {
      this.grinding = { rail: best, t: bestT };
      const tan = best.curve.getTangentAt(bestT);
      const sp = Math.max(13, Math.hypot(this.vel.x, this.vel.z));
      this.vel.set(tan.x * sp, 0, tan.z * sp);
      this.grounded = false; this.audio.sfx('grind');
    }
  }
  updateGrind(dt) {
    const g = this.grinding, r = g.rail;
    const speed = Math.max(13, Math.hypot(this.vel.x, this.vel.z));
    g.t += (speed * dt) / r.length;
    if (this.edge('Space')) {
      const tan = r.curve.getTangentAt(clamp(g.t, 0, 1));
      this.vel.set(tan.x * speed, 11, tan.z * speed); this.grinding = null; this.grounded = false; this.audio.sfx('jump'); return;
    }
    // rail switching at ends / junctions
    const inp = this.inputVec;
    if ((Math.abs(inp.x) > .5)) {
      for (const other of this.stage.rails) {
        if (other === r) continue;
        const ends = [other.curve.getPointAt(0), other.curve.getPointAt(1)];
        for (let ei = 0; ei < 2; ei++) {
          if (this.pos.distanceTo(ends[ei]) < 4.5) { this.grinding = { rail: other, t: ei === 0 ? 0 : 1 }; this.audio.sfx('grind'); return; }
        }
      }
    }
    if (g.t >= 1 || g.t <= 0) {
      const tan = r.curve.getTangentAt(clamp(g.t, 0, 1));
      this.vel.set(tan.x * speed, 3, tan.z * speed); this.grinding = null; this.grounded = false; return;
    }
    const p = r.curve.getPointAt(g.t), tan = r.curve.getTangentAt(g.t);
    this.pos.set(p.x, p.y + .15, p.z); this.vel.set(tan.x * speed, 0, tan.z * speed);
    this.facing = angleLerp(this.facing, Math.atan2(tan.x, tan.z), Math.min(1, dt * 12));
    if (Math.random() < .6) this.effects.sparks(new THREE.Vector3(p.x, p.y, p.z), tan);
    if (Math.random() < .15) this.audio.sfx('grind');
  }
  checkLoopEnter() {
    if (this.grinding || this.loop || !this.grounded && this.vel.y > 2) return;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    for (const lp of this.stage.loops) {
      if (lp.done) continue;
      if (Math.hypot(this.pos.x - lp.x, this.pos.z - lp.z) < lp.r + 1.5 && sp > 15 && Math.abs(this.vel.z) > 8) {
        this.loop = { lp, a: 0, speed: sp }; lp.done = true; this.grounded = false;
        this.audio.sfx('power'); this.showMsg('LOOP!', 900);
      }
    }
  }
  updateLoop(dt) {
    const L = this.loop;
    L.a += (L.speed * dt) / L.lp.r;
    const a = L.a;
    this.pos.set(L.lp.x, L.lp.cy - L.lp.r * Math.cos(a), L.lp.z - L.lp.r * Math.sin(a));
    this.vel.set(0, L.speed * Math.sin(a), -L.speed * Math.cos(a));
    this.facing = Math.PI;
    if (Math.random() < .4) this.effects.dust(this.pos, 1);
    if (a >= Math.PI * 2) { this.loop = null; this.vel.set(0, 0, -L.speed); this.grounded = false; this.effects.shockwave(this.pos.clone(), 0xffe66d, 3, .4); }
  }
  checkWallRun() {
    if (this.grounded || this.grinding || this.loop) { if (!this.grounded) this.wallRun = null; return; }
    if (Math.hypot(this.vel.x, this.vel.z) < 10) { this.wallRun = null; return; }
    for (const w of this.stage.walls) {
      if (Math.abs(this.pos.z - w.z) < w.d / 2 && this.pos.y > w.y0 && this.pos.y < w.y0 + w.h) {
        const side = this.pos.x < w.x ? -1 : 1;
        if (Math.abs(Math.abs(this.pos.x - w.x) - w.w / 2) < 1.3) {
          this.wallRun = { wall: w, side }; return;
        }
      }
    }
    this.wallRun = null;
  }
  tryHoming() {
    let best = null, bd = 22, kind = null;
    for (const e of this.stage.enemies) if (e.alive) {
      const d = this.pos.distanceTo(e.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)));
      if (d < bd) { bd = d; best = e; kind = 'enemy'; }
    }
    if (!best) for (const r of this.stage.rings) if (!r.taken) {
      const d = this.pos.distanceTo(new THREE.Vector3(r.x, r.y, r.z));
      if (d < 14) { bd = d; best = r; kind = 'ring'; }
    }
    if (!best) { this.spin = true; this.audio.sfx('spin'); return; }
    this.homing = { target: best, kind, t: 0, dur: clamp(bd / 30, .12, .6), from: this.pos.clone(), spin: true };
    this.audio.sfx('homing');
  }
  updateHoming(dt) {
    const H = this.homing; H.t += dt;
    const end = H.kind === 'enemy' ? H.target.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)) : new THREE.Vector3(H.target.x, H.target.y, H.target.z);
    const k = Math.min(1, H.t / H.dur);
    this.pos.lerpVectors(H.from, end, k);
    this.pos.y += Math.sin(k * Math.PI) * 1.2;
    this.vel.copy(end.clone().sub(H.from)).normalize().multiplyScalar(30);
    this.facing = Math.atan2(this.vel.x, this.vel.z);
    if (k >= 1) {
      if (H.kind === 'enemy' && H.target.alive) this.destroyEnemy(H.target);
      if (H.kind === 'ring' && !H.target.taken) { H.target.taken = true; H.target.mesh.removeFromParent(); this.addRing(); }
      this.homing = null; this.spin = false; this.grounded = false;
      // chain
      let next = null, nd = 11;
      for (const e of this.stage.enemies) if (e.alive && this.pos.distanceTo(e.mesh.position) < nd) { nd = this.pos.distanceTo(e.mesh.position); next = e; }
      if (next && this.stage.enemies.filter(e => e.alive).length) { this.homing = { target: next, kind: 'enemy', t: 0, dur: .18, from: this.pos.clone() }; this.audio.sfx('homing'); }
    }
  }
  tryDig() {
    for (const d of this.stage.digSpots) {
      if (!d.dug && Math.hypot(this.pos.x - d.x, this.pos.z - d.z) < 2.6) {
        d.dug = true; this.audio.sfx('dig');
        this.effects.burst(new THREE.Vector3(d.x, d.y + 1, d.z), 0xc9a86a, 16, 5, .7, 1.6, 9);
        for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; this.stage.rings.push({ mesh: null, x: d.x + Math.cos(a) * 1.5, y: d.y + 1.2, z: d.z + Math.sin(a) * 1.5, taken: false, respawn: 0, _dig: true }); }
        // materialize dig rings as meshes
        for (const r of this.stage.rings.slice(-4)) {
          const m = new THREE.Mesh(new THREE.TorusGeometry(.55, .14, 10, 22), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffaa00, emissiveIntensity: .6, metalness: .9, roughness: .3 }));
          m.position.set(r.x, r.y, r.z); this.stage.group.add(m); r.mesh = m;
        }
        this.score += 300; this.showMsg('TREASURE FOUND +300', 1400); return;
      }
    }
    this.digTimer = .3; this.audio.sfx('dig'); this.effects.dust(this.pos, 4);
  }
  syncHero(dt) {
    const h = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && h > 1) this.runPhase += dt * (4 + h * .55);
    this.hero.root.position.copy(this.pos);
    this.hero.root.rotation.y = this.facing;
    if (this.grounded && !this.loop && !this.grinding) {
      const e = 1.1, S = this.stage;
      const gx = (S.ground(this.pos.x + e, this.pos.z) - S.ground(this.pos.x - e, this.pos.z)) / (2 * e);
      const gz = (S.ground(this.pos.x, this.pos.z + e) - S.ground(this.pos.x, this.pos.z - e)) / (2 * e);
      this.hero.root.rotation.x = lerp(this.hero.root.rotation.x, -Math.atan(gz) * .7, Math.min(1, dt * 10));
      this.hero.root.rotation.z = lerp(this.hero.root.rotation.z, Math.atan(gx) * .7, Math.min(1, dt * 10));
    } else { this.hero.root.rotation.x *= .85; this.hero.root.rotation.z *= .85; }
    this.squashT = Math.max(0, this.squashT - dt);
    if (this.grounded && h > 4 && !this.spin && !this.grinding) {
      this._stepAcc = (this._stepAcc || 0) + h * dt;
      if (this._stepAcc > 3.2) { this._stepAcc = 0; this.audio.footstep(this.stageDef.id); }
    }
    const gliding = !this.grounded && this.keys.has('Space') && this.stageDef.type === 'TREASURE';
    const accel = clamp((h - this.prevSpeed) / Math.max(dt, .001), -40, 40); this.prevSpeed = h;
    animateHero(this.hero, {
      speed: h, grounded: this.grounded, spin: this.spin || !!this.homing || !!this.loop,
      charge: this.charging ? this.charge : 0, board: this.boarding, glide: gliding,
      homing: !!this.homing, time: this.time, runPhase: this.runPhase,
      vy: this.vel.y, accel: this.grounded ? accel : 0, squash: this.squashT > 0 ? -1 : 0,
      hurt: this.invuln > 1.4, boardTilt: this.inputVec.x,
    }, dt);
    if (this.blobShadow) {
      const gy = this.stage.ground(this.pos.x, this.pos.z);
      const alt = clamp(this.pos.y - gy, 0, 14);
      this.blobShadow.visible = alt < 14;
      this.blobShadow.position.set(this.pos.x, gy + .06, this.pos.z);
      this.blobShadow.scale.setScalar(clamp(1.15 - alt * .05, .4, 1.15));
      this.blobShadow.material.opacity = clamp(.4 - alt * .02, .08, .4);
    }
    if (this.invuln > 0) this.hero.root.visible = Math.sin(this.time * 20) > -0.3; else this.hero.root.visible = true;
  }
  postMove(dt) {
    const S = this.stage;
    // springs
    for (const s of S.springs) {
      if (s.cooldown <= 0 && Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < 1.3 && Math.abs(this.pos.y - s.y) < 2) {
        s.cooldown = .5; this.audio.sfx('spring');
        if (s.dir === 'up') { this.vel.y = s.power; this.grounded = false; }
        else { const d = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)); this.vel.set(d.x * s.power * 1.25, 9, d.z * s.power * 1.25); this.grounded = false; }
        this.effects.shockwave(new THREE.Vector3(s.x, s.y, s.z), 0xffe66d, 2.5, .35);
      }
    }
    // rings — magnet: nearby rings fly to the player so runs feel rewarding
    for (const r of S.rings) {
      if (r.taken) { r.respawn += dt; if (r.respawn > 10 && r.mesh) { r.taken = false; r.respawn = 0; S.group.add(r.mesh); } continue; }
      if (!r.mesh) continue;
      const hd = Math.hypot(this.pos.x - r.x, this.pos.z - r.z);
      const vd = Math.abs(this.pos.y + 1 - r.y);
      if (hd < 3.4 && vd < 2.6) {
        const k = Math.min(1, dt * 9);
        r.x += (this.pos.x - r.x) * k; r.y += (this.pos.y + 1 - r.y) * k; r.z += (this.pos.z - r.z) * k;
        r.mesh.position.set(r.x, r.y, r.z);
      }
      if (hd < 1.5 && vd < 2.2) {
        r.taken = true; r.mesh.removeFromParent(); this.addRing();
        this.effects.burst(new THREE.Vector3(r.x, r.y, r.z), 0xffe66d, 5, 3, .4, 1.1, 0);
      }
    }
    // enemies
    for (const e of S.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(this.pos.x - e.mesh.position.x, this.pos.z - e.mesh.position.z) < 1.3 && Math.abs(this.pos.y + 1 - e.mesh.position.y) < 1.8) {
        if (this.spin || this.homing || this.loop) this.destroyEnemy(e);
        else this.hurt();
      }
    }
    // checkpoints
    S.checkpoints.forEach((cp, i) => {
      if (!cp.active && this.pos.z <= cp.z && Math.abs(this.pos.x - cp.x) < 7) {
        cp.active = true; this.checkpointIdx = i; this.score += 200;
        this.audio.sfx('checkpoint'); this.showMsg('CHECKPOINT!', 1200);
        cp.flag.material.color.set(0xffe66d); this.updateHUD();
      }
    });
    // emerald
    if (S.emerald && !S.emeraldCollected && this.pos.distanceTo(S.emerald.position) < 3) {
      S.emeraldCollected = true; this.score += 5000; this.audio.sfx('goal');
      this.effects.burst(S.emerald.position, 0x22ff88, 30, 8, 1, 1.8, 2);
      this.showMsg('CHAOS EMERALD GET! +5000', 2600); S.emerald.removeFromParent();
    }
    for (const d of S.destructibles) {
      if (!d.alive) continue;
      if (Math.hypot(this.pos.x - d.x, this.pos.z - d.z) < 1.4 && Math.abs(this.pos.y + .6 - d.y) < 1.6) {
        if (this.spin || this.homing || this.loop) {
          d.alive = false; d.mesh.removeFromParent(); this.score += 150;
          this.effects.burst(new THREE.Vector3(d.x, d.y + .8, d.z), 0xc9a86a, 16, 6, .6, 1.5, 9);
          this.audio.sfx('explode'); this.showMsg('SMASH +150', 800);
        } else if (this.invuln <= 0) this.hurt();
      }
    }
    for (const c of S.traffic) {
      if (!c.alive) continue;
      if (Math.hypot(this.pos.x - c.x, this.pos.z - c.z) < 1.8 && Math.abs(this.pos.y - this.stage.ground(c.x, c.z)) < 2) {
        if (this.spin || this.homing) {
          c.alive = false; c.mesh.removeFromParent(); this.score += 250;
          this.effects.burst(c.mesh.position.clone(), 0xff8844, 24, 8, .7, 1.8, 8);
          this.audio.sfx('explode'); this.showMsg('WRECKED! +250', 1000);
        } else this.hurt();
      }
    }
    // bridges respawn
    for (const p of S.platforms) if (!p.alive && p.type === 'bridge') {
      p.respawnT -= dt; if (p.respawnT <= 0) { p.alive = true; p.collapseT = 0; p.mesh.position.y = (p.top + S.ground(p.cx, p.cz)) / 2; }
    }
    // loop reset
    for (const lp of S.loops) if (lp.done && Math.hypot(this.pos.x - lp.x, this.pos.z - lp.z) > lp.r + 5) lp.done = false;
    // goal: reaching it always finishes — no boss, timing, or other requirements
    if (this.pos.z <= S.goalZ + 6) this.finish();
    // speed dust / streaks
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && sp > 12 && Math.random() < .5) this.effects.dust(this.pos, 1);
    if (sp > 20) this.effects.spawnStreaks(this.camera.position, new THREE.Vector3(this.vel.x, 0, this.vel.z).normalize(), sp);
  }

  // ---------------- mech mode ----------------
  updateMech(dt) {
    const S = this.stage, inp = this.inputVec;
    this.invuln = Math.max(0, this.invuln - dt);
    const fwd = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    const right = new THREE.Vector3(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw));
    const moveDir = new THREE.Vector3().addScaledVector(fwd, inp.y).addScaledVector(right, inp.x);
    if (moveDir.lengthSq() > 0) moveDir.normalize();
    if (this.edge('KeyC')) this.hover = !this.hover;
    if (this.edge('Space') && !this.hover && !(this.mechJump > 0)) { this.mechJump = 15; this.audio.sfx('jump'); }
    const maxSpeed = this.keys.has('ShiftLeft') ? 34 : 24;
    if (moveDir.lengthSq() > 0) {
      this.vel.x += moveDir.x * 60 * dt; this.vel.z += moveDir.z * 60 * dt;
      const h = Math.hypot(this.vel.x, this.vel.z);
      if (h > maxSpeed) { this.vel.x *= maxSpeed / h; this.vel.z *= maxSpeed / h; }
      this.facing = angleLerp(this.facing, Math.atan2(this.vel.x, this.vel.z), Math.min(1, dt * 6));
    } else { this.vel.x *= Math.pow(.05, dt); this.vel.z *= Math.pow(.05, dt); }
    if (this.edge('KeyX')) this.fireMissiles();
    const targetY = this.hover ? S.ground(this.pos.x, this.pos.z) + 3.2 : S.ground(this.pos.x, this.pos.z);
    this.pos.addScaledVector(this.vel, dt);
    if (this.mechJump > 0) {
      this.pos.y += this.mechJump * dt; this.mechJump -= 32 * dt;
      const gy2 = S.ground(this.pos.x, this.pos.z);
      if (this.pos.y <= gy2) { this.pos.y = gy2; this.mechJump = 0; }
    } else {
      this.pos.y = lerp(this.pos.y, targetY, Math.min(1, dt * 6));
    }
    this.pos.x = clamp(this.pos.x, -22, 22);
    if (S.ground(this.pos.x, this.pos.z) <= -20) this.loseLife(); // fell into a pit
    this.mech.root.position.copy(this.pos); this.mech.root.rotation.y = this.facing;
    const h = Math.hypot(this.vel.x, this.vel.z);
    this.mech.legL.hip.rotation.x = Math.sin(this.time * (4 + h * .4)) * .5 * Math.min(1, h / 8);
    this.mech.legR.hip.rotation.x = -Math.sin(this.time * (4 + h * .4)) * .5 * Math.min(1, h / 8);
    this.mech.armL.sh.rotation.x = Math.sin(this.time * 2) * .1; this.mech.armR.sh.rotation.x = -Math.sin(this.time * 2) * .1;
    this.hero.root.visible = false;
    if (h > 10 && Math.random() < .3) this.effects.dust(this.pos, 1);
    // mech pickups / enemies proximity handled in postMove-like checks
    for (const r of S.rings) if (!r.taken && r.mesh && Math.hypot(this.pos.x - r.x, this.pos.z - r.z) < 3 && Math.abs(this.pos.y + 1 - r.y) < 3.2) { r.taken = true; r.mesh.removeFromParent(); this.addRing(); }
    for (const e of S.enemies) if (e.alive && Math.hypot(this.pos.x - e.mesh.position.x, this.pos.z - e.mesh.position.z) < 2.4 && Math.abs(this.pos.y - e.mesh.position.y) < 4) this.hurt();
    S.checkpoints.forEach((cp, i) => { if (!cp.active && this.pos.z <= cp.z && Math.abs(this.pos.x - cp.x) < 8) { cp.active = true; this.checkpointIdx = i; this.score += 200; this.audio.sfx('checkpoint'); this.showMsg('CHECKPOINT!', 1200); } });
    if (this.pos.z <= S.goalZ + 6) this.finish();
    if (!this.bossSpawned && this.pos.z < S.bossZone) this.spawnBoss();
    this.vel.y = 0;
  }
  fireMissiles() {
    const targets = this.stage.enemies.filter(e => e.alive && this.pos.distanceTo(e.mesh.position) < 60).slice(0, 4);
    if (this.boss && this.boss.alive && this.pos.distanceTo(this.boss.root.position) < 60) targets.unshift(this.boss);
    if (!targets.length) {
      // Dumb-fire straight ahead so the cannons always respond, even with no lock
      const dir = new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
      for (const off of [-1.2, 1.2]) {
        const far = this.pos.clone().addScaledVector(dir, 55).add(new THREE.Vector3(off, 3, 0));
        this.spawnProjectile({ mesh: { position: far } }, true, 8);
      }
      this.audio.sfx('missile'); this.shake = Math.max(this.shake, .15);
      return;
    }
    for (const t of targets) this.spawnProjectile(t, true, 8);
    this.audio.sfx('missile'); this.shake = Math.max(this.shake, .2);
    this.cb.onLock?.(targets.length);
  }
  spawnProjectile(target, friendly, dmg = 8) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1, 8), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffaa00, emissiveIntensity: 1.2 }));
    body.rotation.x = Math.PI / 2; g.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.14, .4, 8), new THREE.MeshBasicMaterial({ color: 0xff5522 }));
    tip.rotation.x = Math.PI / 2; tip.position.z = .7; g.add(tip);
    const from = this.pos.clone().add(new THREE.Vector3(0, 3.5, 0));
    g.position.copy(from); this.scene.add(g);
    this.projectiles.push({ mesh: g, target, friendly, dmg, t: 0, life: 4, vel: new THREE.Vector3(), trailT: 0 });
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.t += dt; p.life -= dt;
      if (p.friendly === 'droppedRing') {
        p.mesh.position.addScaledVector(p.vel, dt); p.vel.y -= 22 * dt;
        if (p.mesh.position.y < this.stage.ground(p.mesh.position.x, p.mesh.position.z) + .6) { p.mesh.position.y = this.stage.ground(p.mesh.position.x, p.mesh.position.z) + .6; p.vel.set(0, 0, 0); }
        p.mesh.rotation.y += dt * 3;
        if (this.pos.distanceTo(p.mesh.position) < 1.6 && p.vel.lengthSq() === 0) { this.scene.remove(p.mesh); this.projectiles.splice(i, 1); this.addRing(); continue; }
        if (p.life <= 0) { this.scene.remove(p.mesh); this.projectiles.splice(i, 1); }
        continue;
      }
      const targetPos = p.bossShot ? this.pos.clone().add(new THREE.Vector3(0, 1, 0)) : p.target?.mesh ? p.target.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)) : p.target?.root ? p.target.root.position.clone().add(new THREE.Vector3(0, 3.5, 0)) : null;
      if (!targetPos || p.life <= 0) { this.scene.remove(p.mesh); this.projectiles.splice(i, 1); continue; }
      const desired = targetPos.clone().sub(p.mesh.position).normalize().multiplyScalar(38);
      p.vel.lerp(desired, Math.min(1, dt * 5));
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.lookAt(p.mesh.position.clone().add(p.vel));
      p.trailT -= dt; if (p.trailT <= 0) { p.trailT = .03; this.effects.spawn(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 0, 0, 0, p.friendly ? 0xffcc44 : 0xff4444, .3, 1.4, 0); }
      if (p.mesh.position.distanceTo(targetPos) < 1.6) {
        this.audio.sfx('explode'); this.effects.burst(p.mesh.position, p.friendly ? 0xffcc44 : 0xff4444, 16, 7, .6, 1.5, 8);
        if (p.friendly) {
          if (p.target === this.boss && this.boss.alive) { this.boss.hp -= p.dmg; this.cb.onBossHP?.(this.boss.hp / this.boss.maxHP); this.shake = Math.max(this.shake, .3); if (this.boss.hp <= 0) this.defeatBoss(); }
          else if (p.target.alive) this.destroyEnemy(p.target);
        } else { this.mechHP -= p.dmg; this.audio.sfx('hit'); this.shake = .4; this.updateHUD(); if (this.mechHP <= 0) this.loseLife(); }
        this.scene.remove(p.mesh); this.projectiles.splice(i, 1);
      }
    }
  }

  // ---------------- boss ----------------
  spawnBoss() {
    this.bossSpawned = true;
    this.boss = buildMech(1.9, 0x8a1f3d, 0xff2d55);
    this.boss.root.position.set(0, 4, this.stage.goalZ + 18);
    this.scene.add(this.boss.root);
    this.boss.hp = 100; this.boss.maxHP = 100; this.boss.alive = true; this.boss.atkT = 1.5; this.boss.phase = 0;
    this.showMsg('⚠ VOID TITAN ⚠', 3000); this.audio.sfx('power'); this.cb.onBossStart?.('VOID TITAN');
  }
  defeatBoss() {
    this.boss.alive = false; this.bossDefeated = true;
    this.effects.burst(this.boss.root.position, 0xff8844, 60, 12, 1.2, 2.4, 6);
    this.effects.shockwave(this.boss.root.position, 0xffcc44, 12, .8);
    this.audio.sfx('explode'); this.shake = 1; this.score += 10000;
    this.showMsg('VOID TITAN DEFEATED! +10000', 3000); this.cb.onBossEnd?.();
    this.scene.remove(this.boss.root); this.boss = null;
  }
  updateBoss(dt) {
    if (!this.boss || !this.boss.alive) return;
    const B = this.boss, t = this.time;
    B.root.position.x = Math.sin(t * .5) * 10;
    B.root.position.y = 4 + Math.sin(t * 1.3) * 1.2;
    B.root.position.z = this.stage.goalZ + 18 + Math.sin(t * .3) * 4;
    B.root.rotation.y = Math.PI;
    B.armL.sh.rotation.x = Math.sin(t * 2) * .4; B.armR.sh.rotation.x = -Math.sin(t * 2) * .4;
    B.atkT -= dt;
    if (B.atkT <= 0) {
      B.atkT = B.hp < 50 ? 1.1 : 1.8;
      // volley: 3 homing projectiles at player (reuse projectile system, target = pseudo player)
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff2d55, emissive: 0xff0044, emissiveIntensity: 2 }));
        g.add(body); g.position.copy(B.root.position).add(new THREE.Vector3((i - 1) * 2, 0, 2));
        this.scene.add(g);
        this.projectiles.push({ mesh: g, target: { _player: true }, friendly: false, dmg: 10, t: 0, life: 5, vel: new THREE.Vector3(0, 0, 1), trailT: 0, bossShot: true });
      }
      this.audio.sfx('missile');
    }
  }

  // ---------------- rival AI ----------------
  updateRival(dt) {
    if (!this.rival) {
      this.rival = buildHero('onyx'); this.rival.root.position.set(0, this.stage.ground(0, 4), 4);
      this.scene.add(this.rival.root); this.rival.z = 4; this.rival.speed = 17;
    }
    const R = this.rival;
    R.speed = 16 + Math.sin(this.time * .4) * 2.5;
    R.z -= R.speed * dt;
    const x = Math.sin(this.time * .5) * 6;
    R.root.position.set(x, this.stage.ground(x, R.z), R.z);
    R.root.rotation.y = Math.PI;
    animateHero(R, { speed: R.speed, grounded: true, time: this.time, runPhase: this.time * 14 }, dt);
    if (R.z <= this.stage.goalZ && !this.rivalDone) { this.rivalDone = true; this.showMsg('ONYX FINISHED!', 1600); }
  }

  // ---------------- camera ----------------
  updateCamera(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 7) {
      const targetYaw = Math.atan2(this.vel.x, this.vel.z); // forward = (sin,cos) of camYaw
      this.camYaw = angleLerp(this.camYaw, targetYaw, Math.min(1, dt * 2.2));
    }
    const dist = this.isMech ? 13 : lerp(8.5, 12.5, clamp(sp / 36, 0, 1));
    const height = this.isMech ? 5 : lerp(3.2, 4.4, clamp(sp / 36, 0, 1));
    const desired = new THREE.Vector3(
      this.pos.x - Math.sin(this.camYaw) * dist,
      this.pos.y + height,
      this.pos.z - Math.cos(this.camYaw) * dist
    );
    // keep camera above ground
    desired.y = Math.max(desired.y, this.stage.ground(desired.x, desired.z) + 1.2);
    const k = 1 - Math.pow(.001, dt); // smooth
    this.camera.position.lerp(desired, this.isMech ? Math.min(1, dt * 4) : k);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - .5) * this.shake * .6;
      this.camera.position.y += (Math.random() - .5) * this.shake * .6;
      this.shake = Math.max(0, this.shake - dt * 2);
    }
    const look = new THREE.Vector3(
      this.pos.x + Math.sin(this.camYaw) * 4 + this.vel.x * .22,
      this.pos.y + 1.6,
      this.pos.z + Math.cos(this.camYaw) * 4 + this.vel.z * .22
    );
    this.camera.lookAt(look);
    if (sp > 18) {
      this.camera.position.x += Math.sin(this.time * 47) * .02 * (sp / 38);
      this.camera.position.y += Math.sin(this.time * 53 + 1) * .015 * (sp / 38);
    }
    const targetFov = 62 + clamp(sp / 38, 0, 1) * 24;
    this.camera.fov = lerp(this.camera.fov, targetFov, Math.min(1, dt * 4));
    this.camera.updateProjectionMatrix();
    if (this.skyMesh) this.skyMesh.position.copy(this.camera.position);
    if (this.sunSprite) this.sunSprite.position.set(this.camera.position.x + 120, this.camera.position.y + 130, this.camera.position.z - 350);
    if (this.clouds) for (const c of this.clouds) {
      c.position.x += dt * .6;
      if (c.position.z > this.pos.z + 30) c.position.z = this.pos.z - 320;
      if (c.position.x > 90) c.position.x = -90;
    }
  }

  // ---------------- HUD ----------------
  updateHUD() {
    this.cb.onHUD?.({
      rings: this.rings ?? 0, score: this.score ?? 0, time: this.elapsed ?? 0,
      speed: Math.hypot(this.vel?.x ?? 0, this.vel?.z ?? 0), lives: this.lives ?? 3,
      stage: this.stageDef, rank: this.previewRank(), mechHP: this.mechHP ?? 100,
      isMech: this.isMech, mode: this.isMech ? (this.hover ? 'HOVER' : 'MECH') : this.boarding ? 'BOARD' : this.grinding ? 'GRIND' : this.spin ? 'SPIN' : 'RUN',
      combo: this.combo ?? 0,
      radar: this.stage?.emerald && !this.stage.emeraldCollected ? this.pos.distanceTo(this.stage.emerald.position) : null,
    });
  }
  previewRank() {
    return 'S'; // no timing rules — every run earns top rank
  }
}
