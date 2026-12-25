// เมืองท่าม่านหมอก: ลานหินริมทะเล ท่าเรือไม้ยื่นไปทางใต้ ประภาคาร ร้านสามร้าน เรือประมง และเรือดำที่ทอดสมออยู่กลางหมอก
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { signpost } from './forest.ts'
import { hash, makeIsland, noise, type Colliders } from './island.ts'
import { cobble, house, Kit, STONE, STONE2, WOOD } from './kingdom.ts'
import { rimAll, softDot } from './look.ts'
import { board, Mist } from './mist.ts'
import { Grove, rock } from './nature.ts'
import { makeSea, SEA, shoreMap } from './sea.ts'
import { shipModel, loom } from './ship.ts'
import { campfire } from './world.ts'

export const PORT_R = 58, LAND = 34
/** กองไฟ ทางเข้าจากหมู่บ้าน (เหนือ) ทางไปชายฝั่ง (ตะวันออก) และปลายสะพานท่าเรือที่ขึ้นเรือดำ */
export const PORT_FIRE = new THREE.Vector3(0, 0, -2), PORT_IN = new THREE.Vector3(0, 0, -28), PORT_EAST = new THREE.Vector3(28.6, 0, -4), PIER_END = new THREE.Vector3(0, 0, 50), PIER_MID = new THREE.Vector3(0, 0, 40)
export type PortShop = 'charm' | 'dock' | 'rig'
export const PORT_SHOPS: Record<PortShop, { x: number; z: number; roof: number; sign: string; tint: string }> = {
  charm: { x: -13.5, z: -10, roof: 0x6a4a9a, sign: 'ร้านเครื่องราง', tint: '#4c3478' }, rig: { x: 13.5, z: -13, roof: 0x2f7a80, sign: 'ร้านชุดกะลาสี', tint: '#1f5a62' }, dock: { x: 14.5, z: 8.5, roof: 0xb8683a, sign: 'ร้านของใช้ท่าเรือ', tint: '#8a4a26' },
}
export const portFront = (id: PortShop, d: number, s = 0) => { const h = PORT_SHOPS[id], x = h.x - PORT_FIRE.x, z = h.z - PORT_FIRE.z, n = Math.hypot(x, z), ux = -x / n, uz = -z / n; return new THREE.Vector3(h.x + ux * d + uz * s, 0, h.z + uz * d - ux * s) }
export const LIGHTHOUSE = { x: -20, z: 13 }
const HOMES: [number, number, number][] = [[-22, -3, 0x4a7a98], [-7.5, -21, 0xa85a4a], [7.5, -22.5, 0x5a8a68], [22.5, -19, 0xc09048], [-20.5, -17.5, 0x7a6a9a]]
/** สะพานไม้: x0 z0 x1 z1 */
const PIERS: [number, number, number, number][] = [[-2.4, 24, 2.4, 52], [-13, 37, 2, 40.6], [-13.4, 37, -9.8, 47]]
const inBox = (x: number, z: number, [a, b, c, d]: number[], pad = 0) => Math.max(a - pad - x, x - c - pad, b - pad - z, z - d - pad)
/** ระยะถึงขอบที่เดินได้ ติดลบ = เดินได้ */
export const portEdge = (x: number, z: number) => Math.min(Math.hypot(x, z) - (LAND - 3.6), ...PIERS.map(p => inBox(x, z, p)))

