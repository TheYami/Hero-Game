// อัศวิน: เดิน วิ่ง กระโดด กลิ้ง ฟัน ดื่มยา นั่งพัก โดนตี ตาย
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { held, moveVec, peek, take } from './input.ts'
import { guardDome, impact, SwordTrail } from './fx.ts'
import { rimAll } from './look.ts'
import { collide, type Colliders } from './island.ts'
import type { SfxName } from './sfx.ts'
import { GREATSWORD as GS, SWORD_SHIELD as SS, WEAPON_MESHES, WEAPONS, type SkillKey, type Swing, type Weapon } from './weapons.ts'

type State = 'move' | 'roll' | 'attack' | 'sit' | 'stand' | 'hurt' | 'heal' | 'dead' | 'guard' | 'block' | 'bash' | 'leap' | 'slam'
const WALK = 3.2, RUN = 6.2, GRAV = 30, JUMP = 10.5
export const RADIUS = .35
/** ค่าพลังตัวละคร (ดาเมจและสตามินาตอนฟันอยู่ที่อาวุธ ดู weapons.ts) */
export const STATS = { hp: 100, st: 100, flasks: 3, flaskHeal: 45, stRoll: 22, stJump: 8, stRegen: 48, rollInvuln: .5, slowMul: .45 }
/** การพุ่งที่ชนแล้วทำดาเมจ (โล่กระแทก / แทงพุ่ง) */
interface Dash { dmg: number; time: number; stop: boolean; stagger: boolean }
export interface AimTarget { p: THREE.Vector3; r: number }
const ONCE = ['Jump_Start', 'Dodge_Forward', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', 'Sit_Floor_Down', 'Sit_Floor_StandUp', 'Hit_A', 'Death_A', 'Use_Item', 'Block', 'Block_Hit', 'Block_Attack', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', '2H_Melee_Attack_Stab']

