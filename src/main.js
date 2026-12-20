import { makeTextures } from './textures.js';
import { AudioEngine } from './audio.js';
import { Game } from './game.js';
import { STAGES } from './world.js';
import { HEROES } from './character.js';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('vf_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('vf_' + k, JSON.stringify(v)); } catch {} },
};
let progress = store.get('progress', { unlocked: 1, best: {}, hero: 'zephyr', quality: 'high', sound: true });
let heroKind = progress.hero || 'zephyr';

const textures = makeTextures();
const audio = new AudioEngine();
if (!progress.sound) audio.setMuted(true);

const game = new Game($('game'), textures, audio, {
  onStageStart: def => {
    $('ib-kicker').textContent = 'STAGE ' + (game.stageIdx + 1) + ' / ' + STAGES.length;
    $('ib-name').textContent = def.name; $('ib-type').textContent = def.type;
    const ib = $('intro-banner'); ib.classList.remove('hidden');
    setTimeout(() => ib.classList.add('hidden'), 2700);
    $('portrait').textContent = heroKind === 'zephyr' ? 'Z' : 'O';
    $('portrait').style.background = heroKind === 'zephyr' ? 'radial-gradient(circle at 35% 30%,#7ee7ff,#2f7fe0 55%,#1c4f9e)' : 'radial-gradient(circle at 35% 30%,#c9a0ff,#6a2fd0 55%,#1a1030)';
    $('menu').classList.add('hidden'); $('stages').classList.add('hidden'); $('pause').classList.add('hidden'); $('results').classList.add('hidden');
    $('hud').classList.remove('hidden');
    if ('ontouchstart' in window) $('touch-ui').classList.remove('hidden');
    $('hud-stage').textContent = def.name;
  },
  onHUD: h => {
    $('hud-rings').textContent = h.rings;
    $('hud-score').textContent = h.score.toLocaleString();
    $('hud-time').textContent = `${Math.floor(h.time / 60)}:${String(Math.floor(h.time % 60)).padStart(2, '0')}.${Math.floor((h.time % 1) * 10)}`;
    $('hud-rank').textContent = h.rank;
    $('hud-lives').textContent = h.lives;
    $('hud-mode').textContent = h.mode;
    $('speed-val').textContent = Math.round(h.speed * 3.6);
    document.querySelector('#speed-bar i').style.width = Math.min(100, h.speed / 38 * 100) + '%';
    $('hp-wrap').classList.toggle('hidden', !h.isMech);
    if (h.isMech) $('hp-bar').style.width = Math.max(0, h.mechHP) + '%';
    $('combo').classList.toggle('hidden', !(h.combo > 1));
    if (h.combo > 1) $('combo-val').textContent = 'x' + h.combo;
    const showRadar = h.radar !== null && h.radar !== undefined;
    $('radar').classList.toggle('hidden', !showRadar);
    if (showRadar) {
      const ang = Math.max(0, Math.min(1, 1 - h.radar / 120)) * 44;
      $('radar-dot').style.transform = `translate(${Math.cos(ang - 1) * 34}px, ${Math.sin(ang - 1) * 34}px)`;
      $('radar-txt').textContent = `EMERALD ${Math.round(h.radar)}m`;
    }
    $('hint').textContent = h.isMech ? 'X — fire missiles · SPACE — jump · C — hover · SHIFT — boost' : 'X — homing/spin · C — board · Z — dig/trick · SHIFT — boost';
  },
  onMsg: (txt, ms) => {
    const el = $('center-msg'); el.textContent = txt; el.style.opacity = 1;
    clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, ms || 1500);
  },
  onPause: () => $('pause').classList.remove('hidden'),
  onResume: () => $('pause').classList.add('hidden'),
  onResults: r => {
    $('hud').classList.add('hidden'); $('touch-ui').classList.add('hidden');
    $('res-title').textContent = r.raceWon === true ? '🏆 RACE WON!' : r.raceWon === false ? 'RIVAL WINS — STAGE CLEAR!' : 'STAGE CLEAR!';
    const rr = $('res-rank'); rr.textContent = r.rank; rr.classList.remove('pop'); void rr.offsetWidth; rr.classList.add('pop');
    $('res-time').textContent = `${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}.${Math.floor((r.time % 1) * 10)}`;
    $('res-rings').textContent = r.rings; $('res-score').textContent = r.score.toLocaleString(); $('res-enemies').textContent = r.enemies;
    $('btn-next').style.display = game.stageIdx < STAGES.length - 1 ? '' : 'none';
    $('results').classList.remove('hidden');
    const idx = game.stageIdx;
    if (progress.unlocked <= idx + 1) progress.unlocked = idx + 2;
    const prev = progress.best[idx];
    if (!prev || r.rank < prev.rank || r.score > prev.score) progress.best[idx] = { rank: r.rank, score: r.score, time: r.time };
    store.set('progress', progress);
  },
  onGameOver: () => { /* restart handled in game */ },
  onToggleMute: () => {
    progress.sound = !progress.sound; audio.setMuted(!progress.sound); store.set('progress', progress);
    $('s-name').textContent = progress.sound ? 'ON' : 'OFF';
  },
  onBossStart: name => { $('boss-wrap').classList.remove('hidden'); $('boss-name').textContent = name; $('boss-bar').style.width = '100%'; },
  onBossHP: f => $('boss-bar').style.width = Math.max(0, f * 100) + '%',
  onBossEnd: () => $('boss-wrap').classList.add('hidden'),
  onLock: n => { const el = $('lockon'); el.style.display = 'block'; setTimeout(() => el.style.display = 'none', 500); },
});
window.__vf = { game, audio, STAGES };
game.bindInput();
game.setQuality(progress.quality || 'high');
$('q-name').textContent = (progress.quality || 'high').toUpperCase();
$('s-name').textContent = progress.sound ? 'ON' : 'OFF';
$('hero-name').textContent = HEROES[heroKind].name;

