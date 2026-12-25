// ชายฝั่งเรือดำ: แมพกว้างทางตะวันออกของเมืองท่า เดินเข้าจากตะวันตก ทะเลอยู่ทางใต้
// ซากเรือ (ธงสัญญาณ) · ถ้ำน้ำขึ้นน้ำลง (เสาจันทรากับแพ) · เขื่อนกันคลื่นไปแหลมประภาคาร · เกาะเล็กกับสันทรายที่โผล่เฉพาะน้ำลง
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { charmMesh } from './charms.ts'
import { signpost } from './forest.ts'
import type { CharmId } from './gear.ts'
import { hash, makeIsland, noise, type Colliders } from './island.ts'
import { Kit, STONE2, WOOD } from './kingdom.ts'
import { rimAll, softDot } from './look.ts'
import { Mist } from './mist.ts'
import { lootMesh, type LootKind, type Plot } from './moor.ts'
import { Grove, rock } from './nature.ts'
import { makeSea, SEA, shoreMap } from './sea.ts'
import { shipModel, loom } from './ship.ts'

const R = 136, WIDE = 5, FLAT = 4.2
export const COAST_IN = new THREE.Vector3(-116, 0, -8), COAST_EXIT = new THREE.Vector3(-121, 0, -8)
/** ลานซากเรือ แหลมประภาคาร */
export const WRECK: Plot = { x: -28, z: 21, r: 18 }, CAPE: Plot = { x: 84, z: 78, r: 16 }
/** ถ้ำสามห้อง: ปากถ้ำ ห้องแพ (เดินไปได้ตอนน้ำลง) ห้องไฟวิญญาณ (นั่งแพไปตอนน้ำขึ้น) */
export const CAVES: Plot[] = [{ x: 60, z: -26, r: 10 }, { x: 84, z: -40, r: 9 }, { x: 107, z: -14, r: 9 }]
export const ISLET: Plot = { x: -76, z: 63, r: 8 }, SPIT: Plot = { x: 14, z: 60, r: 7 }
const HUB = { x: -72, z: 4, r: 14 }, RUIN = { x: -42, z: -36, r: 11 }, PALM = { x: 6, z: -34, r: 12 }, CROSS = { x: 20, z: 2, r: 12 }, START = { x: 44, z: 22, r: 10 }
const PLOTS: Plot[] = [{ x: -118, z: -8, r: 9 }, HUB, RUIN, PALM, CROSS, START, WRECK, CAPE, ...CAVES, ISLET, SPIT]
const ROADS: [number, number][][] = [[[-124, -8], [-96, -4], [-72, 4]], [[-72, 4], [-50, 12], [-28, 20]], [[-28, 20], [-4, 14], [20, 2]], [[-72, 4], [-60, -22], [-42, -36]], [[-42, -36], [-18, -40], [6, -34]], [[6, -34], [14, -16], [20, 2]], [[20, 2], [34, 12], [44, 22]], [[20, 2], [42, -10], [60, -26]]]
/** ทางบนพื้นทรายที่จมตอนน้ำขึ้น */
const FLATS: [number, number][][] = [[[-72, 14], [-80, 40], [-76, 63]], [[20, 10], [22, 38], [14, 60]], [[60, -26], [84, -40]]]
/** เขื่อนกันคลื่น: จุดเริ่ม ทิศเดิน ทิศคลื่น และหินบังคลื่น (ระยะตามแนวเขื่อน) */
export const JETTY = (() => { const dx = CAPE.x - START.x, dz = CAPE.z - START.z, L = Math.hypot(dx, dz), u = { x: dx / L, z: dz / L }; return { x: START.x, z: START.z, u, n: { x: u.z, z: -u.x }, L, half: 3.6, from: 9, to: L - 15, rocks: [16.5, 25.5, 34.5, 43.5] } })()
export const jettyAt = (s: number, o: number) => new THREE.Vector3(JETTY.x + JETTY.u.x * s + JETTY.n.x * o, 0, JETTY.z + JETTY.u.z * s + JETTY.n.z * o)
/** เสาจันทรา: หมุนแล้วน้ำขึ้นหรือลง */
export const DIALS: [number, number][] = [[HUB.x + 3, HUB.z + 7.5], [CAVES[0].x - 4.5, CAVES[0].z - 4.5], [CAVES[1].x - 2, CAVES[1].z - 4.5]]
const RB = (() => { const a = CAVES[1], b = CAVES[2], d = Math.hypot(b.x - a.x, b.z - a.z), x = (b.x - a.x) / d, z = (b.z - a.z) / d; return { x, z, p0: new THREE.Vector3(a.x + x * 9.6, 0, a.z + z * 9.6), p1: new THREE.Vector3(b.x - x * 9.6, 0, b.z - z * 9.6), s0: new THREE.Vector3(a.x + x * 6.6, 0, a.z + z * 6.6), s1: new THREE.Vector3(b.x - x * 6.6, 0, b.z - z * 6.6) } })()
/** ท่าแพสองฝั่ง และจุดยืนรอบนฝั่ง */
export const RAFT = RB, FLAME = { x: CAVES[2].x + 2.2, z: CAVES[2].z - 1.6 }
/** เสาธงสามต้นหน้าซากเรือ และป้ายใบ้สามป้าย */
export const POLES: [number, number][] = [[WRECK.x - 6, WRECK.z + 7.5], [WRECK.x, WRECK.z + 9], [WRECK.x + 6, WRECK.z + 7.5]], CLUES: [number, number, number][] = [[RUIN.x + 3, RUIN.z - 5, 0], [PALM.x + 4, PALM.z - 6.5, 0], [SPIT.x - 1.5, SPIT.z + 2.5, Math.PI]]
/** ลูกเรือที่เฝ้าแต่ละจุด: x, z, กะลาสี, พลปืน, คนแบกสมอ */
export const CREW: [number, number, number, number, number][] = [[-94, -4, 2, 0, 0], [-68, 2, 2, 1, 0], [-46, -32, 2, 1, 0], [-38, -40, 1, 0, 1], [-10, -39, 2, 1, 0], [8, -30, 1, 2, 0], [-6, 15, 2, 1, 0], [22, 0, 2, 1, 1], [44, 18, 2, 1, 0], [60, -22, 2, 1, 0], [86, -42, 1, 1, 1], [-79, 38, 2, 0, 0], [21, 36, 1, 1, 0], [-74, 62, 0, 2, 0]]
export type CoastLoot = { id: string; x: number; z: number; kind: LootKind; n: number; charm?: undefined } | { id: string; x: number; z: number; charm: CharmId }
export const COAST_LOOT: CoastLoot[] = [
  { id: 'a', x: -34, z: -43, kind: 'crystal', n: 1 }, { id: 'b', x: 13, z: -40, kind: 'crystal', n: 1 }, { id: 'c', x: 10, z: 63, kind: 'crystal', n: 2 }, { id: 'd', x: 88, z: -45, kind: 'crystal', n: 2 }, { id: 'e', x: 92, z: 84, kind: 'crystal', n: 2 }, { id: 'f', x: 25, z: 8, kind: 'crystal', n: 1 }, { id: 'g', x: -82, z: 10, kind: 'bomb', n: 3 }, { id: 'h', x: -15, z: 30, kind: 'bomb', n: 3 }, { id: 'i', x: 50, z: 17, kind: 'brew', n: 1 }, { id: 'j', x: 55, z: -31, kind: 'brew', n: 1 }, { id: 'k', x: -46, z: -29, kind: 'stone', n: 1 }, { id: 'l', x: 111, z: -10, kind: 'crystal', n: 1 },
  { id: 'eye', x: 110, z: -19, charm: 'eye' }, { id: 'feather', x: -78, z: 67, charm: 'feather' },
]
const line = (P: [number, number][][], x: number, z: number) => { let d = 1e9; for (const r of P) for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], bx = r[i][0] - ax, bz = r[i][1] - az, k = THREE.MathUtils.clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, Math.hypot(ax + bx * k - x, az + bz * k - z)) } return d }
const GN = R * 4 + 1, bake = (f: (x: number, z: number) => number) => {
  const d = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) d[j * GN + i] = f(i / 2 - R, j / 2 - R)
  return (x: number, z: number) => { const u = THREE.MathUtils.clamp((x + R) * 2, 0, GN - 1.001), v = THREE.MathUtils.clamp((z + R) * 2, 0, GN - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * GN + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + GN] * (1 - a) + d[k + GN + 1] * a) * b }
}
const blob = (g: Plot, i: number, k: number, x: number, z: number) => { const a = Math.atan2(x - g.x, z - g.z), s = i * 2.7 + g.z; return Math.hypot(g.x - x, g.z - z) - g.r * (1 + (Math.sin(a * 2 + s) * .12 + Math.sin(a * 3 + s * 2.1) * .08) * k) }
const jet = (x: number, z: number) => { const dx = x - JETTY.x, dz = z - JETTY.z, s = dx * JETTY.u.x + dz * JETTY.u.z; return Math.hypot(Math.max(0, -s, s - JETTY.L), dx * JETTY.n.x + dz * JETTY.n.z) }
const road = bake((x, z) => line(ROADS, x, z)), CAVE_LINE: [number, number][][] = [CAVES.map(c => [c.x, c.z])]
/** ความสูงของพื้นเทียบระดับน้ำตอนน้ำขึ้น: บวก = บก ลบ = จม */
export const land = bake((x, z) => {
  let h = 40 + Math.sin(x * .05) * 4 + (noise(x * .08 + 4, z * .08) - .5) * 9 - z; if (h < 0) h *= 1.7
  h = Math.min(h, (R - 2 - Math.hypot(x, z)) * 2, (line(CAVE_LINE, x, z) - 17) * 1.6 < 0 ? -30 : 1e9)
  // ห้องในถ้ำ แหลม เขื่อน และเกาะ โผล่พ้นน้ำเสมอ
  for (const [g, i] of [...CAVES.map((g, i) => [g, i + 8] as const), [CAPE, 7], [START, 5], [ISLET, 11], [SPIT, 12], [CROSS, 4]] as const) h = Math.max(h, 1.2 - blob(g, i, i > 7 ? .35 : 1, x, z)); h = Math.max(h, JETTY.half + 1 - jet(x, z)); if (Math.hypot(x - 60, z + 26) < 34) h = Math.max(h, WIDE + 1.5 - line([[[20, 2], [42, -10], [60, -26]]], x, z))
  return Math.max(h, Math.min(-3.6, FLAT + 1 - line(FLATS, x, z) - 3.6))
})
/** ระยะถึงขอบทาง ติดลบ = เดินได้ (ยังไม่คิดน้ำ) */
export const coastEdge = bake((x, z) => {
  const melt = (a: number, b: number) => { const h = Math.max(6 - Math.abs(a - b), 0) / 6; return Math.min(a, b) - h * h * 1.5 }
  let d = road(x, z) - WIDE - (noise(x * .07 + 11, z * .07 + 31) - .5) * 5; const cave = Math.hypot(x - 84, z + 27) < 46 && z < 2; PLOTS.forEach((g, i) => { const b = blob(g, i, i > 7 ? .35 : 1, x, z); d = cave ? Math.min(d, b) : melt(d, b) })
  return Math.min(d + (noise(x * .3 + 50, z * .3 + 9) - .5) * (cave ? .3 : 1.1), line(FLATS, x, z) - FLAT, jet(x, z) - JETTY.half)
})
export const LOW = -7

