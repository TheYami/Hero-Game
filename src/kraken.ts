// คราเคนใต้ท่าเรือ: หนวดโผล่รอบดาดฟ้า ตัดให้หมดแล้วหัวจะเกยขึ้นหัวเรือให้ตี · สามรอบ หนวดมากขึ้นทุกรอบ
import * as THREE from 'three'
import { collide } from './island.ts'
import type { Stage } from './foe.ts'
import { Bits, V, type Co } from './fogfoes.ts'
import { impact, skillFx } from './fx.ts'
import type { FoeBar } from './horde.ts'
import { addRim } from './look.ts'
import type { Orbs } from './phantoms.ts'
import type { AimTarget, Player } from './player.ts'
import { DECK } from './ship.ts'
import type { ElementFx } from './slimeknight.ts'

export const KRAKEN = { name: 'คราเคนใต้ท่าเรือ', hp: 5400, exp: 2200, tint: 'linear-gradient(90deg, #6a1a4a, #ff7a9a)', /** หนวดต่อรอบ และเลือดหนวด */ arms: [4, 5, 6], armHp: [260, 310, 360], /** หัวเกยอยู่นานสุดกี่วิ */ up: 24, slam: 32, sweep: 28, ink: 20, wave: 36, bite: 40 }
const N = 30, M = 12, LEN = 16, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), ss = THREE.MathUtils.smoothstep, INK = 0xc87aff
type ArmSt = 'sunk' | 'rise' | 'idle' | 'wind' | 'slam' | 'lie' | 'lift' | 'coil' | 'sweep' | 'cut'
/** x ข้าง (±1) ตำแหน่งตามแนวเรือ */
const SEATS: [number, number][] = [[-1, 9.5], [1, 9.5], [-1, -9.5], [1, -5], [-1, 0], [1, 2.8]]

class Tentacle {
  mesh: THREE.Mesh; cups: THREE.InstancedMesh; pts = Array.from({ length: N + 1 }, () => new THREE.Vector3()); base: THREE.Vector3; st: ArmSt = 'sunk'; t = 0; hp = 0; max = 1; yaw: number; home: number; keys = new Set<number>(); swing = -1; bash = -1; bar = 0; took = 0; flash = 0; hit = false; aim: AimTarget = { p: new THREE.Vector3(), r: .9 }; low = 0; up = -1; seed = Math.random() * 9; sweepA = 0; mat: THREE.MeshPhysicalMaterial
  private pos: Float32Array; private nor: Float32Array
  constructor(readonly side: number, z: number, cup: THREE.BufferGeometry) {
    this.base = V(side * 13.7, 0, z); this.home = this.yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2
    const n = (N + 1) * (M + 1), col: number[] = [], idx: number[] = [], a = new THREE.Color(0x8a2a5c), b = new THREE.Color(0xf0b0b8), c = new THREE.Color(), d = new THREE.Color(0x4a1840); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3)
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const q = Math.cos(j / M * 6.283), v = Math.sin(i * 1.7 + j * 2.3) * Math.sin(i * .9 - j) * .5 + .5; c.copy(a).lerp(d, v * .6).lerp(b, ss(-q, .25, .7)); col.push(c.r, c.g, c.b); if (i < N && j < M) { const k = i * (M + 1) + j; idx.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
    this.mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .28, clearcoat: .8, side: THREE.DoubleSide, emissive: 0, emissiveIntensity: 1 }); addRim(this.mat, 0xffa0d0, 2.6, .5); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true
    this.cups = new THREE.InstancedMesh(cup, new THREE.MeshStandardMaterial({ color: 0xffd8d0, roughness: .5 }), 44); this.cups.frustumCulled = false; this.mesh.visible = this.cups.visible = false
  }
  static r(s: number) { return .98 * Math.pow(1 - s, .8) + .1 }
  get out() { return V(Math.sin(this.yaw), 0, Math.cos(this.yaw)) }
  /** low 0 = ชูอยู่ 1 = นอนราบบนดาดฟ้า · up -1 = จมน้ำ 0 = โผล่เต็ม */
  shape(t: number) {
    const o = this.out, sx = o.z, sz = -o.x, lift = Math.min(0, this.up) * 18
    for (let i = 0; i <= N; i++) { const s = i / N, k = ss(this.low * 1.35 - (1 - s) * .35, 0, 1), w = Math.sin(t * 1.5 + s * 4.2 + this.seed)
      const ro = -Math.sin(s * 2.3) * 1.5 + s ** 3 * 4.2, ry = -5 + s * 15.5 - s ** 4 * 3.6, rs = w * s * 1.15, flat = Math.max(0, s - .3) / .7, dO = s < .3 ? ss(s, .12, .3) * .5 : .5 + flat * LEN, dy = s < .3 ? THREE.MathUtils.lerp(-5, 1.85, ss(s, 0, .3)) : Tentacle.r(s) * .72 + (1.85 - .7) * Math.exp(-flat * 9), ds = Math.sin(t * 5 + s * 9) * .12 * flat
      const a = ro + (dO - ro) * k, y = ry + (dy - ry) * k + lift, q = rs * (1 - k) + ds * k; this.pts[i].set(this.base.x + o.x * a + sx * q, y, this.base.z + o.z * a + sz * q) }
    const T = V(), S = V(sx, 0, sz), U = V(), p = V(), mtx = new THREE.Matrix4(), e = new THREE.Matrix4(); let c = 0
    for (let i = 0; i <= N; i++) { T.subVectors(this.pts[Math.min(N, i + 1)], this.pts[Math.max(0, i - 1)]).normalize(); S.set(sx, 0, sz).addScaledVector(T, -(sx * T.x + sz * T.z)).normalize(); U.crossVectors(T, S).normalize(); const s = i / N, r = Tentacle.r(s) * (i === N ? .05 : 1) * (1 + Math.sin(i * 1.3) * .03) // U ชี้หลังหนวด (ด้านบนตอนนอนราบ)
      if (U.y < 0 && this.low > .5) U.negate(); else if (this.low <= .5 && U.dot(o) > 0) U.negate()
      for (let j = 0; j <= M; j++) { const a = j / M * 6.283, ca = Math.cos(a), sa = Math.sin(a), k = (i * (M + 1) + j) * 3, nx = U.x * ca + S.x * sa, ny = U.y * ca + S.y * sa, nz = U.z * ca + S.z * sa, q = r * (ca < 0 ? .86 : 1); this.pos[k] = this.pts[i].x + nx * q; this.pos[k + 1] = this.pts[i].y + ny * q; this.pos[k + 2] = this.pts[i].z + nz * q; this.nor[k] = nx; this.nor[k + 1] = ny; this.nor[k + 2] = nz }
      if (i >= 8 && i < N - 0) for (const q of [-1, 1]) { p.copy(this.pts[i]).addScaledVector(U, -r * .78).addScaledVector(S, q * r * .36); mtx.makeBasis(S, U.clone().negate(), T); e.makeScale(r * .42, r * .42, r * .42); this.cups.setMatrixAt(c++, mtx.multiply(e).setPosition(p)) } }
    this.cups.count = c; this.cups.instanceMatrix.needsUpdate = true; const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
  }
  /** จุดบนหนวดที่ใกล้ p ที่สุดและตีถึง คืนระยะจากผิว */
  gap(p: THREE.Vector3, top = 2.3) { let best = 1e9, bi = 0; for (let i = 6; i <= N; i++) { const q = this.pts[i]; if (q.y > top || q.y < -1.4) continue; const d = Math.hypot(q.x - p.x, q.z - p.z) - Tentacle.r(i / N); if (d < best) { best = d; bi = i } } return { d: best, i: bi } }
}

