// ตัวละครอื่นนอกจากผู้เล่น: ห่อร่างที่ปั้นเอง (people.ts / demons.ts) ให้บทกำกับสั่งเดิน หัน และเล่นท่าได้
import * as THREE from 'three'
import type { Built, Mood } from './people.ts'
import { Cape, type Dress } from './outfit.ts'

/** ชื่อท่าที่หมายถึงยืน/เดินตามปกติ ไม่ใช่ท่าเฉพาะ */
const FREE = new Set(['Idle', ''])
export class Actor {
  root = new THREE.Group(); rig: Built['rig']; cape?: Cape; face = 0
  /** เดินไปจุดนี้ (ถึงแล้วหายเอง) */
  goal?: THREE.Vector3; speed = 1.5
  /** ท่าที่ค้างอยู่เมื่อไม่ได้เดิน */
  idle = 'Idle'
  /** ความสูงของใบหน้า ใช้ตั้งกล้อง */
  eyeY: number
  protected cur = 'Idle'; private busy = 0; private mood?: Mood; private base: Mood; private blink = 2; private t = Math.random() * 9
  constructor(public body: Built, public scale: number, o: { eye: number; mood?: Mood; cape?: { dress: Dress['cape']; S: number; pin: THREE.Object3D } }) {
    this.rig = body.rig; this.rig.root.scale.setScalar(scale); this.root.add(this.rig.root); this.eyeY = o.eye * scale; this.base = o.mood ?? 'calm'
    if (o.cape) { o.cape.pin.scale.setScalar(o.cape.S / scale); this.cape = new Cape(this.rig.root, o.cape.S, o.cape.pin); this.cape.wear({ cape: o.cape.dress } as Dress) }
  }
  get pos() { return this.root.position }
  /** เพิ่มเข้าฉาก (ผ้าคลุมอยู่ในพิกัดโลก จึงแยกจากตัว) */
  addTo(s: THREE.Object3D) { s.add(this.root); if (this.cape) s.add(this.cape.mesh); return this }
  show(v: boolean) { this.root.visible = v; if (this.cape) this.cape.mesh.visible = v; return this }
  place(x: number, z: number, face = this.face, y = 0) { this.pos.set(x, y, z); this.face = this.root.rotation.y = face; this.goal = undefined; return this }
  look(at: THREE.Vector3) { this.face = Math.atan2(at.x - this.pos.x, at.z - this.pos.z) }
  len(n: string) { return this.rig.len(n) }
  play(name: string, fade = .2, speed = 1, force = false) { if (name === this.cur && !force) return; this.cur = name; this.rig.play(FREE.has(name) ? '' : name, fade, speed) }
  /** เล่นท่าครั้งเดียวแล้วค้าง (hold) หรือกลับไปยืน */
  act(name: string, speed = 1, hold = false, fade = .15) { this.play(name, fade, speed, true); const d = this.len(name) / speed; this.busy = hold ? 1e9 : d; return d }
  /** สีหน้า (ไม่ใส่ = หน้าปกติของตัวนั้น) */
  feel(m?: Mood) { this.mood = m; this.body.face?.(m ?? this.base, false); return this }
  sad(v: boolean) { return this.feel(v ? 'sad' : undefined) }
  free() { this.busy = 0 }
  update(dt: number) {
    this.busy -= dt; this.t += dt; this.body.tick?.(dt, this.t); this.body.u.uTime.value = this.t
    if (this.goal) {
      const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z, d = Math.hypot(dx, dz), s = Math.min(d, this.speed * dt)
      if (d < .06) this.goal = undefined
      else { this.busy = 0; this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.face = Math.atan2(dx, dz); this.play('Idle', .15) }
    } else if (this.busy <= 0) this.play(this.idle, .25)
    let d = this.face - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, 10 * dt)
    if (this.body.face) { this.blink -= dt; if (this.blink < .13) this.body.face(this.mood ?? this.base, this.blink > 0); if (this.blink <= 0) this.blink = 1.6 + Math.random() * 3.6 }
    this.rig.update(dt); if (this.cape && this.root.visible) { this.root.updateWorldMatrix(true, true); this.cape.update(dt) }
  }
}
