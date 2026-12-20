import * as THREE from 'three';

export class Effects {
  constructor(scene, textures) {
    this.scene = scene; this.tex = textures;
    this.MAX = 2400;
    this.pos = new Float32Array(this.MAX * 3);
    this.col = new Float32Array(this.MAX * 3);
    this.size = new Float32Array(this.MAX);
    this.vel = new Float32Array(this.MAX * 3);
    this.life = new Float32Array(this.MAX);
    this.maxLife = new Float32Array(this.MAX);
    this.grav = new Float32Array(this.MAX);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: textures.glow } },
      vertexShader: `attribute float size; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*(240.0/max(1.0,-mv.z)); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; void main(){ vec4 t=texture2D(map, gl_PointCoord); gl_FragColor=vec4(vC,1.0)*t; if(gl_FragColor.a<0.02) discard; }`,
      vertexColors: true,
    });
    this.points = new THREE.Points(geo, mat); this.points.frustumCulled = false; scene.add(this.points);
    for (let i = 0; i < this.MAX; i++) this.pos[i * 3 + 1] = -999;
    // shockwaves
    this.rings = [];
    const ringGeo = new THREE.TorusGeometry(1, .06, 8, 40);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; scene.add(m); this.rings.push({ mesh: m, t: 0, dur: .5, max: 3 });
    }
    // speed streaks (stretched glowing quads)
    this.streaks = [];
    const sg = new THREE.BoxGeometry(.06, .06, 3);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; scene.add(m); this.streaks.push({ mesh: m, life: 0 });
    }
    this.streakTimer = 0;
  }
  spawn(x, y, z, vx, vy, vz, color, life = .6, size = 1.2, grav = 0) {
    const i = this.head; this.head = (this.head + 1) % this.MAX;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    const c = new THREE.Color(color); this.col.set([c.r, c.g, c.b], i * 3);
    this.life[i] = life; this.maxLife[i] = life; this.size[i] = size; this.grav[i] = grav;
  }
  burst(p, color, n = 14, speed = 6, life = .6, size = 1.4, grav = 8, up = 2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * speed;
      this.spawn(p.x, p.y, p.z, Math.cos(a) * r, Math.random() * up + 1, Math.sin(a) * r, color, life * (0.6 + Math.random() * .7), size * (0.6 + Math.random() * .8), grav);
    }
  }
  sparks(p, dir, n = 8) {
    for (let i = 0; i < n; i++) this.spawn(p.x, p.y, p.z, dir.x * (4 + Math.random() * 6) + (Math.random() - .5) * 3, Math.random() * 3 + 1, dir.z * (4 + Math.random() * 6) + (Math.random() - .5) * 3, 0xffc23f, .3 + Math.random() * .25, 1.1, 14);
  }
  dust(p, n = 6) {
    for (let i = 0; i < n; i++) this.spawn(p.x + (Math.random() - .5), p.y + .2, p.z + (Math.random() - .5), (Math.random() - .5) * 3, Math.random() * 1.5, (Math.random() - .5) * 3, 0xcbb59a, .7, 2.2, -1);
  }
  shockwave(p, color = 0xffffff, max = 4, dur = .5) {
    const r = this.rings.find(r => !r.mesh.visible); if (!r) return;
    r.mesh.visible = true; r.mesh.position.copy(p); r.mesh.material.color.set(color);
    r.mesh.rotation.set(Math.PI / 2, 0, 0); r.t = 0; r.dur = dur; r.max = max;
  }
  spawnStreaks(camPos, dir, speed) {
    this.streakTimer -= 1;
    if (this.streakTimer > 0 || speed < 16) return;
    this.streakTimer = 2;
    const s = this.streaks.find(s => s.life <= 0); if (!s) return;
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const off = side.multiplyScalar((Math.random() - .5) * 14);
    s.mesh.position.copy(camPos).add(off).add(new THREE.Vector3(0, (Math.random() - .5) * 5, 0)).addScaledVector(dir, -Math.random() * 10);
    s.mesh.lookAt(s.mesh.position.clone().add(dir)); s.mesh.visible = true; s.life = .28; s.mesh.material.opacity = Math.min(.8, speed / 45);
  }
  update(dt) {
    for (let i = 0; i < this.MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; this.size[i] = 0; continue; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] *= (1 - dt * .8);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.attributes.size.needsUpdate = true;
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.t += dt; const k = r.t / r.dur;
      if (k >= 1) { r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(0.3 + k * r.max); r.mesh.material.opacity = (1 - k) * .9;
    }
    for (const s of this.streaks) {
      if (s.life <= 0) continue; s.life -= dt;
      if (s.life <= 0) s.mesh.visible = false; else s.mesh.material.opacity *= .9;
    }
  }
}
