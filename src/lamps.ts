// ปริศนาของทุ่งตะเกียงดับ: ตะเกียงสามดวง จุดครบแล้วหมอกหน้าลานปีศาจจางลง
// ระฆัง = ฟังลำดับแล้วตีตาม · นกฮูก = หมุนให้ตาทุกตัวส่องมาที่ตะเกียง (หมุนตัวหนึ่ง ตัวถัดไปหมุนตาม) · สุสาน = ล้มผู้เฝ้า
import * as THREE from 'three'
import type { Stage } from './foe.ts'
import { skillFx } from './fx.ts'
import { BELLS, EYES, LAMP_AT, LAMPS, TONES, type LampId, type Moor } from './moor.ts'
import type { Player } from './player.ts'

const PITCH = [.62, .78, .94, 1.2]
export class Lamps {
  on = new Set<LampId>(); onLit: (id: LampId) => void = () => {}
  private order = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4)); private rung = 0; private play = -1; private heard = false; private wait = 0
  constructor(private hero: Player, private moor: Moor, private stage: Stage) { for (let i = 1; i < 4; i++) if (this.order[i] === this.order[i - 1]) this.order[i] = (this.order[i] + 1 + i % 2) % 4; this.reset() }
  private reset() { this.moor.eyes.forEach((e, i) => { e.turn = [3, 2, 1][i] }) }
  load(ids: LampId[], clear: boolean) { this.on = new Set(ids); this.moor.set(ids, clear, true); if (this.on.has('eye')) for (const e of this.moor.eyes) e.turn = 0 }
  light(id: LampId) { if (this.on.has(id)) return; this.on.add(id); this.onLit(id) }
  private ring(i: number) { const b = this.moor.bells[i], at = new THREE.Vector3(BELLS[i].x, 1.6, BELLS[i].z); b.k = 1; this.stage.sfx('beep', at, 1.3, PITCH[i]); this.stage.sfx('holy', at, .25, PITCH[i] * 1.4); skillFx.motes(at, 12, TONES[i], 2, .4, .8, .8) }
  /** ป้ายของสิ่งที่อยู่ใกล้ */
  ask(p: THREE.Vector3): { id: string; text: string; act: () => void } | undefined {
    const near = (q: { x: number; z: number }, r: number) => Math.hypot(p.x - q.x, p.z - q.z) < r
    if (!this.on.has('bell') && this.play < 0) {
      if (near(LAMP_AT.bell, 3)) return { id: 'hear', text: 'ฟังระฆัง', act: () => { this.play = 0; this.wait = .3; this.rung = 0 } }
      const i = BELLS.findIndex(b => near(b, 2.1)); if (i >= 0) return { id: 'bell' + i, text: 'ตีระฆัง', act: () => this.strike(i) }
    }
    if (!this.on.has('eye')) { const i = EYES.findIndex(e => near(e, 2.2)); if (i >= 0) return { id: 'eye' + i, text: 'หมุนรูปปั้น', act: () => this.spin(i) } }
  }
  private strike(i: number) {
    this.ring(i); this.hero.turn(new THREE.Vector3(BELLS[i].x, 0, BELLS[i].z)); if (this.order[this.rung] !== i) { this.rung = this.order[0] === i ? 1 : 0; if (!this.rung) this.stage.sfx('thud', this.hero.root.position, .8, .7); return }
    if (++this.rung >= this.order.length) this.light('bell')
  }
  private spin(i: number) {
    const E = this.moor.eyes; for (const k of [i, i + 1]) if (k < E.length) { E[k].turn = (E[k].turn + 1) % 4; this.stage.sfx('scrape', new THREE.Vector3(EYES[k].x, 1, EYES[k].z), .8, .8) }
    if (E.every(e => e.turn === 0)) this.light('eye')
  }
  /** วิธีแก้ (ไว้ทดสอบ) */ get answer() { return this.order }
  update(dt: number) {
    const p = this.hero.root.position; if (this.on.has('bell')) return
    if (!this.heard && Math.hypot(p.x - LAMP_AT.bell.x, p.z - LAMP_AT.bell.z) < 11) { this.heard = true; this.play = 0; this.wait = .8 }
    if (this.play >= 0 && (this.wait -= dt) <= 0) { if (this.play >= this.order.length) { this.play = -1; return } this.ring(this.order[this.play++]); this.wait = .85 }
  }
  get left() { return LAMPS.filter(l => !this.on.has(l)) }
}
