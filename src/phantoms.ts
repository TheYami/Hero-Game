// ผีหมอก: ลอยเฝ้าจุดของตัวเอง ผีหมอกพุ่งทะลุ ผีตะเกียงยิงดวงไฟ ผีใหญ่ทุบพื้น
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Stage } from './foe.ts'
import { impact, skillFx } from './fx.ts'
import type { FoeBar, Haven } from './horde.ts'
import { collide } from './island.ts'
import { addRim, softDot } from './look.ts'
import { HAUNTS } from './moor.ts'
import { press } from './nature.ts'
import type { AimTarget, Player } from './player.ts'

type Kind = 'wisp' | 'lamp' | 'big'
export const PHANTOM: Record<Kind, { hp: number; dmg: number; size: number; exp: number; wind: number; range: number; speed: number; r: number }> = {
  wisp: { hp: 115, dmg: 15, size: .95, exp: 14, wind: .62, range: 4.6, speed: 3, r: .6 }, lamp: { hp: 95, dmg: 14, size: .92, exp: 16, wind: .85, range: 9.5, speed: 2.3, r: .6 }, big: { hp: 420, dmg: 27, size: 1.75, exp: 46, wind: 1, range: 3.6, speed: 2, r: 1.15 },
}
const SIGHT = 10, LEASH = 17, RUSH = 2, HUE = 0xa8c8ff
export const paint = (g: THREE.BufferGeometry, c: number) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q }
/** ผ้าคลุมผี: หัวกลม ชายหยัก */
function sheet() {
  const g = new THREE.LatheGeometry(new THREE.SplineCurve([[0, 1.62], [.26, 1.56], [.4, 1.34], [.43, 1.08], [.5, .74], [.6, .38], [.7, .1]].map(p => new THREE.Vector2(p[0], p[1]))).getPoints(22), 40), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = THREE.MathUtils.smoothstep(1.1 - y, 0, 1), k = 1 + Math.sin(a * 7) * .1 * low; p.setXYZ(i, x * k, y + Math.sin(a * 7 + .6) * .12 * low, z * k) }
  g.computeVertexNormals(); return g
}
const face = () => mergeGeometries([...[-1, 1].map(s => paint(new THREE.SphereGeometry(.095, 14, 10).scale(1, 1.5, .5).rotateY(s * .35).translate(s * .155, 1.3, .355), 0x120c22)), ...[-1, 1].map(s => paint(new THREE.SphereGeometry(.034, 8, 6).translate(s * .155, 1.32, .42), 0x9ae0ff)), paint(new THREE.SphereGeometry(.07, 12, 8).scale(1, 1.3, .4).translate(0, 1.06, .425), 0x120c22)])
const arm = (s: number) => new THREE.SphereGeometry(.13, 14, 10).scale(.85, .85, 1.9).rotateX(.2).translate(s * .48, .98, .2)
const lampGeo = () => mergeGeometries([paint(new THREE.CylinderGeometry(.015, .015, .5, 5).translate(0, .45, 0), 0x3a3034), paint(new THREE.ConeGeometry(.17, .14, 6).translate(0, .23, 0), 0x3a3034), paint(new THREE.CylinderGeometry(.14, .14, .04, 6).translate(0, -.16, 0), 0x3a3034)])

type St = 'rest' | 'chase' | 'wind' | 'dash' | 'after' | 'stun' | 'back' | 'pop'
interface Ghost { g: THREE.Group; m: THREE.MeshStandardMaterial; k: Kind; p: THREE.Vector3; post: THREE.Vector3; hp: number; max: number; st: St; t: number; cool: number; face: number; side: number; v: THREE.Vector3; dir: THREE.Vector3; struck: boolean; swing: number; bash: number; keys: Set<number>; bar: number; took: number; flash: number; aim: AimTarget; glow?: THREE.Sprite; seed: number; yaw: number }

