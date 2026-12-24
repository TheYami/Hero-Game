// แส้ราชาสไลม์: ด้ามมงกุฎทอง เส้นแส้เป็นวุ้นสีรุ้งที่ห้อยแกว่งเองตามแรง และเหวี่ยงตามท่าตอนโจมตี
import * as THREE from 'three'

const N = 60, S = 10, REST = 2.1
/** ท่าของเส้นแส้ ณ เวลา k (0..1) · face = ทิศที่หันหน้า */
export interface Lash { kind: 'sweep' | 'back' | 'crack' | 'spin' | 'grab'; k: number; face: number; reach: number; /** ปลายแส้ของท่ารัด */ to?: THREE.Vector3 }
const ss = THREE.MathUtils.smoothstep, clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** รัศมีของเส้นตามระยะจากด้าม ปลายพองเป็นหยดเมือก */
const thick = (k: number) => (.115 - .065 * Math.pow(k, .8) + .11 * Math.exp(-(((k - .95) / .035) ** 2))) * (k > .985 ? .35 : 1)
function lashMat() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .1, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.1 }); m.userData.rim = true
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rimW = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.2); totalEmissiveRadiance += diffuseColor.rgb * (.4 + rimW * 1.1);') }
  m.customProgramCacheKey = () => 'lash'; return m
}
/** ท่อตามแนวจุด */
class Tube {
  geo = new THREE.BufferGeometry()
  constructor() {
    const idx: number[] = [], col: number[] = [], c = new THREE.Color(); for (const n of ['position', 'normal']) this.geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array((N + 1) * (S + 1) * 3), 3))
    for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { c.setHSL((.95 + i / N * .82) % 1, .9, .56); col.push(c.r, c.g, c.b); if (i < N && j < S) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) } }
    this.geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); this.geo.setIndex(idx)
  }
  set(pts: THREE.Vector3[], o: THREE.Vector3, slim = 1) {
    const P = this.geo.attributes.position as THREE.BufferAttribute, Q = this.geo.attributes.normal as THREE.BufferAttribute, d = new THREE.Vector3(), x = new THREE.Vector3(1, 0, 0), y = new THREE.Vector3(), n = new THREE.Vector3()
    for (let i = 0; i <= N; i++) {
      d.subVectors(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]); if (d.lengthSq() < 1e-8) d.set(0, -1, 0); d.normalize(); x.addScaledVector(d, -x.dot(d)); if (x.lengthSq() < 1e-4) x.set(d.y, -d.x, .01); x.normalize(); y.crossVectors(x, d); const r = thick(i / N) * slim
      for (let j = 0; j <= S; j++) { const a = j / S * 6.2832, q = i * (S + 1) + j; n.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, -Math.sin(a)); P.setXYZ(q, pts[i].x - o.x + n.x * r, pts[i].y - o.y + n.y * r, pts[i].z - o.z + n.z * r); Q.setXYZ(q, n.x, n.y, n.z) }
    }
    P.needsUpdate = Q.needsUpdate = true
  }
}

