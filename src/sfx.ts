// เสียงเอฟเฟกต์ทั้งหมด สังเคราะห์สดด้วย Web Audio (ไม่ใช้ไฟล์เสียง)
// เสียงที่มีตำแหน่งจะเบาลงตามระยะและแพนซ้ายขวาตามมุมกล้อง
import * as THREE from 'three'

export type SfxName =
  | 'swing' | 'roll' | 'jump' | 'land' | 'step' | 'squelch' | 'hurt' | 'heal' | 'die' | 'sit' | 'lock'
  | 'squish' | 'bump' | 'chargeUp' | 'dash' | 'plop' | 'thud' | 'boing' | 'slam' | 'warn' | 'spit' | 'splat'
  | 'stick' | 'beep' | 'boom' | 'swell' | 'pop' | 'gloop' | 'roar' | 'bossDie' | 'victory' | 'travel' | 'crackle'
  | 'tell' | 'huff' | 'scrape' | 'inflate' | 'guard' | 'block' | 'bash' | 'talk' | 'rumble' | 'holy' | 'crown' | 'zap' | 'ray'
interface Opt { pos?: THREE.Vector3; vol?: number; pitch?: number }
type Synth = (s: Sfx, t: number, out: AudioNode, p: number) => void

export class Sfx {
  ctx?: AudioContext; master?: GainNode; private noiseBuf?: AudioBuffer; private verb?: ConvolverNode; private verbSend?: GainNode
  /** หูผู้ฟัง: ตำแหน่งผู้เล่นกับทิศขวาของกล้อง */
  ear = new THREE.Vector3(); right = new THREE.Vector3(1, 0, 0)
  volume = .8

  /** เบราว์เซอร์เปิดเสียงได้หลังผู้เล่นกดปุ่มครั้งแรก */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return }
    const ctx = this.ctx = new AudioContext()
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination)
    this.master = ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(comp)
    const len = ctx.sampleRate * 2, buf = this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    // ห้องเสียงก้องเล็กน้อย ทำจากสัญญาณรบกวนที่ค่อย ๆ จางลง
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.6, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3) }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir; this.verbSend = ctx.createGain(); this.verbSend.gain.value = .22
    this.verbSend.connect(this.verb); this.verb.connect(this.master)
  }

  play(name: SfxName, o: Opt = {}) {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running') return
    let vol = o.vol ?? 1, pan = 0
    if (o.pos) {
      const d = o.pos.distanceTo(this.ear); vol *= 1 / (1 + Math.max(0, d - 3) * .09)
      const dir = o.pos.clone().sub(this.ear); dir.y = 0; if (dir.lengthSq() > .01) pan = THREE.MathUtils.clamp(dir.normalize().dot(this.right), -1, 1) * .75
      if (vol < .02) return
    }
    const g = ctx.createGain(); g.gain.value = vol
    const pn = ctx.createStereoPanner(); pn.pan.value = pan; g.connect(pn); pn.connect(this.master!); pn.connect(this.verbSend!)
    SYNTH[name](this, ctx.currentTime + .005, g, (o.pitch ?? 1) * (.96 + Math.random() * .08))
    setTimeout(() => { pn.disconnect() }, 4000)
  }

  // ---------- ตัวต่อเสียงพื้นฐาน ----------
  /** คลื่นเสียงไล่ระดับเสียงจาก f0 ไป f1 */
  tone(out: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, attack = .005) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02); return o
  }
  /** สัญญาณรบกวนผ่านฟิลเตอร์ที่กวาดความถี่ */
  noise(out: AudioNode, t: number, type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, q = 1, attack = .004) {
    const ctx = this.ctx!, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = this.noiseBuf!; s.playbackRate.value = .8 + Math.random() * .4; f.type = type; f.Q.value = q
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02)
  }
  /** เสียงสไลม์หนืด ๆ: คลื่นไซน์ที่สั่นระดับเสียงเร็ว ๆ */
  goo(out: AudioNode, t: number, f0: number, f1: number, dur: number, vol: number, wob = 30) {
    const ctx = this.ctx!, o = this.tone(out, t, 'sine', f0, f1, dur, vol, .01), l = ctx.createOscillator(), lg = ctx.createGain()
    l.frequency.value = wob; lg.gain.value = f0 * .25; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .02)
  }
}

