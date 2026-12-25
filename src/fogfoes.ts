// ตัวใหญ่ของทุ่งตะเกียงดับ: ผู้เฝ้าสุสาน หุ่นไล่กาหมอก และปีศาจตะเกียงหมอก
// ปีศาจตะเกียงหมอกหายเข้าไปในหมอกแล้วแยกร่าง ตัวจริงตะเกียงแสงอุ่นและวูบไหว ร่างลวงแสงฟ้านิ่ง
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Stage } from './foe.ts'
import { impact, shockMat, skillFx, SwordTrail } from './fx.ts'
import { Feet, Hop, trailing, type Foot } from './gait.ts'
import { addRim, softDot, starTex } from './look.ts'
import { DEN, type Plot } from './moor.ts'
import { press } from './nature.ts'
import { paint, type Orbs } from './phantoms.ts'
import type { AimTarget, Player } from './player.ts'
import { ElementFx } from './slimeknight.ts'

export type HauntId = 'keeper' | 'crow' | 'lantern'
/** ตัวใหญ่ทั้งหมดที่ใช้สมองกลางนี้ (กัปตันกับปูอยู่ใน seabeasts.ts) */
export type BeastId = HauntId | 'captain' | 'crab'
export const HAUNT: Record<BeastId, { name: string; hp: number; exp: number; gems: number; tint: string; scale: number; r: number; poise: number }> = {
  keeper: { name: 'ผู้เฝ้าสุสาน', hp: 1750, exp: 300, gems: 4, tint: 'linear-gradient(90deg, #4a5a9a, #a8c8ff)', scale: 1.5, r: 1, poise: 220 },
  crow: { name: 'หุ่นไล่กาหมอก', hp: 1600, exp: 300, gems: 4, tint: 'linear-gradient(90deg, #a8641a, #ffd070)', scale: 1.5, r: .9, poise: 210 },
  lantern: { name: 'ปีศาจตะเกียงหมอก', hp: 5200, exp: 1100, gems: 6, tint: 'linear-gradient(90deg, #5a3a9a, #c8a0ff)', scale: 2.1, r: 1.25, poise: 380 },
  captain: { name: 'กัปตันไร้เงา', hp: 3000, exp: 520, gems: 5, tint: 'linear-gradient(90deg, #146a6a, #7affe0)', scale: 1.55, r: .95, poise: 260 },
  crab: { name: 'จ้าวก้ามประภาคาร', hp: 3400, exp: 560, gems: 5, tint: 'linear-gradient(90deg, #b8401e, #ffb070)', scale: 1.7, r: 2.1, poise: 320 },
}
type V3 = [number, number, number]
export type Co = Generator<number, void, unknown>
/** ท่าทาง: ลำตัว หมุนแขนขวา แขนซ้าย (x ลบ = ยกไปข้างหน้า) ความสูงลอย ยืดหด */
export interface Pose { lean: V3; R: V3; L: V3; y: number; sq: number }
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const mix3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const EASE = { in: (k: number) => k * k * k, out: (k: number) => 1 - (1 - k) ** 3, io: (k: number) => k * k * (3 - 2 * k) }

