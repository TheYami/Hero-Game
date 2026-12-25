// การก้าวเดินของตัวใหญ่: เท้าที่ปักอยู่กับพื้นจริง กับจังหวะกระโดดของตัวที่ไม่มีขา ไม่มีใครไถลไปกับพื้น
import * as THREE from 'three'

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), UP = new THREE.Vector3(0, 1, 0)
/** จังหวะกระโดด: ย่อ → ลอย → ลงกระแทก เคลื่อนที่เฉพาะตอนลอย */
export class Hop {
  y = 0; sq = 1; lean = 0; /** ความเร็วขึ้นลง ใช้ให้แขนกับของที่ถือสะบัดตาม */ v = 0; /** ลงพื้นกี่ครั้งแล้ว (คู่/คี่ = สลับข้าง) */ count = 0; private k = 0; private want = false
  onLand: () => void = () => {}
  constructor(private T: number, private h: number, private dip = .3) {}
  get air() { return this.k > this.dip }
  /** บอกว่าอยากไปต่อ คืนตัวคูณความเร็ว (0 ตอนเท้าติดพื้น) */
  go() { this.want = true; return this.air ? 1 / (1 - this.dip) : 0 }
  stop() { this.k = this.y = this.lean = this.v = 0; this.sq = 1; this.want = false }
  tick(dt: number) {
    if (this.want || this.air) { this.k += dt / this.T; if (this.k >= 1) { this.count++; this.k = this.want ? this.k - 1 : 0; this.onLand(); this.sq = .7 } } else this.k = 0
    this.want = false; const d = this.dip, u = Math.max(0, (this.k - d) / (1 - d)), y = Math.sin(u * Math.PI) * this.h; this.v = dt > 0 ? (y - this.y) / dt : 0; this.y = y
    const sq = this.air ? 1.16 - u * .12 : this.k > 0 ? 1 - Math.sin(this.k / d * 1.9) * .3 : 1, ln = this.air ? Math.cos(u * Math.PI) * .24 : this.k > 0 ? .12 : 0
    this.sq += (sq - this.sq) * Math.min(1, 26 * dt); this.lean += (ln - this.lean) * Math.min(1, 18 * dt)
  }
}

