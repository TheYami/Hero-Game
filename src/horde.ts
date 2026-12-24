// กองทัพปีศาจ: ลูกน้องเป็นร้อยตัววาดในคำสั่งเดียว ท่าทางอบไว้ล่วงหน้าแล้วส่งเข้าการ์ดจอเป็นตาราง
import * as THREE from 'three'
import { impCrowd } from './demons.ts'
import type { Stage } from './foe.ts'
import { impact, skillFx } from './fx.ts'
import { collide } from './island.ts'
import { type AimTarget, type Player } from './player.ts'
import type { Clip } from './rig.ts'
import { clay } from './sculpt.ts'

/** wave = ระลอกละกี่ตัว, next = เหลือไม่เกินนี้แล้วเรียกระลอกใหม่, cap = วาดพร้อมกันได้สูงสุด (รวมตัวที่กำลังสลาย), rush = รุมฟันพร้อมกันได้กี่ตัว · ตัวใหญ่คือ brute */
export const HORDE = {
  total: 150, wave: 30, next: 4, cap: 44, rush: 4, brutes: 12,
  imp: { hp: 180, dmg: 10, reach: 1.9, wind: .72, speed: 4.2, leapWind: .95, leapDmg: 13 },
  brute: { hp: 1500, dmg: 24, reach: 3, wind: 1.05, speed: 2.9 },
}
/** ปีศาจที่หลงเหลือในซากเมือง: อ่อนกว่ากองทัพคืนนั้น เฝ้าจุดของตัวเอง · exp = EXP ที่ได้, sight = ระยะเห็น, leash = ไล่ไกลจากจุดเฝ้าได้แค่ไหน */
export const RUINS = {
  imp: { hp: 130, dmg: 12, reach: 1.9, wind: .8, speed: 3.6, leapWind: 1, leapDmg: 14, exp: 15 },
  brute: { hp: 420, dmg: 26, reach: 3, wind: 1.15, speed: 2.7, exp: 100 },
  sight: 7, leash: 13, rush: 2,
  /** จุดเฝ้า: x, z, ตัวเล็กกี่ตัว, ตัวใหญ่กี่ตัว · ว่างไว้ = ซากเมืองปลอดภัย รอใส่ในด่านนอกเมือง */
  posts: [] as [number, number, number, number][],
}
/** ที่ปลอดภัยรอบกองไฟ ปีศาจไม่เข้า */
export interface Haven { x: number; z: number; r: number }
/** แถบเลือดเหนือหัว: dmg = ดาเมจที่ฟันติดกัน */
export interface FoeBar { at: THREE.Vector3; hp: number; dmg: number; big: boolean; fade: number }
type St = 'rest' | 'back' | 'enter' | 'wait' | 'chase' | 'wind' | 'after' | 'stun' | 'fly' | 'down'
type ClipName = 'Idle' | 'Walk' | 'Run' | 'Taunt' | 'Chop' | 'Pounce' | 'Hit' | 'Death'
interface Baked { n: number; dur: number; loop: boolean; /** ระยะที่ก้าวได้ต่อรอบ (ขนาดตัว 1) */ dist: number; data: Float32Array }
interface Mob {
  p: THREE.Vector3; v: THREE.Vector3; yaw: number; face: number; roll: number; rollV: number; hp: number; big: boolean; size: number; st: St; t: number; cool: number; side: number; home: number
  clip: ClipName; ct: number; rate: number; from: Float32Array; blend: number; blendT: number; pose: Float32Array
  kind: number; tint: THREE.Color; flash: number; gone: number; swing: number; bash: number; keys: Set<number>; /** นับถอยหลังก่อนโห่ */ cheer: number; leap: number; a: THREE.Vector3; b: THREE.Vector3; aim: AimTarget
  max: number; /** จุดเฝ้า */ post: THREE.Vector3; /** เวลาที่ยังโชว์แถบเลือด */ bar: number; took: number
}
const ONCE: ClipName[] = ['Taunt', 'Chop', 'Pounce', 'Hit', 'Death'], M4 = new THREE.Matrix4()