/** ด้าม: หนังพัน มงกุฎทองครอบโคนแส้ อัญมณี (แกน +y ชี้ออกจากกำปั้น) */
function handle(mat: THREE.Material) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .24, envMapIntensity: 1.4 }), wrap = new THREE.MeshStandardMaterial({ color: 0x5a2a6a, roughness: .75 }), gem = new THREE.MeshPhysicalMaterial({ color: 0xff3a7a, roughness: .08, clearcoat: 1, emissive: 0xff2a6a, emissiveIntensity: .5 })
  const root = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .5, 12).translate(0, .02, 0), wrap); root.name = 'SlimeWhip'
  const add = (g: THREE.BufferGeometry, m: THREE.Material, y: number, x = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); root.add(o); return o }
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.053, .011, 6, 16).rotateX(Math.PI / 2 + .25), gold, -.14 + i * .1)
  add(new THREE.SphereGeometry(.075, 14, 10), gold, -.27); add(new THREE.OctahedronGeometry(.05), gem, -.36); add(new THREE.CylinderGeometry(.13, .09, .1, 20), gold, .3)
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(new THREE.ConeGeometry(.034, .15, 8), gold, .42, Math.cos(a) * .12, Math.sin(a) * .12); add(new THREE.SphereGeometry(.024, 8, 6), i % 2 ? gem : gold, .5, Math.cos(a) * .12, Math.sin(a) * .12) }
  // เส้นแส้ขดเป็นวง ใช้ตอนถ่ายรูปไอคอนเท่านั้น
  const t = new Tube(), pts = Array.from({ length: N + 1 }, (_, i) => { const k = i / N, a = -2.5 - k * 9.2, r = .56 - k * .3, on = Math.min(1, i / 3); return new THREE.Vector3((.45 + Math.cos(a) * r) * on, THREE.MathUtils.lerp(.34, .9 + Math.sin(a) * r, on), k * .2) }); t.set(pts, new THREE.Vector3())
  const coil = new THREE.Mesh(t.geo, mat); coil.name = 'coil'; coil.visible = false; root.add(coil)
  root.traverse(o => { o.castShadow = true }); return root
}

