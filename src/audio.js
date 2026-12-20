// Fully synthesized music + SFX â€” no audio files.
const midi = m => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; this.musicOn = false; this.step = 0; this.nextTime = 0; this.timer = null; this.theme = null; this.windGain = null; this.master = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.8; this.master.connect(this.ctx.destination);
    // SFX bus with generated-impulse reverb (environmental reflections)
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    const conv = this.ctx.createConvolver();
    const irLen = this.ctx.sampleRate * 1.8, ir = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.4); }
    conv.buffer = ir;
    const wet = this.ctx.createGain(); wet.gain.value = .28;
    this.sfxBus.connect(conv); conv.connect(wet); wet.connect(this.master);
    // wind noise loop
    const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // Grinding friction loop (gain driven by grind state)
    const gsrc = this.ctx.createBufferSource(); gsrc.buffer = buf; gsrc.loop = true;
    const gf = this.ctx.createBiquadFilter(); gf.type = 'bandpass'; gf.frequency.value = 4200; gf.Q.value = 1.4;
    this.grindGain = this.ctx.createGain(); this.grindGain.gain.value = 0;
    gsrc.connect(gf); gf.connect(this.grindGain); this.grindGain.connect(this.master); gsrc.start();
    this.intensity = 0;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = this.ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 600; filt.Q.value = 0.6;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0;
    src.connect(filt); filt.connect(this.windGain); this.windGain.connect(this.master); src.start();
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.8; }
  setWind(speedNorm) { if (this.windGain) this.windGain.gain.setTargetAtTime(Math.min(0.22, speedNorm * 0.22), this.ctx.currentTime, 0.1); }

  tone(freq, t, dur, type = 'sawtooth', vol = 0.2, slide = 0, dest) {
    if (!this.ctx) return; const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  setGrind(on) { if (this.grindGain) this.grindGain.gain.setTargetAtTime(on ? .14 : 0, this.ctx.currentTime, .05); }
  setIntensity(v) { this.intensity = v; }
  footstep(surface) {
    if (!this.ctx || this.muted) return; const t = this.ctx.currentTime;
    const freq = { city: 260, night: 260, jungle: 480, pyramid: 340, volcano: 220, orbital: 420 }[surface] || 320;
    this.noise(t, .07, .1, freq, 'lowpass');
    this.tone(freq * .6, t, .06, 'sine', .09, -60, this.sfxBus);
  }
  noise(t, dur, vol = 0.2, freq = 2000, type = 'highpass', dest) {
    if (!this.ctx) return; const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.master); s.start(t); s.stop(t + dur + 0.02);
  }
  // ---- SFX ----
  sfx(name) {
    if (!this.ctx || this.muted) return; const t = this.ctx.currentTime;
    // route this batch of SFX through the reverb bus by patching master temporarily is unsafe;
    // instead: explosion/hit/land get an explicit wet copy below.
    if (name === 'land') { this.noise(t, .12, .22, 300, 'lowpass', this.sfxBus); this.tone(90, t, .12, 'sine', .3, -40, this.sfxBus); return; }
    switch (name) {
      case 'ring': this.tone(1568, t, .09, 'sine', .25); this.tone(2093, t + .05, .18, 'sine', .22); break;
      case 'jump': this.tone(300, t, .18, 'sine', .25, 320); break;
      case 'spin': this.noise(t, .18, .18, 3200, 'bandpass'); this.tone(220, t, .16, 'square', .1, 200); break;
      case 'homing': this.tone(500, t, .12, 'sawtooth', .16, 500); break;
      case 'hit': this.noise(t, .25, .3, 900, 'lowpass'); this.tone(140, t, .25, 'sawtooth', .25, -80); break;
      case 'explode': this.noise(t, .5, .4, 400, 'lowpass'); this.tone(90, t, .45, 'sine', .4, -50); break;
      case 'spring': this.tone(200, t, .25, 'square', .2, 700); break;
      case 'checkpoint': [523, 659, 784].forEach((f, i) => this.tone(f, t + i * .07, .15, 'triangle', .22)); break;
      case 'goal': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, t + i * .1, .22, 'triangle', .25)); break;
      case 'grind': this.noise(t, .12, .1, 5200, 'highpass'); break;
      case 'missile': this.noise(t, .3, .25, 1200, 'bandpass'); this.tone(180, t, .3, 'sawtooth', .18, 400); break;
      case 'lock': this.tone(1200, t, .06, 'square', .12); break;
      case 'dig': this.noise(t, .2, .25, 500, 'lowpass'); break;
      case 'power': [392, 523, 659, 784].forEach((f, i) => this.tone(f, t + i * .06, .2, 'sawtooth', .18)); break;
      case 'hurt': this.tone(320, t, .2, 'sawtooth', .25, -200); break;
    }
  }
  // ---- Music sequencer ----
  startMusic(themeId) {
    this.init(); if (!this.ctx) return;
    const themes = {
      city: { bpm: 152, root: 45, bass: [0, 0, 12, 0, 3, 3, 10, 12], lead: [12, 15, 19, 22, 19, 15, 12, 10], scale: [0, 2, 3, 5, 7, 10] },
      jungle: { bpm: 138, root: 43, bass: [0, 3, 0, 10, 0, 3, 5, 3], lead: [12, 10, 7, 10, 12, 15, 12, 7], scale: [0, 2, 4, 5, 7, 9] },
      pyramid: { bpm: 120, root: 41, bass: [0, 0, 0, 7, 5, 5, 3, 2], lead: [12, 15, 19, 15, 17, 15, 12, 10], scale: [0, 1, 4, 5, 7, 8] },
      volcano: { bpm: 160, root: 46, bass: [0, 0, 1, 0, 0, 6, 0, 1], lead: [12, 12, 13, 12, 15, 13, 12, 10], scale: [0, 1, 3, 5, 6, 8] },
      orbital: { bpm: 144, root: 48, bass: [0, 7, 5, 3, 0, 7, 10, 7], lead: [12, 19, 15, 19, 24, 19, 15, 12], scale: [0, 2, 4, 7, 9, 11] },
      night: { bpm: 156, root: 44, bass: [0, 0, 10, 0, 3, 0, 12, 10], lead: [15, 12, 15, 19, 15, 12, 10, 12], scale: [0, 2, 3, 7, 8, 10] },
    };
    this.theme = themes[themeId] || themes.city; this.step = 0; this.nextTime = this.ctx.currentTime + 0.06; this.musicOn = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.schedule(), 40);
  }
  stopMusic() { this.musicOn = false; if (this.timer) clearInterval(this.timer); this.timer = null; }
  schedule() {
    if (!this.musicOn || !this.ctx) return;
    const spb = 60 / this.theme.bpm / 2; // 8th notes
    while (this.nextTime < this.ctx.currentTime + 0.14) {
      const s = this.step % 16, t = this.nextTime, th = this.theme;
      // drums
      if (s % 4 === 0) this.tone(120, t, .12, 'sine', .5, -70);
      if (s % 4 === 2) this.noise(t, .1, .18, 1800, 'bandpass');
      if (s % 2 === 0) this.noise(t, .04, .08, 8000);
      // bass on every 8th
      const b = th.bass[Math.floor(s / 2) % 8];
      this.tone(midi(th.root + b), t, spb * 0.9, 'sawtooth', .16);
      // lead riff on off-beats
      if (s % 2 === 1) { const l = th.lead[Math.floor(s / 2) % 8]; this.tone(midi(th.root + 12 + l), t, spb * 0.95, 'square', .09); }
      // sparkle arp — extra octave layer kicks in with speed intensity
      if (s % 4 === 3) this.tone(midi(th.root + 24 + th.scale[(this.step >> 2) % th.scale.length]), t, .09, 'triangle', .07);
      if ((this.intensity || 0) > .55 && s % 2 === 0) this.tone(midi(th.root + 36 + th.scale[(this.step >> 1) % th.scale.length]), t, .07, 'square', .045);
      if ((this.intensity || 0) > .75 && s % 2 === 1) this.noise(t, .03, .05, 9000);
      this.step++; this.nextTime += spb;
    }
  }
}
