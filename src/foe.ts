// ศัตรูที่สู้ด้วยดาบได้: ลูกน้องปีศาจ และราชาปีศาจ (ไฟต์ในเรื่อง)
import * as THREE from 'three'
import { Actor } from './actor.ts'
import { makeImp, makeKing } from './demons.ts'
import { dangerMat, impact, skillFx, SwordTrail } from './fx.ts'
import { collide, type Colliders } from './island.ts'
import type { Built } from './people.ts'
import type { Player } from './player.ts'
import type { SfxName } from './sfx.ts'
import { SWORD_SHIELD as SS } from './weapons.ts'

export const IMP = { hp: 90, dmg: 10, reach: 1.9, wind: .72, speed: 3.6, leapWind: .95, leapDmg: 13 }
export const KING = { dmg: 24, reach: 4.8, speed: 2.7, waveR: 3.6, dashDmg: 26, leapDmg: 30, leapR: 4.4, fireDmg: 18, fireR: 1.5, fires: 6 }
/** งานรอบตัวที่ศัตรูเรียกใช้ */
export interface Stage { sfx: (n: SfxName, at: THREE.Vector3, vol?: number, pitch?: number) => void; shake: (v: number) => void; hit: () => void; col: Colliders }
/** hit = เวลาในท่าที่ดาบลงพอดี, wind = เวลาง้างจริงในเกม, after = พักหลังลงดาบ */
interface Blow { clip: string; hit: number; wind: number; reach: number; arc: number; dmg: number; after: number; wave?: number; dash?: number; leap?: boolean; cast?: boolean; next?: () => Blow | undefined; fade?: number }
const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z)

abstract class Foe extends Actor {
  hp = 1; r = .45; dead = false; protected st: 'wait' | 'chase' | 'wind' | 'after' | 'stun' | 'gone' = 'wait'; protected t2 = 0; private seen = { swing: -1, bash: -1 }; protected blow?: Blow; private flash = 0
  constructor(body: Built, scale: number, o: ConstructorParameters<typeof Actor>[2], protected hero: Player, protected stage: Stage) { super(body, scale, o) }
  /** กำลังง้างหรือฟันอยู่ (ไว้จำกัดจำนวนตัวที่รุมพร้อมกัน) */
  get attacking() { return this.st === 'wind' }
  abstract damage(n: number): void
  /** กระโดดปักดาบของผู้เล่นลงใกล้ตัว */
  slam(at: THREE.Vector3) { if (!this.dead && this.pos.distanceTo(at) - this.r < SS.slamR) { this.damage(SS.slamDmg); this.stage.hit() } }
  /** ผู้เล่นฟัน/พุ่งโดนตัวนี้ไหม */
  private takeHits() {
    const h = this.hero, p = h.root.position, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz); if (this.pos.y > 1.6) return
    if (h.bashing && h.bashId !== this.seen.bash && d < this.r + .95) { this.seen.bash = h.bashId; const dmg = h.dash.dmg; h.bashHit(); this.stage.sfx('bash', this.pos); this.damage(dmg); this.stage.hit(); return }
    if (!h.swinging || h.swingId === this.seen.swing || d - this.r > h.reach) return
    let a = Math.atan2(dx, dz) - h.facing; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > h.arc && d > this.r + .5) return
    this.seen.swing = h.swingId; this.damage(h.swingDamage); this.stage.hit()
  }
  protected spark(size = 1.8) { this.flash = 1; const p = this.hero.root.position; impact.flash(new THREE.Vector3(this.pos.x, .9, this.pos.z).lerp(new THREE.Vector3(p.x, .9, p.z), .35), size); this.stage.sfx('block', this.pos, .5, 1.3) }
  protected begin(b: Blow) { this.blow = b; this.st = 'wind'; this.t2 = 0; this.act(b.clip, b.hit / b.wind, true, b.fade ?? .14); this.stage.sfx('tell', this.pos, .6, .8); impact.flash(this.pos.clone().setY(this.pos.y + this.eyeY), 1.1 * this.scale, 0xff5a3a) }
  /** จังหวะดาบลง */
  protected strike() {
    const b = this.blow!, h = this.hero, p = h.root.position; this.stage.sfx('swing', this.pos, 1, .7)
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z; let a = Math.atan2(dx, dz) - this.face; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
    if (Math.hypot(dx, dz) < b.reach && a < b.arc && p.y < 1.6) h.hurt(b.dmg, this.pos, 7)
  }
  protected toHero() { return flat(this.hero.root.position, this.pos) }
  protected step(dt: number, speed: number) { this.look(this.hero.root.position); this.pos.x += Math.sin(this.face) * speed * dt; this.pos.z += Math.cos(this.face) * speed * dt }
  abstract think(dt: number, mayAttack: boolean): void
  tickFoe(dt: number, mayAttack: boolean) {
    this.t2 += dt; this.flash = Math.max(0, this.flash - dt * 7); this.body.u.uFlash.value.setScalar(this.flash * .5)
    if (!this.dead) { this.takeHits(); if (!this.dead) this.think(dt, mayAttack); collide(this.pos, this.r, this.stage.col); const p = this.hero.root.position, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz) || .01, R = this.r + .32; if (d < R && p.y < 1.5 && this.pos.y < 1) { p.x = this.pos.x + dx / d * R; p.z = this.pos.z + dz / d * R } }
    this.update(dt)
  }
}

