// ตัวละครอื่นนอกจากผู้เล่น: ใช้โครงกระดูกกับท่าทางของอัศวิน (KayKit CC0) แล้วเปลี่ยนสี หัว ผม และเสื้อผ้า
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { spiritMat } from './fx.ts'
import { Cape, HeroSkin, ornaments, type Dress } from './outfit.ts'
import { WEAPON_MESHES } from './weapons.ts'

export type Hair = 'princess' | 'bun' | 'short' | 'bald' | 'child' | 'goddess'
export interface Look {
  dress: Dress; scale: number
  /** หัวแบบคน (ไม่ใส่ = ใช้หมวกเหล็กของอัศวิน) */
  face?: { skin: number; hair: number; style: Hair; beard?: boolean; eye?: number }
  /** ชุดกระโปรง: สีตัวเสื้อ กระโปรง ขอบ และความยาว (1 = คลุมเท้า) */
  gown?: { top: number; skirt: number; trim: number; len: number }
  apron?: number; crown?: boolean
  show?: string[]; cape?: boolean; deco?: boolean
  /** ร่างแสงโปร่งใส */
  spirit?: number
}
const M = (color: number, rough = .8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, envMapIntensity: .7 })
const ball = (m: THREE.Material, p: number[], s: number[], r: number[] = [0, 0, 0]) => { const o = new THREE.Mesh(BALL, m); o.position.set(p[0], p[1], p[2]); o.scale.set(s[0], s[1], s[2]); o.rotation.set(r[0], r[1], r[2]); return o }
const BALL = new THREE.SphereGeometry(1, 24, 18)

