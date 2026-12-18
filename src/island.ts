// ของที่ใช้ร่วมกันทุกเกาะ: ตัวเกาะลอย หญ้า ดอกไม้ หินลอย และระบบชน
import * as THREE from 'three'

/** ตัวชน: วงกลม (x,z,r; r ติดลบ = ขอบเขตห้ามออก) และกล่อง (x0,z0,x1,z1) บนพื้นราบ */
export interface Colliders { circles: [number, number, number][]; boxes: [number, number, number, number][] }
export type Tick = (dt: number, t: number) => void

export const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv }

interface IslandOpts {
  /** สีหญ้า (hue, saturation, lightness) */
  grass?: [number, number, number]
  tufts?: number; petals?: number
  /** คืน false = ห้ามวางหญ้าหรือดอกไม้ตรงนี้ */
  free?: (x: number, z: number) => boolean
  depth?: number; seed?: number
}

/** เกาะลอยรูปจาน: ผิวหญ้าด้านบน หินเรียวลงเป็นกรวย รากเรืองแสงห้อยใต้เกาะ */
export function makeIsland(R: number, o: IslandOpts = {}) {
  const g = new THREE.Group(), [gh, gs, gl] = o.grass ?? [.27, .62, .36], depth = o.depth ?? 11, sd = o.seed ?? 0, free = o.free ?? (() => true)
  const top = new THREE.CylinderGeometry(R, R - .35, .9, Math.max(64, Math.round(R * 6)), 6), tc: number[] = [], tp = top.attributes.position
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), n = noise(x * .35 + sd, z * .35) * .6 + noise(x * 1.3, z * 1.3 + sd) * .4
    const c = y > .44 ? new THREE.Color().setHSL(gh + n * .05, gs, gl + n * .12) : new THREE.Color().setHSL(gh, gs - .07, gl - .08 - (.45 - y) * .12)
    tc.push(c.r, c.g, c.b)
  }
  top.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3))
  const grass = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); grass.position.y = -.45; grass.receiveShadow = true; g.add(grass)
  const rock = new THREE.ConeGeometry(R - .3, depth, 48, 10, true), rp = rock.attributes.position, rc: number[] = []
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), a = Math.atan2(z, x), k = 1 + (noise(a * 4 + 9 + sd, y * .5) - .5) * .35 + (noise(a * 11, y * 1.4) - .5) * .12
    rp.setXYZ(i, x * k, y, z * k); const band = noise(y * .9, a * 2 + sd) * .5 + (y + depth / 2) / depth * .5, c = new THREE.Color().setHSL(.06 + band * .03, .32, .2 + band * .2); rc.push(c.r, c.g, c.b)
  }
  rock.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); rock.rotateX(Math.PI); rock.computeVertexNormals()
  const under = new THREE.Mesh(rock, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); under.position.y = -.9 - depth / 2; g.add(under)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x9be8ff })
  for (let i = 0; i < Math.round(R); i++) { const a = i / R * 6.283 + hash(i, 3 + sd), r = 3 + hash(i, 7) * (R * .6), len = 1 + hash(i, 9) * 2.2, s = new THREE.Mesh(new THREE.ConeGeometry(.07, len, 5), glowMat); s.position.set(Math.cos(a) * r, -1 - (R - r) * depth / R * .75 - len / 2 - hash(i, 1) * 2, Math.sin(a) * r); s.rotation.x = Math.PI; g.add(s) }

  const mt = new THREE.Matrix4(), nT = o.tufts ?? 900
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(.045, .28, 4).translate(0, .14, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), nT)
  let n = 0
  for (let i = 0; n < nT && i < nT * 8; i++) {
    const a = hash(i, 1 + sd) * 6.283, r = Math.sqrt(hash(i, 2 + sd)) * (R - .6), x = Math.cos(a) * r, z = Math.sin(a) * r
    if (!free(x, z)) continue
    mt.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((hash(i, 4) - .5) * .5, hash(i, 5) * 6, (hash(i, 6) - .5) * .5)), new THREE.Vector3(1, .6 + hash(i, 8) * .9, 1)); tufts.setMatrixAt(n, mt)
    tufts.setColorAt(n++, new THREE.Color().setHSL(gh - .02 + hash(i, 9) * .07, .6, .45 + hash(i, 10) * .2))
  }
  tufts.count = n; tufts.castShadow = true; g.add(tufts)
  const nP = o.petals ?? 120, petal = new THREE.InstancedMesh(new THREE.SphereGeometry(.06, 6, 4), new THREE.MeshStandardMaterial({ roughness: .6, emissive: 0x221100 }), nP); n = 0
  for (let i = 0; n < nP && i < nP * 16; i++) { const a = hash(i, 21 + sd) * 6.283, r = 2 + hash(i, 22 + sd) * (R - 3), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z)) continue; mt.makeTranslation(x, .2, z); petal.setMatrixAt(n, mt); petal.setColorAt(n++, new THREE.Color([0xffe06a, 0xff8fb8, 0xffffff, 0x9fd8ff][i % 4])) }
  petal.count = n; g.add(petal)
  return g
}

