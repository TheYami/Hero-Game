// ทุ่งตะเกียงดับ: แมพกว้างทางตะวันตกของหมู่บ้าน ต้นตอของหมอกอยู่สุดทาง
// เดินเข้าจากตะวันออก · ตะเกียงชำระหมอกสามดวงเปิดทางไปหาปีศาจตะเกียงหมอก · ไร่ร้างทางใต้มีหุ่นไล่กาเฝ้าคริสตัล
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { signpost } from './forest.ts'
import { hash, makeIsland, noise, type Colliders } from './island.ts'
import { Kit, STONE2, WOOD } from './kingdom.ts'
import { rimAll, softDot } from './look.ts'
import { fogWall, Mist } from './mist.ts'
import { Grove, rock } from './nature.ts'

const R = 156, WIDE = 5
export interface Plot { x: number; z: number; r: number }
export type LampId = 'bell' | 'eye' | 'grave'
export const LAMPS: LampId[] = ['bell', 'eye', 'grave']
export const MOOR_IN = new THREE.Vector3(134, 0, 0), MOOR_EXIT = new THREE.Vector3(139, 0, 0)
/** ลานของตะเกียงแต่ละดวง: ลานระฆัง ลานรูปปั้น สุสาน */
export const LAMP_AT: Record<LampId, Plot> = { bell: { x: 14, z: -92, r: 15 }, eye: { x: 4, z: 92, r: 15 }, grave: { x: -62, z: -68, r: 18 } }
/** ที่อยู่ของตัวใหญ่ */
export const DEN = { keeper: LAMP_AT.grave, crow: { x: -58, z: 72, r: 18 }, lantern: { x: -120, z: 0, r: 20 } }
export const FOG_GATE = new THREE.Vector3(-88, 0, 0)
const HUB = { x: 14, z: 0, r: 15 }, POND = { x: 88, z: -52, r: 13 }, PATCH = { x: 88, z: 52, r: 13 }
const PLOTS: Plot[] = [{ x: 134, z: 0, r: 10 }, { x: 96, z: 5, r: 9 }, HUB, POND, PATCH, ...Object.values(LAMP_AT), DEN.crow, DEN.lantern, { x: -40, z: 4, r: 12 }, { x: 52, z: -84, r: 8 }, { x: 50, z: 84, r: 8 }]
const COPSES: Plot[] = [{ x: 19, z: 7, r: 3 }, { x: 92, z: -48, r: 3 }, { x: -43, z: 8, r: 2.4 }, { x: 56, z: -3, r: 2.6 }, { x: -28, z: 96, r: 2.6 }]
const ROADS: [number, number][][] = [
  [[140, 0], [116, 2], [96, 5], [56, -4], [14, 0]], [[14, 0], [20, -34], [8, -62], [14, -92]], [[14, 0], [8, 32], [18, 62], [4, 92]], [[14, 0], [-14, 6], [-40, 4], [-66, -2], [-88, 0], [-120, 0]],
  [[14, -92], [-22, -96], [-46, -84], [-62, -68]], [[-62, -68], [-54, -34], [-40, 4]], [[4, 92], [-28, 96], [-58, 72]], [[-58, 72], [-50, 36], [-40, 4]], [[96, 5], [94, -26], [88, -52], [52, -84], [14, -92]], [[96, 5], [92, 28], [88, 52], [50, 84], [4, 92]], [[88, -52], [56, -40], [20, -34]], [[88, 52], [52, 42], [18, 62]],
]
/** ผีที่เฝ้าแต่ละจุด: x, z, ผีหมอก, ผีตะเกียง, ผีใหญ่ */
export const HAUNTS: [number, number, number, number, number][] = [
  [98, 6, 2, 0, 0], [70, -2, 2, 1, 0], [12, -4, 2, 1, 0], [92, -56, 2, 1, 0], [86, 50, 1, 2, 0], [54, -40, 2, 0, 0], [54, 42, 2, 0, 0], [50, -84, 1, 1, 0], [50, 84, 1, 1, 0],
  [14, -52, 2, 1, 0], [14, 52, 2, 1, 0], [-20, -96, 1, 0, 1], [-28, 90, 1, 0, 1], [-54, -30, 2, 1, 0], [-50, 38, 2, 1, 0], [-40, 0, 1, 1, 1], [-70, -2, 2, 0, 0],
]
export type LootKind = 'crystal' | 'bomb' | 'brew' | 'stone'
/** ของที่ตกอยู่ตามทุ่ง: เก็บได้ครั้งเดียว */
export const LOOT: { id: string; x: number; z: number; kind: LootKind; n: number }[] = [
  { id: 'a', x: 95, z: -58, kind: 'crystal', n: 1 }, { id: 'b', x: 97, z: 58, kind: 'crystal', n: 1 }, { id: 'c', x: 24, z: -101, kind: 'crystal', n: 1 }, { id: 'd', x: -5, z: 101, kind: 'crystal', n: 1 }, { id: 'e', x: 51, z: -89, kind: 'crystal', n: 1 }, { id: 'f', x: 49, z: 89, kind: 'crystal', n: 1 }, { id: 'g', x: -47, z: 10, kind: 'crystal', n: 1 }, { id: 'h', x: 23, z: 8, kind: 'crystal', n: 1 }, { id: 'i', x: -73, z: -78, kind: 'crystal', n: 2 }, { id: 'j', x: -69, z: 82, kind: 'crystal', n: 2 },
  { id: 'k', x: 80, z: -57, kind: 'bomb', n: 3 }, { id: 'l', x: 52, z: 38, kind: 'bomb', n: 3 }, { id: 'm', x: -24, z: -99, kind: 'brew', n: 1 }, { id: 'n', x: 79, z: 48, kind: 'brew', n: 1 }, { id: 'o', x: -49, z: 32, kind: 'stone', n: 1 }, { id: 'p', x: -22, z: 97, kind: 'bomb', n: 3 },
]
const roadRaw = (x: number, z: number) => { let d = 1e9; for (const r of ROADS) for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], bx = r[i][0] - ax, bz = r[i][1] - az, k = THREE.MathUtils.clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, Math.hypot(ax + bx * k - x, az + bz * k - z)) } return d }
const GN = R * 4 + 1, bake = (f: (x: number, z: number) => number) => {
  const d = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) d[j * GN + i] = f(i / 2 - R, j / 2 - R)
  return (x: number, z: number) => { const u = THREE.MathUtils.clamp((x + R) * 2, 0, GN - 1.001), v = THREE.MathUtils.clamp((z + R) * 2, 0, GN - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * GN + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + GN] * (1 - a) + d[k + GN + 1] * a) * b }
}
const road = bake(roadRaw)
/** ระยะถึงขอบดงไม้ ติดลบ = เดินได้ */
export const edge = bake((x, z) => {
  const blob = (g: Plot, i: number, k: number) => { const a = Math.atan2(x - g.x, z - g.z), s = i * 2.7 + g.z; return Math.hypot(g.x - x, g.z - z) - g.r * (1 + (Math.sin(a * 2 + s) * .13 + Math.sin(a * 3 + s * 2.1) * .1 + Math.sin(a * 5 + s * 1.3) * .05) * k) }
  const melt = (a: number, b: number) => { const h = Math.max(6 - Math.abs(a - b), 0) / 6; return Math.min(a, b) - h * h * 1.5 }
  let d = road(x, z) - WIDE - (noise(x * .07 + 11, z * .07 + 31) - .5) * 5; PLOTS.forEach((g, i) => { d = melt(d, blob(g, i, g === DEN.lantern ? .4 : 1)) }); COPSES.forEach((g, i) => { d = Math.max(d, -blob(g, i, .7)) })
  if (Math.abs(x - FOG_GATE.x) < 6) d = Math.max(d, Math.abs(z) - 5) // ช่องแคบหน้าลานบอส
  return d + (noise(x * .3 + 50, z * .3 + 9) - .5) * 1.1
})

