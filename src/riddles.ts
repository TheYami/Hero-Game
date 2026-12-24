// ผนึกสามธาตุของป่าสไลม์ แก้ได้แล้วอัศวินของธาตุนั้นถึงจะโผล่ขึ้นมา
//   เพลิง: ถือไฟจากกลางลานไปจุดกระถางสามใบในป่า ก่อนไฟในมือดับ
//   น้ำแข็ง: ดันก้อนน้ำแข็งให้ไถลไปหยุดบนแท่นให้ครบ (ลานฝึกหนึ่งกระดาน ลานจริงหนึ่งกระดาน)
//   อัสนี: หาหัวเสาที่หายไปมาใส่ แล้วหมุนเสาให้สายฟ้าวิ่งผ่านครบทุกต้นก่อนถึงแก่น
import * as THREE from 'three'
import { ELEMENTS, type Element } from './boss.ts'
import type { Stage } from './foe.ts'
import { BARE, CAGE, KINDS, LAIR, ORBS, TORCHES } from './forest.ts'
import { impact, skillFx } from './fx.ts'
import type { Colliders } from './island.ts'
import { Flame, rimAll, softDot } from './look.ts'
import type { Player } from './player.ts'

export interface Ask { id: string; text: string; act: () => void }
/** จุดบนมินิแมพ */
export interface Pin { x: number; z: number; kind: Element | 'orb' | 'torch' | 'lit' | 'board' }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), F = '<kbd>F</kbd>'
const WALK: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]] // ทิศ 0..3 หมุนทีละ 90 องศา

