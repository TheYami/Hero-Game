// ของที่ใช้ร่วมกันทุกเกาะ: ตัวเกาะลอย หญ้า ดอกไม้ หินลอย และระบบชน
import * as THREE from 'three'
import { groundTop, meadow, type Meadow } from './nature.ts'

/** ตัวชน: วงกลม (x,z,r; r ติดลบ = ขอบเขตห้ามออก) และกล่อง (x0,z0,x1,z1) บนพื้นราบ */
export interface Colliders { circles: [number, number, number][]; boxes: [number, number, number, number][]; /** ระยะถึงขอบเขตที่เดินได้ (ติดลบ = อยู่ข้างใน) ใช้กับแมพที่ไม่เป็นวงกลม */ field?: (x: number, z: number) => number }
export type Tick = (dt: number, t: number) => void

export const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1), su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv }

/** เกาะลอย: ผิวหญ้าขอบมน หินผาเป็นชั้นเรียวลง รากเรืองแสงห้อยใต้เกาะ */
export function makeIsland(o: Meadow, depth = 11) {
  const g = new THREE.Group(), R = o.R, sd = o.seed
  g.add(groundTop(o), meadow(o))
  const rock = new THREE.CylinderGeometry(R - .25, R * .1, depth, 72, 14, true), rp = rock.attributes.position, rc: number[] = [], a0 = new THREE.Color(0x6d5a6e), b0 = new THREE.Color(0xb98f6c), c = new THREE.Color()
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), a = Math.atan2(z, x), h = (y + depth / 2) / depth, cx = Math.cos(a), cz = Math.sin(a)
    const k = (1 + (noise(cx * 4 + 9 + sd, cz * 4 + y * .35) - .5) * .4 * (1.2 - h) + (noise(cx * 11, cz * 11 + y * 1.2) - .5) * .14) * (1 + Math.sin(h * Math.PI) * .12)
    rp.setXYZ(i, x * k, y, z * k); const band = noise(y * 1.6, cx * 1.5 + sd); c.copy(a0).lerp(b0, band).multiplyScalar(.45 + h * .6); rc.push(c.r, c.g, c.b)
  }
  rock.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); rock.computeVertexNormals()
  const under = new THREE.Mesh(rock, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, envMapIntensity: .5 })); under.position.y = -.55 - depth / 2; g.add(under)
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x9be8ff })
  for (let i = 0; i < Math.round(R); i++) { const a = i / R * 6.283 + hash(i, 3 + sd), r = 3 + hash(i, 7) * (R * .6), len = 1 + hash(i, 9) * 2.2, s = new THREE.Mesh(new THREE.ConeGeometry(.07, len, 5), glowMat); s.position.set(Math.cos(a) * r, -1 - (R - r) * depth / R * .9 - len / 2, Math.sin(a) * r); s.rotation.x = Math.PI; g.add(s) }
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

/** ดันจุดออกจากสิ่งกีดขวาง */
export function collide(p: THREE.Vector3, r: number, c: Colliders) {
  if (c.field) for (let i = 0; i < 3; i++) {
    const f = c.field(p.x, p.z) + r; if (f <= 0) break
    const gx = c.field(p.x + .15, p.z) - c.field(p.x - .15, p.z), gz = c.field(p.x, p.z + .15) - c.field(p.x, p.z - .15), g = Math.hypot(gx, gz) || 1; p.x -= gx / g * f; p.z -= gz / g * f
  }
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
