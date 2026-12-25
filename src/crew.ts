// ลูกเรือไร้เงา: กะลาสีถือดาบโค้ง พลปืนคาบศิลา และคนแบกสมอ · ไม่มีเงาบนพื้นสักคน ตัวที่เฝ้าสันทรายโผล่ขึ้นมาเฉพาะตอนน้ำลง
import * as THREE from 'three'
import { CREW, land } from './coast.ts'
import type { Stage } from './foe.ts'
import { Bits } from './fogfoes.ts'
import { impact, skillFx } from './fx.ts'
import type { FoeBar, Haven } from './horde.ts'
import { collide } from './island.ts'
import { addRim } from './look.ts'
import { press } from './nature.ts'
import type { Orbs } from './phantoms.ts'
import type { AimTarget, Player } from './player.ts'

type Kind = 'deck' | 'gun' | 'anchor'
type V3 = [number, number, number]
export const SAILOR: Record<Kind, { hp: number; dmg: number; size: number; exp: number; wind: number; range: number; speed: number; r: number }> = {
  deck: { hp: 185, dmg: 20, size: 1, exp: 24, wind: .58, range: 3.6, speed: 3.8, r: .55 }, gun: { hp: 150, dmg: 19, size: 1, exp: 26, wind: 1, range: 10.5, speed: 2.9, r: .55 }, anchor: { hp: 640, dmg: 34, size: 1.5, exp: 76, wind: 1.05, range: 3.5, speed: 2.3, r: 1.05 },
}
const SIGHT = 11, LEASH = 18, RUSH = 2, GHOST = 0x7affe0

