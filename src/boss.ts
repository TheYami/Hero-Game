// ราชาสไลม์สายรุ้ง: บอสห้องทุ่งหญ้า
// ท่าปกติ: ชนระยะใกล้ · พุ่งทิ้งเมือก · กระโดดทับ · พ่นบอลสไลม์แนวตรง
// เลือดเหลือ 70% และ 40%: ขยายตัว กระโดดไปกลางลาน แตกร่างแยกที่คลานกลับมาฮีลบอส
// เลือดเหลือ 20%: คลุ้มคลั่ง ตัวแดง พุ่ง 2 ครั้ง · กระโดดทับ 5 รอบ · บอลแดงติดพื้นแล้วระเบิด
import * as THREE from 'three'
import { ARENA_R } from './arena.ts'
import { softDot, starTex } from './look.ts'
import type { Player } from './player.ts'
import type { SfxName } from './sfx.ts'
import { dangerMat, impact, shockMat } from './fx.ts'
import { press } from './nature.ts'
import { SWORD_SHIELD as SS } from './weapons.ts'

export const BOSS_NAME = 'ราชาสไลม์สายรุ้ง'
export const BOSS = {
  hp: 1200, radius: 2,
  splitAt: [.7, .4], rageAt: .2, minis: [8, 10], miniHp: 30, miniHeal: .01, miniSpeed: 1.7, miniTouch: 8,
  bump: 20, charge: 25, slam: 32, ball: 14, redBall: 16, blast: 24, splitLand: 20,
  puddleLife: [5, 10] as [number, number], puddleSlow: .5, redFuse: 3,
}
type Co = Generator<number, void, unknown>
const RED = new THREE.Color(1, .14, .08)
const DUST = new THREE.Color(.55, .45, .3), GLOW = new THREE.Color(.8, 1, .9)
/** วัสดุสไลม์แบบวุ้นใส: มองทะลุเข้าไปเห็นสีรุ้งชั้นลึก ฟองอากาศลอย และแก่นเรืองแสง
 *  ทุกอย่างข้างในคำนวณจากเส้นสายตาที่หักเหเข้าไปในทรงกลม จึงเลื่อนตามมุมกล้องเหมือนมีมิติจริง
 *  k = รัศมีของก้อน (ลูกบอลเล็กกว่าตัวบอส) */