/** หัวกลมตาโต วางในพิกัดกระดูกหัว (คางอยู่ที่ 0) */
function headOf(f: NonNullable<Look['face']>, crown: boolean) {
  const g = new THREE.Group(), skin = M(f.skin, .7), hair = M(f.hair, .55), black = M(f.eye ?? 0x2a1a24, .25), white = new THREE.MeshBasicMaterial({ color: 0xffffff }), blush = new THREE.MeshBasicMaterial({ color: 0xff7a88, transparent: true, opacity: .4, depthWrite: false })
  g.add(ball(skin, [0, .47, 0], [.49, .47, .46]), ball(skin, [-.48, .4, .02], [.07, .1, .07]), ball(skin, [.48, .4, .02], [.07, .1, .07]), ball(skin, [0, .33, .46], [.035, .03, .03]))
  for (const s of [-1, 1]) {
    g.add(ball(black, [s * .175, .42, .418], [.062, .098, .035], [0, s * .36, 0]), ball(white, [s * .175 + .022, .462, .452], [.02, .028, .012]), ball(blush, [s * .3, .29, .37], [.075, .042, .02], [0, s * .7, 0]))
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(.014, .085, 4, 8), hair); b.position.set(s * .18, .585, .43); b.name = s < 0 ? 'browL' : 'browR'; b.rotation.set(-.2, s * .38, Math.PI / 2 - s * .12); g.add(b)
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.055, .011, 8, 16, Math.PI), M(0x9c3a44)); mouth.position.set(0, .255, .425); mouth.name = 'mouth'; mouth.rotation.set(.32, 0, Math.PI); g.add(mouth)
  const cap = (cut: number, k = 1.08) => { // ผมคลุมกะโหลก เว้นช่องหน้า
    const geo = new THREE.SphereGeometry(1, 40, 28).toNonIndexed(), p = geo.attributes.position, keep: number[] = []
    for (let i = 0; i < p.count; i += 3) { let y = 0, z = 0; for (let j = 0; j < 3; j++) { y += p.getY(i + j) / 3; z += p.getZ(i + j) / 3 } if (z > .12 ? y > cut + (1 - z) * -.35 : y > -.42) for (let j = 0; j < 3; j++) keep.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j)) }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(keep, 3)); const h = new THREE.Mesh(o, hair); h.position.y = .48; h.scale.set(.49 * k, .48 * k, .47 * k); return h
  }
  const st = f.style
  if (st !== 'bald') g.add(cap(st === 'short' ? .55 : .5))
  if (st === 'bald') g.add(ball(hair, [-.44, .42, -.12], [.1, .17, .2]), ball(hair, [.44, .42, -.12], [.1, .17, .2]), ball(hair, [0, .34, -.4], [.33, .17, .12]))
  if (st === 'princess' || st === 'goddess') {
    for (const [x, y, r, l] of [[-.3, .74, .75, .23], [-.12, .8, .35, .2], [.1, .8, -.3, .21], [.3, .73, -.75, .23]]) g.add(ball(hair, [x, y, .36], [.09, l, .07], [-.45, 0, r]))
    for (const s of [-1, 1]) g.add(ball(hair, [s * .46, .22, .16], [.085, .34, .1], [0, 0, s * .06]), ball(hair, [s * .43, -.1, .15], [.06, .2, .07], [0, 0, s * -.14]))
    const L = st === 'goddess' ? 1.5 : 1; for (const [x, z, w, l] of [[0, -.42, .3, .62], [-.25, -.34, .2, .55], [.25, -.34, .2, .55], [-.12, -.5, .16, .72], [.13, -.5, .16, .7]]) g.add(ball(hair, [x, .3 - l * .45 * L, z], [w, l * L, .13], [.08, 0, x * .25]))
  }
  if (st === 'bun') { g.add(ball(hair, [0, 1.02, -.12], [.19, .17, .19])); for (const s of [-1, 1]) g.add(ball(hair, [s * .2, .78, .34], [.2, .09, .08], [-.4, 0, s * -.5])) }
  if (st === 'child') for (let i = 0; i < 7; i++) { const a = -1.2 + i * .4; g.add(ball(hair, [Math.sin(a) * .34, .84 + (i % 2) * .05, .24 - Math.abs(a) * .1], [.1, .17, .09], [-.7, 0, -a * .8])) }
  if (st === 'short') for (const [x, r] of [[-.22, .9], [0, .5], [.2, .2]]) g.add(ball(hair, [x, .83, .3], [.15, .1, .1], [-.3, 0, r]))
  if (f.beard) { const w = M(0xe8e4dc); g.add(ball(w, [0, .13, .36], [.24, .2, .13]), ball(w, [-.09, .285, .455], [.1, .04, .04], [0, 0, .35]), ball(w, [.09, .285, .455], [.1, .04, .04], [0, 0, -.35])) }
  if (crown) {
    const gold = M(0xffcf5a, .25, 1), gem = new THREE.MeshPhysicalMaterial({ color: 0x4ab8ff, roughness: .1, clearcoat: 1, emissive: 0x1a5aa0 }), c = new THREE.Group(); c.position.set(0, .93, .06); c.rotation.x = -.12
    const band = new THREE.Mesh(new THREE.TorusGeometry(.25, .022, 8, 36), gold); band.rotation.x = Math.PI / 2; c.add(band)
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .42, h = .2 - Math.abs(i - 3) * .035, t = new THREE.Mesh(new THREE.ConeGeometry(.035, h, 6), gold); t.position.set(Math.sin(a) * .25, h / 2, Math.cos(a) * .25); c.add(t) }
    const j = new THREE.Mesh(new THREE.OctahedronGeometry(.045), gem); j.position.set(0, .04, .27); c.add(j); g.add(c)
  }
  return g
}
const lathe = (pts: number[][], m: THREE.Material, fold = 0) => {
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 56), p = g.attributes.position
  if (fold) for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 11) * fold * THREE.MathUtils.clamp(.4 - p.getY(i), 0, 1); p.setX(i, x * k); p.setZ(i, z * k) }
  g.computeVertexNormals(); return new THREE.Mesh(g, m)
}