function headModel() {
  const root = new THREE.Group(), tilt = new THREE.Group(), b = new Bits(), eye = new Bits(), jaw = new THREE.Group(), jb = new Bits(); root.add(tilt); const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, clearcoat: .7, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0 }); addRim(skin, 0xffa0d0, 2.6, .5)
  // หัวถุงเอนไปข้างหลัง ผิวตะปุ่มตะป่ำ (หันไปทาง +z)
  { const g = new THREE.SphereGeometry(1, 72, 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = Math.max(0, y), n = Math.sin(x * 11 + z * 4) * Math.sin(y * 10) * Math.sin(z * 9 + 1) * .05 * (z < .5 ? 1 : .3), rid = Math.exp(-((x / .16) ** 2)) * .07 * up, W = 3.15 * (1 - up * up * .34) * (1 + n), pinch = 1 - Math.exp(-(((y + .22) / .2) ** 2)) * .1; p.setXYZ(i, x * W * pinch, y * (y > 0 ? 6.2 : 2.5) * (1 + n) + 3 + rid * 6, z * W * pinch * .95 - up ** 1.4 * 3.1) } g.computeVertexNormals(); b.add(g, 0x8a2a5c) }
  const spot = (x: number, y: number, z: number, r: number, c: number) => b.add(new THREE.SphereGeometry(r, 12, 9).scale(1, 1, .5), c, [x, y, z], [-.5, x * .4, 0]); for (let i = 0; i < 26; i++) { const a = i * 2.4, h = .12 + (i / 26) * .72, W = 3.1 * (1 - h * h * .34) * Math.sqrt(1 - h * h); if (Math.cos(a) > .75) continue; spot(Math.sin(a) * W, 3 + h * 6.2, Math.cos(a) * W * .95 - h ** 1.4 * 3.1, .14 + (i % 4) * .08, i % 3 ? 0x5a1c48 : 0xd86a88) }
  for (const s of [-1, 1]) { b.add(new THREE.SphereGeometry(.98, 28, 20), 0x6a2050, [s * 1.62, 3.05, 1.85]).add(new THREE.SphereGeometry(1.04, 28, 12, 0, 6.283, 0, 1.02), 0x551a44, [s * 1.62, 3.1, 1.88], [.95, 0, s * -.42]); eye.add(new THREE.SphereGeometry(.76, 28, 20), 0xffc848, [s * 1.7, 3, 2.22]).add(new THREE.TorusGeometry(.4, .07, 8, 28).scale(1, .8, 1), 0xff7a2a, [s * 1.78, 2.98, 2.89], [0, s * .1, 0]).add(new THREE.SphereGeometry(.5, 20, 14).scale(1, .3, .5), 0x100410, [s * 1.78, 2.98, 2.78]).add(new THREE.SphereGeometry(.1, 10, 8), 0xffffff, [s * 1.6, 3.2, 2.96]) }
  b.add(new THREE.TorusGeometry(1.15, .46, 14, 34).scale(1, .8, 1), 0x6a2050, [0, .95, 2.15]).add(new THREE.SphereGeometry(.98, 24, 16).scale(1, .82, .4), 0x18060e, [0, .95, 2.1]); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; b.add(new THREE.ConeGeometry(.1, .42, 7), 0xf4e8d0, [Math.sin(a) * .92, .95 + Math.cos(a) * .72, 2.45], [1.9, 0, -a], ) } b.add(new THREE.ConeGeometry(.52, 1.3, 14).scale(1, 1, .8), 0x3a2a24, [0, 1.42, 2.5], [2.25, 0, 0]); jb.add(new THREE.ConeGeometry(.46, 1, 14).scale(1, 1, .7), 0x4a362c, [0, 0, .35], [1.15, 0, 0]); jaw.position.set(0, .55, 2.25); jaw.add(jb.mesh(skin))
  // หนวดสั้นรอบปาก
  const fringe: THREE.Group[] = []; for (let i = 0; i < 9; i++) { const s = (i - 4) / 4, g = new THREE.Group(), L = 3.6 - Math.abs(s) * .5, c = new THREE.CatmullRomCurve3([V(0, 0, 0), V(s * .5, -.75, 1), V(s * 1.1, -1.15, L * .62), V(s * 1.5, -.8, L), V(s * 1.6, -.25, L * .92)]), t = new THREE.TubeGeometry(c, 26, 1, 11), p = t.attributes.position, q = V(), u = V(); for (let j = 0; j < p.count; j++) { const k = Math.floor(j / 12) / 26; c.getPointAt(k, q); u.fromBufferAttribute(p, j).sub(q).multiplyScalar(.44 * (1 - k) ** .8 + .06).add(q); p.setXYZ(j, u.x, u.y, u.z) } t.computeVertexNormals(); g.position.set(s * 2.15, .75, 1.6 - Math.abs(s) * .5); g.rotation.y = s * .55; g.add(new Bits().add(t, i % 2 ? 0x9a3466 : 0x7a2454).mesh(skin)); tilt.add(g); fringe.push(g) }
  const eyes = eye.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, emissive: 0xffa030, emissiveIntensity: .55 })); eyes.castShadow = false; tilt.add(b.mesh(skin), eyes, jaw); return { root, tilt, jaw, fringe, skin }
}

