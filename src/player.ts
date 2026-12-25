// อัศวิน: เดิน วิ่ง กระโดด กลิ้ง ฟัน ดื่มยา นั่งพัก โดนตี ตาย
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { held, moveVec, peek, press, take } from './input.ts'
import { bakeMoves, MOVE_NAMES } from './anim.ts'
import { guardDome, impact, skillFx, spiritMat, SwordTrail } from './fx.ts'
import { Cape, HeroSkin, ornaments, OUTFITS, type Outfit } from './outfit.ts'
import { collide, type Colliders } from './island.ts'
import type { SfxName } from './sfx.ts'
import { emberStaff, harpoonMesh, moonScythe, slimeHammer } from './gadgets.ts'
import { burntblade, dawnblade, divine } from './divine.ts'
import { SET_FX, type Bonus, type Piece, type SetId } from './gear.ts'
import { derive, type Build, type Power } from './growth.ts'
import { ELEMENTS } from './boss.ts'
import { Whip, type Lash } from './whip.ts'
import { DAWN, GREATSWORD as GS, SWORD_SHIELD as SS, WHIP, WEAPON_MESHES, WEAPONS, type SkillKey, type Swing, type Weapon, HAMMER, MOON, SPEAR, STAFF } from './weapons.ts'

type State = 'move' | 'roll' | 'attack' | 'sit' | 'stand' | 'hurt' | 'heal' | 'dead' | 'guard' | 'block' | 'bash' | 'leap' | 'slam' | 'cast' | 'scene'
const WALK = 3.2, RUN = 6.2, GRAV = 30, JUMP = 10.5
export const RADIUS = .35
/** ค่าคงที่ของตัวละคร เลือด สตามินา ยา และตัวคูณดาเมจมาจากสเตตัส ดู growth.ts (ดาเมจและสตามินาตอนฟันอยู่ที่อาวุธ ดู weapons.ts) */
export const STATS = { stRoll: 24, stJump: 10, stSkill: { q: 14, e: 22, r: 34 } as Record<SkillKey, number>, stRegen: 34, /** หยุดพักกี่วิก่อนเริ่มฟื้น */ stRest: .75, /** หมดแรงแล้วต้องฟื้นถึงสัดส่วนนี้ถึงจะออกแรงได้อีก */ stBack: .35, /** ยามานาหนึ่งขวดคืนเท่านี้ */ vial: 60, /** พลังองครักษ์ใช้แรงแค่นี้ */ stWard: .25, /** กลิ้งนานเท่านี้ และอมตะต่ออีกนิดหลังลุก */ rollTime: .36, rollInvuln: .44, rollSpeed: 10.5, /** ชะงักตอนโดนตี */ hurtTime: .38, /** อมตะหลังโดนตี (นับรวมตอนชะงัก) */ hurtInvuln: 1.7, slowMul: .45, crit: 1.5 }
/** การพุ่งที่ชนแล้วทำดาเมจ (โล่กระแทก / แทงพุ่ง) */
interface Dash { dmg: number; time: number; stop: boolean; stagger: boolean; speed: number; /** ทิ้งรอยแสงระเบิดตามหลัง */ rift?: boolean }
/** การกระโดดฟาด: เวลาง้าง เวลารวม ความสูง รัศมีและดาเมจ · judge = เรียกดาบยักษ์ */
interface Leap { wind: number; time: number; height: number; r: number; dmg: number; judge?: boolean }
const SLAM: Leap = { wind: SS.slamWind, time: SS.slamTime, height: SS.slamHeight, r: SS.slamR, dmg: SS.slamDmg }, JUDGE: Leap = { wind: DAWN.judgeWind, time: DAWN.judgeTime, height: DAWN.judgeHeight, r: DAWN.judgeR, dmg: 0, judge: true }
export interface AimTarget { p: THREE.Vector3; r: number; /** ตัวเบาพอให้แส้กระชากมาหาได้ */ pull?: (to: THREE.Vector3) => void }
const ONCE = ['Lie_StandUp', 'Interact', 'Jump_Start', 'Dodge_Forward', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', 'Sit_Floor_Down', 'Sit_Floor_StandUp', 'Hit_A', 'Death_A', 'Use_Item', 'Block', 'Block_Hit', 'Block_Attack', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', '2H_Melee_Attack_Stab', 'Throw', ...MOVE_NAMES]