export class Imp extends Foe {
  hp = IMP.hp; private side = Math.random() < .5 ? 1 : -1; private cool = .4 + Math.random() * .8; private size: number; private taunted = false
  constructor(i: number, hero: Player, stage: Stage) { const s = [1.3, 1.2, 1.4, 1.25][i % 4]; super(makeImp(i), s, { eye: .92 }, hero, stage); this.size = s }
  /** กลับมาใหม่ที่จุดนี้ */
  reset(x: number, z: number) { this.hp = IMP.hp; this.dead = false; this.st = 'wait'; this.t2 = 0; this.taunted = false; this.cool = .4 + Math.random() * .8; this.rig.root.scale.setScalar(this.size); this.free(); this.play('Idle', 0, 1, true); return this.place(x, z) }
  wake() { if (this.st === 'wait') { this.st = 'chase'; this.t2 = 0 } }
  damage(n: number) {
    this.hp -= n; this.spark(); this.pos.y = 0; const p = this.hero.root.position, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz) || 1; this.pos.x += dx / d * .35; this.pos.z += dz / d * .35
    if (this.hp <= 0) { this.dead = true; this.st = 'gone'; this.t2 = 0; this.act('Death', 1, true, .06); this.stage.sfx('die', this.pos, .35, 1.8); return }
    this.st = 'stun'; this.t2 = 0; this.act('Hit', 1, false, .04)
  }
  think(dt: number, may: boolean) {
    this.cool -= dt; const d = this.toHero(), b = this.blow
    if (this.st === 'chase') {
      if (this.hero.dead) { if (!this.taunted) { this.taunted = true; this.act('Taunt') } return }
      if (d < IMP.reach * .85 && this.cool <= 0 && may) this.begin({ clip: 'Chop', hit: .5, wind: IMP.wind, reach: IMP.reach, arc: .9, dmg: IMP.dmg, after: .7 })
      else if (d > 3 && d < 5.2 && this.cool <= -.5 && may) this.begin({ clip: 'Pounce', hit: .75, wind: IMP.leapWind, reach: IMP.reach, arc: 1.1, dmg: IMP.leapDmg, dash: d - 1.1, after: .85 })
      else if (d > IMP.reach * (may ? .8 : 1.9)) { this.free(); this.step(dt, IMP.speed) }
      else { this.free(); this.step(dt, 0); this.pos.x += Math.cos(this.face) * this.side * dt; this.pos.z -= Math.sin(this.face) * this.side * dt } // ย่องวนดูเชิง
    } else if (this.st === 'wind') {
      const k = this.t2 / b!.wind; if (b!.dash) { if (k < .5) this.look(this.hero.root.position); else { const j = Math.min(1, (k - .5) * 2), v = b!.dash / (b!.wind * .5); this.pos.x += Math.sin(this.face) * v * dt; this.pos.z += Math.cos(this.face) * v * dt; this.pos.y = Math.sin(j * Math.PI) * .75 } } else if (k < .6) this.step(dt, .6)
      if (this.t2 >= b!.wind) { this.pos.y = 0; if (b!.dash) impact.dust(this.pos, 6, 1.6, .5); this.strike(); this.st = 'after'; this.t2 = 0 }
    } else if (this.st === 'after') { if (this.t2 > b!.after) { this.st = 'chase'; this.cool = .5 + Math.random() * 1.1; this.side *= -1 } }
    else if (this.st === 'stun') { if (this.t2 > .5) this.st = 'chase' }
  }
  /** สลายเป็นเถ้า · คืน true เมื่อหายหมดแล้ว */
  fade(dt: number) {
    if (!this.dead) return false; const k = THREE.MathUtils.clamp((this.t2 - 1) / .8, 0, 1)
    if (k > 0 && Math.random() < dt * 40) skillFx.motes(this.pos.clone().setY(.3), 2, 0xff5a2a, .8, .4, .8, 1)
    this.rig.root.scale.setScalar(this.size * (1 - k * .9)); return k >= 1
  }
}