/** ดวงไฟหมอก: ลอยตามเราช้า ๆ ใช้ร่วมกับตัวใหญ่ */
export class Orbs {
  root = new THREE.Group(); list: { o: THREE.Group; v: THREE.Vector3; t: number; life: number; dmg: number; turn: number; warm: boolean }[] = []; private core = new THREE.IcosahedronGeometry(.17, 1); private cold = new THREE.MeshBasicMaterial({ color: new THREE.Color(.8, 1.5, 2.4) }); private hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .9, .3) }); private halo: THREE.SpriteMaterial[]
  constructor(private hero: Player, private stage: Stage) { const dot = softDot(); this.halo = [0x6ab0ff, 0xff7a3a].map(color => new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending })) }
  fire(from: THREE.Vector3, yaw: number, speed: number, dmg: number, turn = 1.1, warm = false, life = 3.4) { const o = new THREE.Group(), h = new THREE.Sprite(this.halo[+warm]); h.scale.setScalar(1.15); o.add(new THREE.Mesh(this.core, warm ? this.hot : this.cold), h); o.position.copy(from); this.root.add(o); this.list.push({ o, v: new THREE.Vector3(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed), t: 0, life, dmg, turn, warm }) }
  clear() { for (const b of this.list) b.o.removeFromParent(); this.list = [] }
  update(dt: number) {
    const h = this.hero, p = h.root.position
    for (const b of [...this.list]) {
      b.t += dt; const q = b.o.position, sp = b.v.length(), a = Math.atan2(b.v.x, b.v.z); let d = Math.atan2(p.x - q.x, p.z - q.z) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); const n = a + THREE.MathUtils.clamp(d, -b.turn * dt, b.turn * dt) * (b.t < b.life * .6 ? 1 : 0); b.v.set(Math.sin(n) * sp, 0, Math.cos(n) * sp); q.addScaledVector(b.v, dt); q.y += (.95 - q.y) * Math.min(1, 2 * dt); b.o.rotation.y += dt * 5
      if (Math.random() < dt * 20) skillFx.motes(q.clone(), 1, b.warm ? 0xff8a4a : 0x8ac8ff, .4, .08, .5, .2)
      const wall = q.clone(); collide(wall, .1, this.stage.col); const hit = Math.hypot(p.x - q.x, p.z - q.z) < .6 && p.y < 1.4 && !h.dead
      if (hit || b.t > b.life || Math.hypot(wall.x - q.x, wall.z - q.z) > .05) { if (hit && h.hurt(b.dmg, q, 5)) this.stage.shake(.2); this.stage.sfx('pop', q, .5, 1.4); skillFx.motes(q.clone(), 12, b.warm ? 0xff8a4a : 0x8ac8ff, 3, .1, .5, .2); b.o.removeFromParent(); this.list.splice(this.list.indexOf(b), 1) }
    }
  }
}

