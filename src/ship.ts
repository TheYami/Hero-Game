// เรือดำของคนไร้เงา: ตัวเรือใช้ทั้งจอดเทียบท่า เห็นไกล ๆ กลางทะเล และเป็นลานสู้คราเคน (ดาดฟ้าอยู่ที่ y = 0)
import * as THREE from 'three'
import { hash, type Colliders } from './island.ts'
import { Kit } from './kingdom.ts'
import { rimAll, softDot } from './look.ts'
import { makeSea, SEA } from './sea.ts'

/** ครึ่งกว้างและครึ่งยาวของดาดฟ้าที่เดินได้ หัวเรือหันไปทาง +z */
export const DECK = { w: 11.5, l: 19 }, SHIP_IN = new THREE.Vector3(0, 0, -15.5), SHIP_EXIT = new THREE.Vector3(DECK.w - 1.2, 0, -14), CABIN = new THREE.Vector3(0, 0, -19.4)
const TAR = 0x1e1c28, TAR2 = 0x2a2634, PLANK = 0x4a3f48, BRASS = 0x9a8250, SAIL = 0x3a3444, GLOW = 0x6affd8
/** ความกว้างลำเรือตามแนวยาว: หัวเรือสอบแหลม ท้ายเรือสอบนิดหน่อย */
const beam = (z: number) => { const k = z > 12 ? 1 - ((z - 12) / 20) ** 1.7 : z < -14 ? 1 - ((-14 - z) / 40) ** 1.5 : 1; return Math.max(.02, k) * (DECK.w + 1) }

