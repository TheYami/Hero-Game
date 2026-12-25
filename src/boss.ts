// ราชาสไลม์สายรุ้ง: บอสห้องทุ่งหญ้า
// ท่าปกติ: ลูกบอลเด้งขอบลาน · แขนเมือกฟาด 3 จังหวะ · คลื่นเยลลี่ · โยนมงกุฎ · กระโดดทับ · พ่นบอลสไลม์
// เลือดเหลือ 70% และ 40%: ขยายตัว กระโดดไปกลางลาน แตกร่างแยกที่คลานกลับมาฮีลบอส
// เลือดเหลือ 20%: คลุ้มคลั่ง เปลี่ยนสีทุก 2 ท่า แดง=เมือกไฟ ฟ้า=พื้นลื่น เหลือง=เมือกช็อต · กระโดดทับ 5 รอบ · บอลติดพื้นแล้วระเบิด
import * as THREE from 'three'
import { ARENA_R } from './arena.ts'
import { Hop } from './gait.ts'
import { softDot, starTex } from './look.ts'
import type { Player } from './player.ts'
import type { SfxName } from './sfx.ts'
import { dangerMat, impact, shockMat } from './fx.ts'
import { press } from './nature.ts'
import { SWORD_SHIELD as SS } from './weapons.ts'
import { JellyWave, SlimeArm, waveMat } from './slimefx.ts'

export const BOSS_NAME = 'ราชาสไลม์สายรุ้ง'
export const BOSS = {
  hp: 4600, radius: 2,
  splitAt: [.75, .45], rageAt: .35, /** เลือดต่ำกว่านี้เริ่มต่อท่าเป็นคอมโบ */ comboAt: .72, minis: [8, 10], miniHp: 30, miniHeal: .01, miniSpeed: 1.7, miniTouch: 8,
  roll: 32, bounces: 3, stun: 2.2, arm: 25, armSlam: 38, armLen: 6.8, wave: 24, waveSpeed: 8.5, waveGap: .95, crown: 22, bare: 1.3, slam: 42, ball: 19, redBall: 20, blast: 30, splitLand: 28,
  /** พลังที่ดูดคืนจากอัศวินทั้งสาม */ blade: 24, thorn: 26, bolt: 26,
  puddleLife: [5, 10] as [number, number], puddleSlow: .5, redFuse: 3,
  burn: 6, zap: 12,
}
type Co = Generator<number, void, unknown>
const RED = new THREE.Color(1, .14, .08)
/** สีตอนคลุ้มคลั่ง: a เนื้อข้างใน b แสงเดือด c สีเอฟเฟกต์ */
export type Element = 'fire' | 'ice' | 'shock'
export const ELEMENTS: Record<Element, { a: THREE.Color; b: THREE.Color; c: THREE.Color }> = {
  fire: { a: new THREE.Color(.62, .012, .015), b: new THREE.Color(1, .2, .03), c: RED },
  ice: { a: new THREE.Color(.01, .13, .55), b: new THREE.Color(.25, .85, 1), c: new THREE.Color(.2, .7, 1) },
  shock: { a: new THREE.Color(.5, .2, 0), b: new THREE.Color(1, .85, .08), c: new THREE.Color(1, .8, .1) },
}
/** สีเมือกบนพื้นของแต่ละธาตุ เข้มไว้ก่อน แสงในลานทำให้ซีดลง */
export const PUDDLE: Record<Element, THREE.Color> = { fire: new THREE.Color(.75, .05, .01), ice: new THREE.Color(.05, .36, .72), shock: new THREE.Color(.68, .4, .01) }
const HOT_A = { value: ELEMENTS.fire.a.clone() }, HOT_B = { value: ELEMENTS.fire.b.clone() }
type Move = 'roll' | 'arms' | 'wave' | 'crown' | 'jump' | 'spit' | 'blades' | 'thorns' | 'storm'
/** เวทธาตุบนพื้น (ElementFx ของ slimeknight.ts ส่งเข้ามาตอนสร้างเกม) */
export interface Magic { mark(at: THREE.Vector3, w: number, dur: number, then?: () => void, l?: number, yaw?: number): unknown; cut(at: THREE.Vector3, yaw: number, speed?: number): void; spike(at: THREE.Vector3, dmg: number): void; bolt(at: THREE.Vector3, dmg: number, r?: number): void; clear(): void }
const DUST = new THREE.Color(.55, .45, .3), GLOW = new THREE.Color(.8, 1, .9)
/** วัสดุสไลม์แบบวุ้นใส: มองทะลุเข้าไปเห็นสีรุ้งชั้นลึก ฟองอากาศลอย และแก่นเรืองแสง
 *  ทุกอย่างข้างในคำนวณจากเส้นสายตาที่หักเหเข้าไปในทรงกลม จึงเลื่อนตามมุมกล้องเหมือนมีมิติจริง
 *  k = รัศมีของก้อน (ลูกบอลเล็กกว่าตัวบอส) */
