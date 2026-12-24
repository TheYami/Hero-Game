// ปั้นโมเดลด้วยโค้ด: วางก้อนรูปทรงให้หลอมเข้าหากัน (SDF) แล้วแปลงเป็นผิวเรียบพร้อมน้ำหนักกระดูก
import * as THREE from 'three'

export type P3 = [number, number, number]
/** กระดูกแบบแบน: ทุกท่อนอยู่ใต้ตัวละครโดยตรง a = ข้อต่อ, b = ปลาย (ท่าตั้งต้น) */
export interface Joint { name: string; a: THREE.Vector3; b: THREE.Vector3 }
export interface Mat { color: number; metal?: number; rough?: number; /** เส้นลาวาเรืองแสง 0..1 */ glow?: number; /** ไล่สีตามความสูง */ to?: [color: number, y0: number, y1: number] }
interface Blob { d: (x: number, y: number, z: number) => number; lo: P3; hi: P3; k: number; bones: string[]; m: Mat; cut: boolean }

export class Sculpt {
  blobs: Blob[] = []
  private bones: string[] = []; private m: Mat = { color: 0xffffff }
  /** ก้อนต่อจากนี้ติดกับกระดูกและวัสดุนี้ */
  on(bones: string | string[], m?: Mat) { this.bones = Array.isArray(bones) ? bones : [bones]; if (m) this.m = m; return this }
  mat(m: Mat) { this.m = m; return this }
  private push(d: Blob['d'], c: P3, r: number, k: number, cut = false) { this.blobs.push({ d, lo: [c[0] - r, c[1] - r, c[2] - r], hi: [c[0] + r, c[1] + r, c[2] + r], k, bones: this.bones, m: this.m, cut }); return this }
  /** ทรงรี · k = ระยะที่หลอมกับก้อนก่อนหน้า */
  ell(c: P3, r: P3, k = .03, rot: P3 = [0, 0, 0], cut = false) {
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).transpose().elements, [cx, cy, cz] = c, [a, b, d] = r, m = Math.min(a, b, d)
    return this.push((x, y, z) => {
      x -= cx; y -= cy; z -= cz; const X = e[0] * x + e[4] * y + e[8] * z, Y = e[1] * x + e[5] * y + e[9] * z, Z = e[2] * x + e[6] * y + e[10] * z
      const k0 = Math.hypot(X / a, Y / b, Z / d), k1 = Math.hypot(X / a / a, Y / b / b, Z / d / d); return k1 < 1e-6 ? -m : k0 * (k0 - 1) / k1
    }, c, Math.max(...r), k, cut)
  }
  cut(c: P3, r: P3, k = .02, rot?: P3) { return this.ell(c, r, k, rot, true) }
  /** กล่องขอบมน */
  box(c: P3, s: P3, round: number, k = .02, rot: P3 = [0, 0, 0], cut = false) {
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).transpose().elements, [cx, cy, cz] = c
    return this.push((x, y, z) => {
      x -= cx; y -= cy; z -= cz; const X = Math.abs(e[0] * x + e[4] * y + e[8] * z) - s[0] + round, Y = Math.abs(e[1] * x + e[5] * y + e[9] * z) - s[1] + round, Z = Math.abs(e[2] * x + e[6] * y + e[10] * z) - s[2] + round
      return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - round
    }, c, Math.hypot(...s), k, cut)
  }
  /** ท่อโค้งผ่านจุด [x,y,z,รัศมี] · flat = แบนตามแนว n ด้วยสัดส่วน f, groove = ร่องเส้นผม */
  tube(pts: [number, number, number, number][], k = .02, o: { flat?: [P3, number]; groove?: number; n?: number } = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), N = pts.length === 2 ? 1 : (o.n ?? pts.length * 3), q: number[] = []
    for (let i = 0; i <= N; i++) { const t = i / N, v = cv.getPoint(t), f = t * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(f)), u = f - j; q.push(v.x, v.y, v.z, pts[j][3] + (pts[j + 1][3] - pts[j][3]) * u) }
    const lo: P3 = [9, 9, 9], hi: P3 = [-9, -9, -9]; for (let i = 0; i < q.length; i += 4) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], q[i + a] - q[i + 3]); hi[a] = Math.max(hi[a], q[i + a] + q[i + 3]) }
    const n = o.flat ? new THREE.Vector3(...o.flat[0]).normalize() : undefined, f = o.flat?.[1] ?? 1, g = o.groove ?? 0
    const d = (x: number, y: number, z: number) => {
      let best = 1e3
      for (let i = 0; i < q.length - 4; i += 4) {
        const ax = q[i], ay = q[i + 1], az = q[i + 2], bx = q[i + 4] - ax, by = q[i + 5] - ay, bz = q[i + 6] - az, px = x - ax, py = y - ay, pz = z - az, h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1))), r = q[i + 3] + (q[i + 7] - q[i + 3]) * h
        const vx = px - bx * h, vy = py - by * h, vz = pz - bz * h; let e: number
        if (n) { const s = vx * n.x + vy * n.y + vz * n.z, l2 = vx * vx + vy * vy + vz * vz, w = Math.sqrt(Math.max(0, l2 - s * s)); e = (Math.sqrt(w * w + (s / f) ** 2) - r) * (Math.abs(s) > w * f ? f : 1); if (g) { const tx = by * n.z - bz * n.y, ty = bz * n.x - bx * n.z, tz = bx * n.y - by * n.x, L = Math.hypot(tx, ty, tz) || 1; e += g * r * (Math.cos((vx * tx + vy * ty + vz * tz) / L / (r || 1) * 7.5) * .5 + .5) } }
        else e = Math.sqrt(vx * vx + vy * vy + vz * vz) - r
        if (e < best) best = e
      }
      return best
    }
    this.blobs.push({ d, lo, hi, k, bones: this.bones, m: this.m, cut: false }); return this
  }
  /** ทำซ้ำก้อนตั้งแต่ลำดับ from ไปอีกฝั่ง สลับชื่อกระดูกลงท้าย R/L */
  mirror(from: number) {
    const sw = (b: string) => b.endsWith('R') ? b.slice(0, -1) + 'L' : b.endsWith('L') ? b.slice(0, -1) + 'R' : b
    for (const b of this.blobs.slice(from)) this.blobs.push({ ...b, d: (x, y, z) => b.d(-x, y, z), lo: [-b.hi[0], b.lo[1], b.lo[2]], hi: [-b.lo[0], b.hi[1], b.hi[2]], bones: b.bones.map(sw) }); return this
  }
  dist(x: number, y: number, z: number) { let f = 1e3; for (const b of this.blobs) f = join(f, b.d(x, y, z), b.k, b.cut); return f }

  /** แปลงเป็นผิว (surface nets) ช่องละ h เมตร */
  build(h: number, joints: Joint[]) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const b of this.blobs) if (!b.cut) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], b.lo[a] - 3 * h); hi[a] = Math.max(hi[a], b.hi[a] + 3 * h) }
    const N = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / h) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(1e3), at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
    for (const b of this.blobs) {
      const mg = b.k + 2.5 * h, r = [0, 1, 2].map(a => [Math.max(0, Math.floor((b.lo[a] - mg - lo[a]) / h)), Math.min(N[a] - 1, Math.ceil((b.hi[a] + mg - lo[a]) / h))])
      for (let k = r[2][0]; k <= r[2][1]; k++) for (let j = r[1][0]; j <= r[1][1]; j++) for (let i = r[0][0]; i <= r[0][1]; i++) { const q = at(i, j, k); if (b.cut && F[q] > 1) continue; F[q] = join(F[q], b.d(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h), b.k, b.cut) }
    }
    const pos: number[] = [], idx: number[] = [], id = new Int32Array(F.length).fill(-1), C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]]
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const v = C.map(c => F[at(i + c[0], j + c[1], k + c[2])]); let s = 0; for (const x of v) if (x < 0) s++; if (!s || s === 8) continue
      let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; n++ }
      id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h)
    }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d) }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const f = F[at(i, j, k)] < 0
      if (f !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !f)
      if (f !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !f)
      if (f !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !f)
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    // สี โลหะ และน้ำหนักกระดูกของแต่ละจุด มาจากก้อนที่อยู่ใกล้สุด
    const n = pos.length / 3, col = new Float32Array(n * 3), surf = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), J = new Map(joints.map((j, i) => [j.name, i])), c = new THREE.Color(), c2 = new THREE.Color(), solid = this.blobs.filter(b => !b.cut)
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const near: [number, Blob][] = []; let m = 1e3
      for (const b of solid) { if (x < b.lo[0] - .1 || x > b.hi[0] + .1 || y < b.lo[1] - .1 || y > b.hi[1] + .1 || z < b.lo[2] - .1 || z > b.hi[2] + .1) continue; const d = b.d(x, y, z); if (d < m) m = d; near.push([d, b]) }
      let W = 0, R = 0, G = 0, B = 0, M = 0, U = 0, L = 0; const bw = new Map<number, number>()
      for (const [d, b] of near) {
        const e = d - m; if (e < h * 2) { const w = Math.exp(-e / (h * .35)); W += w; c.set(b.m.color); if (b.m.to) c.lerp(c2.set(b.m.to[0]), THREE.MathUtils.smoothstep(y, Math.min(b.m.to[1], b.m.to[2]), Math.max(b.m.to[1], b.m.to[2])) * (b.m.to[2] > b.m.to[1] ? 1 : -1) + (b.m.to[2] > b.m.to[1] ? 0 : 1)); R += c.r * w; G += c.g * w; B += c.b * w; M += (b.m.metal ?? 0) * w; U += (b.m.rough ?? .75) * w; L += (b.m.glow ?? 0) * w }
        const w = Math.exp(-e / .018); if (w > .02) skin(x, y, z, b.bones, joints, J, w, bw)
      }
      col.set([R / W, G / W, B / W], i * 3); surf.set([M / W, U / W, L / W], i * 3)
      const top = [...bw].sort((a, b) => b[1] - a[1]).slice(0, 4), S = top.reduce((a, b) => a + b[1], 0) || 1; top.forEach(([b, w], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = w / S })
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g
  }
}
function join(a: number, b: number, k: number, cut: boolean) {
  if (cut) { const h = Math.max(k - Math.abs(a + b), 0) / k; return Math.max(a, -b) + h * h * k * .25 }
  const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25
}
const seg = (x: number, y: number, z: number, j: Joint) => { const bx = j.b.x - j.a.x, by = j.b.y - j.a.y, bz = j.b.z - j.a.z, px = x - j.a.x, py = y - j.a.y, pz = z - j.a.z, h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1))); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) }
function skin(x: number, y: number, z: number, bones: string[], joints: Joint[], J: Map<string, number>, w: number, out: Map<number, number>) {
  const ds = bones.map(b => { const i = J.get(b); if (i === undefined) throw new Error('ไม่มีกระดูก ' + b); return [i, 1 / (seg(x, y, z, joints[i]) + .012) ** 4] as const }), s = ds.reduce((a, b) => a + b[1], 0); for (const [i, v] of ds) out.set(i, (out.get(i) ?? 0) + w * v / s)
}