export class Phantoms {
  root = new THREE.Group(); list: Ghost[] = []; haven?: Haven[]; hold = false; calm = false; private held?: Ghost; private t = 0
  onSlain: (at: THREE.Vector3, exp: number) => void = () => {}
  private geo = { sheet: sheet(), face: face(), arms: mergeGeometries([arm(-1), arm(1)].map(g => { g.deleteAttribute('uv'); return g })), lamp: lampGeo(), glass: new THREE.OctahedronGeometry(.13, 1) }; private faceM = new THREE.MeshBasicMaterial({ vertexColors: true }); private lampM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }); private fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, 1.6, 2.4) }); private dot = softDot(); private shade = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false }); private disc = new THREE.CircleGeometry(1, 22).rotateX(-Math.PI / 2)
  constructor(private hero: Player, private stage: Stage, private orbs: Orbs) {}
  private add(k: Kind, x: number, z: number) {
    const S = PHANTOM[k], g = new THREE.Group(), body = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: k === 'big' ? 0x8a86b8 : k === 'lamp' ? 0xb8c4d8 : 0xdce4f4, roughness: .8, emissive: 0x5a78b0, emissiveIntensity: .28, transparent: true, opacity: .94, side: THREE.DoubleSide }); addRim(m, HUE, 2.2, .7)
    const cloth = new THREE.Mesh(this.geo.sheet, m); cloth.castShadow = true; body.add(cloth, new THREE.Mesh(this.geo.arms, m), new THREE.Mesh(this.geo.face, this.faceM)); let glow: THREE.Sprite | undefined
    if (k === 'lamp') { const l = new THREE.Group(); l.add(new THREE.Mesh(this.geo.lamp, this.lampM), new THREE.Mesh(this.geo.glass, this.fire)); glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0x7ab8ff, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending })); l.add(glow); l.position.set(.5, .62, .52); body.add(l) }
    const sh = new THREE.Mesh(this.disc, this.shade); sh.position.y = .035; sh.scale.setScalar(S.r * .95); body.scale.setScalar(S.size); g.add(body, sh); this.root.add(g); const p = g.position; p.set(x, 0, z); collide(p, S.r, this.stage.col)
    const me: Ghost = { g, m, k, p, post: p.clone(), hp: S.hp, max: S.hp, st: 'rest', t: Math.random() * 2, cool: Math.random() * 3, face: Math.random() * 6.28, side: 1, v: new THREE.Vector3(), dir: new THREE.Vector3(), struck: false, swing: -1, bash: -1, keys: new Set(), bar: 0, took: 0, flash: 0, aim: { p, r: S.r }, glow, seed: Math.random() * 9, yaw: 0 }
    if (k !== 'big') me.aim.pull = to => { if (me.st !== 'pop') { me.st = 'stun'; me.t = -.35; me.v.copy(to).sub(p).setY(0).multiplyScalar(5.2) } }
    this.list.push(me)
  }
  clear() { for (const m of this.list) m.g.removeFromParent(); this.list = []; this.held = undefined }
  scatter(haven: Haven[]) { this.clear(); this.haven = haven; for (const [x, z, a, b, c] of HAUNTS) { const all: Kind[] = [...Array(a).fill('wisp'), ...Array(b).fill('lamp'), ...Array(c).fill('big')]; all.forEach((k, i) => { const q = i / all.length * 6.283 + x; this.add(k, x + Math.sin(q) * (all.length > 1 ? 2 : 0), z + Math.cos(q) * (all.length > 1 ? 2 : 0)) }) } }
  warm(at: THREE.Vector3) { (['wisp', 'lamp', 'big'] as Kind[]).forEach((k, i) => this.add(k, at.x + i * 1.5, at.z)) }
  targets(): AimTarget[] { return this.list.filter(m => m.st !== 'pop').map(m => m.aim) }
  nearest(max: number) { const h = this.hero.root.position; let best: Ghost | undefined, d = max; for (const m of this.list) { const q = m.p.distanceTo(h); if (m.st !== 'pop' && q < d) { d = q; best = m } } if (this.hold && this.held && this.held.st !== 'pop' && this.held.p.distanceTo(h) < 24) best = this.held; this.held = this.hold ? best : undefined; return best && { pos: best.p, focus: best.p.clone().setY(PHANTOM[best.k].size * 1.1), hitR: best.aim.r } }
  bars(): FoeBar[] { return this.list.filter(m => m.bar > 0).map(m => ({ at: m.p.clone().setY(PHANTOM[m.k].size * 2.1 + .2), hp: Math.max(0, m.hp) / m.max, dmg: m.took, big: m.k === 'big', fade: Math.min(1, m.bar * 2) })) }
  smite(at: THREE.Vector3, r: number, dmg: number, force: number, key: number) { let n = 0; for (const m of this.list) { if (m.st === 'pop' || m.keys.has(key)) continue; const dx = m.p.x - at.x, dz = m.p.z - at.z, d = Math.hypot(dx, dz); if (d - m.aim.r > r) continue; m.keys.add(key); this.hurt(m, dmg, dx / (d || 1), dz / (d || 1), force); n++ } return n }
  private wake(m: Ghost, spread = true) { if (m.st !== 'rest' && m.st !== 'back') return; m.st = 'chase'; m.cool = .5 + Math.random(); m.side = Math.random() < .5 ? 1 : -1; impact.flash(m.p.clone().setY(PHANTOM[m.k].size * 2), 1.5, 0xffc04a); if (spread) { this.stage.sfx('huff', m.p, .7, m.k === 'big' ? .7 : 1.5); for (const o of this.list) if (o.p.distanceTo(m.p) < 5) this.wake(o, false) } }
  private hurt(m: Ghost, dmg: number, dx: number, dz: number, force: number) {
    this.wake(m); m.hp -= dmg; m.flash = 1; if (m.bar <= 1.9) m.took = 0; m.took += dmg; m.bar = m.hp > 0 ? 3.2 : 1; const big = m.k === 'big', at = m.p.clone().setY(PHANTOM[m.k].size); this.stage.sfx('bump', m.p, .8, big ? .8 : 1.5); impact.flash(at, big ? 2.4 : 1.7, 0xf4f8ff); skillFx.motes(at, 9, HUE, 4, .3, .6, .4)
    if (m.hp <= 0) { m.st = 'pop'; m.t = 0; this.stage.sfx('pop', m.p, 1, big ? .6 : .9); skillFx.motes(at, big ? 60 : 30, HUE, 4, .5, 1.1, 1.6); skillFx.pulse(m.p, m.aim.r * 2.6, HUE); this.onSlain(m.p, PHANTOM[m.k].exp); return }
    if (m.st === 'dash' || (big && m.st === 'wind')) return
    m.st = 'stun'; m.t = 0; m.v.set(dx * force * (big ? .3 : .9), 0, dz * force * (big ? .3 : .9))
  }
  private melee() {
    const h = this.hero, p = h.root.position; if (!h.swinging && !h.bashing) return; let hit = false
    for (const m of this.list) {
      if (m.st === 'pop') continue; const dx = m.p.x - p.x, dz = m.p.z - p.z, d = Math.hypot(dx, dz), r = m.aim.r
      if (h.bashing) { if (m.bash !== h.bashId && d < r + 1) { m.bash = h.bashId; hit = true; this.hurt(m, h.dash.dmg, dx / (d || 1), dz / (d || 1), 9); h.bashHit() } continue }
      if (m.swing === h.swingId || d - r > h.reach) continue; let a = Math.atan2(dx, dz) - h.facing; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > h.arc && d > r + .4) continue
      m.swing = h.swingId; hit = true; this.hurt(m, h.swingDamage, dx / (d || 1), dz / (d || 1), 6)
    }
    if (hit) this.stage.hit(true)
  }
  update(dt: number) {
    if (!this.haven) return; this.t += dt; this.melee(); const h = this.hero, hp = h.root.position; let busy = this.list.filter(m => m.st === 'wind' || m.st === 'dash').length
    for (const m of this.list) {
      const dx = hp.x - m.p.x, dz = hp.z - m.p.z, d = Math.hypot(dx, dz) || .01, S = PHANTOM[m.k]; m.bar -= dt; m.flash = Math.max(0, m.flash - dt * 6); m.g.visible = d < 42; if (d > 42 && m.st === 'rest') continue
      const px = m.post.x - m.p.x, pz = m.post.z - m.p.z, away = Math.hypot(px, pz), seen = !h.dead && !this.calm && !this.haven.some(s => Math.hypot(hp.x - s.x, hp.z - s.z) < s.r + .5); m.t += dt; m.cool -= dt
      const float = (a: number, v: number) => { m.p.x += Math.sin(a) * v * dt; m.p.z += Math.cos(a) * v * dt }, to = Math.atan2(dx, dz); let lean = 0, fade = .94, raise = 0
      if (m.st === 'rest' || m.st === 'back') {
        if (seen && d < SIGHT && (m.st === 'rest' || away < 6)) this.wake(m)
        else if (m.st === 'back') { m.face = Math.atan2(px, pz); float(m.face, S.speed * 1.2); if (away < .8 || m.t > 12) { m.st = 'rest'; m.hp = m.max } }
        else { if (m.cool < 0) { m.cool = 3 + Math.random() * 4; m.side = away > 2 ? Math.atan2(px, pz) : Math.random() * 6.28; m.t = 0 } if (m.t < 2) { m.face = m.side; float(m.side, .8) } }
      } else if (m.st === 'chase') {
        if (!seen || away > LEASH) { m.st = 'back'; m.t = 0 }
        else if (d < S.range && m.cool <= 0 && busy < RUSH) { busy++; m.st = 'wind'; m.t = 0; this.stage.sfx('tell', m.p, .45, m.k === 'big' ? .7 : 1.1); impact.flash(m.p.clone().setY(S.size * 2.1), S.size * 1.4, 0xff5a3a) }
        else { const ring = m.k === 'lamp' ? 7 : m.cool <= 0 ? S.range * .7 : S.range, near = m.k === 'lamp' && d < 5; m.face = to; float(near ? to + Math.PI : d > ring + .5 ? to : to + m.side * 1.57, d > ring + .5 || near ? S.speed : S.speed * .5); lean = d > ring + .5 ? .2 : 0 }
      } else if (m.st === 'wind') {
        const k = m.t / S.wind; raise = k; lean = m.k === 'lamp' ? -.1 : -.32 * k; if (k < .78) { m.face = to; m.dir.set(Math.sin(to), 0, Math.cos(to)) } if (m.k === 'wisp') fade = .94 - k * .4
        if (k >= 1) { m.t = 0; m.struck = false; if (m.k === 'lamp') { m.st = 'after'; this.stage.sfx('ray', m.p, .5, 1.5); this.orbs.fire(m.p.clone().add(new THREE.Vector3(Math.sin(m.face) * .7, .9, Math.cos(m.face) * .7)), m.face, 7.5, S.dmg) } else { m.st = 'dash'; this.stage.sfx('swing', m.p, .7, m.k === 'big' ? .6 : 1.3) } }
      } else if (m.st === 'dash') {
        const T = m.k === 'big' ? .34 : .5; if (m.k === 'wisp') { float(m.face, 13 * (1 - m.t / T * .5)); lean = .6; if (Math.random() < dt * 40) skillFx.motes(m.p.clone().setY(1), 1, HUE, .4, .2, .5, .3); if (!m.struck && d < m.aim.r + .45 && hp.y < 1.3) { m.struck = true; if (h.hurt(S.dmg, m.p, 5)) this.stage.shake(.2) } } else lean = .5
        if (m.t >= T) { m.st = 'after'; m.t = 0; if (m.k === 'big') { const at = m.p.clone().addScaledVector(m.dir, 1.5); this.stage.sfx('slam', at, .9, 1.1); skillFx.slam(at, 2.9, HUE, .7); this.stage.shake(.35); if (Math.hypot(hp.x - at.x, hp.z - at.z) < 3 && hp.y < 1.1) h.hurt(S.dmg, at, 9) } }
      } else if (m.st === 'after') { lean = m.k === 'big' ? .3 : 0; if (m.t > (m.k === 'big' ? 1.1 : .8)) { m.st = 'chase'; m.cool = (m.k === 'lamp' ? 1.4 : .7) + Math.random() * 1.3; m.side *= -1 } }
      else if (m.st === 'stun') { m.p.addScaledVector(m.v, dt); m.v.multiplyScalar(Math.pow(.01, dt)); lean = -.25; if (m.t > .38) { m.st = 'chase'; m.cool = Math.min(m.cool, .3) } }
      else if (m.t > .4) { m.g.removeFromParent(); continue } else { fade = 1 - m.t / .4; m.g.children[0].position.y += dt * 3 }
      if (m.st !== 'dash') { for (const o of this.list) if (o !== m) { const ax = m.p.x - o.p.x, az = m.p.z - o.p.z, q = Math.hypot(ax, az) || .01, R = m.aim.r + o.aim.r; if (q < R) { const f = (R - q) / q * .5; m.p.x += ax * f; m.p.z += az * f } } const R = m.aim.r + .3; if (d < R && hp.y < 1.2 && m.st !== 'pop') { m.p.x = hp.x - dx / d * R; m.p.z = hp.z - dz / d * R } }
      for (const s of this.haven) { const q = Math.hypot(m.p.x - s.x, m.p.z - s.z) || .01; if (q < s.r) { m.p.x = s.x + (m.p.x - s.x) / q * s.r; m.p.z = s.z + (m.p.z - s.z) / q * s.r } }
      m.p.y = 0; collide(m.p, m.aim.r * .7, this.stage.col); const b = m.g.children[0]; let a = m.face - m.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); m.yaw += a * Math.min(1, 9 * dt); b.rotation.set(b.rotation.x + (lean - b.rotation.x) * Math.min(1, 10 * dt), m.yaw, Math.sin(this.t * 1.8 + m.seed) * .06, 'YXZ'); if (m.st !== 'pop') b.position.y = .22 + Math.sin(this.t * 2.2 + m.seed) * .1; b.children[1].position.y = raise * .35
      m.m.opacity = fade; m.m.emissiveIntensity = .28 + m.flash * 1.4 + (m.st === 'wind' ? raise * .5 : 0); m.m.emissive.set(m.flash > .1 ? 0xffffff : m.st === 'wind' ? 0xff6a5a : 0x5a78b0); if (m.glow) m.glow.scale.setScalar(1.1 + raise * 1.3 + Math.sin(this.t * 7 + m.seed) * .1); if (d < 18) press.stamp(m.p.x, m.p.z, m.aim.r * 1.2, .6)
    }
    this.list = this.list.filter(m => m.g.parent)
  }
}