/** ชิ้นส่วนร่างของแต่ละแบบ แยกตามข้อต่อ */
function parts(k: Kind) {
  const b = new Bits(), h = new Bits(), r = new Bits(), l = new Bits(), leg = new Bits(), big = k === 'anchor', coat = k === 'deck' ? 0x2f5a66 : k === 'gun' ? 0x6a3440 : 0x3a4654, skin = 0x5f9a96, dark = 0x1c2630, gold = 0xd0a850, W = big ? 1.28 : 1
  // ลำตัว: เสื้อลายขวางใต้โค้ตเปิดอก เข็มขัด ชายโค้ตแยก
  b.add(new THREE.CylinderGeometry(.27 * W, .23 * W, .62, 16).scale(1, 1, .74), 0xd8dcd0, [0, 1.16, 0]); for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry((.272 + i * .003) * W, (.268 + i * .003) * W, .07, 16, 1, true).scale(1, 1, .75), 0x3a6a84, [0, 1.02 + i * .16, .004])
  b.add(new THREE.CylinderGeometry(.33 * W, .3 * W, .6, 18, 1, true, .55, 5.18).scale(1, 1, .8), coat, [0, 1.17, -.01]).add(new THREE.TorusGeometry(.26 * W, .05, 8, 22).scale(1, .8, 1).rotateX(1.57), dark, [0, .87, 0]).add(new THREE.BoxGeometry(.11, .1, .04), gold, [0, .87, .24 * W])
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(.3 * W, .42 * W, .52, 9, 2, true, s > 0 ? 1.7 : 3.24, 1.35).scale(1, 1, .8), coat, [0, .62, -.02]).add(new THREE.SphereGeometry(.15 * W, 14, 9).scale(1, .75, 1), coat, [s * .34 * W, 1.44, 0]).add(new THREE.TorusGeometry(.13 * W, .022, 6, 16).rotateX(1.57), gold, [s * .35 * W, 1.41, 0]); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(.022, 7, 5), gold, [s * .2 * W, 1.34 - i * .16, .2 * W])
  b.add(new THREE.CylinderGeometry(.09, .11, .14, 10), skin, [0, 1.5, 0])
  // หัว: โพรงมืดใต้หมวก มีแต่ตากับรอยยิ้มเรืองแสง
  h.add(new THREE.SphereGeometry(.2, 20, 14).scale(.95, 1.1, .98), 0x16202a, [0, .16, 0]).add(new THREE.SphereGeometry(.205, 16, 8, 0, 6.283, 1.9, 1.24).scale(1, 1.1, 1), skin, [0, .16, -.01])
  if (k === 'gun') { const g = new THREE.CylinderGeometry(.36, .36, .05, 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), e = Math.hypot(x, z) / .36, up = (.5 - Math.cos(a * 3) * .5) * e; p.setXYZ(i, x * (1 - up * .22), p.getY(i) + up * .2, z * (1 - up * .22)) } g.computeVertexNormals(); h.add(g, 0x3a2028, [0, .3, 0]).add(new THREE.SphereGeometry(.2, 18, 9, 0, 6.283, 0, 1.6), 0x3a2028, [0, .3, 0]).add(new THREE.SphereGeometry(.05, 9, 7), gold, [.14, .4, .19]).add(new THREE.SphereGeometry(1, 8, 6).scale(.02, .2, .07), 0xe8f4e8, [.2, .52, .04], [-.4, 0, -.5]) }
  else h.add(new THREE.SphereGeometry(.222, 20, 9, 0, 6.283, 0, 1.5), k === 'deck' ? 0xc84a40 : 0xe0b84a, [0, .19, -.01], [-.12, 0, 0]).add(new THREE.TorusGeometry(.215, .024, 6, 24).rotateX(1.45), k === 'deck' ? 0x98302c : 0xa88030, [0, .21, -.01]).add(new THREE.SphereGeometry(.05, 8, 6), k === 'deck' ? 0xc84a40 : 0xe0b84a, [.1, .16, -.22]).add(new THREE.ConeGeometry(.05, .26, 6), k === 'deck' ? 0xc84a40 : 0xe0b84a, [.13, .02, -.25], [Math.PI - .2, 0, .2])
  if (big) for (let i = 0; i < 7; i++) h.add(new THREE.ConeGeometry(.045, .3, 6), 0x4a6a6a, [-.15 + i * .05, -.04 - (3 - Math.abs(i - 3)) * .025, .15], [Math.PI + .1, 0, (i - 3) * .09])
  const eyes = new Bits(); for (const s of [-1, 1]) eyes.add(new THREE.SphereGeometry(.036, 9, 7).scale(1.2, .8, .6), 0xffffff, [s * .078, .18, .182], [0, 0, s * .3])
  for (let i = 0; i < 5; i++) eyes.add(new THREE.BoxGeometry(.026, .03, .012), 0xffffff, [(i - 2) * .036, .075 + Math.abs(i - 2) * .008, .19])
  // แขนขา
  for (const [q, s] of [[r, 1], [l, -1]] as [Bits, number][]) { q.add(new THREE.CylinderGeometry(.1 * W, .085 * W, .36, 12), coat, [0, -.18, 0]).add(new THREE.CylinderGeometry(.115 * W, .125 * W, .12, 12), k === 'gun' ? 0xd8c8a0 : dark, [0, -.38, 0]).add(new THREE.CylinderGeometry(.062 * W, .055 * W, .2, 10), skin, [0, -.5, 0]).add(new THREE.SphereGeometry(.082 * W, 12, 9), skin, [0, -.63, 0]) }
  leg.add(new THREE.CylinderGeometry(.13 * W, .12 * W, .42, 12), 0x2c3440, [0, -.2, 0]).add(new THREE.CylinderGeometry(.115 * W, .1 * W, .34, 12), 0x3c2a24, [0, -.54, 0]).add(new THREE.TorusGeometry(.115 * W, .025, 6, 16).rotateX(1.57), 0x5a4234, [0, -.4, 0]).add(new THREE.SphereGeometry(.11 * W, 12, 8).scale(1, .6, 1.6), 0x3c2a24, [0, -.74, .06])
  if (k === 'deck') { // ดาบโค้ง: ใบกว้างขึ้นที่ปลาย กระบังมือ
    const s = new THREE.Shape(); s.moveTo(-.03, 0); s.quadraticCurveTo(.02, .5, -.16, .98); s.quadraticCurveTo(.1, .8, .09, .5); s.lineTo(.05, 0); s.closePath(); r.add(new THREE.ExtrudeGeometry(s, { depth: .018, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1, curveSegments: 12 }).rotateY(Math.PI / 2).rotateX(Math.PI / 2), 0xb8d8d8, [0, -.64, .12]).add(new THREE.CylinderGeometry(.024, .024, .22, 8).rotateX(1.57), dark, [0, -.64, 0]).add(new THREE.TorusGeometry(.09, .018, 6, 16, 3.5).rotateY(1.57), gold, [0, -.68, .02])
  } else if (k === 'gun') { r.add(new THREE.CylinderGeometry(.03, .034, .95, 10).rotateX(1.57), 0x6a7480, [0, -.6, .5]).add(new THREE.CylinderGeometry(.055, .032, .1, 12).rotateX(1.57), gold, [0, -.6, 1]).add(new THREE.BoxGeometry(.06, .08, .8), 0x6a4430, [0, -.65, .28]).add(new THREE.BoxGeometry(.06, .2, .32), 0x6a4430, [0, -.7, -.2], [.4, 0, 0]).add(new THREE.BoxGeometry(.03, .1, .06), gold, [.03, -.54, .06], [-.4, 0, 0]) }
  else if (big) { r.add(new THREE.CylinderGeometry(.05, .06, 1.7, 10).rotateX(1.57), 0x56606c, [0, -.66, .55]).add(new THREE.TorusGeometry(.14, .035, 8, 20).rotateY(1.57), 0x56606c, [0, -.66, -.42]).add(new THREE.CylinderGeometry(.045, .045, .8, 9).rotateZ(1.57), 0x6a4a34, [0, -.66, -.14]).add(new THREE.TorusGeometry(.56, .075, 9, 26, 2.7).rotateZ(-2.92).rotateX(-1.57), 0x6a7683, [0, -.66, .9]); for (const s of [-1, 1]) r.add(new THREE.ConeGeometry(.15, .34, 4).scale(1, 1, .5).rotateX(-1.3), 0x7c8894, [s * .56, -.66, .72]) }
  return { b, h, r, l, leg, eyes }
}
type St = 'rest' | 'chase' | 'wind' | 'dash' | 'after' | 'stun' | 'back' | 'pop'
interface Rig { body: THREE.Group; head: THREE.Group; R: THREE.Group; L: THREE.Group; legs: [THREE.Group, THREE.Group] }
interface Mate { g: THREE.Group; rig: Rig; m: THREE.MeshStandardMaterial; k: Kind; p: THREE.Vector3; post: THREE.Vector3; hp: number; max: number; st: St; t: number; cool: number; face: number; side: number; v: THREE.Vector3; dir: THREE.Vector3; struck: boolean; swing: number; bash: number; keys: Set<number>; bar: number; took: number; flash: number; aim: AimTarget; seed: number; yaw: number; walk: number; pose: { lean: number; R: V3; L: V3 }; sunk: boolean; rise: number }