/** ตัวเรือทั้งลำ mast = มีเสากระโดงกลางลำ (ลานสู้ไม่มี จะได้ไม่บัง) */
export function shipModel(mast = true) {
  const g = new THREE.Group(), k = new Kit().at(0, 0, 0), Z0 = -25, Z1 = 31.6, N = 44, pos: number[] = [], col: number[] = [], idx: number[] = [], a = new THREE.Color(TAR), b = new THREE.Color(0x3a3348), c = new THREE.Color()
  // เปลือกเรือ: ผิวโค้งจากกราบลงท้อง
  const V = 9; for (const s of [-1, 1]) for (let i = 0; i <= N; i++) for (let j = 0; j <= V; j++) { const z = Z0 + (Z1 - Z0) * i / N, v = j / V, w = beam(z) * (1 - v ** 2.6 * .62) * (1 + Math.sin(v * 3.1) * .06), y = .95 + Math.max(0, z - 14) ** 1.6 * .05 - v * 7; pos.push(s * w, y, z - v * v * Math.max(0, z - 10) * .32); c.copy(a).lerp(b, j % 2 ? .75 : .15 + hash(i, j) * .2); col.push(c.r, c.g, c.b); if (i < N && j < V) { const q = (s < 0 ? 0 : (N + 1) * (V + 1)) + i * (V + 1) + j; if (s < 0) idx.push(q, q + 1, q + V + 1, q + 1, q + V + 2, q + V + 1); else idx.push(q, q + V + 1, q + 1, q + 1, q + V + 1, q + V + 2) } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hg.setIndex(idx); hg.computeVertexNormals()
  const hull = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide })); hull.castShadow = hull.receiveShadow = true; g.add(hull)
  // แผ่นไม้ดาดฟ้า กราบเรือ เสาราว
  for (let i = 0; i < 26; i++) { const x = -DECK.w - .5 + i * .96, z1 = 31 - Math.max(0, Math.abs(x) - .5) * 1.25, L = z1 + 25; let z = -25; for (let n = 0; z < z1 - .5; n++) { const s = Math.min(z1 - z, 5 + hash(i, n) * 4); k.box(.93, .22, s - .05, n % 2 ? PLANK : 0x544852, [x, -.11, z + s / 2], undefined, .16); z += s } void L }
  const rail = (z0: number, z1: number, s: number) => { for (let z = z0; z < z1; z += 1.5) { const x = s * beam(z), x2 = s * beam(z + 1.5), an = Math.atan2(x2 - x, 1.5), up = Math.max(0, z - 14) ** 1.6 * .05; k.box(.34, .95, 1.62, TAR2, [(x + x2) / 2, .42 + up, z + .75], [0, an, 0], .08).box(.5, .13, 1.66, BRASS, [(x + x2) / 2, .95 + up, z + .75], [0, an, 0], .1) } }
  rail(-24, 30, -1); rail(-24, -16, 1); rail(-12, 30, 1)
  // หัวเรือ: ไม้ยื่น และรูปสลักหญิงไร้หน้า
  k.add(new THREE.CylinderGeometry(.16, .34, 9, 9), TAR2, [0, 6.2, 34.4], [1.15, 0, 0]).add(new THREE.CylinderGeometry(.5, .2, 2.6, 12), 0x6a6478, [0, 3.2, 32.6], [.5, 0, 0]).add(new THREE.SphereGeometry(.42, 16, 12).scale(1, 1.2, 1), 0x7a7488, [0, 4.9, 33.5]); for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(.3, 10, 8).scale(.4, 2.4, 1.2), 0x5a5468, [s * .6, 3.6, 32.4], [.7, 0, s * .5])
  // ห้องกัปตันท้ายเรือ
  const cab = (y: number, w: number, h: number, d: number, z: number, q: number) => k.box(w, h, d, q, [0, y + h / 2, z], undefined, .05)
  cab(0, 19, 3.6, 5, -23.2, TAR2); cab(3.6, 20, .28, 5.8, -23.2, PLANK); for (let i = 0; i < 9; i++) k.box(.16, 3.5, .14, BRASS, [-9 + i * 2.25, 1.75, -20.68]); for (let i = 0; i < 14; i++) k.box(.12, .8, .12, BRASS, [-9.7 + i * 1.5, 4.3, -20.5]); k.box(20, .14, .2, BRASS, [0, 4.7, -20.5])
  k.box(2.4, 2.9, .24, 0x3a2c34, [0, 1.45, -20.62]).box(.16, 3, .34, BRASS, [-1.28, 1.5, -20.6]).box(.16, 3, .34, BRASS, [1.28, 1.5, -20.6]).box(2.8, .2, .4, BRASS, [0, 3, -20.6]).add(new THREE.SphereGeometry(.1, 10, 8), BRASS, [.8, 1.4, -20.45])
  k.add(new THREE.TorusGeometry(.85, .1, 8, 26), 0x7a5a3a, [0, 5.1, -22]).add(new THREE.CylinderGeometry(.12, .16, 1.4, 8), WOODY, [0, 4.4, -22.2]); for (let i = 0; i < 4; i++) k.box(.09, 2.3, .09, 0x7a5a3a, [0, 5.1, -22], [0, 0, i * .785])
  // เสากระโดงกับใบเรือขาด
  const poles: [number, number][] = mast ? [[13, 19], [-3, 24], [-15, 17]] : [[25.5, 15], [-22.4, 19]], cloth: THREE.Mesh[] = [], sailM = new THREE.MeshStandardMaterial({ color: SAIL, roughness: .95, side: THREE.DoubleSide })
  for (const [z, H] of poles) { k.add(new THREE.CylinderGeometry(.2, .46, H, 11), TAR2, [0, H / 2, z]); for (const [y, w] of [[H * .42, 9], [H * .7, 7], [H * .92, 4.6]] as const) { k.add(new THREE.CylinderGeometry(.12, .12, w * 1.5, 8), TAR2, [0, y, z + .3], [0, 0, Math.PI / 2]); if (y < 7 && !mast) continue
      const h = H * .24, s = new THREE.PlaneGeometry(w * 1.36, h, 16, 10), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w, v = .5 - p.getY(i) / h, rag = v > .72 ? hash(i % 17, Math.floor(H + y)) * (v - .72) * 5 : 0; p.setXYZ(i, p.getX(i) * (1 - v * .08), p.getY(i) + rag, Math.sin(v * 3) * (1 - u * u * 1.4) * 1.3) } s.computeVertexNormals(); const o = new THREE.Mesh(s, sailM); o.position.set(0, y - h / 2, z + .4); o.castShadow = true; cloth.push(o); g.add(o) } }
  for (const s of [-1, 1]) for (const [z, H] of poles) for (let i = 0; i < 3; i++) { const p0 = new THREE.Vector3(s * beam(z), 1, z - 2 + i * 1.6), p1 = new THREE.Vector3(0, H * .9, z), d = p1.clone().sub(p0), q = new THREE.CylinderGeometry(.03, .03, d.length(), 4), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); if (mast || H > 16) k.add(q, 0x6a6070, p0.clone().add(p1).multiplyScalar(.5).toArray(), [e.x, e.y, e.z]) }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, envMapIntensity: .6 }), body = k.mesh(mat); g.add(body)
  // ตะเกียงผีและหน้าต่าง
  const L = new Kit().at(0, 0, 0), W = new Kit().at(0, 0, 0), dot = softDot(), lamps: THREE.Sprite[] = []; for (let i = 0; i < 6; i++) if (Math.abs(i - 2.5) > 1) W.box(1.1, .9, .06, 0xffffff, [-7.5 + i * 3, 2, -20.62], undefined, 0)
  for (const [x, y, z] of [[-9.6, 5.6, -20.4], [9.6, 5.6, -20.4], [-10.6, 2.2, 14], [10.6, 2.2, 14], [0, 3.1, 30.2]]) { L.add(new THREE.OctahedronGeometry(.24, 1).scale(1, 1.4, 1), 0xffffff, [x, y, z], undefined, 0); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: GLOW, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x, y, z); s.scale.setScalar(3.2); lamps.push(s); g.add(s) }
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.8, 1.5) }), lm = L.mesh(lit), panes = W.mesh(lit); lm.castShadow = panes.castShadow = false; g.add(lm, panes)
  return { root: g, /** หน้าต่างห้องท้ายเรือ */ panes, /** ไฟวิญญาณบนเรือดับไปแล้ว */ calm(v: boolean) { lit.color.setRGB(...(v ? [.22, .2, .24] : [.5, 1.8, 1.5]) as [number, number, number]); for (const s of lamps) s.visible = !v }, tick(t: number) { cloth.forEach((s, i) => { s.rotation.x = Math.sin(t * .8 + i) * .05 }); lamps.forEach((s, i) => { s.scale.setScalar(3 + Math.sin(t * 5 + i * 2) * .4) }) } }
}
const WOODY = 0x5a4238
/** เรือที่ลอยอยู่ไกลในหมอก: หมอกกินแค่บางส่วน ให้ยังเห็นเป็นเงาดำ (เรียกหลัง rimAll) */
export function loom(root: THREE.Object3D, k = .36) { const done = new Set<THREE.Material>(); root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (!m || Array.isArray(m) || done.has(m)) return; done.add(m); const base = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= ${k.toFixed(2)};\n#endif`) }; m.customProgramCacheKey = () => base.toString() + 'loom'; m.needsUpdate = true }) }

/** ในห้องท้ายเรือ ใช้เฉพาะฉากเล่าเรื่อง: โต๊ะ เทียนที่เพิ่งดับ จดหมาย และผ้าผูกผม (อยู่สูงเหนือเรือ ไม่มีใครเห็น) */
export const ROOM = new THREE.Vector3(0, 60, 0)
function cabinRoom() {
  const g = new THREE.Group(), k = new Kit().at(0, 0, 0), dark = 0x4a3428, wood = 0x7a5234, light = 0xa87848; g.position.copy(ROOM)
  for (let i = 0; i < 11; i++) k.box(.56, .1, 5.4, i % 2 ? 0x5a4030 : 0x523a2c, [-2.9 + i * .58, -.05, 0]); for (let i = 0; i < 6; i++) { k.box(6.4, .54, .1, i % 2 ? 0x5e4434 : 0x553c2e, [0, .28 + i * .56, -2.6]); for (const s of [-1, 1]) k.box(.1, .54, 5.2, i % 2 ? 0x503828 : 0x483226, [s * 3.15, .28 + i * .56, 0]) } for (const s of [-1, 1]) k.box(.2, 3.4, .2, dark, [s * 2.95, 1.7, -2.45]); k.box(6.3, .2, .24, dark, [0, 3.2, -2.45])
  // หน้าต่างกลมเห็นทะเล
  k.add(new THREE.TorusGeometry(.56, .09, 10, 28), 0xb08a44, [-1.35, 1.95, -2.52]).box(.05, 1.1, .05, 0xb08a44, [-1.35, 1.95, -2.52]).box(1.1, .05, .05, 0xb08a44, [-1.35, 1.95, -2.52])
  // โต๊ะกับเก้าอี้ที่ถูกเลื่อนออก
  k.box(2.1, .09, 1.1, wood, [0, .92, 0]).box(2.2, .05, 1.2, light, [0, .985, 0]); for (const x of [-.92, .92]) for (const z of [-.42, .42]) k.add(new THREE.CylinderGeometry(.05, .075, .9, 9), dark, [x, .45, z]); k.box(.62, .07, .58, wood, [1.2, .55, -1.05], [0, .5, 0]).box(.6, .8, .06, wood, [1.33, .98, -1.3], [-.1, .5, 0]); for (const [x, z] of [[.95, -1.2], [1.42, -1.35], [1, -.78], [1.5, -.92]]) k.add(new THREE.CylinderGeometry(.03, .04, .54, 7), dark, [x, .27, z])
  // เชิงเทียน ตลับหมึก ขนนก แผนที่ม้วน
  k.add(new THREE.CylinderGeometry(.13, .17, .05, 18), 0xd8a848, [-.62, 1.035, -.18]).add(new THREE.CylinderGeometry(.065, .075, .3, 14), 0xf4e8cc, [-.62, 1.2, -.18]).add(new THREE.SphereGeometry(.05, 10, 8).scale(1, .5, 1), 0xf4e8cc, [-.56, 1.07, -.1]).add(new THREE.CylinderGeometry(.07, .08, .1, 12), 0x26304a, [.62, 1.06, -.3]).add(new THREE.ConeGeometry(.035, .46, 5).scale(1, 1, .3), 0xf0ece4, [.68, 1.3, -.32], [.1, 0, -.35]).add(new THREE.CylinderGeometry(.055, .055, .8, 12).rotateZ(Math.PI / 2), 0xd8c094, [.35, 1.06, -.42], [0, .3, 0])
  // จดหมายมุมงอ กับผ้าผูกผมสีชมพูที่ทับอยู่
  const page = new THREE.PlaneGeometry(.52, .68, 10, 12).rotateX(-Math.PI / 2), q = page.attributes.position; for (let i = 0; i < q.count; i++) { const c = Math.max(0, q.getX(i) + q.getZ(i) - .32); q.setY(i, 1.018 + c * c * 1.6 + Math.sin(q.getZ(i) * 7) * .004) } page.computeVertexNormals()
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 256; c.height = 336; x.fillStyle = '#f2e4c4'; x.fillRect(0, 0, 256, 336); x.strokeStyle = '#4a3a34'; x.lineWidth = 4; x.lineCap = 'round'; for (let i = 0; i < 8; i++) { x.beginPath(); const y = 46 + i * 31, e = i === 7 ? 120 : 226 - (i * 37) % 40; for (let u = 28; u < e; u += 4) x.lineTo(u, y + Math.sin(u * .32 + i) * 5 + Math.sin(u * .13) * 3); x.stroke() }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const letter = new THREE.Mesh(page, new THREE.MeshStandardMaterial({ map, roughness: .9, side: THREE.DoubleSide })); letter.rotation.y = .18; letter.position.set(.02, 0, .12); g.add(letter)
  const silk = new THREE.MeshPhysicalMaterial({ color: 0xff8fb4, roughness: .35, sheen: 1, sheenColor: new THREE.Color(0xffd8e6), side: THREE.DoubleSide }), bow = new THREE.Group()
  for (const s of [-1, 1]) { const loop = new THREE.CatmullRomCurve3([[0, 0, 0], [s * .1, .07, -.05], [s * .2, .05, -.03], [s * .2, .015, .05], [s * .09, .01, .04], [0, 0, 0]].map(v => new THREE.Vector3(...v as [number, number, number])), true), band = (cv: THREE.Curve<THREE.Vector3>, n: number, w: number) => { const p: number[] = [], id: number[] = []; for (let i = 0; i <= n; i++) { const v = cv.getPoint(i / n); p.push(v.x, v.y, v.z, v.x, v.y + w, v.z); if (i < n) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setIndex(id); b.computeVertexNormals(); return b }
    bow.add(new THREE.Mesh(band(loop, 40, .06), silk)); const tail = new THREE.PlaneGeometry(.075, .34, 1, 14).rotateX(-Math.PI / 2), tp = tail.attributes.position; for (let i = 0; i < tp.count; i++) { const v = tp.getZ(i) + .17; tp.setXYZ(i, tp.getX(i) + s * (v * .5 + Math.sin(v * 14) * .02), .006 + Math.abs(Math.sin(v * 11)) * .014, v) } tail.computeVertexNormals(); bow.add(new THREE.Mesh(tail, silk)) }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.036, 14, 10).scale(1, .9, .9), new THREE.MeshStandardMaterial({ color: 0xf6c04a, metalness: .8, roughness: .3 })); knot.position.y = .03; bow.add(knot); bow.position.set(-.06, 1.03, .06); bow.rotation.y = -.35; bow.scale.setScalar(1.15); g.add(bow)
  g.add(k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }))); const sky = new THREE.Mesh(new THREE.CircleGeometry(.55, 28), new THREE.MeshBasicMaterial({ color: 0xbfe6f4 })); sky.position.set(-1.35, 1.95, -2.54); g.add(sky)
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 10).scale(1, 2, 1).translate(0, .05, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, .6) })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffa850, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); flame.position.set(-.62, 1.36, -.18); halo.position.copy(flame.position); halo.scale.setScalar(1.7); g.add(flame, halo); g.visible = false
  return { g, tick(t: number) { flame.scale.set(1, 1 + Math.sin(t * 13) * .12 + Math.sin(t * 7.3) * .1, 1); halo.scale.setScalar(1.7 + Math.sin(t * 9) * .12) } }
}