// ---------- กระดานน้ำแข็ง ----------
interface Plan { n: number; rocks: [number, number][]; blocks: [number, number][]; plates: [number, number][] }
const PLANS: Plan[] = [
  { n: 5, rocks: [[3, 2], [1, 1], [1, 3], [0, 3]], blocks: [[3, 3]], plates: [[2, 2]] },
  { n: 7, rocks: [[0, 5], [3, 3], [1, 5], [2, 5], [2, 0], [4, 0], [0, 4]], blocks: [[1, 2], [5, 2]], plates: [[2, 3], [2, 2]] },
]
const CELL = 1.8
interface Block { m: THREE.Object3D; c: [number, number]; to: THREE.Vector3; v: number; col: [number, number, number, number] }
class Board {
  root = new THREE.Group(); blocks: Block[] = []; done = false; private plates: { m: THREE.MeshStandardMaterial; c: [number, number] }[] = []; private half: number; private solid: [number, number, number, number][] = []; private bell: THREE.Vector3; private sink = 0
  constructor(private p: Plan, private at: { x: number; z: number }, private col: Colliders, private stage: Stage, private onDone: () => void) {
    this.half = p.n * CELL / 2; const s = this.half, ice = new THREE.MeshPhysicalMaterial({ color: 0x5a9cc4, roughness: .2, clearcoat: 1, transparent: true, opacity: .94, emissive: 0x0e4a78, emissiveIntensity: .25 }), stone = new THREE.MeshStandardMaterial({ color: 0x6f8494, roughness: .9, flatShading: true })
    this.root.position.set(at.x, 0, at.z); const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, on: THREE.Object3D = this.root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; on.add(o); return o }
    const floor = add(new THREE.BoxGeometry(s * 2, .1, s * 2), ice, 0, .03, 0); floor.castShadow = false
    const line = new THREE.MeshBasicMaterial({ color: 0xd8f6ff, transparent: true, opacity: .35 }); for (let i = 1; i < p.n; i++) { add(new THREE.BoxGeometry(.035, .01, s * 2), line, i * CELL - s, .086, 0).castShadow = false; add(new THREE.BoxGeometry(s * 2, .01, .035), line, 0, .086, i * CELL - s).castShadow = false }
    for (const [x, z, w, d] of [[0, -s - .14, s * 2 + .56, .28], [0, s + .14, s * 2 + .56, .28], [-s - .14, 0, .28, s * 2], [s + .14, 0, .28, s * 2]]) add(new THREE.BoxGeometry(w, .24, d), stone, x, .1, z)
    for (const c of p.rocks) { const q = this.spot(c), g = new THREE.Group(); g.position.set(q.x - at.x, 0, q.z - at.z); this.root.add(g); add(new THREE.CylinderGeometry(.62, .82, 1, 7), stone, 0, .5, 0, g).rotation.y = c[0]; add(new THREE.DodecahedronGeometry(.62), stone, 0, 1.05, 0, g).rotation.set(c[0], c[1], 0); this.solid.push(this.box(q, .74)) }
    for (const c of p.plates) { const q = this.spot(c), m = new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: .7, roughness: .3, emissive: 0xffa030, emissiveIntensity: .25 }); add(new THREE.TorusGeometry(.6, .07, 8, 4).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), m, q.x - at.x, .12, q.z - at.z); add(new THREE.OctahedronGeometry(.2).scale(1, .3, 1), m, q.x - at.x, .12, q.z - at.z); this.plates.push({ m, c }) }
    const cube = new THREE.BoxGeometry(1.5, 1.4, 1.5, 3, 3, 3), cp = cube.attributes.position; for (let i = 0; i < cp.count; i++) { const v = V(cp.getX(i), cp.getY(i), cp.getZ(i)), k = v.length(); v.multiplyScalar(1 - Math.max(0, k - 1.02) * .22); cp.setXYZ(i, v.x, v.y, v.z) } cube.computeVertexNormals()
    const clear = new THREE.MeshPhysicalMaterial({ color: 0x3fa4e0, roughness: .05, clearcoat: 1, transparent: true, opacity: .8, emissive: 0x0a5ab8, emissiveIntensity: .45, flatShading: true }), heart = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.3, 1.9) })
    for (const c of p.blocks) { const m = new THREE.Group(); add(cube, clear, 0, .78, 0, m); add(new THREE.OctahedronGeometry(.26), heart, 0, .78, 0, m).castShadow = false; this.root.add(m); this.blocks.push({ m, c: [...c], to: V(), v: 0, col: [0, 0, 0, 0] }) }
    // เสาผลึกมุมกระดาน: แตะเพื่อเรียกก้อนน้ำแข็งกลับที่เดิม
    this.bell = V(at.x - s - 1, 0, at.z - s - .4); const b = new THREE.Group(); b.position.set(-s - 1, 0, -s - .4); this.root.add(b); add(new THREE.CylinderGeometry(.3, .42, .7, 7), stone, 0, .35, 0, b); add(new THREE.OctahedronGeometry(.26), heart, 0, 1.02, 0, b); this.solid.push([this.bell.x - .32, this.bell.z - .32, this.bell.x + .32, this.bell.z + .32])
    rimAll(this.root, 0xc8f4ff, 3, .3); this.reset(true); for (const x of this.solid) col.boxes.push(x); for (const x of this.blocks) col.boxes.push(x.col)
  }
  private spot(c: [number, number]) { return V(this.at.x + (c[0] + .5) * CELL - this.half, 0, this.at.z + (c[1] + .5) * CELL - this.half) }
  private box(q: THREE.Vector3, r: number): [number, number, number, number] { return [q.x - r, q.z - r, q.x + r, q.z + r] }
  private settle(b: Block) { const r = this.box(b.m.position.clone().add(this.root.position), .75); for (let i = 0; i < 4; i++) b.col[i] = r[i] }
  reset(now = false) { this.blocks.forEach((b, i) => { b.c = [...this.p.blocks[i]]; b.to.copy(this.spot(b.c)).sub(this.root.position); b.v = 0; b.m.position.copy(b.to); this.settle(b); if (!now) { const q = this.spot(b.c); skillFx.motes(q.clone().setY(.6), 14, 0x9ae8ff, 2, .5, .6, 1); skillFx.pulse(q, 1.4, 0x8ae0ff) } }) }
  /** แก้ได้แล้ว: กระดานละลายหายไป คืนลานให้ */
  finish(now = false) { this.done = true; const gone = new Set<unknown>([...this.solid, ...this.blocks.map(b => b.col)]); this.col.boxes = this.col.boxes.filter(b => !gone.has(b)); if (now) this.root.visible = false; else this.sink = .001 }
  private free(c: [number, number]) { const [x, z] = c, same = (q: [number, number]) => q[0] === x && q[1] === z; return x >= 0 && z >= 0 && x < this.p.n && z < this.p.n && !this.p.rocks.some(same) && !this.blocks.some(b => same(b.c)) }
  private get still() { return this.blocks.every(b => b.v === 0) }
  ask(p: THREE.Vector3): Ask | undefined {
    if (this.done || !this.still || this.root.position.distanceTo(p) > this.half * 1.5 + 3) return
    for (const b of this.blocks) {
      const q = this.spot(b.c), dx = q.x - p.x, dz = q.z - p.z; if (Math.max(Math.abs(dx), Math.abs(dz)) > 1.75 || Math.min(Math.abs(dx), Math.abs(dz)) > .72) continue
      const d: [number, number] = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)]; if (!this.free([b.c[0] + d[0], b.c[1] + d[1]])) continue
      return { id: `push${b.c}${d}`, text: `${F}ดัน`, act: () => { while (this.free([b.c[0] + d[0], b.c[1] + d[1]])) b.c = [b.c[0] + d[0], b.c[1] + d[1]]; b.to.copy(this.spot(b.c)).sub(this.root.position); b.v = 2.5; this.stage.sfx('scrape', q, 1, 1.5) } }
    }
    if (p.distanceTo(this.bell) < 1.5) return { id: 'bell', text: `${F}เริ่มใหม่`, act: () => { this.reset(); this.stage.sfx('crown', this.bell, .7, 1.4) } }
  }
  /** ก้อนน้ำแข็งกำลังไถลมาทางนี้: ดันเราออกข้าง ไม่ให้ค้างอยู่ข้างใน */
  update(dt: number, t: number) {
    if (this.sink) { this.sink += dt; this.root.position.y = -Math.max(0, this.sink - .5) * 1.5; if (this.sink > 2.4) { this.root.visible = false; this.sink = 0 } return }
    if (this.done) return
    for (const b of this.blocks) {
      b.m.children[1].rotation.y = t * 1.2; if (!b.v) continue; const p = b.m.position, d = p.distanceTo(b.to), s = Math.min(d, b.v * dt); b.v = Math.min(13, b.v + 26 * dt); p.addScaledVector(b.to.clone().sub(p).normalize(), s); this.settle(b)
      if (d - s < .001) { p.copy(b.to); b.v = 0; this.settle(b); const at = this.spot(b.c); this.stage.shake(.22); this.stage.sfx('thud', at, .7, 1.4); impact.dust(at, 8, 2.5, .6, 0xd8f4ff, .7); if (this.p.plates.some(q => q[0] === b.c[0] && q[1] === b.c[1])) { this.stage.sfx('crown', at, .8, 1.2); skillFx.pulse(at, 1.8, 0xffd27a) } if (this.plates.every(q => this.on(q.c))) { this.onDone() } }
    }
    for (const q of this.plates) q.m.emissiveIntensity += ((this.on(q.c) ? 2.2 : .3 + Math.sin(t * 3) * .12) - q.m.emissiveIntensity) * Math.min(1, 8 * dt)
  }
  private on(c: [number, number]) { return this.blocks.some(b => !b.v && b.c[0] === c[0] && b.c[1] === c[1]) }
}