// ---------- ร่าง ----------
export class Bits { p: THREE.BufferGeometry[] = []; add(g: THREE.BufferGeometry, c: number, at: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(...at)); this.p.push(paint(g, c)); return this } mesh(m: THREE.Material) { const o = new THREE.Mesh(mergeGeometries(this.p), m); o.castShadow = true; return o } }
/** ผ้าคลุมหมุนรอบแกน ชายขาดเป็นริ้ว */
export function robe(pts: [number, number][], rag: number, folds: number) { const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(26), 54), p = g.attributes.position, top = pts[0][1], low = pts[pts.length - 1][1]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = THREE.MathUtils.clamp((top - y) / (top - low), 0, 1), f = 1 + Math.sin(a * folds) * .09 * k + Math.sin(a * (folds * 2 + 1) + 1) * .04 * k; p.setXYZ(i, x * f, y + (Math.sin(a * folds + .8) * .5 + Math.sin(a * (folds + 4) * 2) * .5) * rag * k * k * k, z * f) } g.computeVertexNormals(); return g }
export interface Body { root: THREE.Group; lift: THREE.Group; torso: THREE.Group; head: THREE.Group; arms: [THREE.Group, THREE.Group]; mats: (THREE.Material & { opacity: number })[]; tip: [THREE.Vector3, THREE.Vector3]; lamp?: { g: THREE.Group; core: THREE.MeshBasicMaterial; halo: THREE.Sprite }; glow: THREE.MeshBasicMaterial; skin: THREE.MeshStandardMaterial; /** ผ้าท่อนล่างที่ปลิวตามการเคลื่อนที่ */ cloth?: THREE.MeshStandardMaterial; tail?: { value: THREE.Vector2 }; feet?: Feet }
/** แยกผ้าออกมาเป็นวัสดุที่ปลิวได้ */
export function clothOf(o: Body, rim: number, top: number) { const m = o.skin.clone(); m.userData = {}; m.onBeforeCompile = () => {}; addRim(m, rim, 2.6, .5, true); o.tail = trailing(m, top); o.cloth = m; o.mats.push(m); return m }
/** ขาสองข้าง: รองเท้าที่ปักพื้น กับท่อนขาที่ยืดตามจากสะโพก */
export function legs(o: Body, id: BeastId, make: (k: Bits) => void, gap: number, hip: number, ankle: number, w: number, c: number) { const f: Foot[] = [-1, 1].map((s, i) => { const b = new Bits(), l = new Bits(); make(b); l.add(new THREE.CylinderGeometry(w, w * .8, 1, 12), c); const q = b.mesh(o.skin), m = l.mesh(o.skin); o.lift.add(q, m); return { o: q, home: V(s * gap, 0, 0), set: i as 0 | 1, leg: { m, hip: V(s * gap * .8, hip, 0), ankle } } }); o.feet = new Feet(f, HAUNT[id].scale, { trig: .16, max: .5, lift: .2, fast: .17, slow: .36 }) }
function build(id: HauntId): Body {
  const root = new THREE.Group(), lift = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(), R = new THREE.Group(), L = new THREE.Group(); root.add(lift); lift.add(torso); torso.add(head, R, L); lift.scale.setScalar(HAUNT[id].scale)
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide, transparent: true, emissive: 0x9ab0ff, emissiveIntensity: 0 }); addRim(skin, id === 'crow' ? 0xffd8a0 : 0xa8b8ff, 2.6, .5, true)
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(...(id === 'crow' ? [2.4, 1.1, .2] : id === 'keeper' ? [.6, 1.5, 2.4] : [2.2, .7, 2.6]) as V3), transparent: true }), b = new Bits(), h = new Bits(), r = new Bits(), l = new Bits(), e = new Bits(), out: Body = { root, lift, torso, head, arms: [R, L], mats: [skin, glow], tip: [V(), V()], glow, skin }
  const arm = (k: Bits, s: number, len: number, w0: number, w1: number, c: number) => k.add(new THREE.CylinderGeometry(w0, w1, len, 12, 3, true), c, [0, -len / 2, 0]).add(new THREE.SphereGeometry(w0 * 1.15, 12, 9), c, [s * .02, 0, 0])
  const claw = (k: Bits, y: number, c: number, n: number, len: number, s: number) => { k.add(new THREE.SphereGeometry(.12, 12, 9).scale(1, 1.1, .7), c, [0, y, 0]); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .34; k.add(new THREE.ConeGeometry(.036, len, 6), c, [Math.sin(a) * (len * .5 + .05), y - .08 - Math.cos(a) * len * .5, .03], [Math.PI, 0, a]) } k.add(new THREE.ConeGeometry(.034, len * .7, 6), c, [s * .13, y - .02, .07], [Math.PI, 0, s * .9]) }
  if (id === 'keeper') { // หลังค่อม ฮู้ดคลุมหน้า พลั่วใหญ่
    b.add(robe([[.1, 1.72], [.42, 1.62], [.58, 1.3], [.5, .9], [.57, .72], [.64, .5]], .14, 9), 0x3c4258).add(robe([[.12, 1.8], [.5, 1.66], [.72, 1.36], [.76, 1.12]], .14, 11), 0x2c3044).add(new THREE.SphereGeometry(.36, 16, 10).scale(1.2, .75, .9), 0x2c3044, [0, 1.5, -.24]).add(new THREE.TorusGeometry(.53, .05, 7, 30), 0x6a5038, [0, .92, 0], [1.57, 0, 0])
    for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(.07, .018, 5, 12), 0xb09858, [.3 + i * .03, .8 - i * .11, .47], [0, i * 1.2, 0]); b.add(new THREE.BoxGeometry(.05, .26, .03), 0xb09858, [.38, .46, .5])
    legs(out, id, k => k.add(new THREE.CylinderGeometry(.13, .15, .26, 12), 0x2a2228, [0, .2, -.02]).add(new THREE.SphereGeometry(.17, 14, 10).scale(1, .62, 1.55), 0x2a2228, [0, .1, .1]).add(new THREE.BoxGeometry(.27, .05, .44), 0x171218, [0, .025, .08]).add(new THREE.TorusGeometry(.145, .03, 6, 18).rotateX(1.57), 0x6a5038, [0, .32, -.02]), .25, .85, .28, .13, 0x343a50)
    head.position.set(0, 1.72, .22); h.add(new THREE.SphereGeometry(.36, 20, 14, .9, 4.48).rotateY(-Math.PI / 2 + .02), 0x2c3044, [0, .1, 0]).add(new THREE.ConeGeometry(.2, .5, 12), 0x2c3044, [0, .34, -.24], [-1, 0, 0]).add(new THREE.SphereGeometry(.28, 16, 12), 0x07070f, [0, .06, .02]).add(new THREE.SphereGeometry(.15, 14, 10).scale(1, .9, .7), 0xc8c4b4, [0, -.06, .19]).add(new THREE.BoxGeometry(.17, .03, .03), 0x2a2632, [0, -.1, .3]); e.add(new THREE.SphereGeometry(.045, 10, 8), 0xffffff, [-.085, .07, .27]).add(new THREE.SphereGeometry(.045, 10, 8), 0xffffff, [.085, .07, .27])
    arm(r, 1, .8, .17, .22, 0x343a50); arm(l, -1, .8, .17, .22, 0x343a50); claw(r, -.88, 0xb8b4a4, 3, .16, -1); claw(l, -.88, 0xb8b4a4, 4, .22, 1)
    r.add(new THREE.CylinderGeometry(.035, .04, 2, 9).rotateX(Math.PI / 2), 0x6a4a30, [0, -.9, .55]).add(new THREE.BoxGeometry(.32, .05, .06), 0x6a4a30, [0, -.9, -.45]).add(new THREE.CylinderGeometry(.26, .3, .05, 4, 1).rotateY(.785).scale(1, 1, 1.35), 0x9aa0b4, [0, -.9, 1.85]).add(new THREE.ConeGeometry(.27, .32, 4).scale(1, 1, .14).rotateX(Math.PI / 2), 0xc8d0e0, [0, -.9, 2.28]); out.tip = [V(0, -.9, 1.2), V(0, -.9, 2.4)]
  } else if (id === 'crow') { // เสาไม้ เสื้อโค้ตขาด หัวกระสอบ หมวกฟาง คราดยาว
    b.add(new THREE.CylinderGeometry(.07, .09, 1.2, 9), 0x6a4a30, [0, .5, 0]).add(new THREE.ConeGeometry(.09, .3, 9), 0x6a4a30, [0, -.02, 0], [Math.PI, 0, 0]).add(robe([[.12, 1.72], [.36, 1.6], [.4, 1.25], [.34, 1], [.46, .7], [.56, .42]], .22, 7), 0x7a3c34).add(robe([[.13, 1.76], [.42, 1.62], [.5, 1.42]], .1, 9), 0x4a5a3c).add(new THREE.TorusGeometry(.35, .035, 6, 26), 0xc8a050, [0, 1, 0], [1.57, 0, 0])
    for (let i = 0; i < 16; i++) b.add(new THREE.ConeGeometry(.03, .34, 4), 0xe0b850, [Math.sin(i * .39) * .3, .5 + (i % 3) * .05, Math.cos(i * .39) * .3], [Math.PI + Math.cos(i * .39) * .4, 0, -Math.sin(i * .39) * .4]); for (const y of [1.45, 1.22]) b.add(new THREE.SphereGeometry(.045, 9, 7), 0xffd070, [0, y, .41])
    b.add(new THREE.BoxGeometry(.2, .2, .02), 0xd8a848, [.2, .84, .4], [-.2, .4, .2])
    head.position.set(0, 1.82, .04); h.add(new THREE.SphereGeometry(.31, 18, 14).scale(1, 1.06, .95), 0xd0b080, [0, .16, 0]).add(new THREE.CylinderGeometry(.62, .66, .05, 26), 0xd8b050, [0, .36, 0], [.06, 0, .1]).add(new THREE.ConeGeometry(.34, .5, 18), 0xe0bc60, [.02, .6, 0], [.05, 0, .12]).add(new THREE.CylinderGeometry(.325, .34, .09, 20), 0x8a3a3a, [.01, .42, 0], [.05, 0, .11]).add(new THREE.TorusGeometry(.17, .035, 6, 18), 0x9a7040, [0, -.13, 0], [1.57, 0, 0]).add(new THREE.TorusGeometry(.17, .016, 5, 18, 2.4), 0x3a2418, [0, .13, .26], [.15, 0, Math.PI + .37]); for (let i = 0; i < 6; i++) h.add(new THREE.BoxGeometry(.014, .07, .02), 0x3a2418, [-.13 + i * .052, -.02 + Math.abs(i - 2.5) * .018, .3])
    for (const s of [-1, 1]) e.add(new THREE.ConeGeometry(.06, .1, 3).rotateX(.0), 0xffffff, [s * .11, .2, .285], [0, 0, s * .5]); for (let i = 0; i < 8; i++) h.add(new THREE.ConeGeometry(.02, .2, 4), 0xe0b850, [Math.sin(i * .785) * .16, -.17, Math.cos(i * .785) * .16], [Math.PI, 0, 0])
    for (const [k, s] of [[r, 1], [l, -1]] as [Bits, number][]) { arm(k, s, .82, .13, .17, 0x7a3c34); for (let i = 0; i < 9; i++) k.add(new THREE.ConeGeometry(.024, .32, 4), 0xe0b850, [Math.sin(i * .7) * .08, -.92, Math.cos(i * .7) * .08], [Math.PI + Math.cos(i * .7) * .3, 0, -Math.sin(i * .7) * .3]) }
    r.add(new THREE.CylinderGeometry(.03, .035, 2.2, 8).rotateX(Math.PI / 2), 0x6a4a30, [0, -.9, .6]).add(new THREE.BoxGeometry(.5, .05, .05), 0x8a90a4, [0, -.9, 1.7]); for (const x of [-.23, 0, .23]) r.add(new THREE.ConeGeometry(.03, .62, 7).rotateX(Math.PI / 2), 0xd0d8e8, [x, -.9, 2]); out.tip = [V(0, -.9, 1.3), V(0, -.9, 2.3)]
  } else { // สูงโย่ง ลอยไม่มีขา เขากิ่งไม้ แขนยาว ถือตะเกียงใหญ่
    b.add(robe([[.08, 2.1], [.34, 2], [.46, 1.7], [.32, 1.25], [.42, .8], [.56, .35], [.5, -.12]], .5, 8), 0x3a2c58).add(robe([[.1, 2.18], [.46, 2.04], [.66, 1.76], [.7, 1.5]], .26, 10), 0x241c3c).add(robe([[.3, 1.24], [.5, .95], [.7, .6]], .34, 7), 0x54407c); for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(.22 - i * .012, .022, 5, 14, 2.4), 0xcac0dc, [0, 1.82 - i * .13, .24], [.2, 0, Math.PI + .37])
    head.position.set(0, 2.16, .12); h.add(new THREE.SphereGeometry(.26, 18, 14).scale(.9, 1.15, .95), 0xded6ea, [0, .16, 0]).add(new THREE.ConeGeometry(.15, .42, 12), 0xded6ea, [0, -.08, .12], [Math.PI - .5, 0, 0]).add(new THREE.SphereGeometry(.31, 18, 12, 0, 6.283, 0, 1.75), 0x241c3c, [0, .2, -.06], [-.45, 0, 0]); for (const s of [-1, 1]) { h.add(new THREE.SphereGeometry(.085, 12, 9).scale(1, 1.35, .5), 0x100a1c, [s * .105, .16, .215], [0, s * .3, s * .25]); e.add(new THREE.SphereGeometry(.036, 9, 7), 0xffffff, [s * .105, .16, .262]); const c = 0x6a5648; h.add(new THREE.CylinderGeometry(.022, .045, .5, 7), c, [s * .26, .55, -.05], [0, 0, -s * .55]).add(new THREE.CylinderGeometry(.01, .026, .4, 6), c, [s * .4, .92, -.05], [0, 0, -s * .05]).add(new THREE.CylinderGeometry(.008, .02, .3, 6), c, [s * .5, .7, .02], [.2, 0, -s * 1.2]).add(new THREE.CylinderGeometry(.008, .018, .22, 6), c, [s * .3, .92, .02], [.3, 0, s * .4]) }
    for (const [k, s] of [[r, 1], [l, -1]] as [Bits, number][]) { arm(k, s, .75, .12, .2, 0x3a2c58); k.add(new THREE.CylinderGeometry(.05, .045, .5, 9), 0xcac0dc, [0, -.95, 0]); claw(k, -1.22, 0xcac0dc, 4, s > 0 ? .16 : .4, -s) } out.tip = [V(0, -.9, .1), V(0, -1.7, .1)]
    const g = new THREE.Group(), f = new Bits(); g.position.set(0, -1.28, .06); f.add(new THREE.TorusGeometry(.1, .018, 6, 18), 0xb08a4a, [0, -.06, 0]).add(new THREE.ConeGeometry(.27, .24, 6), 0x4a3a30, [0, -.26, 0]).add(new THREE.CylinderGeometry(.24, .2, .07, 6), 0x4a3a30, [0, -.88, 0]).add(new THREE.ConeGeometry(.08, .14, 6), 0xb08a4a, [0, -.98, 0], [Math.PI, 0, 0]); for (let i = 0; i < 6; i++) f.add(new THREE.BoxGeometry(.028, .5, .028), 0xb08a4a, [Math.sin(i * 1.047) * .21, -.62, Math.cos(i * 1.047) * .21]); g.add(f.mesh(skin))
    const core = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }), c = new THREE.Mesh(new THREE.OctahedronGeometry(.15, 2).scale(1, 1.4, 1), core), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); c.position.y = halo.position.y = -.62; g.add(c, halo); R.add(g); out.lamp = { g, core, halo }; out.mats.push(core)
  }
  torso.add(b.mesh(clothOf(out, id === 'crow' ? 0xffd8a0 : 0xa8b8ff, id === 'lantern' ? 1.7 : 1.1))); head.add(h.mesh(skin), e.mesh(glow)); R.add(r.mesh(skin)); L.add(l.mesh(skin)); const sy = id === 'lantern' ? 1.92 : 1.52, sx = id === 'crow' ? .42 : .5; R.position.set(-sx, sy, .02); L.position.set(sx, sy, .02); return out
}
const REST: Record<BeastId, Pose> = {
  keeper: { lean: [.22, .1, 0], R: [-.5, 0, -.25], L: [-.6, 0, .3], y: 0, sq: 1 }, crow: { lean: [0, 0, .06], R: [-.35, 0, -.7], L: [0, 0, 1.35], y: 0, sq: 1 }, lantern: { lean: [.12, 0, 0], R: [-1.15, 0, -.35], L: [-.45, 0, .45], y: .75, sq: 1 },
  captain: { lean: [.06, .15, 0], R: [-.5, .2, -.35], L: [-.35, 0, .3], y: 0, sq: 1 }, crab: { lean: [0, 0, 0], R: [0, .35, 0], L: [0, -.35, 0], y: 0, sq: 1 },
}

