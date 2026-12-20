import * as THREE from 'three';

function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

export function makeTextures() {
  const T = {};
  T.asphalt = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2e333d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd(60,140)|0},${rnd(60,140)|0},${rnd(60,150)|0},.5)`; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
    g.strokeStyle = '#e8c84a'; g.lineWidth = 6; g.setLineDash([28, 22]); g.beginPath(); g.moveTo(w/2, 0); g.lineTo(w/2, h); g.stroke();
    g.setLineDash([]);
  }, [4, 24]);
  T.grass = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3f9e3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = Math.random() < .5 ? '#2f7d2b' : '#57c04d'; g.fillRect(rnd(0, w), rnd(0, h), 2, rnd(4, 9)); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,255,180,.7)'; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), 2, 0, 7); g.fill(); }
  }, [10, 30]);
  T.sand = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9b36a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = Math.random() < .5 ? '#c49f52' : '#eed08a'; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
    g.strokeStyle = 'rgba(150,110,50,.35)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(rnd(0, w), 0); g.bezierCurveTo(rnd(0, w), h*.3, rnd(0, w), h*.6, rnd(0, w), h); g.stroke(); }
  }, [10, 30]);
  T.metal = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6b7686'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = y % 64 ? '#75808f' : '#5d6775'; g.fillRect(0, y, w, 30); g.fillStyle = '#3c4450'; g.fillRect(0, y + 30, w, 2); }
    for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(4, 20), 1); }
  }, [3, 3]);
  T.windows = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1a2333'; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h - 12; y += 22) for (let x = 8; x < w - 12; x += 22) {
      const on = Math.random() < .55;
      g.fillStyle = on ? (Math.random() < .5 ? '#ffd97a' : '#9fe8ff') : '#0c1420';
      g.fillRect(x, y, 14, 14);
    }
  }, [2, 4]);
  T.stone = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9a8f7c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6f6552'; g.lineWidth = 3;
    for (let y = 0; y <= h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let y = 0; y < h; y += 42) for (let x = (y / 42 % 2) * 40; x < w; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 42); g.stroke(); }
    for (let i = 0; i < 800; i++) { g.fillStyle = 'rgba(60,50,35,.25)'; g.fillRect(rnd(0, w), rnd(0, h), 3, 3); }
  }, [3, 3]);
  T.lavaRock = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a2a26'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) { g.strokeStyle = Math.random() < .5 ? '#ff5a1e' : '#ffb13f'; g.lineWidth = rnd(3, 7); g.beginPath(); let x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); for (let s = 0; s < 5; s++) { x += rnd(-40, 40); y += rnd(-40, 40); g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 600; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(rnd(0, w), rnd(0, h), 3, 3); }
  }, [6, 18]);
  T.techFloor = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#232a3d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3fd0ff'; g.lineWidth = 2;
    g.strokeRect(8, 8, w - 16, h - 16); g.beginPath(); g.moveTo(w/2, 8); g.lineTo(w/2, h - 8); g.moveTo(8, h/2); g.lineTo(w - 8, h/2); g.stroke();
    for (let i = 0; i < 12; i++) { g.fillStyle = Math.random() < .5 ? '#3fd0ff' : '#ffe66d'; g.fillRect(rnd(10, w-20), rnd(10, h-20), 6, 6); }
  }, [4, 16]);
  T.earth = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#1e6fd9'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = Math.random() < .6 ? '#3fae5a' : '#c9b06a'; g.beginPath(); g.ellipse(rnd(0, w), rnd(20, h - 20), rnd(18, 55), rnd(10, 30), rnd(0, 3), 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(15, 45), rnd(4, 9), 0, 0, 7); g.fill(); }
  });
  T.cloud = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  // linear bump map (micro-surface detail for PBR materials)
  T.bump = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = rnd(60, 200) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(40,40,40,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(4, 14), 0, 7); g.stroke(); }
  }, [6, 6]);
  T.bump.colorSpace = THREE.NoColorSpace;
  T.billboard = canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a2a5a'); gr.addColorStop(1, '#123a7a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffe66d'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#ffe66d'; g.font = 'italic 900 72px Arial'; g.textAlign = 'center'; g.fillText('VELOCITY', w / 2, 105);
    g.fillStyle = '#7ee7ff'; g.font = '900 44px Arial'; g.fillText('FRONTIER', w / 2, 165);
    g.fillStyle = '#fff'; g.font = '20px Arial'; g.fillText('★ RACE · ROLL · RING ★', w / 2, 215);
  });
  T.neon = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#0d0620'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff2d95'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#ff2d95'; g.font = 'italic 900 44px Arial'; g.textAlign = 'center'; g.fillText('NEON', w / 2, 58);
    g.fillStyle = '#3fd0ff'; g.font = '900 30px Arial'; g.fillText('HIGHWAY', w / 2, 96);
  });
  T.crate = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#a8763a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6b4423'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.beginPath(); g.moveTo(6, 6); g.lineTo(w - 6, h - 6); g.moveTo(w - 6, 6); g.lineTo(6, h - 6); g.stroke();
    for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(80,50,20,.3)'; g.fillRect(rnd(0, w), rnd(0, h), 3, 1); }
  });
  T.glow = canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,230,120,.7)'); gr.addColorStop(1, 'rgba(255,200,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  return T;
}