function slimeMat(rage = 0, k = 1) {
  const u = { uTime: { value: 0 }, uRage: { value: rage }, uFlash: { value: 0 } }
  const m = new THREE.MeshPhysicalMaterial({ roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .75 })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uK: { value: 1 / k } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj, vCamO, vNo; uniform float uK, uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 o1 = position * uK; transformed += normal * (sin(o1.x * 5. + uTime * 2.6) * sin(o1.y * 6. - uTime * 3.1) * sin(o1.z * 5. + uTime * 2.2)) * .022 / uK;
        vObj = o1; vNo = normal; vCamO = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz * uK;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj, vCamO, vNo; uniform float uTime, uRage, uFlash;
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
      vec3 hot = mix(vec3(.62, .012, .015), vec3(1., .2, .03), lava);
      vec3 jelly = mix(rb, hot, uRage);
      diffuseColor.rgb = jelly * mix(1., .5, thick * .6);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.4);
      totalEmissiveRadiance += jelly * (.05 + .12 * (1. - thick)) + mix(vec3(1., .9, .75) * .16, vec3(1., .2, .04) * (.8 + .4 * sin(uTime * 9.)), uRage) * core
        + (bub * .32 + bubHi * .8) * mix(vec3(1.), vec3(1., .7, .3), uRage) + fr * mix(mix(rb, vec3(1.), .5), vec3(1., .16, .05), uRage) * .4 + uFlash * mix(jelly, vec3(1.), .45);`)
  }
  m.customProgramCacheKey = () => 'slime3'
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
  const body = new THREE.Mesh(geo, mat); body.position.y = .55; body.castShadow = true; g.add(body)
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
    const c = new THREE.Group(); c.position.y = 1.44; c.rotation.x = -.12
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
interface Puddle { m: THREE.Mesh; life: number; max: number; r: number }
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
  private size = 1; private sq = new THREE.Vector2(1, 1); private yaw = 0; private y = 0; private flash = 0
  private co?: Co; private wait = 0; private dt = 0; private t = 0
  private splits = 0; private minis: Mini[] = []; private balls: Ball[] = []; private puddles: Puddle[] = []; private effects: Fx[] = []
  private lastSwing = -1; private bumpCd = 0; private lastBash = -1; private moving = false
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
  constructor(private hero: Player) {
    this.body = slimeBody(this.mat.m, true); this.root.add(this.body)
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2
    this.ring = new THREE.Mesh(new THREE.CircleGeometry(1, 72), dangerMat()); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false
    this.burst = new Burst(400); this.fx.add(this.shadow, this.ring, this.burst.points)
    this.body.rotation.order = 'YXZ'
    this.body.traverse(o => { if (o.name === 'brow') this.brows.push(o) }); this.mouth = this.body.getObjectByName('mouth')!; this.smile = this.body.getObjectByName('smile')!; this.mouthGlow = this.mouth.getObjectByName('glow') as THREE.Mesh
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xfff6c8, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }))
    this.glint.visible = false; this.glint.renderOrder = 10; this.fx.add(this.glint)
    this.reset()
  }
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
    this.minis = []; this.balls = []; this.puddles = []; this.effects = []
    this.hp = BOSS.hp; this.rage = 0; this.splits = 0; this.size = 1; this.sq.set(1, 1); this.active = false; this.co = undefined; this.ring.visible = false; this.lean = 0; this.glintT = 0; this.glint.visible = false; this.mouthK = 0; this.trail = 0; this.moving = false
    this.mat.u.uRage.value = 0; this.root.position.set(0, 0, -2); this.lastPos.set(0, 0, -2); this.y = 40; this.yaw = 0; this.root.visible = !this.dead; this.shadow.visible = false
  }
  /** วางเอฟเฟกต์ทุกชนิดไว้ครั้งหนึ่งตอนโหลด เพื่อเตรียม shader (เรียก reset ต่อเพื่อเก็บกวาด) */
  warm() {
    const at = new THREE.Vector3(); this.puddle(at); this.ring.visible = true; this.y = 0
    this.effects.push({ m: new THREE.Mesh(new THREE.CircleGeometry(1, 8), shockMat(RED.clone())), t: 0, dur: 1, from: 1, to: 1 }, { m: new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), t: 0, dur: 1, from: 1, to: 1 })
    for (const e of this.effects) this.fx.add(e.m)
  }
  /** เริ่มสู้ (ไม่เริ่มซ้ำระหว่างท่าตายที่เลือดหมดแล้ว) */
  start() { if (this.dead || this.active || this.hp <= 0) return; this.active = true; this.co = this.brain() }

  // ---------- เดินเกมทีละเฟรม ----------
  update(dt: number) {
    this.dt = dt; this.t += dt; this.bumpCd -= dt
    for (const u of [this.mat.u, this.miniMat.u, this.ballMat.u, this.redMat.u]) u.uTime.value = this.t
    this.flash = Math.max(0, this.flash - dt * 6); this.mat.u.uFlash.value = this.flash * .32
    if (this.co) {
      this.wait -= dt
      while (this.co && this.wait <= 0) { const r = this.co.next(); if (r.done) { this.co = undefined; break } if (r.value <= 0) { this.wait = 0; break } this.wait = r.value }
    }
    // หันหน้าและเด้งดึ๋งตามจังหวะหายใจ
    const breathe = 1 + Math.sin(this.t * 3.2) * .03, s = BOSS.radius * this.size
    this.body.scale.set(s * this.sq.x * breathe, s * this.sq.y / breathe, s * this.sq.x * breathe)
    this.sq.lerp(new THREE.Vector2(1, 1), 1 - Math.pow(.02, dt))
    this.body.rotation.y = this.yaw; this.body.rotation.x = this.lean; this.body.position.y = this.y
    this.lean *= Math.pow(.004, dt)
    for (const b of this.brows) b.visible = this.rage > .4
    this.mouth.visible = this.mouthK > .03; this.smile.visible = !this.mouth.visible; this.mouth.scale.set(.4 + this.mouthK * .9, .2 + this.mouthK * 1.1, 1)
    ;(this.mouthGlow.material as THREE.MeshBasicMaterial).color.set(this.rage ? 0xff5a30 : 0xbfffe0).multiplyScalar(.7 + Math.sin(this.t * 30) * .3 * this.mouthK)
    // เมือกตามทาง: ทุกครั้งที่ไถลบนพื้นไปได้ราว 1.6 หน่วย ทิ้งไว้หนึ่งกอง
    if (this.active && !this.dead && this.y < .5) {
      const dx = this.pos.x - this.lastPos.x, dz = this.pos.z - this.lastPos.z, d = Math.hypot(dx, dz)
      if (d < 3) this.trail += d
      if (this.trail > 1.6 && d > 0) { this.trail = 0; this.puddle(this.pos.clone().add(new THREE.Vector3(-dx / d, 0, -dz / d).multiplyScalar(this.hitR * .6))); this.sfx('plop', this.pos, .45) }
    }
    this.lastPos.copy(this.pos)
    // ประกายเหนือหัวบอส = จังหวะกดกลิ้ง
    if (this.glintT > 0) {
      this.glintT -= dt; const k = 1 - this.glintT / .4, top = BOSS.radius * this.size * this.sq.y * 1.9 + this.y + .4
      this.glint.visible = this.glintT > 0; this.glint.position.set(this.pos.x, top, this.pos.z); this.glint.scale.setScalar(Math.sin(Math.min(k * 1.6, 1) * Math.PI / 2) * 3.4 * (1 - Math.max(0, k - .6) / .4))
      ;(this.glint.material as THREE.SpriteMaterial).rotation = k * 1.2
    }
    this.shadow.visible = this.root.visible && this.active; this.shadow.position.set(this.pos.x, .04, this.pos.z)
    const sh = s * 1.1 / (1 + this.y * .08); this.shadow.scale.setScalar(sh); (this.shadow.material as THREE.MeshBasicMaterial).opacity = .4 / (1 + this.y * .1)
    // กันผู้เล่นทะลุตัวบอส
    const hp = this.hero.root.position
    if (this.root.visible && !this.airborne && this.active) { const dx = hp.x - this.pos.x, dz = hp.z - this.pos.z, d = Math.hypot(dx, dz) || 1e-3, R = this.hitR * .92 + .35; if (d < R && hp.y < this.y + s * 1.4) { hp.x = this.pos.x + dx / d * R; hp.z = this.pos.z + dz / d * R } }
    this.tickMinis(dt); this.tickBalls(dt); this.tickPuddles(dt); this.tickFx(dt); this.burst.update(dt)
    this.checkPlayerHits(); this.pressGrass()
  }
  /** หญ้าล้มใต้บอส เมือก ร่างแยก และในวงเตือน (วงกับเมือกจึงเห็นชัด ไม่ถูกหญ้าบัง) */
  private pressGrass() {
    if (this.root.visible && this.active && this.y < 1.2) press.stamp(this.pos.x, this.pos.z, this.hitR * 1.15)
    if (this.ring.visible) press.stamp(this.ring.position.x, this.ring.position.z, this.ring.scale.x * 1.1, .95)
    for (const p of this.puddles) press.stamp(p.m.position.x, p.m.position.z, p.m.scale.x * 1.3)
    for (const m of this.minis) if (m.g.position.y < .3) press.stamp(m.g.position.x, m.g.position.z, .75, .9)
    for (const b of this.balls) press.stamp(b.m.position.x, b.m.position.z, b.stuck >= 0 ? 1 : .6, .9)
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
  /** R กระโดดฟาดพื้นของผู้เล่น: ดาเมจบอสในวง ร่างแยกในวงแตกหมด */
  playerSlam(at: THREE.Vector3) {
    const R = SS.slamR
    this.shockwave(at, R + .5, .35, new THREE.Color(1, .85, .5)); this.burst.emit(at.clone().setY(.3), 36, DUST, 7, true)
    let hit = false
    if (this.active && !this.dead && !this.airborne && this.hp > 0 && Math.hypot(this.pos.x - at.x, this.pos.z - at.z) - this.hitR < R) { this.damage(SS.slamDmg); hit = true }
    for (const m of [...this.minis]) if (m.state === 'crawl' && Math.hypot(m.g.position.x - at.x, m.g.position.z - at.z) < R + .5) { this.popMini(m); hit = true }
    if (hit) this.onHit()
  }
  /** เสียท่า: ยกเลิกท่าที่ทำอยู่ เซไปครู่หนึ่ง แล้วคิดท่าใหม่ */
  private stagger() {
    this.moving = false; this.ring.visible = false; this.mouthK = 0; this.lean = -.3; this.y = 0; this.body.position.x = 0; this.glintT = 0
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
    this.hp = Math.max(0, this.hp - n); this.flash = 1; this.sq.set(1.08, .9); this.sfx('squish')
    const d = this.hero.root.position.clone().sub(this.pos).setY(0).normalize().multiplyScalar(this.hitR)
    impact.flash(this.pos.clone().add(d.clone().multiplyScalar(1.02)).setY(this.y + 1.1), n >= 70 ? 3.6 : 2.4, this.rage ? 0xffb070 : 0xfff4d0)
    this.burst.emit(this.pos.clone().add(d).setY(this.y + 1.2), 14, this.rage ? RED : null, 5)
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
      const d = this.distToHero(), r = Math.random(); let last: 'bump' | 'charge' | 'jump' | 'spit'
      if (d < this.hitR + 2.2 && r < .55) { last = 'bump'; yield* this.act(this.bump()) }
      else if (d > 9 ? r < .35 : r < .3) { last = 'charge'; yield* this.act(this.charge(this.rage ? 2 : 1)) }
      else if (r < .68) { last = 'jump'; yield* this.act(this.jump(this.rage ? 5 : 1)) }
      else { last = 'spit'; yield* this.act(this.spit(this.rage ? 'red' : 'normal')) }
      // คลุ้มคลั่ง: ต่อท่าที่สองทันทีโดยไม่พัก (เกินครึ่งของรอบ)
      if (this.rage && this.hp > 0 && Math.random() < .55) {
        if (last === 'charge') yield* this.act(this.jump(2))
        else if (last === 'jump') yield* this.act(this.spit('red'))
        else if (last === 'spit') yield* this.act(this.charge(2))
        else yield* this.act(this.jump(2))
      }
      yield (this.rage ? .3 : 1) + Math.random() * (this.rage ? .3 : .5) // ช่วงให้ผู้เล่นสวนกลับ
    }
  }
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

  /** ชนธรรมดาเมื่ออยู่ใกล้ */
  private *bump(): Co {
    // ง้าง: เอนหลังยืดตัวขึ้น แล้วค้างไว้ครู่หนึ่งพร้อมประกาย
    this.sfx('huff', this.pos, .9)
    yield* this.over(.6 / this.pace, k => { this.turn(this.angleToHero(), 10); this.lean = -.42 * k; this.sq.set(1 - k * .08, 1 + k * .14) })
    this.cue()
    yield* this.over(.25, () => { this.lean = -.42; this.sq.set(.92, 1.14); this.body.position.x = Math.sin(this.t * 70) * .03 })
    this.body.position.x = 0; this.lean = .38
    const dir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), start = this.pos.clone(); let hit = false
    this.sfx('bump')
    yield* this.over(.22, k => {
      this.pos.copy(start).addScaledVector(dir, 2.8 * k); this.clampArena(this.pos, this.hitR); this.sq.set(.85, 1.2); this.y = Math.sin(k * Math.PI) * .6
      if (!hit && this.distToHero() < this.hitR + .55) { hit = true; this.hurtHero(BOSS.bump, 9) }
    })
    this.y = 0; this.sq.set(1.25, .8)
    yield .5
  }

  /** พุ่งเข้าหา ทิ้งเมือกตามทาง */
  private *charge(times: number): Co {
    for (let n = 0; n < times; n++) {
      // ง้าง: ถอยหลังนิดหนึ่ง แล้วตะกุยพื้นเหมือนกระทิง ฝุ่นฟุ้งด้านหลัง
      this.sfx('chargeUp', this.pos, 1, n ? 1.3 : 1)
      if (!n) yield* this.over(.4 / this.pace, k => { this.turn(this.angleToHero(), 8); this.pos.addScaledVector(this.fwd, -2.2 * (1 - k) * this.dt); this.clampArena(this.pos, this.hitR); this.lean = -.15 * k; this.sq.set(1 + k * .1, 1 - k * .1) })
      let paw = 0
      yield* this.over((n ? .45 : .5) / this.pace, k => {
        this.turn(this.angleToHero(), 8); this.lean = .12 + Math.sin(k * Math.PI * 6) * .14; this.sq.set(1.15, .85)
        paw -= this.dt; if (paw <= 0) { paw = .16; this.burst.emit(this.pos.clone().addScaledVector(this.fwd, -this.hitR * .8).setY(.2), 6, DUST, 3, true); impact.dust(this.pos.clone().addScaledVector(this.fwd, -this.hitR * .8), 5, 3, .8); this.sfx('scrape', this.pos, .8, .9 + Math.random() * .3) }
      })
      // ล็อกทิศแล้วค้าง: เห็นประกายเมื่อไรให้หลบออกด้านข้างหรือกลิ้ง
      if (!(this.rage && n)) this.cue() // คลุ้มคลั่ง: ประกายแค่จังหวะแรก ที่เหลือต้องจำจังหวะเอง
      yield* this.over(.22, () => { this.lean = .2; this.sq.set(1.2, .8); this.body.position.x = Math.sin(this.t * 60) * .05 })
      this.body.position.x = 0
      const dir = this.fwd, maxD = Math.min(this.distToHero() + 6, 24)
      let went = 0, hit = false
      this.sfx('dash')
      while (went < maxD) {
        const step = 15 * this.pace * this.dt; went += step
        this.pos.addScaledVector(dir, step); this.sq.set(.85, 1.15); this.y = Math.abs(Math.sin(went * 1.2)) * .25
        if (!hit && this.distToHero() < this.hitR + .5) { hit = true; this.hurtHero(BOSS.charge, 11) }
        if (Math.hypot(this.pos.x, this.pos.z) > ARENA_R - this.hitR) { this.clampArena(this.pos, this.hitR); this.onShake(.3); this.sq.set(1.3, .7); this.sfx('thud'); break }
        yield 0
      }
      this.y = 0
      yield* this.over(.3, k => { this.pos.addScaledVector(dir, 6 * (1 - k) * this.dt); this.clampArena(this.pos, this.hitR); this.sq.set(1.2 - k * .2, .85 + k * .15) })
    }
    yield .45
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
      glow -= this.dt; if (glow <= 0) { glow = .05; this.burst.emit(this.mouthAt(), 2, kind === 'red' ? RED : GLOW, 1) }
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
      if (Math.hypot(h.x - b.m.position.x, h.z - b.m.position.z) < .8 && h.y < 1.9) { if (this.hero.hurt(Math.round((b.red ? BOSS.redBall : BOSS.ball) * this.dmgMul), b.m.position, 6)) this.onShake(.2); this.sfx('splat', b.m.position); this.burst.emit(b.m.position, 16, b.red ? RED : null, 4); kill(); continue }
      const out = Math.hypot(b.m.position.x, b.m.position.z) > ARENA_R + 1
      if (b.travel > b.range || out) {
        if (b.red) { b.stuck = 0; b.vel.set(0, 0, 0); b.m.position.y = .4; this.clampArena(b.m.position, .5); this.sfx('stick', b.m.position) }
        else { this.burst.emit(b.m.position, 10, null, 3); this.sfx('splat', b.m.position, .6); kill() }
      }
    }
  }
  private blast(at: THREE.Vector3) {
    const R = 2.8; this.shockwave(at, R + .6, .35, RED); this.sfx('boom', at); this.burst.emit(at.clone().setY(.8), 40, RED, 8); this.onShake(.4)
    const fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fireball.position.copy(at).setY(.6); this.fx.add(fireball)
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
    const c = this.rage ? new THREE.Color(1, .25, .2) : new THREE.Color().setHSL(Math.random(), .85, .55)
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: c, roughness: .5, clearcoat: .22, clearcoatRoughness: .25, envMapIntensity: .5, transparent: true, opacity: .82, emissive: c, emissiveIntensity: .1, depthWrite: false }))
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.283); m.position.set(at.x, .03 + Math.random() * .012, at.z); m.scale.setScalar(.1); this.fx.add(m)
    const life = BOSS.puddleLife[0] + Math.random() * (BOSS.puddleLife[1] - BOSS.puddleLife[0])
    this.puddles.push({ m, life, max: life, r })
  }
  private tickPuddles(dt: number) {
    const h = this.hero.root.position
    for (const p of [...this.puddles]) {
      p.life -= dt; const grow = Math.min(1, (p.max - p.life) * 6), fade = Math.min(1, p.life / .8)
      p.m.scale.setScalar(p.r * grow * (.7 + .3 * fade)); (p.m.material as THREE.MeshStandardMaterial).opacity = .85 * fade
      if (p.life <= 0) { this.fx.remove(p.m); (p.m.material as THREE.Material).dispose(); this.puddles.splice(this.puddles.indexOf(p), 1); continue }
      if (this.hero.grounded && Math.hypot(h.x - p.m.position.x, h.z - p.m.position.z) < p.r * .95) this.hero.slow = Math.max(this.hero.slow, BOSS.puddleSlow)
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
  force(move: 'bump' | 'charge' | 'jump' | 'spit' | 'split' | 'enrage', n = 1) {
    this.active = true; this.root.visible = true; this.y = 0
    const g = move === 'bump' ? this.act(this.bump()) : move === 'charge' ? this.act(this.charge(n)) : move === 'jump' ? this.act(this.jump(n)) : move === 'spit' ? this.act(this.spit(this.rage ? 'red' : 'normal')) : move === 'split' ? this.split(n) : this.enrage()
    const self = this; this.co = (function* () { yield* g; self.co = self.brain2() })(); this.wait = 0
  }
  private *brain2(): Co { while (true) yield 1 }
}

const BALL_GEO = new THREE.SphereGeometry(.42, 20, 14)
const PUDDLE_GEOS = [0, 1, 2].map(s => {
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
class Burst {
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