// ---------- สมองกลางของตัวใหญ่ ----------
export abstract class Haunt {
  body: Body; hp: number; maxHp: number; active = false; dead = false; rage = 0; name: string; tint: string; pos: THREE.Vector3; readonly aim: AimTarget; onDefeat: (at: THREE.Vector3) => void = () => {}; /** ในฉากเล่าเรื่อง: ยืนเฉย ๆ */ frozen = false; /** ยังไม่ให้ตื่น */ asleep = false
  protected pose: Pose; protected yaw = 0; protected co?: Co; protected wait = 0; protected dt = 0; protected t = Math.random() * 9; protected trail = new SwordTrail(); protected slash = false; protected hidden = false; protected fade = 1; protected spin = 0; protected poise = 0; /** ฟันโดนตัวจริงตอนแยกร่าง */ protected caught = false
  private flash = 0; private lastSwing = -1; private lastBash = -1; private keys = new Set<number>(); private last = ''; private shade: THREE.Mesh; private glint: THREE.Sprite; private glintT = 0; private lanes: ReturnType<ElementFx['mark']>[] = []
  /** ตัวที่ไม่มีขาคู่: หุ่นไล่กากระโดดบนเสาของมัน */ protected pogo?: Hop; private was = V(); private vel = V(); private swim = 0; private strode = 0
  protected abstract moves: Record<string, [number, number, boolean?]>
  constructor(readonly id: BeastId, protected hero: Player, protected stage: Stage, protected fx: ElementFx, protected orbs: Orbs, protected world: THREE.Object3D, protected home: Plot = DEN[id as HauntId], make: () => Body = () => build(id as HauntId)) {
    const I = HAUNT[id]; this.name = I.name; this.tint = I.tint; this.hp = this.maxHp = I.hp; this.body = make(); this.pos = this.body.root.position; this.pose = structuredClone(REST[id]); this.aim = { p: this.pos, r: I.r }
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xfff6c8, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); this.glint.renderOrder = 10; this.glint.visible = false; world.add(this.body.root, this.shade, this.glint, this.trail.mesh); this.reset()
    if (id === 'crow') { this.pogo = new Hop(.52, .62, .32); this.pogo.onLand = () => { impact.dust(this.pos, 7, 2.2, .45, 0x8a7a5c); this.stage.sfx('thud', this.pos, .3, 1.5) } }
    if (this.body.feet) this.body.feet.onStep = at => this.footfall(at)
  }
  protected footfall(at: THREE.Vector3) { if (this.id === 'keeper') { impact.dust(at, 4, 1.4, .4, 0x6a5a4c); this.stage.sfx('thud', at, .22, 1.1) } else this.stage.sfx('step', at, .55, .7) }
  get hitR() { return HAUNT[this.id].r } get focus() { return V(this.pos.x, 1.25 * HAUNT[this.id].scale, this.pos.z) } get up() { return !this.hidden }
  reset() { this.hp = this.maxHp; this.active = false; this.co = undefined; this.rage = 0; this.poise = 0; this.cancel(); this.pose = structuredClone(REST[this.id]); this.pos.set(this.home.x, 0, this.home.z); this.yaw = Math.PI / 2; this.body.root.rotation.y = this.yaw; this.body.root.visible = this.shade.visible = !this.dead; this.glint.visible = false; this.trail.mesh.visible = false }
  protected cancel() { this.slash = false; this.spin = 0; this.glintT = 0; this.hidden = false; this.fade = 1; for (const l of this.lanes) this.fx.drop(l); this.lanes = [] }
  vanish() { this.body.root.visible = this.shade.visible = false }
  warm(v: boolean) { this.trail.mesh.visible = v; this.glint.visible = v }
  targets(): AimTarget[] { return !this.dead && this.hp > 0 && !this.hidden && !this.asleep ? [this.aim] : [] }
  smite(at: THREE.Vector3, r: number, dmg: number, key: number) { if (this.hidden || !this.targets().length || this.keys.has(key) || Math.hypot(at.x - this.pos.x, at.z - this.pos.z) - this.hitR > r) return 0; this.keys.add(key); this.damage(dmg); return 1 }
  update(dt: number) {
    this.dt = dt; this.t += dt; if (this.dead) return; const h = this.hero, hp = h.root.position, d = this.dist(), far = Math.hypot(hp.x - this.home.x, hp.z - this.home.z)
    if (far > 80) { this.vanish(); if (this.active) this.reset(); return }
    if (!this.frozen && !this.asleep) {
      if (!this.active && this.hp > 0 && !h.dead && d < (this.id === 'lantern' ? 16 : 9.5)) this.start()
      if (this.active && far > this.home.r + 9 && this.hp > 0) { this.reset(); return }
      if (this.co) { this.wait -= dt; while (this.co && this.wait <= 0) { const r = this.co.next(); if (r.done) { this.co = undefined; break } if (r.value <= 0) { this.wait = 0; break } this.wait = r.value } }
      if (this.dead) return
      this.checkHits(); this.inHome(this.pos)
    }
    this.draw(dt)
    if (!this.hidden && this.hp > 0 && this.pose.y < 1.4) { const dx = hp.x - this.pos.x, dz = hp.z - this.pos.z, q = Math.hypot(dx, dz) || .01, R = this.hitR + .3; if (q < R && hp.y < 3) { hp.x = this.pos.x + dx / q * R; hp.z = this.pos.z + dz / q * R } }
  }
  protected start() { this.active = true; this.co = this.brain(); this.wait = 0 }
  protected dress(b: Body, P: Pose, fade: number, dt: number) {
    const br = Math.sin(this.t * 2.2) * .02; b.root.visible = fade > .02; b.lift.position.y = P.y * (this.id === 'lantern' ? 1 : HAUNT[this.id].scale) + (this.id === 'lantern' ? Math.sin(this.t * 1.7) * .14 : 0); const s = HAUNT[this.id].scale, w = 1 / Math.sqrt(P.sq); b.lift.scale.set(s * w, s * P.sq * (1 + br), s * w)
    b.torso.rotation.set(P.lean[0], P.lean[1], P.lean[2] + Math.sin(this.t * 1.3) * .02, 'YXZ'); b.head.rotation.set(-P.lean[0] * .6, -P.lean[1] * .6, Math.sin(this.t * 1.6) * .05); b.arms[0].rotation.set(P.R[0] + br, P.R[1], P.R[2], 'YXZ'); b.arms[1].rotation.set(P.L[0] - br, P.L[1], P.L[2], 'YXZ'); this.carry(b, s, dt)
    for (const m of b.mats) m.opacity = fade; if (b.lamp) { b.lamp.g.rotation.set(-P.R[0] - P.lean[0] + Math.sin(this.t * 2.4) * .12, 0, -P.R[2]); void dt }
  }
  /** ร่างกายท่อนบนรับแรงจากการเดิน: โยกตามก้าว ย่อตามการกระโดด แหวกหมอก และชายผ้าลู่ลม */
  private carry(b: Body, s: number, dt: number) {
    const T = b.torso, yaw = b.root.rotation.y, v = this.vel.clone().applyAxisAngle(V(0, 1, 0), -yaw), f = b.feet, h = this.pogo, on = Math.min(1, this.vel.length() / 4); T.position.set(0, 0, 0)
    if (f) { f.update(dt, b.root.position, yaw, Math.abs(this.pose.y) > .05 || !b.root.visible); const k = this.id === 'keeper' ? 1 : .6; T.position.y = f.bob * .8 - on * .07; T.rotation.z += f.roll * 1.1 * k; T.rotation.y -= f.twist * .34; T.rotation.x += on * .12; b.arms[0].rotation.x += f.twist * .55; b.arms[1].rotation.x -= f.twist * .55; b.head.rotation.y += f.twist * .25; b.head.rotation.z -= f.roll * .7 * k }
    if (h) { b.lift.position.y += h.y * s; b.lift.scale.y *= h.sq; T.rotation.x += h.lean; T.rotation.z += (h.count % 2 ? 1 : -1) * Math.abs(h.lean) * .55; b.arms[0].rotation.z += h.v * .05; b.arms[1].rotation.z -= h.v * .05; b.head.rotation.x -= h.v * .035 }
    if (this.id === 'lantern' && this.strode > .01) { const c = Math.sin(this.swim), k = this.strode; T.rotation.x += (.34 + c * .16) * k; T.rotation.z += Math.sin(this.swim * .5) * .12 * k; b.lift.position.y += c * .2 * k; b.arms[1].rotation.x += (-.5 + c * .9) * k; b.arms[1].rotation.z += (.35 + c * .3) * k; b.arms[0].rotation.x += c * .22 * k; b.head.rotation.x -= .3 * k }
    if (b.tail) { const w = this.id === 'lantern' ? .17 : .07, lim = this.id === 'lantern' ? 1.1 : .42, a = this.t * 5; b.tail.value.lerp(new THREE.Vector2(-v.x * w + Math.sin(a) * .05, -v.z * w + Math.cos(a * .8) * .04), Math.min(1, 7 * dt)); if (b.tail.value.length() > lim) b.tail.value.setLength(lim) }
  }
  protected draw(dt: number) {
    if (dt > 1e-4) { const m = this.pos.clone().sub(this.was).setY(0).divideScalar(dt); if (m.length() > 45) m.set(0, 0, 0); this.vel.lerp(m, Math.min(1, 12 * dt)) } this.was.copy(this.pos); this.pogo?.tick(dt); this.strode = Math.max(0, this.strode - dt * 3)
    const B = this.body, P = this.pose; if (B.cloth) B.cloth.emissiveIntensity = Math.max(0, this.flash - dt * 6) * .7; this.flash = Math.max(0, this.flash - dt * 6); B.skin.emissiveIntensity = this.flash * .7; const a = wrap(this.yaw - B.root.rotation.y); B.root.rotation.y = this.spin ? this.yaw + this.spin : B.root.rotation.y + a * Math.min(1, 14 * dt); this.dress(B, P, this.hidden ? 0 : this.fade, dt)
    this.shade.visible = !this.hidden && this.fade > .3; this.shade.position.set(this.pos.x, .04, this.pos.z); this.shade.scale.setScalar(this.hitR * 1.25 / (1 + P.y * .2)); if (P.y < 1 && !this.hidden) press.stamp(this.pos.x, this.pos.z, this.hitR * 1.5)
    if (B.root.visible) { B.root.updateMatrixWorld(true); const x = B.arms[0].localToWorld(B.tip[0].clone()), y = B.arms[0].localToWorld(B.tip[1].clone()); this.trail.update(dt, x, y, this.slash, new THREE.Color(this.id === 'crow' ? 0xffc060 : this.id === 'captain' ? 0x7affe0 : 0xa8c0ff)) }
    if (this.glintT > 0) { this.glintT -= dt; const k = 1 - this.glintT / .4; this.glint.visible = this.glintT > 0; this.glint.position.set(this.pos.x, HAUNT[this.id].scale * 2.4 + P.y, this.pos.z); this.glint.scale.setScalar(Math.sin(Math.min(k * 1.6, 1) * Math.PI / 2) * 3 * (1 - Math.max(0, k - .6) / .4)); this.glint.material.rotation = k * 1.2 } else this.glint.visible = false
  }
  protected touch(at: THREE.Vector3, r: number): 'swing' | 'bash' | undefined {
    const h = this.hero, p = h.root.position, dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz)
    if (h.bashing) return h.bashId !== this.lastBash && d < r + 1 ? 'bash' : undefined
    if (!h.swinging || h.swingId === this.lastSwing || d - r > h.reach) return; const a = Math.abs(wrap(Math.atan2(dx, dz) - h.facing)); return a > h.arc && d > r + .4 ? undefined : 'swing'
  }
  protected spend(k: 'swing' | 'bash') { const h = this.hero; if (k === 'bash') { this.lastBash = h.bashId; h.bashHit() } else this.lastSwing = h.swingId; this.stage.hit() }
  protected checkHits() { if (this.hidden || !this.targets().length) return; const k = this.touch(this.pos, this.hitR); if (!k) return; if (k === 'bash' && this.hero.dash.stagger) this.poise += 90; const n = k === 'bash' ? this.hero.dash.dmg : this.hero.swingDamage; this.spend(k); this.damage(n) }
  protected damage(n: number) {
    if (this.hp <= 0 || this.asleep) return; if (!this.active) this.start(); this.hp = Math.max(0, this.hp - n); this.flash = 1; this.poise += n; this.stage.sfx('bump', this.pos, 1, .7); const d = this.hero.root.position.clone().sub(this.pos).setY(0).normalize().multiplyScalar(this.hitR), at = this.pos.clone().add(d).setY(1.5); impact.flash(at, n >= 70 ? 3.4 : 2.3, 0xf0f4ff); skillFx.motes(at, 9, this.id === 'crow' ? 0xffd070 : 0xa8c0ff, 5, .3, .7, .5)
    if (this.hp <= 0) { this.cancel(); this.co = this.death(); this.wait = 0 } else if (this.caught) { this.caught = false; this.cancel(); this.co = this.staggered(3.2); this.wait = 0 } else if (this.poise >= HAUNT[this.id].poise && this.pose.y < 1.2) { this.poise = 0; this.cancel(); this.co = this.staggered(1.6); this.wait = 0 }
  }
  // ---------- เครื่องมือ ----------
  protected dist() { const h = this.hero.root.position; return Math.hypot(h.x - this.pos.x, h.z - this.pos.z) }
  protected toHero(from = this.pos) { const h = this.hero.root.position; return Math.atan2(h.x - from.x, h.z - from.z) }
  protected get fwd() { return V(Math.sin(this.yaw), 0, Math.cos(this.yaw)) } protected get pace() { return this.rage ? 1.2 : 1 }
  protected turn(rate: number) { this.yaw += wrap(this.toHero() - this.yaw) * Math.min(1, rate * this.dt) } protected go(v: number) { this.pos.addScaledVector(this.fwd, v * this.dt) }
  /** เดินตามแบบของแต่ละตัว (ต่างจาก go ที่เป็นการพุ่ง) */
  protected walk(v: number) {
    if (this.pogo) { this.go(v * this.pogo.go()); return }
    if (this.id === 'lantern') { this.strode = Math.min(1, this.strode + this.dt * 6); this.swim += this.dt * 6.5; this.go(v * (1 + Math.cos(this.swim) * .7)); return }
    this.go(v)
  }
  protected inHome(p: THREE.Vector3, pad = 1.6) { const dx = p.x - this.home.x, dz = p.z - this.home.z, d = Math.hypot(dx, dz), L = this.home.r - pad; if (d > L) { p.x = this.home.x + dx / d * L; p.z = this.home.z + dz / d * L } return p }
  protected hurt(dmg: number, knock: number, from = this.pos) { if (this.hero.hurt(Math.round(dmg * (this.rage ? 1.12 : 1)), from, knock)) { this.stage.shake(.28); return true } return false }
  protected cue() { this.glintT = .4; this.stage.sfx('tell', this.pos) }
  protected lane(at: THREE.Vector3, w: number, dur: number, l = 0, yaw = 0) { const m = this.fx.mark(at, w, dur, undefined, l, yaw); this.lanes.push(m); return m }
  protected *over(dur: number, fn: (k: number) => void = () => {}): Co { let t = 0; while (t < dur) { t = Math.min(dur, t + this.dt); fn(t / dur); yield 0 } }
  protected *to(p: Partial<Pose>, dur: number, e: keyof typeof EASE = 'io', fn?: (k: number) => void): Co { const a = structuredClone(this.pose), b = { ...a, ...p }; yield* this.over(dur, k => { const q = EASE[e](k); this.pose = { lean: mix3(a.lean, b.lean, q), R: mix3(a.R, b.R, q), L: mix3(a.L, b.L, q), y: a.y + (b.y - a.y) * q, sq: a.sq + (b.sq - a.sq) * q }; fn?.(k) }) }
  /** ฟาดเป็นวงหน้าตัว โดนได้ครั้งเดียว */
  protected *swing(p: Partial<Pose>, dur: number, dmg: number, r: number, half: number, step = 0): Co { let hit = false; this.slash = true; this.stage.sfx('swing', this.pos, 1, .65); yield* this.to(p, dur, 'in', k => { this.go(step); const h = this.hero.root.position; if (!hit && k > .4 && h.y < 2 && this.dist() < r && Math.abs(wrap(this.toHero() - this.yaw)) < half) hit = this.hurt(dmg, 8) }); this.slash = false }
  protected *rest(t: number): Co { yield* this.to(REST[this.id], Math.min(.35, t), 'io', () => this.turn(3)); if (t > .35) yield* this.over(t - .35, () => { const a = Math.abs(wrap(this.toHero() - this.yaw)); this.turn(3); if (this.dist() > 5) this.walk(2.2); else if (this.pogo && a > .3) this.pogo.go() }) }
  protected *approach(to: number, v: number, max = 1.6): Co { let t = 0; while (this.dist() > to && t < max) { t += this.dt; this.turn(8); this.walk(v * this.pace); yield 0 } }
  protected crash(at: THREE.Vector3, r: number, dmg: number) { skillFx.slam(at, r, 0xa8b8ff, .9); this.stage.sfx('slam', at); this.stage.shake(.5); this.fx.strike(at, r, dmg, 10) }
  protected *brain(): Co { this.cancel(); this.stage.sfx('roar', this.pos, .8, this.id === 'lantern' ? .75 : 1.2); yield* this.to({ lean: [-.3, 0, 0], sq: 1.12 }, .5, 'out', () => this.turn(8)); this.fx.ring(this.pos, 5, 'ice'); this.stage.shake(.4); yield* this.to(REST[this.id], .4); yield* this.loop() }
  protected *loop(): Co {
    while (true) {
      if (this.hero.dead) { yield* this.rest(.6); continue }
      if (!this.rage && this.hp < this.maxHp * .5) { yield* this.enrage() }
      const near = this.dist() < 5.5, W = this.moves, list = Object.keys(W).filter(m => m !== this.last && (!W[m][2] || this.rage)); let r = Math.random() * list.reduce((n, m) => n + W[m][near ? 0 : 1], 0), m = list[0]; for (const x of list) if ((r -= W[x][near ? 0 : 1]) <= 0) { m = x; break }
      this.last = m; yield* this.perform(m); yield* this.rest(this.rage ? .6 : 1)
    }
  }
  protected perform(m: string): Co { return (this as unknown as Record<string, () => Co>)[m]() }
  /** ทดสอบ: เล่นท่าที่ต้องการ */
  force(m: string) { this.cancel(); this.active = true; const s = this; this.co = (function* () { yield* s.perform(m); yield* s.rest(1); while (true) yield 1 })(); this.wait = 0 }
  protected *enrage(): Co { this.stage.sfx('roar', this.pos, 1, .9); yield* this.to({ lean: [.45, 0, 0], sq: .84 }, .4); this.rage = 1; this.stage.shake(.5); this.fx.ring(this.pos, 7, 'ice', .6); yield* this.to({ lean: [-.4, 0, 0], sq: 1.14 }, .3, 'out'); yield .4 }
  protected *staggered(t: number): Co { this.stage.sfx('block', this.pos, .9, .6); yield* this.to({ lean: [-.5, .3, .2], R: [-.2, 0, -1.2], L: [-.2, 0, 1.2], y: REST[this.id].y * .3, sq: .9 }, .2, 'out'); yield* this.over(t, k => { this.pose.lean = [.4 + Math.sin(k * 16) * .06, Math.sin(k * 9) * .15, Math.sin(k * 12) * .1] }); yield* this.loop() }
  protected *death(): Co { this.active = false; this.stage.sfx('bossDie', this.pos, .9, 1.1); const y = this.pose.y; yield* this.over(1.6, k => { this.pose.lean = [.3 + Math.sin(k * 40) * .08, Math.sin(k * 31) * .12, 0]; this.pose.y = y * (1 - k); this.fade = 1 - Math.max(0, k - .5) * 2; if (Math.random() < .6) skillFx.motes(this.focus, 3, this.id === 'crow' ? 0xffd070 : 0xb8c8ff, 4, .8, 1.2, 1.5) }); const at = this.pos.clone().setY(0); this.fx.ring(at, 8, 'ice', .7); this.stage.shake(.7); this.stage.sfx('pop', at, 1, .6); this.dead = true; this.vanish(); this.glint.visible = this.trail.mesh.visible = false; this.onDefeat(at) }
}