export interface Foot { /** ชิ้นเท้า จุดหมุนอยู่ที่พื้น */ o: THREE.Object3D; /** ที่ยืนปกติ ในพิกัดตัว */ home: THREE.Vector3; /** 0/1 ก้าวทีละกลุ่มสลับกัน */ set: 0 | 1; /** ท่อนขาที่ยืดจากสะโพกถึงข้อเท้า */ leg?: { m: THREE.Object3D; hip: THREE.Vector3; ankle: number }; /** วางชิ้นเองแทนค่าปกติ (ขาปู) */ put?: (off: THREE.Vector3, y: number) => void }
interface Live extends Foot { w: THREE.Vector3; from: THREE.Vector3; yaw: number; fy: number; k: number; dur: number; y: number }
/** เท้าหลายข้างที่ปักอยู่กับพื้นโลก ตัวเลยไปไกลพอแล้วจึงยกก้าวตาม */
export class Feet {
  /** ตัวโยกตามก้าว: ยก เอียงข้าง บิดสะโพก */ bob = 0; roll = 0; twist = 0; /** ความเร็วเฉลี่ย (หน่วย/วิ) */ speed = 0; onStep: (at: THREE.Vector3) => void = () => {}
  private f: Live[]; private last = new THREE.Vector3(1e6, 0, 0); private vel = new THREE.Vector3()
  constructor(feet: Foot[], private s: number, private o: { trig: number; max: number; lift: number; fast: number; slow: number }) { this.f = feet.map(q => ({ ...q, w: new THREE.Vector3(), from: new THREE.Vector3(), yaw: 0, fy: 0, k: 1, dur: .3, y: 0 })) }
  /** off = ลอยอยู่ เท้าห้อยตามตัว */
  update(dt: number, pos: THREE.Vector3, yaw: number, off: boolean) {
    const s = this.s, O = this.o, jump = this.last.distanceTo(pos) > 2.6; if (dt > 1e-4 && !jump) this.vel.lerp(pos.clone().sub(this.last).setY(0).divideScalar(dt), Math.min(1, 16 * dt)); if (jump) this.vel.set(0, 0, 0); this.last.copy(pos)
    this.speed = this.vel.length(); const dur = THREE.MathUtils.clamp(O.slow - this.speed / s * .045, O.fast, O.slow), lead = this.vel.clone().multiplyScalar(dur * .5); if (lead.length() > O.max * s * .85) lead.setLength(O.max * s * .85)
    const busy = [0, 1].map(n => this.f.some(q => q.set === n && q.k < 1)); let roll = 0, up = 0, tw = 0
    for (const q of this.f) {
      const H = q.home.clone().multiplyScalar(s).applyAxisAngle(UP, yaw).add(pos).setY(0)
      if (off || jump) { q.w.copy(H); q.k = 1; q.yaw = yaw; q.y = 0 }
      else if (q.k < 1) {
        q.k = Math.min(1, q.k + dt / q.dur); const e = q.k * q.k * (3 - 2 * q.k); q.w.lerpVectors(q.from, H.add(lead), e); q.yaw = q.fy + wrap(yaw - q.fy) * e; q.y = Math.sin(Math.pow(q.k, .85) * Math.PI) * O.lift * (.7 + Math.min(1, this.speed / s / 3) * .5); const side = Math.sign(q.home.x) || 1; roll -= side * q.y; up += q.y
        if (q.k >= 1) { q.y = 0; this.onStep(q.w) }
      } else {
        const d = q.w.distanceTo(H), need = Math.max(O.trig * s, Math.min(O.max * s * .8, this.speed * dur * .42)); if ((d > need || Math.abs(wrap(yaw - q.yaw)) > .6) && !busy[1 - q.set]) { q.k = 0; q.from.copy(q.w); q.fy = q.yaw; q.dur = dur; busy[q.set] = true }
        if (d > O.max * s) q.w.lerpVectors(H, q.w, O.max * s / d)
      }
      const l = q.w.clone().sub(pos).setY(0).applyAxisAngle(UP, -yaw).divideScalar(s); tw += l.clone().sub(q.home).z * (Math.sign(q.home.x) || 1)
      if (q.put) q.put(l.sub(q.home).setY(0), q.y); else { q.o.position.set(l.x, q.y, l.z); q.o.rotation.set(q.k < 1 ? Math.cos(q.k * Math.PI) * .55 : 0, wrap(q.yaw - yaw), 0, 'YXZ') }
      if (q.leg) { const a = q.leg.hip, b = new THREE.Vector3(l.x, q.y + q.leg.ankle, l.z), d = b.clone().sub(a); q.leg.m.position.copy(a).addScaledVector(d, .5); q.leg.m.scale.set(1, d.length(), 1); q.leg.m.quaternion.setFromUnitVectors(UP, d.normalize()) }
    }
    const n = this.f.length / 2, e = Math.min(1, 14 * dt); this.bob += (up / n - this.bob) * e; this.roll += (roll / n - this.roll) * e; this.twist += (tw / n - this.twist) * e
  }
}

/** ผ้าที่ลู่ไปข้างหลังตามแรงลม: ยิ่งต่ำกว่า top ยิ่งปลิวมาก */
export function trailing(m: THREE.Material, top: number) {
  const tail = { value: new THREE.Vector2() }, was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uTail = tail; s.uniforms.uTop = { value: top }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uTail; uniform float uTop;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k = max(0., uTop - position.y) / uTop; transformed.xz += uTail * k * k; transformed.y += length(uTail) * k * k * .22; }') }; m.customProgramCacheKey = () => 'trailing'; return tail
}