/** เสาไฟพุ่งจากพื้น */
const pillarMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 vU; uniform float uK; void main(){ vU = uv; vec3 p = position; p.xz *= 1. + sin(uv.y * 9. - uK * 22.) * .09 + uv.y * .35; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
  fragmentShader: `varying vec2 vU; uniform float uK; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(vec2(mod(i.x,10.),i.y)), h(vec2(mod(i.x+1.,10.),i.y)), f.x), mix(h(vec2(mod(i.x,10.),i.y+1.)), h(vec2(mod(i.x+1.,10.),i.y+1.)), f.x), f.y); }
    void main(){ float v = n(vec2(vU.x * 10., vU.y * 3. - uK * 9.)) * .65 + n(vec2(vU.x * 10., vU.y * 8. - uK * 17.)) * .35; float a = smoothstep(vU.y * .75 + uK * .45, vU.y * .75 + uK * .45 + .28, v + .28) * (1. - uK) * smoothstep(1., .7, vU.y); vec3 c = mix(vec3(1.,.12,.03), vec3(2.2,1.2,.35), a * a); gl_FragColor = vec4(c * a * .7, 1.); }` })
interface Mark { ring: THREE.Mesh; m: THREE.ShaderMaterial; pillar: THREE.Mesh; pm: THREE.ShaderMaterial; t: number; dur: number; r: number; burst: number; fire: boolean }