/** ช่อผม/เส้นที่ปลายแหลมคม: กวาดหน้าตัดรูปเลนส์ไปตามเส้นโค้ง [x,y,z,ครึ่งกว้าง] · n = ทิศที่หันออก */
export interface Lock { p: [number, number, number, number][]; n: P3; thick?: number; bones: string[]; c: [number, number]; rough?: number }
export function strands(locks: Lock[], joints: Joint[], sides = 12, segs = 6) {
  const pos: number[] = [], col: number[] = [], surf: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], J = new Map(joints.map((j, i) => [j.name, i])), A = sides, a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color()
  for (const l of locks) {
    const cv = new THREE.CatmullRomCurve3(l.p.map(q => new THREE.Vector3(q[0], q[1], q[2])), false, 'centripetal'), N = l.p.length * segs, base = pos.length / 3, n0 = new THREE.Vector3(...l.n).normalize(); a.set(l.c[0]); b.set(l.c[1])
    for (let i = 0; i <= N; i++) {
      const t = i / N, v = cv.getPoint(t), T = cv.getTangent(t), f = t * (l.p.length - 1), k = Math.min(l.p.length - 2, Math.floor(f)), u = f - k, w = THREE.MathUtils.lerp(l.p[k][3], l.p[k + 1][3], u * u * (3 - 2 * u)), n = n0.clone().addScaledVector(T, -n0.dot(T)).normalize(), s = new THREE.Vector3().crossVectors(T, n), bw = new Map<number, number>()
      skin(v.x, v.y, v.z, l.bones, joints, J, 1, bw); const top = [...bw].sort((x, y) => y[1] - x[1]).slice(0, 4), S = top.reduce((x, y) => x + y[1], 0)
      for (let j = 0; j <= A; j++) { const q = j / A * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), z = y * (l.thick ?? .45) * (y < 0 ? .5 : 1) * (1 - .16 * Math.cos(x * 9)); pos.push(v.x + (s.x * x + n.x * z) * w, v.y + (s.y * x + n.y * z) * w, v.z + (s.z * x + n.z * z) * w); c.copy(a).lerp(b, Math.min(1, t * 1.15)).multiplyScalar(1 - .2 * Math.abs(x) ** 3 + .07 * Math.cos(x * 9)); col.push(c.r, c.g, c.b); surf.push(0, l.rough ?? .42, 0); for (let e = 0; e < 4; e++) { si.push(top[e]?.[0] ?? 0); sw.push((top[e]?.[1] ?? 0) / S) } }
      if (i < N) for (let j = 0; j < A; j++) { const q = base + i * (A + 1) + j; idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1) }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.Float32BufferAttribute(surf, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals(); return g
}