export class Keeper extends Haunt {
  protected moves: Record<string, [number, number, boolean?]> = { sweep: [4, 1.6], slam: [2, 1], soil: [.8, 2.6], burrow: [1.2, 3], tombs: [1.4, 1.8, true] }
  constructor(h: Player, s: Stage, f: ElementFx, o: Orbs, w: THREE.Object3D, home?: Plot) { super('keeper', h, s, f, o, w, home) }
  protected *sweep(): Co { yield* this.approach(3.6, 5.5); yield* this.to({ lean: [.15, 1, 0], R: [-1.4, 1.1, 0] }, .6 / this.pace, 'out', () => this.turn(8)); this.cue(); yield* this.over(.18); yield* this.swing({ lean: [.25, -.8, 0], R: [-1.45, -1, 0] }, .24, 22, 4.4, 1.35, 4); yield* this.over(.2, () => this.turn(9)); this.cue(); yield* this.over(.22 / this.pace); yield* this.swing({ lean: [.25, 1, 0], R: [-1.4, 1.1, 0] }, .24, 22, 4.4, 1.35, 4); if (this.rage) yield* this.slam() }
  protected *slam(): Co { yield* this.approach(3.6, 5.5, .8); const m = this.lane(this.pos, 2.6, .8), place = () => { const f = this.pos.clone().addScaledVector(this.fwd, 2.9); m.m.position.set(f.x, .15, f.z) }; yield* this.to({ lean: [-.4, 0, 0], R: [-2.9, 0, .1], L: [-2.6, 0, -.2], sq: 1.06 }, .62 / this.pace, 'out', k => { if (k < .8) this.turn(7); place() }); this.cue(); yield* this.over(.18, place); this.stage.sfx('swing', this.pos); this.slash = true; yield* this.to({ lean: [.7, 0, 0], R: [-1, 0, .1], L: [-.9, 0, 0], sq: .92 }, .14, 'in'); this.slash = false; this.fx.drop(m); this.crash(this.pos.clone().addScaledVector(this.fwd, 2.9), 2.6, 28); yield .8 }
  protected *soil(): Co { for (let j = 0; j < (this.rage ? 2 : 1); j++) { yield* this.to({ lean: [.6, .5, 0], R: [-.55, .5, 0] }, .5 / this.pace, 'out', () => this.turn(8)); this.stage.sfx('scrape', this.pos); this.cue(); yield* this.over(.18); yield* this.to({ lean: [-.2, -.4, 0], R: [-2.3, -.3, 0] }, .16, 'in'); impact.dust(this.pos.clone().addScaledVector(this.fwd, 1.8), 14, 4, .7, 0x6a5a4c); for (let i = -2; i <= 2; i++) this.orbs.fire(this.pos.clone().addScaledVector(this.fwd, 1.6).setY(1.8), this.yaw + i * .26 + j * .13, 11, 16, .15, false, 1.8); this.stage.sfx('ray', this.pos, .6, 1.2) } yield .5 }
  protected *burrow(): Co {
    this.stage.sfx('rumble', this.pos, .6, 1.4); yield* this.to({ y: -2.2, lean: [.3, 0, 0] }, .7, 'in', () => { this.spin += 9 * this.dt; if (Math.random() < .5) impact.dust(this.pos, 2, 3, .5, 0x6a5a4c) }); this.yaw += this.spin; this.spin = 0; this.hidden = true
    for (let n = 0; n < (this.rage ? 2 : 1); n++) { const at = this.inHome(this.hero.root.position.clone().setY(0)), m = this.lane(at, 2.7, 1.15); this.hidden = true; let tk = 0; yield* this.over(1.15, k => { if (k < .7) at.lerp(this.inHome(this.hero.root.position.clone().setY(0)), Math.min(1, 7 * this.dt)); m.m.position.set(at.x, .15, at.z); if ((tk -= this.dt) < 0) { tk = .14; impact.dust(at, 3, 2, .4, 0x6a5a4c); this.stage.sfx('thud', at, .3, 1.4) } }); this.pos.copy(at); this.hidden = false; this.yaw = this.toHero(); this.crash(at, 2.7, 26); yield* this.to({ y: .7, lean: [-.3, 0, 0], R: [-2.8, 0, 0] }, .16, 'out'); yield* this.to({ y: n || !this.rage ? 0 : -2.2, lean: [.2, 0, 0] }, .3, 'in') }
    this.pose.y = 0; yield .7
  }
  protected *tombs(): Co { yield* this.to({ lean: [-.3, 0, 0], R: [-2.9, 0, 0], L: [-2.7, 0, 0] }, .5, 'out', () => this.turn(6)); this.cue(); yield* this.over(.2); yield* this.to({ lean: [.6, 0, 0], R: [-.9, 0, 0], L: [-.9, 0, 0] }, .15, 'in'); this.stage.sfx('slam', this.pos); this.stage.shake(.4); for (let i = 1; i <= 7; i++) { for (const o of [-.5, 0, .5]) { const a = this.yaw + o, at = this.inHome(this.pos.clone().add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.6 + i * 1.5)), .3); this.fx.mark(at, 1.05, .55, () => this.fx.spike(at, 20)) } yield .09 } yield .8 }
}