export class Player {
  root = new THREE.Group(); vel = new THREE.Vector3(); state: State = 'move'; grounded = true; blob: THREE.Mesh
  hp = STATS.hp; st = STATS.st; flasks = STATS.flasks
  /** เวลาที่ยังติดเมือก (วินาที) */
  slow = 0
  swingId = 0
  /** อาวุธที่สวม กำหนดชุดสกิล Q E R */
  weapon: Weapon = WEAPONS.swordShield
  /** คูลดาวน์ที่เหลือของแต่ละสกิล (วินาที) */
  cd: Record<SkillKey, number> = { q: 0, e: 0, r: 0 }
  /** ยกโล่อยู่: กันได้ 1 ครั้งภายในเวลานี้ */
  guardT = 0
  bashId = 0
  /** ลงพื้นจากกระโดดฟาด: ตำแหน่งที่ฟาด */
  onSlam: (at: THREE.Vector3) => void = () => {}
  /** การพุ่งที่กำลังทำ */
  dash: Dash = { dmg: 0, time: 0, stop: true, stagger: false }
  private bashT = 0; private leapFrom = new THREE.Vector3(); private leapTo = new THREE.Vector3(); private leapT = 0
  /** เรียกเมื่อต้องเล่นเสียง */
  onSfx: (n: SfxName, pitch?: number) => void = () => {}
  private stepDist = 0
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
  private inv = 0; private stDelay = 0; private healed = false; private rollT = 0
  constructor(g: GLTF) {
    const m = this.model = SkeletonUtils.clone(g.scene); m.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
    rimAll(m, 0xa8c8ff, 2.6, .7); m.scale.setScalar(.72); this.root.add(m, this.dome.mesh)
    // เงาวงกลมใต้เท้า ช่วยกะระยะตอนกระโดดแบบเกมแพลตฟอร์ม
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2
    this.mixer = new THREE.AnimationMixer(m)
    for (const c of g.animations) this.acts.set(c.name, this.mixer.clipAction(c))
    for (const k of ONCE) { const a = this.acts.get(k); if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true } }
    this.setWeapon(WEAPONS.swordShield)
    this.play('Idle', 0)
  }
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
    a.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(fade).play(); this.cur?.fadeOut(fade); this.cur = a; return a
  }
  clipLen(name: string) { return this.acts.get(name)?.getClip().duration ?? .5 }
  get sitting() { return this.state === 'sit' }
  get dead() { return this.state === 'dead' }
  /** ดาบอยู่ในช่วงที่ฟันโดน */
  get swinging() { if (this.state !== 'attack' || this.holding) return false; const k = this.atkK, h = this.sw.hits[this.hitIdx]; return k >= h[0] && k <= h[1] }
  private get atkK() { return this.atkT * this.atkSpeed / this.atkLen }
  private get holding() { return this.charging && !this.released && this.atkK >= GS.heavyHold }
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
  get bashing() { return this.state === 'bash' && this.bashT < this.dash.time + .05 }
  /** บอสโดนกระแทกแล้ว: หยุดพุ่ง เด้งถอยนิดหน่อย */
  bashHit() { if (!this.dash.stop) return; this.bashT = 1; this.vel.x *= -.25; this.vel.z *= -.25 }

  place(p: THREE.Vector3, face: number) { this.root.position.copy(p); this.face = face; this.root.rotation.y = face; this.vel.set(0, 0, 0) }
  /** ฟื้นที่กองไฟ: เลือด สตามินา ยา เต็ม */
  refill() { this.hp = STATS.hp; this.st = STATS.st; this.flasks = STATS.flasks; this.slow = 0; this.cd = { q: 0, e: 0, r: 0 } }
  respawn(p: THREE.Vector3, face: number) { this.refill(); this.place(p, face); this.state = 'move'; this.grounded = true; this.inv = 0; this.combo = 0; this.guardT = 0; this.play('Idle', 0, 1, true) }

  sit(at: THREE.Vector3, done?: () => void) {
    if (this.state !== 'move' || !this.grounded) return
    this.state = 'sit'; this.vel.set(0, 0, 0); this.face = Math.atan2(at.x - this.root.position.x, at.z - this.root.position.z)
    this.play('Sit_Floor_Down', .2); this.timer = this.clipLen('Sit_Floor_Down'); this.onSitDone = done
  }
  stand() { if (this.state !== 'sit') return; this.state = 'stand'; this.play('Sit_Floor_StandUp', .15); this.timer = this.clipLen('Sit_Floor_StandUp') * .85 }

  /** โดนโจมตี: คืน true ถ้าโดนจริง (กลิ้งช่วงต้นหรือเพิ่งโดนตีจะไม่โดน) */
  hurt(dmg: number, from: THREE.Vector3, knock = 7) {
    if (this.state === 'dead' || this.inv > 0 || (this.state === 'roll' && this.rollT < STATS.rollInvuln)) return false
    if (this.state === 'leap' || this.bashing) return false // ลอยอยู่หรือกำลังพุ่งกระแทก ไม่โดน
    if (this.guardT > 0) { // ยกโล่กันไว้: ไม่เสียเลือด ถอยนิดหน่อย โล่หมดฤทธิ์
      this.guardT = 0; this.inv = .3; this.state = 'block'; this.timer = .4
      const dx = this.root.position.x - from.x, dz = this.root.position.z - from.z, d = Math.hypot(dx, dz) || 1
      this.vel.set(dx / d * 3, 0, dz / d * 3); this.face = Math.atan2(-dx, -dz); this.play('Block_Hit', .05, 1.4, true); this.onSfx('block'); impact.flash(this.root.position.clone().add(new THREE.Vector3(-dx / d, 1, -dz / d)), 2.8, 0x9fd8ff)
      return false
    }
    this.hp = Math.max(0, this.hp - dmg); this.inv = .6
    const dx = this.root.position.x - from.x, dz = this.root.position.z - from.z, d = Math.hypot(dx, dz) || 1
    this.vel.set(dx / d * knock, 3.5, dz / d * knock); this.grounded = false
    if (this.hp <= 0) { this.state = 'dead'; this.play('Death_A', .1); this.onSfx('hurt'); this.onSfx('die'); return true }
    this.onSfx('hurt')
    this.state = 'hurt'; this.timer = .5; this.combo = 0; this.face = Math.atan2(-dx, -dz); this.play('Hit_A', .05, 1.2, true)
    return true
  }

  update(dt: number, camYaw: number, col: Colliders, aim?: THREE.Vector3) {
    const p = this.root.position, mv = moveVec(), slowMul = this.slow > 0 ? STATS.slowMul : 1
    this.timer -= dt; this.inv -= dt; this.slow -= dt; this.stDelay -= dt; this.guardT -= dt
    for (const k of ['q', 'e', 'r'] as SkillKey[]) this.cd[k] = Math.max(0, this.cd[k] - dt)
    const lockFace = () => { if (aim) this.face = Math.atan2(aim.x - p.x, aim.z - p.z) }
    const damp = (k: number) => { this.vel.x *= Math.pow(k, dt); this.vel.z *= Math.pow(k, dt) }
    if (this.state === 'dead') damp(.01)
    else if (this.state === 'sit') {
      if (this.timer <= 0 && this.cur === this.acts.get('Sit_Floor_Down')) { this.play('Sit_Floor_Idle', .3); this.onSfx('sit'); this.onSitDone?.(); this.onSitDone = undefined }
      if (this.timer < -.2 && (mv.len > .3 || take('jump') || take('roll') || take('use'))) this.stand()
    } else if (this.state === 'stand') { if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'hurt') { if (this.grounded) damp(.02); if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'heal') {
      damp(.001)
      if (!this.healed && this.timer < this.dur * .45) { this.healed = true; this.hp = Math.min(STATS.hp, this.hp + STATS.flaskHeal); this.onSfx('heal') }
      if (this.timer <= 0) this.state = 'move'
    }
    else if (this.state === 'roll') { this.rollT += dt; if (this.timer <= 0) this.state = 'move'; else damp(.25) }
    else if (this.state === 'guard') {
      damp(.0005)
      if (this.cur === this.acts.get('Block') && this.timer < SS.guardTime - .35) this.play('Blocking', .15)
      if (mv.len > .05) this.face = this.moveFace(mv, camYaw); else lockFace()
      // ลดโล่: หมดเวลา หรือกดกลิ้ง/กระโดด/ฟัน/สกิลอื่น
      if (this.guardT <= 0 || peek('roll') || peek('jump') || peek('attack') || peek('skillE') || peek('skillR')) { this.guardT = 0; this.state = 'move' }
    }
    else if (this.state === 'block') { damp(.01); if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'bash') {
      this.bashT += dt
      if (this.bashT >= this.dash.time) damp(.0005)
      if (this.timer <= 0) this.state = 'move'
    }
    else if (this.state === 'leap') {
      // โค้งกระโดดไปจุดหมาย ควบคุมตำแหน่งเอง ไม่ใช้แรงโน้มถ่วง
      this.leapT += dt; const k = Math.min(1, this.leapT / SS.slamTime)
      p.lerpVectors(this.leapFrom, this.leapTo, k); p.y = 4 * SS.slamHeight * k * (1 - k); this.vel.set(0, 0, 0)
      if (k >= 1) {
        p.y = 0; this.grounded = true; this.state = 'slam'; this.timer = .5
        const a = this.play('1H_Melee_Attack_Chop', .04, 1.3, true); if (a) a.time = this.clipLen('1H_Melee_Attack_Chop') * .45
        this.onSfx('slam'); this.onSlam(p.clone())
      }
    }
    else if (this.state === 'slam') { damp(.001); if (this.timer <= 0) this.state = 'move' }
    else if (this.state === 'attack') {
      damp(.004)
      // ฟันหนักชาร์จ: ปล่อยปุ่ม (หรือชาร์จเต็ม) แล้วค่อยฟาด ดาเมจตามเวลาที่ค้าง
      if (this.charging && !this.released && (!held('skillE') || this.holdT >= GS.heavyMax)) this.released = true
      if (this.holding) {
        if (this.holdT === 0) this.onSfx('chargeUp', 1.4)
        this.holdT += dt; this.dmgNow = Math.round(GS.heavyMin + (GS.heavyTop - GS.heavyMin) * this.charge)
        if (mv.len > .05) this.face = this.moveFace(mv, camYaw); else lockFace()
        this.cur?.setEffectiveTimeScale(0)
      } else { this.atkT += dt; this.cur?.setEffectiveTimeScale(this.atkSpeed) }
      const k = this.atkK, hits = this.sw.hits, last = hits[hits.length - 1][1]
      if (this.atkCombo && take('attack', 700)) this.queued = true // กดล่วงหน้าได้ ต่อคอมโบเมื่อดาบฟาดจบ
      if (k < hits[0][0] && (aim || this.aimTarget)) { const a = aim ?? this.aimTarget!.p; this.face = Math.atan2(a.x - p.x, a.z - p.z) } // หันตามเป้าระหว่างง้าง
      if (this.hitIdx < hits.length - 1 && k > hits[this.hitIdx][1]) { this.hitIdx++; this.swingId++; this.sounded = false } // ท่าที่โดนหลายครั้ง
      if (!this.sounded && k >= hits[this.hitIdx][0]) { this.sounded = true; this.onSfx('swing', this.sw.pitch) }
      if (this.atkCombo && k >= last && this.queued && this.combo < this.weapon.combo.length && this.st > 0) this.swing(mv.len > .05 ? this.moveFace(mv, camYaw) : undefined, aim)
      else if (k >= last && (peek('roll') || peek('jump') || peek('skillQ') || peek('skillE') || peek('skillR'))) this.endAttack() // ยกเลิกท่าหลังดาบฟาดได้
      else if (k >= this.sw.end) this.endAttack()
    }
    if (this.state === 'move') {
      // ทิศทางอิงกล้อง: ดันขึ้น = เดินออกจากกล้อง
      const sx = Math.sin(camYaw), cz = Math.cos(camYaw), wx = mv.x * cz + mv.y * sx, wz = -mv.x * sx + mv.y * cz
      const spd = (mv.len > .7 ? RUN : WALK) * slowMul, k = this.grounded ? 14 : 4
      this.vel.x += (wx * spd - this.vel.x) * Math.min(1, k * dt); this.vel.z += (wz * spd - this.vel.z) * Math.min(1, k * dt)
      if (mv.len > .05) this.face = Math.atan2(wx, wz)
      const spend = (c: number) => { this.st -= c; this.stDelay = .6; return true }
      const ready = this.grounded && this.st > 0
      if (ready && take('jump') && spend(STATS.stJump)) { this.vel.y = JUMP; this.grounded = false; this.play('Jump_Start', .08); this.onSfx('jump') }
      else if (ready && take('roll') && spend(STATS.stRoll)) {
        if (mv.len < .05) lockFace()
        const d = this.face; this.state = 'roll'; this.rollT = 0; this.vel.x = Math.sin(d) * 9 * slowMul; this.vel.z = Math.cos(d) * 9 * slowMul; this.play('Dodge_Forward', .06, 1.3, true); this.onSfx('roll'); this.timer = this.clipLen('Dodge_Forward') / 1.3 * .9
      }
      else if (ready && take('attack')) { this.combo = 0; this.swing(mv.len > .05 ? this.face : undefined, aim) }
      else if (this.grounded && this.cd.q <= 0 && take('skillQ')) this.skill('q', mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.cd.e <= 0 && take('skillE')) this.skill('e', mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.cd.r <= 0 && take('skillR')) this.skill('r', mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.flasks > 0 && this.hp < STATS.hp && take('heal')) { this.flasks--; this.state = 'heal'; this.healed = false; this.dur = this.timer = 1.1; this.play('Use_Item', .1, 1.1, true) }
      else if (this.grounded) { const h = Math.hypot(this.vel.x, this.vel.z); this.play(h > 4.4 ? 'Running_A' : h > .5 ? 'Walking_A' : this.weapon.idle, .2, h > 4.4 ? 1 : Math.max(.7, h / WALK)) }
      else if (this.vel.y < 0) this.play('Jump_Idle', .25)
    }
    if (this.stDelay <= 0 && this.state !== 'attack' && this.state !== 'roll') this.st = Math.min(STATS.st, this.st + STATS.stRegen * dt * (this.state === 'heal' ? .4 : 1))
    // แรงโน้มถ่วงลอยตัวนิดหน่อยที่จุดสูงสุด ให้ฟีลกระโดดแบบเกมแพลตฟอร์ม
    if (!this.grounded && this.state !== 'leap') { const g = this.vel.y > 0 && this.vel.y < 3 ? GRAV * .55 : GRAV; this.vel.y -= g * dt }
    p.addScaledVector(this.vel, dt)
    if (this.state !== 'leap' && p.y <= 0) { if (!this.grounded && this.vel.y < -6) { this.onSfx('land'); impact.dust(p, 9, 2.6, .45, 0xd8c09a, .3) }; this.grounded = true; p.y = 0; this.vel.y = 0 }
    // เสียงเท้า: ทุกระยะก้าวตอนเดินบนพื้น เหยียบเมือกเป็นเสียงหนืด
    const hs = Math.hypot(this.vel.x, this.vel.z)
    if (this.grounded && this.state === 'move' && hs > .8) { this.stepDist += hs * dt; if (this.stepDist > (hs > 4.4 ? 1.5 : 1.05)) { this.stepDist = 0; this.onSfx(this.slow > 0 ? 'squelch' : 'step', hs > 4.4 ? 1.1 : 1); if (hs > 4.4) impact.dust(p, 2, .7, .3) } } else this.stepDist = .7
    collide(p, RADIUS, col)
    let d = this.face - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, (this.state === 'roll' || this.state === 'attack' || this.state === 'bash' || this.state === 'leap' ? 30 : 14) * dt)
    this.blob.position.set(p.x, .03, p.z); const s = 1 / (1 + p.y * .25); this.blob.scale.setScalar(s); (this.blob.material as THREE.MeshBasicMaterial).opacity = .35 * s
    // กะพริบตอนอมตะหลังโดนตี
    this.root.visible = this.state === 'dead' || this.inv <= 0 || Math.floor(this.inv * 20) % 2 === 0
    this.mixer.update(dt); this.effects(dt)
  }
  private grass = 0
  /** เส้นดาบ แสงชาร์จ โดมโล่ และฝุ่นเท้า */
  private effects(dt: number) {
    const p = this.root.position; this.dome.tick(dt, this.guardT > 0 || this.state === 'block')
    if (this.blade) {
      this.blade.o.updateWorldMatrix(true, false); const a = this.blade.o.localToWorld(this.blade.a.clone()), b = this.blade.o.localToWorld(this.blade.b.clone()), h = this.sw.hits[this.hitIdx], k = this.atkK, gs = this.weapon.id === 'greatsword'
      // เริ่มเส้นก่อนช่วงโดนนิดหน่อย ให้โค้งเต็มวง
      const on = (this.state === 'attack' && !this.holding && k > h[0] - .06 && k < h[1] + .04) || (this.state === 'bash' && !this.dash.stop && this.bashing) || this.state === 'slam' && this.timer > .35
      this.trail.update(dt, a, b, on, this.charge > .5 ? 0xff7a20 : gs ? 0xffb860 : 0x7ec4ff)
      const g = this.trail.glow; g.visible = this.state === 'attack' && this.charging && this.charge > .02 && !(this.released && k > h[1]); if (g.visible) { g.position.copy(b); g.scale.setScalar((.5 + this.charge * 1.9) * (1 + Math.sin(this.holdT * 40) * .12)); (g.material as THREE.SpriteMaterial).rotation = this.holdT * 3 }
    }
    this.grass -= dt
    if (this.grounded && this.grass <= 0 && (this.state === 'roll' || this.bashing)) { this.grass = .05; impact.dust(p, 2, 1.2, .5) }
  }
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
  /** ใช้สกิลตามอาวุธที่สวม */
  private skill(k: SkillKey, want?: number, aim?: THREE.Vector3) {
    this.cd[k] = this.weapon.skills[k].cd
    if (this.weapon.id === 'swordShield') { if (k === 'q') this.guard(); else if (k === 'e') this.bash(want, aim); else this.leap(want, aim) }
    else { if (k === 'q') this.spin(); else if (k === 'e') this.heavy(want, aim); else this.thrust(want, aim) }
  }
  // ---------- สกิลดาบสองมือ ----------
  /** Q หมุนดาบรอบตัว 2 รอบ (โดนรอบทิศ) */
  private spin() { this.startSwing(GS.spin, 1.3, false); this.vel.set(0, 0, 0) }
  /** E ฟันหนัก: กดค้างค้างท่าง้าง ปล่อยแล้วฟาด */
  private heavy(want?: number, aim?: THREE.Vector3) { this.aimAt(want, aim, 4); this.startSwing(GS.heavy, 1.1, false); this.charging = true; this.released = false; this.holdT = 0; this.vel.set(0, 0, 0) }
  /** R แทงพุ่งทะลุ */
  private thrust(want?: number, aim?: THREE.Vector3) {
    this.aimAt(want, aim, GS.thrustRange)
    this.dash = { dmg: GS.thrustDmg, time: GS.thrustTime, stop: false, stagger: false }
    this.state = 'bash'; this.bashT = 0; this.bashId++; this.timer = .6
    this.vel.set(Math.sin(this.face) * GS.thrustSpeed, 0, Math.cos(this.face) * GS.thrustSpeed)
    const a = this.play('2H_Melee_Attack_Stab', .05, 1.2, true); if (a) a.time = this.clipLen('2H_Melee_Attack_Stab') * .18
    this.onSfx('dash', 1.2)
  }
  /** หันหาเป้า: ล็อกอยู่ > เป้าใกล้สุดในระยะ > ทิศที่กด */
  private aimAt(want: number | undefined, lock: THREE.Vector3 | undefined, range: number) {
    const p = this.root.position, t = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined, range), a = lock ?? t?.p
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    return t
  }
  /** เริ่มท่าฟัน (ทั้งคอมโบและท่าสกิล) */
  private startSwing(sw: Swing, speed: number, combo: boolean) {
    this.sw = sw; this.atkSpeed = speed; this.atkCombo = combo; this.hitIdx = 0; this.dmgNow = sw.dmg; this.charging = false; this.released = true
    this.swingId++; this.state = 'attack'; this.queued = false; this.sounded = false; this.atkT = 0; this.atkLen = this.clipLen(sw.clip)
    this.play(sw.clip, .05, speed, true)
  }
  // ---------- สกิลดาบโล่ ----------
  /** Q ยกโล่ */
  private guard() {
    this.state = 'guard'; this.guardT = this.timer = SS.guardTime
    this.play('Block', .08, 1.6, true); this.onSfx('guard')
  }
  /** E พุ่งกระแทกโล่ไปทางเป้า */
  private bash(want?: number, lock?: THREE.Vector3) {
    this.aimAt(want, lock, SS.bashRange)
    this.dash = { dmg: SS.bashDmg, time: SS.bashTime, stop: true, stagger: true }
    this.state = 'bash'; this.bashT = 0; this.bashId++; this.timer = .55
    this.vel.set(Math.sin(this.face) * SS.bashSpeed, 0, Math.cos(this.face) * SS.bashSpeed)
    this.play('Block_Attack', .05, 1.7, true); this.onSfx('roll', .8)
  }
  /** R กระโดดไปหาเป้า (ล็อก > ใกล้สุดในระยะ > ข้างหน้า) แล้วฟาดพื้น */
  private leap(want?: number, lock?: THREE.Vector3) {
    const p = this.root.position, t = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined, SS.slamRange)
    const a = lock ?? t?.p, r = lock ? 2 : t?.r ?? 0
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    const dir = new THREE.Vector3(Math.sin(this.face), 0, Math.cos(this.face))
    const dist = a ? THREE.MathUtils.clamp(Math.hypot(a.x - p.x, a.z - p.z) - r - .5, 0, SS.slamRange) : 5
    this.leapFrom.copy(p).setY(0); this.leapTo.copy(p).setY(0).addScaledVector(dir, dist); this.leapT = 0
    this.state = 'leap'; this.grounded = false; this.vel.set(0, 0, 0)
    this.play('Jump_Idle', .08, 1, true); this.onSfx('jump', .8)
  }
  private swing(want?: number, lock?: THREE.Vector3) {
    const p = this.root.position, w = this.weapon, sw = w.combo[this.combo % w.combo.length]
    this.aimTarget = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined) // ไม่กดทิศ = เล็งเป้าใกล้สุดรอบตัว
    const a = lock ?? this.aimTarget?.p
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    this.st -= w.stAttack; this.stDelay = .6
    this.startSwing(sw, w.speed, true); this.combo++
    // ก้าวเข้าหาเป้า: ไกลก้าวยาว ใกล้แทบไม่ขยับ
    const gap = a && this.aimTarget ? Math.hypot(a.x - p.x, a.z - p.z) - this.aimTarget.r : lock ? Math.hypot(lock.x - p.x, lock.z - p.z) - 2 : 1.5
    const lunge = THREE.MathUtils.clamp(gap * 3, 1, 6)
    this.vel.x = Math.sin(this.face) * lunge; this.vel.z = Math.cos(this.face) * lunge
  }
}