/** ลานสู้บนดาดฟ้า ทะเลพายุล้อมรอบ */
export function buildShip() {
  const root = new THREE.Group(), body = shipModel(false), sea = makeSea(null, 1, -5.2, SEA.storm, 1.5), dot = softDot(); root.add(body.root, sea.mesh)
  const col: Colliders = { circles: [], boxes: [[-8, 13.4, -5.6, 15.4], [5.6, 13.4, 8, 15.4]], field: (x, z) => Math.max(Math.abs(x) - DECK.w, z - DECK.l, -19.9 - z) }
  // ลังกับถังข้างกราบ ไม่ขวางกลางลาน
  const k = new Kit(); for (const s of [-1, 1]) { k.at(s * 6.8, 0, 14.4, s * .2); k.box(1.5, 1.2, 1.4, 0x5a4a44, [0, .6, 0]).box(1.6, .12, 1.5, BRASS, [0, 1.1, 0]).box(.9, .8, .9, 0x6a5850, [.1, 1.6, 0], [0, .5, 0]) }
  for (let i = 0; i < 4; i++) { const x = (i % 2 ? 1 : -1) * (DECK.w - .7), z = i < 2 ? -8.5 : -18.4; k.at(x, 0, z, i); k.add(new THREE.CylinderGeometry(.44, .4, 1, 13), 0x5a4038, [0, .5, 0]).add(new THREE.TorusGeometry(.45, .04, 5, 18).rotateX(1.57), 0x7a7a86, [0, .72, 0]).add(new THREE.TorusGeometry(.45, .04, 5, 18).rotateX(1.57), 0x7a7a86, [0, .28, 0]); col.circles.push([x, z, .5]) }
  root.add(k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 })))
  // ฝน
  const n = 900, p = new Float32Array(n * 6), rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9ac0e0, transparent: true, opacity: .3 })); rain.frustumCulled = false; root.add(rain); void dot
  const room = cabinRoom(); root.add(room.g); rimAll(root, 0x8ab8ff, 3, .22); let calm = false
  return {
    root, col, sea, /** ห้องท้ายเรือ */ room: room.g, /** กล้องอยู่หลังห้องท้ายเรือ: ซ่อนหน้าต่างที่ลอยค้าง */ occlude: (cam: THREE.Vector3, _more?: THREE.Vector3[], _dt?: number) => { body.panes.visible = cam.z > -20.4 },
    /** พายุสงบแล้ว */ set(v: boolean) { calm = v; body.calm(v); rain.visible = !v; sea.look(v ? SEA.day : SEA.storm) },
    tick(_dt: number, t: number, at: THREE.Vector3) {
      body.tick(t); if (room.g.visible) room.tick(t); sea.mesh.position.y = -5.2 + Math.sin(t * .7) * (calm ? .15 : .5); sea.tick(t * (calm ? 1 : 1.7))
      if (!calm) { for (let i = 0; i < n; i++) { const W = 34, x = at.x + (hash(i, 1) - .5) * W, z = at.z + (hash(i, 2) - .5) * W, y = 15 - ((t * 17 + hash(i, 3) * 60) % 16); p.set([x + y * .12, y, z, x + y * .12 + .08, y + .7, z], i * 6) } rg.attributes.position.needsUpdate = true }
    },
  }
}
export type Ship = ReturnType<typeof buildShip>