/** วัสดุของตัวละครที่ปั้น: โลหะ/ความมันรายจุด เส้นลาวา ขอบแสง และแสงวาบตอนโดนตี */
export function clay(o: { rim?: number; rimK?: number; lava?: number; double?: boolean; self?: number } = {}) {
  const u = { uFlash: { value: new THREE.Color(0) }, uTime: { value: 0 }, uRim: { value: new THREE.Color(o.rim ?? 0xdfe8ff) }, uRimK: { value: o.rimK ?? .35 }, uLava: { value: new THREE.Color(o.lava ?? 0xff4a14) }, uHeat: { value: 1 }, uSelf: { value: o.self ?? 0 } }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: .8, side: o.double ? THREE.DoubleSide : THREE.FrontSide })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vRest = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSurf; varying vec3 vRest; uniform vec3 uFlash, uRim, uLava; uniform float uTime, uRimK, uHeat, uSelf;
      vec3 h3(vec3 p){ p = vec3(dot(p, vec3(127.1,311.7,74.7)), dot(p, vec3(269.5,183.3,246.1)), dot(p, vec3(113.5,271.9,124.6))); return fract(sin(p) * 43758.5453); }
      float vein(vec3 x){ vec3 n = floor(x), f = fract(x); float a = 8., b = 8.; for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 g = vec3(i, j, k), r = g + h3(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.x;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fr = pow(clamp(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.), 3.);
      totalEmissiveRadiance += uRim * fr * uRimK + uFlash + diffuseColor.rgb * uSelf;
      if (vSurf.z > .01) { float v = vein(vRest * 6.5); float core = smoothstep(.09, .0, v), halo = smoothstep(.34, .0, v); totalEmissiveRadiance += uLava * (core * 3.2 + halo * .35) * vSurf.z * uHeat * (.8 + .25 * sin(uTime * 2.2 + vRest.y * 5.)); }`)
  }
  return { m, u }
}
