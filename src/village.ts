// หมู่บ้านแห่งสายหมอก: ลานกลางมีกองไฟ ร้านสี่ร้านล้อมลาน
// สองสภาพ: ถูกหมอกปีศาจคลุม (ร้านปิด คนอยู่ในบ้าน) กับหลังปราบปีศาจ (แดดออก ร้านเปิด คนออกมาใช้ชีวิต)
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { signpost } from './forest.ts'
import { hash, makeIsland, noise, type Colliders, type Tick } from './island.ts'
import { cobble, house, Kit, STONE, STONE2, WOOD } from './kingdom.ts'
import { rimAll, softDot } from './look.ts'
import { board, fogWall, Mist } from './mist.ts'
import { Grove, rock } from './nature.ts'
import { campfire } from './world.ts'

export const TOWN_R = 31
/** กองไฟกลางลาน (กองเดียวของหมู่บ้าน) ทางเข้าจากป่า ทางใต้ไปเมืองท่า ทางตะวันตกไปทุ่งหมอก */
export const TOWN_FIRE = new THREE.Vector3(0, 0, 0), TOWN_IN = new THREE.Vector3(0, 0, -25), TOWN_SOUTH = new THREE.Vector3(0, 0, 26.6), TOWN_WEST = new THREE.Vector3(-26.6, 0, 0)
export type ShopId = 'arms' | 'armor' | 'goods' | 'smith'
/** ร้าน: ตำแหน่งบ้าน สีหลังคา ป้าย · แผงอยู่หน้าบ้าน คนขายยืนหลังแผง */
export const SHOPS: Record<ShopId, { x: number; z: number; roof: number; sign: string; tint: string }> = {
  arms: { x: -11.5, z: -11.5, roof: 0xb8503a, sign: 'ร้านอาวุธ', tint: '#8a3426' }, armor: { x: 11.5, z: -11.5, roof: 0x3f78b8, sign: 'ร้านชุดเกราะ', tint: '#2c5688' },
  goods: { x: 14.5, z: 7, roof: 0x5a9a56, sign: 'ร้านของใช้', tint: '#3c7040' }, smith: { x: -12.5, z: 11, roof: 0x5c5468, sign: 'ร้านตีบวก', tint: '#4a3c5c' },
}
/** จุดหน้าร้าน: d = ห่างจากบ้านมาทางลานกี่เมตร */
export const front = (id: ShopId, d: number, s = 0) => { const h = SHOPS[id], n = Math.hypot(h.x, h.z), ux = -h.x / n, uz = -h.z / n; return new THREE.Vector3(h.x + ux * d + uz * s, 0, h.z + uz * d - ux * s) }
/** บ้านผู้ใหญ่บ้าน และบ้านคนอื่น */
const ELDER: [number, number, number] = [7.5, 17, 0xd09a3c]
export const ELDER_DOOR = new THREE.Vector3(ELDER[0], 0, ELDER[1]).multiplyScalar(1 - 3 / Math.hypot(ELDER[0], ELDER[1]))
const HOMES: [number, number, number][] = [ELDER, [-6.5, 20.5, 0x9a6ab0], [20.5, -4.5, 0xc86a4a], [-20.5, -6.5, 0x5a8aa8], [-19.5, 7.5, 0xb88a3c], [22, 15, 0x5a9a78], [-6.8, -20, 0x7a7ab8], [7.4, -20.5, 0xb85a5a]]