export function portMap() {
  const n = PORT_R * 8, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!; x.translate(n / 2, n / 2); x.scale(4, 4)
  x.fillStyle = '#24506a'; x.beginPath(); x.arc(0, 0, PORT_R, 0, 7); x.fill(); x.fillStyle = '#7f867a'; x.beginPath(); x.arc(0, 0, LAND - 2.6, 0, 7); x.fill(); x.fillStyle = '#a08468'; for (const [a, b, d, e] of PIERS) x.fillRect(a, b, d - a, e - b)
  x.fillStyle = '#35293c'; for (const [a, b] of [...HOMES, ...Object.values(PORT_SHOPS).map(s => [s.x, s.z] as const)]) { x.beginPath(); x.arc(a, b, 2.6, 0, 7); x.fill() } x.beginPath(); x.arc(LIGHTHOUSE.x, LIGHTHOUSE.z, 2.6, 0, 7); x.fill(); return { image: c, R: PORT_R }
}
export function buildPort() {
  const root = new THREE.Group(), dot = softDot(), col: Colliders = { circles: [], boxes: [], field: portEdge }, F = PORT_FIRE
  const lane = (x: number, z: number) => Math.min(Math.abs(x), x > 0 ? Math.abs(z + 3 - 0) : 9)
  root.add(makeIsland({ R: LAND, seed: 31, clumps: 15000, flowers: 500, tall: .7, dark: 0x3c6a5a, mid: 0x6a9068, light: 0xa8b878, soil: 0xb8a684, grows: (x, z) => z < 17,
    dirt: (x, z) => Math.max(0, 1.6 - Math.max(0, Math.hypot(x - F.x, z - F.z) - 7) * .7, 1.4 - Math.max(0, lane(x, z) - 1.8) * .9, (z - 12) * .35 + noise(x * .3, z * .3), ...Object.values(PORT_SHOPS).map(s => 1.5 - Math.max(0, Math.hypot(x - s.x * .74, z - s.z * .74) - 2.6) * .7)) }, 9))
  const sea = makeSea(shoreMap((x, z) => (LAND - .9 - Math.hypot(x, z)) * 1.4, PORT_R + 6, 256), PORT_R + 6, -.42, SEA.dusk); root.add(sea.mesh)
  const stone = cobble(), ground = (g: THREE.BufferGeometry, y: number) => { const p = g.attributes.position, uv: number[] = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 3.4, p.getZ(i) / 3.4); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: stone, roughness: .9, color: 0xc0c8d0 })); m.position.y = y; m.receiveShadow = true; root.add(m) }
  ground(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2).translate(F.x, 0, F.z), .035); ground(new THREE.PlaneGeometry(3.4, 55).rotateX(-Math.PI / 2).translate(0, 0, -2), .03); ground(new THREE.PlaneGeometry(28, 3).rotateX(-Math.PI / 2).translate(15, 0, -3.4), .032)

  // ---------- บ้าน ร้าน ----------
  const k = new Kit(), win = new Kit(), face = (x: number, z: number) => Math.atan2(F.x - x, F.z - z)
  Object.values(PORT_SHOPS).forEach((s, i) => { house(k, win, s.x, s.z, face(s.x, s.z), 5, 3.8, s.roof, i + 20, false); col.circles.push([s.x, s.z, 2.8]) }); HOMES.forEach(([x, z, c], i) => { house(k, win, x, z, face(x, z), 4.2, 3.5, c, i + 26, false); col.circles.push([x, z, 2.5]) })
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, envMapIntensity: .6, side: THREE.DoubleSide }), glass = new THREE.MeshStandardMaterial({ color: 0x5a4838, roughness: .2, emissive: 0xffa848, emissiveIntensity: 1 }); root.add(k.mesh(mat), new THREE.Mesh(mergeGeometries(win.parts), glass))
  for (const s of Object.values(PORT_SHOPS)) { const b = board(s.sign, s.tint), a = face(s.x, s.z); b.position.set(s.x + Math.sin(a) * 2.2, 2.42, s.z + Math.cos(a) * 2.2); b.rotation.y = a; root.add(b) }
  const f = new Kit(), hot = new Kit()
  for (const [id, s] of Object.entries(PORT_SHOPS) as [PortShop, (typeof PORT_SHOPS)[PortShop]][]) {
    const c = portFront(id, 5.1), a = face(s.x, s.z); f.at(c.x, 0, c.z, a); hot.at(c.x, 0, c.z, a); for (const o of [-1, 0, 1]) { const p = portFront(id, 5.1, o * 1.15); col.circles.push([p.x, p.z, .62]) }
    f.box(3.4, .12, 1, 0x8a6a54, [0, .95, 0]).box(3.2, .9, .1, 0x6a5040, [0, .45, .4]).box(.1, .9, .8, 0x6a5040, [-1.6, .45, 0]).box(.1, .9, .8, 0x6a5040, [1.6, .45, 0]); for (const x of [-1.6, 1.6]) for (const z of [-.75, .55]) f.box(.1, 2.5 - z * .3, .1, WOOD, [x, 1.25 - z * .15, z])
    const stripe = new THREE.Color(s.tint).getHex(); for (let i = 0; i < 8; i++) f.box(.44, .07, 1.7, i % 2 ? 0xd8d0bc : stripe, [-1.54 + i * .44, 2.44, -.1], [.2, 0, 0], .02)
    if (id === 'charm') { // ผ้าม่วง ลูกแก้ว เครื่องรางห้อยราว
      f.box(3.1, .04, .8, 0x5a3a8a, [0, 1.03, 0]).add(new THREE.CylinderGeometry(.18, .24, .14, 14), 0xc8a050, [0, 1.1, .05]); hot.add(new THREE.SphereGeometry(.24, 20, 14), 0xa890ff, [0, 1.38, .05], undefined, 0)
      for (let i = 0; i < 7; i++) { const x = -1.35 + i * .45; f.box(.012, .34, .012, 0xe8dcc0, [x, 2.1, .5]); hot.add(i % 3 ? new THREE.OctahedronGeometry(.075) : new THREE.TorusGeometry(.07, .02, 6, 14), [0x7af0c0, 0xff7a6a, 0xffd36a, 0x9ab4ff][i % 4], [x, 1.9 - (i % 2) * .08, .5], undefined, 0) }
      for (const x of [-1.05, 1.05]) { f.add(new THREE.CylinderGeometry(.07, .09, .2, 10), 0xf4ecd8, [x, 1.14, .1]); hot.add(new THREE.SphereGeometry(.045, 8, 8).scale(1, 1.7, 1), 0xffc060, [x, 1.31, .1], undefined, 0) }
    } else if (id === 'rig') { // หมวกสามมุม เสื้อโค้ตบนหุ่น ฉมวกพิง
      for (const x of [-1, .1]) f.add(new THREE.CylinderGeometry(.34, .34, .04, 3), 0x24505c, [x, 1.1, 0], [0, x, 0]).add(new THREE.SphereGeometry(.18, 14, 8, 0, 6.283, 0, 1.6), 0x1c4048, [x, 1.1, 0]).add(new THREE.SphereGeometry(.05, 8, 6), 0xe0b850, [x, 1.16, .2])
      f.add(new THREE.CylinderGeometry(.06, .08, 1.3, 8), WOOD, [2.25, .65, -.2]).add(new THREE.CylinderGeometry(.26, .46, 1.1, 14), 0x24505c, [2.25, 1.35, -.2]).add(new THREE.TorusGeometry(.33, .04, 6, 20).rotateX(1.57), 0xe0b850, [2.25, 1.3, -.2]).add(new THREE.SphereGeometry(.18, 12, 9), 0x9ab0b8, [2.25, 2.08, -.2])
      for (let i = 0; i < 2; i++) f.add(new THREE.CylinderGeometry(.03, .03, 2.6, 7), WOOD, [-2.1 - i * .22, 1.25, -.4], [.16, 0, -.05 * i]).add(new THREE.ConeGeometry(.08, .4, 4), 0xc8dce8, [-2.1 - i * .22, 2.68, -.18], [.16, 0, 0]); f.add(new THREE.TorusGeometry(.18, .06, 8, 18), 0xd8b880, [.95, 1.1, 0], [1.4, 0, 0])
    } else { // ปลา แห ถัง ขวดยา
      for (let i = 0; i < 4; i++) f.add(new THREE.SphereGeometry(.13, 12, 8).scale(2, .6, 1), [0x8ab8c8, 0xe89a7a][i % 2], [-1.2 + i * .42, 1.08, .1], [0, .4, 0]).add(new THREE.ConeGeometry(.1, .16, 4), 0x7aa0b0, [-1.48 + i * .42, 1.08, .2], [0, .4, 1.57])
      for (let i = 0; i < 3; i++) f.add(new THREE.SphereGeometry(.13, 12, 9), [0xff8a3a, 0xc86aff, 0x7ae05a][i], [.6 + i * .36, 1.13, .1]).add(new THREE.CylinderGeometry(.04, .05, .16, 8), 0xf4e8d0, [.6 + i * .36, 1.3, .1]); f.add(new THREE.CylinderGeometry(.4, .34, .9, 13), 0x7a5438, [2.25, .45, 0]).add(new THREE.SphereGeometry(.34, 12, 6, 0, 6.283, 0, 1.4), 0x6a8a94, [2.25, .85, 0])
    }
  }
  // ---------- ท่าเรือไม้ เสา เชือก ----------
  const d = new Kit(); for (const [x0, z0, x1, z1] of PIERS) { const long = z1 - z0 > x1 - x0, L = long ? z1 - z0 : x1 - x0, W = long ? x1 - x0 : z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; d.at(0, 0, 0); for (let s = 0; s < L; s += .62) { const w = W + (hash(s, x0) - .5) * .3, t = (hash(s, z0) - .5) * .03; if (long) d.box(w, .14, .57, 0x8a6e58, [cx, -.07, z0 + s + .3], [0, t, 0], .2); else d.box(.57, .14, w, 0x8a6e58, [x0 + s + .3, -.075, cz], [0, t, 0], .2) }
    for (let s = 1; s < L; s += 4.4) for (const e of [-1, 1]) { const x = long ? cx + e * (W / 2 + .05) : x0 + s, z = long ? z0 + s : cz + e * (W / 2 + .05); if (PIERS.some(p => inBox(x, z, p) < -.4) || Math.hypot(x, z) < LAND - 1.5) continue; d.add(new THREE.CylinderGeometry(.17, .2, 3.6, 9), 0x5a4438, [x, -1, z]).add(new THREE.CylinderGeometry(.2, .2, .12, 9), 0x9a8a78, [x, .82, z]).add(new THREE.TorusGeometry(.2, .045, 5, 14).rotateX(1.57), 0xd8c090, [x, .4, z]) } }
  // เรือประมง
  const boats: THREE.Group[] = [], boat = (x: number, z: number, ry: number, c: number, i: number) => { const g = new THREE.Group(), b = new Kit().at(0, 0, 0), h = new THREE.SphereGeometry(1, 22, 12, 0, 6.283, Math.PI / 2, Math.PI / 2), p = h.attributes.position; for (let j = 0; j < p.count; j++) { const q = p.getZ(j); p.setXYZ(j, p.getX(j) * 1.05 * (1 - Math.max(0, q) ** 3 * .75), p.getY(j) * .85 + q * q * .28, q * 2.7) } b.add(h, c).box(1.7, .08, .4, 0x9a7a5a, [0, -.05, -.4]).box(1.6, .08, .4, 0x9a7a5a, [0, -.02, .8]).add(new THREE.CylinderGeometry(.05, .07, 3.2, 8), WOOD, [0, 1.5, .3]).add(new THREE.SphereGeometry(.4, 10, 6, 0, 6.283, 0, 1.5), 0x8a9a90, [.2, -.2, -1.4]); b.box(.04, 1.9, 1.5, i % 2 ? 0xe8dcc0 : 0xc86a4a, [.05, 1.9, -.5], [.0, .15, 0]); g.add(b.mesh(mat)); g.position.set(x, -.2, z); g.rotation.y = ry; root.add(g); boats.push(g) }
  boat(5.2, 33, .1, 0x3f7a8a, 0); boat(-6, 44.5, 1.7, 0xa8553a, 1); boat(-16, 43, .2, 0x5a7a4a, 2); boat(5, 44, -.15, 0xc8a050, 3)
  // ลัง ถัง แหตาก เสาตะเกียง
  for (const [x, z, n] of [[6, 21, 3], [-8, 24, 3], [22, 14, 3], [-26, -9, 2], [9, 25, 2], [-15, 24, 2]]) for (let i = 0; i < n; i++) { const X = x + (i - 1) * .95, Z = z + hash(i, x) * .6; d.at(X, 0, Z, hash(i, z) * 2); if (i % 2) d.box(.8, .75, .8, 0x8a6a4c, [0, .37, 0]).box(.84, .1, .84, 0x6a4e38, [0, .6, 0]); else d.add(new THREE.CylinderGeometry(.38, .34, .9, 12), 0x7a5438, [0, .45, 0]).add(new THREE.TorusGeometry(.39, .03, 5, 16).rotateX(1.57), 0x5a6470, [0, .62, 0]); col.circles.push([X, Z, .5]) }
  for (const [x, z, a] of [[-3, 25.5, .4], [25, 5, 1.2]]) { d.at(x - 4, 0, z - 1, a); for (const s of [-1.6, 1.6]) d.box(.1, 2, .1, WOOD, [s, 1, 0]); d.box(3.3, .06, .06, WOOD, [0, 1.95, 0]); for (let i = 0; i < 9; i++) d.box(.02, 1.4 - Math.sin(i / 8 * 3.14) * .3, .02, 0x9ab0a8, [-1.4 + i * .35, 1.25, 0]); for (let j = 0; j < 4; j++) d.box(2.9, .02, .02, 0x9ab0a8, [0, 1.8 - j * .3, 0]) }
  const lamp = new Kit(), glows: THREE.Sprite[] = []; for (const [x, z] of [[-3, -10], [3, -18], [-7.6, 3.2], [8, 2.4], [3, 13], [-3, 21], [17, -5.6], [-3, -25], [24.6, -6.4], [2.7, 34], [-2.7, 46], [-11.6, 41.4], [2.7, 51.4]]) { d.at(x, 0, z, hash(x, z) * 6); d.add(new THREE.CylinderGeometry(.06, .09, 2.6, 8), 0x3a4048, [0, 1.3, 0]).box(.62, .06, .06, 0x3a4048, [.26, 2.55, 0]).add(new THREE.ConeGeometry(.24, .2, 6), 0x2c3038, [.52, 2.42, 0]).add(new THREE.CylinderGeometry(.18, .18, .05, 6), 0x2c3038, [.52, 1.98, 0]); lamp.at(x, 0, z, hash(x, z) * 6).add(new THREE.CylinderGeometry(.14, .12, .34, 6), 0xffffff, [.52, 2.17, 0], undefined, 0); col.circles.push([x, z, .16]); const a = hash(x, z) * 6, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffb060, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x + Math.cos(a) * .52, 2.17, z - Math.sin(a) * .52); s.scale.setScalar(2); glows.push(s); root.add(s) }
  // ประภาคาร
  const Lh = LIGHTHOUSE; d.at(Lh.x, 0, Lh.z); for (let i = 0; i < 9; i++) d.add(new THREE.CylinderGeometry(1.95 - i * .1, 2.05 - i * .1, 1.15, 20), i % 2 ? 0xc84a3e : 0xe8e4dc, [0, .57 + i * 1.15, 0], undefined, .04); d.add(new THREE.CylinderGeometry(1.7, 1.4, .3, 20), 0x4a5058, [0, 10.4, 0]).add(new THREE.CylinderGeometry(.9, .9, .2, 16), 0x4a5058, [0, 10.6, 0]).add(new THREE.ConeGeometry(1.25, 1.2, 18), 0xb8403a, [0, 12.7, 0]).add(new THREE.SphereGeometry(.16, 10, 8), 0xe0b850, [0, 13.4, 0]).box(1, 1.9, .2, 0x4a3428, [1.4, .95, -1.45], [0, 2.4, 0]); for (let i = 0; i < 10; i++) { const a = i * .628; d.box(.07, .8, .07, 0x4a5058, [Math.sin(a) * 1.6, 10.9, Math.cos(a) * 1.6]).box(.06, 1.5, .06, 0x4a5058, [Math.sin(a) * .85, 11.4, Math.cos(a) * .85]) } d.add(new THREE.TorusGeometry(1.6, .04, 6, 30).rotateX(1.57), 0x4a5058, [0, 11.3, 0]); col.circles.push([Lh.x, Lh.z, 2.2])
  const lens = new THREE.MeshBasicMaterial({ color: 0x4a5a60 }), core = new THREE.Mesh(new THREE.SphereGeometry(.42, 18, 14), lens); core.position.set(Lh.x, 11.4, Lh.z); root.add(core)
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(4.6, .35, 80, 22, 1, true).translate(0, 40, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } }, vertexShader: 'varying float vY, vF; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying float vY, vF; uniform float uK; void main(){ gl_FragColor = vec4(vec3(1.4, 1.1, .6) * pow(max(0., 1. - vY), 1.6) * vF * vF * .5 * uK, 1.); }' })); ray.position.copy(core.position); ray.visible = false; root.add(ray)
  root.add(d.mesh(mat), f.mesh(mat)); const wick = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.3, .6) }), hm = hot.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })), lm = lamp.mesh(wick); hm.castShadow = lm.castShadow = false; root.add(hm, lm)

  // ---------- ต้นไม้ หิน ป้าย กองไฟ หมอก ----------
  const grove = new Grove(); root.add(grove.root); const clear = (x: number, z: number, r: number) => [...Object.values(PORT_SHOPS).map(s => [s.x, s.z]), ...HOMES].every(h => Math.hypot(h[0] - x, h[1] - z) > r) && Math.abs(x) > 3.6 && !(x > 0 && Math.abs(z + 3.4) < 4)
  for (let i = 0; i < 24; i++) { const a = 1.7 + i / 24 * 2.9, r = 28.6 + hash(i, 160) * 1.6, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < 2 && clear(x, z, 3.8)) { grove.tree(x, z, .85 + hash(i, 162) * .4, i, [0x4a8a68, 0x5a9a78, 0x7aa858][i % 3]); col.circles.push([x, z, .42]) } }
  for (let i = 0; i < 20; i++) { const a = hash(i, 171) * 6.283, r = 10 + hash(i, 172) * 18, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < 10 && clear(x, z, 3.5) && (Object.keys(PORT_SHOPS) as PortShop[]).every(s => { const p = portFront(s, 5.5); return Math.hypot(p.x - x, p.z - z) > 4.4 })) grove.bush(x, z, .7 + hash(i, 173) * .5, i, [0x4c9a5a, 0x6ab464][i % 2]) }
  for (let i = 0; i < 26; i++) { const a = (i / 26 - .5) * 3, x = Math.sin(a) * (LAND - 1), z = Math.cos(a) * (LAND - 1); if (Math.abs(x) > 4) root.add(rock(x, z, .6 + noise(i, 2) * .9, i)) }
  const fire = campfire(F, dot); root.add(fire.root); col.circles.push([F.x, F.z, 1.15])
  for (const [t, x, z, r] of [['หมู่บ้านสายหมอก', 2.8, -29.4, 0], ['ชายฝั่งเรือดำ', 27, -7, -Math.PI / 2], ['ท่าเรือ', 3.4, 24, Math.PI]] as const) { const s = signpost(t); s.position.set(x, 0, z); s.rotation.y = r; root.add(s); col.circles.push([x, z, .25]) }
  const mist = new Mist(dot, 0x8ab0b8, 26, 60); mist.power = .8; root.add(mist.root)
  // เรือดำ: ลอยอยู่ไกล หรือจอดเทียบปลายสะพาน
  const black = shipModel(); root.add(black.root); black.root.traverse(o => { o.castShadow = false })
  // นกนางนวล
  const birds = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .8 }), b = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6).scale(.8, .8, 2.1), m); g.add(b); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.62, .22).translate(.31, 0, 0).rotateX(-Math.PI / 2), m); w.scale.x = s; g.add(w) } g.scale.setScalar(1.2); root.add(g); return { g, a: hash(i, 9) * 6.3, r: 14 + hash(i, 10) * 20, y: 9 + hash(i, 11) * 6 } })

  rimAll(root, 0xc8e4ff, 3, .22); loom(black.root); let hot1 = 0, burning = false, near = 0, want = 0, day = false, beam = 0
  const berth = (k: number) => { const e = 1 - (1 - k) ** 2; black.root.position.set(THREE.MathUtils.lerp(52, 16.6, e), 2, THREE.MathUtils.lerp(150, 56, e)); black.root.rotation.y = THREE.MathUtils.lerp(-2.1, -Math.PI * .5 - 1.571, e) }
  return {
    root, col, occlude: grove.occlude.bind(grove),
    kindle(v: boolean, now = false) { burning = v; if (now) hot1 = v ? 1 : 0 },
    /** called = เรือดำเทียบท่าแล้ว, cleared = ปราบคราเคนแล้ว ฟ้าเปิด */
    set(called: boolean, cleared: boolean, now = false) { want = called ? 1 : 0; if (now) near = want; day = cleared; mist.power = cleared ? 0 : .8; sea.look(cleared ? SEA.day : SEA.dusk); glass.emissiveIntensity = cleared ? 0 : 1; glass.color.set(cleared ? 0x9fd4f4 : 0x5a4838); for (const s of glows) s.visible = !cleared; if (now) mist.tick(0, 0, PORT_FIRE, true) },
    /** ลำแสงประภาคารกวาดหาเรือ */ shine(v: boolean) { beam = v ? 1 : 0 },
    get docked() { return near > .985 },
    tick(dt: number, t: number, at: THREE.Vector3) {
      hot1 += ((burning ? 1 : 0) - hot1) * Math.min(1, 3 * dt); fire.tick(dt, t); fire.heat(hot1); sea.tick(t); mist.tick(dt, t, at); near = want ? Math.min(1, near + dt / 9) : 0; berth(near); black.root.position.y += Math.sin(t * .8) * .16; black.root.rotation.z = Math.sin(t * .6) * .012; black.tick(t)
      boats.forEach((b, i) => { b.position.y = -.2 + Math.sin(t * 1.1 + i * 2) * .08; b.rotation.z = Math.sin(t * .9 + i) * .05 }); lens.color.setRGB(...(beam ? [2.6, 2, 1.1] : [.3, .36, .4]) as [number, number, number]); const u = (ray.material as THREE.ShaderMaterial).uniforms.uK; u.value += (beam - u.value) * Math.min(1, 2 * dt); ray.visible = u.value > .02; ray.rotation.set(-.04, .62 + Math.sin(t * .5) * .16, 0, 'YXZ')
      for (const b of birds) { b.g.visible = day || b.r < 24; const a = b.a + t * .22; b.g.position.set(Math.cos(a) * b.r, b.y + Math.sin(t * .7 + b.a) * 1.2, 20 + Math.sin(a) * b.r); b.g.rotation.y = -a; b.g.children[1].rotation.z = Math.sin(t * 7 + b.a) * .5; b.g.children[2].rotation.z = -Math.sin(t * 7 + b.a) * .5 }
    },
  }
}
export type Port = ReturnType<typeof buildPort>