export class Horde {
  mesh: THREE.InstancedMesh; mobs: Mob[] = []; /** ยังไม่ได้ลงสนาม */ reserve = 0
  private bake = {} as Record<ClipName, Baked>; private J: number; private tex: THREE.DataTexture; private fx: THREE.InstancedBufferAttribute; private lava = clay({ rim: 0x9ab4ff, rimK: .6, double: true, self: .16 }); private feed = 0; private hushT = 0; private spots: [number, number][] = []; private made = 0
  /** ตายไปแล้วกี่ตัว */ slain = 0
  private kit: { imp: typeof HORDE.imp; brute: typeof HORDE.brute } = HORDE; private haven?: Haven; /** ล็อกเป้าอยู่: เกาะตัวเดิมจนกว่าจะล้ม */ hold = false; private held?: Mob
  /** ล้มหนึ่งตัว */ onSlain: (at: THREE.Vector3, big: boolean) => void = () => {}
  constructor(private hero: Player, private stage: Stage) {
    const { rig, body, geo } = impCrowd(.0185); this.J = body.joints.length; const J = this.J, N = HORDE.cap
    // ---------- อบท่า ----------
    const holder = new THREE.Group(), inv = body.joints.map(j => new THREE.Matrix4().makeTranslation(-j.a.x, -j.a.y, -j.a.z)); holder.add(rig.root)
    const grab = (out: Float32Array, at: number) => { rig.bones.forEach((b, i) => { b.updateMatrix(); const e = M4.multiplyMatrices(b.matrix, inv[i]).elements, o = at + i * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[o + r * 4 + c] = e[c * 4 + r] }) }
    const cyc = (name: ClipName, speed: number, n: number) => { // เดินจริงให้ครบรอบก้าวพอดี ท่าจึงวนต่อเนื่อง
      let dt = 1 / 60; const go = () => { holder.position.z += speed * dt; rig.update(dt) }; rig.play('', 0); for (let i = 0; i < 90; i++) go(); const p0 = rig.phase; go(); dt = dt / (rig.phase - p0) / n; for (let i = 0; i < n * 2; i++) go()
      const data = new Float32Array(n * J * 12); for (let i = 0; i < n; i++) { go(); grab(data, i * J * 12) } this.bake[name] = { n, dur: n * dt, loop: true, dist: speed * n * dt, data }
    }
    cyc('Walk', .9, 28); cyc('Run', 3.2, 24); holder.position.set(0, 0, 0)
    const still = (name: ClipName, clip: Clip | undefined, dur: number, n: number, loop: boolean) => { const dt = dur / (loop ? n : n - 1), data = new Float32Array(n * J * 12); rig.time = 0; rig.play('', 0); for (let i = 0; i < 40; i++) rig.update(1 / 60); rig.time = 0; if (clip) rig.play(name, .001); for (let i = 0; i < n; i++) { rig.update(i ? dt : 1e-4); grab(data, i * J * 12) } this.bake[name] = { n, dur, loop, dist: 0, data } }
    still('Idle', undefined, Math.PI * 2 / 1.9, 36, true); for (const c of ONCE) { const d = c === 'Death' ? .72 : rig.len(c); still(c, body.clips[c], d, Math.ceil(d * 40), false) }
    // ---------- วัสดุ ----------
    this.tex = new THREE.DataTexture(new Float32Array(J * 3 * N * 4), J * 3, N, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true
    const uB = { value: this.tex }, head = `attribute vec4 aBone, aWt; attribute float aKind; attribute vec3 aFx; uniform highp sampler2D uB; varying vec3 vFx;
      mat4 boneOf(float b){ int x = int(b + .5) * 3; vec4 r0 = texelFetch(uB, ivec2(x, gl_InstanceID), 0), r1 = texelFetch(uB, ivec2(x + 1, gl_InstanceID), 0), r2 = texelFetch(uB, ivec2(x + 2, gl_InstanceID), 0); return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.); }
      mat4 poseOf(){ mat4 m = boneOf(aBone.x) * aWt.x; if (aWt.y > 0.) m += boneOf(aBone.y) * aWt.y; if (aWt.z > 0.) m += boneOf(aBone.z) * aWt.z; if (aWt.w > 0.) m += boneOf(aBone.w) * aWt.w; return m; }`
    const place = 'vFx = aFx; transformed = (PM * vec4(position, 1.)).xyz; if (aKind > .5 && abs(aKind - aFx.z) > .5) transformed = vec3(0.);'
    const m = this.lava.m, base = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      base.call(m, s, r); s.uniforms.uB = uB
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 PM = poseOf(); objectNormal = mat3(PM) * objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + place)
      // สลายเป็นถ่าน: กินเนื้อหายไปเป็นหย่อม ขอบลุกแดง
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFx; float dh(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); } float dn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(dh(i), dh(i+vec3(1,0,0)), f.x), mix(dh(i+vec3(0,1,0)), dh(i+vec3(1,1,0)), f.x), f.y), mix(mix(dh(i+vec3(0,0,1)), dh(i+vec3(1,0,1)), f.x), mix(dh(i+vec3(0,1,1)), dh(i+vec3(1)), f.x), f.y), f.z); }')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vSurf.z < -.5) totalEmissiveRadiance += diffuseColor.rgb * 2.4; totalEmissiveRadiance += vec3(1., .85, .55) * vFx.x; if (vFx.y > 0.) { float q = dn(vRest * 11.) * .7 + dn(vRest * 27.) * .3 - vFx.y * 1.15 + .05; if (q < 0.) discard; totalEmissiveRadiance += vec3(3.2, .7, .12) * smoothstep(.14, 0., q); diffuseColor.rgb *= 1. - vFx.y * .8; }')
    }
    m.userData.rim = true
    const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = s => { s.uniforms.uB = uB; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <begin_vertex>', '#include <begin_vertex>\n mat4 PM = poseOf();' + place) }
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.fx.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFx', this.fx)
    const o = this.mesh = new THREE.InstancedMesh(geo, m, N); o.customDepthMaterial = depth; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N; i++) o.setColorAt(i, new THREE.Color(1, 1, 1)); o.count = 0; o.visible = false
    // จุดยืนแถวทัพหน้าประตูเมือง เรียงจากใกล้ลานน้ำพุออกไป
    const free = (x: number, z: number) => Math.hypot(x, z) < 21.5 && stage.col.circles.every(([a, b, r]) => r < 0 || Math.hypot(a - x, b - z) > r + .7)
    for (let r = 0; r < 13; r++) for (let c = -9; c <= 9; c++) { const x = c * 1.45 + (r % 2) * .7, z = 6.2 + r * 1.3; if (Math.abs(x) < 4.5 + r * .9 && free(x, z)) this.spots.push([x, z]) }
  }
  get left() { return this.reserve + this.alive }
  get alive() { let n = 0; for (const m of this.mobs) if (this.up(m)) n++; return n }
  private up(m: Mob) { return m.st !== 'fly' && m.st !== 'down' }
  warm(v: boolean) { if (v && !this.mobs.length) { this.add(0, 6); this.mesh.visible = true; this.draw(0) } else if (!v) this.clear() }
  clear() { this.kit = HORDE; this.haven = this.held = undefined; this.mobs = []; this.reserve = this.coming = 0; this.gap = -1; this.mesh.count = 0; this.mesh.visible = false }
  /** ตั้งทัพใหม่ทั้งกอง ยืนเรียงแถวรอ */
  muster() {
    this.clear(); this.slain = this.made = 0; this.reserve = HORDE.total; this.feed = 0; this.mesh.visible = true
    for (const [x, z] of this.spots) { if (this.mobs.length >= HORDE.wave) break; this.add(x + (Math.random() - .5) * .4, z + (Math.random() - .5) * .4) }
  }
  /** ซากเมือง: ปีศาจเฝ้าเป็นกลุ่ม ๆ ห่างจากกองไฟ */
  scatter(haven: Haven) {
    this.clear(); this.kit = RUINS; this.haven = haven; this.mesh.visible = true
    for (const [x, z, imps, brutes] of RUINS.posts) for (let i = 0; i < imps + brutes; i++) {
      const a = i / (imps + brutes) * 6.283 + x, m = this.add(x + Math.sin(a) * 1.7, z + Math.cos(a) * 1.7, i >= imps); m.st = 'rest'; m.cool = Math.random() * 4; collide(m.p, m.aim.r, this.stage.col); m.post.copy(m.p); m.yaw = m.face = a
    }
  }
  get roaming() { return !!this.haven }
  private safe(p: THREE.Vector3, pad = 0) { const s = this.haven!; return Math.hypot(p.x - s.x, p.z - s.z) < s.r + pad }
  /** เห็นผู้เล่นแล้ว: ไล่ และปลุกพวกที่อยู่ใกล้ */
  private wake(m: Mob, spread = true) {
    if (m.st !== 'rest' && m.st !== 'back') return
    m.st = 'chase'; m.cool = .5 + Math.random() * .9; m.side = Math.random() < .5 ? 1 : -1; m.leap = 0; impact.flash(new THREE.Vector3(m.p.x, m.size * 1.05, m.p.z), m.size * 1.1, 0xffc04a)
    if (spread) { this.stage.sfx('tell', m.p, .5, m.big ? .5 : 1.1); for (const o of this.mobs) if (o.p.distanceTo(m.p) < 4.5) this.wake(o, false) }
  }
  bars(): FoeBar[] { return this.mobs.filter(m => m.bar > 0).map(m => ({ at: m.p.clone().setY(m.p.y + m.size * 1.22), hp: Math.max(0, m.hp) / m.max, dmg: m.took, big: m.big, fade: Math.min(1, m.bar * 2) })) }
  /** ตัวที่กำลังทยอยขึ้นมาในระลอกนี้ และเวลาพักก่อนระลอกถัดไป (-1 = ยังไม่นับ) */
  private coming = 0; private gap = -1
  private waves(dt: number) {
    if (this.coming > 0) { this.feed -= dt; if (this.feed <= 0 && this.mobs.length < HORDE.cap) { this.feed = .08; this.coming--; this.climb() } return }
    if (!this.reserve || this.alive > HORDE.next) return
    if (this.gap < 0) { this.gap = 1.3; this.stage.sfx('roar', new THREE.Vector3(0, 0, 18), .7, 1.2); this.stage.shake(.3) }
    else if ((this.gap -= dt) <= 0) { this.gap = -1; this.coming = Math.min(HORDE.wave, this.reserve) }
  }
  charge() { for (const m of this.mobs) if (m.st === 'wait') { m.st = 'chase'; m.cool = .3 + Math.random() * 1.6 } }
  taunt() { for (const m of this.mobs) if (Math.random() < .75) m.cheer = .01 + Math.random() * .7 }
  private add(x: number, z: number, huge?: boolean) {
    const i = this.made++, big = huge ?? i % Math.round(HORDE.total / HORDE.brutes) === 7, max = (big ? this.kit.brute : this.kit.imp).hp, size = big ? 2.15 + Math.random() * .25 : 1.12 + Math.random() * .34, p = new THREE.Vector3(x, 0, z), h = this.hero.root.position, n = this.J * 12, tint = big ? new THREE.Color(1.5, .5, .42) : new THREE.Color().setHSL(.72 + Math.random() * .3, .3, .78)
    const m: Mob = { p, v: new THREE.Vector3(), yaw: Math.atan2(h.x - x, h.z - z), face: 0, roll: 0, rollV: 0, hp: max, max, post: p.clone(), bar: 0, took: 0, big, size, st: 'wait', t: 0, cool: Math.random(), side: Math.random() < .5 ? 1 : -1, home: 2 + Math.random() * 3.4, clip: 'Idle', ct: Math.random() * 3, rate: 1, from: new Float32Array(n), blend: 1, blendT: .15, pose: new Float32Array(n), kind: 1 + i % 2, tint, flash: 0, gone: 0, swing: -1, bash: -1, keys: new Set(), cheer: 0, leap: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), aim: { p, r: big ? .75 : .42 } }
    m.face = m.yaw; this.mobs.push(m); if (this.reserve) this.reserve--; return m
  }
  /** กระโดดข้ามขอบเกาะขึ้นมาเสริมทัพ */
  private climb() {
    const h = this.hero.root.position; let a = 0, x = 0, z = 0
    for (let k = 0; k < 12; k++) { a = (Math.random() - .5) * 4.2; x = Math.sin(a) * 19.5; z = Math.cos(a) * 19.5; if (Math.hypot(x - h.x, z - h.z) > 7 && this.stage.col.circles.every(([q, w, r]) => r < 0 || Math.hypot(q - x, w - z) > r + .8)) break }
    const m = this.add(x, z); m.st = 'enter'; m.t = 0; m.leap = .95 + Math.random() * .3; m.b.set(x, 0, z); m.a.set(Math.sin(a) * 28, -5, Math.cos(a) * 28); m.p.copy(m.a); m.yaw = m.face = a + Math.PI; this.play(m, 'Pounce', 0, .75 / m.leap)
  }
  targets(): AimTarget[] { return this.mobs.filter(m => this.up(m) && m.st !== 'enter').map(m => m.aim) }
  nearest(max = 16) { if (!this.hold) this.held = undefined; const keep = this.held; const h = this.hero.root.position; let best: Mob | undefined, d = max; for (const m of this.mobs) { if (!this.up(m)) continue; const q = m.p.distanceTo(h) - (m.big ? 1 : 0); if (q < d) { d = q; best = m } } if (keep && this.up(keep) && keep.p.distanceTo(h) < 24) best = keep; if (this.hold) this.held = best; return best && { pos: best.p, focus: best.p.clone().setY(best.size * .8), hitR: best.aim.r } }
  // ---------- ท่า ----------
  private play(m: Mob, c: ClipName, fade = .15, rate = 1, force = false) { m.rate = rate; if (m.clip === c && !force) return; m.from.set(m.pose); m.blend = 0; m.blendT = Math.max(.001, fade); m.clip = c; m.ct = this.bake[c].loop ? Math.random() * this.bake[c].dur : 0 }
  private sample(m: Mob, dt: number) {
    const b = this.bake[m.clip], S = this.J * 12, out = m.pose; m.ct += dt * m.rate; let f = b.loop ? (m.ct / b.dur % 1) * b.n : Math.min(1, m.ct / b.dur) * (b.n - 1); const i = Math.min(b.n - 1, Math.floor(f)); f -= i; const A = i * S, B = (b.loop ? (i + 1) % b.n : Math.min(b.n - 1, i + 1)) * S, D = b.data
    m.blend = Math.min(1, m.blend + dt / m.blendT); const k = m.blend * m.blend * (3 - 2 * m.blend); if (k < 1) for (let q = 0; q < S; q++) { const v = D[A + q] + (D[B + q] - D[A + q]) * f; out[q] = m.from[q] + (v - m.from[q]) * k } else for (let q = 0; q < S; q++) out[q] = D[A + q] + (D[B + q] - D[A + q]) * f
  }
  // ---------- โดนตี ----------
  /** โจมตีเป็นวง: คืนจำนวนที่โดน · force = แรงเหวี่ยงกระเด็น, key = ชุดการโจมตี (โดนชุดละครั้ง) */
  smite(at: THREE.Vector3, r: number, dmg: number, force: number, key: number) { let n = 0; for (const m of this.mobs) { if (!this.up(m) || m.keys.has(key)) continue; const dx = m.p.x - at.x, dz = m.p.z - at.z, d = Math.hypot(dx, dz); if (d - m.aim.r > r) continue; if (m.keys.size > 60) m.keys.clear(); m.keys.add(key); this.hurt(m, dmg, dx / (d || 1), dz / (d || 1), force * (1.15 - d / r * .4)); n++ } return n }
  private hurt(m: Mob, dmg: number, dx: number, dz: number, force: number) {
    m.hp -= dmg; m.flash = .6; if (this.haven) { this.wake(m); if (m.bar <= 1.9) m.took = 0; m.took += dmg; m.bar = m.hp > 0 ? 3.2 : 1 } if (m.big || Math.random() < .22) impact.flash(new THREE.Vector3(m.p.x, .72 * m.size, m.p.z), m.big ? 2 : 1.3, 0xffd890)
    if (m.hp <= 0) {
      const f = force * (m.big ? .6 : 1); m.st = 'fly'; m.t = 0; m.v.set(dx * f * (.7 + Math.random() * .6), 3.5 + f * (.35 + Math.random() * .4), dz * f * (.7 + Math.random() * .6)); m.rollV = -(3 + Math.random() * 8); m.face = m.yaw = Math.atan2(-dx, -dz); this.play(m, 'Death', .06, .8); this.slain++
      this.hero.hp = Math.min(this.hero.max.hp, this.hero.hp + (this.hero.weapon.leech ?? 0)); this.onSlain(m.p, m.big); if (this.hushT <= 0) { this.hushT = .05; this.stage.sfx('die', m.p, m.big ? .5 : .28, m.big ? 1 : 1.5 + Math.random() * .7) } return
    }
    m.v.set(dx * force * .25, 0, dz * force * .25); if (m.st !== 'enter' && (!m.big || m.st !== 'wind')) { m.st = 'stun'; m.t = 0; this.play(m, 'Hit', .04, m.big ? .7 : 1, true) }
  }
  private melee() {
    const h = this.hero, p = h.root.position; if (!h.swinging && !h.bashing) return; let hit = false
    for (const m of this.mobs) {
      if (!this.up(m) || m.p.y > 1.6) continue; const dx = m.p.x - p.x, dz = m.p.z - p.z, d = Math.hypot(dx, dz), r = m.aim.r
      if (h.bashing) { if (m.bash !== h.bashId && d < r + 1.6) { m.bash = h.bashId; hit = true; this.hurt(m, h.dash.dmg, dx / (d || 1), dz / (d || 1), 9); h.bashHit() } continue }
      if (m.swing === h.swingId || d - r > h.reach) continue; let a = Math.atan2(dx, dz) - h.facing; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > h.arc && d > r + .5) continue
      m.swing = h.swingId; hit = true; this.hurt(m, h.swingDamage, dx / (d || 1), dz / (d || 1), 8)
    }
    if (hit) { this.stage.sfx('block', p, .35, 1.3); this.stage.hit(true) }
  }
  // ---------- ทุกเฟรม ----------
  /** ai = เดินรบ (คัตซีนแค่ขยับท่า) */
  update(dt: number, ai: boolean) {
    if (!this.mesh.visible) return; const h = this.hero, p = h.root.position, L = this.mobs; this.hushT -= dt
    if (ai) {
      this.melee(); this.waves(dt)
      let busy = 0; for (const m of L) if (m.st === 'wind') busy++
      const live = L.filter(m => this.up(m)), rush = this.haven ? RUINS.rush : live.length > 6 ? HORDE.rush : 2
      for (const m of live) { const was = m.st === 'wind'; this.think(m, dt, !h.dead && busy < rush); if (!was && m.st === 'wind') busy++ }
      // ไม่ซ้อนกันเอง และไม่ทับตัวเรา
      for (let i = 0; i < live.length; i++) { const a = live[i]; if (a.st === 'enter') continue; for (let j = i + 1; j < live.length; j++) { const b = live[j]; if (b.st === 'enter') continue; const dx = a.p.x - b.p.x, dz = a.p.z - b.p.z, R = (a.aim.r + b.aim.r) * 1.35, q = dx * dx + dz * dz; if (q >= R * R || q < 1e-6) continue; const d = Math.sqrt(q), k = (R - d) / d * .5, wa = a.big && !b.big ? .3 : b.big && !a.big ? 1.7 : 1; a.p.x += dx * k * wa; a.p.z += dz * k * wa; b.p.x -= dx * k * (2 - wa); b.p.z -= dz * k * (2 - wa) }
        const dx = a.p.x - p.x, dz = a.p.z - p.z, d = Math.hypot(dx, dz) || .01, R = a.aim.r + .5; if (d < R && p.y < 1.5 && a.p.y < 1) { a.p.x = p.x + dx / d * R; a.p.z = p.z + dz / d * R } if (this.haven) { const s = this.haven, hx = a.p.x - s.x, hz = a.p.z - s.z, q = Math.hypot(hx, hz) || .01; if (q < s.r) { a.p.x = s.x + hx / q * s.r; a.p.z = s.z + hz / q * s.r } } collide(a.p, a.aim.r, this.stage.col) }
    }
    for (const m of L) m.bar -= dt
    for (const m of L) if (!this.up(m)) this.fall(m, dt); else if (m.st === 'wait') { m.face = Math.atan2(p.x - m.p.x, p.z - m.p.z); if (m.cheer > 0 && (m.cheer -= dt) <= 0) this.play(m, 'Taunt', .12, .8 + Math.random() * .4, true); else if (m.clip !== 'Taunt' || m.ct > this.bake.Taunt.dur) this.play(m, 'Idle', .25) }
    this.mobs = L.filter(m => m.gone < 1); this.draw(dt)
  }
  private think(m: Mob, dt: number, may: boolean) {
    const h = this.hero, p = h.root.position, dx = p.x - m.p.x, dz = p.z - m.p.z, d = Math.hypot(dx, dz) || .01, S = m.big ? this.kit.brute : this.kit.imp, I = this.kit.imp; m.t += dt; m.cool -= dt; m.flash = Math.max(0, m.flash - dt * 7); m.p.x += m.v.x * dt; m.p.z += m.v.z * dt; m.v.multiplyScalar(Math.pow(.02, dt))
    const walk = (a: number, v: number) => { m.p.x += Math.sin(a) * v * dt; m.p.z += Math.cos(a) * v * dt; const c: ClipName = v > 1.8 ? 'Run' : 'Walk', b = this.bake[c]; this.play(m, c, .18, v / (b.dist / b.dur * m.size)) }
    if (m.st === 'enter') { const k = Math.min(1, m.t / m.leap); m.p.lerpVectors(m.a, m.b, k); m.p.y += Math.sin(k * Math.PI) * 5.5; if (k >= 1) { m.p.y = 0; m.st = 'chase'; m.cool = .4 + Math.random(); impact.dust(m.p, 4, 1.8, .5); if (m.big) { this.stage.shake(.35); this.stage.sfx('thud', m.p) } } return }
    if (m.st === 'wait') return
    if (this.haven) {
      const px = m.post.x - m.p.x, pz = m.post.z - m.p.z, away = Math.hypot(px, pz), seen = !h.dead && p.y < 4 && !this.safe(p, .6)
      if ((m.st === 'rest' || (m.st === 'back' && away < 6)) && seen && d < RUINS.sight) this.wake(m)
      else if (m.st === 'rest') { // เฝ้าจุดเดิม เดินวนบ้างยืนบ้าง
        if (m.cool <= 0) { m.cool = 2.5 + Math.random() * 4; m.leap = Math.random() < .6 ? 1 : 0; m.t = 0; m.side = away > 1.6 ? Math.atan2(px, pz) : Math.random() * 6.283 }
        if (m.leap && m.t < 1.7) { m.face = m.side; walk(m.face, .85) } else this.play(m, 'Idle', .25)
        return
      } else if (m.st === 'back') { m.face = Math.atan2(px, pz); if (away < .7 || m.t > 9) { m.st = 'rest'; m.cool = 1; m.hp = m.max; m.side = 1 } else walk(m.face, S.speed * .7); return }
      else if (m.st === 'chase' && (!seen || away > RUINS.leash)) { m.st = 'back'; m.t = 0; return }
    }
    if (m.st === 'chase') {
      m.face = Math.atan2(dx, dz); const near = S.reach * .85
      if (h.dead) { if (m.clip !== 'Taunt' && Math.random() < dt * .5) this.play(m, 'Taunt'); else if (m.clip !== 'Taunt' || m.ct > this.bake.Taunt.dur) this.play(m, 'Idle', .2) }
      else if (may && m.cool <= 0 && d < near) { m.st = 'wind'; m.t = 0; m.leap = 0; this.play(m, 'Chop', .1, .5 / S.wind, true); this.stage.sfx('tell', m.p, .35, m.big ? .6 : .85); impact.flash(new THREE.Vector3(m.p.x, m.size * .95, m.p.z), m.size, 0xff5a3a) }
      else if (may && !m.big && m.cool <= -.5 && d > 3 && d < 5.4) { m.st = 'wind'; m.t = 0; m.leap = d - 1.1; this.play(m, 'Pounce', .1, .75 / I.leapWind, true); this.stage.sfx('tell', m.p, .35, .85); impact.flash(new THREE.Vector3(m.p.x, m.size * .95, m.p.z), m.size, 0xff5a3a) }
      else { const ring = m.cool <= 0 && may ? near * .9 : m.home + (m.big ? 1 : 0); if (d > ring + .5) walk(m.face, d > 7 ? S.speed * 1.35 : S.speed); else { if (m.cool > .2) m.cool -= dt * .5; walk(m.face + m.side * 1.45, .8) } }
    } else if (m.st === 'wind') {
      const w = m.leap ? I.leapWind : S.wind, k = m.t / w; if (k < .5) m.face = Math.atan2(dx, dz); if (m.leap && k > .5) { const v = m.leap / (w * .5); m.p.x += Math.sin(m.face) * v * dt; m.p.z += Math.cos(m.face) * v * dt; m.p.y = Math.sin(Math.min(1, (k - .5) * 2) * Math.PI) * .8 }
      if (k >= 1) { m.p.y = 0; m.st = 'after'; m.t = 0; this.stage.sfx('swing', m.p, .6, m.big ? .5 : .75); let a = Math.atan2(dx, dz) - m.face; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (m.big) { skillFx.pulse(m.p.clone().add(new THREE.Vector3(Math.sin(m.face) * 1.6, 0, Math.cos(m.face) * 1.6)), 1.8, 0xff4a2a); this.stage.shake(.2) } if (d < S.reach && a < 1 && p.y < 1.6) h.hurt(m.leap ? I.leapDmg : S.dmg, m.p, m.big ? 8 : 5) }
    } else if (m.st === 'after') { if (m.t > (m.big ? 1 : .7)) { m.st = 'chase'; m.cool = .5 + Math.random() * 1.6; m.side *= -1 } }
    else if (m.st === 'stun' && m.t > (m.big ? .35 : this.haven ? .4 : .5)) { m.st = 'chase'; if (this.haven) m.cool = Math.min(m.cool, .15) }
  }
  /** กระเด็นตีลังกา ตกกระแทก แล้วสลายเป็นถ่าน */
  private fall(m: Mob, dt: number) {
    m.t += dt; m.flash = Math.max(0, m.flash - dt * 5)
    if (m.st === 'fly') { m.v.y -= 22 * dt; m.p.addScaledVector(m.v, dt); m.roll += m.rollV * dt; const out = Math.hypot(m.p.x, m.p.z) > 24.5; if (m.p.y <= 0 && !out) { m.p.y = 0; impact.dust(m.p, 3, 1.6, .45); if (m.v.y < -7) { m.v.y *= -.3; m.v.x *= .5; m.v.z *= .5; m.rollV *= .4 } else { m.st = 'down'; m.t = 0; m.roll = 0 } } else if (m.p.y < -14) m.gone = 1 }
    else if (m.t > .3) { m.gone = Math.min(1, (m.t - .3) / .9); if (Math.random() < dt * 14) skillFx.motes(m.p.clone().setY(.3), 1, 0xff6a2a, .8, .5 * m.size, .9, 1.2) }
  }
  private e = new THREE.Euler(0, 0, 0, 'YXZ'); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private t = new THREE.Vector3()
  private draw(dt: number) {
    const D = this.tex.image.data as Float32Array, S = this.J * 12, L = this.mobs, n = Math.min(HORDE.cap, L.length)
    for (let i = 0; i < n; i++) {
      const m = L[i]; this.sample(m, dt); D.set(m.pose, i * S); let d = m.face - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * Math.min(1, 10 * dt)
      // ตีลังการอบกลางตัว ไม่ใช่รอบเท้า
      const c = .5 * m.size; this.q.setFromEuler(this.e.set(m.roll, m.yaw, 0)); this.t.set(0, -c, 0).applyQuaternion(this.q); this.t.y += c; this.t.add(m.p); this.mesh.setMatrixAt(i, M4.compose(this.t, this.q, this.s.setScalar(m.size))); this.mesh.setColorAt(i, m.tint); this.fx.setXYZ(i, m.flash * .7, m.gone, m.kind)
    }
    this.mesh.count = n; this.tex.needsUpdate = this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = this.fx.needsUpdate = true
  }
}