export function buildVillage() {
  const root = new THREE.Group(), day = new THREE.Group(), gloom = new THREE.Group(), dot = softDot(), col: Colliders = { circles: [[0, 0, -(TOWN_R - 2.6)]], boxes: [] }, ticks: Tick[] = []; root.add(day, gloom)
  const lane = (x: number, z: number) => Math.min(Math.abs(x), x < 0 ? Math.abs(z) : 9)
  root.add(makeIsland({ R: TOWN_R, seed: 17, clumps: 26000, flowers: 1200, tall: .8, dark: 0x3a7a4e, mid: 0x6a9e54, light: 0xa8c862, soil: 0x9a8468,
    dirt: (x, z) => Math.max(0, 1.5 - Math.max(0, Math.hypot(x, z) - 6.4) * .8, 1.4 - Math.max(0, lane(x, z) - 1.6) * .9, ...Object.values(SHOPS).map(s => 1.5 - Math.max(0, Math.hypot(x - s.x * .72, z - s.z * .72) - 2.4) * .7)) }, 15))
  // ลานหิน
  const stone = cobble(), ground = (g: THREE.BufferGeometry, y: number) => { const p = g.attributes.position, uv: number[] = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 3.4, p.getZ(i) / 3.4); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: stone, roughness: .95, color: 0xd8d4dc })); m.position.y = y; m.receiveShadow = true; root.add(m) }
  ground(new THREE.CircleGeometry(6.4, 64).rotateX(-Math.PI / 2), .035); ground(new THREE.PlaneGeometry(3, 54).rotateX(-Math.PI / 2), .03); ground(new THREE.PlaneGeometry(27, 3).rotateX(-Math.PI / 2).translate(-13.5, 0, 0), .032)

  // ---------- บ้านกับร้าน ----------
  const k = new Kit(), win = new Kit(), face = (x: number, z: number) => Math.atan2(-x, -z)
  Object.values(SHOPS).forEach((s, i) => { house(k, win, s.x, s.z, face(s.x, s.z), 4.8, 3.8, s.roof, i, false); col.circles.push([s.x, s.z, 2.7]) })
  HOMES.forEach(([x, z, c], i) => { house(k, win, x, z, face(x, z), 4.2, 3.5, c, i + 5, false); col.circles.push([x, z, 2.5]) })
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .6, side: THREE.DoubleSide }), glass = new THREE.MeshStandardMaterial({ color: 0x9fd4f4, roughness: .2, emissive: 0xffa040, emissiveIntensity: 0 })
  root.add(k.mesh(mat), new THREE.Mesh(mergeGeometries(win.parts), glass))
  for (const s of Object.values(SHOPS)) { const b = board(s.sign, s.tint), a = face(s.x, s.z); b.position.set(s.x + Math.sin(a) * 2.2, 2.42, s.z + Math.cos(a) * 2.2); b.rotation.y = a; root.add(b) }

  // ---------- แผงหน้าร้าน: โครงอยู่ตลอด ของวางขายเฉพาะตอนร้านเปิด ----------
  const frame = new Kit(), goods = new Kit(), cover = new Kit(), hot = new Kit()
  for (const [id, s] of Object.entries(SHOPS) as [ShopId, (typeof SHOPS)[ShopId]][]) {
    const c = front(id, 5.1), a = face(s.x, s.z); for (const q of [frame, goods, cover, hot]) q.at(c.x, 0, c.z, a)
    for (const o of [-1, 0, 1]) { const p = front(id, 5.1, o * 1.15); col.circles.push([p.x, p.z, .62]) }
    frame.box(3.4, .12, 1, 0xa8703f, [0, .95, 0]).box(3.2, .9, .1, 0x8a5a34, [0, .45, .4]).box(.1, .9, .8, 0x8a5a34, [-1.6, .45, 0]).box(.1, .9, .8, 0x8a5a34, [1.6, .45, 0])
    for (const x of [-1.6, 1.6]) for (const z of [-.75, .55]) frame.box(.1, 2.5 - z * .3, .1, WOOD, [x, 1.25 - z * .15, z])
    const stripe = new THREE.Color(s.tint).getHex(); for (let i = 0; i < 8; i++) goods.box(.44, .07, 1.7, i % 2 ? 0xc8bca4 : stripe, [-1.54 + i * .44, 2.44, -.1], [.2, 0, 0], .02)
    cover.add(new THREE.SphereGeometry(1, 18, 8, 0, 6.283, 0, 1.57).scale(1.6, .42, .52), 0x6a6460, [0, .98, 0], undefined, .02).box(1.1, .3, .06, 0x5a4030, [0, .72, .48], [0, 0, .05])
    if (id === 'arms') { // ดาบเรียงบนแผง หอกพิงข้างร้าน
      for (let i = 0; i < 5; i++) goods.box(.1, .03, .66, 0xd8dcea, [-1.1 + i * .5, 1.04, .0], [0, .12, 0]).box(.26, .05, .05, 0xd8a23c, [-1.14 + i * .5, 1.04, -.3], [0, .12, 0])
      for (let i = 0; i < 3; i++) goods.add(new THREE.CylinderGeometry(.03, .03, 2.3, 7), WOOD, [2.05 + i * .16, 1.12, -.5], [.18, 0, .06 * i]).add(new THREE.ConeGeometry(.08, .34, 4), 0xd8dcea, [2.05 + i * .13, 2.36, -.28], [.18, 0, 0])
    } else if (id === 'armor') { // หุ่นใส่เกราะ หมวก โล่
      for (const x of [-1, 0, 1]) goods.add(new THREE.SphereGeometry(.2, 14, 9, 0, 6.283, 0, 1.75), [0x8a93b8, 0xd8b45a, 0xb0b8c8][x + 1], [x, 1.14, 0]).box(.05, .16, .05, 0x2a2438, [x, 1.12, .19])
      goods.add(new THREE.CylinderGeometry(.06, .08, 1.3, 8), WOOD, [2.2, .65, -.2]).add(new THREE.CylinderGeometry(.34, .26, .8, 14), 0x6f86b0, [2.2, 1.45, -.2]).add(new THREE.SphereGeometry(.2, 12, 9), 0x8a93b8, [2.2, 2.05, -.2]).add(new THREE.CylinderGeometry(.42, .42, .07, 20), 0xc84a3a, [-2.15, .5, .1], [1.3, 0, 0]).add(new THREE.SphereGeometry(.13, 10, 8), 0xe8c060, [-2.15, .53, .16])
    } else if (id === 'goods') { // ขวดยา ถุง ลัง
      for (let i = 0; i < 7; i++) goods.add(new THREE.SphereGeometry(.13, 12, 9), [0xff8a3a, 0x5ac8ff, 0xc86aff, 0x7ae05a][i % 4], [-1.2 + i * .4, 1.13, .1]).add(new THREE.CylinderGeometry(.04, .05, .16, 8), 0xf4e8d0, [-1.2 + i * .4, 1.3, .1])
      for (let i = 0; i < 3; i++) goods.box(.6, .55, .6, 0xa8743e, [2.2 + (i > 1 ? .1 : i * .5 - .1), i > 1 ? .85 : .28, -.3 + i * .2], [0, i * .4, 0])
      goods.add(new THREE.SphereGeometry(.3, 12, 9).scale(1, 1.1, 1), 0xc8a878, [-2.2, .3, 0]).add(new THREE.SphereGeometry(.26, 12, 9), 0xb89060, [-2.35, .26, .5])
    } else { // ทั่ง เตาหลอม ค้อน
      goods.box(.5, .2, .34, 0x4a4e5c, [-.7, 1.22, 0]).box(.24, .2, .22, 0x3a3e4a, [-.7, 1.08, 0]).add(new THREE.ConeGeometry(.12, .4, 10), 0x4a4e5c, [-1.1, 1.23, 0], [0, 0, 1.57]).box(.24, .15, .15, 0x6a6e7c, [.2, 1.08, .1], [0, .5, 0]).box(.06, .06, .5, WOOD, [.2, 1.06, .35], [0, .5, 0])
      for (let i = 0; i < 4; i++) goods.add(new THREE.OctahedronGeometry(.11).scale(1, 1.5, 1), 0x9ae8ff, [.7 + i * .22, 1.14, i % 2 * .16 - .05])
      frame.add(new THREE.CylinderGeometry(.62, .78, 1.3, 9), STONE2, [2.5, .65, -.2]).add(new THREE.CylinderGeometry(.24, .4, 1.4, 8), STONE, [2.5, 1.9, -.2]); hot.add(new THREE.SphereGeometry(.34, 12, 8).scale(1, .8, .4), 0xff8a3a, [2.5, .72, .46])
      const p = front('smith', 4.9, 2.5), p2 = front('smith', 4.9, -2.5); col.circles.push([p.x, p.z, .8], [p2.x, p2.z, .8])
    }
  }
  const lit = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), hotM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .8, .2) })
  root.add(frame.mesh(lit())); day.add(goods.mesh(lit()), hot.mesh(hotM)); gloom.add(cover.mesh(lit()))

  // ---------- บ่อน้ำ เสาตะเกียง รั้ว ลัง ----------
  const d = new Kit().at(4.6, 0, -4.4); d.add(new THREE.CylinderGeometry(.95, 1.05, .85, 16, 1, true), STONE, [0, .42, 0]).add(new THREE.TorusGeometry(.95, .12, 6, 20).rotateX(Math.PI / 2), STONE2, [0, .85, 0]).add(new THREE.CircleGeometry(.9, 20).rotateX(-Math.PI / 2), 0x1c3a4c, [0, .4, 0], undefined, 0)
  for (const x of [-.95, .95]) d.box(.13, 1.7, .13, WOOD, [x, 1.5, 0]); for (const s of [-1, 1]) d.box(2.5, .09, .9, 0x9a5a3a, [0, 2.5, s * .36], [s * .65, 0, 0]); d.add(new THREE.CylinderGeometry(.09, .09, 1.8, 8), WOOD, [0, 1.95, 0], [0, 0, 1.57]).add(new THREE.CylinderGeometry(.19, .15, .32, 10), 0x8a5a34, [.2, 1.2, 0]); col.circles.push([4.6, -4.4, 1.15])
  const POLES: [number, number][] = [[-3, -7.6], [3, -14], [-7.6, 3], [-15, -3], [3, 8], [-3, 16], [8.2, 1.6], [-3, -22.6], [3, 23.4], [-23, 3]], lamps = new Kit()
  for (const [x, z] of POLES) { d.at(x, 0, z, hash(x, z) * 6); d.add(new THREE.CylinderGeometry(.06, .09, 2.6, 8), 0x4a3a34, [0, 1.3, 0]).box(.7, .07, .07, 0x4a3a34, [.3, 2.55, 0]).add(new THREE.ConeGeometry(.24, .2, 6), 0x3a3034, [.58, 2.42, 0]).add(new THREE.CylinderGeometry(.18, .18, .05, 6), 0x3a3034, [.58, 1.98, 0]); lamps.at(x, 0, z, hash(x, z) * 6).add(new THREE.CylinderGeometry(.14, .12, .34, 6), 0xffffff, [.58, 2.17, 0], undefined, 0); col.circles.push([x, z, .16]) }
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, x = Math.sin(a) * (TOWN_R - 2.2), z = Math.cos(a) * (TOWN_R - 2.2); if (Math.abs(x) < 3 || (x < 0 && Math.abs(z) < 3)) continue; d.at(x, 0, z, a); d.box(.14, 1.05, .14, WOOD, [0, .52, 0]).box(3.1, .1, .07, 0x96643c, [0, .8, .05], [0, 0, (hash(i, 3) - .5) * .06]).box(3.1, .1, .07, 0x96643c, [0, .42, .05], [0, 0, (hash(i, 4) - .5) * .06]) }
  for (const [x, z, n] of [[17, 11.5, 3], [-16.5, -14, 3], [11, 20.5, 2], [-23, -2.8, 2], [-10.5, 17.5, 2]]) for (let i = 0; i < n; i++) { d.at(x + (i - 1) * .9, 0, z + hash(i, x) * .5, hash(i, z) * 2); if (i % 2) d.box(.75, .7, .75, 0xa8743e, [0, .35, 0]); else d.add(new THREE.CylinderGeometry(.36, .32, .85, 12), 0x8a5630, [0, .42, 0]).add(new THREE.TorusGeometry(.37, .03, 5, 16).rotateX(1.57), 0x5a5a64, [0, .6, 0]); col.circles.push([x + (i - 1) * .9, z + hash(i, x) * .5, .48]) }
  root.add(d.mesh(lit())); const wick = new THREE.MeshBasicMaterial({ color: 0x3a3438 }); root.add(new THREE.Mesh(mergeGeometries(lamps.parts), wick))
  // แปลงผักกับราวผ้า เห็นตอนหมู่บ้านกลับมามีชีวิต
  const life = new Kit(); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) life.at(16.5 + i * .7, 0, -14 + r * .9, i).add(new THREE.IcosahedronGeometry(.2, 0).scale(1, .7, 1), [0x7ac85a, 0xff8a4a, 0x9ad86a][r], [0, .15, 0])
  life.at(-14.6, 0, 18.4, .7); for (const x of [-1.7, 1.7]) life.box(.09, 1.9, .09, WOOD, [x, .95, 0]); life.box(3.4, .03, .03, 0xe8dcc0, [0, 1.8, 0]); for (let i = 0; i < 4; i++) life.box(.6, .8, .03, [0xffffff, 0xff9aa8, 0x8ac8f0, 0xffd87a][i], [-1.2 + i * .8, 1.38, 0], [.08, 0, 0], .02); day.add(life.mesh(lit()))

  // ---------- ต้นไม้ ----------
  const grove = new Grove(); root.add(grove.root); const leaves = [0x5aa858, 0x7ab84e, 0xe8a04a, 0x4a9a68, 0xf0b85a], clearOf = (x: number, z: number, r: number) => [...Object.values(SHOPS).map(s => [s.x, s.z]), ...HOMES].every(h => Math.hypot(h[0] - x, h[1] - z) > r) && Math.abs(x) > 3.4 && !(x < 0 && Math.abs(z) < 3.6)
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + hash(i, 60) * .1, r = 25.6 + hash(i, 61) * 1.6, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!clearOf(x, z, 3.8)) continue; grove.tree(x, z, .85 + hash(i, 62) * .4, i, leaves[i % 5]); col.circles.push([x, z, .42]) }
  for (let i = 0; i < 26; i++) { const a = hash(i, 71) * 6.283, r = 9 + hash(i, 72) * 17, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!clearOf(x, z, 3.5) || Object.keys(SHOPS).some(s => { const p = front(s as ShopId, 5.5); return Math.hypot(p.x - x, p.z - z) < 4.4 })) continue; grove.bush(x, z, .7 + hash(i, 73) * .5, i, [0x5cb04a, 0x7cc454][i % 2]) }
  for (let i = 0; i < 7; i++) { const a = .5 + i * .88; if (clearOf(Math.sin(a) * 28, Math.cos(a) * 28, 3)) root.add(rock(Math.sin(a) * 28, Math.cos(a) * 28, .5 + noise(i, 2) * .4, i)) }

  // ---------- กองไฟ ป้าย กำแพงหมอก ----------
  const fire = campfire(TOWN_FIRE, dot); root.add(fire.root); col.circles.push([0, 0, 1.15]); let hot1 = 0, burning = false
  for (const [t, x, z, r] of [['ป่าสไลม์', 2.6, -26.6, 0], ['เมืองท่าม่านหมอก', 2.8, 25.4, Math.PI], ['ทุ่งตะเกียงดับ', -24.6, -2.7, Math.PI / 2]] as const) { const s = signpost(t); s.position.set(x, 0, z); s.rotation.y = r; root.add(s); col.circles.push([x, z, .25]) }
  const wall = fogWall(9, 6, 0x5a5078, 0xa8a0c8); wall.root.position.set(0, 0, 24.2); root.add(wall.root); const bar: [number, number, number, number] = [-5, 23.6, 5, 40]; col.boxes.push(bar)
  const mist = new Mist(dot, 0x9a94b8, 36, 44); root.add(mist.root)
  // ผีเสื้อกับละอองแดดตอนหมอกหาย
  const nB = 40, bp = new Float32Array(nB * 3), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); const glint = new THREE.Points(bg, new THREE.PointsMaterial({ map: dot, color: 0xfff0b0, size: .22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glint.frustumCulled = false; day.add(glint)
  ticks.push((_, t) => { if (!day.visible) return; for (let i = 0; i < nB; i++) bp.set([Math.sin(i * 2.4 + t * .06) * (4 + hash(i, 5) * 20) + Math.sin(t + i) * .5, .6 + hash(i, 6) * 2.4 + Math.sin(t * 1.7 + i) * .3, Math.cos(i * 2.4 + t * .06) * (4 + hash(i, 7) * 20)], i * 3); bg.attributes.position.needsUpdate = true })

  rimAll(root, 0xd8e4ff, 3, .22)
  let clear = false, open = 0
  return {
    root, col, occlude: grove.occlude.bind(grove),
    /** จุดกองไฟ */ kindle(v: boolean, now = false) { burning = v; if (now) hot1 = v ? 1 : 0 },
    /** หมอกหายหรือยัง */
    set(v: boolean, now = false) { clear = v; day.visible = v; gloom.visible = !v; mist.power = v ? 0 : 1; if (now) { open = v ? 1 : 0; mist.tick(0, 0, TOWN_FIRE, true) } bar[2] = v ? -4.9 : 5; bar[3] = v ? 23.7 : 40; glass.emissiveIntensity = v ? 0 : .85; glass.color.set(v ? 0x9fd4f4 : 0x4a3428); wick.color.set(v ? 0xffe0a0 : 0x3a3438) },
    tick(dt: number, t: number, at: THREE.Vector3) { for (const f of ticks) f(dt, t); hot1 += ((burning ? 1 : 0) - hot1) * Math.min(1, 3 * dt); fire.tick(dt, t); fire.heat(hot1); open += ((clear ? 1 : 0) - open) * Math.min(1, dt); wall.tick(t, open); mist.tick(dt, t, at); glass.emissiveIntensity = clear ? 0 : .75 + Math.sin(t * 5) * .06 + Math.sin(t * 13) * .05 },
  }
}
export type Village = ReturnType<typeof buildVillage>