/** หินลอยรอบเกาะ หมุนช้า ๆ */
export function floaters(root: THREE.Group, count: number, rMin: number, rMax: number, seed = 0): Tick {
  const list: { m: THREE.Mesh; a: number; r: number; y: number; sp: number }[] = [], fm = new THREE.MeshStandardMaterial({ color: 0x7c6a5c, roughness: 1, flatShading: true }), cap = new THREE.MeshStandardMaterial({ color: 0x79c44a, roughness: .9, flatShading: true })
  for (let i = 0; i < count; i++) {
    const s = .5 + hash(i, 41 + seed) * 1.5, m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), fm); m.scale.y = .7; const c = new THREE.Mesh(new THREE.CylinderGeometry(s * .95, s * .8, s * .3, 7), cap); c.position.y = s * .45; m.add(c)
    root.add(m); list.push({ m, a: hash(i, 42 + seed) * 6.283, r: rMin + hash(i, 43 + seed) * (rMax - rMin), y: -6 + hash(i, 44 + seed) * 12, sp: (.02 + hash(i, 45 + seed) * .04) * (i % 2 ? 1 : -1) })
  }
  return (_, t) => { for (const f of list) { const a = f.a + t * f.sp; f.m.position.set(Math.cos(a) * f.r, f.y + Math.sin(t * .5 + f.a) * .5, Math.sin(a) * f.r); f.m.rotation.y = t * f.sp * 3 } }
}

/** ดาวเคราะห์ไกล ๆ เป็นฉากหลังร่วมทุกโซน */
export function planets() {
  const g = new THREE.Group()
  for (const [x, y, z, r, c, ring] of [[-120, 40, -220, 26, 0xff9ad0, true], [180, -30, -160, 14, 0x7ad8ff, false], [60, 90, 230, 9, 0xffd46a, false]] as const) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshStandardMaterial({ color: c, roughness: .8, emissive: c, emissiveIntensity: .25 })); p.position.set(x, y, z); g.add(p)
    if (ring) { const rg = new THREE.Mesh(new THREE.RingGeometry(r * 1.4, r * 2.1, 64), new THREE.MeshBasicMaterial({ color: 0xffd8f0, transparent: true, opacity: .45, side: THREE.DoubleSide })); rg.rotation.set(1.2, .3, 0); p.add(rg) }
  }
  return g
}

/** ดันจุดออกจากสิ่งกีดขวาง */
export function collide(p: THREE.Vector3, r: number, c: Colliders) {
  for (const [x, z, R] of c.circles) {
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-4
    if (R < 0) { const lim = -R - r; if (d > lim) { p.x = x + dx / d * lim; p.z = z + dz / d * lim } }
    else if (d < R + r) { p.x = x + dx / d * (R + r); p.z = z + dz / d * (R + r) }
  }
  for (const [x0, z0, x1, z1] of c.boxes) {
    const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz)
    if (d < r) { if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r } else { const o = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = Math.min(...o); if (m === o[0]) p.x = x0 - r; else if (m === o[1]) p.x = x1 + r; else if (m === o[2]) p.z = z0 - r; else p.z = z1 + r } }
  }
}
