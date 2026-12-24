// ฝูงสไลม์ในป่า: เฝ้าจุดของตัวเอง เห็นเราแล้วกระโดดตาม ย่อตัวก่อนพุ่งใส่ กลับจุดเมื่อเราหนีไกล
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ELEMENTS, slimeMat, type Element } from './boss.ts'
import type { Stage } from './foe.ts'
import { POSTS } from './forest.ts'
import { impact, skillFx } from './fx.ts'
import type { FoeBar, Haven } from './horde.ts'
import { collide } from './island.ts'
import { press } from './nature.ts'
import type { AimTarget, Player } from './player.ts'

type Kind = Element | 'green'
export const BROOD = {
  small: { hp: 75, dmg: 9, size: .62, exp: 8, wind: .62, range: 3.6, speed: 2.5 },
  big: { hp: 260, dmg: 20, size: 1.25, exp: 30, wind: .95, range: 5.2, speed: 1.9 },
  sight: 7.5, leash: 14, rush: 2,
}
const TINT: Record<Kind, { a: THREE.Color; b: THREE.Color }> = { green: { a: new THREE.Color(.02, .34, .1), b: new THREE.Color(.45, 1, .3) }, fire: ELEMENTS.fire, ice: ELEMENTS.ice, shock: ELEMENTS.shock }
const HOT = Object.fromEntries((Object.keys(TINT) as Kind[]).map(k => [k, { a: { value: TINT[k].a }, b: { value: TINT[k].b } }])) as Record<Kind, { a: { value: THREE.Color }; b: { value: THREE.Color } }>
const SPARK: Record<Kind, number> = { green: 0x8aff6a, fire: 0xff6a2a, ice: 0x7ad8ff, shock: 0xffd84a }