export class Actor {
  root = new THREE.Group(); model: THREE.Object3D; skin: HeroSkin; cape?: Cape; face = 0; scale: number
  /** เดินไปจุดนี้ (ถึงแล้วหายเอง) */
  goal?: THREE.Vector3; speed = 2.6
  /** ท่าที่ค้างอยู่เมื่อไม่ได้เดิน */
  idle = 'Idle'
  /** วัสดุร่างแสง ปรับความชัดที่ uA */
  spirit?: THREE.ShaderMaterial
  protected mixer: THREE.AnimationMixer; protected acts = new Map<string, THREE.AnimationAction>(); protected cur?: THREE.AnimationAction; private busy = 0
  constructor(g: GLTF, clips: THREE.AnimationClip[], look: Look) {
    const m = this.model = SkeletonUtils.clone(g.scene); this.scale = look.scale; m.scale.setScalar(look.scale); this.root.add(m)
    let base!: THREE.MeshStandardMaterial; m.traverse(o => { const x = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (x?.map) base ??= x })
    this.skin = new HeroSkin(base); this.skin.wear(look.dress); const show = look.show ?? []
    m.traverse(o => { const x = o as THREE.Mesh; if (!x.isMesh) return; x.castShadow = x.receiveShadow = true; const w = WEAPON_MESHES.includes(o.name); x.material = w ? this.skin.blade : this.skin.body; if (w) x.visible = show.includes(o.name) })
    const N = (n: string) => m.getObjectByName(n)!; N('Knight_Cape').visible = false
    if (look.face) { N('Knight_Helmet').visible = N('Knight_Head').visible = false; N('head').add(headOf(look.face, !!look.crown)) }
    else if (look.dress.eyes) (N('Knight_Head') as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: 0x050104 }) // ปีศาจ: ในหมวกมีแต่ความมืดกับดวงตา
    if (look.gown) {
      const w = look.gown, top = M(w.top, .6), sk = M(w.skirt, .65), tr = M(w.trim, .35, .6), long = w.len > .8, y = .3 - .7 * w.len
      if (long) N('Knight_LegLeft').visible = N('Knight_LegRight').visible = N('Knight_Body').visible = false
      N('chest').add(lathe([[.2, .3], [.29, .22], [.3, .05], [.25, -.16], [.27, -.3]], top), lathe([[.3, .235], [.335, .2], [.3, .165]], tr))
      const hem = .33 + w.len * .26; N('hips').add(lathe([[.24, .36], [.31, .22], [.31 + (hem - .31) * .5, y * .45 + .1], [hem, y]], sk, long ? .16 : .1), lathe([[hem - .012, y + .055], [hem + .022, y + .03], [hem + .012, y - .012]], tr, long ? .16 : .1)); const belt = new THREE.Mesh(new THREE.TorusGeometry(.265, .024, 8, 36), tr); belt.rotation.x = Math.PI / 2; belt.position.y = .34; N('hips').add(belt)
      if (look.apron) { const a = lathe([[.29, .3], [.35, .15], [hem * .97, y + .1]], M(look.apron)); a.geometry = new THREE.LatheGeometry([[.3, .34], [.36, .15], [hem + .025, y + .1]].map(p => new THREE.Vector2(p[0], p[1])), 20, -.75, 1.5); N('hips').add(a) }
    }
    if (look.deco) { const d = ornaments(look.dress); N('Knight_Helmet').add(d.head); N('upperarmr').add(d.r); N('upperarml').add(d.l) }
    if (look.cape) { this.cape = new Cape(m, look.scale); this.cape.wear(look.dress) }
    this.root.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh) { x.castShadow = !look.spirit; x.frustumCulled = false } })
    if (look.spirit) { const s = this.spirit = spiritMat(look.spirit); this.root.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh) x.material = s }) }
    this.mixer = new THREE.AnimationMixer(m); for (const c of clips) this.acts.set(c.name, this.mixer.clipAction(c)); this.play('Idle', 0)
  }
  get pos() { return this.root.position }
  /** เพิ่มเข้าฉาก (ผ้าคลุมอยู่ในพิกัดโลก จึงแยกจากตัว) */
  addTo(s: THREE.Object3D) { s.add(this.root); if (this.cape) s.add(this.cape.mesh); return this }
  show(v: boolean) { this.root.visible = v; if (this.cape) this.cape.mesh.visible = v; return this }
  place(x: number, z: number, face = this.face, y = 0) { this.pos.set(x, y, z); this.face = this.root.rotation.y = face; this.goal = undefined; return this }
  look(at: THREE.Vector3) { this.face = Math.atan2(at.x - this.pos.x, at.z - this.pos.z) }
  len(n: string) { return this.acts.get(n)?.getClip().duration ?? 1 }
  play(name: string, fade = .2, speed = 1, force = false) {
    const a = this.acts.get(name); if (!a) return a
    if (a === this.cur) { a.setEffectiveTimeScale(speed); if (force) a.reset().play(); return a }
    a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(fade).play(); this.cur?.fadeOut(fade); this.cur = a; return a
  }
  /** เล่นท่าครั้งเดียวแล้วค้าง (hold) หรือกลับไปยืน */
  act(name: string, speed = 1, hold = false, fade = .15) { const a = this.play(name, fade, speed, true); if (!a) return 0; a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; const d = this.len(name) / speed; this.busy = hold ? 1e9 : d; return d }
  /** สีหน้า: เศร้า/ตกใจ หรือยิ้ม */
  sad(v: boolean) {
    const m = this.model.getObjectByName('mouth'); if (m) { m.rotation.z = v ? 0 : Math.PI; m.position.y = v ? .215 : .255 }
    for (const [n, s] of [['browL', -1], ['browR', 1]] as const) { const b = this.model.getObjectByName(n); if (b) b.rotation.z = Math.PI / 2 - s * (v ? .5 : .12) }
    return this
  }
  free() { this.busy = 0 }
  update(dt: number) {
    this.busy -= dt
    if (this.goal) {
      const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z, d = Math.hypot(dx, dz), s = Math.min(d, this.speed * dt)
      if (d < .06) this.goal = undefined
      else { this.busy = 0; this.pos.x += dx / d * s; this.pos.z += dz / d * s; this.face = Math.atan2(dx, dz); this.play(this.speed > 4 ? 'Running_A' : 'Walking_A', .15, this.speed > 4 ? this.speed / 6 : this.speed / 2.6) }
    } else if (this.busy <= 0) this.play(this.idle, .25)
    let d = this.face - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, 10 * dt)
    this.mixer.update(dt); this.skin.u.uTime.value += dt; if (this.spirit) this.spirit.uniforms.uT.value += dt
    if (this.cape && this.root.visible) { this.root.updateWorldMatrix(true, true); this.cape.update(dt) }
  }
}