function show(id) { for (const s of ['menu', 'stages', 'howto', 'garden', 'pause', 'results']) $(s).classList.toggle('hidden', s !== id); }
function hideAll() { for (const s of ['menu', 'stages', 'howto', 'garden', 'pause', 'results']) $(s).classList.add('hidden'); }

function renderStages() {
  const grid = $('stage-grid'); grid.innerHTML = '';
  STAGES.forEach((s, i) => {
    const locked = i >= progress.unlocked;
    const best = progress.best[i];
    const card = document.createElement('div');
    card.className = 'stage-card' + (locked ? ' locked' : '');
    card.innerHTML = `<div class="type">${locked ? '🔒 LOCKED' : s.type}</div><h3>${i + 1}. ${s.name}</h3><p>${s.desc}</p><div class="best">${best ? `BEST RANK ${best.rank} · ${best.score.toLocaleString()} pts` : 'Par ' + s.par + 's · Not cleared'}</div>`;
    if (!locked) card.onclick = () => { audio.init(); game.startStage(i, heroKind); };
    grid.appendChild(card);
  });
}
$('btn-play').onclick = () => { audio.init(); renderStages(); show('stages'); };
$('btn-hero').onclick = () => { heroKind = heroKind === 'zephyr' ? 'onyx' : 'zephyr'; progress.hero = heroKind; store.set('progress', progress); $('hero-name').textContent = HEROES[heroKind].name; audio.init(); audio.sfx('power'); };
$('btn-how').onclick = () => show('howto');
$('btn-garden').onclick = () => { show('garden'); drawChao(); };
$('btn-quality').onclick = () => {
  const order = ['low', 'medium', 'high', 'ultra']; const next = order[(order.indexOf(progress.quality) + 1) % 4];
  progress.quality = next; store.set('progress', progress); $('q-name').textContent = next.toUpperCase(); game.setQuality(next);
};
$('btn-sound').onclick = () => { audio.init(); progress.sound = !progress.sound; audio.setMuted(!progress.sound); store.set('progress', progress); $('s-name').textContent = progress.sound ? 'ON' : 'OFF'; };
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => show('menu'));
$('btn-resume').onclick = () => game.resume();
$('btn-restart').onclick = () => { hideAll(); $('hud').classList.remove('hidden'); game.startStage(game.stageIdx, heroKind); };
$('btn-quit').onclick = () => { hideAll(); $('hud').classList.add('hidden'); game.state = 'menu'; game.cleanupStage(); game.buildMenuBackdrop(); show('menu'); };
$('btn-next').onclick = () => game.startStage(Math.min(STAGES.length - 1, game.stageIdx + 1), heroKind);
$('btn-replay').onclick = () => game.startStage(game.stageIdx, heroKind);
$('btn-menu2').onclick = () => { renderStages(); show('stages'); $('hud').classList.add('hidden'); };