export function moorMap() {
  const n = R * 4, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), D = im.data, mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k)))
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = i / 2 - R, Z = j / 2 - R, d = edge(X, Z), q = (j * n + i) * 4; if (d > 5 || Math.hypot(X, Z) > R) { D[q + 3] = 0; continue } let k = mix([122, 134, 128], [206, 190, 172], 1.3 - road(X, Z) * .42); k = d > 0 ? mix([50, 52, 74], [24, 24, 42], d / 5) : d > -.9 ? mix(k, [44, 46, 62], .55) : k; D[q] = k[0]; D[q + 1] = k[1]; D[q + 2] = k[2]; D[q + 3] = d > 0 ? 255 * Math.min(1, (5 - d) / 3) : 255 }
  x.putImageData(im, 0, 0); return { image: c, R }
}
/** สีของระฆังสี่ใบ */
export const TONES = [0xff7a5a, 0xffd35a, 0x6ae0a0, 0x7ab8ff]
export const BELLS = TONES.map((_, i) => { const a = i / 4 * 6.283 + .785, L = LAMP_AT.bell; return { x: L.x + Math.sin(a) * 6.2, z: L.z + Math.cos(a) * 6.2 } })
export const EYES = [0, 1, 2].map(i => { const a = i / 3 * 6.283 + .4, L = LAMP_AT.eye; return { x: L.x + Math.sin(a) * 6.6, z: L.z + Math.cos(a) * 6.6, home: a + Math.PI } })