// ---------- ชุดของตัวละครในเรื่อง ----------
const cloth = (id: string, steel: [number, number], plate: [number, number], c: [number, number], leather: [number, number] = [0x5a3420, 0xa8704a]): Dress => ({ id, steel, plate, cloth: c, trim: [0xb87420, 0xffe08a], leather, metal: 0, rough: .8, accent: 0xffffff, cape: { out: 0, lining: 0, len: .8, tatter: 0 } })
export const LOOKS = {
  princess: { dress: cloth('princess', [0xe8c8c0, 0xfff4f0], [0xe8c8c0, 0xffffff], [0xd86a92, 0xffb4cc]), scale: .66, face: { skin: 0xffdcc4, hair: 0xf2b84a, style: 'princess', eye: 0x2a4a8a }, gown: { top: 0xfff2f4, skirt: 0xff9ab8, trim: 0xffd36a, len: 1 }, crown: true },
  baker: { dress: cloth('baker', [0xb08a64, 0xf0dcc0], [0x9a7450, 0xe0c4a0], [0x4a7a4a, 0x8cc87a]), scale: .7, face: { skin: 0xf4c49c, hair: 0x8a4a28, style: 'bun' }, gown: { top: 0x6fae6a, skirt: 0x5c9a5c, trim: 0xf4e4c4, len: .85 }, apron: 0xfff6e6 },
  child: { dress: cloth('child', [0xc89a3a, 0xffe08a], [0x8a5a3a, 0xc89060], [0x3a6ab0, 0x7ab4f0]), scale: .5, face: { skin: 0xffd0a8, hair: 0x6a3a1c, style: 'child' }, gown: { top: 0xffc84a, skirt: 0xf0a83a, trim: 0x4a7ac8, len: .42 } },
  oldGuard: { dress: { ...cloth('oldGuard', [0x5a6478, 0xc8d4e0], [0x3a4658, 0x8896a8], [0x24488c, 0x5c94e8]), metal: .4, rough: .4 }, scale: .7, face: { skin: 0xe8b48c, hair: 0xe8e4dc, style: 'bald', beard: true }, show: ['1H_Sword'] },
  imp: { dress: { ...cloth('imp', [0x1c1420, 0x5c4458], [0x120c16, 0x3a2a3c], [0x4a0c14, 0xa82430], [0x1a1014, 0x4a3034]), metal: .4, rough: .5, accent: 0xff3a2a, eyes: 0xff3a1a, helm: 'horns' }, scale: .62, show: ['1H_Sword'], deco: true },
  king: { dress: { ...cloth('king', [0x140c14, 0x4a3640], [0x0c070c, 0x2e2028], [0x5a0614, 0xc01a30], [0x140a0e, 0x40242c]), metal: .6, rough: .35, accent: 0xff2a3a, cracks: 0xb0061a, eyes: 0xff4a2a, helm: 'horns', trim: [0x7a1a14, 0xff8a4a], cape: { out: 0x2a060e, lining: 0x8a0f20, len: 1.1, tatter: .6, edge: 0xff3a1a } }, scale: 1.45, show: ['2H_Sword'], cape: true, deco: true },
  goddess: { dress: cloth('goddess', [0xffffff, 0xffffff], [0xffffff, 0xffffff], [0xffffff, 0xffffff]), scale: 1.05, face: { skin: 0xffffff, hair: 0xffffff, style: 'goddess' }, gown: { top: 0xffffff, skirt: 0xffffff, trim: 0xffffff, len: 1.15 }, crown: true, spirit: 0xffd890 },
} satisfies Record<string, Look>