export class Kraken {
  root = new THREE.Group(); hp = KRAKEN.hp; maxHp = KRAKEN.hp; name = KRAKEN.name; tint = KRAKEN.tint; active = false; dead = false; rage = 0; /** ในฉากเล่าเรื่อง */ frozen = false; round = 0; onDefeat: () => void = () => {}; pos = V(0, 0, 21.4); /** หัวเกยขึ้นมาแล้ว ตีได้ */ open = false
  arms: Tentacle[]; private head = headModel(); private aim: AimTarget = { p: V(0, 0, 20.6), r: 2.7 }; private co?: Co; private wait = 0; private dt = 0; private t = 0; private flash = 0; private keys = new Set<number>(); private swing = -1; private bash = -1; private at = { z: 40, y: -9, lean: .1, jaw: 0 }; private fan: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private sheets: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>[]; private marks: ReturnType<ElementFx['mark']>[] = []; private bar = 0
  constructor(private hero: Player, private stage: Stage, private fx: ElementFx, private orbs: Orbs) {
    const cup = new THREE.TorusGeometry(.62, .3, 7, 14).rotateX(Math.PI / 2); this.arms = SEATS.map(([s, z]) => new Tentacle(s, z, cup)); for (const a of this.arms) this.root.add(a.mesh, a.cups); this.head.root.rotation.y = Math.PI; this.root.add(this.head.root)
    this.fan = new THREE.Mesh(new THREE.CircleGeometry(LEN + 1, 40, -.95, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })); this.fan.position.y = .14; this.fan.visible = false; this.root.add(this.fan)
    const g = new THREE.PlaneGeometry(1, 1, 12, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = (p.getY(i) + .5) * 2.6; p.setXYZ(i, p.getX(i), Math.sin(a) * 4.4, (1 - Math.cos(a)) * 2 - 2.4) } g.computeVertexNormals(); this.sheets = [0, 1].map(() => { const o = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x3a90a8, roughness: .08, clearcoat: 1, transparent: true, opacity: .82, side: THREE.DoubleSide, emissive: 0x1a4a60, emissiveIntensity: .7 })); o.rotation.y = Math.PI; o.visible = false; this.root.add(o); return o }); this.reset()
  }
  get focus() { return V(0, 2.4, 20.4) } get hitR() { return 2.7 } get left() { return this.arms.filter(a => a.hp > 0).length }
  reset() { this.hp = this.maxHp; this.active = this.open = false; this.rage = this.round = 0; this.co = undefined; this.wait = 0; this.clean(); this.at = { z: 40, y: -9, lean: .1, jaw: 0 }; for (const a of this.arms) { a.st = 'sunk'; a.hp = 0; a.up = -1; a.low = 0; a.bar = 0; a.yaw = a.home } this.root.visible = !this.dead }
  private clean() { for (const m of this.marks) this.fx.drop(m); this.marks = []; this.fan.visible = false; for (const s of this.sheets) s.visible = false }
  warm(v: boolean) { this.fan.visible = v; for (const s of this.sheets) s.visible = v; for (const a of this.arms) { a.mesh.visible = a.cups.visible = v; if (v) a.shape(0) } if (!v) this.reset() }
  /** ในฉากเปิดตัว: หนวดโผล่ครบ หัวมองจากหลังหัวเรือ */
  peek(k: number) { this.at.z = 33 - k * 3; this.at.y = -9 + k * 9.5; this.at.jaw = k > .75 ? .8 : .1; this.arms.forEach((a, i) => { a.hp = 1; a.st = 'idle'; a.up = Math.min(0, k * 1.6 - 1.05 - i * .06) }) }
  start() { this.active = true; this.co = this.brain(); this.wait = 0 }
  targets(): AimTarget[] { if (this.dead || !this.active) return []; const l = this.arms.filter(a => a.hp > 0 && a.st !== 'sunk' && a.st !== 'rise').map(a => a.aim); if (this.open) l.push(this.aim); return l }
  nearest(max: number) { const h = this.hero.root.position; let b: { pos: THREE.Vector3; focus: THREE.Vector3; hitR: number } | undefined, d = max; if (this.open) return { pos: this.aim.p, focus: this.focus, hitR: this.hitR }; for (const a of this.arms) { if (a.hp <= 0 || a.st === 'sunk' || a.st === 'rise') continue; const q = Math.hypot(a.aim.p.x - h.x, a.aim.p.z - h.z) - (a.st === 'lie' ? 4 : 0); if (q < d) { d = q; b = { pos: a.aim.p, focus: a.aim.p.clone().setY(1.2), hitR: .9 } } } return b }
  bars(): FoeBar[] { return this.arms.filter(a => a.hp > 0 && a.st !== 'sunk').map(a => ({ at: a.st === 'lie' || a.st === 'slam' ? a.aim.p.clone().setY(2) : a.base.clone().setY(3.4).addScaledVector(a.out, 1.4), hp: a.hp / a.max, dmg: a.bar > 0 ? a.took : 0, big: true, fade: 1 })) }
  private hurtArm(a: Tentacle, n: number, at: THREE.Vector3) {
    const dmg = Math.round(n * (a.st === 'lie' ? 1.35 : .6)); a.hp -= dmg; a.flash = 1; if (a.bar <= 0) a.took = 0; a.took += dmg; a.bar = 1.4; this.stage.sfx('squelch', at, 1, .7); impact.flash(at.clone().setY(1.2), a.st === 'lie' ? 2.8 : 1.6, 0xffd0e0); skillFx.motes(at.clone().setY(1.1), 12, INK, 5, .3, .7, -.6)
    if (a.hp <= 0) { a.hp = 0; a.st = 'cut'; a.t = 0; a.bar = 0; this.stage.sfx('splat', at, 1.1, .6); this.stage.sfx('roar', at, .5, 1.5); this.stage.shake(.4); skillFx.slam(at, 3, INK, .8); for (let i = 8; i < N; i += 3) skillFx.motes(a.pts[i].clone(), 10, INK, 5, .4, 1, -.8) }
  }
  private hurtHead(n: number) { if (!this.open || this.hp <= 0) return; this.hp = Math.max(0, this.hp - n); this.flash = 1; const h = this.hero.root.position, at = V(THREE.MathUtils.clamp(h.x, -2.2, 2.2), 1.6, 18.6); this.stage.sfx('bump', at, 1, .6); impact.flash(at, n >= 70 ? 3.8 : 2.6, 0xffe0f0); skillFx.motes(at, 12, INK, 6, .4, .7, -.5); if (this.hp <= 0) { this.open = false; this.clean(); this.co = this.death(); this.wait = 0 } }
  smite(at: THREE.Vector3, r: number, dmg: number, key: number) { if (!this.active) return 0; let n = 0; for (const a of this.arms) { if (a.hp <= 0 || a.st === 'sunk' || a.st === 'rise' || a.keys.has(key)) continue; const g = a.gap(at, 2.6); if (g.d > r) continue; a.keys.add(key); this.hurtArm(a, dmg, a.pts[g.i]); n++ } if (this.open && !this.keys.has(key) && Math.hypot(at.x - this.aim.p.x, at.z - this.aim.p.z) - this.aim.r < r) { this.keys.add(key); this.hurtHead(dmg); n++ } return n }
  private melee() {
    const h = this.hero, p = h.root.position; if (!h.swinging && !h.bashing) return; let hit = false; const reach = (dx: number, dz: number, gap: number) => h.bashing ? gap < 1.1 : gap < h.reach && (Math.abs(wrap(Math.atan2(dx, dz) - h.facing)) < h.arc || gap < .5), n = h.bashing ? h.dash.dmg : h.swingDamage
    for (const a of this.arms) { if (a.hp <= 0 || a.st === 'sunk' || a.st === 'rise' || (h.bashing ? a.bash === h.bashId : a.swing === h.swingId)) continue; const g = a.gap(p), q = a.pts[g.i]; if (!reach(q.x - p.x, q.z - p.z, g.d)) continue; if (h.bashing) { a.bash = h.bashId; h.bashHit() } else a.swing = h.swingId; hit = true; this.hurtArm(a, n, q) }
    if (this.open && (h.bashing ? this.bash !== h.bashId : this.swing !== h.swingId)) { const dx = this.aim.p.x - p.x, dz = this.aim.p.z - p.z, d = Math.hypot(dx, dz) - this.aim.r; if (reach(dx, dz, d)) { if (h.bashing) { this.bash = h.bashId; h.bashHit() } else this.swing = h.swingId; hit = true; this.hurtHead(n) } }
    if (hit) this.stage.hit()
  }
  // ---------- จังหวะ ----------
  private *over(dur: number, fn: (k: number) => void = () => {}): Co { let t = 0; while (t < dur) { t = Math.min(dur, t + this.dt); fn(t / dur); yield 0 } }
  private *move(z: number, y: number, lean: number, dur: number): Co { const a = { ...this.at }; yield* this.over(dur, k => { const q = k * k * (3 - 2 * k); this.at.z = a.z + (z - a.z) * q; this.at.y = a.y + (y - a.y) * q; this.at.lean = a.lean + (lean - a.lean) * q }) }
  private *brain(): Co {
    while (true) {
      const R = this.round; this.rage = R / 2; this.stage.sfx('roar', this.pos, 1, .7); this.stage.shake(.6); this.arms.forEach((a, i) => { if (i < KRAKEN.arms[R]) { a.hp = a.max = KRAKEN.armHp[R]; a.st = 'rise'; a.t = -i * .18; a.yaw = a.home; a.low = 0; a.up = -1; a.keys.clear() } }); this.head.root.visible = true; yield* this.move(32, -4, .1, 1.8); let last = ''
      while (this.left) { if (this.hero.dead) { yield .4; continue } const L: [string, number][] = [['slam', 5], ['ink', 1.6], ['sweep', 2.2], ['wave', R ? 1.5 : 0]], list = L.filter(m => m[0] !== last || m[0] === 'slam'); let r = Math.random() * list.reduce((n, m) => n + m[1], 0), m = 'slam'; for (const [k, w] of list) if ((r -= w) <= 0) { m = k; break } last = m; yield* m === 'slam' ? this.slams(1 + Math.floor(Math.random() * (1 + R * .8))) : m === 'ink' ? this.ink(7 + R * 3) : m === 'sweep' ? this.sweep() : this.wave(); yield .55 - R * .12 }
      // หนวดหมด: หัวเสียหลักเกยขึ้นหัวเรือ
      yield* this.over(.9); this.stage.sfx('roar', this.pos, 1, .9); this.stage.shake(.5); yield* this.move(27, 3, -.25, .8); yield* this.move(22.6, -.6, .3, .45); this.stage.sfx('slam', this.pos, 1.2, .6); this.stage.shake(.9); impact.dust(V(0, 0, 18), 40, 9, 1, 0xa8d8e0); this.fx.ring(V(0, 0, 18), 7, 'ice', .6); this.open = true; this.keys.clear(); const floor = this.maxHp * (2 - R) / 3, end = this.t + KRAKEN.up; yield* this.over(4.2, k => { this.at.lean = .3 + Math.sin(k * 14) * .04; this.at.jaw = .3 }); yield* this.move(23, 0, .06, .5); let n = 0
      while (this.t < end && (R === 2 || this.hp > floor)) { if (this.hero.dead) { yield .4; continue } const near = this.hero.root.position.z > 10; if (n++ % 3 === 2 && R) yield* this.wave(); else if (near && Math.random() < .65) yield* this.bite(); else yield* this.spew(); yield* this.over(1.15 - R * .15) }
      this.open = false; this.clean(); this.stage.sfx('roar', this.pos, .8, 1.1); yield* this.move(27, 1.5, -.3, .5); yield* this.move(33, -9, .2, .8); impact.dust(V(0, 0, 19), 30, 9, 1, 0xa8d8e0); if (this.hp <= floor && R < 2) this.round++; yield .8
    }
  }
  private ready() { return this.arms.filter(a => a.hp > 0 && a.st === 'idle') }
  /** ฟาดหนวดลงมา n เส้นพร้อมกัน แล้วหนวดจะนอนอยู่บนดาดฟ้าให้ตัด */
  private *slams(n: number): Co {
    const h = this.hero.root.position, l = this.ready().sort((a, b) => a.base.distanceTo(h) - b.base.distanceTo(h) + (Math.random() - .5) * 9).slice(0, n); if (!l.length) { yield .3; return } this.stage.sfx('tell', h, .8, .8)
    const m = l.map(a => { a.st = 'wind'; a.t = 0; a.hit = false; const k = this.fx.mark(a.base, 2.7, 1.1, undefined, LEN, a.yaw); this.marks.push(k); return k }); yield* this.over(1.05 - this.round * .1, k => l.forEach((a, i) => { if (a.hp <= 0) { m[i].m.visible = false; return } if (k < .7) { const d = wrap(Math.atan2(h.x - a.base.x, h.z - a.base.z) - a.home); a.yaw += wrap(a.home + THREE.MathUtils.clamp(d, -.95, .95) - a.yaw) * Math.min(1, 7 * this.dt) } m[i].m.position.set(a.base.x + a.out.x * (LEN / 2 + 1.3), .15, a.base.z + a.out.z * (LEN / 2 + 1.3)); m[i].m.rotation.z = a.yaw }))
    for (const k of m) this.fx.drop(k); for (const a of l) if (a.hp > 0) { a.st = 'slam'; a.t = 0 } this.stage.sfx('swing', h, 1, .4); yield .5
  }
  /** กวาดเรี่ยพื้น: กระโดดข้ามหรือออกไปนอกรัศมี */
  private *sweep(): Co { const a = this.ready()[Math.floor(Math.random() * this.ready().length)]; if (!a) { yield .3; return } const dir = Math.random() < .5 ? 1 : -1; a.st = 'coil'; a.t = 0; a.hit = false; a.sweepA = dir; this.fan.visible = true; this.fan.position.set(a.base.x, .14, a.base.z); this.fan.rotation.y = a.home - Math.PI / 2; this.stage.sfx('tell', a.base, .9, .7); this.stage.sfx('chargeUp', a.base, .7, .7); yield* this.over(1.15 - this.round * .1, k => { this.fan.material.opacity = .14 + k * .26; a.yaw += wrap(a.home - dir * 1.02 - a.yaw) * Math.min(1, 5 * this.dt); if (a.hp <= 0) this.fan.visible = false }); this.fan.visible = false; if (a.hp <= 0) return; a.st = 'sweep'; a.t = 0; this.stage.sfx('swing', a.base, 1, .35); yield 1 }
  /** พ่นหมึกขึ้นฟ้า ตกลงมาทั่วดาดฟ้า */
  private *ink(n: number): Co { this.stage.sfx('spit', V(0, 0, 18), 1, .6); this.at.jaw = .8; skillFx.motes(V(0, 3, 20), 40, INK, 9, 1, 1.4, 2); yield .4; for (let i = 0; i < n; i++) { const h = this.hero.root.position, at = i % 3 ? V((Math.random() * 2 - 1) * (DECK.w - 1), 0, -16 + Math.random() * 32) : V(h.x, 0, h.z); this.marks.push(this.fx.mark(at, 2, 1.1, () => { skillFx.pulse(at, 2.2, INK); impact.dust(at, 8, 5, .8, 0x4a2a5a); skillFx.motes(at.clone().setY(.5), 34, INK, 7, .4, .8, -.4); this.stage.sfx('splat', at, .7, .8); this.fx.strike(at, 2, KRAKEN.ink, 6) })); yield .16 } yield .8 }
  /** คลื่นยักษ์ซัดทั้งดาดฟ้า เหลือช่องปลอดภัยแถบเดียว */
  private *wave(): Co {
    const W = DECK.w + .5, G = 2.6 - this.round * .2, gx = THREE.MathUtils.clamp(this.hero.root.position.x + (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 5), -W + G, W - G), seg = [[-W, gx - G], [gx + G, W]] as const; this.stage.sfx('rumble', V(0, 0, 10), 1, .7); this.stage.sfx('swell', V(0, 0, 10), 1, .5)
    const T = 1.75 - this.round * .1; seg.forEach(([a, b]) => { if (b - a > .3) this.marks.push(this.fx.mark(V((a + b) / 2, 0, 0), b - a, T, undefined, 40, 0)) }); yield* this.over(T - .3, () => { this.stage.shake(.04) }); let hit = false, was = 26; this.stage.sfx('boom', V(0, 0, 10), 1, .5)
    yield* this.over(.85, k => { const z = 26 - k * 50, h = this.hero.root.position; this.sheets.forEach((s, i) => { const [a, b] = seg[i]; s.visible = b - a > .3 && k < 1; s.position.set((a + b) / 2, -.4 - Math.max(0, k - .8) * 14, z); s.scale.set(Math.max(.1, b - a), 1, 1); if (Math.random() < .8) impact.dust(V(a + Math.random() * (b - a), .4, z), 3, 5, .9, 0xc8eef4) }); if (!hit && h.z < was + 1 && h.z > z - 1.4 && (h.x < gx - G + .15 || h.x > gx + G - .15) && this.hero.hurt(KRAKEN.wave, V(h.x, 0, h.z + 2), 15)) { hit = true; this.stage.shake(.5) } was = z }); for (const s of this.sheets) s.visible = false; yield .3
  }
  private *bite(): Co { const h = this.hero.root.position, x = THREE.MathUtils.clamp(h.x, -4, 4), at = V(x, 0, 15.4), m = this.fx.mark(at, 4.3, 1.2); this.marks.push(m); this.stage.sfx('tell', at, .9, .7); this.stage.sfx('inflate', at, .8, .7); yield* this.over(.95, k => { this.at.lean = .06 - k * .42; this.at.jaw = k; this.pos.x = x * .4 * k }); this.fx.drop(m); yield* this.over(.16, k => { this.at.lean = -.36 + k * .98; this.at.z = 23 - k * 1.6; this.at.jaw = 1 - k * .9 }); this.stage.sfx('slam', at, 1.1, .7); this.stage.sfx('block', at, .8, .5); this.stage.shake(.6); skillFx.slam(at, 4.3, INK, 1); this.fx.strike(at, 4.3, KRAKEN.bite, 13); yield* this.over(1.3); const px = this.pos.x; yield* this.over(.5, k => { this.at.lean = .62 - k * .56; this.at.z = 21.4 + k * 1.6; this.pos.x = px * (1 - k) }) }
  /** พ่นหมึกเป็นพัดสามระลอก สลับช่อง */
  private *spew(): Co { yield* this.over(.7, k => { this.at.jaw = k; this.at.lean = .06 - k * .2 }); for (let j = 0; j < 3; j++) { this.stage.sfx('spit', V(0, 0, 17), 1, .7); const h = this.hero.root.position, aim = Math.atan2(h.x, h.z - 17.5); for (let i = -4; i <= 4; i++) this.orbs.fire(V(Math.sin(aim) * 1, 1.4, 17.5), aim + (i + (j % 2) * .5) * .24, 10.5, 19, .1, false, 3.2); this.at.lean = .12; yield* this.over(.5, k => { this.at.lean = .12 - k * .26 }) } yield* this.move(23, 0, .06, .3) }
  private *death(): Co { this.active = false; for (const a of this.arms) if (a.hp > 0) { a.hp = 0; a.st = 'cut'; a.t = 0 } this.orbs.clear(); this.stage.sfx('bossDie', V(0, 0, 18), 1.2, .7); yield* this.over(2.6, k => { this.at.lean = .1 + Math.sin(k * 34) * .12 * (1 - k) - k * .3; this.at.jaw = .8; this.pos.x = Math.sin(k * 47) * .2; if (Math.random() < .5) { skillFx.motes(V((Math.random() - .5) * 5, 1 + Math.random() * 5, 20), 14, INK, 7, .6, 1.2, .6); this.stage.sfx('squelch', V(0, 0, 18), .6, .6) } this.stage.shake(.06) }); skillFx.slam(V(0, 0, 18), 9, 0xffd0f0, 1.4); this.stage.sfx('boom', V(0, 0, 18), 1.2, .6); this.stage.shake(1); yield* this.move(33, -16, -.5, 1.5); this.dead = true; this.root.visible = false; this.onDefeat() }
  update(dt: number) {
    if (this.dead) return; this.dt = dt; this.t += dt; const h = this.hero, hp = h.root.position; if (!this.frozen && this.co) { this.wait -= dt; while (this.co && this.wait <= 0) { const r = this.co.next(); if (r.done) { this.co = undefined; break } if (r.value <= 0) { this.wait = 0; break } this.wait = r.value } } if (this.dead) return; if (this.active) this.melee()
    for (const a of this.arms) {
      a.t += dt; a.bar -= dt; a.flash = Math.max(0, a.flash - dt * 6); const to = (v: number, r: number) => { a.low += (v - a.low) * Math.min(1, r * dt) }, home = () => { a.yaw += wrap(a.home - a.yaw) * Math.min(1, 2 * dt) }
      if (a.st === 'rise') { if (a.t > 0) { a.up = Math.min(0, a.up + dt * 1.15); if (a.up > -.7 && a.up < -.3 && Math.random() < .5) impact.dust(V(a.base.x - a.side, .5, a.base.z), 4, 5, .8, 0xc8eef4); if (a.up >= 0) { a.st = 'idle'; a.t = 0 } } }
      else if (a.st === 'idle') { to(0, 4); home() }
      else if (a.st === 'wind') { to(-.16, 6) } // ชูขึ้นเอนหลัง
      else if (a.st === 'slam') { a.low = Math.min(1, Math.max(0, a.low) + dt / .17); if (a.low >= 1) { a.st = 'lie'; a.t = 0; this.stage.sfx('slam', V(hp.x, 0, hp.z), .9, .7); this.stage.shake(.45); for (let i = 1; i < 8; i++) { const q = V(a.base.x + a.out.x * (i * 2 + 1), 0, a.base.z + a.out.z * (i * 2 + 1)); impact.dust(q, 6, 5, .7, 0xb8d8e0) } if (a.gap(hp).d < .75 && hp.y < 1.6) h.hurt(KRAKEN.slam, V(a.pts[a.gap(hp).i].x, 0, a.pts[a.gap(hp).i].z), 10) } }
      else if (a.st === 'lie') { to(1, 20); if (a.t > 2.5 - this.round * .25) { a.st = 'lift'; a.t = 0 } }
      else if (a.st === 'lift') { to(0, 3); if (a.t > .9) { a.st = 'idle'; a.t = 0 } }
      else if (a.st === 'coil') to(.97, 5)
      else if (a.st === 'sweep') { a.low = 1; const k = Math.min(1, a.t / .85), e = k * k * (3 - 2 * k); a.yaw = a.home + a.sweepA * (-1.02 + e * 2.04); if (Math.random() < .7) { const i = 14 + Math.floor(Math.random() * 14); impact.dust(V(a.pts[i].x, .2, a.pts[i].z), 2, 3, .5, 0xb8d8e0) } if (!a.hit && hp.y < .85 && a.gap(hp).d < .45 && h.hurt(KRAKEN.sweep, V(a.pts[a.gap(hp).i].x, 0, a.pts[a.gap(hp).i].z), 11)) { a.hit = true; this.stage.shake(.3) } if (k >= 1) { a.st = 'lie'; a.t = .8 } }
      else if (a.st === 'cut') { to(.35 + Math.sin(a.t * 22) * .25, 8); a.up = Math.max(-1, a.up - dt * (a.t > .45 ? 1.3 : .1)); if (a.up <= -1) a.st = 'sunk' }
      const on = a.st !== 'sunk'; a.mesh.visible = a.cups.visible = on; if (!on) continue; a.shape(this.t); a.mat.emissive.setRGB(a.flash * .7 + (a.st === 'wind' || a.st === 'coil' ? .22 + Math.sin(this.t * 24) * .1 : 0), a.flash * .4, a.flash * .5)
      if (a.st === 'lie') { const g = a.gap(hp); a.aim.p.set(a.pts[g.i].x, 0, a.pts[g.i].z) } else a.aim.p.set(a.side * 12.4, 0, a.base.z)
      // หนวดนอนขวางอยู่: เดินทะลุไม่ได้
      if (a.st === 'lie' && hp.y < 1.2 && !h.dead) { const g = a.gap(hp); if (g.d < .4) { const q = a.pts[g.i], dx = hp.x - q.x, dz = hp.z - q.z, d = Math.hypot(dx, dz) || 1; hp.x += dx / d * (.4 - g.d) * Math.min(1, 12 * dt); hp.z += dz / d * (.4 - g.d) * Math.min(1, 12 * dt); collide(hp, .4, this.stage.col) } }
    }
    const H = this.head; this.flash = Math.max(0, this.flash - dt * 6); H.skin.emissiveIntensity = this.flash * .5; H.root.position.set(this.pos.x, this.at.y + Math.sin(this.t * 1.1) * .15, this.at.z); H.tilt.rotation.x = this.at.lean + Math.sin(this.t * .9) * .02; H.tilt.scale.set(1 + Math.sin(this.t * 2.1) * .012, 1 + Math.sin(this.t * 2.1 + 1.5) * .015, 1); H.jaw.rotation.x = this.at.jaw * .7; if (!this.open) this.at.jaw *= Math.pow(.2, dt); H.fringe.forEach((f, i) => { f.rotation.x = Math.sin(this.t * 1.8 + i * 1.3) * .1; f.rotation.z = Math.cos(this.t * 1.3 + i) * .08 })
  }
  /** ทดสอบ: ข้ามไปช่วงหัวเกย */
  expose() { for (const a of this.arms) if (a.hp > 0) this.hurtArm(a, 1e5, a.base) }
}