export function slimeMat(rage = 0, k = 1, hot = { a: HOT_A, b: HOT_B }) {
  const u = { uTime: { value: 0 }, uRage: { value: rage }, uFlash: { value: 0 } }
  const m = new THREE.MeshPhysicalMaterial({ roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .75 })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uK: { value: 1 / k }, uHotA: hot.a, uHotB: hot.b })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vCamO, vNo; uniform float uK, uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 o1 = position * uK; transformed += normal * (sin(o1.x * 5. + uTime * 2.6) * sin(o1.y * 6. - uTime * 3.1) * sin(o1.z * 5. + uTime * 2.2)) * .022 / uK;
        vObj = o1; vNo = normal; vCamO = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz * uK;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj, vCamO, vNo; uniform float uTime, uRage, uFlash; uniform vec3 uHotA, uHotB;
      vec3 hsv(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.,2./3.,1./3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
      vec3 rainbow(vec3 p){ return hsv(vec3(fract(p.y * .3 + atan(p.z, p.x) / 6.2832 + uTime * .05 + sin(p.x * 2.5 + uTime * .7) * .05), .85, .92)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 rd = refract(normalize(vObj - vCamO), normalize(vNo), .78);
      float bq = dot(vObj, rd), thick = clamp(-2. * bq, 0., 2.) * .5;
      vec3 deep = vObj + rd * thick * .9;
      vec3 rb = mix(rainbow(vObj), rainbow(deep), .55);
      // แก่นเรืองแสงกลางตัว
      vec3 cp = vObj - vec3(0., -.05, 0.); float cd = length(cp + rd * max(-dot(cp, rd), 0.)), core = exp(-cd * cd * 7.);
      // ฟองอากาศลอยขึ้น
      float bub = 0., bubHi = 0.;
      for (int i = 0; i < 9; i++) {
        float f = float(i), y = fract(f * .37 + uTime * (.05 + f * .006)); float rr = (.25 + .45 * fract(f * .618)) * sqrt(max(0., 1. - pow(y * 1.4 - .5, 2.)));
        vec3 c = vec3(sin(f * 2.4 + uTime * .2) * rr, y * 1.4 - .5, cos(f * 2.4 + uTime * .2) * rr) - vObj; float tc = dot(c, rd), R = .045 + .05 * fract(f * .73);
        if (tc > 0.) { vec3 q = rd * tc - c; float d = length(q) / R; bub += smoothstep(1.05, .85, d) * smoothstep(.45, 1., d) * exp(-tc * .7); bubHi += smoothstep(.32, .1, length(q / R - vec3(-.3, .4, 0.))) * exp(-tc * .5); }
      }
      // คลุ้มคลั่ง: ข้างในเป็นลาวาเดือด
      float lava = sin(deep.x * 7. + uTime * 2.) * sin(deep.y * 8. - uTime * 3.) * sin(deep.z * 7. + uTime * 1.6); lava = smoothstep(.25, .75, abs(lava));
      vec3 hot = mix(uHotA, uHotB, lava);
      vec3 jelly = mix(rb, hot, uRage);
      diffuseColor.rgb = jelly * mix(1., .5, thick * .6);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.4);
      totalEmissiveRadiance += jelly * (.05 + .12 * (1. - thick)) + mix(vec3(1., .9, .75) * .16, uHotB * (.8 + .4 * sin(uTime * 9.)), uRage) * core
        + (bub * .32 + bubHi * .8) * mix(vec3(1.), mix(uHotB, vec3(1.), .5), uRage) + fr * mix(mix(rb, vec3(1.), .5), uHotB, uRage) * .4 + uFlash * mix(jelly, vec3(1.), .45);`)
  }
  m.customProgramCacheKey = () => 'slime3'; m.userData.rim = true // มี shader ของตัวเอง
  return { m, u }
}

/** ตัวสไลม์: โดมวุ้นฐานบานออกแนบพื้น ตากลมเงามีประกาย แก้มแดง */
function slimeBody(mat: THREE.Material, crown: boolean) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 64, 44), p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = THREE.MathUtils.smoothstep(-y, .05, .6), a = Math.atan2(z, x)
    if (y < 0) { const h = Math.hypot(x, z) || 1e-4, want = Math.min(1.06 + Math.sin(a * 5) * .035 + Math.sin(a * 3 + 1) * .03, h / .82), k = THREE.MathUtils.lerp(1, want / h, low); p.setXYZ(i, x * k, Math.max(y, -.55), z * k) }
  }
  geo.computeVertexNormals()
  const body = new THREE.Mesh(geo, mat); body.position.y = .55; body.castShadow = true; body.name = 'dome'; g.add(body)
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x160c2a, roughness: .08, clearcoat: 1, envMapIntensity: 1.4 }), shine = new THREE.MeshBasicMaterial({ color: 0xffffff }), blush = new THREE.MeshBasicMaterial({ color: 0xff6a9a, transparent: true, opacity: .4, depthWrite: false })
  const iris = new THREE.MeshBasicMaterial({ color: 0x6a4bd8, transparent: true, opacity: .75 })
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(.145, 24, 18), eyeMat); e.scale.set(1, 1.55, .55); e.position.set(s * .33, .78, .9); e.rotation.set(-.18, s * .3, 0); g.add(e)
    const ir = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), iris); ir.scale.set(1, .7, .3); ir.position.set(s * .345, .67, .985); g.add(ir)
    const h = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), shine); h.position.set(s * .33 + .045, .88, .965); h.scale.z = .5; g.add(h)
    const h2 = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), shine); h2.position.set(s * .33 - .05, .72, 1.0); g.add(h2)
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(.035, .24, 4, 10), eyeMat); br.name = 'brow'; br.position.set(s * .3, 1.06, .87); br.rotation.set(-.5, 0, s * -1.05); br.visible = false; g.add(br)
    const ch = new THREE.Mesh(new THREE.CircleGeometry(.1, 20), blush); ch.scale.set(1.3, .75, 1); ch.position.set(s * .56, .58, .855); ch.rotation.y = s * .58; g.add(ch)
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 6, 16, Math.PI), eyeMat); mouth.position.set(0, .56, .97); mouth.rotation.z = Math.PI; mouth.name = 'smile'; g.add(mouth)
  // ปากอ้า (ซ่อนไว้ ใช้ตอนง้างพ่นบอล) ข้างในมีแสงเรือง
  const open = new THREE.Group(); open.name = 'mouth'; open.position.set(0, .48, .93); open.visible = false
  const hole = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0x14081e })); hole.scale.set(1.25, 1, .45); open.add(hole)
  const glow = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0xbfffe0 })); glow.name = 'glow'; glow.position.z = .05; glow.scale.set(1.2, .9, .4); open.add(glow)
  g.add(open)
  if (crown) {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffbe3a, metalness: 1, roughness: .28, envMapIntensity: 1.5, emissive: 0x4a2600, emissiveIntensity: .4, side: THREE.DoubleSide }), gemM = (c: number) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: .45, roughness: .04, clearcoat: 1, flatShading: true, envMapIntensity: 2 })
    const c = new THREE.Group(); c.name = 'crown'; c.position.y = 1.44; c.rotation.x = -.12
    // วงมงกุฎยอดแหลมโค้ง 6 ยอด
    const N = 72, pos: number[] = [], idx: number[] = []
    for (let i = 0; i <= N; i++) { const a = i / N * 6.283, pk = Math.pow(Math.abs(Math.cos(a * 3)), 2.2), top = .1 + pk * .3; for (const [y, r] of [[-.1, .45], [.04, .455], [top, .455 + (top + .1) * .16]]) pos.push(Math.sin(a) * r, y, Math.cos(a) * r); if (i < N) for (const o of [0, 1]) { const q = i * 3 + o; idx.push(q, q + 3, q + 1, q + 1, q + 3, q + 4) } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setIndex(idx); cg.computeVertexNormals(); c.add(new THREE.Mesh(cg, gold))
    for (const y of [-.1, .05]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.458, .028, 10, 48), gold); t.rotation.x = Math.PI / 2; t.position.y = y; c.add(t) }
    const velvet = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 12, 0, 6.283, 0, 1.5), new THREE.MeshStandardMaterial({ color: 0xb3203a, roughness: .9 })); velvet.scale.y = .5; velvet.position.y = -.06; c.add(velvet)
    const gems = [gemM(0x3fc8ff), gemM(0xff4a7a), gemM(0x58e08a)]
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * 6.283, b = new THREE.Mesh(new THREE.SphereGeometry(.055, 16, 12), gold); b.position.set(Math.sin(a) * .54, .44, Math.cos(a) * .54); c.add(b)
      const j = new THREE.Mesh(new THREE.OctahedronGeometry(i ? .055 : .1), gems[i % 3]); j.scale.z = .6; j.position.set(Math.sin(a) * .475, i ? -.02 : .08, Math.cos(a) * .475); j.rotation.y = a; c.add(j)
    }
    c.traverse(o => { o.castShadow = true }); g.add(c)
  }
  return g
}

interface Mini { g: THREE.Group; hp: number; state: 'fly' | 'crawl'; t: number; from: THREE.Vector3; to: THREE.Vector3; hop: number; spd: number }
interface Ball { m: THREE.Mesh; vel: THREE.Vector3; red: boolean; travel: number; range: number; stuck: number }
interface Puddle { m: THREE.Mesh; life: number; max: number; r: number; el?: Element; t: number }
/** มงกุฎที่ลอยอยู่ในลาน: พุ่งออก หยุดหมุน แล้ววกกลับ */
interface Fly { phase: 'out' | 'hover' | 'back'; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; mid: THREE.Vector3; left: number; hit: boolean }
interface Fx { m: THREE.Mesh; t: number; dur: number; from: number; to: number; press?: boolean }

export class KingSlime {
  root = new THREE.Group(); hp = BOSS.hp; active = false; dead = false; rage = 0
  /** ส่วนที่อยู่บนฉาก (ร่างแยก บอล เมือก เอฟเฟกต์) */
  fx = new THREE.Group()
  onShake: (v: number) => void = () => {}
  onDefeat: () => void = () => {}
  /** ผู้เล่นฟันโดน (ใช้หยุดจังหวะสั้น ๆ ให้รู้สึกหนัก) */
  onHit: () => void = () => {}
  onSfx: (n: SfxName, at: THREE.Vector3, vol?: number, pitch?: number) => void = () => {}
  private body: THREE.Group; private mat = slimeMat(); private miniMat = slimeMat(); private ballMat = slimeMat(0, .42); private redMat = slimeMat(1, .42)
  private shadow: THREE.Mesh; private ring: THREE.Mesh
  private hop = new Hop(.5, .95, .3); private size = 1; private sq = new THREE.Vector2(1, 1); private yaw = 0; private y = 0; private flash = 0
  private co?: Co; private wait = 0; private dt = 0; private t = 0
  private splits = 0; private minis: Mini[] = []; private balls: Ball[] = []; private puddles: Puddle[] = []; private effects: Fx[] = []
  private lastSwing = -1; private lastBash = -1; private moving = false
  /** เอนตัวหน้า-หลัง (ท่าง้าง) และประกายบอกจังหวะหลบ */
  private lean = 0; private glint: THREE.Sprite; private glintT = 0
  /** ปากอ้า 0..1 */
  /** คิ้วขมวดตอนคลุ้มคลั่ง */
  private brows: THREE.Object3D[] = []
  private mouthK = 0; private mouth!: THREE.Object3D; private smile!: THREE.Object3D; private mouthGlow!: THREE.Mesh
  /** ทิ้งเมือกตามทางที่บอสเคลื่อนที่ */
  private trail = 0; private lastPos = new THREE.Vector3()
  private sfx(n: SfxName, at = this.pos, vol = 1, pitch = 1) { this.onSfx(n, at.clone().setY(1), vol, pitch) }
  private burst: Burst
  private arm: SlimeArm; private armMat = slimeMat(0, 2.6); private waves: JellyWave[] = []
  /** มุมกลิ้งตอนเป็นลูกบอล และเวลามึนที่เหลือ */
  private rollA = 0; private ballK = 0; private dome!: THREE.Object3D; private round = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), this.mat.m); private stunT = 0; private stars = new THREE.Group()
  private crown!: THREE.Object3D; private crownOut!: THREE.Object3D; private fly?: Fly; private crownY = 0; private crownSpin = 0
  private el: Element = 'fire'; private turns = 0; private last?: Move; private burnT = 0
  private get hue() { return ELEMENTS[this.el].c }
  constructor(private hero: Player) {
    this.hop.onLand = () => { this.sfx('plop', this.pos, .9, .7); impact.dust(this.pos, 14, 4.5, .8); this.onShake(.14) }
    this.body = slimeBody(this.mat.m, true); this.root.add(this.body)
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2
    this.ring = new THREE.Mesh(new THREE.CircleGeometry(1, 72), dangerMat()); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false
    this.burst = new Burst(400); this.fx.add(this.shadow, this.ring, this.burst.points)
    this.body.rotation.order = 'YXZ'
    this.body.traverse(o => { if (o.name === 'brow') this.brows.push(o) }); this.mouth = this.body.getObjectByName('mouth')!; this.smile = this.body.getObjectByName('smile')!; this.mouthGlow = this.mouth.getObjectByName('glow') as THREE.Mesh
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xfff6c8, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.glint.visible = false; this.glint.renderOrder = 10; this.fx.add(this.glint)
    this.dome = this.body.getObjectByName('dome')!; this.round.position.y = .55; this.round.castShadow = true; this.body.add(this.round)
    this.arm = new SlimeArm(this.armMat.m); this.crown = this.body.getObjectByName('crown')!; this.crownOut = this.crown.clone(); this.crownOut.visible = false
    for (let i = 0; i < 3; i++) this.stars.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xffe070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })))
    this.fx.add(this.arm.mesh, this.crownOut, this.stars)
    this.reset()
  }
  /** มงกุฎไม่อยู่บนหัว: ฟันแล้วแรงขึ้น */
  get bare() { return !!this.fly }
  /** เก็บของที่ท่ากำลังใช้อยู่ (ตอนโดนขัด ตาย หรือเริ่มใหม่) มงกุฎที่ลอยอยู่จะบินกลับมาเอง */
  private tidy() { this.magic?.clear(); this.twist = 0; this.arm.hide(); this.rollA = 0; this.stunT = 0; this.crownY = 0; this.crownSpin = 0; this.body.position.set(0, this.y, 0); this.ring.visible = false; this.mouthK = 0 }
  private dropCrown() { this.fly = undefined; this.crownOut.visible = false; this.crown.visible = true }
  private clearWaves() { for (const w of this.waves) { this.fx.remove(w.mesh); w.mesh.geometry.dispose() } this.waves = [] }
  get maxHp() { return BOSS.hp }
  get pos() { return this.root.position }
  get hitR() { return BOSS.radius * this.size * this.sq.x }
  get airborne() { return this.y > 1.6 }
  /** จุดที่ล็อกเป้า */
  get focus() { return new THREE.Vector3(this.pos.x, this.y + BOSS.radius * this.size * .9, this.pos.z) }

  /** เป้าให้ผู้เล่นเล็งช่วยตอนฟัน */
  targets() {
    const list: { p: THREE.Vector3; r: number }[] = []
    if (this.active && !this.dead && this.hp > 0 && !this.airborne && this.root.visible) list.push({ p: this.pos, r: this.hitR })
    for (const m of this.minis) if (m.state === 'crawl') list.push({ p: m.g.position, r: .5 })
    return list
  }
  reset() {
    for (const m of this.minis) this.fx.remove(m.g); for (const b of this.balls) this.fx.remove(b.m); for (const p of this.puddles) this.fx.remove(p.m); for (const e of this.effects) this.fx.remove(e.m)
    this.minis = []; this.balls = []; this.puddles = []; this.effects = []; this.clearWaves(); this.dropCrown(); this.tidy(); this.el = 'fire'; this.turns = 0; this.last = undefined
    this.hp = BOSS.hp; this.rage = 0; this.splits = 0; this.size = 1; this.sq.set(1, 1); this.active = false; this.co = undefined; this.ring.visible = false; this.lean = 0; this.glintT = 0; this.glint.visible = false; this.mouthK = 0; this.trail = 0; this.moving = false
    this.mat.u.uRage.value = 0; this.root.position.set(0, 0, -2); this.lastPos.set(0, 0, -2); this.y = 40; this.yaw = 0; this.root.visible = !this.dead; this.shadow.visible = false
  }
  /** วางเอฟเฟกต์ทุกชนิดไว้ครั้งหนึ่งตอนโหลด เพื่อเตรียม shader (เรียก reset ต่อเพื่อเก็บกวาด) */
  warm() {
    const at = new THREE.Vector3(); this.puddle(at); this.ring.visible = true; this.y = 0
    this.arm.pose(at, 0, 0, 3); this.crownOut.visible = true; this.stunT = 9; const w = new JellyWave(at, 3, 1, 99, null); this.waves.push(w); this.fx.add(w.mesh)
    this.effects.push({ m: new THREE.Mesh(new THREE.CircleGeometry(1, 8), shockMat(RED.clone())), t: 0, dur: 1, from: 1, to: 1 }, { m: new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), t: 0, dur: 1, from: 1, to: 1 })
    for (const e of this.effects) this.fx.add(e.m)
  }
  /** เริ่มสู้ (ไม่เริ่มซ้ำระหว่างท่าตายที่เลือดหมดแล้ว) */
  start() { if (this.dead || this.active || this.hp <= 0) return; this.active = true; this.co = this.brain() }

  // ---------- เดินเกมทีละเฟรม ----------
  update(dt: number) {
    this.dt = dt; this.t += dt;
    for (const u of [this.mat.u, this.miniMat.u, this.ballMat.u, this.redMat.u, this.armMat.u]) u.uTime.value = this.t
    this.armMat.u.uRage.value = this.rage; HOT_A.value.lerp(ELEMENTS[this.el].a, Math.min(1, dt * 6)); HOT_B.value.lerp(ELEMENTS[this.el].b, Math.min(1, dt * 6))
    this.flash = Math.max(0, this.flash - dt * 6); this.mat.u.uFlash.value = this.flash * .32
    if (this.co) {
      this.wait -= dt
      while (this.co && this.wait <= 0) { const r = this.co.next(); if (r.done) { this.co = undefined; break } if (r.value <= 0) { this.wait = 0; break } this.wait = r.value }
    }
    this.hop.tick(dt)
    // หันหน้าและเด้งดึ๋งตามจังหวะหายใจ
    const breathe = 1 + Math.sin(this.t * 3.2) * .03, s = BOSS.radius * this.size
    this.body.scale.set(s * this.sq.x * breathe, s * this.sq.y * this.hop.sq / breathe, s * this.sq.x * breathe)
    this.sq.lerp(new THREE.Vector2(1, 1), 1 - Math.pow(.02, dt))
    this.body.rotation.y = this.yaw + this.twist; this.body.rotation.x = this.lean + this.rollA + this.hop.lean * .7; this.body.position.y = this.y + this.hop.y
    if (this.rollA) { // กลิ้งรอบกลางตัว ไม่ใช่รอบฐาน
      const c = s * .55, sn = Math.sin(this.rollA) * c; this.ballK = Math.min(1, this.ballK + dt * 7); this.body.position.set(-Math.sin(this.yaw) * sn, this.y + c * (1 - Math.cos(this.rollA)) + s * .45 * this.ballK, -Math.cos(this.yaw) * sn)
    } else { this.body.position.z = 0; this.ballK = 0 }
    this.dome.visible = !this.rollA; this.round.visible = !this.dome.visible
    this.crown.position.y = 1.44 + this.crownY; this.crown.rotation.set(-.12 + (this.stunT > 0 ? .3 : 0), this.crownSpin, this.stunT > 0 ? .35 : 0); this.crown.scale.setScalar(this.crownY < -.1 ? .75 : 1)
    this.stunT -= dt; this.stars.visible = this.stunT > 0
    if (this.stars.visible) this.stars.children.forEach((o, i) => { const a = this.t * 4 + i * 2.094; o.position.set(this.pos.x + Math.cos(a) * s * .7, this.y + s * 1.95 + Math.sin(a * 2) * .15, this.pos.z + Math.sin(a) * s * .7); o.scale.setScalar(1.1) })
    this.lean *= Math.pow(.004, dt)
    for (const b of this.brows) b.visible = this.rage > .4
    this.mouth.visible = this.mouthK > .03; this.smile.visible = !this.mouth.visible; this.mouth.scale.set(.4 + this.mouthK * .9, .2 + this.mouthK * 1.1, 1)
    ;(this.mouthGlow.material as THREE.MeshBasicMaterial).color.set(this.rage ? this.hue : new THREE.Color(0xbfffe0)).multiplyScalar(.7 + Math.sin(this.t * 30) * .3 * this.mouthK)
    // เมือกตามทาง: ทุกครั้งที่ไถลบนพื้นไปได้ราว 1.6 หน่วย ทิ้งไว้หนึ่งกอง
    if (this.active && !this.dead && this.y < .5) {
      const dx = this.pos.x - this.lastPos.x, dz = this.pos.z - this.lastPos.z, d = Math.hypot(dx, dz)
      if (d < 3) this.trail += d
      if (this.trail > (this.rollA ? 3.6 : 1.6) && d > 0) { this.trail = 0; this.puddle(this.pos.clone().add(new THREE.Vector3(-dx / d, 0, -dz / d).multiplyScalar(this.hitR * .6))); this.sfx('plop', this.pos, .45) }
    }
    this.lastPos.copy(this.pos)
    // ประกายเหนือหัวบอส = จังหวะกดกลิ้ง
    if (this.glintT > 0) {
      this.glintT -= dt; const k = 1 - this.glintT / .4, top = BOSS.radius * this.size * this.sq.y * 1.9 + this.y + .4
      this.glint.visible = this.glintT > 0; this.glint.position.set(this.pos.x, top, this.pos.z); this.glint.scale.setScalar(Math.sin(Math.min(k * 1.6, 1) * Math.PI / 2) * 3.4 * (1 - Math.max(0, k - .6) / .4))
      ;(this.glint.material as THREE.SpriteMaterial).rotation = k * 1.2
    }
    this.shadow.visible = this.root.visible && this.active; this.shadow.position.set(this.pos.x, .04, this.pos.z)
    const sh = s * 1.1 / (1 + this.y * .08); this.shadow.scale.setScalar(sh / (1 + this.hop.y * .15)); (this.shadow.material as THREE.MeshBasicMaterial).opacity = .4 / (1 + this.y * .1)
    // กันผู้เล่นทะลุตัวบอส
    const hp = this.hero.root.position
    if (this.root.visible && !this.airborne && this.active) { const dx = hp.x - this.pos.x, dz = hp.z - this.pos.z, d = Math.hypot(dx, dz) || 1e-3, R = this.hitR * .92 + .35; if (d < R && hp.y < this.y + s * 1.4) { hp.x = this.pos.x + dx / d * R; hp.z = this.pos.z + dz / d * R } }
    this.tickMinis(dt); this.tickBalls(dt); this.tickPuddles(dt); this.tickFx(dt); this.tickWaves(dt); this.tickCrown(dt); this.burst.update(dt)
    this.checkPlayerHits(); this.pressGrass()
  }
  /** หญ้าล้มใต้บอส เมือก ร่างแยก และในวงเตือน (วงกับเมือกจึงเห็นชัด ไม่ถูกหญ้าบัง) */
  private pressGrass() {
    if (this.root.visible && this.active && this.y < 1.2) press.stamp(this.pos.x, this.pos.z, this.hitR * 1.15)
    if (this.ring.visible) press.stamp(this.ring.position.x, this.ring.position.z, this.ring.scale.x * 1.1, .95)
    for (const p of this.puddles) press.stamp(p.m.position.x, p.m.position.z, p.m.scale.x * 1.3)
    for (const m of this.minis) if (m.g.position.y < .3) press.stamp(m.g.position.x, m.g.position.z, .75, .9)
    for (const b of this.balls) press.stamp(b.m.position.x, b.m.position.z, b.stuck >= 0 ? 1 : .6, .9)
    if (this.arm.mesh.visible) press.stamp(this.arm.tip.x, this.arm.tip.z, 1.1, .8)
    if (this.fly) press.stamp(this.crownOut.position.x, this.crownOut.position.z, 1.4, .85)
    for (const e of this.effects) if (e.press) press.stamp(e.m.position.x, e.m.position.z, e.m.scale.x, .8 * (1 - e.t / e.dur))
  }

  // ---------- ผู้เล่นฟันบอสหรือร่างแยก ----------
  private checkPlayerHits() {
    const h = this.hero, p = h.root.position, f = h.facing, reach = h.reach, arc = h.arc
    this.checkBash()
    if (!h.swinging || h.swingId === this.lastSwing) return
    const inArc = (x: number, z: number, r: number) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d - r > reach) return false; if (d < r + .3) return true; let a = Math.atan2(dx, dz) - f; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < arc }
    let hit = false
    if (this.active && !this.dead && !this.airborne && this.hp > 0 && inArc(this.pos.x, this.pos.z, this.hitR)) { this.damage(h.swingDamage); hit = true }
    for (const m of [...this.minis]) if (m.state === 'crawl' && inArc(m.g.position.x, m.g.position.z, .55)) { m.hp -= h.swingDamage; hit = true; if (m.hp <= 0) this.popMini(m); else this.sfx('squish', m.g.position, .6) }
    if (hit) { this.lastSwing = h.swingId; this.onHit() }
  }
  // การพุ่งของผู้เล่น (โล่กระแทก / แทงพุ่ง): แต่ละเป้าโดนครั้งเดียวต่อการพุ่ง
  private dashHits = new Set<object>()
  private checkBash() {
    const h = this.hero, p = h.root.position, D = h.dash
    if (!h.bashing) return
    if (h.bashId !== this.lastBash) { this.lastBash = h.bashId; this.dashHits.clear() }
    const near = (x: number, z: number, r: number) => Math.hypot(x - p.x, z - p.z) < r + .9
    let got = false
    if (!this.dashHits.has(this) && this.active && !this.dead && !this.airborne && this.hp > 0 && near(this.pos.x, this.pos.z, this.hitR)) {
      this.dashHits.add(this); got = true; this.damage(D.dmg); this.sfx('bash')
      if (D.stagger && this.moving && !this.rage && this.hp > 0) this.stagger()
    }
    for (const m of [...this.minis]) if (!this.dashHits.has(m) && m.state === 'crawl' && near(m.g.position.x, m.g.position.z, .55)) { this.dashHits.add(m); got = true; m.hp -= D.dmg; if (m.hp <= 0) this.popMini(m) }
    if (got) { h.bashHit(); this.onHit() }
  }
  private smitten = new Set<number>()
  /** โดนพลังของดาบรุ่งอรุณ (ห้องทดสอบ) key = ชุดการโจมตี โดนตัวจริงชุดละครั้ง */
  smite(at: THREE.Vector3, R: number, dmg: number, key: number) {
    let n = 0
    if (!this.smitten.has(key) && this.active && !this.dead && !this.airborne && this.hp > 0 && Math.hypot(this.pos.x - at.x, this.pos.z - at.z) - this.hitR < R) { if (this.smitten.size > 60) this.smitten.clear(); this.smitten.add(key); this.damage(dmg); n++ }
    for (const m of [...this.minis]) if (m.state === 'crawl' && Math.hypot(m.g.position.x - at.x, m.g.position.z - at.z) < R + .5) { this.popMini(m); n++ }
    return n
  }
  /** R กระโดดฟาดพื้นของผู้เล่น: ดาเมจบอสในวง ร่างแยกในวงแตกหมด */
  playerSlam(at: THREE.Vector3, R = SS.slamR, dmg = this.hero.slamDmg) {
    this.shockwave(at, R + .5, .35, new THREE.Color(1, .85, .5)); this.burst.emit(at.clone().setY(.3), 36, DUST, 7, true)
    let hit = false
    if (this.active && !this.dead && !this.airborne && this.hp > 0 && Math.hypot(this.pos.x - at.x, this.pos.z - at.z) - this.hitR < R) { this.damage(dmg); hit = true }
    for (const m of [...this.minis]) if (m.state === 'crawl' && Math.hypot(m.g.position.x - at.x, m.g.position.z - at.z) < R + .5) { this.popMini(m); hit = true }
    if (hit) this.onHit()
  }
  /** เสียท่า: ยกเลิกท่าที่ทำอยู่ เซไปครู่หนึ่ง แล้วคิดท่าใหม่ */
  private stagger() {
    this.moving = false; this.y = 0; this.tidy(); this.lean = -.3; this.glintT = 0
    this.co = this.staggered(); this.wait = 0
  }
  private *staggered(): Co {
    this.sfx('squish', this.pos, 1, .6)
    yield* this.over(.9, k => { this.sq.set(1 + Math.sin(k * 24) * .12 * (1 - k), 1 - Math.sin(k * 24) * .1 * (1 - k)); this.body.position.x = Math.sin(k * 40) * .08 * (1 - k) })
    this.body.position.x = 0
    yield .3
    yield* this.loop()
  }
  damage(n: number) {
    if (this.bare) { n = Math.round(n * BOSS.bare); this.burst.emit(this.focus, 16, new THREE.Color(1, .75, .2), 6) }
    this.hp = Math.max(0, this.hp - n); this.flash = 1; this.sq.set(1.08, .9); this.sfx('squish')
    const d = this.hero.root.position.clone().sub(this.pos).setY(0).normalize().multiplyScalar(this.hitR)
    impact.flash(this.pos.clone().add(d.clone().multiplyScalar(1.02)).setY(this.y + 1.1), n >= 70 ? 3.6 : 2.4, this.rage ? 0xffb070 : 0xfff4d0)
    this.burst.emit(this.pos.clone().add(d).setY(this.y + 1.2), 14, this.rage ? this.hue : null, 5)
    if (this.hp <= 0 && !this.dead) { this.co = this.death(); this.wait = 0 }
  }

  // ---------- สมองบอส ----------
  private *brain(): Co { yield* this.intro(); yield* this.loop() }
  /** ท่าปกติ 4 ท่า: ระหว่างนี้โดนพุ่งกระแทกโล่แล้วเสียท่าได้ */
  private *act(g: Co): Co { this.moving = true; yield* g; this.moving = false }
  private *loop(): Co {
    while (true) {
      const ratio = this.hp / BOSS.hp
      if (this.splits < BOSS.splitAt.length && ratio <= BOSS.splitAt[this.splits]) { yield* this.split(BOSS.minis[this.splits]); this.splits++; continue }
      if (!this.rage && ratio <= BOSS.rageAt) yield* this.enrage()
      if (this.rage && this.turns++ % 2 === 0 && this.turns > 1) yield* this.recolor()
      const m = this.pick(); yield* this.perform(m)
      // คลุ้มคลั่ง: ต่อท่าที่สองทันทีโดยไม่พัก (ยกเว้นหลังลูกบอลเด้ง ซึ่งบอสมึนอยู่)
      if (this.hp > 0 && m !== 'roll' && (this.rage ? m === 'crown' || Math.random() < .65 : ratio < BOSS.comboAt && m !== 'crown' && Math.random() < .4)) yield* this.perform(({ crown: 'arms', arms: 'blades', wave: 'jump', jump: 'thorns', spit: 'roll', blades: 'jump', thorns: 'arms', storm: 'wave' } as const)[m], true)
      yield* this.over((this.rage ? .25 : ratio < BOSS.comboAt ? .55 : .8) + Math.random() * (this.rage ? .25 : .35), () => { this.turn(this.angleToHero(), 2.5); if (this.distToHero() > this.hitR + 4.5) this.lurch(4.5) }) // ช่วงให้ผู้เล่นสวนกลับ
    }
  }
  /** สุ่มท่าตามระยะ ไม่ใช้ท่าเดิมซ้ำติดกัน */
  private pick(): Move {
    const near = this.distToHero() < this.hitR + 4, W: Record<Move, number> = near ? { arms: 3.6, wave: 2, jump: 1.5, roll: 1.2, crown: 1.1, spit: .4, thorns: 1.8, blades: 1, storm: 1 } : { roll: 2.2, crown: 2, spit: 1.4, jump: 2, wave: 1.2, arms: 1, blades: 2.2, storm: 2.2, thorns: 1.6 }
    const list = (Object.keys(W) as Move[]).filter(m => m !== this.last && !(m === 'crown' && this.fly) && (this.magic || !(m === 'blades' || m === 'thorns' || m === 'storm'))); let r = Math.random() * list.reduce((n, m) => n + W[m], 0)
    for (const m of list) if ((r -= W[m]) <= 0) return m
    return list[0]
  }
  private perform(m: Move, chained = false): Co {
    this.last = m
    return this.act(m === 'roll' ? this.rollBall() : m === 'arms' ? this.arms() : m === 'wave' ? this.wave(this.rage ? 4 : 3) : m === 'crown' ? this.throwCrown() : m === 'blades' ? this.blades() : m === 'thorns' ? this.thorns() : m === 'storm' ? this.storm() : m === 'jump' ? this.jump(this.rage ? chained ? 2 : 5 : 1) : this.spit(this.rage ? 'red' : 'normal'))
  }
  /** กระดึ๊บเข้าหา: ย่อ เด้งลอย ลงแผละ */
  private lurch(v: number) { this.pos.addScaledVector(this.fwd, v * this.hop.go() * this.dt); this.clampArena(this.pos, this.hitR) }
  private distToHero() { return Math.hypot(this.hero.root.position.x - this.pos.x, this.hero.root.position.z - this.pos.z) }
  private angleToHero() { return Math.atan2(this.hero.root.position.x - this.pos.x, this.hero.root.position.z - this.pos.z) }
  private turn(to: number, rate: number) { let d = to - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, rate * this.dt) }
  private *over(dur: number, fn: (k: number) => void): Co { let t = 0; while (t < dur) { t = Math.min(dur, t + this.dt); fn(t / dur); yield 0 } }
  private clampArena(v: THREE.Vector3, margin = 0) { const r = Math.hypot(v.x, v.z), lim = ARENA_R - margin; if (r > lim) { v.x *= lim / r; v.z *= lim / r } return v }
  private hurtHero(dmg: number, knock: number, from = this.pos) { if (this.hero.hurt(Math.round(dmg * this.dmgMul), from, knock)) this.onShake(.25) }
  private get pace() { return this.rage ? 1.5 : 1 }
  /** คลุ้มคลั่ง: ทุกท่าแรงขึ้น 30% */
  private get dmgMul() { return this.rage ? 1.3 : 1 }
  /** ประกาย + เสียงวิ้ง: อีกครู่ท่าจะโดน กดกลิ้งตอนนี้ */
  private cue() { this.glintT = .4; this.sfx('tell', this.pos, 1) }
  /** ตำแหน่งปากในโลก */
  private mouthAt() { const s = BOSS.radius * this.size; return this.pos.clone().addScaledVector(this.fwd, s * this.sq.x * .95).setY(this.y + (.48) * s * this.sq.y) }
  private get fwd() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)) }

  private *intro(): Co {
    this.root.visible = true; this.yaw = this.angleToHero()
    yield* this.over(.9, k => { this.y = 40 * (1 - k * k) })
    this.y = 0; this.sq.set(1.5, .5); this.splash(); this.onShake(.8); this.shockwave(this.pos, this.hitR + 3.5, .5); this.sfx('slam')
    if (this.distToHero() < this.hitR + 2) this.hurtHero(BOSS.slam, 12)
    yield .6
    this.sfx('roar', this.pos, .7)
    yield* this.over(.9, k => { this.sq.set(1 - Math.sin(k * Math.PI) * .15, 1 + Math.sin(k * Math.PI) * .3); this.turn(this.angleToHero(), 4) })
  }

  /** ลูกบอลเด้ง: ม้วนตัวกลิ้งชนขอบลาน เด้งใส่เราหลายครั้ง ครั้งสุดท้ายชนแล้วมึน */
  private *rollBall(): Co {
    // ง้าง: มงกุฎจมลงในตัว หมุนอยู่กับที่เร็วขึ้นเรื่อย ๆ
    this.sfx('chargeUp'); let puff = 0
    yield* this.over(.95 / this.pace, k => {
      this.turn(this.angleToHero(), 8); this.crownY = -.75 * Math.min(1, k * 3); this.sq.set(1, 1); this.rollA = k * k * 16 + .001
      puff -= this.dt; if (k > .3 && puff <= 0) { puff = .1; const b = this.pos.clone().addScaledVector(this.fwd, -this.hitR * .8); impact.dust(b, 4, 3.5, .8); this.burst.emit(b.setY(.2), 4, DUST, 4, true); this.sfx('scrape', this.pos, .6, .8 + k * .5) }
    })
    this.cue()
    yield* this.over(.22, () => { this.rollA += 20 * this.dt })
    const dir = this.fwd, legs = BOSS.bounces + (this.rage ? 1 : 0)
    for (let n = 0; n <= legs; n++) {
      let hit = false, t = 0; this.sfx('dash', this.pos, 1, 1 + n * .08)
      while (t < 4) {
        const v = (15 + n) * (this.rage ? 1.25 : 1), step = v * this.dt; t += this.dt; this.pos.addScaledVector(dir, step); this.rollA += step / (this.hitR * .85); this.yaw = Math.atan2(dir.x, dir.z); this.sq.set(1, 1)
        if (!hit && this.distToHero() < this.hitR + .45) { hit = true; this.hurtHero(BOSS.roll, 11) }
        if (Math.hypot(this.pos.x, this.pos.z) > ARENA_R - this.hitR && this.pos.x * dir.x + this.pos.z * dir.z > 0) break
        yield 0
      }
      this.clampArena(this.pos, this.hitR); const wall = this.pos.clone().normalize(), at = wall.clone().multiplyScalar(ARENA_R).setY(1)
      this.onShake(n < legs ? .35 : .8); this.sfx(n < legs ? 'boing' : 'slam'); impact.dust(at, 14, 5, 1); this.burst.emit(at, 24, this.rage ? this.hue : null, 6)
      if (n === legs) break
      // เด้ง: สะท้อนกำแพงแล้วเบนเข้าหาผู้เล่น หยุดบี้ติดขอบครู่หนึ่งให้อ่านทิศทัน
      dir.reflect(wall); const to = this.hero.root.position.clone().sub(this.pos).setY(0).normalize(); dir.lerp(to, .72).setY(0); if (dir.dot(wall) > -.25) dir.addScaledVector(wall, -.5); dir.normalize()
      yield* this.over(.2 / this.pace, () => { this.yaw = Math.atan2(dir.x, dir.z); this.sq.set(1.12, .88) })
    }
    // ชนครั้งสุดท้าย: กระดอนลอยกลับมาตกใกล้ผู้เล่น แล้วมึน เปิดให้ฟัน
    const from = this.pos.clone(), back = this.hero.root.position.clone().setY(0).sub(from), far = Math.max(0, back.length() - this.hitR - 3), land = this.clampArena(from.clone().add(back.normalize().multiplyScalar(far)), this.hitR), a0 = this.rollA % 6.2832
    yield* this.over(.45 + far * .02, k => { this.pos.lerpVectors(from, land, k); this.y = Math.sin(k * Math.PI) * (1.5 + far * .15); this.turn(this.angleToHero(), 8); this.rollA = a0 * (1 - k) + .001; this.crownY = -.75 * (1 - k) })
    this.y = 0; this.sq.set(1.5, .55); this.sfx('thud'); impact.dust(this.pos, 14, 5, 1)
    this.rollA = 0; this.crownY = 0; const T = BOSS.stun * (this.rage ? .65 : 1); this.stunT = T; this.sfx('squish', this.pos, 1, .6)
    yield* this.over(T, k => { this.sq.set(1.12 + Math.sin(k * 26) * .05, .84 - Math.sin(k * 26) * .05); this.lean = Math.sin(this.t * 3.4) * .13; this.body.position.x = Math.sin(this.t * 2.3) * .1 })
    this.body.position.x = 0; yield .15
  }

  /** แขนเมือกฟาด: กวาดซ้าย กวาดขวา แล้วยกค้างทุบ จังหวะสุดท้ายช้ากว่าที่คิด */
  private *arms(): Co {
    const s = () => BOSS.radius * this.size, root = () => this.pos.clone().setY(this.y + this.hop.y + s() * .52), L = BOSS.armLen
    const chase = (v: number) => { this.turn(this.angleToHero(), 9); if (this.distToHero() > 5) this.lurch(v) }
    for (let n = 0; n < 2; n++) {
      const side = n ? -1 : 1, wide = 1.95; this.sfx('huff', this.pos, .9, n ? 1.2 : 1)
      yield* this.over((n ? .42 : .7) / this.pace, k => { chase(8); const e = 1 - (1 - k) ** 2; this.arm.pose(root(), this.yaw + side * wide * e, .28 * e, L * .72 * e, side * .5 * e, .2); this.lean = -.12 * k; this.sq.set(1 - k * .05, 1 + k * .08) })
      if (!(this.rage && n)) this.cue()
      yield* this.over(.2, () => this.arm.pose(root(), this.yaw + side * (wide + .12), .3, L * .7, side * .55 + Math.sin(this.t * 60) * .03, .2))
      let hit = false; this.sfx('swing', this.pos, 1.3, .55); this.sfx('dash', this.pos, .6, 1.3)
      yield* this.over(.3, k => {
        const e = k * k * (3 - 2 * k); this.arm.pose(root(), this.yaw + side * (wide - e * (wide + 1.55)), .28 * (1 - Math.min(1, k * 4)) - .05, L * (.72 + .28 * Math.min(1, k * 4)), side * 1.1 * Math.sin(k * Math.PI)); this.sq.set(1.08, .94); this.lean = .1
        if (!hit && this.arm.hits(this.hero.root.position)) { hit = true; this.hurtHero(BOSS.arm, 9); this.sfx('splat', this.hero.root.position) }
      })
      this.puddle(this.arm.tip.clone())
      yield* this.over(.16, k => this.arm.pose(root(), this.yaw - side * (1.55 + k * .15), .1 * k, L * (1 - k * .9), -side * .5 * (1 - k)))
      this.arm.hide()
    }
    // ทุบ: ยกแขนขึ้นเหนือหัว ค้างให้คนกดรีบพลาด แล้วฟาดลง
    this.sfx('inflate', this.pos, .8, .8)
    yield* this.over(.45 / this.pace, k => { chase(8); const e = 1 - (1 - k) ** 2; this.arm.pose(root(), this.yaw, 1.75 * e, L * .8 * e, 0, .35 * e); this.lean = -.25 * k; this.sq.set(.95, 1.1) })
    yield* this.over(.5 + Math.random() * .3, () => { chase(6.5); this.arm.pose(root(), this.yaw, 1.78 + Math.sin(this.t * 9) * .05, L * .8, Math.sin(this.t * 7) * .1, .35); this.lean = -.25; this.sq.set(.95, 1.1) })
    this.cue()
    yield* this.over(.24, () => { this.arm.pose(root(), this.yaw, 1.95, L * .78, 0, .45); this.lean = -.32; this.sq.set(.93, 1.13) })
    let hit = false; this.sfx('swing', this.pos, 1.4, .45)
    yield* this.over(.15, k => { this.arm.pose(root(), this.yaw, 1.95 - k * k * 2.05, L * (.8 + .25 * k), 0, .9 * Math.sin(k * Math.PI)); this.lean = .3 * k; if (!hit && this.arm.hits(this.hero.root.position)) { hit = true; this.hurtHero(BOSS.armSlam, 11) } })
    const tip = this.arm.tip.clone().setY(0); this.shockwave(tip, 3.4, .4, this.rage ? this.hue : undefined); this.sfx('slam', tip); this.onShake(.55); this.puddle(tip, 1.5)
    const h = this.hero.root.position; if (!hit && h.y < 1 && Math.hypot(h.x - tip.x, h.z - tip.z) < 2.4) this.hurtHero(BOSS.armSlam, 11, tip)
    yield* this.over(.55, k => { this.arm.pose(root(), this.yaw, -.1, L * 1.05, Math.sin(k * 20) * .05 * (1 - k)); this.sq.set(1.12, .88) })
    yield* this.over(.22, k => this.arm.pose(root(), this.yaw, -.1, L * 1.05 * (1 - k)))
    this.arm.hide(); yield .25
  }

  /** คลื่นเยลลี่: เด้งกระแทกพื้นเป็นจังหวะ ปล่อยวงคลื่นทีละวง ให้กระโดดข้าม */
  private *wave(times: number): Co {
    this.sfx('swell', this.pos, .8)
    yield* this.over(.7 / this.pace, k => { this.turn(this.angleToHero(), 5); this.sq.set(1 - k * .24, 1 + k * .42); this.body.position.x = Math.sin(this.t * 45) * .05 * k })
    this.body.position.x = 0; this.cue()
    const gap = BOSS.waveGap / (this.rage ? 1.12 : 1)
    for (let n = 0; n < times; n++) {
      yield* this.over(.34, k => { this.y = Math.sin(k * Math.PI) * 1.4; this.sq.set(.84, 1.25) })
      this.y = 0; this.sq.set(1.5, .55); this.onShake(.4); this.sfx('slam', this.pos, .75); this.shockwave(this.pos, this.hitR + 2, .35, this.rage ? this.hue : undefined)
      const w = new JellyWave(this.pos, this.hitR * .8, BOSS.waveSpeed * (this.rage ? 1.15 : 1), ARENA_R * 2, this.rage ? this.hue : null); this.waves.push(w); this.fx.add(w.mesh)
      yield* this.over(gap - .34, k => { if (k > .4) this.sq.set(1 + (k - .4) * .5, 1 - (k - .4) * .6) })
    }
    yield .55
  }
  private tickWaves(dt: number) {
    const h = this.hero.root.position; if (this.waves.length) waveMat.emissive.copy(this.rage ? this.hue : new THREE.Color(.6, .6, .7))
    for (const w of [...this.waves]) {
      if (!w.tick(dt, this.t)) { this.fx.remove(w.mesh); w.mesh.geometry.dispose(); this.waves.splice(this.waves.indexOf(w), 1); continue }
      if (w.hits(h) && this.hero.hurt(Math.round(BOSS.wave * this.dmgMul), w.mesh.position, 7)) { this.onShake(.25); this.sfx('splat', h) }
    }
  }

  /** โยนมงกุฎ: พุ่งออกไป หยุดหมุนค้าง แล้ววกกลับผ่านตัวเรา ระหว่างนั้นหัวโล่ง โดนฟันแรงขึ้น */
  private *throwCrown(): Co {
    if (this.fly) return
    this.sfx('crown', this.pos, .8, .8)
    yield* this.over(.75 / this.pace, k => { this.turn(this.angleToHero(), 9); this.crownY = .55 * k; this.crownSpin += (4 + k * 26) * this.dt; this.lean = -.3 * k; this.sq.set(1 + k * .1, 1 - k * .06) })
    this.cue()
    yield* this.over(.22, () => { this.turn(this.angleToHero(), 4); this.crownY = .6; this.crownSpin += 30 * this.dt; this.lean = -.36; this.sq.set(1.12, .92) })
    const from = this.pos.clone().setY(BOSS.radius * 1.9), aim = this.angleToHero(), D = Math.max(9, this.distToHero() + 5), to = this.clampArena(this.pos.clone().add(new THREE.Vector3(Math.sin(aim) * D, 0, Math.cos(aim) * D)), .6).setY(.75)
    this.crownY = this.crownSpin = 0; this.crown.visible = false; this.crownOut.visible = true; this.crownOut.scale.setScalar(BOSS.radius * 1.2); this.lean = .35; this.sq.set(.9, 1.15); this.sfx('swing', this.pos, 1.2, .7)
    this.fly = { phase: 'out', t: 0, dur: from.distanceTo(to) / (17 * (this.rage ? 1.2 : 1)), from, to, mid: from.clone().lerp(to, .5).setY(.75), left: this.rage ? 2 : 1, hit: false }
    if (this.rage) { yield .25; return } // คลุ้มคลั่ง: ไม่รอมงกุฎ ออกท่าต่อทันที
    while (this.fly) { this.turn(this.angleToHero(), 3); this.sq.set(1.05 + Math.sin(this.t * 6) * .04, .93 - Math.sin(this.t * 6) * .04); yield 0 }
    yield .3
  }
  private tickCrown(dt: number) {
    const f = this.fly, c = this.crownOut; if (!f) return
    const h = this.hero.root.position; f.t += dt; c.rotation.set(.16, c.rotation.y + dt * 22, 0)
    if (f.phase === 'hover') {
      c.position.y = .75 + Math.sin(this.t * 14) * .08
      if (f.t >= f.dur) { // วกกลับ: โค้งผ่านจุดที่ผู้เล่นยืนอยู่ตอนนี้
        f.phase = 'back'; f.t = 0; f.hit = false; f.from = c.position.clone(); f.mid = h.clone().multiplyScalar(2).addScaledVector(f.from, -.5).addScaledVector(this.pos, -.5).setY(.75); this.clampArena(f.mid, -4)
        f.dur = Math.max(.55, (f.from.distanceTo(h) + h.distanceTo(this.pos)) / (17 * (this.rage ? 1.2 : 1))); this.sfx('swing', c.position, 1.2, .8)
      }
    } else {
      const k = Math.min(1, f.t / f.dur), last = f.phase === 'back' && f.left <= 1, end = f.phase === 'out' ? f.to : this.pos.clone().setY(last ? this.y + BOSS.radius * this.size * 1.7 : .75), q = 1 - k
      c.position.set(q * q * f.from.x + 2 * q * k * f.mid.x + k * k * end.x, 0, q * q * f.from.z + 2 * q * k * f.mid.z + k * k * end.z)
      c.position.y = f.phase === 'out' ? THREE.MathUtils.lerp(f.from.y, .75, Math.min(1, k * 4)) : last && k > .82 ? THREE.MathUtils.lerp(.75, end.y, (k - .82) / .18) : .75
      if (Math.random() < .5) this.burst.emit(c.position, 1, new THREE.Color(1, .75, .2), 2)
      if (!f.hit && h.y < 1.5 && c.position.y < 2 && Math.hypot(h.x - c.position.x, h.z - c.position.z) < 1.4) { f.hit = true; if (this.hero.hurt(Math.round(BOSS.crown * this.dmgMul), c.position, 8)) { this.onShake(.25); this.sfx('crown', h, .8) } }
      if (k >= 1) {
        if (f.phase === 'out') { f.phase = 'hover'; f.t = 0; f.dur = .5 / this.pace; impact.flash(c.position, 3, 0xffe080); this.sfx('tell', c.position) }
        else if (--f.left > 0) { f.phase = 'out'; f.t = 0; f.hit = false; f.from = c.position.clone(); f.to = this.clampArena(h.clone().sub(this.pos).setY(0).normalize().multiplyScalar(this.distToHero() + 5).add(this.pos), .6).setY(.75); f.mid = f.from.clone().lerp(f.to, .5); f.dur = Math.max(.4, f.from.distanceTo(f.to) / 20); this.sfx('crown', c.position, .7, 1.2) }
        else { this.dropCrown(); this.sq.set(1.2, .8); this.sfx('gloop'); this.sfx('crown', this.pos, .5, 1.3) }
      }
    }
  }

  /** เปลี่ยนสี (คลุ้มคลั่ง): สั่นวาบแล้วเปลี่ยนชนิดเมือก */
  private *recolor(): Co {
    const all: Element[] = ['fire', 'ice', 'shock']; this.el = all.filter(e => e !== this.el)[Math.floor(Math.random() * 2)]
    this.sfx(this.el === 'fire' ? 'roar' : this.el === 'ice' ? 'crown' : 'zap', this.pos, .7); this.shockwave(this.pos, this.hitR + 2.5, .4, this.hue); this.burst.emit(this.focus, 40, this.hue, 8); this.flash = 1
    yield* this.over(.4, k => { this.sq.set(1 + Math.sin(k * 40) * .1, 1 + Math.cos(k * 40) * .1) })
  }

  /** กระโดดทับ ตามด้วยคลื่นกระแทก */
  private *jump(times: number): Co {
    for (let n = 0; n < times; n++) {
      // ง้าง: ยุบตัวต่ำแบนมาก สั่น ๆ (ท่าอื่นไม่ยุบลึกขนาดนี้)
      yield* this.over((n ? .4 : .85) / this.pace, k => { this.turn(this.angleToHero(), 8); this.sq.set(1 + k * .5, 1 - k * .55); this.body.position.x = Math.sin(this.t * 50) * .04 * k })
      this.body.position.x = 0
      const start = this.pos.clone(), target = this.clampArena(this.hero.root.position.clone().setY(0), this.hitR), H = 10, aoe = this.hitR + 1.9
      this.ring.visible = true; this.ringAt = 0; this.ring.scale.setScalar(aoe); this.sfx('boing')
      yield* this.over(.5, k => { target.lerp(this.clampArena(this.hero.root.position.clone().setY(0), this.hitR), .08); this.pos.lerpVectors(start, target, k * .7); this.y = H * Math.sin(k * Math.PI / 2); this.sq.set(.8, 1.3); this.showRing(target, false) })
      const mid = this.pos.clone()
      yield* this.over(.35 / this.pace, k => { target.lerp(this.clampArena(this.hero.root.position.clone().setY(0), this.hitR), .1); this.pos.lerpVectors(mid, target, k); this.sq.set(1, 1); this.showRing(target, false) })
      this.sfx('warn', target, .8)
      yield* this.over(.2, () => this.showRing(target, true)) // ล็อกจุดตก กะพริบเตือน
      if (!(this.rage && n)) this.cue() // คลุ้มคลั่ง: ประกายแค่จังหวะแรก ที่เหลือต้องจำจังหวะเอง
      yield* this.over(.15, () => this.showRing(target, true))
      yield* this.over(.2, k => { this.y = H * (1 - k * k); this.pos.copy(target) })
      this.y = 0; this.ring.visible = false; this.sq.set(1.55, .5); this.splash(); this.onShake(.7); this.shockwave(this.pos, aoe + 1, .45); this.sfx('slam')
      if (this.distToHero() < aoe && this.hero.root.position.y < 1.2) this.hurtHero(BOSS.slam, 12)
      yield n < times - 1 ? .25 : .7
    }
  }
  private ringAt = 0
  private showRing(at: THREE.Vector3, locked: boolean) { this.ring.position.set(at.x, .16, at.z); const u = (this.ring.material as THREE.ShaderMaterial).uniforms; this.ringAt += this.dt; u.uTime.value = this.t; u.uLock.value = locked ? 1 : 0; u.uFill.value = Math.min(1, this.ringAt / (.85 + .55 / this.pace)) }

  /** พ่นบอลสไลม์แนวตรง สามลูก */
  private *spit(kind: 'normal' | 'red'): Co {
    // ง้าง: พองตัวป่อง ปากเรืองแสง
    this.sfx('inflate', this.pos, .9, kind === 'red' ? .8 : 1); let glow = 0
    yield* this.over(.7 / this.pace, k => {
      this.turn(this.angleToHero(), 9); this.sq.set(1 + k * .22, 1 + k * .2); this.lean = -.1 * k; this.mouthK = Math.min(1, k * 1.4)
      glow -= this.dt; if (glow <= 0) { glow = .05; this.burst.emit(this.mouthAt(), 2, kind === 'red' ? this.hue : GLOW, 1) }
    })
    this.cue()
    yield* this.over(.15, () => { this.turn(this.angleToHero(), 9); this.sq.set(1.22, 1.2) })
    // ปกติยิงตรง 3 ลูก · บอลแดงยิงเป็นรูปพัด 5 ลูก 2 ชุด ชุดที่สองเหลื่อมมุมให้ช่องว่างไม่ซ้ำที่
    const red = kind === 'red', volleys = red ? 2 : 3
    for (let i = 0; i < volleys; i++) {
      yield* this.over(.12, () => this.turn(this.angleToHero(), 14))
      const h = this.hero.root.position, from = this.mouthAt()
      const aim = Math.atan2(h.x - from.x, h.z - from.z), dist = Math.hypot(h.x - from.x, h.z - from.z)
      for (const off of red ? [-.5, -.25, 0, .25, .5].map(a => a + (i % 2 ? .125 : 0)) : [0]) {
        const dir = new THREE.Vector3(Math.sin(aim + off), 0, Math.cos(aim + off))
        const m = new THREE.Mesh(BALL_GEO, red ? this.redMat.m : this.ballMat.m); m.position.copy(from); m.castShadow = true; this.fx.add(m)
        this.balls.push({ m, vel: dir.multiplyScalar(14), red, travel: 0, range: red ? Math.max(6, dist + 2.5) : 34, stuck: -1 })
      }
      this.sq.set(1.15, .82); this.mouthK = 1; this.sfx('spit', from, 1, red ? .85 : 1)
      yield (red ? .45 : .28) / this.pace
    }
    yield* this.over(.25, k => { this.mouthK = 1 - k })
    yield .2
  }

  // ---------- พลังของอัศวินทั้งสาม ----------
  magic?: Magic; private twist = 0
  private glow(k: Element, n = 2) { this.burst.emit(this.focus.clone().setY(1.2 + Math.random() * 2), n, ELEMENTS[k].c, 5) }
  /** คลื่นดาบเพลิง: หมุนตัวเหวี่ยงคลื่นไฟเป็นพัด ชุดที่สองยิงลงช่องว่างของชุดแรก */
  private *blades(): Co {
    this.sfx('chargeUp', this.pos, 1, 1.2); yield* this.over(.75 / this.pace, k => { this.turn(this.angleToHero(), 8); this.sq.set(1 + k * .16, 1 - k * .2); this.lean = -.2 * k; this.twist = -1.1 * k; this.glow('fire', 1) }); this.cue(); yield* this.over(.2, () => {})
    for (let v = 0, n = this.rage ? 3 : 2; v < n; v++) {
      const s = v % 2 ? 1 : -1; this.sfx('swing', this.pos, 1.3, .6); yield* this.over(.14, k => { this.twist = s * (-1.1 + 2.2 * k); this.sq.set(.9, 1.1) }); this.sfx('crackle', this.pos, 1); this.sfx('dash', this.pos, .9, .8)
      const a = this.angleToHero(), fan = v % 2 ? [-.57, -.19, .19, .57] : [-.38, 0, .38]; for (const o of this.rage ? fan : v % 2 ? [-.2, .2] : [-.42, 0, .42]) this.magic!.cut(this.pos.clone().add(new THREE.Vector3(Math.sin(a + o), 0, Math.cos(a + o)).multiplyScalar(this.hitR * .9)), a + o, this.rage ? 15 : 13)
      if (v < n - 1) yield* this.over(.46 / this.pace, k => { this.turn(this.angleToHero(), 8); this.sq.set(1 + k * .12, 1 - k * .14); this.glow('fire', 1) })
    }
    yield* this.over(.3, k => { this.twist *= 1 - k; this.lean *= 1 - k }); this.twist = 0; yield .35
  }
  /** หนามน้ำแข็ง: ทุบพื้นให้หนามพุ่งเป็นแฉกรอบตัว แฉกชุดสองขึ้นตรงช่องว่าง */
  private *thorns(): Co {
    this.sfx('swell', this.pos, .9, .8); yield* this.over(.8 / this.pace, k => { this.turn(this.angleToHero(), 6); this.sq.set(1 - k * .2, 1 + k * .36); this.glow('ice', 1) }); this.cue(); yield* this.over(.16, () => {})
    const a0 = this.angleToHero(), rays = this.rage ? 9 : 7, from = this.pos.clone()
    for (let v = 0, n = this.rage ? 3 : 2; v < n; v++) {
      this.sq.set(1.4, .62); this.sfx('slam', this.pos, .8); this.onShake(.4); this.shockwave(this.pos, this.hitR + 1.5, .3, ELEMENTS.ice.c)
      for (let i = 0; i < 8; i++) { for (let j = 0; j < rays; j++) { const a = a0 + (j + (v % 2) * .5) / rays * 6.2832, at = from.clone().add(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(this.hitR + .9 + i * 1.75)); if (Math.hypot(at.x, at.z) < ARENA_R - .4) this.magic!.mark(at, 1.05, .55, () => this.magic!.spike(at, Math.round(BOSS.thorn * this.dmgMul))) } yield .065 }
      yield* this.over(.35 / this.pace, k => this.sq.set(1 + (1 - k) * .3, 1 - (1 - k) * .3))
    }
    yield .5
  }
  /** พายุสายฟ้า: ไล่ผ่าตามรอยเท้า สลับดักหน้า ปิดท้ายด้วยวงล้อมที่มีช่องว่างช่องเดียว */
  private *storm(): Co {
    this.sfx('rumble', this.pos, .6, 1.5); yield* this.over(.7 / this.pace, k => { this.turn(this.angleToHero(), 6); this.sq.set(1 + Math.sin(k * 40) * .06, 1 + k * .2); this.crownY = .3 * k; this.crownSpin += 14 * this.dt; this.glow('shock', 1) }); this.cue()
    const hit = Math.round(BOSS.bolt * this.dmgMul), H = this.hero.root.position; let o = H.clone()
    for (let i = 0, n = this.rage ? 9 : 6; i < n; i++) { const v = H.clone().sub(o).setY(0).divideScalar(.32).clampLength(0, 7), at = this.clampArena(H.clone().setY(0).addScaledVector(v, i % 2 ? .75 : 0), .5); o = H.clone(); this.magic!.mark(at, 1.9, .75, () => this.magic!.bolt(at, hit)); yield* this.over(.32, () => { this.crownSpin += 14 * this.dt; this.glow('shock', 1) }) }
    const c = H.clone().setY(0), gap = Math.floor(Math.random() * 7); for (let i = 0; i < 7; i++) if (i !== gap) { const a = i / 7 * 6.2832, at = c.clone().add(new THREE.Vector3(Math.sin(a) * 3.3, 0, Math.cos(a) * 3.3)); if (Math.hypot(at.x, at.z) < ARENA_R) this.magic!.mark(at, 1.7, .95, () => this.magic!.bolt(at, hit, 1.6)) } this.magic!.mark(c, 1.7, 1.25, () => this.magic!.bolt(c, hit, 1.6))
    yield* this.over(1.3, k => { this.crownY = .3 * (1 - k); this.crownSpin += 14 * this.dt * (1 - k); this.sq.set(1 + Math.sin(k * 40) * .05 * (1 - k), 1.1 - k * .1) }); this.crownY = this.crownSpin = 0; yield .3
  }

  /** ขยายตัว กระโดดไปกลางลาน แตกร่างแยก รอจนร่างแยกหมด */
  private *split(count: number): Co {
    this.sfx('swell')
    yield* this.over(.9, k => { this.size = 1 + k * .4; this.sq.set(1 + Math.sin(k * 30) * .05, 1 - Math.sin(k * 30) * .05); this.turn(this.angleToHero(), 6) })
    const start = this.pos.clone(), center = new THREE.Vector3()
    this.sfx('boing')
    yield* this.over(1, k => { this.pos.lerpVectors(start, center, k); this.y = Math.sin(k * Math.PI) * 7; this.sq.set(.85, 1.2) })
    this.y = 0; this.sq.set(1.5, .55); this.splash(); this.onShake(.6); this.shockwave(this.pos, this.hitR + 2.5, .4); this.sfx('slam')
    if (this.distToHero() < this.hitR + 1.6) this.hurtHero(BOSS.splitLand, 10)
    yield .3
    const off = Math.random() * 6.283
    for (let i = 0; i < count; i++) {
      const a = off + i / count * 6.283 + (Math.random() - .5) * .3, r = 10 + Math.random() * 5
      const g = slimeBody(this.miniMat.m, false); g.scale.setScalar(.55); this.fx.add(g)
      const from = this.pos.clone().setY(2.5), to = this.clampArena(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r), 1)
      g.position.copy(from); if (i % 2 === 0) this.sfx('plop', from, .8); this.minis.push({ g, hp: BOSS.miniHp, state: 'fly', t: 0, from, to, hop: Math.random() * 6, spd: BOSS.miniSpeed * (.85 + Math.random() * .3) })
    }
    // ไม่รอร่างแยก: บอสหดกลับแล้วออกท่าต่อทันที ร่างแยกคลานตามไปหาบอสเอง
    this.sq.set(.8, 1.3)
    yield .4
    yield* this.over(.7, k => { this.size = 1.4 - k * .4; this.turn(this.angleToHero(), 4) })
  }

  private *enrage(): Co {
    this.sfx('roar')
    yield* this.over(1.4, k => { this.rage = k; this.mat.u.uRage.value = k; this.sq.set(1 + Math.sin(k * 50) * .08 * k, 1 + Math.cos(k * 50) * .08 * k); this.onShake(.08) })
    this.rage = 1; this.sq.set(.7, 1.45); this.onShake(.6); this.sfx('roar', this.pos, .8); this.shockwave(this.pos, this.hitR + 4, .5, RED)
    this.burst.emit(this.focus, 60, RED, 9)
    yield .5
  }

  private *death(): Co {
    this.tidy(); this.dropCrown(); this.clearWaves()
    this.ring.visible = false; this.active = false
    for (const m of [...this.minis]) this.popMini(m)
    for (const b of this.balls) this.fx.remove(b.m); this.balls = []
    for (const p of this.puddles) p.life = Math.min(p.life, .6)
    this.y = 0; this.sfx('bossDie')
    yield* this.over(1.6, k => { this.sq.set(1 + Math.sin(k * 40) * .12 * (1 - k * .3), 1 + Math.cos(k * 40) * .12); this.flash = k })
    yield* this.over(.35, k => { this.size = 1 + k * .5 })
    for (let i = 0; i < 4; i++) this.burst.emit(this.focus, 80, null, 12)
    this.onShake(1); this.shockwave(this.pos, 9, .7)
    this.root.visible = false; this.dead = true
    this.onDefeat()
  }

  // ---------- ของที่อยู่บนฉาก ----------
  private tickMinis(dt: number) {
    for (const m of [...this.minis]) {
      m.t += dt
      if (m.state === 'fly') { const k = Math.min(1, m.t / .9); m.g.position.lerpVectors(m.from, m.to, k); m.g.position.y = m.from.y * (1 - k) + Math.sin(k * Math.PI) * 5; if (k >= 1) { m.state = 'crawl'; m.g.position.y = 0; this.sfx('plop', m.g.position, .5) } continue }
      const dx = this.pos.x - m.g.position.x, dz = this.pos.z - m.g.position.z, d = Math.hypot(dx, dz)
      if (d < this.hitR + .3) { // ถึงบอส: ฮีล 1%
        this.fx.remove(m.g); this.minis.splice(this.minis.indexOf(m), 1)
        this.hp = Math.min(BOSS.hp, this.hp + BOSS.hp * BOSS.miniHeal); this.sq.set(1.15, .9); this.sfx('gloop'); this.burst.emit(m.g.position.clone().setY(1.2), 18, new THREE.Color(.5, 1, .6), 4)
        continue
      }
      // ชนตัวเรา: เสียเลือดและกระเด็นนิดหน่อย (ช่วงอมตะหลังโดนกันโดนซ้ำรัว ๆ)
      const h = this.hero.root.position
      if (h.y < .8 && Math.hypot(h.x - m.g.position.x, h.z - m.g.position.z) < .95 && this.hero.hurt(BOSS.miniTouch, m.g.position, 5)) { this.sfx('squish', m.g.position, .6, 1.4); this.onShake(.12) }
      m.hop += dt * 7; const hopK = Math.max(0, Math.sin(m.hop))
      m.g.position.x += dx / d * m.spd * dt * (.4 + hopK); m.g.position.z += dz / d * m.spd * dt * (.4 + hopK); m.g.position.y = hopK * .35
      m.g.rotation.y = Math.atan2(dx, dz); m.g.scale.set(.55 * (1 + (1 - hopK) * .15), .55 * (1 - (1 - hopK) * .15 + hopK * .1), .55)
    }
  }
  private popMini(m: Mini) { this.sfx('pop', m.g.position); this.fx.remove(m.g); this.minis.splice(this.minis.indexOf(m), 1); this.burst.emit(m.g.position.clone().setY(.5), 24, null, 5) }

  private tickBalls(dt: number) {
    const h = this.hero.root.position
    for (const b of [...this.balls]) {
      const kill = () => { this.fx.remove(b.m); this.balls.splice(this.balls.indexOf(b), 1) }
      if (b.stuck >= 0) { // บอลแดงติดพื้น นับถอยหลังแล้วระเบิด
        const before = Math.ceil((BOSS.redFuse - b.stuck) * 2); b.stuck += dt; if (Math.ceil((BOSS.redFuse - b.stuck) * 2) !== before && (before <= 2 || before % 2 === 0)) this.sfx('beep', b.m.position, .8)
        const left = BOSS.redFuse - b.stuck, blink = left < 1 ? 22 : left < 2 ? 10 : 5
        b.m.scale.setScalar(1 + (Math.sin(b.stuck * blink) > 0 ? .25 : 0) + b.stuck * .08)
        if (left <= 0) { kill(); this.blast(b.m.position) }
        continue
      }
      b.m.position.addScaledVector(b.vel, dt); b.travel += b.vel.length() * dt; b.m.rotation.x += dt * 8
      if (Math.hypot(h.x - b.m.position.x, h.z - b.m.position.z) < .8 && h.y < 1.9) { if (this.hero.hurt(Math.round((b.red ? BOSS.redBall : BOSS.ball) * this.dmgMul), b.m.position, 6)) this.onShake(.2); this.sfx('splat', b.m.position); this.burst.emit(b.m.position, 16, b.red ? this.hue : null, 4); kill(); continue }
      const out = Math.hypot(b.m.position.x, b.m.position.z) > ARENA_R + 1
      if (b.travel > b.range || out) {
        if (b.red) { b.stuck = 0; b.vel.set(0, 0, 0); b.m.position.y = .4; this.clampArena(b.m.position, .5); this.sfx('stick', b.m.position) }
        else { this.burst.emit(b.m.position, 10, null, 3); this.sfx('splat', b.m.position, .6); kill() }
      }
    }
  }
  private blast(at: THREE.Vector3) {
    const R = 2.8; this.shockwave(at, R + .6, .35, this.hue); this.sfx('boom', at); this.burst.emit(at.clone().setY(.8), 40, this.hue, 8); this.puddle(at, 1.5); this.onShake(.4)
    const fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: this.hue.clone().multiplyScalar(.8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fireball.position.copy(at).setY(.6); this.fx.add(fireball)
    this.effects.push({ m: fireball, t: 0, dur: .35, from: .5, to: R })
    const h = this.hero.root.position; if (Math.hypot(h.x - at.x, h.z - at.z) < R && h.y < 2) this.hurtHero(BOSS.blast, 10, at)
  }

  /** ลงพื้นจากการกระโดด: เมือกกองใหญ่ใต้ตัว + กองเล็กกระเด็นรอบ ๆ */
  private splash() {
    this.puddle(this.pos, this.hitR * .75)
    for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, r = this.hitR * (1 + Math.random() * .5); this.puddle(this.pos.clone().add(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r))) }
    this.trail = 0
  }
  private puddle(at: THREE.Vector3, size = 0) {
    if (this.puddles.length >= 45) { const o = this.puddles.shift()!; this.fx.remove(o.m); (o.m.material as THREE.Material).dispose() }
    at = this.clampArena(at.clone(), .5)
    const r = size || .9 + Math.random() * .35, geo = PUDDLE_GEOS[Math.floor(Math.random() * PUDDLE_GEOS.length)]
    const el = this.rage > .5 ? this.el : undefined, c = el ? PUDDLE[el].clone() : new THREE.Color().setHSL(Math.random(), .85, .55)
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: c, roughness: el === 'ice' ? .16 : .5, clearcoat: el === 'ice' ? 1 : .22, clearcoatRoughness: .25, envMapIntensity: el === 'ice' ? .55 : el ? .25 : .5, transparent: true, opacity: .82, emissive: c, emissiveIntensity: .1, depthWrite: false }))
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.283); m.position.set(at.x, .03 + Math.random() * .012, at.z); m.scale.setScalar(.1); this.fx.add(m)
    const life = BOSS.puddleLife[0] + Math.random() * (BOSS.puddleLife[1] - BOSS.puddleLife[0])
    this.puddles.push({ m, life, max: life, r, el, t: Math.random() * .5 })
  }
  private tickPuddles(dt: number) {
    const h = this.hero.root.position; this.burnT -= dt
    for (const p of [...this.puddles]) {
      p.life -= dt; const grow = Math.min(1, (p.max - p.life) * 6), fade = Math.min(1, p.life / .8)
      p.m.scale.setScalar(p.r * grow * (.7 + .3 * fade)); (p.m.material as THREE.MeshStandardMaterial).opacity = .85 * fade
      if (p.life <= 0) { this.fx.remove(p.m); (p.m.material as THREE.Material).dispose(); this.puddles.splice(this.puddles.indexOf(p), 1); continue }
      const M = p.m.material as THREE.MeshStandardMaterial, on = this.hero.grounded && Math.hypot(h.x - p.m.position.x, h.z - p.m.position.z) < p.r * .95; p.t += dt
      if (p.el === 'fire') { // ไฟ: ยืนแช่แล้วเลือดลดเรื่อย ๆ
        M.emissiveIntensity = .5 + Math.sin(this.t * 9 + p.m.position.x) * .3; if (Math.random() < dt * 2.5) this.burst.emit(p.m.position.clone().add(new THREE.Vector3((Math.random() - .5) * p.r, .1, (Math.random() - .5) * p.r)), 1, RED, 2.5)
        if (on && this.burnT <= 0) { this.burnT = .5; if (this.hero.scald(BOSS.burn)) { this.sfx('crackle', h, 1); this.burst.emit(h.clone().setY(.4), 8, RED, 3) } }
      } else if (p.el === 'ice') { if (on) this.hero.slip = .15 } // น้ำแข็ง: เดินลื่น หยุดไม่อยู่
      else if (p.el === 'shock') { // ไฟฟ้า: สว่างวาบเตือน แล้วช็อตเป็นจังหวะ
        const c = p.t % 1.8; M.emissiveIntensity = c > 1.2 ? .7 + (Math.sin(this.t * 60) * .5 + .5) * 1.6 : .05
        if (c < dt && p.t > 1) { this.burst.emit(p.m.position.clone().setY(.2), 12, ELEMENTS.shock.c, 7); if (Math.hypot(h.x - p.m.position.x, h.z - p.m.position.z) < p.r + 3) this.shockwave(p.m.position, p.r * 1.15, .3, ELEMENTS.shock.c); if (on && this.hero.hurt(BOSS.zap, p.m.position, 4)) { this.sfx('zap', h); this.onShake(.2) } }
      } else if (on) this.hero.slow = Math.max(this.hero.slow, BOSS.puddleSlow)
    }
  }

  private shockwave(at: THREE.Vector3, r: number, dur: number, color?: THREE.Color) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 72), shockMat((color ?? new THREE.Color(1, .9, .7)).clone()))
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, .22, at.z); this.fx.add(m); this.effects.push({ m, t: 0, dur: dur * 1.25, from: .5, to: r, press: true })
    impact.dust(at.clone().setY(.2), 18, r * 1.6, .9, 0xe8d6b0, r * .3)
    this.burst.emit(at.clone().setY(.3), 30, color ?? null, 6, true)
  }
  private tickFx(dt: number) {
    for (const e of [...this.effects]) {
      e.t += dt; const k = Math.min(1, e.t / e.dur); e.m.scale.setScalar(e.from + (e.to - e.from) * (1 - (1 - k) ** 2)); if (e.m.material instanceof THREE.ShaderMaterial) e.m.material.uniforms.uK.value = k; else (e.m.material as THREE.MeshBasicMaterial).opacity = 1 - k
      if (k >= 1) { this.fx.remove(e.m); e.m.geometry.dispose(); (e.m.material as THREE.Material).dispose(); this.effects.splice(this.effects.indexOf(e), 1) }
    }
  }
  /** สถานะเพื่อทดสอบ */
  debug() { return { hp: Math.round(this.hp), rage: this.rage, splits: this.splits, minis: this.minis.length, balls: this.balls.length, stuck: this.balls.filter(b => b.stuck >= 0).length, puddles: this.puddles.length, y: +this.y.toFixed(2), size: +this.size.toFixed(2), active: this.active, dead: this.dead } }
  /** ทดสอบ: บังคับเล่นท่าที่ต้องการ */
  force(move: Move | 'split' | 'enrage' | 'recolor', n = 1) {
    this.active = true; this.root.visible = true; this.y = 0
const g = move === 'split' ? this.split(n) : move === 'enrage' ? this.enrage() : move === 'recolor' ? this.recolor() : this.perform(move)
    const self = this; this.co = (function* () { yield* g; self.co = self.brain2() })(); this.wait = 0
  }
  private *brain2(): Co { while (true) yield 1 }
}

const BALL_GEO = new THREE.SphereGeometry(.42, 20, 14)
export const PUDDLE_GEOS = [0, 1, 2].map(s => {
  // วงซ้อน 7 ชั้น ขอบมนนูนขึ้นเหมือนหยดของเหลว มีตุ่มฟองเล็ก ๆ
  const g = new THREE.RingGeometry(.001, 1, 48, 7), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), r = Math.hypot(x, y), k = 1 + (Math.sin(a * 3 + s * 2) * .12 + Math.sin(a * 5 + s) * .08 + Math.sin(a * 9 + s * 4) * .03) * r
    p.setXYZ(i, x * k, y * k, .09 * Math.sqrt(Math.max(0, 1 - r ** 4)) + Math.sin(x * 7 + s) * Math.sin(y * 7) * .015 * (1 - r))
  }
  g.computeVertexNormals()
  return g
})

/** อนุภาคกระเด็นแบบใช้ซ้ำ */
export class Burst {
  points: THREE.Points; private vel: Float32Array; private life: Float32Array; private n: number; private next = 0
  constructor(n: number) {
    this.n = n; const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n)
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ map: softDot(), size: .45, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.points.frustumCulled = false
  }
  emit(at: THREE.Vector3, count: number, color: THREE.Color | null, speed: number, flat = false) {
    const p = this.points.geometry.attributes.position as THREE.BufferAttribute, c = this.points.geometry.attributes.color as THREE.BufferAttribute
    for (let k = 0; k < count; k++) {
      const i = this.next = (this.next + 1) % this.n, d = new THREE.Vector3().randomDirection(); if (flat) d.y = Math.abs(d.y) * .3; else d.y = Math.abs(d.y) + .3
      p.setXYZ(i, at.x, at.y, at.z); this.vel.set([d.x * speed * (.4 + Math.random() * .6), d.y * speed * (.4 + Math.random() * .6), d.z * speed * (.4 + Math.random() * .6)], i * 3)
      const col = color ?? new THREE.Color().setHSL(Math.random(), .9, .65); c.setXYZ(i, col.r, col.g, col.b); this.life[i] = .6 + Math.random() * .5
    }
  }
  update(dt: number) {
    const p = this.points.geometry.attributes.position as THREE.BufferAttribute, c = this.points.geometry.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue
      this.life[i] -= dt; this.vel[i * 3 + 1] -= 14 * dt
      p.setXYZ(i, p.getX(i) + this.vel[i * 3] * dt, Math.max(.05, p.getY(i) + this.vel[i * 3 + 1] * dt), p.getZ(i) + this.vel[i * 3 + 2] * dt)
      if (this.life[i] <= 0) { c.setXYZ(i, 0, 0, 0) } else if (this.life[i] < .3) { const f = 1 - dt / Math.max(dt, this.life[i] + dt); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f) }
    }
    p.needsUpdate = c.needsUpdate = true
  }
}