export function coastMap() {
  const n = R * 4, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), D = im.data, mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k)))
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = i / 2 - R, Z = j / 2 - R, d = coastEdge(X, Z), h = land(X, Z), q = (j * n + i) * 4; if (Math.hypot(X, Z) > R - 1 || (h > 0 && d > 6) || h < -34) { D[q + 3] = 0; continue } let k = h > 0 ? d > 0 ? mix([58, 74, 70], [24, 30, 42], d / 6) : mix([214, 196, 156], [130, 152, 116], (h - 9) * .12) : d < 0 ? [112, 150, 158] : mix([44, 104, 124], [20, 54, 84], -h / 22); if (h > 0 && d > -.9 && d <= 0) k = mix(k, [44, 46, 62], .5); D[q] = k[0]; D[q + 1] = k[1]; D[q + 2] = k[2]; D[q + 3] = h < 0 && d > 0 ? 255 * Math.min(1, (34 + h) / 14) : 255 }
  x.putImageData(im, 0, 0); return { image: c, R }
}
/** ลายธงสี่แบบ */
export const FLAGS = 4
const flagTex: THREE.CanvasTexture[] = []
export function flagImage(i: number, dots = 0) {
  const c = document.createElement('canvas'); c.width = 256; c.height = dots ? 256 : 176; const x = c.getContext('2d')!, H = 176; const bg = ['#c83a34', '#2c62a8', '#e8c44a', '#5a3a86'][i], fg = ['#ffe08a', '#f4f8ff', '#20483c', '#e8e0ff'][i]; x.fillStyle = bg; x.fillRect(0, 0, 256, H); x.fillStyle = fg; x.strokeStyle = fg
  if (i === 0) { x.beginPath(); x.arc(128, 88, 44, 0, 7); x.fill(); x.lineWidth = 11; for (let k = 0; k < 8; k++) { const a = k * .785; x.beginPath(); x.moveTo(128 + Math.cos(a) * 54, 88 + Math.sin(a) * 54); x.lineTo(128 + Math.cos(a) * 74, 88 + Math.sin(a) * 74); x.stroke() } }
  else if (i === 1) { x.lineWidth = 17; for (const y of [48, 90, 132]) { x.beginPath(); for (let k = 0; k <= 60; k++) { const X = k / 60 * 256; x.lineTo(X, y + Math.sin(k * .42) * 13) } x.stroke() } }
  else if (i === 2) { x.beginPath(); x.ellipse(116, 88, 66, 34, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(168, 88); x.lineTo(222, 48); x.lineTo(222, 128); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(84, 78, 8, 0, 7); x.fill() }
  else { x.beginPath(); x.arc(128, 88, 60, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(156, 74, 52, 0, 7); x.fill() }
  if (dots) { x.fillStyle = '#e8dcc0'; x.fillRect(0, H, 256, 80); x.fillStyle = '#3a2418'; for (let k = 0; k < dots; k++) { x.beginPath(); x.arc(128 + (k - (dots - 1) / 2) * 54, 216, 17, 0, 7); x.fill() } } return c
}
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }

function palmGeo(seed: number) {
  const k = new Kit().at(0, 0, 0), H = 4.6 + seed * .5, lean = .9 + seed * .4; let px = 0, py = 0; for (let i = 0; i < 9; i++) { const v = (i + 1) / 9, x = lean * v * v, y = H * v; k.add(new THREE.CylinderGeometry(.13 + (1 - v) * .1, .17 + (1 - v) * .12, H / 9 + .06, 8), i % 2 ? 0x8a6a4c : 0x745840, [(x + px) / 2, (y + py) / 2, 0], [0, 0, -Math.atan2(x - px, y - py)]); px = x; py = y }
  for (let j = 0; j < 9; j++) { const a = j / 9 * 6.283 + seed, up = j % 2 ? .5 : .15, L = 2.7 + (j % 3) * .3, g = new THREE.PlaneGeometry(.95, L, 4, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / .95, v = p.getY(i) / L + .5, w = Math.sin(Math.min(1, v * 1.08 + .06) * Math.PI) ** .6 * (1 - (Math.floor(v * 9) % 2) * .22 * Math.abs(u) * 2); p.setXYZ(i, u * w * .95, Math.sin(v * 1.9) * (.5 + up) - v * v * 1.7 - Math.abs(u) * w * .34, v * L) } g.computeVertexNormals(); g.rotateY(a); k.add(g, j % 2 ? 0x5a9a4a : 0x74b45a, [px, py, 0]) }
  for (let j = 0; j < 3; j++) k.add(new THREE.SphereGeometry(.15, 9, 7), 0x6a4a2c, [px + Math.cos(j * 2.1) * .22, py - .16, Math.sin(j * 2.1) * .22]); return mergeGeometries(k.parts)
}
export function buildCoast() {
  let tide = 0, want = 0
  const root = new THREE.Group(), dot = softDot(), col: Colliders = { circles: [], boxes: [], field: (x, z) => Math.max(coastEdge(x, z), tide - land(x, z)) }, SOLID = (x: number, z: number, r: number) => { col.circles.push([x, z, r]) }
  const inCave = (x: number, z: number) => line(CAVE_LINE, x, z)
  root.add(makeIsland({
    R, seed: 41, clumps: 110000, flowers: 900, tall: .95, dark: 0x4a7a5c, mid: 0x86a468, light: 0xc8cc84, soil: 0xe0cc9c, span: R * 2.1, tile: 12, grows: (x, z) => coastEdge(x, z) < 3 && land(x, z) > 9 && inCave(x, z) > 20,
    dirt: (x, z) => { const h = land(x, z); return Math.max(THREE.MathUtils.smoothstep(13 - h + (noise(x * .2, z * .2) - .5) * 7, 0, 5), coastEdge(x, z) < 1 ? 1 - road(x, z) * .55 : 0, inCave(x, z) < 22 ? 1 : 0, 0) },
    tone: () => {},
  }, 18))
  // ทรายเปียกกับพื้นหินในถ้ำ: ทาทับสีดินด้วยแผ่นสี่เหลี่ยมโปร่ง
  { const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), D = im.data; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i + .5) / n * 2 * R - R, Z = (j + .5) / n * 2 * R - R, h = land(X, Z), cv = 1 - THREE.MathUtils.smoothstep(inCave(X, Z), 15, 23), wet = THREE.MathUtils.smoothstep(3 - h, 0, 6), q = (j * n + i) * 4; D[q] = 70 - cv * 14; D[q + 1] = 66 - cv * 4; D[q + 2] = 70 + cv * 12; D[q + 3] = 255 * Math.max(cv * (.62 + noise(X * .7, Z * .7) * .25), wet * .42) } x.putImageData(im, 0, 0); const t = tex(c); const o = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, depthWrite: false })); o.position.y = .022; o.receiveShadow = true; o.renderOrder = -2; root.add(o) }
  const sea = makeSea(shoreMap((x, z) => land(x, z) - .4, R, 640), R, .06, SEA.dusk); root.add(sea.mesh)

  // ---------- ต้นไม้ ปาล์ม หน้าผา ----------
  const grove = new Grove(); root.add(grove.root); const LEAF = [0x5a8a5c, 0x7a9a5a, 0x4c7a6a, 0x8aa860], leaf = (i: number) => LEAF[Math.floor(hash(i, 40) * LEAF.length)], placed = new Map<string, [number, number][]>(), cell = (v: number) => Math.floor(v / 4)
  const free = (x: number, z: number, gap: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of placed.get(`${cell(x) + i},${cell(z) + j}`) ?? []) if (Math.hypot(a - x, b - z) < gap) return false; const k = `${cell(x)},${cell(z)}`; if (!placed.has(k)) placed.set(k, []); placed.get(k)!.push([x, z]); return true }
  const back: { x: number; z: number; s: number; color: number }[] = [], low: typeof back = [], palms: { x: number; z: number; s: number }[] = [], spot = (i: number, a: number) => { const t = hash(i, a) * 6.283, r = Math.sqrt(hash(i, a + 1)) * (R - 3); return [Math.cos(t) * r, Math.sin(t) * r] }
  for (let i = 0; i < 46000; i++) { const [x, z] = spot(i, 301), d = coastEdge(x, z), h = land(x, z); if (h < 1.5 || inCave(x, z) < 24) continue; const p = h < 26 || z > 0; if (d > 1 && d < (p ? 9 : 12) && free(x, z, p ? 3.4 : 2.9)) { if (p) palms.push({ x, z, s: .85 + hash(i, 303) * .5 }); else back.push({ x, z, s: 1 + hash(i, 303) * .7, color: leaf(i) }) } if (d > .4 && d < 1.6 && h > 6 && hash(i, 304) < .5) low.push({ x, z, s: .6 + hash(i, 305) * .6, color: leaf(i + 7) }) }
  grove.many('tree', back); grove.many('bush', low)
  const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), PG = [0, 1, 2].map(palmGeo), far: { o: THREE.Object3D; x: number; z: number; r: number }[] = [], bins = new Map<string, typeof palms>(); palms.forEach((p, i) => { const k = `${Math.floor(p.x / 22)},${Math.floor(p.z / 22)},${i % 3}`; if (!bins.has(k)) bins.set(k, []); bins.get(k)!.push(p) })
  for (const [k, l] of bins) { const o = new THREE.InstancedMesh(PG[+k.split(',')[2]], pm, l.length); l.forEach((p, i) => o.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(p.x, p.z) * 6.283), new THREE.Vector3(p.s, p.s, p.s)))); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); far.push({ o, x: o.boundingSphere!.center.x, z: o.boundingSphere!.center.z, r: 74 + o.boundingSphere!.radius }) }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, flatShading: true, envMapIntensity: .6, side: THREE.DoubleSide }), kits: [Kit, number, number][] = [], kit = (x = 0, z = 1e4) => { const k = new Kit(); kits.push([k, x, z]); return k }
  // หน้าผารอบถ้ำ: เสาหินซ้อนชั้น สูงขึ้นเมื่ออยู่ลึกเข้าไป
  const crag = new THREE.DodecahedronGeometry(1, 1), cliffs = new Map<string, Kit>(); for (let i = 0; i < 15000; i++) { const x = 40 + hash(i, 321) * 92, z = -74 + hash(i, 322) * 72, d = coastEdge(x, z), h = land(x, z), q = inCave(x, z); if (q > 28 || d < 1.4 || (h < 0 && q < 13.5) || Math.hypot(x, z) > R - 3 || !free(x, z, 2.4)) continue; const key = `${Math.floor(x / 24)},${Math.floor(z / 24)}`; if (!cliffs.has(key)) cliffs.set(key, kit((Math.floor(x / 24) + .5) * 24, (Math.floor(z / 24) + .5) * 24)); const H = 1.6 + Math.min(6, Math.max(0, d - 1) * .8) + hash(i, 323) * 2.4, W = 1.5 + hash(i, 324) * 1.1, k = cliffs.get(key)!; k.at(x, 0, z, hash(i, 325) * 6); k.add(crag.clone().scale(W, H * .62, W), hash(i, 326) < .5 ? 0x5c6472 : 0x6e7280, [0, H * .32, 0], [0, 0, (hash(i, 327) - .5) * .3], .2); if (h > 0 && hash(i, 328) < .4) k.add(crag.clone().scale(W * .7, .35, W * .7), 0x6a8a5a, [0, H * .9, 0]) }
  for (let i = 0; i < 5000; i++) { const [x, z] = spot(i, 331), d = coastEdge(x, z), h = land(x, z); if (h > .3 && d > -.4 && d < .6 && hash(i, 333) < .24) root.add(rock(x, z, .3 + hash(i, 334) * .7, i)); else if (h < -1 && h > -9 && d > 2.4 && hash(i, 333) < .05) root.add(rock(x, z, .8 + hash(i, 334) * 1.4, i)) }
  // หินเรียงของเขื่อน และหินบังคลื่น
  const jk = kit(64, 50); for (let s = 4; s < JETTY.L - 8; s += 1.25) for (const e of [-1, 1]) for (let j = 0; j < 2; j++) { const q = jettyAt(s + hash(s, e) * .8, e * (JETTY.half + .5 + j * 1.2 + hash(s, j + e) * .5)); jk.at(q.x, 0, q.z, hash(s, j) * 6); jk.add(crag.clone().scale(.85, .6, .8), hash(s, j * e + 3) < .5 ? 0x6a7078 : 0x7e848a, [0, .06 - j * .24, 0], [hash(s, 1), 0, hash(s, 2)], .2) }
  for (const s of JETTY.rocks) { const q = jettyAt(s, -2.2); jk.at(q.x, 0, q.z, s); jk.add(crag.clone().scale(1.5, 2.3, 1.25), 0x7a828c, [0, .9, 0]).add(crag.clone().scale(1, 1.3, .9), 0x687078, [.9, .4, .3]).add(new THREE.TorusGeometry(1.2, .09, 6, 18).rotateX(1.5), 0xc8b488, [0, 1.2, 0]); SOLID(q.x, q.z, 1.35) }

  // ---------- ซากเรือ ----------
  const w = kit(WRECK.x, WRECK.z + 20); w.at(WRECK.x + 1, 0, WRECK.z + 22, 1.35); for (let i = 0; i < 15; i++) { const z = -14 + i * 2, B = 4.4 * Math.sin(Math.min(1, (i + 2) / 9) * 1.571) * (i > 11 ? 1 - (i - 11) * .2 : 1); for (const s of [-1, 1]) { const top = s < 0 ? 4 + hash(i, 1) * 1.4 : 1.6 + hash(i, 2) * 2; for (let j = 0; j < 6; j++) { const v = j / 6 * top, x = s * B * (1 - (1 - Math.min(1, v / 2.6)) ** 2 * .75); w.box(.26, top / 6 + .16, .34, 0x4a3a38, [x, v + .2, z], [0, 0, s * -.35 * (1 - v / 5)]) } } }
  for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) if (hash(i, j + 70) > .28) w.box(.12, .52, 3.1, hash(i, j) < .5 ? 0x5a4640 : 0x6a5448, [-4.45 + (j < 3 ? (3 - j) * .75 : 0), .4 + j * .56, -12.4 + i * 3], [(hash(j, i) - .5) * .07, 0, j < 3 ? .5 : 0], .2)
  w.add(new THREE.CylinderGeometry(.2, .36, 11, 9), 0x5a4640, [.4, 3.6, -2], [.35, 0, .62]).add(new THREE.CylinderGeometry(.14, .14, 6, 8), 0x5a4640, [-2.9, 6.6, -3.4], [1.3, 0, .4]); for (let i = 0; i < 5; i++) w.box(1.1, 1.9 - i * .2, .03, 0xb8ac98, [-2.6 - i * .1, 5.4 - i * .1, -5.6 + i * 1.05], [.1, 1.5, .2 + hash(i, 4) * .2]); w.box(6, .16, 7, 0x5e4a42, [-.6, 2.5, 8], [.06, 0, .1]).box(4.4, 2.2, .2, 0x4e3c38, [-.6, 3.6, 11.4], [0, 0, .1]); for (let i = 0; i < 3; i++) w.box(.9, .8, .08, 0x2a2228, [-1.9 + i * 1.3, 3.8, 11.26], [0, 0, .1])
  const deb = kit(WRECK.x, WRECK.z); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + .3, r = WRECK.r - 2.4, x = WRECK.x + Math.sin(a) * r, z = WRECK.z + Math.cos(a) * r; if (coastEdge(x, z) > -.8 || road(x, z) < 3.6) continue; deb.at(x, 0, z, hash(i, 5) * 6); if (i % 3 === 0) deb.box(.9, .8, .9, 0x7a5c44, [0, .38, 0], [.12, 0, .16]).box(.95, .1, .95, 0x5a4234, [0, .62, 0], [.12, 0, .16]); else if (i % 3 === 1) deb.add(new THREE.CylinderGeometry(.42, .38, 1, 12), 0x6a4c38, [0, .38, 0], [1.4, 0, 0]).add(new THREE.TorusGeometry(.42, .035, 5, 16), 0x5a6470, [0, .38, .2]); else deb.box(.3, .14, 2.8, 0x5e4a42, [0, .1, 0], [.06, 0, 0]).box(.28, .14, 2, 0x6a5448, [.4, .16, .3], [0, .7, .1]); SOLID(x, z, .55) }
  // ซากหมู่บ้านชาวประมงกับโครงปลาวาฬ
  const rk = kit(RUIN.x, RUIN.z); for (const [x, z, a] of [[-6, -3, .5], [4.5, 3, -.6]]) { rk.at(RUIN.x + x, 0, RUIN.z + z, a); for (const [px, pz, h] of [[-1.8, -1.4, 2.4], [1.8, -1.4, 1.5], [-1.8, 1.4, 1.1], [1.8, 1.4, 2.1]]) rk.box(.2, h, .2, WOOD, [px, h / 2, pz]); for (let i = 0; i < 7; i++) if (hash(i, x) > .3) rk.box(.5, 1 + hash(i, 6), .08, 0x8a7a66, [-1.5 + i * .5, .6, -1.4], [0, 0, (hash(i, 7) - .5) * .2]); rk.box(3.8, .12, .16, WOOD, [0, 2, -1.4], [0, 0, -.16]).box(3.4, .08, 1.6, 0x6a7a72, [.2, .5, .3], [.3, 0, .1]); SOLID(RUIN.x + x, RUIN.z + z, 1.9) }
  const bone = kit(HUB.x, HUB.z); bone.at(HUB.x - 5, 0, HUB.z - 6, .5); for (let i = 0; i < 9; i++) { const r = 1.5 * Math.sin((i + 2) / 11 * 3), z = -4 + i; bone.add(new THREE.TorusGeometry(r, .1, 6, 14, 2.5), 0xe8e0cc, [0, .15, z], [0, 0, .32]); bone.add(new THREE.SphereGeometry(.18, 8, 6), 0xd8d0bc, [0, r + .15, z]) } bone.add(new THREE.SphereGeometry(1, 14, 10).scale(.95, .7, 1.7), 0xe8e0cc, [0, .55, 6.1]); for (const s of [-1, 1]) bone.add(new THREE.SphereGeometry(.28, 10, 8), 0x3a3430, [s * .75, .7, 5.7]); for (const z of [-3, 0, 3, 6]) SOLID(HUB.x - 5 + Math.sin(.5) * z, HUB.z - 6 + Math.cos(.5) * z, 1.4)
  // ประภาคารเก่าหักครึ่งที่แหลม
  const cp = kit(CAPE.x, CAPE.z); cp.at(CAPE.x + 9, 0, CAPE.z + 9.5); for (let i = 0; i < 5; i++) cp.add(new THREE.CylinderGeometry(2.1 - i * .1, 2.2 - i * .1, 1.1, 14, 1, i === 4), i % 2 ? 0x9a5a52 : 0xc0bcb4, [0, .55 + i * 1.1, 0], [0, i, i === 4 ? .12 : 0]); SOLID(CAPE.x + 9, CAPE.z + 9.5, 2.4); for (let i = 0; i < 12; i++) { const a = i * .523, x = CAPE.x + Math.sin(a) * 14.6, z = CAPE.z + Math.cos(a) * 14.6; if (jet(x, z) < 6) continue; cp.at(x, 0, z, a); cp.add(crag.clone().scale(1.1, 1 + hash(i, 8), 1), 0x707880, [0, .4, 0]); SOLID(x, z, 1) }
  for (const g of [ISLET, SPIT]) { const k = kit(g.x, g.z); for (let i = 0; i < 7; i++) { const a = i * .9 + g.x; k.at(g.x + Math.sin(a) * g.r * .8, 0, g.z + Math.cos(a) * g.r * .8, a); k.add(crag.clone().scale(.5 + hash(i, 1) * .5, .5, .5), 0x808890, [0, .1, 0]); if (i % 2) for (let j = 0; j < 3; j++) k.add(new THREE.ConeGeometry(.12, .7, 5), 0xe88a7a, [j * .2, .3, .1], [0, 0, (j - 1) * .5]) } }

  // ---------- เสาจันทรา ----------
  const dials = DIALS.map(([x, z]) => { const g = new THREE.Group(), k = new Kit().at(0, 0, 0); g.position.set(x, 0, z); k.add(new THREE.CylinderGeometry(.8, .95, .3, 8), 0x7a7e92, [0, .15, 0]).add(new THREE.CylinderGeometry(.34, .46, 1.2, 8), 0x8c90a4, [0, .85, 0]).add(new THREE.CylinderGeometry(.5, .36, .22, 8), 0x7a7e92, [0, 1.5, 0]); g.add(k.mesh(mat)); const m = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(.42, 28, 20), new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec3 vN; void main(){ vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vN; uniform float uK; void main(){ float l = smoothstep(-.08, .1, vN.x + mix(-.72, 1.1, uK)); gl_FragColor = vec4(mix(vec3(.05, .07, .13), vec3(1.1, 1.35, 1.6), l), 1.); }' })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0x9ad0ff, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(2.4); const ring = new THREE.Mesh(new THREE.TorusGeometry(.56, .035, 8, 36), new THREE.MeshStandardMaterial({ color: 0xc8a85a, metalness: .8, roughness: .3 })); m.position.y = 2.15; m.add(ball, halo, ring); g.add(m); root.add(g); SOLID(x, z, .9); return { m, u: ball.material.uniforms, halo } })
  // ---------- ธงสัญญาณกับป้ายใบ้ ----------
  for (let i = flagTex.length; i < FLAGS; i++) flagTex.push(tex(flagImage(i)))
  const flags = POLES.map(([x, z], i) => { const g = new THREE.Group(), k = new Kit().at(0, 0, 0); g.position.set(x, 0, z); k.add(new THREE.CylinderGeometry(.07, .12, 4.6, 9), WOOD, [0, 2.3, 0]).add(new THREE.SphereGeometry(.13, 10, 8), 0xe0b850, [0, 4.65, 0]).add(new THREE.CylinderGeometry(.42, .5, .3, 10), STONE2, [0, .15, 0]); for (let j = 0; j <= i; j++) k.add(new THREE.SphereGeometry(.08, 8, 6), 0xf0e4c8, [(j - i / 2) * .24, .3, -.44]); g.add(k.mesh(mat)); const geo = new THREE.PlaneGeometry(1.9, 1.3, 14, 8).translate(1, 0, 0), m = new THREE.MeshStandardMaterial({ map: flagTex[0], side: THREE.DoubleSide, roughness: .85 }), o = new THREE.Mesh(geo, m); o.position.set(.06, 3.75, 0); o.castShadow = true; g.add(o); g.rotation.y = Math.PI; root.add(g); SOLID(x, z, .5); return { o, m, base: geo.attributes.position.clone(), at: -1, up: 1 } })
  const clues = CLUES.map(([x, z, ry], i) => { const g = new THREE.Group(), k = new Kit().at(0, 0, 0); g.position.set(x, 0, z); g.rotation.y = ry; for (const s of [-1, 1]) k.box(.12, 1.9, .12, WOOD, [s * .74, .95, -.08]); k.box(1.86, 1.7, .08, 0x6a5040, [0, 1.36, -.06]); g.add(k.mesh(mat)); const m = new THREE.MeshStandardMaterial({ roughness: .9 }), o = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.56), m); o.position.set(0, 1.37, .005); g.add(o); root.add(g); SOLID(x, z, .8); return { m, i } })
  // ---------- แพกับไฟวิญญาณ ----------
  const raft = new THREE.Group(), rf = new Kit().at(0, 0, 0); for (let i = 0; i < 7; i++) rf.add(new THREE.CylinderGeometry(.21, .21, 3.2, 9).rotateX(1.571), i % 2 ? 0x8a6a4c : 0x7a5c40, [-1.26 + i * .42, -.16, 0]); for (const z of [-1.1, 1.1]) rf.box(2.9, .1, .22, 0x6a4e38, [0, .06, z]); rf.add(new THREE.CylinderGeometry(.05, .06, 2.4, 8), WOOD, [-1.1, 1.1, -1.2]).add(new THREE.CylinderGeometry(.13, .11, .3, 6), 0xffd890, [-1.1, 2.1, -1.05]); raft.add(rf.mesh(mat)); raft.rotation.y = Math.atan2(RAFT.x, RAFT.z); root.add(raft)
  const brz = new THREE.Group(), bk = new Kit().at(0, 0, 0); brz.position.set(FLAME.x, 0, FLAME.z); bk.add(new THREE.CylinderGeometry(.9, 1.1, .3, 9), 0x5a5e78, [0, .15, 0]).add(new THREE.CylinderGeometry(.26, .4, .9, 9), 0x6a6e8a, [0, .7, 0]).add(new THREE.SphereGeometry(.62, 16, 8, 0, 6.283, 1.57, 1.57), 0x4a4e66, [0, 1.6, 0]); for (let i = 0; i < 5; i++) bk.add(new THREE.ConeGeometry(.09, .5, 6), 0xc8c0a8, [Math.sin(i * 1.257) * .6, 1.7, Math.cos(i * 1.257) * .6]); brz.add(bk.mesh(mat)); const soul: THREE.Sprite[] = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: i % 3 ? 0x3ad8ff : 0xa8fff0, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending })); soul.push(s); brz.add(s) } root.add(brz); SOLID(FLAME.x, FLAME.z, 1.1)

  // ---------- คลื่นซัดเขื่อน ----------
  const crest = (() => { const L = JETTY.to - JETTY.from + 6, g = new THREE.PlaneGeometry(L, 1, 60, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, a = v * 2.5; p.setXYZ(i, p.getX(i), Math.sin(a) * 2.5 * (.86 + noise(p.getX(i) * .5, 2) * .3), (1 - Math.cos(a)) * 1.25 - 1.5) } g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x4aa8b8, roughness: .1, clearcoat: 1, transparent: true, opacity: .8, side: THREE.DoubleSide, emissive: 0x1a5a6a, emissiveIntensity: .5 })); o.rotation.y = Math.atan2(JETTY.n.x, JETTY.n.z); o.visible = false; root.add(o); return o })()

  for (const [k, x, z] of kits) if (k.parts.length) { const o = k.mesh(mat); root.add(o); if (z < 1e3) far.push({ o, x, z, r: 98 }) }
  for (const [t, x, z, r] of [['เมืองท่า', -119, -11.6, Math.PI / 2], ['หาดซากเรือ', -61, 2.4, -Math.PI / 2], ['หมู่บ้านร้าง', -65.5, -9, Math.PI], ['ถ้ำน้ำขึ้น', 29, -7.4, -Math.PI / 2], ['แหลมประภาคาร', 29.6, 12.6, -Math.PI / 2]] as const) { const s = signpost(t); s.position.set(x, 0, z); s.rotation.y = r; root.add(s); SOLID(x, z, .25) }
  const mist = new Mist(dot, 0x8ab0bc, 30, 60); mist.power = .75; root.add(mist.root)
  const black = shipModel(); black.root.position.set(-30, 1.9, 175); black.root.rotation.y = 1.9; black.root.traverse(o => { o.castShadow = false }); root.add(black.root)
  const HUE: Record<LootKind, number> = { crystal: 0x7ae8ff, bomb: 0xff8a3a, brew: 0xd87aff, stone: 0x7affb0 }, loot = COAST_LOOT.map(l => { const g = new THREE.Group(), gem = l.charm ? charmMesh(l.charm) : lootMesh(l.kind), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: l.charm ? 0xfff0b0 : HUE[l.kind], transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(l.charm ? 2.4 : 1.7); if (l.charm) gem.scale.setScalar(.95); g.add(gem, halo); g.position.set(l.x, .8, l.z); root.add(g); return { ...l, g } })

  rimAll(root, 0xc8e4ff, 3, .22); loom(black.root); let look = 0, flame = true, cleared = false; const rp = { k: 0 }
  root.traverse(o => { if (!(o instanceof THREE.Mesh)) return
    if (o.geometry instanceof THREE.InstancedBufferGeometry) { const s = o.geometry.boundingSphere; if (s && s.radius < 30) far.push({ o, x: s.center.x, z: s.center.z, r: 54 }) }
    else if (o.parent === grove.root) { const s = o instanceof THREE.InstancedMesh ? o.boundingSphere : null; far.push({ o, x: s ? s.center.x : o.position.x, z: s ? s.center.z : o.position.z, r: s ? 72 + s.radius : 60 }) } })
  for (const q of far) { q.o.updateMatrix(); q.o.matrixAutoUpdate = false }
  return {
    root, col, loot, dials, raft, /** แพอยู่ฝั่งไหน 0..1 */ rp, crest, occlude: grove.occlude.bind(grove),
    /** ระดับน้ำตอนนี้ */ get tide() { return tide }, get low() { return want < 0 }, get moving() { return Math.abs(tide - want) > .4 },
    turn(low: boolean, now = false) { want = low ? LOW : 0; if (now) tide = want },
    hoist(i: number, n: number, now = false) { flags[i].at = n; if (now) { flags[i].up = 1; flags[i].m.map = flagTex[n] } else flags[i].up = 0 },
    setClues(a: number[]) { for (const c of clues) { c.m.map = tex(flagImage(a[c.i], c.i + 1)); c.m.needsUpdate = true } },
    /** มีไฟในกระถาง · ปราบคราเคนแล้ว */ set(fire: boolean, clear: boolean, called: boolean) { flame = fire; cleared = clear; mist.power = clear ? 0 : .75; sea.look(clear ? SEA.day : SEA.dusk); black.root.visible = !called },
    tick(dt: number, t: number, at: THREE.Vector3) {
      const g = want - tide; tide += Math.sign(g) * Math.min(Math.abs(g), 2.4 * dt); sea.tick(t, tide); mist.tick(dt, t, at); if (black.root.visible) black.tick(t)
      const full = 1 + tide / -LOW; for (const d of dials) { d.u.uK.value = full; d.halo.material.opacity = .2 + full * .5; d.m.children[2].rotation.y = full * Math.PI; d.m.position.y = 2.15 + Math.sin(t * 1.4) * .05 }
      flags.forEach((f, i) => { if (f.up < 1) { f.up = Math.min(1, f.up + dt * 1.7); if (f.up > .5) f.m.map = flagTex[f.at] } f.o.position.y = 3.75 - Math.sin(f.up * Math.PI) * 2.3; const p = f.o.geometry.attributes.position; for (let j = 0; j < p.count; j++) { const x = f.base.getX(j); p.setZ(j, Math.sin(x * 3 - t * 5 + i) * .13 * x) } p.needsUpdate = true })
      raft.position.lerpVectors(RAFT.p0, RAFT.p1, rp.k); raft.position.y = .22 + Math.max(tide, -1.6) * .22 + Math.sin(t * 1.3) * .04; raft.rotation.z = Math.sin(t * 1.1) * .03
      soul.forEach((s, i) => { s.visible = flame; const k = (t * .9 + i / 9) % 1; s.position.set(Math.sin(i * 2.4 + t) * .26 * (1 - k), 1.75 + k * 1.5, Math.cos(i * 2.4 + t) * .26 * (1 - k)); s.scale.setScalar(1.3 * (1 - k * .8)) })
      for (const l of loot) { const v = l.g.visible && Math.hypot(l.x - at.x, l.z - at.z) < 45; l.g.children[0].rotation.y = t * 1.5; l.g.children[1].visible = l.g.children[0].visible = v; l.g.position.y = .8 + Math.sin(t * 2 + l.x) * .1 }
      if ((look -= dt) <= 0) { look = .25; for (const q of far) q.o.visible = Math.hypot(q.x - at.x, q.z - at.z) < q.r + (cleared ? 20 : 0) }
    },
  }
}
export type Coast = ReturnType<typeof buildCoast>
