// ป่าสไลม์: แมพใหญ่ผืนเดียว ลานโล่งต่อกันด้วยทางเดินในป่าทึบ
// เดินจากซากเมืองเข้ามาทางเหนือ · กองไฟอยู่ลานแรก · ลานของอัศวินสามธาตุ · ประตูราชาสไลม์อยู่ใต้สุด
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ELEMENTS, PUDDLE_GEOS, slimeMat, type Element } from './boss.ts'
import { hash, makeIsland, noise, type Colliders } from './island.ts'
import { rimAll, softDot } from './look.ts'
import { Grove, rock } from './nature.ts'
import { campfire, relic } from './world.ts'

export const KINDS: Element[] = ['fire', 'ice', 'shock']
export interface Glade { x: number; z: number; r: number }
/** ลานของอัศวินแต่ละธาตุ */
export const LAIR: Record<Element, Glade> = { fire: { x: -132, z: -62, r: 17 }, ice: { x: 126, z: -62, r: 17 }, shock: { x: -72, z: 96, r: 17 } }
export const WOOD_FIRE = new THREE.Vector3(0, 0, -126), WOOD_IN = new THREE.Vector3(0, 0, -155), KING_DOOR = new THREE.Vector3(62, 0, 128)
/** ถ่านไฟเก่าที่ซ่อนอยู่: เก็บแล้วได้ EXP */
export const CACHES = [{ id: 'east', x: 142, z: 8 }, { id: 'west', x: -158, z: -24 }, { id: 'pond', x: -16, z: -9 }, { id: 'north', x: -57, z: -67 }, { id: 'south', x: 113, z: 74 }]
/** กองไฟ: หน้าทางเข้าฝั่งอาณาจักร กับหน้าประตูราชา · ต้องเดินไปจุดก่อนถึงใช้พักได้ */
export const SOUTH_FIRE = new THREE.Vector3(62, 0, 114), HEARTHS = [WOOD_FIRE, SOUTH_FIRE]
/** ลานปริศนาที่ต้องโล่งไม่มีหญ้า ต้นไม้ หรือหิน: x, z, ครึ่งด้าน */
export const BARE: [number, number, number][] = [[LAIR.ice.x, LAIR.ice.z, 7.2]]
/** ก้อนเมือกที่ขังชาวบ้าน: ริมลานฝั่งที่ห่างทางเดินที่สุด */
export const CAGE = {} as Record<Element, { x: number; z: number }>
/** จุดที่สไลม์เฝ้า: x, z, ชนิด, ตัวเล็กกี่ตัว, ตัวใหญ่กี่ตัว */
export const POSTS: [number, number, Element | 'green', number, number][] = [
  [-32, -119, 'green', 3, 0], [33, -121, 'green', 3, 0], [6, -88, 'green', 3, 0], [2, -52, 'green', 3, 0], [-60, -97, 'green', 2, 1], [64, -100, 'green', 3, 0], [-56, -56, 'green', 2, 0], [52, -62, 'green', 2, 0],
  [-96, -44, 'fire', 3, 0], [-151, -42, 'fire', 3, 0], [-136, 3, 'fire', 3, 0], [-116, 28, 'fire', 2, 1], [-66, -28, 'green', 3, 0], [-84, 14, 'green', 2, 0],
  [106, -84, 'ice', 3, 0], [90, -36, 'ice', 2, 0], [126, -24, 'ice', 3, 0], [131, 36, 'ice', 2, 1], [60, -22, 'green', 3, 0], [108, 68, 'green', 3, 0], [72, 24, 'green', 3, 0],
  [-25, 38, 'shock', 3, 0], [-34, 66, 'shock', 2, 0], [-94, 66, 'shock', 3, 0], [-40, 111, 'shock', 3, 0], [32, 58, 'green', 2, 1], [-6, 64, 'green', 2, 0], [-5, 106, 'green', 2, 1],
]
const POND = { x: 0, z: -2, r: 24 }, GATE = { x: 60, z: 113, r: 15 }
/** จุดแวะกลางทาง มีของใหญ่ให้จำทางได้: x, z, รัศมี, ชนิด */
export const SITES: [number, number, number, 'shroom' | 'stones' | 'stump'][] = [[-66, -100, 13, 'shroom'], [68, -104, 12, 'stones'], [-118, 30, 13, 'stump'], [70, 22, 12, 'shroom'], [110, 72, 14, 'stump'], [-8, 108, 13, 'stones']]
const GLADES: Glade[] = [{ x: 0, z: -154, r: 9 }, { x: 0, z: -126, r: 17 }, LAIR.fire, LAIR.ice, LAIR.shock, POND, GATE, { ...CACHES[0], r: 10 }, { ...CACHES[1], r: 9 }, { ...CACHES[3], r: 8 }, { x: -62, z: -30, r: 11 }, { x: 102, z: -42, r: 13 }, { x: 60, z: -26, r: 11 }, { x: 34, z: 60, r: 12 }, ...SITES.map(([x, z, r]) => ({ x, z, r }))]
/** กระถางไฟเย็นของผนึกเพลิง */
export const TORCHES: [number, number][] = [[-104, -49], [-153, -37], [-141, -10]]
/** หัวเสาสายฟ้าที่ถูกลากไปทิ้ง */
export const ORBS = [{ id: 'a', x: 39, z: 64 }, { id: 'b', x: -13, z: 114 }]
/** ดงไม้กลางที่โล่ง: เดินอ้อมได้รอบ */
const COPSES: Glade[] = [{ x: 3, z: -20, r: 4 }, { x: -12, z: 6, r: 3 }, { x: -103, z: -75, r: 5 }, { x: 98, z: -92, r: 5 }, { x: -148, z: -44, r: 2.6 }, { x: -33, z: 60, r: 2.8 }, { x: 66, z: -30, r: 3 }, { x: 84, z: 95, r: 3 }, { x: -78, z: 8, r: 2.8 }]
const ROADS: [number, number][][] = [
  [[0, -155], [2, -140], [0, -126]], [[0, -126], [-30, -120], [-66, -100], [-98, -78], [-132, -62]], [[0, -126], [32, -122], [68, -104], [100, -88], [126, -62]], [[0, -126], [12, -92], [-4, -62], [8, -34], [0, -2]],
  [[-132, -62], [-147, -48], [-158, -24], [-142, -10], [-118, 30], [-94, 62], [-72, 96]], [[-132, -62], [-105, -48], [-62, -30], [-28, -14], [0, -2]], [[126, -62], [102, -42], [60, -26], [30, -6], [0, -2]],
  [[126, -62], [122, -34], [142, 8], [128, 42], [110, 72], [84, 98], [60, 113]], [[0, -2], [-22, 28], [-32, 62], [-72, 96]], [[0, -2], [14, 28], [34, 60], [50, 88], [60, 113]], [[-72, 96], [-40, 112], [-8, 108], [26, 122], [60, 113]], [[60, 113], [62, 128]],
  [[-66, -100], [-57, -67], [-62, -30]], [[68, -104], [50, -66], [60, -26]], [[-62, -30], [-82, 8], [-118, 30]], [[60, -26], [70, 22], [110, 72]], [[14, 28], [-6, 66], [-8, 108]],
]
const WIDE = 5.4, R = 180
/** ระยะถึงแนวกลางทางเดินที่ใกล้สุด */
function roadRaw(x: number, z: number) {
  let d = 1e9
  for (const r of ROADS) for (let i = 1; i < r.length; i++) { const [ax, az] = r[i - 1], bx = r[i][0] - ax, bz = r[i][1] - az, k = THREE.MathUtils.clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, Math.hypot(ax + bx * k - x, az + bz * k - z)) }
  return d
}
/** ระยะถึงขอบป่า ติดลบ = ที่โล่งเดินได้ */
function woodRaw(x: number, z: number) {
  // ขอบลานเว้าแหว่งไม่เป็นวงกลม ทางเดินกว้างแคบไม่เท่ากัน แล้วหลอมต่อกันให้มน
  const blob = (g: Glade, i: number, k: number) => { const a = Math.atan2(x - g.x, z - g.z), s = i * 2.4 + g.x; return Math.hypot(g.x - x, g.z - z) - g.r * (1 + (Math.sin(a * 2 + s) * .15 + Math.sin(a * 3 + s * 2.3) * .11 + Math.sin(a * 5 + s * 1.7) * .05) * k) }
  const melt = (a: number, b: number) => { const h = Math.max(6 - Math.abs(a - b), 0) / 6; return Math.min(a, b) - h * h * 1.5 }
  let d = road(x, z) - WIDE - (noise(x * .07 + 40, z * .07 + 7) - .5) * 5; GLADES.forEach((g, i) => { d = melt(d, blob(g, i, 1)) }); COPSES.forEach((g, i) => { d = Math.max(d, -blob(g, i, .8)) })
  // หน้าประตูราชาต้องโล่ง และหลังประตูเป็นป่าทึบ
  if (Math.abs(x - KING_DOOR.x) < 9 && z > KING_DOOR.z - 1) d = Math.max(d, z - KING_DOOR.z - .6)
  return d + (noise(x * .3 + 20, z * .3 + 20) - .5) * 1.1
}
/** คำนวณล่วงหน้าเป็นตาราง ช่องละครึ่งเมตร (ใช้บ่อยมากทั้งตอนสร้างป่าและตอนชน) */
const GN = R * 4 + 1, bake = (f: (x: number, z: number) => number) => {
  const d = new Float32Array(GN * GN); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) d[j * GN + i] = f(i / 2 - R, j / 2 - R)
  return (x: number, z: number) => { const u = THREE.MathUtils.clamp((x + R) * 2, 0, GN - 1.001), v = THREE.MathUtils.clamp((z + R) * 2, 0, GN - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * GN + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + GN] * (1 - a) + d[k + GN + 1] * a) * b }
}
const road = bake(roadRaw)
export const wood = bake(woodRaw)
for (const k of KINDS) { const L = LAIR[k]; let best = -1e9; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283, x = L.x + Math.sin(a) * 10.6, z = L.z + Math.cos(a) * 10.6, s = Math.min(road(x, z), 9) + Math.min(0, -wood(x, z) - 2.4) * 9; if (s > best) { best = s; CAGE[k] = { x, z } } } }
const near = (k: Element, x: number, z: number) => 1 - THREE.MathUtils.smoothstep(Math.hypot(LAIR[k].x - x, LAIR[k].z - z), LAIR[k].r - 3, LAIR[k].r + 7)