/** ร่างเงาจันทร์: ตัวทึบสีน้ำเงินเข้ม ขอบสว่าง อ่านท่าออกแม้อยู่บนพื้นสว่าง */
const shadeMat = () => new THREE.ShaderMaterial({ transparent: true, uniforms: { uA: { value: 0 } }, vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN, vV; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 mv = modelViewMatrix * vec4(transformed, 1.); vN = normalize(normalMatrix * objectNormal); vV = -normalize(mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec3 vN, vV; uniform float uA; void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(mix(vec3(.03, .07, .24), vec3(.6, 1.05, 1.6), f), uA * (.86 + f * .14)); }' })
/** ของใช้ที่กดใช้ได้ระหว่างเล่น */
export type Tool = 'bomb' | 'brew' | 'stone'
export class Player {
  root = new THREE.Group(); vel = new THREE.Vector3(); state: State = 'move'; grounded = true; blob: THREE.Mesh
  /** ค่าพลังที่คิดจากสเตตัสแล้ว */
  max: Power = derive({}); hp = this.max.hp; st = this.max.st; flasks = this.max.flasks; mp = this.max.mp; vials = this.max.vials; /** มานาไม่พอ (แถบสั่น) */ dry = 0
  /** เวลาที่ยังติดเมือก (วินาที) */
  slow = 0; /** พื้นลื่น: เวลาที่เหลือ */ slip = 0
  swingId = 0; /** หมดแรง: ออกท่าไม่ได้ เดินช้า จนกว่าสตามินาจะฟื้น */ tired = false; /** กดออกท่าตอนหมดแรง (แถบสั่น) */ denied = 0; private crit = false; private pant = 0
  /** ออกแรง: หมดแล้วหอบ */
  private use(c: number) { this.st -= c * this.max.thrift * (this.weapon.ward ? STATS.stWard : 1); this.stDelay = STATS.stRest; if (this.st <= 0) { this.st = 0; if (!this.weapon.ward) { this.tired = true; this.pant = .3 } } return true }
  /** อาวุธที่สวม กำหนดชุดสกิล Q E R */
  weapon: Weapon = WEAPONS.swordShield
  /** คูลดาวน์ที่เหลือของแต่ละสกิล (วินาที) */
  cd: Record<SkillKey, number> = { q: 0, e: 0, r: 0 }
  /** ยกโล่อยู่: กันได้ 1 ครั้งภายในเวลานี้ */
  guardT = 0
  bashId = 0
  /** ลงพื้นจากกระโดดฟาด: ตำแหน่งที่ฟาด (ดาบยักษ์ทำดาเมจเองใน divine.ts) */
  onSlam: (at: THREE.Vector3, r: number, dmg: number) => void = () => {}
  /** ของใช้ในกระเป๋า (main.ts เป็นคนหักจำนวน) */
  kit: Record<Tool, number> = { bomb: 0, brew: 0, stone: 0 }; onTool: (k: Tool, to: THREE.Vector3) => void = () => {}; private brewing = false; private blue = false
  /** คมจันทร์ที่ขว้าง เงาจันทร์ที่ออกไปเกี่ยว และลูกวุ้นที่ตีออกไป */
  onMoon: (dmg: number) => void = () => {}; onReap: (dmg: number, last: number) => void = () => {}; onBall: (dmg: number, pop: number) => void = () => {}
  /** ฉมวกที่ขว้าง และน้ำวน */
  onHook: (dmg: number) => void = () => {}; onPool: (at: THREE.Vector3, dmg: number, burst: number) => void = () => {}
  /** ระเบิดดาเมจเป็นวง (แส้) */
  onBurst: (at: THREE.Vector3, r: number, dmg: number, force: number) => void = () => {}; /** แทงเป็นแนวจาก a ถึง b */ onSpear: (a: THREE.Vector3, b: THREE.Vector3, r: number, dmg: number, force: number) => void = () => {}
  /** เส้นแส้ (อยู่ในพิกัดโลก) และสิ่งที่กำลังรัด/ฟาด */
  whip = new Whip(); private lashAt?: AimTarget; private lashing = false; private castT = 0; private castN = 0; private casting: '' | 'grab' | 'tri' | 'fly' | 'bomb' | 'stone' | 'slap' | 'ripple' | 'hook' | 'flurry' | 'pool' | 'reap' | 'ball' | 'fire' | 'meteor' | 'nova' = ''; private triTo = new THREE.Vector3()
  // ---------- ผลครบชุดและเครื่องราง ----------
  /** ผลครบชุดที่ทำงานอยู่ (main.ts เป็นคนใส่) และดาเมจเป็นวงจากผลชุด */
  perk: { id: SetId; lv: 0 | 1 } | null = null; onPulse: (at: THREE.Vector3, r: number, dmg: number) => void = () => {}
  private pend: { at: THREE.Vector3; t: number; r: number; dmg: number; c: number }[] = []; private hits = 0; private shadeT = 0; private wardT = 0; private saved = 0; private auraT = 0
  /** ค่าของผลชุดนี้ ถ้าไม่ได้สวมครบ = 0 */
  private fx(id: SetId) { return this.perk?.id === id ? SET_FX[id].v[this.perk.lv] : 0 }
  /** พลังโจมตีที่ผลชุดเพิ่มให้ดาบนี้ */
  private edge() { let v = 0; if (this.hp < this.max.hp / 3) v += this.fx('wanderer') / 100; if (this.shadeT > 0) { v += this.fx('shadow') / 100; this.shadeT = 0; skillFx.flash(this.front(.8, 1), this.outfit.accent, 9); skillFx.motes(this.front(.8, 1), 14, this.outfit.accent, 5, .2, .5, .3) } return v }
  /** ฟันหรือสกิลโดนศัตรู (นับให้ชุดถ่านไฟ) */
  landed() { if (this.crit) { this.crit = false; const f = this.front(1.6, 1.1); impact.flash(f, 5, 0xffd84a); skillFx.motes(f, 26, 0xffd84a, 8, .2, .6, -.4); this.onSfx('crown', 1.5); this.onQuake(.3) } const v = this.fx('ember'); if (!v || ++this.hits < 5) return; this.hits = 0; this.pend.push({ at: this.front(1.8, 0), t: .08, r: 2.8, dmg: v, c: 0xff7a26 }) }
  private perks(dt: number) {
    this.shadeT -= dt; const ready = this.wardT <= 0; this.wardT -= dt; const p = this.root.position, c = this.outfit.accent, alive = this.state !== 'dead' && this.state !== 'scene'
    if (this.fx('holy') && !ready && this.wardT <= 0) { skillFx.pulse(p, 1.8, c); this.onSfx('guard', 1.6) }
    if (alive && this.max.mend && this.hp < this.max.hp) this.hp = Math.min(this.max.hp, this.hp + this.max.mend * dt)
    for (const q of [...this.pend]) { q.t -= dt; if (q.t > 0) continue; this.pend.splice(this.pend.indexOf(q), 1); if (!alive) continue; skillFx.slam(q.at, q.r, q.c, .7); skillFx.motes(q.at.clone().setY(.7), 26, q.c, 6, .4, .7, .3); this.onSfx(q.c === 0xff7a26 ? 'boom' : 'splat', 1.3); this.onPulse(q.at, q.r, q.dmg) }
    // ละอองสีประจำชุดรอบตัวเมื่อครบชุด
    if (this.perk && alive && !this.hidden && (this.auraT -= dt) <= 0) { this.auraT = this.perk.lv ? .11 : .2; const a = Math.random() * 6.283; skillFx.motes(p.clone().add(new THREE.Vector3(Math.cos(a) * .5, .15 + Math.random() * .7, Math.sin(a) * .5)), 1, c, .25, .06, .9, .9) }
  }
  /** เลือดหมด: เครื่องรางขนนกพยุงไว้ได้หนึ่งครั้งต่อการพัก */
  private spared() { if (this.hp > 0 || this.saved >= this.max.last) return; this.saved++; this.hp = Math.round(this.max.hp * .3); const p = this.root.position; skillFx.motes(p.clone().setY(.9), 50, 0xffe6a0, 4, .4, 1.1, 1.6); skillFx.pulse(p, 2.6, 0xffe6a0); skillFx.flash(p, 0xffe0a0, 14); this.onSfx('holy') }
  /** ซ่อนตัวในคัตซีน */
  hidden = false
  /** สั่นกล้อง */
  onQuake: (v: number) => void = () => {}
  /** การพุ่งที่กำลังทำ */
  dash: Dash = { dmg: 0, time: 0, stop: true, stagger: false, speed: 0 }; private riftFrom = new THREE.Vector3(); private jump = SLAM
  private bashT = 0; private leapFrom = new THREE.Vector3(); private leapTo = new THREE.Vector3(); private leapT = 0
  /** เรียกเมื่อต้องเล่นเสียง */
  onSfx: (n: SfxName, pitch?: number) => void = () => {}
  private stepDist = 0
  /** ชุดที่สวม */
  outfit: Outfit = OUTFITS.wanderer; skin: HeroSkin; private helmSkin: HeroSkin; private caped = true; cape: Cape; private deco: THREE.Object3D[] = []
  /** เงาตามตัวตอนพุ่ง/กระโดด */
  ghosts = new THREE.Group(); private ghostList: { root: THREE.Object3D; nodes: THREE.Object3D[]; t: number }[] = []; private nodes: THREE.Object3D[] = []; private ghostMat: THREE.ShaderMaterial[] = []; private ghostT = 0; private gi = 0
  /** มุมกล้องกว้างขึ้นตอนใช้สกิล (องศา) main.ts เป็นคนอ่าน */
  fov = 0
  private flask = new THREE.Group(); private liquid!: THREE.Mesh; private struck = false; private vfx = 0
  /** เส้นดาบและโดมโล่ */
  trail = new SwordTrail(); private dome = guardDome(); private blade?: { o: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3 }
  /** เป้าที่เล็งช่วยตอนฟัน (บอส ร่างแยก) */
  targets: () => AimTarget[] = () => []
  private sw: Swing = WEAPONS.swordShield.combo[0]; private atkT = 0; private atkLen = 1; private atkSpeed = 1; private queued = false; private sounded = false; private aimTarget?: AimTarget
  /** ท่าฟันปกติต่อคอมโบได้ ท่าจากสกิลไม่ต่อ */
  private atkCombo = true; private hitIdx = 0; private dmgNow = 0
  /** ฟันหนักชาร์จ: ค้างท่าง้างไว้ระหว่างกดค้าง */
  private charging = false; private released = true; private holdT = 0
  private model: THREE.Object3D
  private mixer: THREE.AnimationMixer; private acts = new Map<string, THREE.AnimationAction>(); private cur?: THREE.AnimationAction
  private timer = 0; private dur = 1; private combo = 0; private face = 0; private onSitDone?: () => void
  private inv = 0; private stDelay = 0; private healed = false;
  constructor(g: GLTF) {
    const m = this.model = SkeletonUtils.clone(g.scene); m.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
    // ท่าใหม่ต้องอบตอนกระดูกยังอยู่ท่าตั้งต้น
    const moves = bakeMoves(m); this.makeGhosts(g.scene)
    let base!: THREE.MeshStandardMaterial; m.traverse(o => { const x = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (x?.map) base ??= x })
    this.skin = new HeroSkin(base); m.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh) x.material = WEAPON_MESHES.includes(o.name) ? this.skin.blade : this.skin.body }); this.helmSkin = new HeroSkin(base, this.skin); (m.getObjectByName('Knight_Helmet') as THREE.Mesh).material = this.helmSkin.body
    m.getObjectByName('Knight_Cape')!.visible = false; this.cape = new Cape(m); this.makeFlask(); m.getObjectByName('handslotr')!.add(dawnblade(), burntblade(), moonScythe(), slimeHammer(), harpoonMesh(), emberStaff(), this.whip.handle); m.scale.setScalar(.72); this.root.add(m, this.dome.mesh)
    // เงาวงกลมใต้เท้า ช่วยกะระยะตอนกระโดดแบบเกมแพลตฟอร์ม
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2
    this.mixer = new THREE.AnimationMixer(m)
    for (const c of [...g.animations, ...moves]) this.acts.set(c.name, this.mixer.clipAction(c))
    for (const k of ONCE) { const a = this.acts.get(k); if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true } }
    this.setWeapon(WEAPONS.swordShield); this.wearSet(OUTFITS.wanderer)
    this.play('Idle', 0)
  }
  wearSet(o: Outfit) { this.wear({ helm: o, armor: o, cape: o }) }
  /** สวมทีละชิ้น ผสมชุดกันได้ (null = ไม่ใส่) สีเอฟเฟกต์สกิลตามเกราะ */
  wear(w: Record<Piece, Outfit | null>) {
    const o = w.armor ?? OUTFITS.wanderer, helmet = this.model.getObjectByName('Knight_Helmet')!; this.outfit = o; this.skin.wear(o); this.dome.color.set(o.accent)
    helmet.visible = !!w.helm; if (w.helm) this.helmSkin.wear(w.helm); this.caped = !!w.cape; if (w.cape) this.cape.wear(w.cape)
    for (const d of this.deco) { d.removeFromParent(); d.traverse(x => { const y = x as THREE.Mesh; if (y.isMesh) { y.geometry.dispose(); (y.material as THREE.Material).dispose() } }) }
    const d = ornaments(o); if (w.helm && w.helm !== o) d.head = ornaments(w.helm).head; helmet.add(d.head); this.model.getObjectByName('upperarmr')!.add(d.r); this.model.getObjectByName('upperarml')!.add(d.l); this.model.getObjectByName('hips')!.add(d.hips); this.deco = [d.head, d.r, d.l, d.hips]
    for (const m of this.ghostMat) m.uniforms.uC.value.set(o.accent)
  }
  /** แยกชิ้นส่วนไว้ถ่ายรูปไอคอน */
  parts() {
    const helm: THREE.Object3D[] = [], armor: THREE.Object3D[] = [], hats = new Set<THREE.Object3D>(); this.model.getObjectByName('Knight_Helmet')!.traverse(o => { hats.add(o) }); const skip = new Set<THREE.Object3D>([this.flask]); this.flask.traverse(o => { skip.add(o) })
    for (const n of [...WEAPON_MESHES, 'Knight_Cape', 'Knight_Head']) this.model.getObjectByName(n)?.traverse(o => { skip.add(o) })
    this.model.traverse(o => { if ((o as THREE.Mesh).isMesh && !skip.has(o)) (hats.has(o) ? helm : armor).push(o) }); return { helm, armor }
  }
  /** ยืนนิ่งหนึ่งเฟรม ผ้าคลุมทิ้งตัวแล้ว */
  stillPose() { this.play('Idle', 0, 1, true); this.mixer.update(.01); this.root.updateMatrixWorld(true); for (let i = 0; i < 40; i++) this.cape.update(.04) }
  private makeFlask() {
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xffe0b0, roughness: .05, clearcoat: 1, transparent: true, opacity: .5, depthWrite: false }), f = this.flask
    this.liquid = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, .7, .16) })); this.liquid.position.y = .04
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.135, 24, 16), glass), neck = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, .16, 14), glass), lip = new THREE.Mesh(new THREE.TorusGeometry(.05, .016, 8, 18), new THREE.MeshStandardMaterial({ color: 0xffd070, metalness: 1, roughness: .3 }))
    bulb.position.y = .04; neck.position.y = .22; lip.position.y = .3; lip.rotation.x = Math.PI / 2; f.add(this.liquid, bulb, neck, lip); f.visible = false; f.scale.setScalar(1.6); f.position.y = -.2; this.model.getObjectByName('handslotr')!.add(f)
  }
  private makeGhosts(src: THREE.Object3D) {
    for (let i = 0; i < 6; i++) {
      const mat = spiritMat(0xffffff)
      const root = SkeletonUtils.clone(src), nodes: THREE.Object3D[] = []; root.scale.setScalar(.72); root.traverse(o => { nodes.push(o); const x = o as THREE.Mesh; if (x.isMesh) { x.material = mat; x.frustumCulled = false } }); root.visible = false
      this.ghostMat.push(mat); this.ghostList.push({ root, nodes, t: 9 }); this.ghosts.add(root)
    }
    this.model.traverse(o => { this.nodes.push(o) })
  }
  /** ร่างเงาค้างอยู่ในจังหวะหนึ่งของท่า ถืออาวุธนี้ */
  shades(clip: string, at: number, held: THREE.Object3D) {
    this.play(clip, 0, 1, true); this.mixer.update(at); const out = []
    for (let i = 0; i < MOON.shades; i++) { const src = this.ghostList[0], o = SkeletonUtils.clone(src.root), m = shadeMat(), all: THREE.Object3D[] = []; o.traverse(x => { all.push(x) }); this.nodes.forEach((n, j) => { const x = all[j]; if (j && x) { x.position.copy(n.position); x.quaternion.copy(n.quaternion) } }); for (const x of all) { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).material = m; if (WEAPON_MESHES.includes(x.name) || x.name === 'Knight_Cape') x.visible = false } const w = held.clone(); w.traverse(x => { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).material = m }); o.getObjectByName('handslotr')!.add(w); o.visible = false; out.push({ o, m }) }
    this.play(this.weapon.idle, 0, 1, true); this.mixer.update(.01); return out
  }
  /** ทิ้งเงาตัวเองไว้ตรงนี้หนึ่งร่าง */
  private ghost() {
    const g = this.ghostList[this.gi = (this.gi + 1) % this.ghostList.length]; g.t = 0; g.root.position.copy(this.root.position); g.root.rotation.y = this.root.rotation.y
    this.nodes.forEach((n, i) => { const o = g.nodes[i]; if (i) { o.position.copy(n.position); o.quaternion.copy(n.quaternion) } o.visible = n.visible || !i })
    g.root.visible = true
  }
  /** วาดทุกอย่างหนึ่งครั้งตอนโหลด เพื่อเตรียม shader */
  warm(v: boolean) { this.flask.visible = v; for (const g of this.ghostList) g.root.visible = v; this.dome.mesh.visible = this.trail.mesh.visible = this.trail.glow.visible = this.whip.mesh.visible = v; skillFx.warm(v) }
  /** สวมอาวุธ: โชว์ชิ้นส่วนในมือตามอาวุธ คูลดาวน์เริ่มใหม่ */
  setWeapon(w: Weapon) {
    this.weapon = w; this.combo = 0; this.cd = { q: 0, e: 0, r: 0 }; this.guardT = 0
    this.model.traverse(o => { if (WEAPON_MESHES.includes(o.name)) o.visible = w.show.includes(o.name) })
    // หาแนวใบดาบจากขนาดโมเดล: แกนที่ยาวสุด ปลายคือฝั่งที่ไกลด้ามจับ
    const o = this.model.getObjectByName(w.show[0]) as THREE.Mesh | undefined
    if (o?.geometry) {
      o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox!, sz = bb.getSize(new THREE.Vector3()), ax = sz.x > sz.y && sz.x > sz.z ? 'x' : sz.y > sz.z ? 'y' : 'z', tip = Math.abs(bb.max[ax]) > Math.abs(bb.min[ax]) ? bb.max[ax] : bb.min[ax]
      const a = bb.getCenter(new THREE.Vector3()), b = a.clone(); a[ax] = tip * .3; b[ax] = tip * 1.02; this.blade = { o, a, b }
    }
    if (this.state === 'move') this.play(w.idle, .2)
  }
  play(name: string, fade = .18, speed = 1, force = false) {
    const a = this.acts.get(name); if (!a) return a
    if (a === this.cur) { a.setEffectiveTimeScale(speed); if (force) a.reset().play(); return a }
    // เดินกับวิ่งสลับกันโดยไม่เริ่มก้าวใหม่
    const old = this.cur, on = a.isRunning() && this.mix.has(a), gaits = (x?: THREE.AnimationAction) => /^(Walking|Running)_A$/.test(x?.getClip().name ?? '')
    if (!on || a.loop === THREE.LoopOnce) { a.reset().play(); if (gaits(a) && gaits(old)) a.time = old!.time / old!.getClip().duration * a.getClip().duration }
    a.setEffectiveTimeScale(speed); if (!this.mix.has(a)) this.mix.set(a, 0); for (const [x, w] of this.mix) this.mix0.set(x, w); this.cur = a; this.fadeT = 0; this.fadeD = fade; if (fade <= 0) this.blend(0); return a
  }
  // น้ำหนักท่ารวมกันได้ 1 เสมอ ตัดท่ากลางคันแล้วไม่กระตุก
  private mix = new Map<THREE.AnimationAction, number>(); private mix0 = new Map<THREE.AnimationAction, number>(); private fadeT = 0; private fadeD = 0
  private blend(dt: number) {
    this.fadeT += dt; const u = this.fadeD > 0 ? Math.min(1, this.fadeT / this.fadeD) : 1, k = u * (2 - u)
    for (const a of [...this.mix.keys()]) { const w0 = this.mix0.get(a) ?? 0, w = a === this.cur ? w0 + (1 - w0) * k : w0 * (1 - k); if (w <= 0 && a !== this.cur) { a.stop(); this.mix.delete(a); this.mix0.delete(a) } else { this.mix.set(a, w); a.setEffectiveWeight(w) } }
  }
  clipLen(name: string) { return this.acts.get(name)?.getClip().duration ?? .5 }
  get sitting() { return this.state === 'sit' }
  get dead() { return this.state === 'dead' }
  /** ดาบอยู่ในช่วงที่ฟันโดน */
  get swinging() { if (this.state !== 'attack' || this.holding || this.sw.bolt) return false; const k = this.atkK, h = this.sw.hits[this.hitIdx]; return k >= h[0] && k <= h[1] }
  private get atkK() { return this.atkT * this.atkSpeed / this.atkLen }
  private get holding() { return this.charging && !this.released && this.atkK >= GS.heavyHold }
  /** ตัวคูณดาเมจของอาวุธที่ถือ: พลังโจมตี หรือพลังโจมตีเวทย์ */
  get pow() { return this.weapon.magic ? this.max.mag : this.max.atk }
  get swingDamage() { return this.dmgNow }
  /** ระยะและมุมของดาบในท่าปัจจุบัน */
  get reach() { return this.sw.reach ?? this.weapon.reach }
  get arc() { return this.sw.arc ?? 1.6 }
  /** สกิลที่กำลังทำอยู่ (ไว้ให้ช่องสกิลเรืองแสง) */
  get activeSkill(): SkillKey | null { return this.guardT > 0 || (this.charging && this.state === 'attack') ? (this.guardT > 0 ? 'q' : 'e') : null }
  /** ระดับชาร์จ 0..1 */
  get charge() { return this.charging ? Math.min(1, this.holdT / GS.heavyMax) : 0 }
  get facing() { return this.face }
  /** ช่วงที่โล่พุ่งกระแทกโดนได้ */
  /** กำลังลอยเรียกดาบยักษ์ (กล้องถอยให้เห็นทั้งเล่ม) */
  get judging() { return this.state === 'leap' && !!this.jump.judge }
  get bashing() { return this.dashing && this.bashT >= 0 }
  /** รวมจังหวะง้างก่อนพุ่ง (อมตะ) */
  private get dashing() { return this.state === 'bash' && this.bashT < this.dash.time + .05 }
  /** บอสโดนกระแทกแล้ว: หยุดพุ่ง เด้งถอยนิดหน่อย */
  bashHit() { if (!this.dash.stop) return; this.bashT = 1; this.vel.x *= -.25; this.vel.z *= -.25; if (this.cur) this.cur.time = Math.max(this.cur.time, .36); this.fov = 7; const f = this.front(.9, .9); skillFx.ring(f, this.face, 2.6, this.outfit.accent); skillFx.motes(f, 26, this.outfit.accent, 7, .2, .6, -1); skillFx.flash(f, this.outfit.accent, 14) }
  /** จุดหน้าตัว */
  private front(d: number, y: number) { return this.root.position.clone().add(new THREE.Vector3(Math.sin(this.face) * d, y, Math.cos(this.face) * d)) }

  place(p: THREE.Vector3, face: number) { this.root.position.copy(p); this.face = face; this.root.rotation.y = face; this.vel.set(0, 0, 0) }
  /** ฟื้นที่กองไฟ: เลือด สตามินา ยา เต็ม */
  refill() { this.hp = this.max.hp; this.st = this.max.st; this.mp = this.max.mp; this.tired = false; this.flasks = this.max.flasks; this.vials = this.max.vials; this.slow = 0; this.slip = 0; this.cd = { q: 0, e: 0, r: 0 }; this.wardT = 0; this.saved = 0; this.hits = 0; this.pend = [] }
  /** ใช้สเตตัสชุดนี้ */
  grow(b: Build, gear: Bonus = {}) { this.max = derive(b, gear); this.hp = Math.min(this.hp, this.max.hp); this.st = Math.min(this.st, this.max.st); this.flasks = Math.min(this.flasks, this.max.flasks); this.mp = Math.min(this.mp, this.max.mp); this.vials = Math.min(this.vials, this.max.vials) }
  /** คูลดาวน์เต็มของสกิล และดาเมจกระโดดฟาด หลังคิดสเตตัส */
  cdOf(k: SkillKey) { return this.weapon.skills[k].cd * this.max.cool }
  get slamDmg() { return Math.round(SS.slamDmg * this.pow) }
  respawn(p: THREE.Vector3, face: number) { this.refill(); this.place(p, face); this.state = 'move'; this.grounded = true; this.inv = 0; this.combo = 0; this.guardT = 0; this.play('Idle', 0, 1, true) }

  sit(at: THREE.Vector3, done?: () => void) {
    if (this.state !== 'move' || !this.grounded) return
    this.state = 'sit'; this.vel.set(0, 0, 0); this.face = Math.atan2(at.x - this.root.position.x, at.z - this.root.position.z)
    this.play('Sit_Floor_Down', .2); this.timer = this.clipLen('Sit_Floor_Down'); this.onSitDone = done
  }
  // ---------- คัตซีน ----------
  /** ปลายทางที่เดินไปเองในคัตซีน และเวลาในคลิปที่จะค้างท่าไว้ */
  goal?: THREE.Vector3; private freeze = 0
  /** เข้า/ออกโหมดคัตซีน: ยืนนิ่ง ไม่รับปุ่ม ไม่โดนดาเมจ */
  scene(on: boolean) { this.goal = undefined; this.freeze = 0; this.guardT = 0; this.charging = false; this.inv = 0; this.root.position.y = 0; this.grounded = true; this.vel.set(0, 0, 0); this.cur?.setEffectiveTimeScale(1); this.state = on ? 'scene' : 'move'; this.play(this.weapon.idle, .2) }
  pose(name: string, speed = 1, freeze = 0, fade = .15) { this.goal = undefined; this.freeze = freeze; this.play(name, fade, speed, true) }
  turn(at: THREE.Vector3) { this.face = Math.atan2(at.x - this.root.position.x, at.z - this.root.position.z) }
  stand() { if (this.state !== 'sit') return; this.state = 'stand'; this.play('Sit_Floor_StandUp', .15); this.timer = this.clipLen('Sit_Floor_StandUp') * .85 }

  /** โดนโจมตี: คืน true ถ้าโดนจริง (กลิ้งช่วงต้นหรือเพิ่งโดนตีจะไม่โดน) */
  hurt(dmg: number, from: THREE.Vector3, knock = 7) {
    if (this.state === 'dead' || this.inv > 0 || this.safeT > 0) return false
    if (this.state === 'leap' || this.dashing) return false // ลอยอยู่หรือกำลังพุ่งกระแทก ไม่โดน
    if (this.guardT > 0) { // ยกโล่กันไว้: ไม่เสียเลือด ถอยนิดหน่อย โล่หมดฤทธิ์
      this.guardT = 0; this.inv = .8; this.state = 'block'; this.timer = .4
      const dx = this.root.position.x - from.x, dz = this.root.position.z - from.z, d = Math.hypot(dx, dz) || 1
      this.vel.set(dx / d * 3, 0, dz / d * 3); this.face = Math.atan2(-dx, -dz); this.play('Block_Hit', .05, 1.4, true); this.onSfx('block'); impact.flash(this.root.position.clone().add(new THREE.Vector3(-dx / d, 1, -dz / d)), 2.8, 0x9fd8ff)
      return false
    }
    if (this.state === 'scene') return false
    if (this.fx('holy') && this.wardT <= 0) { // แสงของชุดกันให้
      this.wardT = this.fx('holy'); this.inv = 1; this.onSfx('block', 1.3); impact.flash(this.root.position.clone().setY(1), 3, 0xffe08a); skillFx.pulse(this.root.position, 2.2, 0xffe08a); return false
    }
    dmg = Math.max(1, Math.round(dmg * (1 - this.max.def)))
    const w = this.weapon.ward; if (w && dmg < 20) { // เกราะองครักษ์: ตีเบา ๆ ไม่สะเทือน
      this.hp = Math.max(0, this.hp - dmg * w); this.inv = .5; this.onSfx('block', .8); impact.flash(this.root.position.clone().setY(1), 1.6, this.outfit.accent); if (this.hp > 0) return true
    } else this.hp = Math.max(0, this.hp - dmg * (w ?? 1))
    this.spared(); this.unwind(false); this.inv = STATS.hurtInvuln; if (this.fx('slime') && this.hp > 0) this.pend.push({ at: this.root.position.clone().setY(0), t: .05, r: 3, dmg: this.fx('slime'), c: 0x8ae85a })
    const dx = this.root.position.x - from.x, dz = this.root.position.z - from.z, d = Math.hypot(dx, dz) || 1
    this.vel.set(dx / d * knock, 2.4, dz / d * knock); this.grounded = false
    if (this.hp <= 0) { this.state = 'dead'; this.play('Death_A', .1); this.onSfx('hurt'); this.onSfx('die'); return true }
    this.onSfx('hurt')
    this.state = 'hurt'; this.timer = STATS.hurtTime; this.combo = 0; this.face = Math.atan2(-dx, -dz); this.play('Hit_A', .05, 1.2, true)
    return true
  }

  /** โดนลวก: เสียเลือดโดยไม่กระเด็น คืน true ถ้าโดน */
  scald(dmg: number) {
    if (this.state === 'dead' || this.inv > 0 || this.state === 'scene' || this.state === 'leap' || this.dashing || this.safeT > 0) return false
    this.hp = Math.max(0, this.hp - dmg * (1 - this.max.def)); this.spared(); if (this.hp <= 0) { this.state = 'dead'; this.vel.set(0, 0, 0); this.play('Death_A', .1); this.onSfx('die') }
    return true
  }

  update(dt: number, camYaw: number, col: Colliders, aim?: THREE.Vector3) {
    const p = this.root.position, mv = moveVec(), slowMul = this.slow > 0 && !this.fx('slime') ? STATS.slowMul : 1
    this.perks(dt)
    this.timer -= dt; this.inv -= dt; this.slow -= dt; this.slip -= dt; this.stDelay -= dt; this.guardT -= dt; this.denied -= dt; this.dry -= dt
    if (this.tired) this.gasp(dt)
    for (const k of ['q', 'e', 'r'] as SkillKey[]) this.cd[k] = Math.max(0, this.cd[k] - dt)
    const lockFace = () => { if (aim) this.face = Math.atan2(aim.x - p.x, aim.z - p.z) }
    const damp = (k: number) => { this.vel.x *= Math.pow(k, dt); this.vel.z *= Math.pow(k, dt) }
    this.chainT -= dt; this.safeT -= dt; this.dodge()
    if (this.state === 'dead') damp(.01)
    else if (this.state === 'scene') {
      if (this.freeze && this.cur && this.cur.time >= this.freeze) this.cur.setEffectiveTimeScale(0)
      if (this.goal) { const dx = this.goal.x - p.x, dz = this.goal.z - p.z, d = Math.hypot(dx, dz), s = Math.min(d, 2.8 * dt); if (d < .05) { this.goal = undefined; this.play(this.weapon.idle, .25) } else { p.x += dx / d * s; p.z += dz / d * s; this.face = Math.atan2(dx, dz); this.play('Walking_A', .15, .9) } }
    }
    else if (this.state === 'sit') {
      if (this.timer <= 0 && this.cur === this.acts.get('Sit_Floor_Down')) { this.play('Sit_Floor_Idle', .3); this.onSfx('sit'); this.onSitDone?.(); this.onSitDone = undefined }
      if (this.timer < -.2 && (mv.len > .3 || take('jump') || take('roll') || take('use'))) this.stand()
    } else if (this.state === 'stand') { if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'hurt') { if (this.grounded) damp(.02); if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'heal') {
      damp(.001)
      const hk = 1 - this.timer / this.dur; this.liquid.scale.setScalar(THREE.MathUtils.clamp(1 - (hk - .42) / .26, .01, 1)); this.vfx -= dt
      if (hk > .4 && this.vfx <= 0) { this.vfx = .05; const a = hk * 26; skillFx.motes(p.clone().add(new THREE.Vector3(Math.cos(a) * .6, .1 + (hk - .4) * 1.6, Math.sin(a) * .6)), 2, this.blue ? 0x5aa8ff : this.brewing ? 0xd87aff : 0xffa040, .4, .06, .9, 1) }
      if (!this.healed && this.timer < this.dur * .45) { this.healed = true; if (this.blue) { this.mp = Math.min(this.max.mp, this.mp + STATS.vial); skillFx.motes(p.clone().setY(.8), 34, 0x6ab8ff, 2.4, .4, 1.1, 1.7); skillFx.flash(p, 0x4a9aff, 9); skillFx.pulse(p, 1.8, 0x5aa8ff); this.onSfx('heal', 1.3) } else if (this.brewing) { this.onTool('brew', p); skillFx.motes(p.clone().setY(.8), 40, 0xd87aff, 2.6, .4, 1.1, 1.8); skillFx.flash(p, 0xc85aff, 10); skillFx.pulse(p, 2.2, 0xd87aff); this.onSfx('holy', 1.3) } else { skillFx.motes(p.clone().setY(.8), 30, 0xffb050, 2.2, .4, 1.1, 1.6); skillFx.flash(p, 0xff9a40, 9); skillFx.pulse(p, 1.7, 0xffa040); this.hp = Math.min(this.max.hp, this.hp + this.max.heal); this.onSfx('heal') } }
      if (this.timer <= 0) this.state = 'move'
    }
    else if (this.state === 'roll') { if (this.timer <= 0) this.state = 'move'; else damp(.25) }
    else if (this.state === 'guard') {
      damp(.0005)
      if (mv.len > .05) this.face = this.moveFace(mv, camYaw); else lockFace()
      // ลดโล่: หมดเวลา หรือกดกลิ้ง/กระโดด/ฟัน/สกิลอื่น
      if (this.guardT <= 0 || peek('roll') || peek('jump') || peek('attack') || peek('skillE') || peek('skillR')) { this.guardT = 0; this.state = 'move' }
    }
    else if (this.state === 'block') { damp(.01); if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'bash') {
      const wind = this.bashT < 0; this.bashT += dt; this.castT += dt
      if (wind && this.bashT < 0) { damp(.0001); if (aim) lockFace() }
      else if (wind) { // จบจังหวะง้าง: ทะยานออก
        const s = this.dash.speed; this.riftFrom.copy(p); this.vel.set(Math.sin(this.face) * s, 0, Math.cos(this.face) * s); this.fov = this.dash.stop ? 6 : 10
        this.onSfx('dash', this.dash.stop ? .9 : 1.2); skillFx.ring(this.front(.2, .8), this.face, this.dash.stop ? 1.8 : 2.4, this.outfit.accent); impact.dust(p, 10, 3, .7)
      }
      if (this.bashT >= this.dash.time) { damp(.0005); if (this.dash.rift) { this.dash.rift = false; divine.rift(this.riftFrom.clone(), p.clone()); this.vel.multiplyScalar(.2) } }
      if (this.timer <= 0 || (this.bashT > this.dash.time + .12 && (peek('roll') || peek('jump')))) this.state = 'move'
    }
    else if (this.state === 'leap') {
      // โค้งกระโดดไปจุดหมาย ควบคุมตำแหน่งเอง ไม่ใช้แรงโน้มถ่วง
      // ย่อเก็บแรงบนพื้นก่อน แล้วพุ่งขึ้น ค้างกลางอากาศครู่หนึ่ง ก่อนดิ่งปักลงเร็ว
      const J = this.jump, before = this.leapT; this.leapT += dt; const u = THREE.MathUtils.clamp((this.leapT - J.wind) / (J.time - J.wind), 0, 1), top = J.judge ? .74 : .62
      if (before < J.wind && this.leapT >= J.wind) { this.onSfx('jump', .8); this.fov = 6; impact.dust(p, 14, 3.5, .8); skillFx.pulse(p, 1.8, this.outfit.accent) }
      const go = Math.min(1, u / .85); p.lerpVectors(this.leapFrom, this.leapTo, go * go * (3 - 2 * go)); p.y = J.height * (u < top ? 1 - (1 - u / top) ** (J.judge ? 4 : 2) : 1 - ((u - top) / (1 - top)) ** 2.6); this.vel.set(0, 0, 0)
      if (u >= 1) {
        p.y = 0; this.grounded = true; this.state = 'slam'; this.timer = .72; this.fov = 11
        this.play('X_Plant', .02, 1, true); this.onSfx('slam'); this.onSfx('boom', 1.3)
        if (!J.judge) { skillFx.slam(this.front(.45, 0), J.r, this.outfit.accent, 1.2); this.onSlam(p.clone(), J.r, Math.round(J.dmg * this.pow)) }
      }
    }
    else if (this.state === 'cast') { damp(.001); this.castT += dt; if (this.casting) this.lashCast(); if (this.timer <= 0 || (this.timer < .4 && (mv.len > .3 || peek('roll') || peek('jump') || peek('attack') || peek('skillE') || peek('skillR')))) this.state = 'move' }
    else if (this.state === 'slam') { damp(.001); if (this.timer <= 0 || (this.timer < .38 && (peek('roll') || peek('jump')))) this.state = 'move' }
    else if (this.state === 'attack') {
      damp(.004)
      // ฟันหนักชาร์จ: ปล่อยปุ่ม (หรือชาร์จเต็ม) แล้วค่อยฟาด ดาเมจตามเวลาที่ค้าง
      if (this.charging && !this.released && (!held('skillE') || this.holdT >= GS.heavyMax)) this.released = true
      if (this.holding) {
        if (this.holdT === 0) this.onSfx('chargeUp', 1.4)
        this.holdT += dt; this.dmgNow = Math.round((GS.heavyMin + (GS.heavyTop - GS.heavyMin) * this.charge) * this.pow)
        if (mv.len > .05) this.face = this.moveFace(mv, camYaw); else lockFace()
        this.cur?.setEffectiveTimeScale(0); this.vfx -= dt
        if (this.vfx <= 0 && this.blade) { this.vfx = .05; const b = this.blade.o.localToWorld(this.blade.b.clone()); skillFx.motes(b, 1 + Math.round(this.charge * 3), this.outfit.accent, .8, .5 + this.charge * .4, .5, 1); if (this.charge >= 1) impact.dust(p, 1, 2, .4) }
      } else { this.atkT += dt; this.cur?.setEffectiveTimeScale(this.atkSpeed) }
      if (this.atkCombo && mv.len > .1) { const f = this.moveFace(mv, camYaw), v = 1.6 * mv.len * slowMul * dt; p.x += Math.sin(f) * v; p.z += Math.cos(f) * v } // ขยับเท้าได้ระหว่างฟัน
      const k = this.atkK, hits = this.sw.hits, last = hits[hits.length - 1][1]
      if (this.atkCombo && take('attack', 700)) this.queued = true // กดล่วงหน้าได้ ต่อคอมโบเมื่อดาบฟาดจบ
      if (k < hits[0][0] && (aim || this.aimTarget)) { const a = aim ?? this.aimTarget!.p; this.face = Math.atan2(a.x - p.x, a.z - p.z) } // หันตามเป้าระหว่างง้าง
      if (this.hitIdx < hits.length - 1 && k > hits[this.hitIdx][1]) { this.hitIdx++; this.swingId++; this.sounded = false } // ท่าที่โดนหลายครั้ง
      if (!this.sounded && k >= hits[this.hitIdx][0]) { this.sounded = true; this.onSfx('swing', this.sw.pitch); if (this.sw.bolt) { this.onSpell('bolt', this.dmgNow, 0, this.aimTarget ?? this.markOf(aim)); this.onSfx('ray', this.sw.pitch) } const w = this.sw.wave; if (w !== undefined) { divine.wave(this.front(.6, 0), this.face, w === 'ground' ? 0 : w, w === 'ground'); this.fov = Math.max(this.fov, w === 'ground' ? 7 : 3) } }
      if (this.sw === GS.heavy && !this.struck && k >= .5) { // ดาบจมพื้น
        this.struck = true; const c = this.charge, at = this.front(2, 0); skillFx.slam(at, 1.7 + c * 1.6, this.outfit.accent, .6 + c * .7); this.fov = 4 + c * 8; this.onSfx('slam', 1.25 - c * .3); this.onQuake(.25 + c * .4)
      }
      if (this.atkCombo && k >= last && this.queued && this.combo < this.weapon.combo.length && !this.tired) this.swing(mv.len > .05 ? this.moveFace(mv, camYaw) : undefined, aim)
      else if (k >= last && (peek('roll') || peek('jump') || peek('skillQ') || peek('skillE') || peek('skillR'))) this.endAttack() // ยกเลิกท่าหลังดาบฟาดได้
      else if (this.atkCombo && k >= last + .03 && mv.len > .3 && !this.queued) { const n = this.combo; this.endAttack(); this.chain = n; this.chainT = .45 } // ฟันจบแล้วเดินต่อได้เลย คอมโบยังไม่ขาด
      else if (k >= this.sw.end) this.endAttack()
    }
    if (this.state === 'move') {
      // ทิศทางอิงกล้อง: ดันขึ้น = เดินออกจากกล้อง
      const sx = Math.sin(camYaw), cz = Math.cos(camYaw), wx = mv.x * cz + mv.y * sx, wz = -mv.x * sx + mv.y * cz
      const spd = (mv.len > .7 && !this.tired ? RUN : WALK * (this.tired ? .8 : 1)) * slowMul * (this.weapon.run ?? 1), k = this.grounded ? this.slip > 0 ? 1.7 : 22 : 5, g = 1 - Math.exp(-k * dt)
      this.vel.x += (wx * spd - this.vel.x) * g; this.vel.z += (wz * spd - this.vel.z) * g
      if (mv.len > .05) this.face = Math.atan2(wx, wz)
      const ready = this.grounded && !this.tired
      if (ready && take('jump') && this.use(STATS.stJump)) { this.vel.y = JUMP; this.grounded = false; this.play('Jump_Start', .08); this.onSfx('jump') }
      else if (ready && take('roll', 400) && this.use(STATS.stRoll)) {
        if (mv.len < .05) lockFace()
        const d = this.face; this.state = 'roll'; this.vel.x = Math.sin(d) * STATS.rollSpeed * slowMul; this.vel.z = Math.cos(d) * STATS.rollSpeed * slowMul; this.root.rotation.y = d; this.chainT = 0; this.safeT = STATS.rollInvuln + this.max.dodge; this.onRoll(); this.play('Dodge_Forward', .05, this.clipLen('Dodge_Forward') / STATS.rollTime * .92, true); this.onSfx('roll'); if (this.fx('shadow')) this.shadeT = 2; if (this.fx('mist')) { this.ghost(); this.pend.push({ at: p.clone().setY(0), t: .4, r: 2.6, dmg: this.fx('mist'), c: 0x7ae8e0 }) } this.timer = STATS.rollTime
      }
      else if (ready && take('attack')) { this.combo = this.chainT > 0 && this.chain < this.weapon.combo.length ? this.chain : 0; this.swing(mv.len > .05 ? this.face : undefined, aim) }
      else if (ready && this.cd.q <= 0 && take('skillQ')) this.skill('q', mv.len > .05 ? this.face : undefined, aim)
      else if (ready && this.cd.e <= 0 && take('skillE')) this.skill('e', mv.len > .05 ? this.face : undefined, aim)
      else if (ready && this.cd.r <= 0 && take('skillR')) this.skill('r', mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.flasks > 0 && this.hp < this.max.hp && take('heal')) { this.flasks--; this.sip(false) }
      else if (this.grounded && this.weapon.magic && this.vials > 0 && this.mp < this.max.mp && take('mana')) { this.vials--; this.sip(false, true) }
      else if (this.grounded && this.kit.brew > 0 && take('brew')) this.sip(true)
      else if (this.grounded && this.kit.bomb > 0 && take('bomb')) this.throwBomb(mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.kit.stone > 0 && take('stone')) { this.state = 'cast'; this.casting = 'stone'; this.castT = this.castN = 0; this.timer = 1.6; this.vel.set(0, 0, 0); this.play('X_Call', .1, .7, true); this.onSfx('chargeUp', 1.6) }
      else if (this.grounded) { const h = Math.hypot(this.vel.x, this.vel.z); this.play(h > 4.4 ? 'Running_A' : h > .5 ? 'Walking_A' : this.weapon.idle, .15, h > 4.4 ? Math.max(1, h / RUN) : Math.max(.7, h / WALK)) }
      else if (this.vel.y < 0) this.play('Jump_Idle', .25)
    }
    if (this.stDelay <= 0 && !['attack', 'roll', 'cast', 'leap', 'bash', 'guard'].includes(this.state)) this.st = Math.min(this.max.st, this.st + STATS.stRegen * this.max.regen * dt * (this.state === 'heal' ? .4 : 1))
    // แรงโน้มถ่วงลอยตัวนิดหน่อยที่จุดสูงสุด ให้ฟีลกระโดดแบบเกมแพลตฟอร์ม
    if (!this.grounded && this.state !== 'leap') { const g = this.vel.y > 0 && this.vel.y < 3 ? GRAV * .55 : GRAV; this.vel.y -= g * dt }
    // พุ่งเร็วมากแบ่งก้าวย่อย จะได้ไม่ทะลุบ้านกับกำแพง
    const hop = Math.max(1, Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / .3)); for (let i = 0; i < hop; i++) { p.addScaledVector(this.vel, dt / hop); if (i < hop - 1) collide(p, RADIUS, col) }
    if (this.state !== 'leap' && p.y <= 0) { if (!this.grounded && this.vel.y < -6) { this.onSfx('land'); impact.dust(p, 9, 2.6, .45, 0xd8c09a, .3) }; this.grounded = true; p.y = 0; this.vel.y = 0 }
    // เสียงเท้า: ทุกระยะก้าวตอนเดินบนพื้น เหยียบเมือกเป็นเสียงหนืด
    const hs = Math.hypot(this.vel.x, this.vel.z)
    if (this.grounded && this.state === 'move' && hs > .8) { this.stepDist += hs * dt; if (this.stepDist > (hs > 4.4 ? 1.5 : 1.05)) { this.stepDist = 0; this.onSfx(this.slow > 0 ? 'squelch' : 'step', hs > 4.4 ? 1.1 : 1); if (hs > 4.4) impact.dust(p, 2, .7, .3) } } else this.stepDist = .7
    collide(p, RADIUS, col)
    let d = this.face - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * (1 - Math.exp(-(this.state === 'roll' || this.state === 'attack' || this.state === 'bash' || this.state === 'leap' ? 34 : 20) * dt))
    this.blob.position.set(p.x, .03, p.z); const s = 1 / (1 + p.y * .25); this.blob.scale.setScalar(s); (this.blob.material as THREE.MeshBasicMaterial).opacity = .35 * s
    // กะพริบตอนอมตะหลังโดนตี
    this.root.visible = !this.hidden && (this.state === 'dead' || this.inv <= 0 || Math.floor(this.inv * 24) % 3 !== 0); this.blob.visible = !this.hidden
    this.blend(dt); this.mixer.update(dt); this.effects(dt)
  }
  /** สกิลที่ยังไม่ออกถูกยกเลิก (main.ts เก็บของที่ค้างอยู่) และเริ่มกลิ้ง (เลิกหยุดจังหวะ) */
  onCancel: () => void = () => {}; onRoll: () => void = () => {}; private wish = false; private chain = 0; private chainT = 0; private safeT = 0
  /** กดกลิ้ง = ทิ้งทุกท่าที่ทำอยู่ทันที · ลอยอยู่กลางอากาศให้กลิ้งตอนถึงพื้น */
  private dodge() {
    const s = this.state; if (s === 'leap' && this.leapT >= this.jump.wind) { if (take('roll', 250)) this.wish = true; return }
    if (this.wish) { this.wish = false; if (s === 'slam') press('roll') }
    if (this.tired || (!this.grounded && s !== 'leap') || !['attack', 'cast', 'bash', 'slam', 'guard', 'block', 'heal', 'hurt', 'leap'].includes(s) || !peek('roll', s === 'hurt' ? 400 : 250)) return
    this.unwind(); this.state = 'move'; this.grounded = true; this.root.position.y = 0
  }
  /** เก็บท่าที่ค้างครึ่งทาง: ยาที่ยังไม่ทันดื่มได้คืน */
  private unwind(back = true) {
    if (back && this.state === 'heal' && !this.healed && !this.brewing) { if (this.blue) this.vials++; else this.flasks++ }
    if (this.casting === 'hook') { const w = this.root.getObjectByName('Harpoon'); if (w) w.visible = true }
    if (this.state === 'cast') this.onCancel()
    if (this.state === 'attack') this.endAttack()
    this.healed = true; this.guardT = 0; this.casting = ''; this.lashAt = undefined; this.dash.rift = false; this.queued = false; this.wish = false; this.cur?.setEffectiveTimeScale(1)
  }
  private grass = 0
  /** หอบ: ไอน้ำออกปาก กดออกท่าไม่ติด จนฟื้นถึงเกณฑ์ */
  private gasp(dt: number) {
    if ((this.pant -= dt) <= 0) { this.pant = .55; this.onSfx('huff', 1.7); const f = this.front(.45, 1.25); skillFx.motes(f, 7, 0xd8e8f0, .7, .08, .7, .5) }
    if (this.st >= this.max.st * STATS.stBack || this.state === 'dead') { this.tired = false; return }
    if (this.state === 'move' && (['jump', 'roll', 'attack', 'skillQ', 'skillE', 'skillR'] as const).some(k => take(k))) this.denied = .3
  }
  /** เส้นดาบ แสงชาร์จ โดมโล่ และฝุ่นเท้า */
  private effects(dt: number) {
    const p = this.root.position; this.dome.tick(dt, this.guardT > 0 || this.state === 'block')
    if (this.blade) {
      this.blade.o.updateWorldMatrix(true, false); const a = this.blade.o.localToWorld(this.blade.a.clone()), b = this.blade.o.localToWorld(this.blade.b.clone()), h = this.sw.hits[this.hitIdx], k = this.atkK
      // เริ่มเส้นก่อนช่วงโดนนิดหน่อย ให้โค้งเต็มวง
      const on = (this.state === 'attack' && !this.sw.bolt && !this.holding && k > h[0] - .06 && k < h[1] + .04) || (this.state === 'bash' && !this.dash.stop && this.bashing) || (this.state === 'leap' && this.leapT > this.jump.time * .68)
      if (this.weapon.id === 'slimeWhip') { const n = this.whip.pts.length; this.trail.update(dt, this.whip.pts[n >> 1], this.whip.tip, this.lashing, 0xff8ad0) } else this.trail.update(dt, a, b, on, this.outfit.accent)
      const g = this.trail.glow; g.visible = this.state === 'attack' && this.charging && this.charge > .02 && !(this.released && k > h[1]); if (g.visible) { g.position.copy(b); g.scale.setScalar((.5 + this.charge * 1.9) * (1 + Math.sin(this.holdT * 40) * .12)); (g.material as THREE.SpriteMaterial).rotation = this.holdT * 3 }
    }
    // แสงใบดาบ เงาตามตัว พายุหมุน กรวยพุ่ง
    const skill = this.state === 'cast' || this.state === 'leap' || this.dashing || (this.state === 'slam' && this.timer > .3) || (this.state === 'attack' && !this.atkCombo), acc = this.outfit.accent, kk = this.atkK
    this.skin.glow.value.lerp(new THREE.Color(acc).multiplyScalar(skill ? this.charging ? .25 + this.charge * 1.3 : .9 : 0), Math.min(1, 12 * dt)); this.skin.u.uTime.value += dt; this.trail.glow.material.color.set(acc)
    const spinning = this.state === 'attack' && (this.sw === GS.spin || this.sw === MOON.spin) && kk > .2 && kk < .7
    skillFx.spin(spinning, p, acc); skillFx.dash(this.bashing && this.bashT < this.dash.time, p, this.face, acc, this.dash.stop ? 1.25 : this.dash.speed > 30 ? 1.1 : .75)
    this.ghostT -= dt; const air = this.state === 'leap' && this.leapT > this.jump.wind
    if ((this.bashing || air || spinning) && this.ghostT <= 0) { this.ghostT = this.dash.speed > 30 && this.bashing ? .03 : .055; this.ghost(); if (this.bashing || air) skillFx.motes(p.clone().setY(p.y + .8), 3, acc, .6, .35, .5, .3) }
    this.ghostList.forEach((g, i) => { g.t += dt; const a = Math.max(0, 1 - g.t / .32); this.ghostMat[i].uniforms.uA.value = a * .6; g.root.visible = a > 0 })
    this.fov = Math.max(0, this.fov - this.fov * 6 * dt)
    this.lash(dt)
    // ขวดยาในมือแทนดาบตอนดื่ม
    const drink = this.state === 'heal'; if (drink !== this.flask.visible) { this.flask.visible = drink; const w = this.model.getObjectByName(this.weapon.show[0]); if (w) w.visible = !drink }
    this.cape.mesh.visible = this.root.visible && this.caped; this.cape.update(dt)
    this.grass -= dt
    if (this.grounded && this.grass <= 0 && (this.state === 'roll' || this.bashing)) { this.grass = .05; impact.dust(p, 2, 1.2, .5) }
  }
  /** ดื่มยาฟื้น หรือยาพลัง */
  private sip(brew: boolean, blue = false) { this.brewing = brew; this.blue = blue; (this.liquid.material as THREE.MeshBasicMaterial).color.setRGB(...(blue ? [.25, .8, 2.2] : brew ? [1.3, .35, 1.9] : [1.8, .7, .16]) as [number, number, number]); this.state = 'heal'; this.healed = false; this.dur = this.timer = 1.1; this.vfx = 0; this.play('X_Drink', .08, 1.18, true); this.onSfx('sit', 1.6) }
  private throwBomb(want?: number, aim?: THREE.Vector3) { const t = this.aimAt(want, aim, 12), a = aim ?? t?.p; this.lashAt = undefined; this.triTo.copy(a ?? this.front(6.5, 0)).setY(0); this.state = 'cast'; this.casting = 'bomb'; this.castT = this.castN = 0; this.timer = .78; this.vel.set(0, 0, 0); this.play('Throw', .05, 1.5, true); this.onSfx('swing', 1.3) }
  private moveFace(mv: { x: number; y: number }, camYaw: number) { const sx = Math.sin(camYaw), cz = Math.cos(camYaw); return Math.atan2(mv.x * cz + mv.y * sx, -mv.x * sx + mv.y * cz) }
  /** เล็งช่วย: เลือกเป้าใกล้ที่สุดในทิศที่กดเดิน (ไม่กดทิศ = รอบตัว) แล้วหันเข้าหา */
  private pickTarget(want: number, anySide: boolean, maxGap = 4) {
    const p = this.root.position; let best: AimTarget | undefined, score = 1e9
    for (const t of this.targets()) {
      const dx = t.p.x - p.x, dz = t.p.z - p.z, gap = Math.hypot(dx, dz) - t.r; if (gap > maxGap) continue
      let a = Math.atan2(dx, dz) - want; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (!anySide && a > 1.9) continue
      const sc = gap + a * 1.5; if (sc < score) { score = sc; best = t }
    }
    return best
  }
  private endAttack() { this.state = 'move'; this.combo = 0; this.charging = false; this.released = true; this.cur?.setEffectiveTimeScale(1) }
  /** เส้นแส้ตามมือ: แกว่งเองตอนว่าง เหวี่ยงตามท่าตอนโจมตี */
  private lash(dt: number) {
    const w = this.whip, on = this.weapon.id === 'slimeWhip' && w.handle.visible && this.root.visible; w.mesh.visible = on; if (this.weapon.id !== 'slimeWhip') return
    w.handle.updateWorldMatrix(true, false); const o = w.handle.localToWorld(new THREE.Vector3(0, .42, 0)), out = w.handle.localToWorld(new THREE.Vector3(0, 1.42, 0)).sub(o).normalize(); let L: Lash | undefined
    if (this.state === 'attack') { const h = this.sw.hits, a = h[0][0], b = h[h.length - 1][1], coil = this.sw === WHIP.coil, k = (this.atkK - (a - (coil ? .06 : .1))) / (b - a + (coil ? .1 : .18)); if (k > 0 && k < 1) L = { kind: coil ? 'spin' : this.sw.clip === 'X_WhipCrack' ? 'crack' : this.sw.clip === 'X_Whip2' ? 'back' : 'sweep', k, face: this.face, reach: this.reach } }
    else if (this.casting === 'grab' && (this.state === 'cast' || this.state === 'bash')) { const k = this.castT / (WHIP.grabWind * 2); if (k < 1.15 || (this.state === 'bash' && this.bashing)) L = { kind: 'grab', k: Math.min(k, this.state === 'bash' ? .5 : 1), face: this.face, reach: 7, to: this.lashAt && this.lashAt.p.clone().setY(this.lashAt.p.y + Math.min(1.2, this.lashAt.r)) } }
    else if (this.casting === 'tri' && this.state === 'cast') { const n = Math.min(this.castN, 2), k = 1 - (WHIP.triAt[n] - this.castT) / .24, q = this.castN ? (this.castT - WHIP.triAt[this.castN - 1]) / .16 : 9, p = this.root.position; if (q < 1 || (k > 0 && k <= 1)) L = { kind: 'crack', k: q < 1 ? .82 + q * .18 : k * .82, face: this.face, reach: THREE.MathUtils.clamp(Math.hypot(this.triTo.x - p.x, this.triTo.z - p.z), 2.4, 7) } }
    w.update(dt, o, out, L, this.face); this.lashing = !!L && L.kind !== 'grab' && L.k > .12 && L.k < .9
    if (L && L.k > .2 && L.k < .85 && Math.random() < .7) skillFx.motes(w.tip.clone(), 1, [0xff7ac8, 0xffd36a, 0x7af0c0, 0x8ac0ff][Math.floor(Math.random() * 4)], .8, .1, .45, .2)
  }
  /** จังหวะของสกิลแส้ */
  private lashCast() {
    const p = this.root.position
    if (this.casting === 'fire' || this.casting === 'meteor' || this.casting === 'nova') { this.spellCast(); return }
    if (this.casting === 'reap' || this.casting === 'ball') { this.bigCast(); return }
    if (this.casting === 'slap' || this.casting === 'ripple') { this.hammerCast(); return }
    if (this.casting === 'hook' || this.casting === 'flurry' || this.casting === 'pool') { this.spearCast(); return }
    if (!this.castN && this.casting === 'bomb' && this.castT >= .3) { this.castN = 1; this.onTool('bomb', this.triTo.clone()) }
    if (!this.castN && this.casting === 'fly' && this.castT >= MOON.flyAt) { this.castN = 1; this.onMoon(Math.round(MOON.flyDmg * this.pow)); this.onSfx('ray', .9) }
    if (this.casting === 'stone') { if (Math.random() < .6) { const a = Math.random() * 6.283; skillFx.motes(p.clone().add(new THREE.Vector3(Math.cos(a), .1, Math.sin(a))), 1, 0x7affb0, .3, .1, 1, 2.4) } if (!this.castN && this.castT >= 1.1) { this.castN = 1; this.onTool('stone', p) } }
    if (this.casting === 'grab' && !this.castN && this.castT >= WHIP.grabWind) { this.castN = 1; const t = this.lashAt; this.onSfx('boing', 1.7); if (t?.pull) { this.onBurst(t.p.clone(), .2, Math.round(WHIP.grabDmg * this.pow), 0); t.pull(this.front(1.5, 0)); impact.flash(t.p.clone().setY(t.r), 2.4, 0xff9ad8) } }
    if (this.casting !== 'tri' || this.castN > 2) return
    const aim = () => { const t = this.pickTarget(this.face, true, WHIP.triRange); if (t) { this.triTo.copy(t.p).setY(0); this.face = Math.atan2(t.p.x - p.x, t.p.z - p.z) } else this.triTo.copy(this.front(4.5, 0)).setY(0) }
    if (this.castT < WHIP.triAt[this.castN] - .08) aim()
    if (this.castT < WHIP.triAt[this.castN]) return
    const k = (['fire', 'ice', 'shock'] as const)[this.castN++], c = ELEMENTS[k].c.getHex(), at = this.triTo.clone(), big = this.castN === 3 ? 1.25 : 1
    skillFx.slam(at, WHIP.triR * big, c, .9 * big); skillFx.motes(at.clone().setY(.6), 34, c, 7, .3, .8, -.8); skillFx.flash(at.clone().setY(1), c, 10); this.onSfx('beep', .6 + this.castN * .2); this.onSfx(k === 'fire' ? 'boom' : k === 'ice' ? 'crown' : 'zap'); this.onQuake(.35 * big); this.fov = 5
    this.onBurst(at, WHIP.triR * big, Math.round(WHIP.triDmg * this.pow), 5)
  }
  // ---------- สกิลแส้ ----------
  /** Q รัดเป้า: ตัวเล็กโดนกระชากมาหา ตัวใหญ่ดึงตัวเราพุ่งเข้าไป */
  private grab(want?: number, aim?: THREE.Vector3) {
    const p = this.root.position; let t = this.aimAt(want, aim, WHIP.grabRange); if (aim) t = this.targets().filter(q => Math.hypot(q.p.x - p.x, q.p.z - p.z) - q.r < WHIP.grabRange).sort((a, b) => Math.hypot(a.p.x - aim.x, a.p.z - aim.z) - Math.hypot(b.p.x - aim.x, b.p.z - aim.z))[0]
    this.lashAt = t; this.casting = 'grab'; this.castT = 0; this.castN = 0; this.vel.set(0, 0, 0); this.play('X_WhipPull', .04, 1, true); this.onSfx('swing', 1.5)
    if (t && !t.pull) { const gap = Math.hypot(t.p.x - p.x, t.p.z - p.z) - t.r; this.dash = { dmg: Math.round(WHIP.grabDmg * this.pow), time: Math.max(.08, gap / WHIP.grabSpeed), stop: true, stagger: false, speed: WHIP.grabSpeed }; this.state = 'bash'; this.bashT = -WHIP.grabWind; this.bashId++; this.timer = this.dash.time + .5 }
    else { this.state = 'cast'; this.timer = .72 }
  }
  /** R ฟาดระเบิดสามธาตุ */
  private tri(want?: number, aim?: THREE.Vector3) { this.aimAt(want, aim, WHIP.triRange); this.triTo.copy(this.front(4.5, 0)).setY(0); this.state = 'cast'; this.casting = 'tri'; this.castT = 0; this.castN = 0; this.timer = WHIP.triTime; this.vel.set(0, 0, 0); this.play('X_WhipTri', .05, 1, true); this.onSfx('chargeUp', 1.5) }
  /** ใช้สกิลตามอาวุธที่สวม */
  private skill(k: SkillKey, want?: number, aim?: THREE.Vector3) {
    if (this.weapon.magic) { this.spell(k, want, aim); return }
    this.use(STATS.stSkill[k]); this.cd[k] = this.cdOf(k); this.casting = ''; if (this.fx('tide')) this.pend.push({ at: this.root.position.clone().setY(0), t: .25, r: 3.6, dmg: this.fx('tide'), c: 0x5ae0d0 })
    if (this.weapon.id === 'dawnblade') { if (k === 'q') this.volley(want, aim); else if (k === 'e') this.riftDash(want, aim); else this.leap(want, aim, JUDGE) }
    else if (this.weapon.id === 'swordShield') { if (k === 'q') this.guard(); else if (k === 'e') this.bash(want, aim); else this.leap(want, aim) }
    else if (this.weapon.id === 'slimeWhip') { if (k === 'q') this.grab(want, aim); else if (k === 'e') { this.startSwing(WHIP.coil, 1.1, false); this.vel.set(0, 0, 0); this.fov = 7 } else this.tri(want, aim) }
    else if (this.weapon.id === 'moonScythe') { if (k === 'q') { this.aimAt(want, aim, MOON.flyRange); this.state = 'cast'; this.casting = 'fly'; this.castT = this.castN = 0; this.timer = .72; this.vel.set(0, 0, 0); this.play('X_Cut1', .05, 1.25, true); this.onSfx('swing', 1.2) } else if (k === 'e') this.crescent(); else { this.aimAt(want, aim, MOON.reapRange); this.state = 'cast'; this.casting = 'reap'; this.castT = this.castN = 0; this.timer = 1.25; this.vel.set(0, 0, 0); this.fov = 6; this.play('X_Call', .05, .95, true); this.onSfx('chargeUp', 1.1); skillFx.pulse(this.root.position, 3, 0x8ad4ff) } }
    else if (this.weapon.id === 'slimeHammer') {
      if (k === 'r') { this.aimAt(want, aim, HAMMER.ballRange); this.state = 'cast'; this.casting = 'ball'; this.castT = this.castN = 0; this.timer = 1.15; this.vel.set(0, 0, 0); this.play('X_Cut1', .05, .36, true); this.onSfx('inflate', 1.3); return }
      this.aimAt(want, aim, k === 'q' ? 4 : 8); this.state = 'cast'; this.casting = k === 'q' ? 'slap' : 'ripple'; this.castT = this.castN = 0; this.timer = k === 'q' ? .85 : 1.35; this.vel.set(0, 0, 0); this.play(k === 'q' ? 'X_Cut1' : 'X_Heavy', .05, k === 'q' ? 1.1 : 1.25, true); this.onSfx('swing', .7)
    }
    else if (this.weapon.id === 'harpoon') {
      const t = this.aimAt(want, aim, k === 'q' ? SPEAR.hookRange : k === 'e' ? 5 : SPEAR.poolRange); this.state = 'cast'; this.casting = k === 'q' ? 'hook' : k === 'e' ? 'flurry' : 'pool'; this.castT = this.castN = 0; this.vel.set(0, 0, 0)
      if (k === 'q') { this.timer = .95; this.play('Throw', .05, 1.7, true); this.onSfx('swing', 1.3) } else if (k === 'e') { this.timer = 1.1; this.fov = 5 } else { const a = aim ?? t?.p, p = this.root.position, d = a ? Math.min(SPEAR.poolRange, Math.hypot(a.x - p.x, a.z - p.z)) : 5; this.triTo.copy(this.front(d, 0)).setY(0); this.timer = 1.2; this.play('X_Call', .05, 1.2, true); this.onSfx('chargeUp', 1.2) }
    }
    else { if (k === 'q') this.spin(); else if (k === 'e') this.heavy(want, aim); else this.thrust(want, aim) }
  }
  // ---------- เวทย์ของไม้เท้า ----------
  /** ปล่อยเวทย์ (main.ts ส่งต่อให้ gadgets.ts) */
  onSpell: (k: 'bolt' | 'fire' | 'nova' | 'meteor', dmg: number, last: number, t?: AimTarget) => void = () => {}; chantK: SkillKey = 'q'; private chantFor = 0
  /** กำลังร่ายถึงไหน 0..1 (null = ไม่ได้ร่าย) */
  get chanting() { return this.state === 'cast' && this.chantFor > 0 && !this.castN && (this.casting === 'fire' || this.casting === 'meteor') ? Math.min(1, this.castT / this.chantFor) : null }
  /** เวลาร่ายหลังคิด DEX */
  chantOf(k: SkillKey) { return (this.weapon.skills[k].chant ?? 0) / this.max.chant }
  /** ปลายไม้เท้าในพิกัดโลก */
  tip() { const o = this.root.getObjectByName('EmberStaff'); if (!o) return this.front(.6, 1.2); o.updateWorldMatrix(true, false); return o.localToWorld(new THREE.Vector3(0, 1.72, 0)) }
  /** ศัตรูที่ล็อกอยู่ */
  private markOf(lock?: THREE.Vector3) { return lock && this.targets().sort((a, b) => Math.hypot(a.p.x - lock.x, a.p.z - lock.z) - Math.hypot(b.p.x - lock.x, b.p.z - lock.z))[0] }
  /** จ่ายมานาและเริ่มคูลดาวน์ตอนเวทย์ออกจริง ร่ายหลุดจึงไม่เสียอะไร */
  private spend(k: SkillKey) { this.mp = Math.max(0, this.mp - (this.weapon.skills[k].mp ?? 0)); this.cd[k] = this.cdOf(k); if (this.fx('tide')) this.pend.push({ at: this.root.position.clone().setY(0), t: .25, r: 3.6, dmg: this.fx('tide'), c: 0x5ae0d0 }) }
  private spell(k: SkillKey, want?: number, aim?: THREE.Vector3) {
    if (this.mp < (this.weapon.skills[k].mp ?? 0)) { this.dry = .35; this.onSfx('lock', .6); return }
    const t = this.aimAt(want, aim, k === 'r' ? STAFF.meteorRange : STAFF.fireRange); this.lashAt = t ?? this.markOf(aim); this.state = 'cast'; this.castT = this.castN = 0; this.vel.set(0, 0, 0); this.chantK = k; this.chantFor = this.chantOf(k)
    if (k === 'e') { this.casting = 'nova'; this.chantFor = 0; this.timer = .62; this.play('X_Heavy', .05, 2.3, true); if (this.cur) this.cur.time = .18; return }
    this.casting = k === 'q' ? 'fire' : 'meteor'; this.timer = this.chantFor + .45; this.play('X_Call', .12, this.clipLen('X_Call') * .55 / this.chantFor, true); this.onSfx('chargeUp', k === 'q' ? 1.5 : .9)
  }
  private spellCast() {
    const p = this.root.position, k = this.chantK
    if (this.casting === 'nova') { if (!this.castN && this.castT >= .16) { this.castN = 1; this.spend(k); this.onSpell('nova', Math.round(STAFF.novaDmg * this.pow), 0); this.fov = 7; this.onQuake(.4) } return }
    if (this.castN) return; const c = this.casting === 'fire' ? 0xff8a3a : 0xffb86a, t = this.lashAt; if (t) this.face = Math.atan2(t.p.x - p.x, t.p.z - p.z)
    if ((this.vfx -= 1 / 60) <= 0) { this.vfx = .04; const a = Math.random() * 6.283, r = 1.5; skillFx.motes(p.clone().add(new THREE.Vector3(Math.cos(a) * r, .1, Math.sin(a) * r)), 1, c, .4, .1, .7, 2.2); skillFx.motes(this.tip(), 1, c, .8, .2, .35, .4) }
    if (this.castT < this.chantFor) return
    this.castN = 1; this.spend(k); const fire = this.casting === 'fire'; this.play('X_Thrust', .05, 1.9, true); if (this.cur) this.cur.time = .1; this.fov = fire ? 5 : 9; this.onQuake(fire ? .2 : .4); this.onSfx(fire ? 'spit' : 'holy', .7)
    this.onSpell(fire ? 'fire' : 'meteor', Math.round((fire ? STAFF.fireDmg : STAFF.meteorDmg) * this.pow), Math.round(STAFF.lastDmg * this.pow), t)
  }
  // ---------- สกิลดาบรุ่งอรุณ ----------
  /** Q เรียกดาบแสงพุ่งหาเป้า */
  private volley(want?: number, aim?: THREE.Vector3) { this.aimAt(want, aim, DAWN.dartRange); this.state = 'cast'; this.timer = .95; this.vel.set(0, 0, 0); this.fov = 5; this.play('X_Call', .05, 1, true); divine.volley(this.root.position.clone(), this.face, this.targets()) }
  /** E พุ่งทะลุ ทิ้งรอยแสง */
  private riftDash(want?: number, aim?: THREE.Vector3) {
    this.aimAt(want, aim, DAWN.dashRange); this.dash = { dmg: DAWN.dashDmg, time: DAWN.dashTime, stop: false, stagger: false, speed: DAWN.dashSpeed, rift: true }
    this.state = 'bash'; this.bashT = -DAWN.dashWind; this.bashId++; this.timer = .5; this.vel.set(0, 0, 0); this.play('X_Thrust', .03, 1.5, true); this.onSfx('ray', .7)
  }
  /** E ของเคียว: เกี่ยวตัวเล็กเข้ามาหา แล้วหมุนฟัน */
  private crescent() { const p = this.root.position; for (const t of this.targets()) { const d = Math.hypot(t.p.x - p.x, t.p.z - p.z); if (t.pull && d < MOON.pullRange && d > 1.8) t.pull(p.clone().add(new THREE.Vector3((t.p.x - p.x) / d * 1.6, 0, (t.p.z - p.z) / d * 1.6))) } skillFx.pulse(p, MOON.pullRange, 0x8ad4ff); this.startSwing(MOON.spin, 1.1, false); this.fov = 7; this.vel.set(0, 0, 0) }
  // ---------- สกิลค้อนวุ้น ----------
  /** จังหวะของสกิล R: ชูเคียวเรียกเงาจันทร์ หรือง้างค้อนรอลูกวุ้นพองแล้วตีเต็มวง */
  private bigCast() {
    const mul = this.pow, p = this.root.position
    if (this.casting === 'reap') {
      if (this.castT < MOON.shadeAt && Math.random() < .7) { const a = Math.random() * 6.283; skillFx.motes(p.clone().add(new THREE.Vector3(Math.cos(a) * 1.6, .1, Math.sin(a) * 1.6)), 1, 0x8ad4ff, .4, .1, .7, 2.6) }
      if (!this.castN && this.castT >= MOON.shadeAt - .16) { this.castN = 1; this.onReap(Math.round(MOON.shadeDmg * mul), Math.round(MOON.reapDmg * mul)); this.onSfx('holy', .7) } return
    }
    if (!this.castN) { this.castN = 1; this.onBall(Math.round(HAMMER.ballDmg * mul), Math.round(HAMMER.popDmg * mul)) }
    if (this.castN === 1 && this.castT >= HAMMER.ballAt - .2) { this.castN = 2; this.cur?.setEffectiveTimeScale(1); if (this.cur) this.cur.time = Math.max(this.cur.time, .1); this.onSfx('swing', .6) }
    if (this.castN === 2 && this.castT >= HAMMER.ballAt - .06) { this.castN = 3; const c = 0x8ae85a, at = this.front(1.5, .9); skillFx.ring(at, this.face, 3, c); impact.flash(at, 4, 0xd8ffb0); this.onSfx('bash', .7); this.onSfx('boing', .6); this.onQuake(.5); this.fov = 9 }
  }
  /** จังหวะของ ตบกระดอน และ พื้นกระเพื่อม */
  private hammerCast() {
    const c = 0x8ae85a, H = HAMMER
    if (this.casting === 'slap' && !this.castN && this.castT >= H.slapAt) { this.castN = 1; const at = this.front(1.7, 0); skillFx.ring(this.front(1.6, .9), this.face, 3, c); skillFx.motes(at.clone().setY(.9), 34, c, 9, .4, .6, -.6); impact.flash(at.clone().setY(1), 3, 0xd8ffb0); this.onSfx('boing', .7); this.onSfx('bash', .8); this.onQuake(.4); this.fov = 5; this.onBurst(at, H.slapR, Math.round(H.slapDmg * this.pow), H.slapForce) }
    if (this.casting === 'ripple') while (this.castN < H.rippleAt.length && this.castT >= H.rippleAt[this.castN]) { const n = this.castN++, at = this.front(1.8 + n * H.rippleStep, 0); skillFx.slam(at, H.rippleR, c, .8); skillFx.motes(at.clone().setY(.4), 20, c, 6, .4, .7, .4); this.onSfx(n ? 'gloop' : 'slam', .9 + n * .15); this.onQuake(n ? .18 : .45); this.onBurst(at, H.rippleR, Math.round(H.rippleDmg * this.pow), 6) }
  }
  // ---------- สกิลฉมวก ----------
  private spearCast() {
    const c = 0x5ae0d0, S = SPEAR, mul = this.pow, w = this.root.getObjectByName('Harpoon')
    if (this.casting === 'hook') { if (w) w.visible = this.castT < S.hookAt || this.castT > .92; if (!this.castN && this.castT >= S.hookAt) { this.castN = 1; this.onHook(Math.round(S.hookDmg * mul)); this.onSfx('dash', 1.3); this.onSfx('block', 1.6); this.onQuake(.15) } }
    else if (this.casting === 'pool') { if (!this.castN && this.castT >= S.poolAt) { this.castN = 1; this.onPool(this.triTo.clone(), Math.round(S.poolDmg * mul), Math.round(S.burstDmg * mul)); this.onSfx('swell', .8); this.onQuake(.3) } }
    else while (this.castN < S.stabAt.length && this.castT >= S.stabAt[this.castN]) { const n = this.castN++, end = this.castN === S.stabAt.length; this.play('X_Thrust', .02, end ? 1.8 : 3.4, true); if (this.cur) this.cur.time = .13; const s = (n % 2 ? 1 : -1) * (end ? 0 : .3), f = this.face; this.face += s * .3; const a = this.front(1.3, 0), b = this.front(end ? 3.4 : 2.9, 0); this.face = f; for (let i = 0; i < 6; i++) skillFx.motes(a.clone().lerp(b, i / 5).setY(1 + s * .5), 2, c, 1.2, .05, .3, 0); impact.flash(b.clone().setY(1), end ? 3.2 : 1.8, 0xd8fff8); this.onSfx('swing', end ? .8 : 1.5 + n * .1); this.onSpear(a, b, end ? S.stabR + .4 : S.stabR, Math.round((end ? S.stabLast : S.stabDmg) * mul), end ? 8 : 1); if (end) { skillFx.ring(this.front(2.4, 1), this.face, 2.2, c); this.onQuake(.35) } }
  }
  // ---------- สกิลดาบสองมือ ----------
  /** Q หมุนดาบรอบตัว 2 รอบ (โดนรอบทิศ) */
  private spin() { this.startSwing(GS.spin, 1.15, false); this.fov = 7; this.vel.set(0, 0, 0) }
  /** E ฟันหนัก: กดค้างค้างท่าง้าง ปล่อยแล้วฟาด */
  private heavy(want?: number, aim?: THREE.Vector3) { this.aimAt(want, aim, 4); this.startSwing(GS.heavy, 1.1, false); this.charging = true; this.released = false; this.holdT = 0; this.vel.set(0, 0, 0) }
  /** R แทงพุ่งทะลุ */
  private thrust(want?: number, aim?: THREE.Vector3) {
    this.aimAt(want, aim, GS.thrustRange)
    this.dash = { dmg: Math.round(GS.thrustDmg * this.pow), time: GS.thrustTime, stop: false, stagger: false, speed: GS.thrustSpeed }
    this.state = 'bash'; this.bashT = -GS.thrustWind; this.bashId++; this.timer = .82; this.vel.set(0, 0, 0)
    this.play('X_Thrust', .04, 1, true); this.onSfx('guard', .8)
  }
  /** หันหาเป้า: ล็อกอยู่ > เป้าใกล้สุดในระยะ > ทิศที่กด */
  private aimAt(want: number | undefined, lock: THREE.Vector3 | undefined, range: number) {
    const p = this.root.position, t = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined, range), a = lock ?? t?.p
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    return t
  }
  /** เริ่มท่าฟัน (ทั้งคอมโบและท่าสกิล) */
  private startSwing(sw: Swing, speed: number, combo: boolean) {
    this.sw = sw; this.atkSpeed = speed; this.atkCombo = combo; this.hitIdx = 0; this.crit = combo && Math.random() < this.max.crit; this.dmgNow = Math.round(sw.dmg * (this.pow + this.edge()) * (this.crit ? STATS.crit : 1)); this.struck = false; this.charging = false; this.released = true
    this.swingId++; this.state = 'attack'; this.queued = false; this.sounded = false; this.atkT = 0; this.atkLen = this.clipLen(sw.clip)
    this.play(sw.clip, .05, speed, true)
  }
  // ---------- สกิลดาบโล่ ----------
  /** Q ยกโล่ */
  private guard() {
    this.state = 'guard'; this.guardT = this.timer = SS.guardTime
    this.play('X_Guard', .05, 1, true); this.onSfx('guard'); impact.dust(this.root.position, 6, 1.6, .4); skillFx.ring(this.front(.6, .8), this.face, 1.5, this.outfit.accent)
  }
  /** E พุ่งกระแทกโล่ไปทางเป้า */
  private bash(want?: number, lock?: THREE.Vector3) {
    this.aimAt(want, lock, SS.bashRange)
    this.dash = { dmg: Math.round(SS.bashDmg * this.pow), time: SS.bashTime, stop: true, stagger: true, speed: SS.bashSpeed }
    this.state = 'bash'; this.bashT = -SS.bashWind; this.bashId++; this.timer = .62; this.vel.set(0, 0, 0)
    this.play('X_Bash', .04, 1, true); this.onSfx('guard', .8)
  }
  /** R กระโดดไปหาเป้า (ล็อก > ใกล้สุดในระยะ > ข้างหน้า) แล้วฟาดพื้น */
  private leap(want?: number, lock?: THREE.Vector3, j = SLAM) {
    this.jump = j; const range = j.judge ? DAWN.judgeRange : SS.slamRange, p = this.root.position, t = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined, range)
    const a = lock ?? t?.p, r = lock ? 2 : t?.r ?? 0
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    const dir = new THREE.Vector3(Math.sin(this.face), 0, Math.cos(this.face))
    const dist = a ? THREE.MathUtils.clamp(Math.hypot(a.x - p.x, a.z - p.z) - r - .5, 0, range) : 5
    this.leapFrom.copy(p).setY(0); this.leapTo.copy(p).setY(0).addScaledVector(dir, dist); this.leapT = 0
    this.state = 'leap'; this.grounded = false; this.vel.set(0, 0, 0)
    this.play(j.judge ? 'X_Judge' : 'X_Leap', .04, 1, true); this.onSfx('guard', .7); if (j.judge) divine.judge(this.leapTo, j.time)
  }
  private swing(want?: number, lock?: THREE.Vector3) {
    const p = this.root.position, w = this.weapon, sw = w.combo[this.combo % w.combo.length]
    this.aimTarget = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined, w.magic ? STAFF.boltRange - 1 : undefined) // ไม่กดทิศ = เล็งเป้าใกล้สุดรอบตัว
    const a = lock ?? this.aimTarget?.p
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    this.use(w.stAttack)
    this.startSwing(sw, (sw.rate ?? w.speed) * this.max.haste, true); this.combo++
    // ก้าวเข้าหาเป้า: ไกลก้าวยาว ใกล้แทบไม่ขยับ
    const gap = a && this.aimTarget ? Math.hypot(a.x - p.x, a.z - p.z) - this.aimTarget.r : lock ? Math.hypot(lock.x - p.x, lock.z - p.z) - 2 : .4
    const lunge = w.magic ? .6 : THREE.MathUtils.clamp(gap * 3, 1, 6)
    this.vel.x = Math.sin(this.face) * lunge; this.vel.z = Math.cos(this.face) * lunge
  }
}
