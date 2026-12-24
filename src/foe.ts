// ศัตรูที่ใช้ร่างอัศวิน: ลูกน้องปีศาจ และราชาปีศาจ (ไฟต์ในเรื่อง)
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Actor, LOOKS } from './actor.ts'
import { impact, skillFx } from './fx.ts'
import { collide, type Colliders } from './island.ts'
import type { Player } from './player.ts'
import type { SfxName } from './sfx.ts'
import { SWORD_SHIELD as SS } from './weapons.ts'

export const IMP = { hp: 90, dmg: 10, reach: 1.9, wind: .72, speed: 3 }
export const KING = { dmg: 24, reach: 4.4, wind: .85, speed: 3.4, waveR: 4.2, dashDmg: 26 }
/** งานรอบตัวที่ศัตรูเรียกใช้ */
export interface Stage { sfx: (n: SfxName, at: THREE.Vector3, vol?: number, pitch?: number) => void; shake: (v: number) => void; hit: () => void; col: Colliders }
type Blow = { clip: string; at: number; wind: number; reach: number; arc: number; dmg: number; wave?: number; dash?: number }

abstract class Foe extends Actor {
  hp = 1; r = .45; dead = false; protected st: 'wait' | 'chase' | 'wind' | 'after' | 'stun' | 'gone' = 'wait'; protected t = 0; private seen = { swing: -1, bash: -1 }; protected blow?: Blow; private flash = 0
  constructor(g: GLTF, clips: THREE.AnimationClip[], look: (typeof LOOKS)['imp' | 'king'], protected hero: Player, protected stage: Stage) { super(g, clips, look as never) }
  /** กำลังง้างหรือฟันอยู่ (ไว้จำกัดจำนวนตัวที่รุมพร้อมกัน) */
  get attacking() { return this.st === 'wind' }
  abstract damage(n: number): void
  /** กระโดดปักดาบของผู้เล่นลงใกล้ตัว */
  slam(at: THREE.Vector3) { if (!this.dead && this.pos.distanceTo(at) - this.r < SS.slamR) { this.damage(SS.slamDmg); this.stage.hit() } }
  /** ผู้เล่นฟัน/พุ่งโดนตัวนี้ไหม */
  private takeHits() {
    const h = this.hero, p = h.root.position, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz)
    if (h.bashing && h.bashId !== this.seen.bash && d < this.r + .95) { this.seen.bash = h.bashId; const dmg = h.dash.dmg; h.bashHit(); this.stage.sfx('bash', this.pos); this.damage(dmg); this.stage.hit(); return }
    if (!h.swinging || h.swingId === this.seen.swing || d - this.r > h.reach) return
    let a = Math.atan2(dx, dz) - h.facing; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > h.arc && d > this.r + .5) return
    this.seen.swing = h.swingId; this.damage(h.swingDamage); this.stage.hit()
  }
  protected spark(size = 1.8) { this.flash = 1; const p = this.hero.root.position; impact.flash(new THREE.Vector3(this.pos.x, .9, this.pos.z).lerp(new THREE.Vector3(p.x, .9, p.z), .35), size); this.stage.sfx('block', this.pos, .5, 1.3) }
  protected begin(b: Blow) { this.blow = b; this.st = 'wind'; this.t = 0; this.act(b.clip, this.len(b.clip) * b.at / b.wind, true, .12); this.stage.sfx('tell', this.pos, .6, .8); const e = this.pos.clone().setY(this.scale * 2.4); impact.flash(e, 1.3 * this.scale, 0xff5a3a) }
  /** จังหวะดาบลง */
  protected strike() {
    const b = this.blow!, h = this.hero, p = h.root.position; this.stage.sfx('swing', this.pos, 1, .7)
    if (b.wave) { const f = this.pos.clone().add(new THREE.Vector3(Math.sin(this.face) * 2.2, 0, Math.cos(this.face) * 2.2)); skillFx.slam(f, b.wave, 0xff3a2a, 1); this.stage.shake(.5); this.stage.sfx('slam', f); if (Math.hypot(p.x - f.x, p.z - f.z) < b.wave && p.y < .8) h.hurt(b.dmg, this.pos, 9); return }
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z; let a = Math.atan2(dx, dz) - this.face; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
    if (Math.hypot(dx, dz) < b.reach && a < b.arc && p.y < 1.6) h.hurt(b.dmg, this.pos, 7)
  }
  protected toHero() { return Math.hypot(this.hero.root.position.x - this.pos.x, this.hero.root.position.z - this.pos.z) }
  protected step(dt: number, speed: number) { this.look(this.hero.root.position); this.pos.x += Math.sin(this.face) * speed * dt; this.pos.z += Math.cos(this.face) * speed * dt }
  abstract think(dt: number, mayAttack: boolean): void
  tickFoe(dt: number, mayAttack: boolean) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt * 7); this.skin.u.uFlash.value.setScalar(this.flash * .5)
    if (!this.dead) { this.takeHits(); if (!this.dead) this.think(dt, mayAttack); collide(this.pos, this.r, this.stage.col); const p = this.hero.root.position, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz) || .01, R = this.r + .32; if (d < R && p.y < 1.5) { p.x = this.pos.x + dx / d * R; p.z = this.pos.z + dz / d * R } }
    this.update(dt)
  }
}

