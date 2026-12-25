// ปริศนาของชายฝั่งเรือดำ: เสาจันทราเปลี่ยนน้ำขึ้นน้ำลง · ธงสัญญาณหน้าซากเรือ · แพในถ้ำ · คลื่นซัดเขื่อน
import * as THREE from 'three'
import { DIALS, FLAGS, FLAME, JETTY, jettyAt, POLES, RAFT, type Coast } from './coast.ts'
import type { Stage } from './foe.ts'
import { impact, skillFx } from './fx.ts'
import type { Player } from './player.ts'
import type { ElementFx } from './slimeknight.ts'

export type SignalId = 'horn' | 'lens' | 'flame'
export const SIGNALS: SignalId[] = ['horn', 'lens', 'flame']
/** คลื่น: ทุกกี่วิ เตือนก่อนกี่วิ ดาเมจ */
export const SURGE = { every: 4.4, tell: 1.15, dmg: 18 }

export class Tides {
  /** ธงตรงครบแล้ว · ได้ไฟวิญญาณแล้ว · กำลังนั่งแพ */
  flagged = false; flamed = false; riding = false; onFlags: () => void = () => {}; onFlame: () => void = () => {}
  private now = [0, 0, 0]; private ride = 0; private dir = 1; private clock = 2; private roll = -1
  constructor(private hero: Player, private coast: Coast, private stage: Stage, private fx: ElementFx, /** คำตอบของธงสามเสา */ private answer: number[]) { coast.setClues(answer); this.reset() }
  /** เข้าแมพใหม่: น้ำขึ้น แพอยู่ฝั่งห้องแพ */
  reset() { this.riding = false; this.roll = -1; this.clock = 2; this.coast.crest.visible = false; this.coast.rp.k = 0; this.coast.turn(false, true) }
  load(flagged: boolean, flamed: boolean) { this.flagged = flagged; this.flamed = flamed; this.now = flagged ? [...this.answer] : this.answer.map((a, i) => (a + 1 + i % 2) % FLAGS); this.now.forEach((n, i) => this.coast.hoist(i, n, true)) }
  ask(p: THREE.Vector3): { id: string; text: string; act?: () => void } | undefined {
    if (this.riding) return; const near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r, C = this.coast
    const d = DIALS.findIndex(q => near(q[0], q[1], 2.2)); if (d >= 0 && !C.moving) return { id: 'dial' + C.low, text: C.low ? 'หมุนจันทร์ให้น้ำขึ้น' : 'หมุนจันทร์ให้น้ำลง', act: () => this.turn(d) }
    if (!this.flagged) { const i = POLES.findIndex(q => near(q[0], q[1], 1.9)); if (i >= 0) return { id: 'flag' + i, text: 'เปลี่ยนธง', act: () => this.hoist(i) } }
    const k = C.rp.k, side = k > .5 ? RAFT.s1 : RAFT.s0; if (near(side.x, side.z, 2.9)) return C.low || C.moving ? { id: 'dry', text: 'แพเกยตื้น' } : { id: 'raft', text: 'ขึ้นแพ', act: () => this.board() }
    if (!this.flamed && near(FLAME.x, FLAME.z, 2.4)) return { id: 'flame', text: 'เก็บไฟวิญญาณ', act: () => { this.flamed = true; this.onFlame() } }
  }
  private turn(i: number) { const C = this.coast, low = !C.low, at = new THREE.Vector3(DIALS[i][0], 2.1, DIALS[i][1]); C.turn(low); this.hero.turn(at); this.stage.sfx('scrape', at, 1, .8); this.stage.sfx('holy', at, .5, low ? .8 : 1.2); this.stage.sfx('swell', at, .8, .6); this.stage.shake(.25); skillFx.motes(at, 26, 0xa8d8ff, 3, .4, 1, .8); skillFx.pulse(at.clone().setY(0), 4, 0x9ad0ff) }
  private hoist(i: number) {
    this.now[i] = (this.now[i] + 1) % FLAGS; this.coast.hoist(i, this.now[i]); const at = new THREE.Vector3(POLES[i][0], 2, POLES[i][1]); this.hero.turn(at); this.stage.sfx('scrape', at, .8, 1.4); this.stage.sfx('swing', at, .6, .8)
    if (this.now.every((n, k) => n === this.answer[k])) { this.flagged = true; this.stage.sfx('holy', at, 1); for (const q of POLES) skillFx.motes(new THREE.Vector3(q[0], 3.6, q[1]), 26, 0xffd88a, 3, .5, 1, 1); this.onFlags() }
  }
  private board() { const k = this.coast.rp.k; this.dir = k > .5 ? -1 : 1; this.ride = 0; this.riding = true; this.hero.scene(true); this.stage.sfx('jump', this.hero.root.position, .7); this.stage.sfx('swell', this.hero.root.position, .6, .9) }
  /** วิธีแก้ธง (ไว้ทดสอบ) */ get flagsAnswer() { return this.answer }
  /** calm = มีตัวใหญ่สู้อยู่ คลื่นหยุด */
  update(dt: number, calm: boolean) {
    const h = this.hero, p = h.root.position, C = this.coast
    if (this.riding) {
      this.ride += dt; const T = 5, k = THREE.MathUtils.clamp((this.ride - .5) / T, 0, 1), e = k * k * (3 - 2 * k), from = this.dir > 0 ? RAFT.s0 : RAFT.s1, to = this.dir > 0 ? RAFT.s1 : RAFT.s0; C.rp.k = this.dir > 0 ? e : 1 - e
      const deck = new THREE.Vector3().lerpVectors(RAFT.p0, RAFT.p1, C.rp.k), off = this.ride - .5 - T; if (this.ride < .5) p.lerpVectors(from, deck, this.ride / .5); else if (off < 0) p.copy(deck); else p.lerpVectors(deck, to, Math.min(1, off / .5)); p.y = (this.ride < .5 ? Math.sin(this.ride / .5 * 3.14) * .5 : off > 0 ? Math.sin(Math.min(1, off / .5) * 3.14) * .5 : 0) + (off < 0 && this.ride > .3 ? .2 : 0); h.turn(to)
      if (off < 0 && Math.random() < dt * 14) impact.dust(deck, 2, 2, .5, 0xbfe8f0); if (off >= .5) { this.riding = false; h.scene(false); h.place(to, Math.atan2(to.x - from.x, to.z - from.z)); this.stage.sfx('land', p) } return
    }
    // คลื่นซัดเขื่อน: เส้นเตือนขึ้นทุกช่องที่ไม่มีหินบัง
    const dx = p.x - JETTY.x, dz = p.z - JETTY.z, s = dx * JETTY.u.x + dz * JETTY.u.z, o = dx * JETTY.n.x + dz * JETTY.n.z, on = s > 4 && s < JETTY.to + 5 && Math.abs(o) < 7 && !calm && !h.dead
    if (this.roll >= 0) { this.roll += dt; const k = this.roll / 1.1, q = jettyAt((JETTY.from + JETTY.to) / 2, -15 + k * 30); C.crest.visible = k < 1; C.crest.position.set(q.x, -2.4 + Math.sin(Math.min(1, k) * Math.PI) * 2.3, q.z); if (k >= 1) this.roll = -1 }
    this.clock -= dt; if (this.clock > 0 || !on) { if (!on && this.clock < 1) this.clock = 1; return } this.clock = SURGE.every
    const R = JETTY.rocks, cuts = [JETTY.from - 1.5, ...R, JETTY.to + 1.5], yaw = Math.atan2(JETTY.n.x, JETTY.n.z); this.stage.sfx('rumble', p, .5, 1.5)
    for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1] + (i > 1 ? 1.7 : 0), b = cuts[i] - (i < cuts.length - 1 ? 1.7 : 0), at = jettyAt((a + b) / 2, 0); this.fx.mark(at, b - a, SURGE.tell, () => {
      const P = h.root.position, X = P.x - JETTY.x, Z = P.z - JETTY.z, S = X * JETTY.u.x + Z * JETTY.u.z, O = X * JETTY.n.x + Z * JETTY.n.z; for (let j = 0; j < 7; j++) impact.dust(jettyAt(a + (b - a) * j / 6, 0), 3, 4, .8, 0xd8f4f8)
      if (S > a && S < b && Math.abs(O) < 4.2 && P.y < 2.2 && h.hurt(SURGE.dmg, P.clone().add(new THREE.Vector3(JETTY.u.x, 0, JETTY.u.z)), 14)) this.stage.shake(.4)
    }, 7.6, yaw) }
    this.pendingRoll = SURGE.tell - .55
  }
  private pendingRoll = -1
  /** เริ่มภาพคลื่นก่อนจังหวะโดนนิดหน่อย */
  wave(dt: number) { if (this.pendingRoll < 0) return; this.pendingRoll -= dt; if (this.pendingRoll <= 0) { this.pendingRoll = -1; this.roll = 0; this.stage.sfx('boom', this.hero.root.position, .5, .7); this.stage.sfx('swell', this.hero.root.position, .9, .5) } }
}