// Touch controls
const stick = $('stick');
let stickId = null;
stick.addEventListener('touchstart', e => { stickId = e.changedTouches[0].identifier; e.preventDefault(); }, { passive: false });
addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === stickId) {
    const r = stick.getBoundingClientRect();
    game.touchVec.x = clamp((t.clientX - r.left - 55) / 40, -1, 1);
    game.touchVec.y = clamp((t.clientY - r.top - 55) / 40, -1, 1);
    stick.querySelector('i').style.transform = `translate(${game.touchVec.x * 28}px, ${game.touchVec.y * 28}px)`;
  }
}, { passive: false });
addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === stickId) { stickId = null; game.touchVec = { x: 0, y: 0 }; stick.querySelector('i').style.transform = ''; } });
document.querySelectorAll('.tbtns button').forEach(b => {
  b.addEventListener('touchstart', e => {
    e.preventDefault(); const k = b.dataset.t === 'jump' ? 'Space' : b.dataset.t === 'homing' ? 'KeyX' : 'KeyC';
    game.keys.add(k); game.pressed.add(k);
  }, { passive: false });
  b.addEventListener('touchend', () => game.keys.delete(b.dataset.t === 'jump' ? 'Space' : b.dataset.t === 'homing' ? 'KeyX' : 'KeyC'));
});

// ---- Chao garden ----
let chao = store.get('chao', { hunger: 80, happy: 80, speed: 10, power: 10, age: 1, pop: 1, name: 'Pip' });
function drawChao() {
  const c = $('chao-canvas'), g = c.getContext('2d');
  g.clearRect(0, 0, 320, 240);
  g.fillStyle = '#5da244'; g.fillRect(0, 190, 320, 50);
  g.fillStyle = '#4a8a38'; for (let x = 0; x < 320; x += 24) g.fillRect(x, 190, 12, 50);
  const bob = Math.sin(Date.now() / 300) * 4;
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(160, 130 + bob, 52, 44, 0, 0, 7); g.fill();
  g.fillStyle = '#ffe66d'; g.beginPath(); g.ellipse(160, 158 + bob, 30, 20, 0, 0, 7); g.fill();
  g.fillStyle = '#222'; g.beginPath(); g.arc(140, 122 + bob, 6, 0, 7); g.arc(180, 122 + bob, 6, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(142, 120 + bob, 2, 0, 7); g.arc(182, 120 + bob, 2, 0, 7); g.fill();
  g.fillStyle = '#ff88aa'; g.beginPath(); g.ellipse(128, 140 + bob, 8, 5, 0, 0, 7); g.ellipse(192, 140 + bob, 8, 5, 0, 0, 7); g.fill();
  g.strokeStyle = '#333'; g.beginPath(); g.arc(160, 145 + bob, 10, .2, Math.PI - .2); g.stroke();
  g.fillStyle = '#2f9e44'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(160 + (i - 2) * 14, 88 + bob, 8, 16, (i - 2) * .35, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = 'bold 16px sans-serif'; g.textAlign = 'center'; g.fillText(chao.name + '  ·  age ' + chao.age, 160, 30);
  $('c-hunger').textContent = chao.hunger; $('c-happy').textContent = chao.happy;
  $('c-speed').textContent = chao.speed; $('c-power').textContent = chao.power;
  $('c-age').textContent = chao.age; $('c-pop').textContent = chao.pop;
}
document.querySelectorAll('[data-chao]').forEach(b => b.onclick = () => {
  const a = b.dataset.chao; audio.init();
  if (a === 'feed') { chao.hunger = Math.min(100, chao.hunger + 20); chao.happy += 5; $('chao-log').textContent = `${chao.name} munches happily. Mmm!`; audio.sfx('ring'); }
  if (a === 'play') { chao.happy = Math.min(100, chao.happy + 15); chao.hunger -= 8; chao.speed += 1; $('chao-log').textContent = `${chao.name} zooms around the garden! Speed +1`; audio.sfx('power'); }
  if (a === 'train') { chao.power += 2; chao.happy -= 4; chao.hunger -= 10; $('chao-log').textContent = `${chao.name} trains hard. Power +2`; audio.sfx('hit'); }
  if (a === 'breed') { if (chao.pop < 8) { chao.pop++; chao.age++; $('chao-log').textContent = `💞 A new chao hatched! Population: ${chao.pop}`; audio.sfx('goal'); } else $('chao-log').textContent = 'The garden is full!'; }
  if (a === 'race') { const win = chao.speed + chao.power > 28; $('chao-log').textContent = win ? `🏆 ${chao.name} WINS the garden race!` : `${chao.name} finishes 2nd — train more!`; audio.sfx(win ? 'goal' : 'hurt'); }
  chao.hunger = clamp(chao.hunger, 0, 100); chao.happy = clamp(chao.happy, 0, 100);
  store.set('chao', chao); drawChao();
});
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// main loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 12, (now - last) / 1000); last = now; // physics substeps absorb large frames
  game.update(dt);
  requestAnimationFrame(frame);
}
$('loading').style.display = 'none';
requestAnimationFrame(frame);