/** ป้ายไม้บอกทาง */
export function signpost(text: string) {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d')!
  x.fillStyle = '#8a5a34'; x.fillRect(0, 0, 512, 160); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(40,20,8,${.05 + hash(i, 1) * .12})`; x.fillRect(0, hash(i, 2) * 160, 512, 1 + hash(i, 3) * 5) }
  x.fillStyle = '#fff0cc'; x.font = "700 78px 'Mali', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 84, 480)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
  const bark = new THREE.MeshStandardMaterial({ color: 0x6d4a30, roughness: .95, flatShading: true }), face = new THREE.MeshStandardMaterial({ map, roughness: .9 })
  const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 1.9, 7), bark), board = new THREE.Mesh(new THREE.BoxGeometry(1.7, .54, .1), [bark, bark, bark, bark, face, bark]); post.position.y = .95; board.position.set(0, 1.5, .1); board.rotation.z = .04
  g.add(post, board); g.traverse(o => { o.castShadow = o.receiveShadow = true }); return g
}

/** กอผลึกธาตุ */
function crystalGeo(seed: number, thin: number) {
  return mergeGeometries(Array.from({ length: 6 }, (_, i) => {
    const h = (i ? .5 + hash(i, seed) * .8 : 1.7), r = (.13 + hash(i, seed + 1) * .1) * thin, a = i * 1.26 + seed, g = new THREE.CylinderGeometry(r * .75, r, h * .75, 6).translate(0, h * .375, 0), t = new THREE.ConeGeometry(r * .75, h * .3, 6).translate(0, h * .9, 0)
    const m = mergeGeometries([g, t]); m.rotateZ(i ? .3 + hash(i, seed + 2) * .5 : .05); m.rotateY(a); m.translate(Math.cos(a) * (i ? .12 : 0), -.05, -Math.sin(a) * (i ? .12 : 0)); return m.toNonIndexed()
  }))
}

/** ลำแสงตั้งสูง ใช้หาทางจากไกล ๆ */
function pillar(c: THREE.Color, r: number, h: number) {
  return new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.CylinderGeometry(r, r * 1.7, h, 20, 1, true).translate(0, h / 2, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: c }, uT: { value: 0 }, uK: { value: 1 } },
    vertexShader: 'varying float vY, vF; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vY, vF; uniform vec3 uC; uniform float uT, uK; void main(){ float a = pow(max(1. - vY, 0.), 1.4) * vF * vF * (.42 + .1 * sin(vY * 40. - uT * 3.)); gl_FragColor = vec4(uC * a * uK, 1.); }',
  }))
}

/** ภาพแผนที่จากมุมบน เหนืออยู่บน ใช้ทั้งมินิแมพและแผนที่เต็ม */
export function forestMap() {
  const n = R * 4, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), D = im.data
  const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k))), TINT: Record<Element, number[]> = { fire: [196, 98, 62], ice: [150, 214, 236], shock: [226, 192, 84] }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = i / 2 - R, Z = j / 2 - R, d = wood(X, Z), q = (j * n + i) * 4; if (d > 5 || Math.hypot(X, Z) > R) { D[q + 3] = 0; continue }
    let k = mix([126, 186, 104], [222, 200, 150], 1.35 - road(X, Z) * .42); for (const e of KINDS) k = mix(k, TINT[e], near(e, X, Z) * .7);
    k = d > 0 ? mix([28, 66, 52], [16, 34, 40], d / 5) : d > -.9 ? mix(k, [30, 58, 44], .55) : k; D[q] = k[0]; D[q + 1] = k[1]; D[q + 2] = k[2]; D[q + 3] = d > 0 ? 255 * Math.min(1, (5 - d) / 3) : 255
  }
  x.putImageData(im, 0, 0); return { image: c, R }
}

export function buildForest() {
  const root = new THREE.Group(), dot = softDot(), col: Colliders = { circles: [], boxes: [], field: wood }, ticks: ((dt: number, t: number, at: THREE.Vector3) => void)[] = []
  const ash = new THREE.Color(.13, .055, .03), frost = new THREE.Color(.34, .62, .72), gold = new THREE.Color(.42, .33, .05)
  root.add(makeIsland({
    R, seed: 11, clumps: 440000, flowers: 14000, tall: 1.05, dark: 0x1f6a4c, mid: 0x3f9a52, light: 0x86c85a, soil: 0x8a6a4a, span: R * 2.1, tile: 12,
    grows: (x, z) => wood(x, z) < 3 && !BARE.some(([a, b, s]) => Math.abs(x - a) < s && Math.abs(z - b) < s),
    dirt: (x, z) => { if (wood(x, z) > 1) return 0; let d = Math.max(0, 1.15 - road(x, z) * .62); for (const k of KINDS) { const n = near(k, x, z); if (n > 0) d = Math.max(d, (noise(x * .3 + 5, z * .3) - .42) * 1.7 * n) } for (const f of HEARTHS) d = Math.max(d, 1.3 - Math.hypot(x - f.x, z - f.z) * .42); return d * (1 - THREE.MathUtils.smoothstep(wood(x, z), -.5, 1)) },
    tone: (x, z, c) => { const f = near('fire', x, z), i = near('ice', x, z), s = near('shock', x, z); if (f) c.lerp(ash, f * .8); if (i) c.lerp(frost, i * .85); if (s) c.lerp(gold, s * .7) },
  }, 26))

  // ---------- ต้นไม้: แถวหน้าจางได้ตอนบังกล้อง แถวหลังวาดรวบ ----------
  const grove = new Grove(); root.add(grove.root)
  const LEAF = { green: [0x2f8f58, 0x3fa85a, 0x5cb85a, 0x2a8a6c, 0x74bd5a], fire: [0xb8562a, 0xd8883a, 0x8a4028], ice: [0x9adcf0, 0xc8f0ff, 0x6ab8dc], shock: [0xf0c83a, 0xd8a02a, 0x9a78d8] }
  const leafAt = (x: number, z: number, i: number) => { const k = KINDS.find(k => near(k, x, z) > .25 + hash(i, 9) * .3), l = LEAF[k ?? 'green']; return l[Math.floor(hash(i, 40) * l.length)] }
  const placed = new Map<string, [number, number][]>(), cell = (v: number) => Math.floor(v / 4)
  const free = (x: number, z: number, gap: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of placed.get(`${cell(x) + i},${cell(z) + j}`) ?? []) if (Math.hypot(a - x, b - z) < gap) return false; const k = `${cell(x)},${cell(z)}`; if (!placed.has(k)) placed.set(k, []); placed.get(k)!.push([x, z]); return true }
  const door = (x: number, z: number) => Math.abs(x - KING_DOOR.x) < 3.2 && z > KING_DOOR.z - 2 && z < KING_DOOR.z + 5
  const back: { x: number; z: number; s: number; color: number }[] = [], low: typeof back = []
  for (let i = 0, n = 0; i < 104000; i++) {
    const a = hash(i, 101) * 6.283, r = Math.sqrt(hash(i, 102)) * (R - 2), x = Math.cos(a) * r, z = Math.sin(a) * r, d = wood(x, z)
    if (d > 1 && d < 3 && !door(x, z) && free(x, z, 2.5)) grove.tree(x, z, .95 + hash(i, 103) * .55, n++, leafAt(x, z, i))
  }
  for (let i = 0; i < 68000; i++) {
    const a = hash(i, 111) * 6.283, r = Math.sqrt(hash(i, 112)) * (R - 2), x = Math.cos(a) * r, z = Math.sin(a) * r, d = wood(x, z)
    if (d >= 3 && d < 12 && !door(x, z) && free(x, z, 2.7)) back.push({ x, z, s: 1.1 + hash(i, 113) * .7, color: leafAt(x, z, i) })
    if (d > .35 && d < 1.3 && !door(x, z) && hash(i, 114) < .8) low.push({ x, z, s: .75 + hash(i, 115) * .7, color: leafAt(x, z, i + 7) })
  }
  grove.many('tree', back); grove.many('bush', low)
  for (let i = 0; i < 9300; i++) { const a = hash(i, 121) * 6.283, r = Math.sqrt(hash(i, 122)) * R, x = Math.cos(a) * r, z = Math.sin(a) * r, d = wood(x, z); if (d > -.4 && d < .5 && hash(i, 123) < .3 && !door(x, z)) root.add(rock(x, z, .3 + hash(i, 124) * .6, i)) }

  // ต้นไม้กับหินเดี่ยว ๆ กลางที่โล่ง เดินชนได้ ใช้บังตัวได้
  const quiet = (x: number, z: number) => road(x, z) > 2.6 && !door(x, z) && KINDS.every(k => Math.hypot(LAIR[k].x - x, LAIR[k].z - z) > LAIR[k].r - 1) && HEARTHS.every(f => Math.hypot(x - f.x, z - f.z) > 7) && BARE.every(([a, b, s]) => Math.hypot(a - x, b - z) > s * 1.5) && TORCHES.every(([a, b]) => Math.hypot(a - x, b - z) > 4) && ORBS.every(o => Math.hypot(o.x - x, o.z - z) > 3.5) && CACHES.every(c => Math.hypot(c.x - x, c.z - z) > 4) && SITES.every(([a, b]) => Math.hypot(a - x, b - z) > 7.5) && POSTS.every(([a, b]) => Math.hypot(a - x, b - z) > 3.5)
  for (let i = 0, n = 0; i < 23000 && n < 150; i++) {
    const a = hash(i, 151) * 6.283, r = Math.sqrt(hash(i, 152)) * R, x = Math.cos(a) * r, z = Math.sin(a) * r; if (wood(x, z) > -3 || !quiet(x, z) || !free(x, z, 3.9)) continue
    if (n++ % 3) { const s = 1 + hash(i, 153) * .5; grove.tree(x, z, s, i, leafAt(x, z, i)); col.circles.push([x, z, .42 * s]) } else { const s = .8 + hash(i, 154) * .9; root.add(rock(x, z, s, i)); col.circles.push([x, z, s * .85]) }
  }

  // ---------- เห็ดเรืองแสงกับแอ่งเมือก ----------
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3()
  const strew = (geo: THREE.BufferGeometry, mat: THREE.Material, list: [number, number, number][], y = 0, flat = false) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach(([x, z, s], i) => m.setMatrixAt(i, M.compose(P.set(x, y + i % 7 * .002, z), q.setFromEuler(E.set(flat ? -Math.PI / 2 : 0, flat ? 0 : hash(i, 7) * 6.28, flat ? hash(i, 7) * 6.28 : 0)), S.setScalar(s)))); m.count = list.length; m.castShadow = !flat; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m }
  const spots = (n: number, seed: number, lo: number, hi: number, s0: number, s1: number, ok: (x: number, z: number) => boolean = () => true) => { const out: [number, number, number][] = []; for (let i = 0; out.length < n && i < 50000; i++) { const a = hash(i, seed) * 6.283, r = Math.sqrt(hash(i, seed + 1)) * R, x = Math.cos(a) * r, z = Math.sin(a) * r, d = wood(x, z); if (d > lo && d < hi && !door(x, z) && HEARTHS.every(f => Math.hypot(x - f.x, z - f.z) > 4) && BARE.every(([a, b, s]) => Math.abs(x - a) > s || Math.abs(z - b) > s) && ok(x, z)) out.push([x, z, s0 + hash(i, seed + 2) * (s1 - s0)]) } return out }
  const wild = (x: number, z: number) => KINDS.every(k => near(k, x, z) < .3), shrooms = spots(440, 131, -.9, .6, .5, 1.5, wild)
  strew(new THREE.CylinderGeometry(.09, .13, .62, 8).translate(0, .3, 0), new THREE.MeshStandardMaterial({ color: 0xe8f4dc, roughness: .8 }), shrooms)
  strew(new THREE.SphereGeometry(.36, 16, 9, 0, 6.283, 0, 1.6).scale(1, .72, 1).translate(0, .54, 0), new THREE.MeshStandardMaterial({ color: 0x3fe0c0, roughness: .4, emissive: 0x18c8a0, emissiveIntensity: .7 }), shrooms)
  const goo = (c: number) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .12, clearcoat: 1, transparent: true, opacity: .8, depthWrite: false, emissive: c, emissiveIntensity: .12 })
  PUDDLE_GEOS.forEach((g, i) => strew(g, goo([0x3fc86a, 0x4ad88a, 0x38b858][i]), spots(145, 141 + i * 5, -9, -.7, .5, 1.5, wild), .035, true))

  // ---------- ลานสามธาตุ: กอผลึก และลำแสงที่เห็นจากไกล ----------
  const beams = {} as Record<Element, { o: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; k: number }>
  const LOOK = { fire: { color: 0x2a1a1a, em: 0xff4a12, k: 1.1, thin: 1.5 }, ice: { color: 0xbfeaff, em: 0x3fb0ff, k: .45, thin: 1 }, shock: { color: 0xffe070, em: 0xffb400, k: .8, thin: .72 } }
  for (const [n, k] of KINDS.entries()) {
    const L = LAIR[k], s = LOOK[k], at: [number, number, number][] = []; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283 + hash(i, n) * .2, r = L.r - .6 + hash(i, n + 60) * 1.8, x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r; if (road(x, z) > WIDE - .3 && wood(x, z) > -1.4) at.push([x, z, .7 + hash(i, n + 70) * 1.1]) }
    strew(crystalGeo(n * 11 + 3, s.thin), new THREE.MeshPhysicalMaterial({ color: s.color, roughness: .18, clearcoat: .8, flatShading: true, emissive: s.em, emissiveIntensity: s.k }), at)
    PUDDLE_GEOS.forEach((g, i) => strew(g, goo([[0xc83210, 0xd84a14, 0xa82408], [0x7ad0f0, 0x5ab8e8, 0x9ae0f8], [0xe8b820, 0xf0cc40, 0xd8a010]][n][i]), Array.from({ length: 4 }, (_, j) => { const a = hash(j, i * 3 + n) * 6.283, r = 3 + hash(j, i * 5 + n + 20) * 8; return [L.x + Math.sin(a) * r, L.z + Math.cos(a) * r, .6 + hash(j, i + n) * .8] as [number, number, number] }), .03, true))
    const c = ELEMENTS[k].c.clone().multiplyScalar(1.3), o = pillar(c, 1.3, 110); o.position.set(L.x, 0, L.z); root.add(o); beams[k] = { o, k: 1 }
  }

  // ---------- กองไฟ ป้าย ----------
  const fires = HEARTHS.map(at => { const f = campfire(at, dot); root.add(f.root); col.circles.push([at.x, at.z, 1.15]); return { ...f, at, lit: false, k: 0 } })
  // มีแสงไฟดวงเดียว ย้ายไปอยู่กองที่ใกล้เรา (แสงที่มีเงาแพง ไม่เปิดพร้อมกันหลายดวง) กองที่ยังไม่จุดไม่มีไฟ
  const lamp = fires[0].light, lampAt = lamp.position.clone(); for (const f of fires.slice(1)) f.light.removeFromParent()
  ticks.push((d, t, at) => { const n = fires.reduce((a, b) => a.at.distanceTo(at) < b.at.distanceTo(at) ? a : b); lamp.position.copy(lampAt).add(n.at).sub(WOOD_FIRE); for (const f of fires) { f.k += ((f.lit ? 1 : 0) - f.k) * Math.min(1, 3 * d); f.tick(d, t); f.heat(f.k) } lamp.intensity = n.light.intensity })
  for (const [t, x, z, r] of [['ซากเมือง', 2.8, -157.4, 0], ['ป่าสไลม์', -4, -142, Math.PI]] as const) { const s = signpost(t); s.position.set(x, 0, z); s.rotation.y = r; root.add(s); col.circles.push([x, z, .25]) }

  // ---------- ประตูราชาสไลม์ ----------
  const gate = new THREE.Group(); gate.position.copy(KING_DOOR); gate.rotation.y = Math.PI; root.add(gate) // หันหน้าไปทางเหนือ
  const blocks: THREE.BufferGeometry[] = [], block = (w: number, h: number, d: number, x: number, y: number, rz: number, i: number) => { const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) * (1 + (hash(i, Math.round(p.getY(j) * 9)) - .5) * .12), p.getY(j) * (1 + (hash(i, Math.round(p.getX(j) * 9)) - .5) * .08), p.getZ(j) * (.92 + hash(i, 5) * .2)); g.rotateZ(rz); g.translate(x, y, 0); blocks.push(g.toNonIndexed()) }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) block(1.15, .86, 1.3, s * 2.45, .42 + i * .84, 0, i + (s + 1) * 5)
  for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * Math.PI; block(.98, 1.05, 1.25, Math.cos(a) * 2.45, 2.55 + Math.sin(a) * 2.45, a - Math.PI / 2, i + 30) }
  const stone = mergeGeometries(blocks); stone.computeVertexNormals(); const arch = new THREE.Mesh(stone, new THREE.MeshStandardMaterial({ color: 0x7f8a94, roughness: .95, flatShading: true })); arch.castShadow = arch.receiveShadow = true; gate.add(arch)
  const jelly = slimeMat(0, .5), drip = (x: number, y: number, z: number, sx: number, sy: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), jelly.m); m.position.set(x, y, z); m.scale.set(sx, sy, .5); m.castShadow = true; gate.add(m) }
  for (const [x, y, sx, sy] of [[-2.2, 4.1, .75, .55], [-2.75, 3.3, .42, .8], [2.3, 4.2, .8, .5], [2.85, 3.5, .36, .7], [0, 5.35, 1.1, .36], [-2.6, .3, .8, .4], [2.6, .28, .75, .36]]) drip(x, y, .5, sx, sy)
  const film = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-1.95, 0); s.lineTo(1.95, 0); s.lineTo(1.95, 2.55); s.absarc(0, 2.55, 1.95, 0, Math.PI, false); s.lineTo(-1.95, 0); return s })(), 24), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOpen: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uT, uOpen; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      vec3 hue(float x){ return clamp(abs(fract(x + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); }
      void main(){ vec2 p = vP - vec2(0., 2.); float r = length(p), a = atan(p.y, p.x), w = n(p * 1.4 + vec2(0., uT * .3)) * .6 + n(p * 3.1 - vec2(uT * .2, uT * .5)) * .4;
        float hole = uOpen * 4.6 + (w - .5) * .7 * step(.001, uOpen); if (r < hole) { float s = n(p * 2.2 + vec2(sin(uT * .6), uT * .8)); gl_FragColor = vec4(mix(vec3(.45, .95, .8), vec3(1., 1., .9), s), (.18 + s * .4) * uOpen * smoothstep(2.9, 1.2, r)); return; }
        vec3 c = hue(w * .7 + r * .08 + uT * .03) * .55 + .1; float band = smoothstep(.46, .5, w) * smoothstep(.56, .5, w); c += band * .6 + smoothstep(.35, 0., r - hole) * step(.001, uOpen);
        gl_FragColor = vec4(c, .86); }`,
  })); gate.add(film)
  const sockets = KINDS.map((k, i) => {
    const a = Math.PI / 2 + (1 - i) * .52, x = Math.cos(a) * 2.45, y = 2.55 + Math.sin(a) * 2.45, m = new THREE.MeshPhysicalMaterial({ color: 0x20222c, roughness: .15, clearcoat: 1, flatShading: true, emissive: ELEMENTS[k].c, emissiveIntensity: 0 }), g = new THREE.Mesh(new THREE.OctahedronGeometry(.27, 0), m), ring = new THREE.Mesh(new THREE.TorusGeometry(.34, .06, 8, 24), new THREE.MeshStandardMaterial({ color: 0xffc04a, metalness: 1, roughness: .3 }))
    g.position.set(x, y, .72); ring.position.set(x, y, .68); gate.add(g, ring); return { k, m, g, on: 0 }
  })
  col.boxes.push([KING_DOOR.x - 3.1, KING_DOOR.z - .6, KING_DOOR.x + 3.1, KING_DOOR.z + 1])

  // ---------- ของใหญ่ประจำจุดแวะ: เห็ดยักษ์ วงหินเก่า ตอไม้โบราณ ----------
  const capMat = new THREE.MeshStandardMaterial({ color: 0x2fb8a8, roughness: .35, emissive: 0x18c8a0, emissiveIntensity: .45 }), stemMat = new THREE.MeshStandardMaterial({ color: 0xe8f4dc, roughness: .8 }), dotMat = new THREE.MeshStandardMaterial({ color: 0xf4fff0, roughness: .5, emissive: 0xa0ffe0, emissiveIntensity: .5 }), oldStone = new THREE.MeshStandardMaterial({ color: 0x8a94a0, roughness: .95, flatShading: true }), rune = new THREE.MeshStandardMaterial({ color: 0x203038, emissive: 0x6affd8, emissiveIntensity: 1.6 }), bark = new THREE.MeshStandardMaterial({ color: 0x6d4a30, roughness: .95, flatShading: true }), wood0 = new THREE.MeshStandardMaterial({ color: 0xc89a62, roughness: .9 }), mossy = new THREE.MeshStandardMaterial({ color: 0x5a9a48, roughness: 1, flatShading: true })
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o }
  const cap = new THREE.SphereGeometry(1, 40, 18, 0, 6.283, 0, 1.75).scale(1, .62, 1), stem = new THREE.CylinderGeometry(.2, .34, 1, 16, 6).translate(0, .5, 0); { const p = stem.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 2.4) * .1); stem.computeVertexNormals() }
  for (const [n, [sx, sz, , kind]] of SITES.entries()) {
    const g = new THREE.Group(); g.position.set(sx, 0, sz); g.rotation.y = n * 1.3; root.add(g); const solid = (x: number, z: number, r: number) => { const a = g.rotation.y; col.circles.push([sx + x * Math.cos(a) + z * Math.sin(a), sz - x * Math.sin(a) + z * Math.cos(a), r]) }
    if (kind === 'shroom') for (const [i, [x, z, h, w]] of ([[0, 0, 5.4, 2.7], [2.9, 1.5, 3.3, 1.7], [-2.2, 2.4, 2.3, 1.25], [1, -2.9, 2.7, 1.4]] as const).entries()) {
      const m = new THREE.Group(); m.position.set(x, 0, z); m.rotation.set(.05 * i, i * 2, -.06 * i); g.add(m); put(stem, stemMat, 0, -.1, 0, m).scale.set(w * .8, h, w * .8); const c = put(cap, capMat, .06 * w, h - .25, 0, m); c.scale.setScalar(w); solid(x, z, w * .3)
      for (let j = 0; j < 9; j++) { const a = j * 2.4, e = .25 + (j % 4) * .28, d = put(new THREE.SphereGeometry(.1 + hash(j, i) * .09, 10, 8), dotMat, Math.sin(a) * Math.sin(e), Math.cos(e) * .62, Math.cos(a) * Math.sin(e), c); d.scale.y = .5; d.castShadow = false }
    }
    else if (kind === 'stones') for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283, fallen = i === 5, h = 2.3 + hash(i, n + 3) * 1.3, geo = new THREE.BoxGeometry(1.05, h, .62, 2, 4, 2), p = geo.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j) / h + .5, k = 1 - y * .28; p.setXYZ(j, p.getX(j) * k + (hash(i, Math.round(y * 9)) - .5) * .12, p.getY(j), p.getZ(j) * k) }; const q = geo.toNonIndexed(); q.computeVertexNormals()
      const m = put(q, oldStone, Math.sin(a) * 4.6, fallen ? .3 : h / 2 - .1, Math.cos(a) * 4.6, g); m.rotation.y = a; if (fallen) m.rotation.x = Math.PI / 2; else { m.rotation.z = (hash(i, 8) - .5) * .16; const s = put(new THREE.TorusGeometry(.17, .035, 6, 4 + i % 3), rune, 0, h * .12, -.31, m); s.castShadow = false } solid(Math.sin(a) * 4.6, Math.cos(a) * 4.6, fallen ? .9 : .62)
    }
    else {
      const geo = new THREE.CylinderGeometry(2.3, 3.1, 1.7, 26, 5).translate(0, .85, 0), p = geo.attributes.position; for (let j = 0; j < p.count; j++) { const a = Math.atan2(p.getX(j), p.getZ(j)), y = p.getY(j) / 1.7, k = 1 + Math.sin(a * 7) * .07 + Math.max(0, Math.sin(a * 5 + 1)) * (1 - y) ** 2 * .4; p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k) } const q = geo.toNonIndexed(); q.computeVertexNormals(); put(q, bark, 0, -.05, 0, g); solid(0, 0, 2.9)
      for (let j = 0; j < 5; j++) { const o = put(new THREE.CylinderGeometry(2.1 - j * .42, 2.1 - j * .42, .03, 30), j % 2 ? bark : wood0, 0, 1.67 + j * .012, 0, g); o.castShadow = false } for (let j = 0; j < 7; j++) { const a = j * .9 + 1, o = put(new THREE.IcosahedronGeometry(.35 + hash(j, 4) * .3, 1), mossy, Math.sin(a) * 2.3, 1.5, Math.cos(a) * 2.3, g); o.scale.y = .4 }
      const log = put(new THREE.CylinderGeometry(.75, .95, 5.4, 14), bark, 4.9, .75, 2.4, g); log.rotation.set(Math.PI / 2, 0, .35); for (let j = -2; j <= 2; j++) solid(4.9 - Math.sin(.35) * j * 1.2, 2.4 + Math.cos(.35) * j * 1.2, .9)
    }
  }

  // ---------- ถ่านไฟเก่า ----------
  const caches = CACHES.map(c => { const r = relic(new THREE.Vector3(c.x, 0, c.z), 0xff8a2a, dot); root.add(r.root); col.circles.push([c.x, c.z, .62]); ticks.push((_, t) => r.tick(t)); return { ...c, light: r.light, at: r.at } })

  // ---------- ละอองแสงลอยรอบตัวเรา ----------
  const nF = 130, fp = new Float32Array(nF * 3), fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3))
  const flies = new THREE.Points(fg, new THREE.PointsMaterial({ map: dot, color: 0xb8ffb0, size: .3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flies.frustumCulled = false; root.add(flies)
  ticks.push((_, t, at) => { for (let i = 0; i < nF; i++) { const W = 40, wrap = (v: number, c: number) => c + ((v - c + W / 2) % W + W) % W - W / 2; fp[i * 3] = wrap(hash(i, 81) * W + Math.sin(t * .4 + i) * 1.4, at.x); fp[i * 3 + 1] = .5 + hash(i, 82) * 3.6 + Math.sin(t + i * 2) * .3; fp[i * 3 + 2] = wrap(hash(i, 83) * W + Math.cos(t * .33 + i) * 1.4, at.z) } fg.attributes.position.needsUpdate = true })

  rimAll(root, 0xa8ffd8, 3, .22)
  // ของเดี่ยว ๆ ที่ไกลเกินหมอก ไม่ต้องวาด
  const far: { o: THREE.Object3D; x: number; z: number; r: number }[] = []; let look = 0
  root.traverse(o => { if (!(o instanceof THREE.Mesh)) return
    if (o.geometry instanceof THREE.InstancedBufferGeometry) { const s = o.geometry.boundingSphere; if (s && s.radius < 30) far.push({ o, x: s.center.x, z: s.center.z, r: 50 }) }
    else if (o.parent === grove.root) { const s = o instanceof THREE.InstancedMesh ? o.boundingSphere : null; far.push({ o, x: s ? s.center.x : o.position.x, z: s ? s.center.z : o.position.z, r: s ? 66 + s.radius : 58 }) } })
  for (const f of far) { f.o.updateMatrix(); f.o.matrixAutoUpdate = false } // อยู่กับที่ ไม่ต้องคิดตำแหน่งใหม่ทุกเฟรม
  let opened = 0, open = false
  return {
    root, col, caches, gate,
    /** ชิ้นส่วนที่มีแล้ว และประตูเปิดหรือยัง */
    set(keys: Element[], isOpen: boolean, now = false) { for (const s of sockets) { s.on = keys.includes(s.k) ? 1 : 0; if (now) s.m.emissiveIntensity = s.on * 1.6 } open = isOpen; if (now) opened = open ? 1 : 0; for (const k of KINDS) if (now) beams[k].k = keys.includes(k) ? 0 : 1; this.keys = keys }, keys: [] as Element[],
    /** กล้องต้องอยู่ในแนวต้นไม้ */
    clear: (x: number, z: number) => wood(x, z) < 1.1,
    occlude: grove.occlude.bind(grove),
    /** จุดหรือดับกองไฟ (ลำดับใน HEARTHS) */
    kindle(lit: number[], now = false) { fires.forEach((f, i) => { f.lit = lit.includes(i); if (now) f.k = +f.lit }) },
    tick(dt: number, t: number, at: THREE.Vector3) {
      for (const f of ticks) f(dt, t, at); jelly.u.uTime.value = t; film.material.uniforms.uT.value = t
      opened += ((open ? 1 : 0) - opened) * Math.min(1, 1.1 * dt); film.material.uniforms.uOpen.value = opened < .002 ? 0 : opened
      for (const s of sockets) { s.m.emissiveIntensity += (s.on * (1.4 + Math.sin(t * 3) * .3) - s.m.emissiveIntensity) * Math.min(1, 3 * dt); s.g.rotation.y = t * .8 * s.on }
      for (const k of KINDS) { const b = beams[k]; b.k += ((this.keys.includes(k) ? 0 : 1) - b.k) * Math.min(1, dt); b.o.visible = b.k > .02; b.o.material.uniforms.uK.value = b.k * THREE.MathUtils.smoothstep(Math.hypot(LAIR[k].x - at.x, LAIR[k].z - at.z), 13, 24); b.o.material.uniforms.uT.value = t }
      if ((look -= dt) <= 0) { look = .25; for (const f of far) f.o.visible = Math.hypot(f.x - at.x, f.z - at.z) < f.r }
    },
  }
}
export type Forest = ReturnType<typeof buildForest>