export class Crow extends Haunt {
  protected moves: Record<string, [number, number, boolean?]> = { hop: [1.4, 3], thrust: [2.4, 2.6], whirl: [3, 1], flock: [.7, 2.2] }
  constructor(h: Player, s: Stage, f: ElementFx, o: Orbs, w: THREE.Object3D, home?: Plot) { super('crow', h, s, f, o, w, home) }
  protected *hop(): Co { for (let i = 0; i < (this.rage ? 4 : 3); i++) { yield* this.to({ sq: .7, lean: [.3, 0, 0], y: 0 }, (i ? .2 : .45) / this.pace, 'out', () => this.turn(9)); const a = this.pos.clone(), b = this.inHome(this.hero.root.position.clone().setY(0)), d = b.clone().sub(a), L = Math.min(8, d.length()); b.copy(a).addScaledVector(d.normalize(), L); const m = this.lane(b, 2.5, .62); this.stage.sfx('boing', this.pos); yield* this.over(.62, k => { this.pos.lerpVectors(a, b, k); this.pose.y = Math.sin(k * Math.PI) * 2.2; this.pose.sq = 1 + Math.sin(k * Math.PI) * .2; this.pose.L = [0, 0, 1.4 + Math.sin(k * 20) * .3] }); this.fx.drop(m); this.pose.y = 0; this.pose.sq = .75; this.crash(this.pos.clone(), 2.5, 22) } yield .7 }
  protected *thrust(): Co { const L = 9, w = 1.7, m = this.lane(this.pos, w, 1, L, this.yaw), place = () => { m.m.position.copy(this.pos).addScaledVector(this.fwd, L / 2).setY(.15); m.m.rotation.z = this.yaw }; yield* this.to({ lean: [.1, .7, 0], R: [-1, .5, .1] }, .75 / this.pace, 'out', () => { this.turn(7); place() }); this.cue(); yield* this.over(.2, place); this.fx.drop(m); this.slash = true; this.stage.sfx('dash', this.pos, 1.1); let hit = false; yield* this.to({ lean: [.4, -.4, 0], R: [-1.55, -.3, 0] }, .32, 'out', k => { this.go(23); this.pose.y = Math.sin(k * Math.PI) * .5; if (!hit && this.dist() < 3.2 && Math.abs(wrap(this.toHero() - this.yaw)) < .5 && this.hero.root.position.y < 1.8) hit = this.hurt(26, 11) }); this.slash = false; yield .6 }
  protected *whirl(): Co { yield* this.to({ lean: [.1, 0, 0], R: [-1.5, 0, -.9], L: [0, 0, 1.5], sq: .92 }, .6 / this.pace, 'out', () => this.turn(8)); this.cue(); yield* this.over(.2); let hit = 0, hum = 0; this.slash = true; yield* this.over(this.rage ? 2.4 : 1.8, k => { this.spin += 13 * this.dt; this.turn(3.4); this.go(4.6 * Math.min(1, k * 4)); if ((hum -= this.dt) < 0) { hum = .24; this.stage.sfx('swing', this.pos, .8, .8) } if ((hit -= this.dt) <= 0 && this.dist() < 3.7 && this.hero.root.position.y < 2 && this.hurt(15, 7)) hit = .7 }); this.yaw += this.spin; this.spin = 0; this.slash = false; yield* this.to({ lean: [.3, .5, .25], sq: .9 }, .3, 'out'); yield 1 }
  protected *flock(): Co { yield* this.to({ lean: [-.35, 0, 0], R: [-.3, 0, -1.5], L: [-.3, 0, 1.5] }, .7 / this.pace, 'out', () => this.turn(6)); this.cue(); yield* this.over(.2); for (let i = 0; i < (this.rage ? 7 : 5); i++) { this.stage.sfx('ray', this.pos, .5, 1.6); this.orbs.fire(this.focus.setY(2.6), this.yaw + (i % 2 ? 1 : -1) * (.3 + i * .16), 7.5, 14, 1.7, true, 3.2); yield* this.over(.17, () => this.turn(4)) } yield .6 }
}