export class Imp extends Foe {
  hp = IMP.hp; private side = Math.random() < .5 ? 1 : -1; private cool = .4 + Math.random() * .8
  constructor(g: GLTF, clips: THREE.AnimationClip[], hero: Player, stage: Stage) { super(g, clips, LOOKS.imp, hero, stage) }
  /** กลับมาใหม่ที่จุดนี้ */
  reset(x: number, z: number) { this.hp = IMP.hp; this.dead = false; this.st = 'wait'; this.t = 0; this.cool = .4 + Math.random() * .8; this.model.scale.setScalar(this.scale); this.free(); this.play('Idle', 0, 1, true); return this.place(x, z) }
  wake() { if (this.st === 'wait') { this.st = 'chase'; this.t = 0 } }
  damage(n: number) {
    this.hp -= n; this.spark(); const p = this.hero.root.position, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz) || 1; this.pos.x += dx / d * .35; this.pos.z += dz / d * .35
    if (this.hp <= 0) { this.dead = true; this.st = 'gone'; this.t = 0; this.act('Death_A', 1.3, true, .08); this.stage.sfx('die', this.pos, .35, 1.8); return }
    this.st = 'stun'; this.t = 0; this.act('Hit_A', 1.3, false, .05)
  }
  think(dt: number, may: boolean) {
    this.cool -= dt; const d = this.toHero()
    if (this.st === 'chase') {
      if (this.hero.dead) { this.play('Idle', .3); return }
      if (d < IMP.reach * .85 && this.cool <= 0 && may) this.begin({ clip: '1H_Melee_Attack_Chop', at: .48, wind: IMP.wind, reach: IMP.reach, arc: .9, dmg: IMP.dmg })
      else if (d > IMP.reach * (may ? .8 : 1.7)) { this.free(); this.step(dt, IMP.speed); this.play('Running_A', .15, .8) }
      else { this.free(); this.step(dt, 0); this.pos.x += Math.cos(this.face) * this.side * .9 * dt; this.pos.z -= Math.sin(this.face) * this.side * .9 * dt; this.play('Walking_A', .2, .6) } // เดินวนดูเชิง
    } else if (this.st === 'wind') { if (this.t < IMP.wind * .6) this.step(dt, .6); if (this.t >= IMP.wind) { this.strike(); this.st = 'after'; this.t = 0 } }
    else if (this.st === 'after') { if (this.t > .75) { this.st = 'chase'; this.cool = .5 + Math.random() * 1.1; this.side *= -1 } }
    else if (this.st === 'stun') { if (this.t > .5) this.st = 'chase' }
    if (this.st !== 'chase') return
  }
  /** สลายเป็นเถ้า · คืน true เมื่อหายหมดแล้ว */
  fade(dt: number) {
    if (!this.dead) return false; const k = THREE.MathUtils.clamp((this.t - 1) / .8, 0, 1)
    if (k > 0 && Math.random() < dt * 40) skillFx.motes(this.pos.clone().setY(.3), 2, 0xff5a2a, .8, .4, .8, 1)
    this.model.scale.setScalar(this.scale * (1 - k * .9)); return k >= 1
  }
}

export class DemonKing extends Foe {
  r = .95; cool = 1.2; private n = 0
  constructor(g: GLTF, clips: THREE.AnimationClip[], hero: Player, stage: Stage) { super(g, clips, LOOKS.king, hero, stage); this.idle = '2H_Melee_Idle'; this.speed = 1.6 }
  fight() { this.st = 'chase'; this.cool = .8; this.n = 0 }
  rest() { this.st = 'wait'; this.free() }
  /** ฟันแทบไม่เข้า */
  damage() { this.spark(2.4) }
  think(dt: number) {
    this.cool -= dt; const d = this.toHero(), b = this.blow
    if (this.st === 'chase') {
      this.free()
      if (this.cool <= 0 && d < KING.reach * .8) { this.n++; this.begin(this.n % 2 ? { clip: '2H_Melee_Attack_Slice', at: .34, wind: KING.wind, reach: KING.reach, arc: 1.5, dmg: KING.dmg } : { clip: '2H_Melee_Attack_Chop', at: .46, wind: KING.wind * 1.15, reach: 0, arc: 0, dmg: KING.dmg, wave: KING.waveR }) }
      else if (this.cool <= 0 && d > 7) this.begin({ clip: '2H_Melee_Attack_Slice', at: .34, wind: 1, reach: KING.reach, arc: 1.4, dmg: KING.dashDmg, dash: Math.min(d - 2.4, 11) })
      else if (d > KING.reach * .6) { this.step(dt, KING.speed); this.play('Walking_A', .2, .9) } else { this.step(dt, 0); this.play(this.idle, .2) }
    } else if (this.st === 'wind') {
      if (this.t < b!.wind * .75) this.look(this.hero.root.position)
      else if (b!.dash) { this.pos.x += Math.sin(this.face) * b!.dash / (b!.wind * .25) * dt; this.pos.z += Math.cos(this.face) * b!.dash / (b!.wind * .25) * dt; skillFx.motes(this.pos.clone().setY(1), 3, 0xff3a2a, 1, .6, .5, .5) }
      if (this.t >= b!.wind) { this.strike(); this.st = 'after'; this.t = 0 }
    } else if (this.st === 'after' && this.t > .8) { this.st = 'chase'; this.cool = .45 }
  }
}