export class Whip {
  private mat = lashMat(); handle = handle(this.mat); mesh: THREE.Mesh; pts = Array.from({ length: N + 1 }, () => new THREE.Vector3()); private old = Array.from({ length: N + 1 }, () => new THREE.Vector3()); private tube = new Tube(); private w = 0; private len = REST; private fresh = true; private t = 0; private held = 1
  constructor() { this.mesh = new THREE.Mesh(this.tube.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false }
  get tip() { return this.pts[N - 1] }
  /** แนวเส้นแส้ของท่านี้: ปลายวิ่งตามหลังโคนเหมือนแส้จริง */
  private path(o: THREE.Vector3, L: Lash) {
    const out: THREE.Vector3[] = [], p = o.clone(), d = new THREE.Vector3(), { k, face } = L, len = L.reach * 1.06
    if (L.kind === 'grab') {
      const to = L.to ?? o.clone().add(new THREE.Vector3(Math.sin(face) * L.reach, -.2, Math.cos(face) * L.reach)), go = k < .5 ? ss(k, 0, .42) : 1 - ss(k, .55, 1) * .85, side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face)), wob = (1 - ss(k, .3, .5)) * .5
      for (let i = 0; i <= N; i++) { const s = i / N, q = o.clone().lerp(to, s * go); q.addScaledVector(side, Math.sin(s * 9 - k * 26) * wob * s * go).setY(q.y + Math.sin(s * Math.PI) * .3 * go); if (L.to && s > .84) { const a = (s - .84) / .16 * 7; q.x += Math.cos(a) * .55 * go; q.z += Math.sin(a) * .55 * go } out.push(q) } return out
    }
    for (let i = 0; i <= N; i++) {
      const s = i / N; let yaw = face, pitch = 0, ext = 1
      if (L.kind === 'sweep' || L.kind === 'back') { const m = L.kind === 'sweep' ? 1 : -1, u = clamp01(k * 1.35 - s * .35), e = u * u * (3 - 2 * u); yaw += m * (-2.1 + e * 3.7); pitch = -.1 - .12 * s + Math.sin(e * Math.PI) * .1; ext = .45 + .55 * ss(k, .05, .4) - .5 * ss(k, .82, 1) }
      else if (L.kind === 'crack') { const u = clamp01(k * 1.5 - s * .5), e = u * u * u; pitch = 2.7 - e * 3.05 + (e > .98 ? (1 - s) * .1 : 0); ext = .55 + .45 * ss(k, .2, .6) - .45 * ss(k, .86, 1) }
      else { yaw += k * Math.PI * 6 - s * 1.9; pitch = .16 - s * .5; ext = ss(k, 0, .12) * (1 - ss(k, .9, 1) * .6) }
      d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); if (i) p.addScaledVector(d, len * ext / N); p.y = Math.max(p.y, .07); out.push(p.clone())
    }
    return out
  }
  /** ตอนถือเฉย ๆ: ม้วนเป็นห่วงห้อยจากมือ ปลายห้อยสั้น ๆ · face = ทิศที่ตัวละครหัน */
  private coil(o: THREE.Vector3, out: THREE.Vector3, face: number) {
    const f = new THREE.Vector3(Math.sin(face), 0, Math.cos(face)), side = new THREE.Vector3(f.z, 0, -f.x), pts: THREE.Vector3[] = [], fist = o.clone().addScaledVector(out, -.3), R = Math.min(.215, Math.max(.1, (fist.y - .14) / 2)), sway = Math.sin(this.t * 1.7) * .03
    for (let i = 0; i <= N; i++) {
      const s = i / N, a = Math.min(1, Math.max(0, s - .08) / .82) * Math.PI * 2 * 3.1, turn = a / 6.283, tail = Math.max(0, s - .9) / .1, r = R * (1 - .13 * Math.abs(Math.sin(turn * 2.1 + .4))), hang = fist.clone().addScaledVector(f, Math.sin(a) * r * .84 + tail * .03).addScaledVector(side, .07 - turn * .066 + Math.sin(a + .6) * .012); hang.y += (Math.cos(a) - 1) * r - tail * .2; hang.addScaledVector(f, (hang.y - fist.y) * sway * 3)
      pts.push(s < .08 ? o.clone().lerp(hang, ss(s, 0, .08)) : hang)
    } return pts
  }
  /** o = โคนแส้, out = ทิศที่ด้ามชี้ */
  update(dt: number, o: THREE.Vector3, out: THREE.Vector3, L?: Lash, face = 0) {
    this.t += dt; this.held += ((L ? 0 : 1) - this.held) * Math.min(1, (L ? 30 : 6) * dt)
    this.mesh.position.copy(o); if (this.fresh || this.pts[0].distanceTo(o) > 6) { this.fresh = false; this.pts.forEach((p, i) => { p.copy(o).setY(Math.max(.07, o.y - i / N * REST)); this.old[i].copy(p) }) }
    this.w += ((L ? 1 : 0) - this.w) * Math.min(1, (L ? 26 : 9) * dt); this.len += ((L ? L.reach : REST) - this.len) * Math.min(1, (L ? 20 : 7) * dt)
    if (!L && dt > 0 && this.held > .25) { // เก็บเข้ามือ
      const want = this.coil(o, out, face), k = Math.min(1, .04 + ((this.held - .25) / .75) ** 2); this.pts.forEach((p, i) => { this.old[i].copy(p); p.lerp(want[i], k) })
    } else if (dt > 0) {
      // ห้อยตามแรงโน้มถ่วง
      const v = new THREE.Vector3(), keep = Math.pow(.05, dt); for (let i = 1; i <= N; i++) { const p = this.pts[i]; v.subVectors(p, this.old[i]).multiplyScalar(keep).clampLength(0, .5); this.old[i].copy(p); p.add(v); p.y -= 13 * dt * dt }
      if (L) { const want = this.path(o, L), k = Math.min(1, this.w + .15); this.pts.forEach((p, i) => p.lerp(want[i], k)) }
      const seg = this.len / N; for (let it = 0; it < (L ? 1 : 10); it++) {
        this.pts[0].copy(o); if (!L) this.pts[1].lerp(o.clone().addScaledVector(out, seg), .6)
        for (let i = 1; i <= N; i++) { const a = this.pts[i - 1], b = this.pts[i]; if (!L) { v.subVectors(b, a); const d = v.length() || 1e-4, f = (d - seg) / d; if (i > 1) { a.addScaledVector(v, f * .5); b.addScaledVector(v, -f * .5) } else b.addScaledVector(v, -f) } if (b.y < .07) { b.y = .07; this.old[i].x += (b.x - this.old[i].x) * .3; this.old[i].z += (b.z - this.old[i].z) * .3 } }
      }
    }
    this.pts[0].copy(o); this.tube.set(this.pts, o, 1 - .62 * Math.max(0, this.held - .2) / .8)
  }
}