const SYNTH: Record<SfxName, Synth> = {
  // ---------- อัศวิน ----------
  swing: (s, t, o, p) => { s.noise(o, t, 'bandpass', 600 * p, 3200 * p, .22, .55, 1.4, .03); s.noise(o, t + .05, 'highpass', 4000, 7000, .12, .12) },
  roll: (s, t, o, p) => { s.noise(o, t, 'bandpass', 300 * p, 1200, .35, .35, .8, .05); s.noise(o, t + .1, 'lowpass', 500, 200, .25, .25) },
  jump: (s, t, o, p) => { s.tone(o, t, 'sine', 340 * p, 720 * p, .14, .18); s.noise(o, t, 'bandpass', 900, 2400, .12, .12) },
  land: (s, t, o) => { s.tone(o, t, 'sine', 120, 55, .12, .4); s.noise(o, t, 'lowpass', 900, 200, .12, .3) },
  step: (s, t, o, p) => { s.noise(o, t, 'bandpass', 1800 * p, 900, .07, .3, 1.2, .002); s.noise(o, t, 'lowpass', 400, 120, .06, .25) },
  squelch: (s, t, o, p) => { s.goo(o, t, 260 * p, 120, .18, .22, 45); s.noise(o, t, 'lowpass', 1400, 300, .14, .18, 4) },
  hurt: (s, t, o) => { s.tone(o, t, 'sine', 160, 50, .22, .7); s.noise(o, t, 'lowpass', 2400, 300, .2, .55); s.tone(o, t, 'square', 320, 180, .12, .06) },
  heal: (s, t, o) => { [523, 659, 784, 1047].forEach((f, i) => { s.tone(o, t + i * .08, 'sine', f, f, .5, .14, .01); s.tone(o, t + i * .08, 'triangle', f * 2, f * 2, .3, .04) }); s.noise(o, t, 'highpass', 6000, 9000, .6, .05, 1, .2) },
  die: (s, t, o) => { s.tone(o, t, 'sine', 90, 30, 2.4, .7, .02); s.tone(o, t, 'triangle', 220, 110, 2, .2, .05); s.noise(o, t, 'lowpass', 600, 60, 2, .35) },
  sit: (s, t, o) => { s.noise(o, t, 'lowpass', 700, 200, .25, .2); s.tone(o, t + .1, 'sine', 392, 392, .9, .08, .2); s.tone(o, t + .1, 'sine', 587, 587, .9, .05, .3) },
  lock: (s, t, o) => { s.tone(o, t, 'triangle', 1400, 1400, .06, .12); s.tone(o, t + .05, 'triangle', 2100, 2100, .08, .1) },
  // ---------- ราชาสไลม์ ----------
  squish: (s, t, o, p) => { s.goo(o, t, 210 * p, 90, .2, .5, 38); s.noise(o, t, 'bandpass', 1600, 400, .16, .45, 2) },
  bump: (s, t, o) => { s.goo(o, t, 140, 60, .28, .6, 20); s.noise(o, t, 'lowpass', 600, 120, .2, .4) },
  chargeUp: (s, t, o, p) => { s.goo(o, t, 70 * p, 220 * p, .7, .35, 12); s.noise(o, t, 'bandpass', 200, 1200, .7, .15, 3, .5) },
  dash: (s, t, o) => { s.noise(o, t, 'bandpass', 400, 1800, .5, .4, 1, .05); s.goo(o, t, 180, 120, .45, .2, 18) },
  plop: (s, t, o, p) => { s.goo(o, t, 320 * p, 140, .13, .18, 50) },
  thud: (s, t, o) => { s.tone(o, t, 'sine', 90, 40, .35, .6); s.noise(o, t, 'lowpass', 500, 80, .3, .4) },
  boing: (s, t, o) => { s.goo(o, t, 110, 420, .45, .45, 9); s.noise(o, t, 'bandpass', 500, 2000, .3, .15, 2) },
  slam: (s, t, o) => { s.tone(o, t, 'sine', 110, 28, 1.1, 1, .002); s.noise(o, t, 'lowpass', 2200, 60, .9, .8); s.goo(o, t + .02, 200, 70, .4, .35, 25) },
  // สกิลดาบโล่: ยกโล่ / กันได้ (เสียงโลหะ) / กระแทกโล่
  guard: (s, t, o) => { s.noise(o, t, 'bandpass', 900, 2200, .12, .25, 2); s.tone(o, t, 'triangle', 620, 620, .18, .05) },
  block: (s, t, o) => { s.tone(o, t, 'square', 1250, 980, .25, .09, .002); s.tone(o, t, 'triangle', 1870, 1700, .4, .1, .002); s.noise(o, t, 'highpass', 3000, 6000, .15, .35, 1, .002); s.tone(o, t, 'sine', 140, 60, .15, .4) },
  bash: (s, t, o) => { s.tone(o, t, 'sine', 160, 50, .2, .7); s.noise(o, t, 'lowpass', 2600, 300, .18, .55); s.tone(o, t, 'triangle', 900, 700, .25, .06, .002) },
  // ท่าง้างของบอส: แต่ละท่ามีเสียงของตัวเอง และ 'tell' คือเสียงประกายบอกจังหวะหลบ
  tell: (s, t, o) => { s.tone(o, t, 'sine', 1760, 1760, .3, .16, .003); s.tone(o, t, 'triangle', 2637, 2637, .22, .06, .003); s.noise(o, t, 'highpass', 7000, 9000, .12, .05) },
  crown: (s, t, o, p) => { [1318, 1975, 2794].forEach((f, i) => s.tone(o, t + i * .03, 'triangle', f * p, f * p * .97, .6 - i * .12, .12, .002)); s.noise(o, t, 'bandpass', 3000, 6000, .25, .14, 3) },
  zap: (s, t, o, p) => { for (let i = 0; i < 4; i++) s.noise(o, t + i * .045, 'bandpass', 3800 * p, 1200, .05, .4, 4, .001); s.tone(o, t, 'sawtooth', 190 * p, 70, .22, .14, .002) },
  ray: (s, t, o, p) => { s.tone(o, t, 'sine', 1500 * p, 420 * p, .28, .16, .004); s.tone(o, t, 'triangle', 2250 * p, 700 * p, .2, .06, .004); s.noise(o, t, 'bandpass', 5200 * p, 1400, .26, .22, 1.6, .006) },
  huff: (s, t, o) => { s.goo(o, t, 95, 70, .45, .5, 6); s.noise(o, t + .05, 'lowpass', 500, 150, .4, .3, 1, .12) },
  scrape: (s, t, o, p) => { s.noise(o, t, 'bandpass', 380 * p, 160 * p, .16, .35, 2, .01); s.tone(o, t, 'sine', 70, 50, .12, .2) },
  inflate: (s, t, o, p) => { s.goo(o, t, 120 * p, 520 * p, .7, .4, 7); s.noise(o, t, 'bandpass', 400, 1600, .7, .12, 4, .4) },
  warn: (s, t, o) => { s.tone(o, t, 'square', 880, 880, .07, .05); s.tone(o, t + .1, 'square', 880, 880, .07, .05) },
  spit: (s, t, o, p) => { s.goo(o, t, 520 * p, 160, .2, .35, 55); s.noise(o, t, 'bandpass', 2600, 700, .14, .35, 3) },
  splat: (s, t, o, p) => { s.noise(o, t, 'lowpass', 2200 * p, 200, .22, .4, 3); s.goo(o, t, 240, 90, .18, .25, 40) },
  stick: (s, t, o) => { s.goo(o, t, 300, 110, .25, .3, 60) },
  beep: (s, t, o, p) => { s.tone(o, t, 'square', 1250 * p, 1250 * p, .07, .09); s.tone(o, t, 'sine', 625 * p, 625 * p, .1, .1) },
  boom: (s, t, o) => { s.tone(o, t, 'sine', 140, 30, .9, 1, .002); s.noise(o, t, 'lowpass', 4000, 80, .8, .9); s.noise(o, t + .05, 'bandpass', 900, 200, .5, .4, 1) },
  swell: (s, t, o) => { s.goo(o, t, 60, 180, 1, .5, 8); s.noise(o, t, 'lowpass', 200, 900, 1, .2, 2, .8) },
  pop: (s, t, o, p) => { s.tone(o, t, 'sine', 900 * p, 300 * p, .09, .35); s.noise(o, t, 'highpass', 3000, 6000, .06, .2) },
  gloop: (s, t, o, p) => { s.goo(o, t, 180 * p, 520 * p, .25, .3, 35); s.tone(o, t + .15, 'sine', 1046, 1568, .2, .06) },
  roar: (s, t, o) => {
    const ctx = s.ctx!, sh = ctx.createWaveShaper(), c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 4) } sh.curve = c; sh.connect(o)
    s.goo(sh, t, 85, 55, 1.6, .5, 14); s.tone(sh, t, 'sawtooth', 62, 44, 1.6, .3, .2); s.noise(o, t, 'lowpass', 900, 200, 1.6, .5, 1, .3)
  },
  bossDie: (s, t, o) => { s.goo(o, t, 300, 40, 1.8, .55, 22); s.noise(o, t + 1.6, 'lowpass', 5000, 100, 1.2, 1); s.tone(o, t + 1.6, 'sine', 120, 25, 1.4, 1, .002) },
  // ---------- เหตุการณ์ ----------
  victory: (s, t, o) => { [392, 494, 587, 784].forEach((f, i) => s.tone(o, t + i * .16, 'triangle', f, f, 1.6 - i * .1, .16, .02)); [784, 988, 1175].forEach(f => s.tone(o, t + .7, 'sine', f, f, 2.2, .08, .1)) },
  travel: (s, t, o) => { s.noise(o, t, 'bandpass', 200, 2400, .9, .35, 1.5, .4); s.tone(o, t + .2, 'sine', 220, 440, .7, .08, .3) },
  // ---------- เนื้อเรื่อง ----------
  talk: (s, t, o, p) => { s.tone(o, t, 'triangle', 330 * p, 300 * p, .06, .1, .004) },
  rumble: (s, t, o) => { s.tone(o, t, 'sine', 48, 34, 2.4, .8, .3); s.tone(o, t, 'triangle', 71, 52, 2, .25, .4) },
  holy: (s, t, o, p) => { [392, 494, 587, 740, 988].forEach((f, i) => s.tone(o, t + i * .13, 'sine', f * p, f * p, 2.4, .09, .25)) },
  crackle: (s, t, o, p) => { s.noise(o, t, 'highpass', 2500 * p, 1500, .03 + Math.random() * .03, .3, 1, .001) },
}