/** บอส: ปีศาจตะเกียงหมอก */
export class Lantern extends Haunt {
  protected moves: Record<string, [number, number, boolean?]> = { claws: [4, 1.4], pound: [2, 1.2], embers: [1, 2.8], ray: [.8, 2.4], ghosts: [1.4, 1.8] }
  /** ร่างลวง */ private fakes: { b: Body; p: THREE.Vector3; on: boolean; k: number; aim: AimTarget; pop: number }[] = []; /** หมอกในลานหนาแค่ไหน 0..1 */ thick = 0; private hunt = false; private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private veil: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  constructor(h: Player, s: Stage, f: ElementFx, o: Orbs, w: THREE.Object3D, home?: Plot) {
    super('lantern', h, s, f, o, w, home); this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.8, .35, 1, 18, 1, true).translate(0, .5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .7, 1.8), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.beam.visible = false; this.veil = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), shockMat(new THREE.Color(0xb090ff))); this.veil.visible = false; w.add(this.beam, this.veil)
    for (let i = 0; i < 5; i++) { const b = build('lantern'); b.root.visible = false; w.add(b.root); this.fakes.push({ b, p: b.root.position, on: false, k: 0, aim: { p: b.root.position, r: this.hitR }, pop: 0 }) }
  }
  reset() { super.reset(); this.thick = 0; this.hunt = false; if (this.beam) this.beam.visible = false; for (const f of this.fakes ?? []) { f.on = false; f.k = f.pop = 0; f.b.root.visible = false } }
  warm(v: boolean) { super.warm(v); this.beam.visible = v; for (const f of this.fakes) { f.b.root.visible = v; f.p.copy(this.pos) } }
  /** แยกร่างอยู่: ล็อกเป้าไม่ได้ ต้องดูไฟเอง */ get up() { return super.up && !this.hunt }
  targets() { return [...super.targets(), ...this.fakes.filter(f => f.on).map(f => f.aim)] }
  smite(at: THREE.Vector3, r: number, dmg: number, key: number) { for (const f of this.fakes) if (f.on && Math.hypot(at.x - f.p.x, at.z - f.p.z) - this.hitR < r) this.burst(f); return super.smite(at, r, dmg, key) }
  protected cancel() { super.cancel(); this.hunt = false; if (this.beam) this.beam.visible = false; for (const f of this.fakes ?? []) f.on = false }
  protected damage(n: number) { if (this.hunt && this.hp > n) { this.hunt = false; this.caught = true; this.poise = 0 } super.damage(n) }
  /** ฟันโดนร่างลวง: แตกเป็นหมอกระเบิด */
  private burst(f: (typeof this.fakes)[number]) { f.on = false; f.pop = 1; const at = f.p.clone().setY(0); this.stage.sfx('pop', at, 1, .7); skillFx.motes(at.clone().setY(1.8), 34, 0x8ac8ff, 5, .8, 1, .8); this.fx.mark(at, 2.6, .45, () => { this.fx.ring(at, 2.8, 'ice', .3); this.fx.strike(at, 2.6, 14, 6) }) }
  protected checkHits() { for (const f of this.fakes) if (f.on) { const k = this.touch(f.p, this.hitR); if (k) { this.spend(k); this.burst(f); return } } super.checkHits() }
  protected draw(dt: number) {
    super.draw(dt); const cold = (b: Body, real: boolean, i: number) => { const L = b.lamp!, u = real ? .75 + Math.sin(this.t * 13) * .16 + Math.sin(this.t * 31) * .12 : 1; if (real) L.core.color.setRGB(2.6 * u, 1.05 * u, .3 * u); else L.core.color.setRGB(.6, 1.3, 2.2); L.halo.material.color.set(real ? 0xff9a40 : 0x5aa8ff); L.halo.material.opacity = b.skin.opacity * .85; L.halo.scale.setScalar(real ? 1.7 + u * .8 : 2.1); void i }
    cold(this.body, true, 0); this.fakes.forEach((f, i) => { f.k += ((f.on ? 1 : 0) - f.k) * Math.min(1, (f.on ? 2.5 : 9) * dt); if (f.k < .03) { f.b.root.visible = false; return } f.b.root.rotation.y = this.toHero(f.p); this.dress(f.b, this.pose, f.k, dt); f.b.skin.emissiveIntensity = 0; cold(f.b, false, i) })
    this.thick += ((this.hunt ? 1 : this.rage ? .55 : .2) * (this.active ? 1 : 0) - this.thick) * Math.min(1, 1.6 * dt); if (this.active && !this.hidden && Math.random() < dt * 16) skillFx.motes(this.pos.clone().add(V((Math.random() - .5) * 1.5, .3, (Math.random() - .5) * 1.5)), 1, 0xb8a8e8, .5, .3, 1.2, .5)
  }
  protected *claws(): Co { yield* this.approach(3.8, 7); const n = this.rage ? 4 : 3; for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, end = i === n - 1; if (end) yield* this.to({ lean: [-.3, 0, 0], L: [-2.8, 0, .2], y: .9 }, .5 / this.pace, 'out', () => this.turn(9)); else yield* this.to({ lean: [.1, -.8 * s, 0], L: [-1.4, -1.1 * s, 0] }, (i ? .3 : .55) / this.pace, 'out', () => this.turn(9)); this.cue(); yield* this.over(.18); yield* this.swing(end ? { lean: [.6, 0, 0], L: [-.8, 0, 0], y: .35 } : { lean: [.2, .8 * s, 0], L: [-1.5, 1.1 * s, 0] }, .2, end ? 28 : 21, 4.6, end ? .6 : 1.3, 6); skillFx.motes(this.pos.clone().addScaledVector(this.fwd, 2.6).setY(1.4), 10, 0xc8a0ff, 5, .8, .5, .3) } yield .5 }
  protected *pound(): Co { yield* this.approach(5, 6, 1); const m = this.lane(this.pos, 3.4, .95), place = () => { const f = this.pos.clone().addScaledVector(this.fwd, 2.4); m.m.position.set(f.x, .15, f.z) }; this.stage.sfx('chargeUp', this.pos, .9, .9); yield* this.to({ lean: [-.4, 0, 0], R: [-3, 0, 0], y: 1.7, sq: 1.06 }, .72 / this.pace, 'out', k => { if (k < .8) this.turn(6); place() }); this.cue(); yield* this.over(.2, place); yield* this.to({ lean: [.7, 0, 0], R: [-.9, 0, 0], y: .1, sq: .92 }, .15, 'in'); this.fx.drop(m); const at = this.pos.clone().addScaledVector(this.fwd, 2.4); this.crash(at, 3.4, 30); for (let i = 0; i < (this.rage ? 3 : 1); i++) { this.fx.wave(at, 18, 'ice', 8.5); yield .5 } yield .6 }
  protected *embers(): Co { this.stage.sfx('chargeUp', this.pos, .8, 1.3); yield* this.to({ lean: [-.2, 0, 0], R: [-2.7, 0, -.2], y: 1.1 }, .7 / this.pace, 'out', () => this.turn(6)); this.cue(); yield* this.over(.2); const n = this.rage ? 9 : 6; for (let i = 0; i < n; i++) { const from = this.body.lamp!.g.getWorldPosition(V()); this.stage.sfx('ray', this.pos, .5, 1.3); this.orbs.fire(from, this.toHero() + (i - (n - 1) / 2) * .32, 7.5, 16, 1.2, true, 3.6); yield* this.over(.13, () => this.turn(3)) } yield .7 }
  protected *ray(): Co {
    const L = 24, w = 2.2; for (let j = 0; j < (this.rage ? 2 : 1); j++) { const m = this.lane(this.pos, w, 1.1, L, this.yaw), place = () => { m.m.position.copy(this.pos).addScaledVector(this.fwd, L / 2).setY(.15); m.m.rotation.z = this.yaw }; this.stage.sfx('chargeUp', this.pos, 1, 1.4); yield* this.to({ lean: [.1, .4, 0], R: [-1.5, .2, 0], y: .5 }, (j ? .55 : .85) / this.pace, 'out', () => { this.turn(5); place() }); this.cue(); yield* this.over(.28, place); this.fx.drop(m); this.stage.sfx('ray', this.pos, 1.2, .7); this.stage.shake(.4); let hit = false; const o = this.pos.clone().setY(1.2), f = this.fwd; this.beam.visible = true; this.beam.position.copy(o).addScaledVector(f, 1.2); this.beam.rotation.y = this.yaw
      yield* this.over(.5, k => { const q = Math.sin(Math.min(1, k * 1.25) * Math.PI); this.beam.scale.set(.2 + q * 1.1, .2 + q * 1.1, L); this.beam.material.opacity = q; const h = this.hero.root.position, dx = h.x - o.x, dz = h.z - o.z, a = dx * f.x + dz * f.z, b = Math.abs(dx * f.z - dz * f.x); if (!hit && k < .8 && a > 0 && a < L && b < w / 2 + .25 && h.y < 2) hit = this.hurt(28, 9) }); this.beam.visible = false } yield .7
  }
  /** หายเข้าไปในหมอกแล้วแยกร่างล้อมเรา: หาตัวจริงจากแสงตะเกียง */
  protected *ghosts(): Co {
    this.stage.sfx('swell', this.pos, .9, .8); yield* this.to({ lean: [-.3, 0, 0], R: [-2.9, 0, 0], L: [-2.7, 0, 0], y: 1 }, .6, 'out', () => this.turn(5)); this.hunt = true; yield* this.over(.7, k => { this.fade = 1 - k; skillFx.motes(this.focus, 2, 0xb8a8e8, 4, 1, .9, .4) }); this.hidden = true; yield .7
    const n = (this.rage ? 5 : 3) + 1, a0 = Math.random() * 6.283, real = Math.floor(Math.random() * n), c = this.hero.root.position.clone().setY(0), cx = V(this.home.x, 0, this.home.z); if (c.distanceTo(cx) > this.home.r - 8) c.copy(cx).add(c.clone().sub(cx).setLength(this.home.r - 8)); const place = (i: number, spin: number, p: THREE.Vector3) => p.set(c.x + Math.sin(a0 + spin + i / n * 6.283) * 6.4, 0, c.z + Math.cos(a0 + spin + i / n * 6.283) * 6.4)
    this.pose = structuredClone(REST.lantern); this.hidden = false; this.fade = 0; let j = 0; const mine = this.fakes.slice(0, n - 1); const at = (spin: number) => { j = 0; for (let i = 0; i < n; i++) if (i === real) place(i, spin, this.pos); else place(i, spin, mine[j++].p) }; at(0); for (const f of mine) { f.on = true; f.k = 0; f.pop = 0 } this.yaw = this.body.root.rotation.y = this.toHero(); this.stage.sfx('tell', this.pos, .8, .7)
    let spin = 0; yield* this.over(this.rage ? 4.6 : 5.6, k => { this.fade = Math.min(1, k * 9); spin += this.dt * .32; at(spin); this.yaw = this.toHero()}); /* โดนตัวจริงระหว่างนี้: damage() → staggered */
    this.hunt = false; this.cue(); const all = mine.filter(f => f.on); for (const f of all) this.orbs.fire(f.p.clone().setY(1.8), this.toHero(f.p), 11, 16, .5, false, 1.6); for (const f of all) { f.on = false; skillFx.motes(f.p.clone().setY(1.8), 16, 0x8ac8ff, 4, .7, .8, .6) } yield* this.claws()
  }
  protected *enrage(): Co { yield* super.enrage(); yield* this.ghosts() }
  protected *death(): Co { for (const f of this.fakes) f.on = false; this.thick = 0; yield* super.death() }
}
