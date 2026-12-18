// อัศวิน: เดิน วิ่ง กระโดด กลิ้ง ฟัน ดื่มยา นั่งพัก โดนตี ตาย
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { moveVec, peek, take } from './input.ts'
import { rimAll } from './look.ts'
import { collide, type Colliders } from './island.ts'
import type { SfxName } from './sfx.ts'
import { SWORD_SHIELD as SS, WEAPONS, type SkillKey, type Weapon } from './weapons.ts'

type State = 'move' | 'roll' | 'attack' | 'sit' | 'stand' | 'hurt' | 'heal' | 'dead' | 'guard' | 'block' | 'bash' | 'leap' | 'slam'
const HIDE = /^(2H_Sword|1H_Sword_Offhand|Badge_Shield|Rectangle_Shield|Spike_Shield)$/
const WALK = 3.2, RUN = 6.2, GRAV = 30, JUMP = 10.5
export const RADIUS = .35
/** ค่าพลัง: ฟันสามจังหวะแรงขึ้นเรื่อย ๆ ใช้สตามินาทุกการกระทำ */
export const STATS = { hp: 100, st: 100, flasks: 3, flaskHeal: 45, combo: [30, 30, 46], stAttack: 16, stRoll: 22, stJump: 8, stRegen: 48, rollInvuln: .5, slowMul: .45 }
/** ท่าฟันสามจังหวะ: ช่วงดาบโดน (hit) และจุดจบท่า (end) เป็นสัดส่วนของคลิป วัดจากความเร็วปลายดาบจริง */
const SWINGS = [
  { clip: '1H_Melee_Attack_Slice_Diagonal', hit: [.3, .5], end: .62, pitch: 1 },
  { clip: '1H_Melee_Attack_Slice_Horizontal', hit: [.15, .36], end: .52, pitch: 1.15 },
  { clip: '1H_Melee_Attack_Chop', hit: [.44, .6], end: .72, pitch: .85 },
]
const ATK_SPEED = 1.5
export interface AimTarget { p: THREE.Vector3; r: number }
const ONCE = ['Jump_Start', 'Dodge_Forward', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', 'Sit_Floor_Down', 'Sit_Floor_StandUp', 'Hit_A', 'Death_A', 'Use_Item', 'Block', 'Block_Hit', 'Block_Attack']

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
  private bashT = 0; private leapFrom = new THREE.Vector3(); private leapTo = new THREE.Vector3(); private leapT = 0
  /** เรียกเมื่อต้องเล่นเสียง */
  onSfx: (n: SfxName, pitch?: number) => void = () => {}
  private stepDist = 0
  /** เป้าที่เล็งช่วยตอนฟัน (บอส ร่างแยก) */
  targets: () => AimTarget[] = () => []
  private sw = SWINGS[0]; private atkT = 0; private atkLen = 1; private queued = false; private sounded = false; private aimTarget?: AimTarget
  private mixer: THREE.AnimationMixer; private acts = new Map<string, THREE.AnimationAction>(); private cur?: THREE.AnimationAction
  private timer = 0; private dur = 1; private combo = 0; private face = 0; private onSitDone?: () => void
  private inv = 0; private stDelay = 0; private healed = false; private rollT = 0
  constructor(g: GLTF) {
    const m = SkeletonUtils.clone(g.scene); m.traverse(o => { if (HIDE.test(o.name)) o.visible = false; if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
    rimAll(m, 0xa8c8ff, 2.6, .7); m.scale.setScalar(.72); this.root.add(m)
    // เงาวงกลมใต้เท้า ช่วยกะระยะตอนกระโดดแบบเกมแพลตฟอร์ม
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.blob.rotation.x = -Math.PI / 2
    this.mixer = new THREE.AnimationMixer(m)
    for (const c of g.animations) this.acts.set(c.name, this.mixer.clipAction(c))
    for (const k of ONCE) { const a = this.acts.get(k); if (a) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true } }
    this.play('Idle', 0)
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
  get swinging() { if (this.state !== 'attack') return false; const k = this.atkK; return k >= this.sw.hit[0] && k <= this.sw.hit[1] }
  private get atkK() { return this.atkT * ATK_SPEED / this.atkLen }
  get swingDamage() { return STATS.combo[(this.combo - 1) % 3] }
  get facing() { return this.face }
  /** ช่วงที่โล่พุ่งกระแทกโดนได้ */
  get bashing() { return this.state === 'bash' && this.bashT < SS.bashTime + .05 }
  /** บอสโดนกระแทกแล้ว: หยุดพุ่ง เด้งถอยนิดหน่อย */
  bashHit() { this.bashT = 1; this.vel.x *= -.25; this.vel.z *= -.25 }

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
      this.vel.set(dx / d * 3, 0, dz / d * 3); this.face = Math.atan2(-dx, -dz); this.play('Block_Hit', .05, 1.4, true); this.onSfx('block')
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
      if (this.bashT >= SS.bashTime) damp(.0005)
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
      damp(.004); this.atkT += dt; const k = this.atkK
      if (take('attack', 700)) this.queued = true // กดล่วงหน้าได้ ต่อคอมโบเมื่อดาบฟาดจบ
      if (k < this.sw.hit[0] && (aim || this.aimTarget)) { const a = aim ?? this.aimTarget!.p; this.face = Math.atan2(a.x - p.x, a.z - p.z) } // หันตามเป้าระหว่างง้าง
      if (!this.sounded && k >= this.sw.hit[0]) { this.sounded = true; this.onSfx('swing', this.sw.pitch) }
      if (k >= this.sw.hit[1] && this.queued && this.combo < 3 && this.st > 0) this.swing(mv.len > .05 ? this.moveFace(mv, camYaw) : undefined, aim)
      else if (k >= this.sw.hit[1] && (peek('roll') || peek('jump') || peek('skillQ') || peek('skillE') || peek('skillR'))) { this.state = 'move'; this.combo = 0 } // กลิ้งยกเลิกท่าหลังดาบฟาดได้
      else if (k >= this.sw.end) { this.state = 'move'; this.combo = 0 }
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
      else if (this.grounded && this.cd.q <= 0 && take('skillQ')) this.guard()
      else if (this.grounded && this.cd.e <= 0 && take('skillE')) this.bash(mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.cd.r <= 0 && take('skillR')) this.leap(mv.len > .05 ? this.face : undefined, aim)
      else if (this.grounded && this.flasks > 0 && this.hp < STATS.hp && take('heal')) { this.flasks--; this.state = 'heal'; this.healed = false; this.dur = this.timer = 1.1; this.play('Use_Item', .1, 1.1, true) }
      else if (this.grounded) { const h = Math.hypot(this.vel.x, this.vel.z); this.play(h > 4.4 ? 'Running_A' : h > .5 ? 'Walking_A' : 'Idle', .2, h > 4.4 ? 1 : Math.max(.7, h / WALK)) }
      else if (this.vel.y < 0) this.play('Jump_Idle', .25)
    }
    if (this.stDelay <= 0 && this.state !== 'attack' && this.state !== 'roll') this.st = Math.min(STATS.st, this.st + STATS.stRegen * dt * (this.state === 'heal' ? .4 : 1))
    // แรงโน้มถ่วงลอยตัวนิดหน่อยที่จุดสูงสุด ให้ฟีลกระโดดแบบเกมแพลตฟอร์ม
    if (!this.grounded && this.state !== 'leap') { const g = this.vel.y > 0 && this.vel.y < 3 ? GRAV * .55 : GRAV; this.vel.y -= g * dt }
    p.addScaledVector(this.vel, dt)
    if (this.state !== 'leap' && p.y <= 0) { if (!this.grounded && this.vel.y < -6) this.onSfx('land'); this.grounded = true; p.y = 0; this.vel.y = 0 }
    // เสียงเท้า: ทุกระยะก้าวตอนเดินบนพื้น เหยียบเมือกเป็นเสียงหนืด
    const hs = Math.hypot(this.vel.x, this.vel.z)
    if (this.grounded && this.state === 'move' && hs > .8) { this.stepDist += hs * dt; if (this.stepDist > (hs > 4.4 ? 1.5 : 1.05)) { this.stepDist = 0; this.onSfx(this.slow > 0 ? 'squelch' : 'step', hs > 4.4 ? 1.1 : 1) } } else this.stepDist = .7
    collide(p, RADIUS, col)
    let d = this.face - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, (this.state === 'roll' || this.state === 'attack' || this.state === 'bash' || this.state === 'leap' ? 30 : 14) * dt)
    this.blob.position.set(p.x, .03, p.z); const s = 1 / (1 + p.y * .25); this.blob.scale.setScalar(s); (this.blob.material as THREE.MeshBasicMaterial).opacity = .35 * s
    // กะพริบตอนอมตะหลังโดนตี
    this.root.visible = this.state === 'dead' || this.inv <= 0 || Math.floor(this.inv * 20) % 2 === 0
    this.mixer.update(dt)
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
  // ---------- สกิลดาบโล่ ----------
  /** Q ยกโล่ */
  private guard() {
    this.cd.q = this.weapon.skills.q.cd; this.state = 'guard'; this.guardT = this.timer = SS.guardTime
    this.play('Block', .08, 1.6, true); this.onSfx('guard')
  }
  /** E พุ่งกระแทกโล่ไปทางเป้า */
  private bash(want?: number, lock?: THREE.Vector3) {
    const p = this.root.position, t = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined, SS.bashRange), a = lock ?? t?.p
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    this.cd.e = this.weapon.skills.e.cd; this.state = 'bash'; this.bashT = 0; this.bashId++; this.timer = .55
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
    this.cd.r = this.weapon.skills.r.cd; this.state = 'leap'; this.grounded = false; this.vel.set(0, 0, 0)
    this.play('Jump_Idle', .08, 1, true); this.onSfx('jump', .8)
  }
  private swing(want?: number, lock?: THREE.Vector3) {
    const p = this.root.position, sw = this.sw = SWINGS[this.combo % 3]
    this.aimTarget = lock ? undefined : this.pickTarget(want ?? this.face, want === undefined) // ไม่กดทิศ = เล็งเป้าใกล้สุดรอบตัว
    const a = lock ?? this.aimTarget?.p
    if (a) this.face = Math.atan2(a.x - p.x, a.z - p.z); else if (want !== undefined) this.face = want
    this.st -= STATS.stAttack; this.stDelay = .6
    this.combo++; this.swingId++; this.state = 'attack'; this.queued = false; this.sounded = false; this.atkT = 0; this.atkLen = this.clipLen(sw.clip)
    this.play(sw.clip, .05, ATK_SPEED, true)
    // ก้าวเข้าหาเป้า: ไกลก้าวยาว ใกล้แทบไม่ขยับ
    const gap = a && this.aimTarget ? Math.hypot(a.x - p.x, a.z - p.z) - this.aimTarget.r : lock ? Math.hypot(lock.x - p.x, lock.z - p.z) - 2 : 1.5
    const lunge = THREE.MathUtils.clamp(gap * 3, 1, 6)
    this.vel.x = Math.sin(this.face) * lunge; this.vel.z = Math.cos(this.face) * lunge
  }
}