/** โดมวุ้นฐานบาน */
function dome() {
  const g = new THREE.SphereGeometry(1, 36, 26), p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0) { const h = Math.hypot(x, z) || 1e-4, low = THREE.MathUtils.smoothstep(-y, .05, .6), want = Math.min(1.08 + Math.sin(Math.atan2(z, x) * 5) * .04, h / .82), k = THREE.MathUtils.lerp(1, want / h, low); p.setXYZ(i, x * k, Math.max(y, -.55), z * k) } else p.setY(i, y * 1.05) }
  g.translate(0, .55, 0); g.computeVertexNormals(); return g
}
const paint = (g: THREE.BufferGeometry, c: number, dx = 0, dy = 0, dz = 0) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); q.translate(dx, dy, dz); return q }
/** หน้า: ตาดำมีประกาย ปาก แก้ม */
function face() {
  const L: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    L.push(paint(new THREE.SphereGeometry(.15, 16, 12).scale(1, 1.45, .5).rotateX(-.18).rotateY(s * .3), 0x140c22, s * .34, .76, .9), paint(new THREE.SphereGeometry(.052, 8, 6), 0xffffff, s * .34 + .045, .88, .975), paint(new THREE.SphereGeometry(.026, 6, 5), 0xffffff, s * .34 - .05, .69, .99))
    L.push(paint(new THREE.CapsuleGeometry(.032, .2, 3, 8).rotateZ(s * -1.1), 0x140c22, s * .32, 1.05, .85))
  }
  L.push(paint(new THREE.TorusGeometry(.085, .026, 6, 14, Math.PI).rotateZ(Math.PI), 0x140c22, 0, .56, .98)); return mergeGeometries(L)
}
/** ของบนหัวตามธาตุ: ใบอ่อน เปลวไฟ ผลึก สายล่อฟ้า */
function topper(k: Kind) {
  const L: THREE.BufferGeometry[] = [], y = 1.52
  if (k === 'green') { L.push(paint(new THREE.CylinderGeometry(.025, .04, .34, 6), 0x3f8a3a, 0, y + .12, 0)); for (const s of [-1, 1]) L.push(paint(new THREE.SphereGeometry(.2, 12, 8).scale(1, .16, .5).rotateZ(s * .5), 0x7ad84a, s * .18, y + .36, 0)) }
  else if (k === 'fire') for (let i = 0; i < 5; i++) { const a = i * 1.257, h = i ? .42 : .8; L.push(paint(new THREE.ConeGeometry(i ? .12 : .17, h, 8).translate(0, h / 2, 0).rotateZ(i ? -.5 : -.12).rotateY(a), i ? 0xff6a1a : 0xffc23a, 0, y - .08, 0)) }
  else if (k === 'ice') for (let i = 0; i < 5; i++) { const a = i * 1.257, h = i ? .42 : .74; L.push(paint(new THREE.CylinderGeometry(0, i ? .09 : .13, h, 6).translate(0, h / 2, 0).rotateZ(i ? -.65 : 0).rotateY(a), i ? 0x9adcff : 0xe8fbff, 0, y - .08, 0)) }
  else for (const s of [-1, 1]) { const z = new THREE.Shape(); z.moveTo(0, 0); z.lineTo(.2, .3); z.lineTo(.06, .28); z.lineTo(.3, .72); z.lineTo(.02, .42); z.lineTo(.13, .42); z.lineTo(-.1, .06); L.push(paint(new THREE.ExtrudeGeometry(z, { depth: .05, bevelEnabled: false }).rotateY(s < 0 ? Math.PI : 0), 0xffe04a, s * .22, y - .14, 0)) }
  const g = mergeGeometries(L); g.computeVertexNormals(); return g
}
type St = 'rest' | 'chase' | 'wind' | 'leap' | 'after' | 'stun' | 'back' | 'pop'
interface Slime {
  g: THREE.Group; u: ReturnType<typeof slimeMat>['u']; k: Kind; big: boolean; p: THREE.Vector3; post: THREE.Vector3; hp: number; max: number; st: St; t: number; cool: number; face: number; hop: number; y: number; sq: number; side: number
  v: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; struck: boolean; swing: number; bash: number; keys: Set<number>; bar: number; took: number; flash: number; aim: AimTarget
}
export class Brood {
  root = new THREE.Group(); list: Slime[] = []; haven?: Haven[]; hold = false; /** อัศวินกำลังสู้: ลูกกระจ๊อกไม่เข้ามายุ่ง */ calm = false; private held?: Slime; private t = 0
  onSlain: (at: THREE.Vector3, exp: number) => void = () => {}
  private geo = { dome: dome(), face: face(), top: { green: topper('green'), fire: topper('fire'), ice: topper('ice'), shock: topper('shock') } }
  private faceMat = new THREE.MeshBasicMaterial({ vertexColors: true }); private topMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, emissive: 0xffffff, emissiveIntensity: .12 }); private shade = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }); private disc = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2)
  constructor(private hero: Player, private stage: Stage) {}
  private add(k: Kind, big: boolean, x: number, z: number) {
    const S = big ? BROOD.big : BROOD.small, { m, u } = slimeMat(1, 1, HOT[k]), g = new THREE.Group(), body = new THREE.Mesh(this.geo.dome, m), sh = new THREE.Mesh(this.disc, this.shade); u.uRage.value = 1; body.castShadow = true
    const top = new THREE.Mesh(this.geo.top[k], this.topMat); top.castShadow = true; const jelly = new THREE.Group(); jelly.add(body, new THREE.Mesh(this.geo.face, this.faceMat), top); sh.position.y = .035; g.add(jelly, sh); this.root.add(g)
    const p = g.position; p.set(x, 0, z); collide(p, S.size, this.stage.col)
    const me: Slime = { g, u, k, big, p, post: p.clone(), hp: S.hp, max: S.hp, st: 'rest', t: Math.random() * 2, cool: Math.random() * 3, face: Math.random() * 6.28, hop: Math.random() * 6, y: 0, sq: 1, side: 1, v: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), struck: false, swing: -1, bash: -1, keys: new Set(), bar: 0, took: 0, flash: 0, aim: { p, r: S.size * .95 } }
    // แส้รัดแล้วกระชากเข้าหา (ตัวใหญ่หนักเกิน)
    if (!big) me.aim.pull = to => { if (this.up(me)) { me.st = 'stun'; me.t = -.35; me.v.copy(to).sub(p).setY(0).multiplyScalar(5.2) } }
    this.list.push(me); return me
  }
  clear() { for (const m of this.list) m.g.removeFromParent(); this.list = []; this.held = undefined }
  /** ทุกตัวกลับมาเฝ้าจุดเดิม */
  scatter(haven: Haven[]) { this.clear(); this.haven = haven; for (const [x, z, k, small, big] of POSTS) for (let i = 0, n = small + big; i < n; i++) { const a = i / n * 6.283 + x; this.add(k, i >= small, x + Math.sin(a) * (n > 1 ? 1.7 : 0), z + Math.cos(a) * (n > 1 ? 1.7 : 0)) } }
  /** ให้ทุกแบบขึ้นจอครั้งหนึ่งเพื่อเตรียม shader */
  warm(at: THREE.Vector3) { (['green', 'fire', 'ice', 'shock'] as Kind[]).forEach((k, i) => this.add(k, false, at.x + i, at.z)) }
  private up(m: Slime) { return m.st !== 'pop' }
  targets(): AimTarget[] { return this.list.filter(m => this.up(m)).map(m => m.aim) }
  nearest(max: number) {
    const h = this.hero.root.position; let best: Slime | undefined, d = max; for (const m of this.list) { const q = m.p.distanceTo(h); if (this.up(m) && q < d) { d = q; best = m } }
    if (this.hold && this.held && this.up(this.held) && this.held.p.distanceTo(h) < 24) best = this.held; this.held = this.hold ? best : undefined
    return best && { pos: best.p, focus: best.p.clone().setY(best.aim.r * .8), hitR: best.aim.r }
  }
  bars(): FoeBar[] { return this.list.filter(m => m.bar > 0).map(m => ({ at: m.p.clone().setY(m.y + (m.big ? 2.9 : 1.55)), hp: Math.max(0, m.hp) / m.max, dmg: m.took, big: m.big, fade: Math.min(1, m.bar * 2) })) }
  smite(at: THREE.Vector3, r: number, dmg: number, force: number, key: number) { let n = 0; for (const m of this.list) { if (!this.up(m) || m.keys.has(key)) continue; const dx = m.p.x - at.x, dz = m.p.z - at.z, d = Math.hypot(dx, dz); if (d - m.aim.r > r) continue; m.keys.add(key); this.hurt(m, dmg, dx / (d || 1), dz / (d || 1), force); n++ } return n }
  private wake(m: Slime, spread = true) {
    if (m.st !== 'rest' && m.st !== 'back') return
    m.st = 'chase'; m.cool = .5 + Math.random() * .8; m.side = Math.random() < .5 ? 1 : -1; m.sq = 1.4; impact.flash(new THREE.Vector3(m.p.x, m.aim.r * 2.4, m.p.z), m.aim.r * 1.6, 0xffc04a)
    if (spread) { this.stage.sfx('gloop', m.p, .6, m.big ? .6 : 1.2); for (const o of this.list) if (o.p.distanceTo(m.p) < 4.5) this.wake(o, false) }
  }
  private hurt(m: Slime, dmg: number, dx: number, dz: number, force: number) {
    this.wake(m); m.hp -= dmg; m.flash = 1; m.sq = .7; if (m.bar <= 1.9) m.took = 0; m.took += dmg; m.bar = m.hp > 0 ? 3.2 : 1; this.stage.sfx('squish', m.p, .8, m.big ? .8 : 1.3)
    const at = m.p.clone().setY(m.y + m.aim.r); impact.flash(at, m.big ? 2.2 : 1.6, 0xfff4d0); skillFx.motes(at, 8, SPARK[m.k], 4, m.aim.r * .5, .5, -1.6)
    if (m.hp <= 0) { m.st = 'pop'; m.t = 0; this.stage.sfx('pop', m.p, 1, m.big ? .7 : 1); skillFx.motes(at, m.big ? 50 : 26, SPARK[m.k], 6, m.aim.r * .6, .8, -1.4); skillFx.pulse(m.p, m.aim.r * 2.4, SPARK[m.k]); this.onSlain(m.p, (m.big ? BROOD.big : BROOD.small).exp); return }
    if (m.st === 'leap' || (m.big && m.st === 'wind')) return // กลางอากาศหรือตัวใหญ่ที่ง้างแล้วไม่ชะงัก
    m.st = 'stun'; m.t = 0; m.v.set(dx * force * (m.big ? .35 : .9), 0, dz * force * (m.big ? .35 : .9))
  }
  private melee() {
    const h = this.hero, p = h.root.position; if (!h.swinging && !h.bashing) return; let hit = false
    for (const m of this.list) {
      if (!this.up(m)) continue; const dx = m.p.x - p.x, dz = m.p.z - p.z, d = Math.hypot(dx, dz), r = m.aim.r
      if (h.bashing) { if (m.bash !== h.bashId && d < r + 1) { m.bash = h.bashId; hit = true; this.hurt(m, h.dash.dmg, dx / (d || 1), dz / (d || 1), 9); h.bashHit() } continue }
      if (m.swing === h.swingId || d - r > h.reach) continue; let a = Math.atan2(dx, dz) - h.facing; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > h.arc && d > r + .4) continue
      m.swing = h.swingId; hit = true; this.hurt(m, h.swingDamage, dx / (d || 1), dz / (d || 1), 6)
    }
    if (hit) this.stage.hit(true)
  }
  private safe(x: number, z: number, pad = 0) { return this.haven!.some(s => Math.hypot(x - s.x, z - s.z) < s.r + pad) }
  update(dt: number) {
    if (!this.haven) return; this.t += dt; this.melee(); const h = this.hero, hp = h.root.position; let busy = this.list.filter(m => m.st === 'wind' || m.st === 'leap').length
    for (const m of this.list) {
      const dx = hp.x - m.p.x, dz = hp.z - m.p.z, d = Math.hypot(dx, dz) || .01
      m.bar -= dt; m.flash = Math.max(0, m.flash - dt * 6); m.g.visible = d < 40; if (d > 40 && m.st === 'rest') continue
      const S = m.big ? BROOD.big : BROOD.small, px = m.post.x - m.p.x, pz = m.post.z - m.p.z, away = Math.hypot(px, pz), seen = !h.dead && !this.calm && !this.safe(hp.x, hp.z, .5); m.t += dt; m.cool -= dt; let want = 1
      // เดินด้วยการเด้ง: ไปข้างหน้าเฉพาะตอนลอย
      const hopTo = (a: number, v: number) => { m.face = a; m.hop += dt * (m.big ? 5.4 : 7.4); const s = Math.sin(m.hop), up = Math.max(0, s); m.y = up * (m.big ? .5 : .38); want = s > 0 ? 1.12 : 1 + s * .22; const k = up > 0 ? v * 1.6 * dt : 0; m.p.x += Math.sin(a) * k; m.p.z += Math.cos(a) * k }
      if (m.st === 'rest' || m.st === 'back') {
        if (seen && d < BROOD.sight && (m.st === 'rest' || away < 6)) this.wake(m)
        else if (m.st === 'back') { hopTo(Math.atan2(px, pz), S.speed * 1.1); if (away < .8 || m.t > 10) { m.st = 'rest'; m.hp = m.max } }
        else { if (m.cool < 0) { m.cool = 2 + Math.random() * 4; m.side = away > 1.6 ? Math.atan2(px, pz) : Math.random() * 6.28; m.t = 0 } if (m.t < 1.4) hopTo(m.side, 1.1); else { m.y *= Math.pow(.001, dt); want = 1 + Math.sin(this.t * 3 + m.post.x) * .05 } }
      } else if (m.st === 'chase') {
        if (!seen || away > BROOD.leash) { m.st = 'back'; m.t = 0 }
        else if (d < S.range && m.cool <= 0 && busy < BROOD.rush) { busy++; m.st = 'wind'; m.t = 0; m.y = 0; this.stage.sfx('tell', m.p, .4, m.big ? .7 : 1.2); impact.flash(new THREE.Vector3(m.p.x, m.aim.r * 2.3, m.p.z), m.aim.r * 1.5, 0xff5a3a) }
        else { const ring = m.cool <= 0 ? S.range * .7 : S.range * .95, a = Math.atan2(dx, dz); hopTo(d > ring + .4 ? a : a + m.side * 1.6, d > ring + .4 ? S.speed : S.speed * .45); m.face = a }
      } else if (m.st === 'wind') { // ย่อตัวต่ำ สั่น แล้วล็อกทิศตอนท้าย
        const k = m.t / S.wind; want = 1 - k * .5; m.y = 0; if (k < .75) { m.face = Math.atan2(dx, dz); m.to.copy(m.p).add(new THREE.Vector3(Math.sin(m.face), 0, Math.cos(m.face)).multiplyScalar(Math.min(d + .5, S.range + .8))) }
        if (k >= 1) { m.st = 'leap'; m.t = 0; m.struck = false; m.from.copy(m.p); this.stage.sfx('boing', m.p, .45, m.big ? .9 : 1.5) }
      } else if (m.st === 'leap') {
        const T = m.big ? .62 : .44, k = Math.min(1, m.t / T); m.p.lerpVectors(m.from, m.to, k); m.y = Math.sin(k * Math.PI) * (m.big ? 2 : 1); want = 1.25
        if (!m.struck && d < m.aim.r + .45 && Math.abs(hp.y - m.y) < 1.2 && k > .3) { m.struck = true; if (h.hurt(S.dmg, m.p, m.big ? 9 : 5)) { this.stage.shake(.2); if (m.k === 'ice') h.slip = 1.6; if (m.k === 'shock') this.stage.sfx('zap', hp, .7) } }
        if (k >= 1) { m.st = 'after'; m.t = 0; m.y = 0; m.sq = .55; this.stage.sfx('plop', m.p, .7); if (m.big) { skillFx.pulse(m.p, 2.6, SPARK[m.k]); impact.dust(m.p, 10, 3, .6); this.stage.shake(.25); if (!m.struck && d < 2.4 && hp.y < .8) h.hurt(Math.round(S.dmg * .7), m.p, 7) } }
      } else if (m.st === 'after') { if (m.t > (m.big ? 1.1 : .8)) { m.st = 'chase'; m.cool = .7 + Math.random() * 1.3; m.side *= -1 } }
      else if (m.st === 'stun') { m.p.addScaledVector(m.v, dt); m.v.multiplyScalar(Math.pow(.01, dt)); m.y *= Math.pow(.001, dt); if (m.t > .38) { m.st = 'chase'; m.cool = Math.min(m.cool, .3) } }
      else if (m.t > .16) { m.g.removeFromParent(); continue } else m.sq = 1 + m.t * 5
      // ไม่ซ้อนกัน ไม่ทับตัวเรา ไม่เข้าเขตกองไฟ
      if (m.st !== 'leap') {
        for (const o of this.list) if (o !== m) { const ax = m.p.x - o.p.x, az = m.p.z - o.p.z, q = Math.hypot(ax, az) || .01, R = m.aim.r + o.aim.r; if (q < R) { const f = (R - q) / q * .5; m.p.x += ax * f; m.p.z += az * f } }
        const R = m.aim.r + .3; if (d < R && hp.y < 1.2) { m.p.x = hp.x - dx / d * R; m.p.z = hp.z - dz / d * R }
      }
      for (const s of this.haven) { const q = Math.hypot(m.p.x - s.x, m.p.z - s.z) || .01; if (q < s.r) { m.p.x = s.x + (m.p.x - s.x) / q * s.r; m.p.z = s.z + (m.p.z - s.z) / q * s.r } }
      m.p.y = 0; collide(m.p, m.aim.r * .8, this.stage.col)
      m.sq += (want - m.sq) * Math.min(1, 14 * dt); const w = 1 / Math.sqrt(Math.max(.3, m.sq)), z = S.size, j = m.g.children[0]; j.position.y = m.y; j.scale.set(z * w, z * m.sq, z * w); let a = m.face - j.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); j.rotation.y += a * Math.min(1, 10 * dt)
      m.g.children[1].scale.setScalar(z * w * 1.12 / (1 + m.y * .4)); m.u.uTime.value = this.t + m.post.x; m.u.uFlash.value = m.flash * .5; if (d < 18 && m.y < .3) press.stamp(m.p.x, m.p.z, z * 1.35, .9)
    }
    this.list = this.list.filter(m => m.g.parent)
  }
}
