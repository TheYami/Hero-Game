// ชิ้นส่วนของราชาสไลม์: แขนเมือกที่สะบัดเหมือนแส้ และวงคลื่นเยลลี่
import * as THREE from 'three'

const N = 22, S = 14
/** แขนเมือก: ท่ออ่อนสร้างใหม่ทุกเฟรมจากมุมโคนแขน ปลายลากตามหลังตามแรงเหวี่ยง */
export class SlimeArm {
  mesh: THREE.Mesh; pts = Array.from({ length: N + 1 }, () => new THREE.Vector3()); private prev = Array.from({ length: N + 1 }, () => new THREE.Vector3()); private fresh = true
  constructor(mat: THREE.Material) {
    const g = new THREE.BufferGeometry(), idx: number[] = []
    for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array((N + 1) * (S + 1) * 3), 3))
    for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
    g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false
  }
  static r(k: number) { const cap = k > .86 ? Math.sqrt(Math.max(0, 1 - ((k - .86) / .14) ** 2)) : 1; return (.5 - .2 * Math.min(1, k * 1.6) + .34 * Math.exp(-(((k - .84) / .13) ** 2))) * cap }
  hide() { this.mesh.visible = false; this.fresh = true }
  /** yaw/pitch ทิศโคนแขน · lag มุมที่ปลายแขนตามหลัง (แนวนอน, แนวตั้ง) */
  pose(o: THREE.Vector3, yaw: number, pitch: number, len: number, lag = 0, lagP = 0) {
    this.pts.forEach((p, i) => this.prev[i].copy(p))
    const g = this.mesh.geometry, P = g.attributes.position as THREE.BufferAttribute, Q = g.attributes.normal as THREE.BufferAttribute, p = o.clone(), d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), n = new THREE.Vector3()
    this.mesh.position.copy(o); this.mesh.visible = len > .3
    for (let i = 0; i <= N; i++) {
      const k = i / N, a = yaw + lag * k * k, q = pitch + lagP * k * k; d.set(Math.sin(a) * Math.cos(q), Math.sin(q), Math.cos(a) * Math.cos(q)); if (i) p.addScaledVector(d, len / N); p.y = Math.max(p.y, .35); this.pts[i].copy(p)
      side.set(Math.cos(a), 0, -Math.sin(a)); up.crossVectors(d, side); const r = SlimeArm.r(k)
      for (let j = 0; j <= S; j++) { const t = j / S * 6.2832; n.copy(side).multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t)); P.setXYZ(i * (S + 1) + j, p.x - o.x + n.x * r, p.y - o.y + n.y * r, p.z - o.z + n.z * r); n.addScaledVector(d, k > .86 ? (k - .86) * 6 : 0).normalize(); Q.setXYZ(i * (S + 1) + j, n.x, n.y, n.z) }
    }
    P.needsUpdate = Q.needsUpdate = true; if (this.fresh) { this.fresh = false; this.pts.forEach((x, i) => this.prev[i].copy(x)) }
  }
  /** แขนกวาดผ่านตัวผู้เล่นในเฟรมนี้ไหม (ไล่ระหว่างเฟรม กันทะลุตอนเหวี่ยงเร็ว) */
  hits(h: THREE.Vector3) {
    const q = new THREE.Vector3()
    for (let i = 5; i <= N; i++) { const r = SlimeArm.r(Math.min(i / N, .9)); for (let s = 1; s <= 4; s++) { q.lerpVectors(this.prev[i], this.pts[i], s / 4); if (Math.hypot(q.x - h.x, q.z - h.z) < r + .3 && q.y + r * .7 > h.y && q.y - r < h.y + 1.5) return true } }
    return false
  }
  get tip() { return this.pts[N - 2] }
}

const SEG = 112, PRO = 7
export const waveMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .12, clearcoat: 1, clearcoatRoughness: .05, transparent: true, opacity: .86, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .1, envMapIntensity: .8 })
/** วงคลื่นเยลลี่ที่วิ่งออกจากตัวบอส */
export class JellyWave {
  mesh: THREE.Mesh; r: number
  constructor(at: THREE.Vector3, r: number, private spd: number, /** เส้นผ่านศูนย์กลางลาน */ private end: number, color: THREE.Color | null, /** กลางลานที่คลื่นยุบลงเมื่อถึงขอบ */ private mid: { x: number; z: number } = { x: 0, z: 0 }) {
    const g = new THREE.BufferGeometry(), idx: number[] = [], col: number[] = [], c = new THREE.Color(); this.r = r
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < PRO; j++) { if (color) c.copy(color); else c.setHSL((i / SEG * 2) % 1, .85, .6); c.lerp(new THREE.Color(1, 1, 1), j / PRO * .25); col.push(c.r, c.g, c.b); if (i < SEG && j < PRO - 1) { const a = i * PRO + j; idx.push(a, a + PRO, a + 1, a + 1, a + PRO, a + PRO + 1) } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * PRO * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
    this.mesh = new THREE.Mesh(g, waveMat); this.mesh.frustumCulled = false; this.mesh.position.set(at.x, 0, at.z); this.shape(0)
  }
  private shape(t: number) {
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, ox = this.mesh.position.x - this.mid.x, oz = this.mesh.position.z - this.mid.z, R = this.end / 2
    for (let i = 0; i <= SEG; i++) { const a = i / SEG * 6.28319, w = 1 + Math.sin(a * 16 + t * 9) * .09 + Math.sin(a * 7 - t * 6) * .08, sn = Math.sin(a), cs = Math.cos(a), h = .95 * THREE.MathUtils.clamp((R + .6 - Math.hypot(ox + sn * this.r, oz + cs * this.r)) / 1.6, 0, 1) - .06; for (let j = 0; j < PRO; j++) { const q = j / (PRO - 1), r = this.r - 1 + q * 1.35 + Math.sin(q * Math.PI) * .25; P.setXYZ(i * PRO + j, sn * r, h < 0 ? -3 : Math.sin(Math.pow(q, 1.5) * Math.PI) * h * w, cs * r) } }
    P.needsUpdate = true; this.mesh.geometry.computeVertexNormals()
  }
  /** คืน false เมื่อคลื่นหมดแล้ว */
  tick(dt: number, t: number) { this.r += this.spd * dt; this.shape(t); return this.r < this.end }
  hits(h: THREE.Vector3) { return h.y < .55 && Math.abs(Math.hypot(h.x - this.mesh.position.x, h.z - this.mesh.position.z) - this.r) < .5 }
}