// ---------- เสาสายฟ้า ----------
const GRID = 4, POLES: { c: [number, number]; d: number; orb?: string; /** หมุนต้นนี้แล้วต้นนี้หมุนตาม */ link?: number }[] = [
  { c: [-.5, -1], d: 1 }, { c: [-.5, 1], d: 3, link: 3 }, { c: [1.5, 1], d: 0, orb: 'a' }, { c: [1.5, -1], d: 1, orb: 'b' }, { c: [.5, -1], d: 0, link: 0 },
], SOURCE: [number, number] = [-1.5, -1], CORE: [number, number] = [.5, 0]
interface Pole { at: THREE.Vector3; d: number; head: THREE.Group; yaw: number; orb?: string; link?: number; glow: THREE.MeshStandardMaterial; lit: boolean }
const arcMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uL: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vU; uniform float uT, uL; float h(float x){ return fract(sin(x * 91.7 + floor(uT * 18.) * 7.3) * 43758.5); } float z(float y, float s){ float i = floor(y * s), f = fract(y * s); return mix(h(i + s), h(i + 1. + s), f) - .5; }
    void main(){ float y = vU.x * uL, e = min(1., min(vU.x, 1. - vU.x) * 8.), x = vU.y - .5 - (z(y, 1.7) * .5 + z(y, 4.3) * .22) * e, d = abs(x), c = smoothstep(.07, 0., d) * 2.2 + smoothstep(.3, 0., d) * .5; gl_FragColor = vec4(mix(vec3(1., .7, .12), vec3(1.), smoothstep(.7, 1.7, c)) * c, 1.); }` })

export class Riddles {
  root = new THREE.Group(); done = new Set<Element>(); /** ไฟในมือเหลืออีกกี่วินาที */ torch = 0; readonly burn = 9.5; orbs = new Set<string>(); placed = new Set<string>()
  onSolve: (k: Element) => void = () => {}; onChange: () => void = () => {}
  private boards: Board[]; private poles: Pole[] = []; private storm = new THREE.Group(); private pyre = new THREE.Group(); private arcs: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = []; private gems: THREE.MeshStandardMaterial[] = []; private bowls: { at: THREE.Vector3; flame: Flame; left: number }[] = []; private hand: Flame; private src: { at: THREE.Vector3; flame: Flame }
  private loose = new Map<string, THREE.Group>(); private cages = {} as Record<Element, THREE.Group>; private cageCol = {} as Record<Element, [number, number, number]>; private stormCol: [number, number, number][] = []; private srcCol: [number, number, number]; private burst = {} as Partial<Record<Element, number>>; private t = 0; private sinks: { o: THREE.Object3D; t: number }[] = []; private hp = 0; private dot = softDot(); /** ด่านฝึกน้ำแข็งผ่านแล้ว */ warm = false
  constructor(private hero: Player, private col: Colliders, private stage: Stage) {
    const stone = new THREE.MeshStandardMaterial({ color: 0x59505e, roughness: .9, flatShading: true }), gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .28 }), add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o }
    // น้ำแข็ง
    const B = BARE.map(([x, z], i) => new Board(PLANS[i], { x, z }, col, stage, () => { if (i) { this.solve('ice'); return } this.warm = true; this.boards[0].finish(); this.stage.sfx('holy', V(x, 1, z), .8, 1.3); this.onChange() })); this.boards = B; for (const b of B) this.root.add(b.root)
    // เพลิง
    const bowl = (at: THREE.Vector3, big = 1) => { const g = new THREE.Group(); g.position.copy(at); g.scale.setScalar(big); add(g, new THREE.CylinderGeometry(.3, .5, .75, 8), stone, .37); add(g, new THREE.CylinderGeometry(.2, .3, .3, 8), stone, .85); add(g, new THREE.CylinderGeometry(.62, .34, .34, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a2c30, metalness: .7, roughness: .5, side: THREE.DoubleSide }), 1.12); add(g, new THREE.CylinderGeometry(.55, .5, .06, 12), new THREE.MeshStandardMaterial({ color: 0x1c1214, roughness: 1 }), 1.16); const r = add(g, new THREE.TorusGeometry(.62, .05, 8, 24), gold, 1.29); r.rotation.x = Math.PI / 2; const flame = this.flame(110, .26, 1.35, .8); flame.group.position.y = 1.15; g.add(flame.group); return { g, flame } }
    const L = LAIR.fire, S = bowl(V(L.x, 0, L.z), 1.35); this.pyre.add(S.g); this.root.add(this.pyre); this.src = { at: S.g.position, flame: S.flame }; this.srcCol = [L.x, L.z, .85]; col.circles.push(this.srcCol)
    for (const [x, z] of TORCHES) { const b = bowl(V(x, 0, z)); b.flame.group.visible = false; this.root.add(b.g); col.circles.push([x, z, .62]); this.bowls.push({ at: b.g.position, flame: b.flame, left: 0 }) }
    this.hand = this.flame(60, .1, .7, .42); this.hand.group.visible = false; this.root.add(this.hand.group)
    // อัสนี
    const C = LAIR.shock, at = (c: [number, number]) => V(C.x + c[0] * GRID, 0, C.z + c[1] * GRID), dark = new THREE.MeshStandardMaterial({ color: 0x4c3c78, metalness: .5, roughness: .5, flatShading: true }), column = (p: THREE.Vector3) => { const g = new THREE.Group(); g.position.copy(p); add(g, new THREE.CylinderGeometry(.42, .58, .3, 8), stone, .15); add(g, new THREE.CylinderGeometry(.26, .34, 1.1, 8), dark, .8); const r = add(g, new THREE.TorusGeometry(.3, .05, 8, 20), gold, 1.32); r.rotation.x = Math.PI / 2; this.storm.add(g); const k: [number, number, number] = [p.x, p.z, .55]; col.circles.push(k); this.stormCol.push(k); return g }
    const topper = () => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xffd84a, emissive: 0xffa800, emissiveIntensity: .3, roughness: .2 }); add(g, new THREE.SphereGeometry(.24, 18, 14), m); const n = add(g, new THREE.ConeGeometry(.17, .62, 4), gold, 0, 0, .42); n.rotation.x = Math.PI / 2; add(g, new THREE.TorusGeometry(.3, .045, 8, 22, Math.PI * 1.5), gold).rotation.set(0, Math.PI / 2, Math.PI * .75); return { g, m } }
    const src = column(at(SOURCE)); add(src, new THREE.IcosahedronGeometry(.36, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.5, .4) }), 1.7)
    for (const q of POLES) { const p = at(q.c), g = column(p), { g: head, m } = topper(); head.position.y = 1.62; g.add(head); head.rotation.y = q.d * Math.PI / 2; this.poles.push({ at: p, d: q.d, yaw: q.d * Math.PI / 2, head, orb: q.orb, link: q.link, glow: m, lit: false }) }
    const core = column(at(CORE)); add(core, new THREE.OctahedronGeometry(.4), new THREE.MeshPhysicalMaterial({ color: 0x9a78d8, roughness: .1, clearcoat: 1, emissive: 0x5a30c0, emissiveIntensity: .5, flatShading: true }), 1.85); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, m = new THREE.MeshStandardMaterial({ color: 0x2a2436, emissive: 0xffc020, emissiveIntensity: 0, roughness: .3 }); add(core, new THREE.OctahedronGeometry(.13), m, 1.42, Math.sin(a) * .5, Math.cos(a) * .5); this.gems.push(m) }
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(1, 1.1).translate(.5, 0, 0), arcMat()); m.visible = false; m.frustumCulled = false; this.storm.add(m); this.arcs.push(m) }
    this.root.add(this.storm)
    for (const o of ORBS) { const { g, m } = topper(), w = new THREE.Group(), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xffc040, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); m.emissiveIntensity = 1.2; halo.scale.setScalar(2.4); w.add(g, halo); w.position.set(o.x, .9, o.z); this.root.add(w); this.loose.set(o.id, w) }
    // ก้อนเมือกขังชาวบ้าน
    for (const k of KINDS) {
      const g = new THREE.Group(), c = ELEMENTS[k].c.clone().lerp(new THREE.Color(1, 1, 1), .25), dome = new THREE.SphereGeometry(1.35, 36, 26), p = dome.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -.55) p.setY(i, -.55 - (y + .55) * .1); const f = 1 + Math.max(0, .1 - y) * .14; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f) } dome.computeVertexNormals()
      const m = new THREE.Mesh(dome, new THREE.MeshPhysicalMaterial({ color: c, roughness: .08, clearcoat: 1, transparent: true, opacity: .42, depthWrite: false, emissive: c, emissiveIntensity: .16 })); m.position.y = .62; g.add(m); g.position.set(CAGE[k].x, 0, CAGE[k].z); this.root.add(g); this.cages[k] = g; this.cageCol[k] = [CAGE[k].x, CAGE[k].z, 1.45]; col.circles.push(this.cageCol[k])
    }
  }
  private flame(n: number, r: number, h: number, size: number) { const f = new Flame({ n, r, h, size, light: 0, dist: 1, sparks: true }, this.dot); f.light.removeFromParent(); return f }
  private cut(c: unknown) { this.col.circles = this.col.circles.filter(x => x !== c) }
  /** สถานะจากเซฟ */
  load(solved: Element[], orbs: string[], placed: string[], warm: boolean) {
    for (const k of solved) if (!this.done.has(k)) { this.done.add(k); this.clear(k, true) } for (const o of orbs) { this.orbs.add(o); this.loose.get(o)!.visible = false } for (const o of placed) this.placed.add(o); if (warm && !this.boards[0].done) { this.warm = true; this.boards[0].finish(true) }
  }
  /** อัศวินธาตุนี้ถูกปราบแล้ว: ก้อนเมือกแตก */
  free(k: Element, now = false) { this.cut(this.cageCol[k]); if (now) { this.cages[k].visible = false; return } this.burst[k] = .001 }
  /** เก็บอุปกรณ์ปริศนาออกจากลานสู้ */
  private clear(k: Element, now = false) {
    if (k === 'fire') { this.cut(this.srcCol); if (now) this.pyre.visible = false; else this.sinks.push({ o: this.pyre, t: 0 }); for (const b of this.bowls) { b.left = 1e9; b.flame.group.visible = true } this.torch = 0 }
    else if (k === 'shock') { for (const c of this.stormCol) this.cut(c); if (now) this.storm.visible = false; else this.sinks.push({ o: this.storm, t: 0 }) }
    else for (const b of this.boards) if (!b.done) b.finish(now)
  }
  /** ห้องทดสอบ: ไม่มีปริศนา ลานโล่งพร้อมสู้ */
  bare() { for (const k of KINDS) { this.done.add(k); this.clear(k, true); this.free(k, true) } for (const w of this.loose.values()) w.visible = false }
  private solve(k: Element) { if (this.done.has(k)) return; this.done.add(k); this.clear(k); this.onSolve(k) }
  ask(p: THREE.Vector3): Ask | undefined {
    const by = (q: { x: number; z: number }, r: number) => Math.hypot(p.x - q.x, p.z - q.z) < r
    if (!this.done.has('fire')) {
      const lit = by(this.src.at, 2) || this.bowls.some(b => b.left > 0 && by(b.at, 1.8)), cold = this.bowls.find(b => b.left <= 0 && by(b.at, 1.8))
      if (cold && this.torch > 0) return { id: 'light', text: `${F}จุดไฟ`, act: () => { cold.left = 45; this.torch = 0; this.stage.sfx('dash', cold.at, .7, .7); this.stage.sfx('crackle', cold.at, 1); skillFx.motes(cold.at.clone().setY(1.5), 24, 0xff8a30, 2.4, .5, .9, 1.6); skillFx.flash(cold.at.clone().setY(1.6), 0xff9040, 9); if (this.bowls.every(b => b.left > 0)) this.solve('fire') } }
      if (lit && this.torch < this.burn - 1) return { id: 'take', text: `${F}ถือไฟ`, act: () => { this.torch = this.burn; this.hp = this.hero.hp; this.stage.sfx('dash', p, .5, 1.3) } }
    }
    if (!this.done.has('ice')) for (const b of this.boards) { const a = b.ask(p); if (a) return a }
    if (!this.done.has('shock')) {
      for (const o of ORBS) if (!this.orbs.has(o.id) && by(o, 1.8)) return { id: 'orb' + o.id, text: `${F}หยิบหัวเสา`, act: () => { this.orbs.add(o.id); this.loose.get(o.id)!.visible = false; this.stage.sfx('zap', p, .8, 1.3); this.stage.sfx('crown', p, .8); skillFx.motes(V(o.x, .9, o.z), 26, 0xffd84a, 2.4, .5, .9, 1.4); this.onChange() } }
      for (const [i, q] of this.poles.entries()) if (by(q.at, 1.7)) {
        if (q.orb && !this.placed.has(q.orb)) { if (!this.held) return { id: 'empty' + i, text: 'หัวเสาหายไป', act: () => {} }; return { id: 'set' + i, text: `${F}ใส่หัวเสา`, act: () => { this.placed.add(q.orb!); this.stage.sfx('crown', q.at); skillFx.pulse(q.at, 1.8, 0xffd84a); this.onChange() } } }
        return { id: 'turn' + i, text: `${F}หมุน`, act: () => { q.d = (q.d + 1) % 4; q.yaw += Math.PI / 2; if (q.link !== undefined) { const o = this.poles[q.link]; o.d = (o.d + 1) % 4; o.yaw += Math.PI / 2 } this.stage.sfx('scrape', q.at, .9, 1.7) } }
      }
    }
  }
  /** ยืนอยู่บนลานปริศนาที่ยังไม่แก้: กล้องยกขึ้นให้เห็นทั้งลาน */
  view(p: THREE.Vector3): { x: number; z: number } | undefined {
    for (const [i, b] of this.boards.entries()) if (!b.done && Math.max(Math.abs(p.x - BARE[i][0]), Math.abs(p.z - BARE[i][1])) < BARE[i][2] + 2) return { x: BARE[i][0], z: BARE[i][1] }
    if (!this.done.has('shock') && Math.hypot(p.x - LAIR.shock.x, p.z - LAIR.shock.z) < 9.5) return LAIR.shock
  }
  /** จำนวนหัวเสาที่ถืออยู่ */
  get held() { return Math.max(0, this.orbs.size - this.placed.size) }
  pins(p: THREE.Vector3): Pin[] {
    const out: Pin[] = [], see = (q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z) < 34
    if (!this.done.has('fire')) for (const b of this.bowls) if (this.torch > 0 || b.left > 0 || see(b.at)) out.push({ x: b.at.x, z: b.at.z, kind: b.left > 0 ? 'lit' : 'torch' })
    if (!this.done.has('shock')) for (const o of ORBS) if (!this.orbs.has(o.id) && see(o)) out.push({ ...o, kind: 'orb' })
    if (!this.done.has('ice') && !this.warm) out.push({ x: BARE[0][0], z: BARE[0][1], kind: 'board' }); return out
  }
  update(dt: number) {
    const t = this.t += dt, h = this.hero, p = h.root.position, near = (q: { x: number; z: number }, r = 55) => Math.hypot(p.x - q.x, p.z - q.z) < r
    for (const s of [...this.sinks]) { s.t += dt; s.o.position.y = -Math.max(0, s.t - .4) * 1.6; if (s.t > 2.4) { s.o.visible = false; this.sinks.splice(this.sinks.indexOf(s), 1) } }
    for (const b of this.boards) b.update(dt, t)
    // ไฟในมือ: หมดเวลา โดนตี หรือกลิ้ง ไฟดับ
    if (this.torch > 0) { this.torch -= dt; const lost = h.hp < this.hp || h.state === 'roll' || h.dead; this.hp = Math.max(h.hp, 0); if (lost || this.torch <= 0) { this.torch = 0; this.stage.sfx('huff', p); impact.dust(p.clone().setY(1), 8, 1.4, .8, 0x6a6470) } }
    const H = this.hand; H.group.visible = this.torch > 0; if (H.group.visible) { const f = h.facing, k = .45 + .55 * this.torch / this.burn; H.group.position.set(p.x + Math.sin(f - 1.1) * .42, p.y + 1.12, p.z + Math.cos(f - 1.1) * .42); H.group.scale.setScalar(k); H.tick(dt, t) }
    if (this.pyre.visible && near(this.src.at)) this.src.flame.tick(dt, t)
    for (const b of this.bowls) { if (b.left > 0 && !this.done.has('fire') && (b.left -= dt) <= 0) this.stage.sfx('huff', b.at); b.flame.group.visible = b.left > 0 && near(b.at); if (b.flame.group.visible) { b.flame.group.scale.setScalar(Math.min(1, .35 + b.left / 15)); b.flame.tick(dt, t) } }
    for (const w of this.loose.values()) if (w.visible) { w.position.y = .9 + Math.sin(t * 2) * .1; w.children[0].rotation.y = t * 1.3 }
    if (this.storm.visible && near(LAIR.shock)) this.current(dt, t)
    for (const k of KINDS) {
      const g = this.cages[k]; if (!g.visible) continue; const b = this.burst[k], q = Math.sin(t * 2.2 + g.position.x) * .03
      if (b) { this.burst[k] = b + dt; g.scale.set(1 + b * 1.2, 1 - b * 1.6, 1 + b * 1.2); if (b > .4) { g.visible = false; this.stage.sfx('pop', g.position); this.stage.sfx('splat', g.position); skillFx.motes(g.position.clone().setY(.8), 50, ELEMENTS[k].c.getHex(), 4, .9, 1, -2) } } else g.scale.set(1 + q, 1 - q, 1 + q)
    }
  }
  /** ไล่สายฟ้าจากต้นทางไปทีละต้น */
  private current(dt: number, t: number) {
    const C = LAIR.shock, spot = (c: [number, number]) => V(C.x + c[0] * GRID, 0, C.z + c[1] * GRID), core = spot(CORE), seen = new Set<Pole>(); let at = spot(SOURCE), d = 1, n = 0, home = false; for (const a of this.arcs) a.visible = false; for (const q of this.poles) q.lit = false
    while (n < this.arcs.length) {
      const [dx, dz] = WALK[d]; let hit: Pole | undefined, best = 1e9; const reach = (q: THREE.Vector3) => { const x = q.x - at.x, z = q.z - at.z, f = x * dx + z * dz; return f > .5 && Math.abs(x * dz - z * dx) < .3 ? f : 1e9 }
      for (const q of this.poles) { const f = reach(q.at); if (f < best) { best = f; hit = q } } const f = reach(core); if (f < best) { best = f; hit = undefined; home = true } const L = best > 99 ? 5.5 : best, a = this.arcs[n++]
      a.visible = true; a.position.set(at.x, 1.64, at.z); a.rotation.y = Math.atan2(-dz, dx); a.scale.set(L, 1, 1); a.material.uniforms.uT.value = t + n; a.material.uniforms.uL.value = L; if (Math.random() < dt * 8) skillFx.motes(V(at.x + dx * L, 1.6, at.z + dz * L), 2, 0xffe070, 1.6, .15, .4, .3)
      if (!hit || seen.has(hit)) break; seen.add(hit); if (hit.orb && !this.placed.has(hit.orb)) break; hit.lit = true; at = hit.at; d = hit.d
    }
    for (const q of this.poles) { q.head.visible = !q.orb || this.placed.has(q.orb); q.head.rotation.y += (q.yaw - q.head.rotation.y) * Math.min(1, 10 * dt); q.glow.emissiveIntensity += ((q.lit ? 2 : .25) - q.glow.emissiveIntensity) * Math.min(1, 8 * dt) }
    const lit = home ? seen.size : 0; this.gems.forEach((g, i) => { g.emissiveIntensity += ((i < lit ? 2.4 : 0) - g.emissiveIntensity) * Math.min(1, 6 * dt) }); if (home && lit === this.poles.length && this.poles.every(q => Math.abs(q.yaw - q.head.rotation.y) < .05)) this.solve('shock')
  }
}