export class DemonKing extends Foe {
  r = .95; cool = 1.2; private last = ''; private trail = new SwordTrail(); private marks: Mark[] = []; private air = { on: false, from: new THREE.Vector3(), to: new THREE.Vector3() }; private queue = 0; private queueT = 0; private foot = 0; private k = this.body as ReturnType<typeof makeKing>
  constructor(hero: Player, stage: Stage) {
    const b = makeKing(); super(b, 1.65, { eye: 1.74, cape: { dress: { out: 0x2c060e, lining: 0x8a1020, len: 1.12, tatter: .55, edge: 0xff3a1a }, S: 1.75, pin: b.cape } }, hero, stage); this.speed = 2.2
    for (let i = 0; i < 8; i++) { const m = dangerMat(), ring = new THREE.Mesh(new THREE.CircleGeometry(1, 56), m), pm = pillarMat(), pillar = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1, 1, 24, 12, true).translate(0, .5, 0), pm); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2; ring.visible = pillar.visible = false; pillar.frustumCulled = false; this.marks.push({ ring, m, pillar, pm, t: 0, dur: 1, r: 1, burst: -1, fire: false }) }
  }
  addTo(s: THREE.Object3D) { super.addTo(s); s.add(this.trail.mesh); for (const m of this.marks) s.add(m.ring, m.pillar); return this }
  /** เตรียม shader ตอนโหลด */
  warmFx(v: boolean) { for (const m of this.marks) { m.ring.visible = m.pillar.visible = v; m.burst = -1; m.t = 9 } }
  fight() { this.st = 'chase'; this.cool = .8; this.last = '' }
  rest() { this.st = 'wait'; this.free(); this.queue = 0; this.air.on = false; this.pos.y = 0; this.warmFx(false); this.trail.mesh.visible = false }
  /** ฟันแทบไม่เข้า */
  damage() { this.spark(2.4) }
  private mark(at: THREE.Vector3, r: number, dur: number, fire: boolean) { const m = this.marks.find(q => !q.ring.visible && q.burst < 0); if (!m) return; m.ring.position.set(at.x, .07, at.z); m.ring.scale.setScalar(r); m.ring.visible = true; Object.assign(m, { t: 0, dur, r, fire, burst: -1 }) }
  private ahead(d: number) { return this.pos.clone().add(new THREE.Vector3(Math.sin(this.face) * d, 0, Math.cos(this.face) * d)).setY(0) }
  private pick(d: number): Blow | undefined {
    const near = d < KING.reach * .85, back = (): Blow | undefined => this.toHero() < KING.reach + 1 ? { clip: 'Back', hit: .45, wind: .62, reach: KING.reach, arc: 1.7, dmg: KING.dmg, after: .95, fade: .06 } : undefined
    const all: [string, number, () => Blow][] = [
      ['sweep', near ? 4 : 0, () => ({ clip: 'Sweep', hit: .7, wind: .95, reach: KING.reach, arc: 1.5, dmg: KING.dmg, after: .22, next: back })],
      ['smash', near ? 3 : 0, () => ({ clip: 'Smash', hit: .95, wind: 1.2, reach: 0, arc: 0, dmg: KING.dmg, wave: KING.waveR, after: 1.1 })],
      ['thrust', d > 3.6 && d < 13 ? 3 : 0, () => ({ clip: 'Thrust', hit: .78, wind: 1.05, reach: KING.reach - .4, arc: .55, dmg: KING.dashDmg, dash: Math.min(d - 1.6, 11), after: .95 })],
      ['leap', d > 4.4 ? 2.4 : .5, () => ({ clip: 'Leap', hit: 1.15, wind: 1.5, reach: 0, arc: 0, dmg: KING.leapDmg, leap: true, after: 1.15 })],
      ['cast', d > 3 ? 2 : .7, () => ({ clip: 'Cast', hit: .8, wind: 1, reach: 0, arc: 0, dmg: KING.fireDmg, cast: true, after: 1.3 })],
    ]
    const l = all.filter(a => a[1] && a[0] !== this.last); let x = Math.random() * l.reduce((s, a) => s + a[1], 0); for (const a of l) if ((x -= a[1]) <= 0) { this.last = a[0]; return a[2]() }
  }
  private go(b: Blow) { this.begin(b); if (b.wave) this.mark(this.ahead(3), b.wave, b.wind, false); this.air.on = false }
  think(dt: number) {
    this.cool -= dt; const d = this.toHero(), b = this.blow, p = this.hero.root.position
    if (this.st === 'chase') {
      this.free(); if (this.hero.dead) return
      const n = this.cool <= 0 ? this.pick(d) : undefined
      if (n) this.go(n); else if (d > KING.reach * .6) this.step(dt, KING.speed); else this.step(dt, 0)
    } else if (this.st === 'wind') {
      const k = this.t2 / b!.wind, w = b!.wind
      if (b!.dash) { const s = .87; if (k < .78) this.look(p); else if (k > s) { const v = b!.dash / (w * (1 - s)); this.pos.x += Math.sin(this.face) * v * dt; this.pos.z += Math.cos(this.face) * v * dt; skillFx.motes(this.pos.clone().setY(1), 3, 0xff3a2a, 1, .6, .5, .5) } }
      else if (b!.leap) {
        const a = .42; if (k < a) this.look(p); else if (!this.air.on) { this.air.on = true; this.air.from.copy(this.pos); const L = Math.min(d, 13); this.look(p); this.air.to.copy(this.pos).add(new THREE.Vector3(Math.sin(this.face), 0, Math.cos(this.face)).multiplyScalar(Math.max(0, L - 1.8))); this.mark(this.air.to.clone().add(new THREE.Vector3(Math.sin(this.face), 0, Math.cos(this.face)).multiplyScalar(1.6)), KING.leapR, w * (1 - a), false); this.stage.sfx('jump', this.pos, 1, .5); impact.dust(this.pos, 10, 3, .8) }
        if (this.air.on) { const j = Math.min(1, (k - a) / (1 - a)), y = this.pos.lerpVectors(this.air.from, this.air.to, j * j * (3 - 2 * j)); y.y = 4.6 * 4 * j * (1 - j) * (j > .5 ? 1 : 1) }
      } else if (k < (b!.wave ? .15 : .55)) this.look(p)
      if (this.t2 >= w) { this.land(b!); this.st = 'after'; this.t2 = 0 }
    } else if (this.st === 'after' && this.t2 > b!.after) { const n = b!.next?.(); if (n) { this.look(p); this.go(n) } else { this.st = 'chase'; this.cool = .3 + Math.random() * .4 } }
  }
  private land(b: Blow) {
    this.pos.y = 0; this.air.on = false
    if (b.cast) { this.queue = KING.fires; this.queueT = 0; this.stage.shake(.5); this.stage.sfx('slam', this.pos, .8, .8); skillFx.pulse(this.ahead(1), 3, 0xff5a1a); return }
    if (b.wave || b.leap) { const f = b.leap ? this.ahead(1.6) : this.ahead(3), r = b.leap ? KING.leapR : b.wave!; skillFx.slam(f, r, 0xff3a2a, b.leap ? 1.4 : 1.1); this.stage.shake(b.leap ? .9 : .6); this.stage.sfx('slam', f); this.stage.sfx('swing', f, 1, .5); const p = this.hero.root.position; if (flat(p, f) < r && p.y < .8) this.hero.hurt(b.dmg, this.pos, 9); return }
    this.strike(); this.stage.shake(.25)
  }
  tickFoe(dt: number, may: boolean) { super.tickFoe(dt, may); this.effects(dt, this.st === 'wind' ? this.t2 / this.blow!.wind > .8 && !this.blow!.cast : this.st === 'after' && this.t2 < .16 && !this.blow!.cast) }
  /** วงเตือน เสาไฟ เส้นดาบ และเสียงฝีเท้า */
  effects(dt: number, slash = false) {
    const h = this.hero, p = h.root.position
    if (this.queue > 0 && (this.queueT -= dt) <= 0) { this.queueT = .24; const v = this.queue === KING.fires ? new THREE.Vector3() : new THREE.Vector3((Math.random() - .5) * 2.4, 0, (Math.random() - .5) * 2.4); this.mark(p.clone().add(v), KING.fireR, .85, true); this.queue--; this.stage.sfx('warn', p, .4, .8) }
    for (const m of this.marks) {
      if (m.ring.visible) { m.t += dt; const k = m.t / m.dur; m.m.uniforms.uTime.value += dt; m.m.uniforms.uFill.value = Math.min(1, k); m.m.uniforms.uLock.value = k > .7 ? 1 : 0; if (k >= 1) { m.ring.visible = false; if (m.fire) { m.burst = 0; m.pillar.position.copy(m.ring.position); m.pillar.visible = true; this.stage.sfx('boom', m.ring.position, .45, 1.3); this.stage.shake(.25); skillFx.motes(m.ring.position.clone().setY(.4), 12, 0xff7a2a, 3, .7, .8, 4); if (flat(p, m.ring.position) < m.r && p.y < 2) h.hurt(KING.fireDmg, m.ring.position, 6) } } }
      if (m.burst >= 0) { m.burst += dt / .65; m.pm.uniforms.uK.value = m.burst; m.pillar.scale.set(m.r * .85, 4.6 * Math.min(1, m.burst * 6), m.r * .85); if (m.burst >= 1) { m.burst = -1; m.pillar.visible = false } }
    }
    this.root.updateWorldMatrix(true, true); this.trail.update(dt, this.k.hilt.getWorldPosition(new THREE.Vector3()), this.k.tip.getWorldPosition(new THREE.Vector3()), slash, 0xff4a1a)
    const s = this.rig.steps; if (s !== this.foot) { this.foot = s; if (this.root.visible && this.pos.y < .1) { this.stage.sfx('thud', this.pos, .5, .7); this.stage.shake(.16); impact.dust(this.pos, 4, 1.4, .5) } }
  }
}