export class Crew {
  root = new THREE.Group(); list: Mate[] = []; haven?: Haven[]; hold = false; calm = false; /** ระดับน้ำของชายฝั่ง */ tide = () => 0; private held?: Mate; private t = 0
  onSlain: (at: THREE.Vector3, exp: number, big: boolean) => void = () => {}
  private geo = Object.fromEntries((['deck', 'gun', 'anchor'] as Kind[]).map(k => { const p = parts(k), M = new THREE.MeshBasicMaterial(), g = (b: Bits) => b.mesh(M).geometry; return [k, { b: g(p.b), h: g(p.h), r: g(p.r), l: g(p.l), leg: g(p.leg), eyes: g(p.eyes) }] })) as Record<Kind, Record<'b' | 'h' | 'r' | 'l' | 'leg' | 'eyes', THREE.BufferGeometry>>
  private eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.2, 1.8) });
  constructor(private hero: Player, private stage: Stage, private orbs: Orbs) {}
  private add(k: Kind, x: number, z: number) {
    const S = SAILOR[k], G = this.geo[k], g = new THREE.Group(), body = new THREE.Group(), torso = new THREE.Group(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, emissive: 0x2a8a80, emissiveIntensity: .12, transparent: true }); addRim(m, GHOST, 2.4, .6);
    const grp = (geo: THREE.BufferGeometry, px: number, py: number, to: THREE.Object3D) => { const o = new THREE.Group(); o.position.set(px, py, 0); o.add(new THREE.Mesh(geo, m)); to.add(o); return o }, W = k === 'anchor' ? 1.28 : 1
    torso.add(new THREE.Mesh(G.b, m)); const head = grp(G.h, 0, 1.54, torso); head.add(new THREE.Mesh(G.eyes, this.eyeM)); const R = grp(G.r, -.38 * W, 1.42, torso), L = grp(G.l, .38 * W, 1.42, torso), legs = [-1, 1].map(s => grp(G.leg, s * .13 * W, .82, body)) as [THREE.Group, THREE.Group]; body.add(torso); body.scale.setScalar(S.size); g.add(body); this.root.add(g)
    const p = g.position; p.set(x, 0, z); const me: Mate = { g, rig: { body: torso, head, R, L, legs }, m, k, p, post: V(x, z), hp: S.hp, max: S.hp, st: 'rest', t: Math.random() * 2, cool: Math.random() * 3, face: Math.random() * 6.28, side: 1, v: new THREE.Vector3(), dir: new THREE.Vector3(), struck: false, swing: -1, bash: -1, keys: new Set(), bar: 0, took: 0, flash: 0, aim: { p, r: S.r }, seed: Math.random() * 9, yaw: 0, walk: 0, pose: { lean: 0, R: [0, 0, 0], L: [0, 0, 0] }, sunk: false, rise: 1 }
    if (k !== 'anchor') me.aim.pull = to => { if (me.st !== 'pop') { me.st = 'stun'; me.t = -.35; me.v.copy(to).sub(p).setY(0).multiplyScalar(5.2) } }
    this.list.push(me); return me
  }
  clear() { for (const m of this.list) m.g.removeFromParent(); this.list = []; this.held = undefined }
  scatter(haven: Haven[], posts = CREW) { this.clear(); this.haven = haven; for (const [x, z, a, b, c] of posts) { const all: Kind[] = [...Array(a).fill('deck'), ...Array(b).fill('gun'), ...Array(c).fill('anchor')]; all.forEach((k, i) => { const q = i / all.length * 6.283 + x, r = all.length > 1 ? 1.7 : 0; this.add(k, x + Math.sin(q) * r, z + Math.cos(q) * r) }) } }
  warm(at: THREE.Vector3) { (['deck', 'gun', 'anchor'] as Kind[]).forEach((k, i) => this.add(k, at.x + i * 1.5, at.z)) }
  private live(m: Mate) { return m.st !== 'pop' && !m.sunk }
  targets(): AimTarget[] { return this.list.filter(m => this.live(m)).map(m => m.aim) }
  nearest(max: number) { const h = this.hero.root.position; let best: Mate | undefined, d = max; for (const m of this.list) { const q = m.p.distanceTo(h); if (this.live(m) && q < d) { d = q; best = m } } if (this.hold && this.held && this.live(this.held) && this.held.p.distanceTo(h) < 24) best = this.held; this.held = this.hold ? best : undefined; return best && { pos: best.p, focus: best.p.clone().setY(SAILOR[best.k].size * 1.15), hitR: best.aim.r } }
  bars(): FoeBar[] { return this.list.filter(m => m.bar > 0 && !m.sunk).map(m => ({ at: m.p.clone().setY(SAILOR[m.k].size * 2.15 + .15), hp: Math.max(0, m.hp) / m.max, dmg: m.took, big: m.k === 'anchor', fade: Math.min(1, m.bar * 2) })) }
  smite(at: THREE.Vector3, r: number, dmg: number, force: number, key: number) { let n = 0; for (const m of this.list) { if (!this.live(m) || m.keys.has(key)) continue; const dx = m.p.x - at.x, dz = m.p.z - at.z, d = Math.hypot(dx, dz); if (d - m.aim.r > r) continue; m.keys.add(key); this.hurt(m, dmg, dx / (d || 1), dz / (d || 1), force); n++ } return n }
  private wake(m: Mate, spread = true) { if (m.st !== 'rest' && m.st !== 'back') return; m.st = 'chase'; m.cool = .5 + Math.random(); m.side = Math.random() < .5 ? 1 : -1; impact.flash(m.p.clone().setY(SAILOR[m.k].size * 2.2), 1.5, 0xffc04a); if (spread) { this.stage.sfx('huff', m.p, .7, m.k === 'anchor' ? .6 : 1.1); for (const o of this.list) if (!o.sunk && o.p.distanceTo(m.p) < 5.5) this.wake(o, false) } }
  private hurt(m: Mate, dmg: number, dx: number, dz: number, force: number) {
    this.wake(m); m.hp -= dmg; m.flash = 1; if (m.bar <= 1.9) m.took = 0; m.took += dmg; m.bar = m.hp > 0 ? 3.2 : 1; const big = m.k === 'anchor', at = m.p.clone().setY(SAILOR[m.k].size * 1.1); this.stage.sfx('bump', m.p, .9, big ? .7 : 1.1); impact.flash(at, big ? 2.4 : 1.7, 0xe8fff8); skillFx.motes(at, 9, GHOST, 4, .3, .6, .4)
    if (m.hp <= 0) { m.st = 'pop'; m.t = 0; this.stage.sfx('pop', m.p, 1, big ? .5 : .75); skillFx.motes(at, big ? 60 : 30, GHOST, 4, .5, 1.1, 1.8); skillFx.pulse(m.p, m.aim.r * 2.8, GHOST); this.onSlain(m.p, SAILOR[m.k].exp, big); return }
    if (big && (m.st === 'dash' || m.st === 'wind')) return
    m.st = 'stun'; m.t = 0; m.v.set(dx * force * (big ? .25 : .85), 0, dz * force * (big ? .25 : .85))
  }
  private melee() {
    const h = this.hero, p = h.root.position; if (!h.swinging && !h.bashing) return; let hit = false
    for (const m of this.list) {
      if (!this.live(m)) continue; const dx = m.p.x - p.x, dz = m.p.z - p.z, d = Math.hypot(dx, dz), r = m.aim.r
      if (h.bashing) { if (m.bash !== h.bashId && d < r + 1) { m.bash = h.bashId; hit = true; this.hurt(m, h.dash.dmg, dx / (d || 1), dz / (d || 1), 9); h.bashHit() } continue }
      if (m.swing === h.swingId || d - r > h.reach) continue; const a = Math.abs(wrap(Math.atan2(dx, dz) - h.facing)); if (a > h.arc && d > r + .4) continue
      m.swing = h.swingId; hit = true; this.hurt(m, h.swingDamage, dx / (d || 1), dz / (d || 1), 6)
    }
    if (hit) this.stage.hit(true)
  }
  update(dt: number) {
    if (!this.haven) return; this.t += dt; this.melee(); const h = this.hero, hp = h.root.position, tide = this.tide(); let busy = this.list.filter(m => m.st === 'wind' || m.st === 'dash').length
    for (const m of this.list) {
      // จุดเฝ้าจมน้ำ: หายลงไปใต้ทราย น้ำลงแล้วค่อยโผล่
      if (m.st !== 'pop') { const under = tide > land(m.post.x, m.post.z) - .3; if (under && !m.sunk) { m.sunk = true; m.p.copy(m.post); m.st = 'rest'; m.hp = m.max; m.rise = 0; m.bar = 0 } else if (!under && m.sunk) { m.sunk = false; m.rise = 0 } if (m.sunk) { m.g.visible = false; continue } }
      const dx = hp.x - m.p.x, dz = hp.z - m.p.z, d = Math.hypot(dx, dz) || .01, S = SAILOR[m.k]; m.bar -= dt; m.flash = Math.max(0, m.flash - dt * 6); m.g.visible = d < 44; if (m.rise < 1) { if (d < 30 && Math.random() < dt * 20) impact.dust(m.p, 2, 2, .4, 0xd8c8a0); m.rise = Math.min(1, m.rise + dt * 1.4) } if (d > 44 && m.st === 'rest') continue
      const px = m.post.x - m.p.x, pz = m.post.z - m.p.z, away = Math.hypot(px, pz), seen = !h.dead && !this.calm && !this.haven.some(s => Math.hypot(hp.x - s.x, hp.z - s.z) < s.r + .5); m.t += dt; m.cool -= dt
      let pace = 0; const walk = (a: number, v: number) => { m.p.x += Math.sin(a) * v * dt; m.p.z += Math.cos(a) * v * dt; pace = v }, to = Math.atan2(dx, dz), big = m.k === 'anchor', gun = m.k === 'gun'; let fade = 1, lean = .04, R: V3 = big ? [-.35, .5, -.35] : gun ? [-.85, .75, 0] : [-.35, .1, -.25], L: V3 = gun ? [-1, -.65, 0] : [-.1, 0, .16]
      if (m.st === 'rest' || m.st === 'back') {
        if (seen && d < SIGHT && (m.st === 'rest' || away < 6)) this.wake(m)
        else if (m.st === 'back') { m.face = Math.atan2(px, pz); walk(m.face, S.speed); if (away < .8 || m.t > 12) { m.st = 'rest'; m.hp = m.max } }
        else { if (m.cool < 0) { m.cool = 3 + Math.random() * 4; m.side = away > 2 ? Math.atan2(px, pz) : Math.random() * 6.28; m.t = 0 } if (m.t < 1.8) { m.face = m.side; walk(m.side, 1) } }
      } else if (m.st === 'chase') {
        if (!seen || away > LEASH) { m.st = 'back'; m.t = 0 }
        else if (d < S.range && m.cool <= 0 && busy < RUSH) { busy++; m.st = 'wind'; m.t = 0; this.stage.sfx('tell', m.p, .45, big ? .7 : 1); impact.flash(m.p.clone().setY(S.size * 2.2), S.size * 1.5, 0xff5a3a) }
        else { const ring = gun ? 8 : m.cool <= 0 ? S.range * .75 : S.range + .4, near = gun && d < 5.5; m.face = to; const go = d > ring + .5; walk(near ? to + Math.PI : go ? to : to + m.side * 1.57, go || near ? S.speed : S.speed * .4); lean = go ? .18 : .05 }
      } else if (m.st === 'wind') {
        const k = Math.min(1, m.t / S.wind), e = 1 - (1 - k) ** 3; if (k < (gun ? .86 : .75)) { m.face = to; m.dir.set(Math.sin(to), 0, Math.cos(to)) }
        if (gun) { R = [-1.5, .15, 0]; L = [-1.45, -.45, 0]; lean = -.03; if (Math.random() < dt * 30 * k) skillFx.motes(this.muzzle(m), 1, 0xffb060, .6, .06, .25, .2) } else if (big) { R = [-.4 - e * 2.6, .2 - e * .2, 0]; L = [-.4 - e * 2.5, -.3, 0]; lean = -.32 * e } else { R = [-.6 - e * 2, .6 * e, -.4 * e]; L = [-.7 * e, 0, .5 * e]; lean = -.22 * e }
        if (k >= 1) { m.t = 0; m.struck = false; if (gun) { const at = this.muzzle(m); m.st = 'after'; this.stage.sfx('boom', m.p, .45, 1.9); impact.flash(at, 2.2, 0xffd090); impact.dust(at, 5, 1.6, .4, 0xb8b8c0); this.orbs.fire(at.setY(1.05), m.face, 15, S.dmg, .12, true, 1.05) } else { m.st = 'dash'; this.stage.sfx('swing', m.p, .8, big ? .55 : 1.1) } }
      } else if (m.st === 'dash') {
        const T = big ? .24 : .34, k = Math.min(1, m.t / T); if (big) { R = [-3 + k * 2.3, 0, 0]; L = [-2.9 + k * 2.3, -.3, 0]; lean = -.32 + k * .8 } else { R = [-2.6 + k * 2.1, .6 - k * 1.2, -.4]; L = [-.2, 0, .7]; lean = .35; walk(m.face, 9 * (1 - k * .6)); if (!m.struck && k > .25 && d < 2.35 && Math.abs(wrap(to - m.face)) < .95 && hp.y < 1.4) { m.struck = true; if (h.hurt(S.dmg, m.p, 5)) this.stage.shake(.2) } }
        if (m.t >= T) { m.st = 'after'; m.t = 0; if (big) { const at = m.p.clone().addScaledVector(m.dir, 2.1); this.stage.sfx('slam', at, 1, .9); this.stage.sfx('block', at, .5, .5); skillFx.slam(at, 3.1, GHOST, .8); impact.dust(at, 14, 5, .8, 0xd8c8a0); this.stage.shake(.4); if (Math.hypot(hp.x - at.x, hp.z - at.z) < 3.2 && hp.y < 1.1) h.hurt(S.dmg, at, 10) } }
      } else if (m.st === 'after') { if (big) { R = [-.65, 0, 0]; L = [-.6, -.3, 0]; lean = .5 } else if (!gun) { R = [-.4, -.7, -.3]; lean = .25 } else { R = [-1.7, .15, 0]; L = [-1.2, -.45, 0]; lean = -.12 } if (m.t > (big ? 1.25 : .75)) { m.st = 'chase'; m.cool = (gun ? 1.6 : .7) + Math.random() * 1.2; m.side *= -1 } }
      else if (m.st === 'stun') { m.p.addScaledVector(m.v, dt); m.v.multiplyScalar(Math.pow(.01, dt)); lean = -.35; R = [.3, 0, -.8]; L = [.3, 0, .8]; if (m.t > .4) { m.st = 'chase'; m.cool = Math.min(m.cool, .35) } }
      else if (m.t > .55) { m.g.removeFromParent(); continue } else { fade = 1 - m.t / .55; lean = -.6 * (m.t / .55); R = [-.5, 0, -1.4]; L = [-.5, 0, 1.4]; m.rig.body.parent!.position.y += dt * 1.2 }
      if (m.st !== 'dash') { for (const o of this.list) if (o !== m && !o.sunk) { const ax = m.p.x - o.p.x, az = m.p.z - o.p.z, q = Math.hypot(ax, az) || .01, Q = m.aim.r + o.aim.r; if (q < Q) { const f = (Q - q) / q * .5; m.p.x += ax * f; m.p.z += az * f } } const Q = m.aim.r + .35; if (d < Q && hp.y < 1.2 && m.st !== 'pop') { m.p.x = hp.x - dx / d * Q; m.p.z = hp.z - dz / d * Q } }
      for (const s of this.haven) { const q = Math.hypot(m.p.x - s.x, m.p.z - s.z) || .01; if (q < s.r) { m.p.x = s.x + (m.p.x - s.x) / q * s.r; m.p.z = s.z + (m.p.z - s.z) / q * s.r } }
      m.p.y = 0; collide(m.p, m.aim.r * .7, this.stage.col); m.yaw += wrap(m.face - m.yaw) * Math.min(1, 9 * dt)
      const f = Math.min(1, (m.st === 'dash' ? 26 : 11) * dt), P = m.pose, q3 = (a: V3, b: V3): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; P.lean += (lean - P.lean) * f; P.R = q3(P.R, R); P.L = q3(P.L, L); m.walk += pace * dt * 2.6 / S.size; const sw = Math.sin(m.walk) * Math.min(1, pace / 2.4) * .7, B = m.rig, br = Math.sin(this.t * 2 + m.seed) * .03, wob = m.st === 'chase' || m.st === 'back' || m.st === 'rest' ? sw : 0
      B.body.parent!.rotation.y = m.yaw; if (m.st !== 'pop') B.body.parent!.position.y = Math.abs(Math.sin(m.walk)) * .05 * Math.min(1, pace) - (1 - m.rise) * 2.1 * S.size; B.body.rotation.set(P.lean, 0, Math.sin(m.walk) * .04, 'YXZ'); B.head.rotation.set(-P.lean * .6 + br, 0, Math.sin(this.t * .9 + m.seed) * .12); B.R.rotation.set(P.R[0] - wob * .4 + br, P.R[1], P.R[2], 'YXZ'); B.L.rotation.set(P.L[0] + (gun ? 0 : wob) - br, P.L[1], P.L[2], 'YXZ'); B.legs[0].rotation.x = sw + (m.st === 'dash' ? -.5 : 0); B.legs[1].rotation.x = -sw + (m.st === 'dash' ? .5 : 0)
      m.m.opacity = fade; m.m.emissiveIntensity = .12 + m.flash * 1.2 + (m.st === 'wind' ? Math.min(1, m.t / S.wind) * .45 : 0); m.m.emissive.set(m.flash > .1 ? 0xffffff : m.st === 'wind' ? 0xff5a4a : 0x2a8a80); if (d < 18) press.stamp(m.p.x, m.p.z, m.aim.r, .5)
    }
    this.list = this.list.filter(m => m.g.parent)
  }
  private muzzle(m: Mate) { return m.p.clone().add(new THREE.Vector3(Math.sin(m.face) * 1.35, 1.35, Math.cos(m.face) * 1.35)) }
}
const V = (x: number, z: number) => new THREE.Vector3(x, 0, z), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
