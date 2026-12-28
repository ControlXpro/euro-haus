// The exhaust: a real Aventador SVJ recording (Fi Exhaust, CC BY), cut up by tools/sound.py.
// Idle is a loop. Under load the recorded pull is played in short overlapping slices, picked by rpm and lined up on the
// engine's own firing pulses, so any rpm can be held. Lift-offs and crackles are the recorded ones.
// If the file cannot load, a small synthesised engine takes over.
import pack from '../svj-sound.json';
const HOP = .046, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), hann = Float32Array.from({ length: 33 }, (_, i) => .5 - .5 * Math.cos(i / 32 * Math.PI * 2));
const up = pack.hz.map(((m) => (v) => (m = Math.max(m, v)))(0)); // rising version of the pull, for looking up a position
const find = (hz) => { let a = 0, b = up.length - 1; while (a < b) { const m = (a + b) >> 1; if (up[m] < hz) a = m + 1; else b = m; } return a; };

export class Engine {
  constructor() { this.ctx = null; this.rpm = 0; this.open = false; this.on = true; this.space = 0; this.mode = 'off'; this.next = 0; this.liftEnd = -1; this.was = 0; }
  now() { return this.ctx.currentTime; }
  /** fetch the recording early, so sound starts the moment it is switched on */
  preload() { return this.file ||= fetch('audio/svj.mp3').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch((e) => { this.file = null; throw e; }); }
  start(ctx) {
    if (this.ctx) { this.ctx.resume?.(); return this.ready; }
    const C = this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(), g = (v) => { const n = C.createGain(); n.gain.value = v; return n; }, lp = (f, q) => { const n = C.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; return n; };
    this.master = g(0); const comp = C.createDynamicsCompressor(); comp.threshold.value = -13; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; const out = g(.6); comp.connect(out); out.connect(C.destination); this.master.connect(comp);
    // the room: a short concrete garage tail, much longer in the tunnel
    const n = C.sampleRate * 1.7 | 0, ir = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / C.sampleRate; y += (Math.random() * 2 - 1 - y) * (.5 * Math.exp(-t * 1.6) + .06); d[i] = y * Math.exp(-t * 3.4) * Math.min(1, t / .012); } }
    const cv = C.createConvolver(); cv.buffer = ir; this.wet = g(0); this.master.connect(cv); cv.connect(this.wet); this.wet.connect(comp);
    // the valve: closed, the sound goes through the silencer
    this.v1 = lp(700, .6); this.v2 = lp(700, .8); this.v1.connect(this.v2); this.air = C.createBiquadFilter(); this.air.type = 'highshelf'; this.air.frequency.value = 1300; this.v2.connect(this.air); this.air.connect(this.master); this.idleG = g(0); this.pullG = g(0); this.fallG = g(1); const shelf = (f, d) => { const n = C.createBiquadFilter(); n.type = 'highshelf'; n.frequency.value = f; n.gain.value = d; return n; }, lift = shelf(210, 7); this.idleG.connect(lift); lift.connect(this.v1); this.pullG.connect(this.v1); this.fallG.connect(this.v1); // the idle is lifted a little so small speakers can carry it
    if (!ctx) document.addEventListener('visibilitychange', () => { if (document.hidden) C.suspend(); else if (this.on) C.resume(); });
    this.mode = 'loading'; return this.ready = this.preload().then((b) => new Promise((ok, no) => { const p = C.decodeAudioData(b.slice(0), ok, no); p?.catch?.(no); })).then((b) => this.sample(b)).catch((e) => { console.warn('exhaust recording did not load, using the built-in engine', e); this.synth(g); });
  }
  sample(buf) {
    // decoders pad mp3 differently: a click near the start of the file shows by how much
    const C = this.ctx, d = buf.getChannelData(0), sr = buf.sampleRate; let k = 0; for (let i = 1; i < .11 * sr; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; this.buf = buf; this.off = k / sr - pack.sync;
    // seamless idle: the end is blended into the start, at the spot where the two waves match best
    const [a, len] = pack.idle, s = Math.round((a + this.off + .02) * sr), X = Math.round(.3 * sr), far = Math.round((len - .04) * sr) - X; let best = -1e9, N = far; for (let q = far - Math.round(.05 * sr); q <= far; q += 2) { let c = 0; for (let i = 0; i < X; i += 11) c += d[s + i] * d[s + q + i]; if (c > best) { best = c; N = q; } }
    const L = C.createBuffer(1, N, sr), o = L.getChannelData(0); for (let i = 0; i < N; i++) { const w = i < X ? .5 - .5 * Math.cos(i / X * Math.PI) : 1; o[i] = w === 1 ? d[s + i] : d[s + i] * w + d[s + N + i] * (1 - w); }
    this.idle = C.createBufferSource(); this.idle.buffer = L; this.idle.loop = true; this.idle.connect(this.idleG); this.idle.start(); this.mode = 'real';
  }
  play([a, len], { to, gain = 1, rate = 1, skip = 0, at = this.now() }) { const C = this.ctx, s = C.createBufferSource(), v = C.createGain(); s.buffer = this.buf; s.playbackRate.value = rate; s.connect(v); v.connect(to); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(gain, at + (skip ? .03 : .004)); s.start(at, a + this.off + skip, len - skip); return { s, v }; }
  /** one crackle */
  pop() { if (!this.ctx || !this.on) return; if (this.mode === 'real') this.play(pack.pops[Math.random() * pack.pops.length | 0], { to: this.master, gain: .34 + Math.random() * .3, rate: .82 + Math.random() * .4 }); else if (this.mode === 'synth') this.synthPop(); }
  /** throttle released */
  lift() { if (this.mode !== 'real' || this.rpm < .34) return; const t = this.now(), f = pack.falls[Math.random() * pack.falls.length | 0], skip = (1 - clamp(this.rpm * 1.06)) * .42; this.endLift(t); this.fall = this.play(f, { to: this.fallG, gain: .7 + this.rpm * .7, skip }); this.liftAt = t; this.liftRpm = this.rpm; this.liftEnd = t + f[1] - skip - .2; }
  endLift(t) { if (!this.fall) return; const v = this.fall.v.gain; v.cancelScheduledValues(t); v.setTargetAtTime(0, t, .03); try { this.fall.s.stop(t + .2); } catch { /* already over */ } this.fall = null; this.liftEnd = -1; }
  /** level: 0 silent .. 1 present; rev 0..1 */
  update(dt, level, rev) {
    const t = this.ctx ? this.now() : 0; if (this.fall && rev > this.was + .004) this.endLift(t); this.was = rev; const lifting = t < this.liftEnd;
    // during a recorded lift-off the revs follow the recording down to idle, not the slider
    if (lifting) { const p = clamp((t - this.liftAt) / (this.liftEnd - this.liftAt)); this.rpm = this.liftRpm * (1 - p) ** 2; } const goal = lifting ? this.rpm : this.fall ? Math.min(rev, this.rpm) : rev, rise = goal > this.rpm, off = goal < this.rpm - .05; this.rpm += (goal - this.rpm) * (1 - Math.exp(-(rise ? 10 : 7) * dt));
    if (!this.ctx) return; const r = clamp(this.rpm), O = this.open, set = (p, v, k = .05) => p.setTargetAtTime(v, t, k); if (this.mode === 'synth') return this.synthUpdate(t, r, O, level); if (this.mode !== 'real') return;
    const mix = clamp((r - .015) / .09), under = this.fall ? 0 : 1; set(this.idleG.gain, Math.cos(mix * Math.PI / 2) * 1.05); set(this.pullG.gain, Math.sin(mix * Math.PI / 2) * (.75 + r * .75) * (off ? .55 : 1) * under, lifting ? .025 : .05); set(this.idle.playbackRate, 1 + r * .5, .05);
    const f = O ? 7000 + r * 11000 : 620 + r * 620; set(this.v1.frequency, off && O ? 4200 : f, .06); set(this.v2.frequency, O ? 18000 : f * 1.25, .06); set(this.air.gain, O ? 5 : 0, .06); set(this.wet.gain, (this.space ? .62 : .2) * (O ? 1 : .6), .2);
    set(this.master.gain, this.on ? level * (O ? 1.05 + r * .55 : .72 + r * .1) : 0, .08); if (mix > 0 && under && level > .01 && this.on) this.slices(t, r); else this.next = 0;
  }
  /** lay down the next few slices of the pull */
  slices(t, r) {
    const C = this.ctx; if (this.next < t + .07) this.next = t + .075;
    while (this.next < t + .19) {
      const hz = (90 + r * 700) * (1 + (Math.random() - .5) * .008 + Math.sin(this.next * 41) * .006 * r), P = 4 / hz, hop = Math.max(1, Math.round(HOP / P)) * P, c = find(hz), a = find(hz * .95), b = Math.max(a + 4, find(hz * 1.05)); let k = c;
      for (let i = 0; i < 6; i++) { k = clamp(a + Math.random() * (b - a + 1) | 0, 3, up.length - 4); if (Math.abs(k - this.last) * P > .02) break; } this.last = k;
      const rate = clamp(hz / pack.hz[k], .8, 1.25), at = this.next - hop, src = pack.pull[0] + pack.marks[k] / 1e4 + this.off - hop * rate, s = C.createBufferSource(), v = C.createGain(); s.buffer = this.buf; s.playbackRate.value = rate; v.gain.value = 0; v.gain.setValueCurveAtTime(hann, at, hop * 2); s.connect(v); v.connect(this.pullG); s.start(at, Math.max(0, src), hop * 2 * rate); this.next += hop;
    }
  }
  // ---- fallback: firing pulses through resonant filters
  synth(g) {
    const C = this.ctx, curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 512 - 1) * 3.2) * .9; const ws = C.createWaveShaper(); ws.curve = curve; ws.oversample = '2x';
    const n = 48, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) { const a = (i % 4 === 0 ? 1 : i % 2 === 0 ? .5 : .22) / Math.pow(i, .75); re[i] = a * Math.cos(i * 1.7); im[i] = a * Math.sin(i * 2.3); } const wave = C.createPeriodicWave(re, im);
    this.o = [1, 1.004, .5].map((k, i) => { const o = C.createOscillator(); o.setPeriodicWave(wave); const v = g([.34, .28, .22][i]); o.connect(v); v.connect(ws); o.start(); o.k = k; return o; });
    const len = C.sampleRate, b = this.noise = C.createBuffer(1, len, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; ws.connect(this.v1); this.mode = 'synth';
  }
  synthPop() { const C = this.ctx, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), t = this.now(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 900 + Math.random() * 1400; g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * .7, .2); }
  synthUpdate(t, r, O, level) { const f = (90 + r * 700) / 4; this.o.forEach((o) => o.frequency.setTargetAtTime(f * o.k, t, .02)); const c = O ? 900 + r * 5200 : 260 + r * 520; this.v1.frequency.setTargetAtTime(c, t, .06); this.v2.frequency.setTargetAtTime(c * 1.3, t, .06); this.master.gain.setTargetAtTime(this.on ? level * (O ? .34 + r * .3 : .22 + r * .1) : 0, t, .09); }
}