export function buildMoor() {
  const root = new THREE.Group(), dot = softDot(), col: Colliders = { circles: [], boxes: [], field: edge }, keep = [...PLOTS]
  root.add(makeIsland({
    R, seed: 23, clumps: 330000, flowers: 2600, tall: 1, dark: 0x3c5a58, mid: 0x6d8068, light: 0xb0a878, soil: 0x7a6a62, span: R * 2.1, tile: 12, grows: (x, z) => edge(x, z) < 3,
    dirt: (x, z) => { if (edge(x, z) > 1) return 0; let d = 1.1 - road(x, z) * .6; for (const p of [LAMP_AT.bell, LAMP_AT.eye, LAMP_AT.grave, DEN.lantern]) d = Math.max(d, 1.3 - Math.hypot(x - p.x, z - p.z) * .2 + (noise(x * .4, z * .4) - .5)); return Math.max(0, d) * (1 - THREE.MathUtils.smoothstep(edge(x, z), -.5, 1)) },
    tone: (x, z, c) => { const f = 1 - THREE.MathUtils.smoothstep(Math.hypot(DEN.crow.x - x, DEN.crow.z - z), 14, 26), p = 1 - THREE.MathUtils.smoothstep(Math.hypot(PATCH.x - x, PATCH.z - z), 9, 18), b = 1 - THREE.MathUtils.smoothstep(Math.hypot(DEN.lantern.x - x, DEN.lantern.z - z), 16, 34); if (f + p > 0) c.lerp(new THREE.Color(.5, .34, .1), Math.min(.75, f + p)); if (b > 0) c.lerp(new THREE.Color(.09, .07, .16), b * .7) },
  }, 24))

  // ---------- ต้นไม้ ----------
  const grove = new Grove(); root.add(grove.root); const LEAF = [0x4a6a6a, 0x6a7a5a, 0x8a6a4a, 0x5a5a7a, 0x7a8a6a], leaf = (i: number) => LEAF[Math.floor(hash(i, 40) * LEAF.length)], placed = new Map<string, [number, number][]>(), cell = (v: number) => Math.floor(v / 4)
  const free = (x: number, z: number, gap: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of placed.get(`${cell(x) + i},${cell(z) + j}`) ?? []) if (Math.hypot(a - x, b - z) < gap) return false; const k = `${cell(x)},${cell(z)}`; if (!placed.has(k)) placed.set(k, []); placed.get(k)!.push([x, z]); return true }
  const back: { x: number; z: number; s: number; color: number }[] = [], low: typeof back = [], spot = (i: number, a: number) => { const t = hash(i, a) * 6.283, r = Math.sqrt(hash(i, a + 1)) * (R - 2); return [Math.cos(t) * r, Math.sin(t) * r] }
  for (let i = 0, n = 0; i < 78000; i++) { const [x, z] = spot(i, 201), d = edge(x, z); if (d > 1 && d < 3 && free(x, z, 2.7)) grove.tree(x, z, .9 + hash(i, 203) * .55, n++, leaf(i)) }
  for (let i = 0; i < 52000; i++) { const [x, z] = spot(i, 211), d = edge(x, z); if (d >= 3 && d < 11 && free(x, z, 2.9)) back.push({ x, z, s: 1.1 + hash(i, 213) * .7, color: leaf(i) }); if (d > .35 && d < 1.3 && hash(i, 214) < .7) low.push({ x, z, s: .7 + hash(i, 215) * .6, color: leaf(i + 7) }) }
  grove.many('tree', back); grove.many('bush', low)
  for (let i = 0; i < 8000; i++) { const [x, z] = spot(i, 221), d = edge(x, z); if (d > -.4 && d < .5 && hash(i, 223) < .3) root.add(rock(x, z, .3 + hash(i, 224) * .7, i)) }

  // ---------- ของประกอบฉาก รวมเป็นก้อนละเขต ----------
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, flatShading: true, envMapIntensity: .6, side: THREE.DoubleSide }), SOLID = (x: number, z: number, r: number) => { col.circles.push([x, z, r]) }, kits: Kit[] = [], kit = () => { const k = new Kit(); kits.push(k); return k }
  const post = (k: Kit, x: number, z: number, a: number) => { k.at(x, 0, z, a); k.add(new THREE.CylinderGeometry(.07, .1, 2.7, 7), 0x3a3238, [0, 1.35, 0], [0, 0, .05]).box(.75, .07, .07, 0x3a3238, [.3, 2.6, 0]).add(new THREE.ConeGeometry(.24, .2, 6), 0x2c2830, [.6, 2.46, 0]).add(new THREE.CylinderGeometry(.15, .13, .34, 6), 0x5a5c6e, [.6, 2.2, 0]).add(new THREE.CylinderGeometry(.19, .19, .05, 6), 0x2c2830, [.6, 2.0, 0]); SOLID(x, z, .17) }
  // เสาตะเกียงที่ดับอยู่ริมทาง
  const pk = kit(); ROADS.forEach((r, n) => { for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], [bx, bz] = r[i], L = Math.hypot(bx - ax, bz - az); for (let s = 9; s < L - 6; s += 17) { const side = (Math.floor(s / 17) + n) % 2 ? 1 : -1, x = ax + (bx - ax) * s / L - (bz - az) / L * 3.6 * side, z = az + (bz - az) * s / L + (bx - ax) / L * 3.6 * side; if (edge(x, z) < -.8 && Math.abs(x - FOG_GATE.x) > 8 && keep.every(p => Math.hypot(p.x - x, p.z - z) > p.r * .7)) post(pk, x, z, s) } } })
  // หลุมศพในสุสานกับลานระฆัง
  const graves = (k: Kit, p: Plot, n: number, r0: number, seed: number) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + hash(i, seed) * .3, r = r0 + hash(i, seed + 1) * (p.r - r0 - 1.2), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (road(x, z) < 3 || edge(x, z) > -.7) continue; k.at(x, 0, z, a + Math.PI + (hash(i, seed + 2) - .5) * .5); const t = (hash(i, seed + 3) - .5) * .24, h = .8 + hash(i, seed + 4) * .5
    if (i % 3) k.box(.78, h, .2, 0x8a8c9a, [0, h / 2, 0], [t, 0, t]).add(new THREE.CylinderGeometry(.39, .39, .2, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2 + Math.PI), 0x8a8c9a, [-t * h, h - .02, t * h], [t, 0, t]); else k.box(.17, 1.4, .17, 0x7c7e8c, [0, .7, 0], [t, 0, t]).box(.8, .17, .17, 0x7c7e8c, [0, 1.02, 0], [t, 0, t])
    k.add(new THREE.SphereGeometry(.6, 12, 6, 0, 6.283, 0, 1.57).scale(.75, .28, 1.5), 0x4a403c, [0, 0, 1]); SOLID(x, z, .45) } }
  const gk = kit(); graves(gk, LAMP_AT.grave, 30, 12.2, 31); graves(gk, LAMP_AT.bell, 13, 9.6, 41); graves(gk, { x: -40, z: 4, r: 12 }, 7, 7.5, 51)
  // ซากกังหันกลางทุ่ง
  const m = kit().at(HUB.x + 6.5, 0, HUB.z - 7.5, -.7); for (let i = 0; i < 8; i++) m.add(new THREE.CylinderGeometry(1.9 - i * .1, 2 - i * .1, .76, 12, 1), i % 2 ? 0x9a92a0 : 0x8a8290, [0, .38 + i * .75, 0], [0, i * .3, 0]); m.add(new THREE.ConeGeometry(1.75, 1.7, 12), 0x5a3a48, [.1, 6.7, 0], [.08, 0, .1]).box(.9, 1.5, .2, 0x3a2a28, [0, .75, 1.92]); m.add(new THREE.CylinderGeometry(.14, .14, 1.2, 8), WOOD, [0, 5.4, 1.4], [1.57, 0, 0])
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + .5, L = i === 2 ? 1.6 : 3.4; m.box(.14, L, .1, WOOD, [Math.sin(a) * L / 2, 5.4 + Math.cos(a) * L / 2, 2], [0, 0, -a]); if (i !== 2) for (let j = 0; j < 4; j++) if (hash(i, j) > .25) m.box(.9, .5, .03, 0xb8ac9c, [Math.sin(a) * (1 + j * .62) + Math.cos(a) * .4, 5.4 + Math.cos(a) * (1 + j * .62) - Math.sin(a) * .4, 2.02], [0, 0, -a]) } SOLID(HUB.x + 6.5, HUB.z - 7.5, 2.3)
  // ไร่ฟักทองกับไร่ข้าวโพดร้างของหุ่นไล่กา
  const f = kit(); const pump = (x: number, z: number, s: number, i: number) => { f.at(x, 0, z, i); for (let j = 0; j < 6; j++) f.add(new THREE.SphereGeometry(.3 * s, 10, 8).scale(.62, .85, 1), j % 2 ? 0xe8802a : 0xd06a1c, [Math.sin(j * 1.047) * .2 * s, .26 * s, Math.cos(j * 1.047) * .2 * s], [0, j * 1.047, 0], .05); f.add(new THREE.CylinderGeometry(.04 * s, .06 * s, .22 * s, 6), 0x4a6a34, [0, .56 * s, 0], [.2, 0, .2]); if (s > 1.1) SOLID(x, z, .42 * s) }
  for (let i = 0; i < 26; i++) { const a = hash(i, 61) * 6.283, r = 3.5 + hash(i, 62) * 8, x = PATCH.x + Math.sin(a) * r, z = PATCH.z + Math.cos(a) * r; if (edge(x, z) < -.8 && road(x, z) > 1.8) pump(x, z, .7 + hash(i, 63) * 1, i) } for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, x = DEN.crow.x + Math.sin(a) * 15, z = DEN.crow.z + Math.cos(a) * 15; if (edge(x, z) < -.7 && road(x, z) > 3) pump(x, z, 1 + hash(i, 64) * .6, i) }
  const stalk = new THREE.CylinderGeometry(.03, .05, 2.1, 5).translate(0, 1.05, 0), blade = new THREE.PlaneGeometry(.12, 1, 1, 3); { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getY(i) + .5) ** 2) * .4) } const L0: THREE.BufferGeometry[] = [stalk.toNonIndexed()]; for (let i = 0; i < 5; i++) L0.push(blade.clone().translate(0, .5, 0).rotateX(.7).rotateY(i * 2.4).translate(0, .5 + i * .3, 0).toNonIndexed()); const cornG = mergeGeometries(L0), corn: THREE.Matrix4[] = []
  for (let i = 0; i < 900; i++) { const a = hash(i, 71) * 6.283, r = 15.5 + hash(i, 72) * 7, x = DEN.crow.x + Math.sin(a) * r, z = DEN.crow.z + Math.cos(a) * r; if (edge(x, z) > 2.5 || edge(x, z) < -1.6 || road(x, z) < WIDE - .6) continue; corn.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((hash(i, 73) - .5) * .2, hash(i, 74) * 6, (hash(i, 75) - .5) * .2)), new THREE.Vector3(1, .8 + hash(i, 76) * .5, 1))) }
  const cm = new THREE.InstancedMesh(cornG, new THREE.MeshStandardMaterial({ color: 0xc0a050, roughness: .9, side: THREE.DoubleSide }), Math.max(1, corn.length)); corn.forEach((q, i) => cm.setMatrixAt(i, q)); cm.castShadow = cm.receiveShadow = true; cm.computeBoundingSphere(); root.add(cm)
  // บ่อน้ำดำ
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4.4, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c2c40, roughness: .06, metalness: .3 })); pool.position.set(POND.x - 3, .05, POND.z + 3); root.add(pool); SOLID(POND.x - 3, POND.z + 3, 4.1); const rk = kit(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, r = 4.3 + hash(i, 81) * .5; rk.at(pool.position.x + Math.sin(a) * r, 0, pool.position.z + Math.cos(a) * r, i); if (i % 3) rk.add(new THREE.DodecahedronGeometry(.2 + hash(i, 82) * .22, 0), STONE2, [0, .08, 0]); else for (let j = 0; j < 4; j++) rk.add(new THREE.CylinderGeometry(.012, .02, 1.2, 4), 0x7a8a5a, [j * .1 - .15, .6, hash(j, i) * .2], [(hash(j, i) - .5) * .3, 0, .1 * j - .15]).add(new THREE.CapsuleGeometry(.04, .16, 2, 6), 0x6a4a2c, [j * .1 - .15 - (.1 * j - .15) * .6, 1.18, 0]) }
  // ลานปีศาจ: วงเสาหินดำ โซ่ และตะเกียงแตก
  const bk = kit(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .22, x = DEN.lantern.x + Math.sin(a) * 18.3, z = DEN.lantern.z + Math.cos(a) * 18.3, h = 2.4 + hash(i, 91) * 3; if (Math.abs(z) < 5 && x > DEN.lantern.x) continue; bk.at(x, 0, z, a); for (let j = 0; j < h / .8; j++) bk.box(1.05 - j * .09, .82, 1 - j * .08, 0x4c4860, [(hash(i, j) - .5) * .1, .4 + j * .8, 0], [0, (hash(j, i) - .5) * .25, 0]); bk.add(new THREE.CylinderGeometry(.2, .16, .44, 6), 0x7a78a0, [0, h + .55, 0]); SOLID(x, z, .75) }
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { bk.at(FOG_GATE.x, 0, s * 5.2, 0); bk.box(1.3, .9, 1.2, j % 2 ? 0x5a5670 : 0x4c4860, [0, .45 + j * .9, 0], [0, (hash(j, s) - .5) * .2, 0]) } for (const s of [-1, 1]) SOLID(FOG_GATE.x, s * 5.2, .8)
  bk.at(FOG_GATE.x, 0, 0); for (let i = 0; i < 11; i++) { const a = i / 10 * Math.PI; bk.box(.9, 1, 1.5, 0x4c4860, [0, 4.6 + Math.sin(a) * 1.4, Math.cos(a) * 5.2], [Math.PI / 2 - a, 0, 0]) }
  for (const k of kits) if (k.parts.length) root.add(k.mesh(mat))

  // ---------- ตะเกียงชำระหมอกสามดวง ----------
  const flameM = new THREE.SpriteMaterial({ map: dot, color: 0xffb050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const beamM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(1.3, .75, .3) } }, vertexShader: 'varying float vY, vF; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vY, vF; uniform float uK, uT; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC * pow(max(1. - vY, 0.), 1.3) * vF * vF * (.5 + .1 * sin(vY * 40. - uT * 3.)) * uK, 1.); }' })
  const lamps = {} as Record<LampId, { on: boolean; k: number; core: THREE.MeshBasicMaterial; halo: THREE.Sprite; beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }>
  for (const id of LAMPS) {
    const p = LAMP_AT[id], g = new THREE.Group(), k = new Kit(); g.position.set(p.x, 0, p.z); root.add(g); k.at(0, 0, 0)
    for (const [r, h, y] of [[1.5, .3, .15], [1.15, .3, .45], [.5, 1.1, 1.1], [.85, .2, 1.7]]) k.add(new THREE.CylinderGeometry(r * .94, r, h, 8), 0x8a88a0, [0, y, 0]); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(.08, 1.1, .08, 0x5a4a3a, [Math.sin(a) * .56, 2.35, Math.cos(a) * .56]) } k.add(new THREE.ConeGeometry(.9, .7, 6), 0x4a3c50, [0, 3.2, 0]).add(new THREE.SphereGeometry(.14, 10, 8), 0xd8a848, [0, 3.62, 0]); g.add(k.mesh(mat))
    const core = new THREE.MeshBasicMaterial({ color: 0x4a4c60 }), c = new THREE.Mesh(new THREE.OctahedronGeometry(.34, 1).scale(1, 1.4, 1), core), halo = new THREE.Sprite(flameM.clone()), beam = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.3, 70, 18, 1, true).translate(0, 37, 0), beamM()); c.position.y = halo.position.y = 2.35; g.add(c, halo, beam); lamps[id] = { on: false, k: 0, core, halo, beam }; SOLID(p.x, p.z, 1.55)
  }
  // ระฆังสี่ใบ
  const bronze = (c: number) => new THREE.MeshStandardMaterial({ color: new THREE.Color(0xb08a4a).lerp(new THREE.Color(c), .45), metalness: .75, roughness: .35, emissive: c, emissiveIntensity: 0, side: THREE.DoubleSide }), bellG = new THREE.LatheGeometry([[0, .72], [.16, .7], [.24, .56], [.28, .3], [.36, .1], [.46, 0], [.42, 0]].map(p => new THREE.Vector2(p[0], p[1])), 24)
  const bells = BELLS.map((b, i) => { const k = new Kit().at(0, 0, 0), g = new THREE.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = Math.atan2(LAMP_AT.bell.x - b.x, LAMP_AT.bell.z - b.z); for (const s of [-1, 1]) k.box(.16, 2.3, .16, WOOD, [s * .75, 1.15, 0]); k.box(1.9, .18, .22, WOOD, [0, 2.3, 0]).box(1.7, .16, .5, STONE2, [0, .08, 0]); g.add(k.mesh(mat)); const m = bronze(TONES[i]), hang = new THREE.Group(), o = new THREE.Mesh(bellG, m); o.position.y = -.95; o.scale.setScalar(1.25); o.castShadow = true; hang.position.y = 2.2; hang.add(o); g.add(hang); root.add(g); SOLID(b.x, b.z, .55); return { m, hang, k: 0 } })
  // รูปปั้นนกฮูกสามตัว ตาส่องแสง
  const eyes = EYES.map(e => { const k = new Kit().at(0, 0, 0), g = new THREE.Group(), head = new THREE.Group(); g.position.set(e.x, 0, e.z); root.add(g); k.add(new THREE.CylinderGeometry(.62, .74, .9, 8), 0x7c7a90, [0, .45, 0]); g.add(k.mesh(mat)); const h = new Kit().at(0, 0, 0); h.add(new THREE.SphereGeometry(.5, 14, 11).scale(.95, 1.25, .85), 0x9a98ac, [0, 1.45, 0]).add(new THREE.SphereGeometry(.42, 14, 10), 0xa8a6ba, [0, 2.1, .04]).add(new THREE.ConeGeometry(.08, .2, 6), 0xd8a848, [0, 2.02, .48], [1.9, 0, 0]); for (const s of [-1, 1]) h.add(new THREE.ConeGeometry(.12, .34, 5), 0x9a98ac, [s * .27, 2.5, 0], [0, 0, -s * .3]).add(new THREE.SphereGeometry(.4, 10, 8).scale(.3, 1.1, .8), 0x86849a, [s * .46, 1.45, -.05]).add(new THREE.CylinderGeometry(.15, .15, .06, 14), 0x5a586c, [s * .17, 2.16, .4], [1.57, 0, 0]); head.add(h.mesh(mat))
    const glow = new THREE.MeshBasicMaterial({ color: 0x8ab8ff }); for (const s of [-1, 1]) { const y = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), glow); y.position.set(s * .17, 2.16, .45); head.add(y) } const beam = new THREE.Mesh(new THREE.CylinderGeometry(.34, .1, 1, 14, 1, true).translate(0, .5, 0).rotateX(Math.PI / 2), beamM()); beam.position.set(0, 2.16, .45); beam.material.uniforms.uC.value.set(.35, .7, 1.4); head.add(beam); g.add(head); SOLID(e.x, e.z, .8); return { head, glow, beam, home: e.home, turn: 0, now: e.home } })

  // ---------- หมอกปิดทาง ป้าย ละออง ----------
  const wall = fogWall(12, 7, 0x3c3260, 0x9a90c8); wall.root.position.copy(FOG_GATE); wall.root.rotation.y = Math.PI / 2; root.add(wall.root); const bar: [number, number, number, number] = [FOG_GATE.x - 1, -7, FOG_GATE.x + 1, 7]; col.boxes.push(bar)
  for (const [t, x, z, r] of [['หมู่บ้านสายหมอก', 136, -3.6, -Math.PI / 2], ['ลานระฆัง', 26, -11, Math.PI / 2], ['ลานนกฮูก', 21, 12, Math.PI / 2], ['สุสานเก่า', -31, -3, Math.PI / 2], ['ไร่ร้าง', -33, 11, Math.PI / 2]] as const) { const s = signpost(t); s.position.set(x, 0, z); s.rotation.y = r; root.add(s); SOLID(x, z, .25) }
  const mist = new Mist(dot, 0x8a86a8, 40, 48); root.add(mist.root)
  const nW = 60, wp = new Float32Array(nW * 3), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); const wisps = new THREE.Points(wg, new THREE.PointsMaterial({ map: dot, color: 0x9ad0ff, size: .32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); wisps.frustumCulled = false; root.add(wisps)

  // ---------- ของที่ตกอยู่ ----------
  const HUE: Record<LootKind, number> = { crystal: 0x7ae8ff, bomb: 0xff8a3a, brew: 0xd87aff, stone: 0x7affb0 }, loot = LOOT.map(l => { const g = new THREE.Group(), gem = lootMesh(l.kind), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: HUE[l.kind], transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(1.7); g.add(gem, halo); g.position.set(l.x, .8, l.z); root.add(g); return { ...l, g } })

  rimAll(root, 0xb8c0ff, 3, .24)
  const far: { o: THREE.Object3D; x: number; z: number; r: number }[] = []; let look = 0
  root.traverse(o => { if (!(o instanceof THREE.Mesh)) return
    if (o.geometry instanceof THREE.InstancedBufferGeometry) { const s = o.geometry.boundingSphere; if (s && s.radius < 30) far.push({ o, x: s.center.x, z: s.center.z, r: 50 }) }
    else if (o.parent === grove.root) { const s = o instanceof THREE.InstancedMesh ? o.boundingSphere : null; far.push({ o, x: s ? s.center.x : o.position.x, z: s ? s.center.z : o.position.z, r: s ? 66 + s.radius : 58 }) } })
  for (const q of far) { q.o.updateMatrix(); q.o.matrixAutoUpdate = false }
  let open = 0, want = 0, clear = false
  return {
    root, col, bells, eyes, loot, occlude: grove.occlude.bind(grove),
    /** ตะเกียงที่ติดแล้ว หมอกหน้าลานบอสเปิดไหม และหมอกทั้งทุ่งหายแล้วไหม */
    set(on: LampId[], cleared: boolean, now = false) { for (const id of LAMPS) { lamps[id].on = on.includes(id); if (now) lamps[id].k = +lamps[id].on } clear = cleared; const o = on.length >= 3 || cleared; want = o ? 1 : 0; if (now) open = want; bar[1] = o ? 900 : -7; bar[3] = o ? 901 : 7; mist.power = cleared ? 0 : 1; wisps.visible = !cleared },
    tick(dt: number, t: number, at: THREE.Vector3) {
      open += (want - open) * Math.min(1, .9 * dt); wall.tick(t, open); mist.tick(dt, t, at)
      for (const id of LAMPS) { const l = lamps[id], d = Math.hypot(LAMP_AT[id].x - at.x, LAMP_AT[id].z - at.z); l.k += ((l.on ? 1 : 0) - l.k) * Math.min(1, 1.5 * dt); l.core.color.setRGB(.07 + l.k * 2.4, .075 + l.k * 1.1, .12 + l.k * .25); l.halo.scale.setScalar((2.4 + Math.sin(t * 6) * .25) * l.k + .01); l.halo.material.opacity = l.k * .9; l.beam.visible = l.k > .02 && !clear; l.beam.material.uniforms.uK.value = l.k * THREE.MathUtils.smoothstep(d, 8, 22); l.beam.material.uniforms.uT.value = t }
      for (const b of bells) { b.k = Math.max(0, b.k - dt * 1.1); b.m.emissiveIntensity = b.k * 1.7; b.hang.rotation.x = Math.sin(t * 9) * b.k * .5 }
      for (const e of eyes) { const to = e.home + e.turn * Math.PI / 2; let d = to - e.now; d = Math.atan2(Math.sin(d), Math.cos(d)); e.now += d * Math.min(1, 6 * dt); e.head.rotation.y = e.now; const hit = e.turn % 4 === 0; e.glow.color.set(hit ? 0xffc060 : 0x8ab8ff); const u = e.beam.material.uniforms; u.uK.value = 1; u.uT.value = t; u.uC.value.setRGB(...(hit ? [1.5, .85, .3] : [.35, .7, 1.4]) as [number, number, number]); e.beam.scale.set(1, 1, hit ? 5.6 : 8) }
      for (const l of loot) { const v = l.g.visible && Math.hypot(l.x - at.x, l.z - at.z) < 45; l.g.children[0].rotation.y = t * 1.5; l.g.children[1].visible = l.g.children[0].visible = v; l.g.position.y = .8 + Math.sin(t * 2 + l.x) * .1 }
      if (wisps.visible) { for (let i = 0; i < nW; i++) { const W = 42, wrap = (v: number, c: number) => c + ((v - c + W / 2) % W + W) % W - W / 2; wp.set([wrap(hash(i, 81) * W + Math.sin(t * .3 + i) * 2, at.x), .4 + hash(i, 82) * 2.6 + Math.sin(t * .8 + i * 2) * .4, wrap(hash(i, 83) * W + Math.cos(t * .27 + i) * 2, at.z)], i * 3) } wg.attributes.position.needsUpdate = true }
      if ((look -= dt) <= 0) { look = .25; const more = clear ? 26 : 0; for (const q of far) q.o.visible = Math.hypot(q.x - at.x, q.z - at.z) < q.r + more }
    },
  }
}
export type Moor = ReturnType<typeof buildMoor>

/** รูปของเก็บ: คริสตัล ระเบิด ยาพลัง หินกลับกองไฟ */
export function lootMesh(kind: LootKind | 'flask' | 'mana') {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0, x = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, 0); o.castShadow = true; g.add(o); return o }, gem = (c: number, e = .6) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .1, clearcoat: 1, flatShading: true, emissive: c, emissiveIntensity: e })
  if (kind === 'crystal') { const m = gem(0x7ae8ff, .5); add(new THREE.OctahedronGeometry(.2).scale(1, 1.8, 1), m); add(new THREE.OctahedronGeometry(.11).scale(1, 1.8, 1), m, -.14, .2).rotation.z = -.4; add(new THREE.OctahedronGeometry(.1).scale(1, 1.8, 1), m, -.16, -.18).rotation.z = .4 }
  else if (kind === 'bomb') { add(new THREE.SphereGeometry(.2, 18, 14), new THREE.MeshStandardMaterial({ color: 0x2a2632, roughness: .35, metalness: .4 })); add(new THREE.CylinderGeometry(.07, .08, .09, 10), new THREE.MeshStandardMaterial({ color: 0xd8a848, metalness: .9, roughness: .3 }), .21); add(new THREE.CylinderGeometry(.014, .014, .14, 6), new THREE.MeshStandardMaterial({ color: 0xe8dcc0 }), .31); add(new THREE.SphereGeometry(.045, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1, .25) }), .39) }
  else if (kind === 'brew' || kind === 'flask' || kind === 'mana') { add(new THREE.SphereGeometry(.16, 18, 14), gem(kind === 'mana' ? 0x3a8aff : kind === 'brew' ? 0xc85aff : 0xff8a2a, .7)); add(new THREE.CylinderGeometry(.05, .07, .2, 12), new THREE.MeshPhysicalMaterial({ color: 0xf0e0ff, transparent: true, opacity: .6 }), .2); add(new THREE.CylinderGeometry(.06, .05, .08, 10), new THREE.MeshStandardMaterial({ color: 0x8a5a34 }), .32) }
  else { add(new THREE.DodecahedronGeometry(.2, 0).scale(1, 1.15, .6), new THREE.MeshStandardMaterial({ color: 0x5a7a70, roughness: .7, flatShading: true })); const r = add(new THREE.TorusGeometry(.09, .022, 6, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2, 1) })); r.position.z = .13 }
  return g
}
