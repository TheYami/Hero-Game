// อัศวินสไลม์สามธาตุ: ร่างวุ้นสวมเกราะ ไถลไปบนพื้นแทนการเดิน
// เพลิง = ดาบใหญ่ลาวา · น้ำแข็ง = หอกกับโล่ผลึก · อัสนี = ค้อนคู่
import * as THREE from 'three'
import { BOSS, Burst, ELEMENTS, PUDDLE, PUDDLE_GEOS, slimeMat, type Element } from './boss.ts'
import type { Stage } from './foe.ts'
import { LAIR, WOOD_FIRE, type Glade } from './forest.ts'
import { dangerMat, impact, shockMat, skillFx, SwordTrail } from './fx.ts'
import { Hop } from './gait.ts'
import { addRim, starTex } from './look.ts'
import { press } from './nature.ts'
import type { AimTarget, Player } from './player.ts'
import { JellyWave, waveMat } from './slimefx.ts'

export const KNIGHTS: Record<Element, { name: string; hp: number; tint: string }> = {
  fire: { name: 'อัศวินสไลม์เพลิง', hp: 980, tint: 'linear-gradient(90deg, #ff3a1a, #ffb04a)' },
  ice: { name: 'อัศวินสไลม์น้ำแข็ง', hp: 920, tint: 'linear-gradient(90deg, #3a9aff, #c0f4ff)' },
  shock: { name: 'อัศวินสไลม์อัสนี', hp: 860, tint: 'linear-gradient(90deg, #e09a10, #fff07a)' },
}
export const KNIGHT = { /** แต่ละตนที่ล้มไปแล้ว ตนถัดไปแข็งขึ้นเท่านี้ */ grow: .32, exp: 130, scale: 1.65, slash: 18, slam: 26, wave: 18, spin: 14, charge: 26, stab: 13, spike: 20, hammer: 18, quake: 18, bolt: 20, burst: 24, enrage: .5, poise: 170, stagger: 1.5 }
type V3 = [number, number, number]
type Co = Generator<number, void, unknown>
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), C = (k: Element) => ELEMENTS[k].c
const HOT = { fire: { a: { value: ELEMENTS.fire.a }, b: { value: ELEMENTS.fire.b } }, ice: { a: { value: ELEMENTS.ice.a }, b: { value: ELEMENTS.ice.b } }, shock: { a: { value: ELEMENTS.shock.a }, b: { value: ELEMENTS.shock.b } } }

// ---------- เอฟเฟกต์บนพื้นที่ใช้ร่วมกัน ----------
interface Pool { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>; el: Element; r: number; life: number; max: number; t: number }
interface Mark { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number; then?: () => void; w: number; l: number }
interface Crescent { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; dir: THREE.Vector3; t: number; hit: boolean; pool: number }
/** วงเตือน แอ่งธาตุ คลื่นไฟ หนามน้ำแข็ง และสายฟ้า */
export class ElementFx {
  root = new THREE.Group(); burst = new Burst(300); /** ตัวคูณดาเมจของคลื่นไฟ */ mul = 1
  private pools: Pool[] = []; private marks: Mark[] = []; private cuts: Crescent[] = []; private spikes: { m: THREE.Mesh; t: number }[] = []; private bolts: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number }[] = []; private rings: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number; r: number }[] = []; private waves: { w: JellyWave; dmg: number; el: Element }[] = []; private burnT = 0; private t = 0
  /** คลื่นช็อก: เรืองแสงจัดกว่าคลื่นของราชา ให้เด่นบนหญ้าสีเดียวกัน */
  private waveM = Object.assign(waveMat.clone(), { emissiveIntensity: 1.1, opacity: .95 })
  private spikeMat = new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, roughness: .1, clearcoat: 1, flatShading: true, emissive: 0x3aa8ff, emissiveIntensity: .45 }); private spikeGeo: THREE.BufferGeometry; private disc = new THREE.CircleGeometry(1, 64); private quad = new THREE.PlaneGeometry(1, 1, 1, 1); private boltGeo = new THREE.PlaneGeometry(1.6, 16).translate(0, 8, 0); private cutGeo: THREE.BufferGeometry
  constructor(private hero: Player, private stage: Stage) {
    const s = new THREE.ConeGeometry(.34, 2.1, 6).translate(0, .95, 0), p = s.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * .06); s.computeVertexNormals(); this.spikeGeo = s
    this.cutGeo = new THREE.RingGeometry(.9, 2, 40, 1, -.2, Math.PI + .4).rotateX(-Math.PI / 2); this.root.add(this.burst.points)
  }
  clear() { for (const l of [this.pools, this.marks, this.cuts, this.spikes, this.bolts, this.rings]) { for (const x of l) x.m.removeFromParent(); l.length = 0 } for (const w of this.waves) w.w.mesh.removeFromParent(); this.waves = [] }
  /** วงเตือน (l = 0) หรือแนวเตือนยาว l กว้าง w · ครบเวลาแล้วเรียก then */
  mark(at: THREE.Vector3, w: number, dur: number, then?: () => void, l = 0, yaw = 0) {
    const mat = l ? laneMat() : dangerMat(), m = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(l ? this.quad : this.disc, mat); m.rotation.set(-Math.PI / 2, 0, l ? yaw : 0); m.position.set(at.x, .15, at.z); m.scale.set(w, l || w, 1); this.root.add(m)
    const k: Mark = { m, t: 0, dur, then, w, l }; this.marks.push(k); return k
  }
  drop(k: Mark) { const i = this.marks.indexOf(k); if (i >= 0) { k.m.removeFromParent(); k.m.material.dispose(); this.marks.splice(i, 1) } }
  pool(el: Element, at: THREE.Vector3, r = 1.1, life = 6) {
    if (this.pools.length > 34) { const o = this.pools.shift()!; o.m.removeFromParent(); o.m.material.dispose() }
    const c = PUDDLE[el], m = new THREE.Mesh(PUDDLE_GEOS[Math.floor(Math.random() * 3)], new THREE.MeshPhysicalMaterial({ color: c, roughness: el === 'ice' ? .16 : .5, clearcoat: el === 'ice' ? 1 : .2, envMapIntensity: .4, transparent: true, opacity: .82, emissive: c, emissiveIntensity: .1, depthWrite: false }))
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28); m.position.set(at.x, .04 + Math.random() * .012, at.z); m.scale.setScalar(.1); this.root.add(m); this.pools.push({ m, el, r, life, max: life, t: Math.random() * .4 })
  }
  ring(at: THREE.Vector3, r: number, el: Element, dur = .5) { const m = new THREE.Mesh(this.disc, shockMat(C(el).clone())); m.rotation.x = -Math.PI / 2; m.position.set(at.x, .2, at.z); this.root.add(m); this.rings.push({ m, t: 0, dur, r }); impact.dust(at, 12, r * 1.4, .7, 0xd8c8a8, r * .3); this.burst.emit(at.clone().setY(.4), 20, C(el), 6, true) }
  /** คลื่นดาบไฟวิ่งไปข้างหน้า */
  cut(at: THREE.Vector3, yaw: number, speed = 13) { const m = new THREE.Mesh(this.cutGeo, cutMat()); m.position.copy(at).setY(.75); m.rotation.y = yaw + Math.PI; this.root.add(m); this.cuts.push({ m, dir: V(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed), t: 0, hit: false, pool: .1 }) }
  spike(at: THREE.Vector3, dmg: number) { const m = new THREE.Mesh(this.spikeGeo, this.spikeMat); m.position.set(at.x, -2, at.z); m.rotation.y = Math.random() * 6.28; m.castShadow = true; m.scale.setScalar(.9 + Math.random() * .4); this.root.add(m); this.spikes.push({ m, t: 0 }); this.stage.sfx('crown', at, .4, .7); impact.dust(at, 4, 2, .5, 0xd8f0ff); this.burst.emit(at.clone().setY(.6), 8, C('ice'), 5); this.strike(at, .95, dmg, 6) }
  bolt(at: THREE.Vector3, dmg: number, r = 1.7) { const m = new THREE.Mesh(this.boltGeo, boltMat()); m.position.set(at.x, 0, at.z); this.root.add(m); this.bolts.push({ m, t: 0 }); this.stage.sfx('zap', at, 1, .8); this.stage.shake(.25); this.ring(at, r + .5, 'shock', .35); impact.flash(at.clone().setY(.8), 4, 0xfff4a0); if (dmg) this.strike(at, r, dmg, 7) }
  /** สายฟ้าสั้น ๆ ผุดจากแอ่ง */
  private spark(at: THREE.Vector3, r: number) { const m = new THREE.Mesh(this.boltGeo, boltMat()); m.position.set(at.x, 0, at.z); m.scale.set(r * .8, .16, 1); this.root.add(m); this.bolts.push({ m, t: 0 }); const g = new THREE.Mesh(this.disc, shockMat(C('shock').clone())); g.rotation.x = -Math.PI / 2; g.position.set(at.x, .2, at.z); this.root.add(g); this.rings.push({ m: g, t: 0, dur: .3, r: r * 1.15 }) }
  wave(at: THREE.Vector3, dmg: number, el: Element, speed = 8, end = 11) { const w = new JellyWave(at, 1.2, speed, end * 2, C(el), { x: at.x, z: at.z }); w.mesh.material = this.waveM; w.mesh.position.set(at.x, 0, at.z); this.root.add(w.mesh); this.waves.push({ w, dmg, el }) }
  /** โดนเป็นวงบนพื้น */
  strike(at: THREE.Vector3, r: number, dmg: number, knock: number) { const h = this.hero.root.position; if (h.y < 1.1 && Math.hypot(h.x - at.x, h.z - at.z) < r + .3 && this.hero.hurt(dmg, at, knock)) { this.stage.shake(.3); return true } return false }
  warm() { const o = V(); this.mark(o, 1, 9); this.mark(o, 1, 9, undefined, 3); for (const k of ['fire', 'ice', 'shock'] as Element[]) this.pool(k, o); this.ring(o, 1, 'fire', 9); this.cut(o, 0, 0); this.spike(V(9, 0, 9), 0); this.bolt(V(9, 0, 9), 0); this.wave(o, 0, 'shock') }
  update(dt: number, cam: THREE.Vector3) {
    this.t += dt; const h = this.hero, p = h.root.position; this.burst.update(dt); this.burnT -= dt
    for (const k of [...this.marks]) { k.t += dt; const u = k.m.material.uniforms, q = k.t / k.dur; u.uTime.value = this.t; u.uFill.value = Math.min(1, q); u.uLock.value = q > .75 ? 1 : 0; if (!k.l) press.stamp(k.m.position.x, k.m.position.z, k.w * 1.1, .95); else for (let i = 0; i <= k.l / 1.5; i++) { const d = i * 1.5 - k.l / 2, a = k.m.rotation.z; press.stamp(k.m.position.x - Math.sin(a) * d * -1, k.m.position.z + Math.cos(a) * d, k.w * .7, .95) } if (q >= 1) { this.drop(k); k.then?.() } }
    for (const o of [...this.pools]) {
      o.life -= dt; o.t += dt; const g = Math.min(1, (o.max - o.life) * 6), f = Math.min(1, o.life / .8), M = o.m.material, at = o.m.position; o.m.scale.setScalar(o.r * g * (.7 + .3 * f)); M.opacity = .85 * f; press.stamp(at.x, at.z, o.r * 1.25)
      if (o.life <= 0) { o.m.removeFromParent(); M.dispose(); this.pools.splice(this.pools.indexOf(o), 1); continue }
      const on = h.grounded && Math.hypot(p.x - at.x, p.z - at.z) < o.r * .95
      if (o.el === 'fire') { M.emissiveIntensity = .5 + Math.sin(this.t * 9 + at.x) * .3; if (Math.random() < dt * 2.5) this.burst.emit(at.clone().setY(.15), 1, C('fire'), 2.5); if (on && this.burnT <= 0) { this.burnT = .5; if (h.scald(BOSS.burn)) this.stage.sfx('crackle', p, 1) } }
      else if (o.el === 'ice') { if (on) h.slip = .15 }
      else { // ไฟฟ้า: วงเตือนก่อน แล้วสายฟ้าผุดจากแอ่ง
        const c = o.t % 1.8; M.emissiveIntensity = c > 1.2 ? .7 + (Math.sin(this.t * 60) * .5 + .5) * 1.6 : .05; if (c >= 1.2 && c - dt < 1.2 && o.life > .6) this.mark(at, o.r, .6)
        if (c < dt && o.t > 1) { this.burst.emit(at.clone().setY(.2), 16, C('shock'), 7); this.spark(at, o.r); if (on && h.hurt(BOSS.zap, at, 4)) this.stage.sfx('zap', p) } }
    }
    for (const c of [...this.cuts]) { c.t += dt; c.m.position.addScaledVector(c.dir, dt); const u = c.m.material.uniforms; u.uT.value += dt; u.uK.value = Math.min(1, c.t * 8) * Math.min(1, (1.25 - c.t) * 5); const q = c.m.position; press.stamp(q.x, q.z, 1.3, .7); if ((c.pool -= dt) <= 0) { c.pool = .16; this.pool('fire', q, .7, 2.2) } if (!c.hit && p.y < 1.25 && Math.hypot(p.x - q.x, p.z - q.z) < 1.35 && h.hurt(Math.round(KNIGHT.wave * this.mul), q.clone().addScaledVector(c.dir, -.1), 7)) { c.hit = true; this.stage.shake(.25) } if (c.t > 1.25) { c.m.removeFromParent(); c.m.material.dispose(); this.cuts.splice(this.cuts.indexOf(c), 1) } }
    for (const s of [...this.spikes]) { s.t += dt; s.m.position.y = s.t < .1 ? -2 + s.t * 20 : s.t < .75 ? 0 : -(s.t - .75) * 7; if (s.t > 1.1) { s.m.removeFromParent(); this.spikes.splice(this.spikes.indexOf(s), 1) } }
    for (const b of [...this.bolts]) { b.t += dt; b.m.material.uniforms.uK.value = 1 - b.t / .28; b.m.material.uniforms.uT.value = Math.floor(b.t * 24) + b.m.position.x; b.m.rotation.y = Math.atan2(cam.x - b.m.position.x, cam.z - b.m.position.z); if (b.t > .28) { b.m.removeFromParent(); b.m.material.dispose(); this.bolts.splice(this.bolts.indexOf(b), 1) } }
    for (const r of [...this.rings]) { r.t += dt; const k = Math.min(1, r.t / r.dur); r.m.scale.setScalar(.4 + (r.r - .4) * (1 - (1 - k) ** 2)); r.m.material.uniforms.uK.value = k; if (k >= 1) { r.m.removeFromParent(); r.m.material.dispose(); this.rings.splice(this.rings.indexOf(r), 1) } }
    for (const w of [...this.waves]) { this.waveM.emissive.copy(C(w.el)); if (!w.w.tick(dt, this.t) || w.w.r > 11) { w.w.mesh.removeFromParent(); w.w.mesh.geometry.dispose(); this.waves.splice(this.waves.indexOf(w), 1) } else if (w.w.hits(p) && h.hurt(w.dmg, w.w.mesh.position, 6)) this.stage.shake(.25) }
  }
}
const FLAT = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
/** แนวเตือนตรง ๆ ลูกศรวิ่งไปข้างหน้า */
const laneMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uFill: { value: 0 }, uLock: { value: 0 } }, vertexShader: FLAT, fragmentShader: `varying vec2 vU; uniform float uTime, uFill, uLock;
  void main(){ float x = abs(vU.x * 2. - 1.), y = 1. - vU.y, e = smoothstep(.86, .92, x), ar = smoothstep(.35, .5, fract((y + x * .06) * 7. - uTime * 2.6)) * smoothstep(.9, .6, fract((y + x * .06) * 7. - uTime * 2.6)), f = step(y, uFill), bl = uLock * (sin(uTime * 40.) * .5 + .5);
    gl_FragColor = vec4(mix(vec3(.85,.04,.03), vec3(1.,.3,.1), bl * .7) * (1. + e * .5), (max(e * .9, .16 + f * .26 + ar * .2 + bl * .15)) * smoothstep(0., .06, y) * smoothstep(1., .9, y)); }` })
const cutMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vL; uniform float uK, uT; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
  void main(){ float r = length(vL.xz), a = atan(vL.z, vL.x), k = (r - .9) / 1.1, w = smoothstep(-.1, .7, -sin(a) + .3); float f = n(vec2(a * 5., r * 4. + uT * 9.)); vec3 c = mix(vec3(1.4, .16, .02), vec3(2., 1.1, .3), smoothstep(.55, .95, k)); gl_FragColor = vec4(c * smoothstep(0., .8, k) * (.5 + f) * w * uK, 1.); }` })
const boltMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 }, uT: { value: 0 } }, vertexShader: FLAT, fragmentShader: `varying vec2 vU; uniform float uK, uT; float h(float x){ return fract(sin(x * 91.7 + uT * 7.3) * 43758.5); } float z(float y, float s){ float i = floor(y * s), f = fract(y * s); return mix(h(i + s), h(i + 1. + s), f) - .5; }
  void main(){ float y = vU.y, x = vU.x - .5 - (z(y, 9.) * .5 + z(y, 23.) * .2) * min(1., y * 5.); float d = abs(x), c = smoothstep(.05, .0, d) * 2.4 + smoothstep(.22, 0., d) * .7; float b = abs(vU.x - .5 - z(y + .37, 7.) * .9); c += smoothstep(.03, 0., b) * .7 * step(.3, y); gl_FragColor = vec4(mix(vec3(1., .75, .15), vec3(1.), smoothstep(.6, 1.6, c)) * c * max(uK, 0.), 1.); }` })

// ---------- ร่าง ----------
const lathe = (pts: V3[] | [number, number][], a0 = 0, a = Math.PI * 2, n = 40) => { const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))); return new THREE.LatheGeometry(c.getPoints(28), n, a0, a) }
const STYLE = {
  fire: { plate: 0x3a2c34, trim: 0xe08a34, rough: .42, crest: 0xff6a1a }, ice: { plate: 0x8fb4d4, trim: 0xf0f8ff, rough: .26, crest: 0x7cc8f0 }, shock: { plate: 0x4c3c78, trim: 0xffc83a, rough: .34, crest: 0xffe04a },
}
/** ท่าทาง ณ จังหวะหนึ่ง: ลำตัว มือ และทิศอาวุธ (อิงลำตัว) */
interface Pose { lean: V3; R: V3; b: V3; L: V3; lb: V3; sq: number; y: number }
const REST: Record<Element, Pose> = {
  fire: { lean: [.06, -.25, 0], R: [-.5, .78, .42], b: [-.35, .75, .55], L: [-.3, .7, .5], lb: [0, 1, 0], sq: 1, y: 0 },
  ice: { lean: [.05, -.35, 0], R: [-.62, .86, .12], b: [.05, .35, 1], L: [.44, .86, .5], lb: [0, 0, 1], sq: 1, y: 0 },
  shock: { lean: [.1, 0, 0], R: [-.66, .72, .3], b: [-.35, .7, .6], L: [.66, .72, .3], lb: [.35, .7, .6], sq: 1, y: 0 },
}
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const arc = (a: V3, b: V3, k: number): V3 => { const p = V(...a).normalize(), q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(p, V(...b).normalize()), k); return p.applyQuaternion(q).toArray() as V3 }
const EASE = { in: (k: number) => k * k * k, out: (k: number) => 1 - (1 - k) ** 3, io: (k: number) => k * k * (3 - 2 * k) }

/** แขนวุ้น: ท่ออ่อนโค้งจากไหล่ถึงมือ */
class Arm {
  mesh: THREE.Mesh; private N = 10; private S = 10
  constructor(mat: THREE.Material) { const g = new THREE.BufferGeometry(), idx: number[] = [], n = (this.N + 1) * (this.S + 1) * 3; for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n), 3)); for (let i = 0; i < this.N; i++) for (let j = 0; j < this.S; j++) { const a = i * (this.S + 1) + j, b = a + this.S + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) } g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true }
  pose(a: THREE.Vector3, b: THREE.Vector3, side: number) {
    const m = a.clone().lerp(b, .5).add(V(side * .16, -.16, -.12)), c = new THREE.QuadraticBezierCurve3(a, m, b), P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, Q = this.mesh.geometry.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i <= this.N; i++) { const k = i / this.N, p = c.getPoint(k), d = c.getTangent(k), x = V().crossVectors(d, UP).normalize(), y = V().crossVectors(x, d), r = .135 + Math.sin(k * Math.PI) * .03 - k * .03; for (let j = 0; j <= this.S; j++) { const t = j / this.S * 6.2832, n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, -Math.sin(t)), q = i * (this.S + 1) + j; P.setXYZ(q, p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); Q.setXYZ(q, n.x, n.y, n.z) } }
    P.needsUpdate = Q.needsUpdate = true
  }
}
function forge(k: Element) {
  const st = STYLE[k], jelly = slimeMat(1, 1.1, HOT[k]); jelly.u.uRage.value = 1
  const plate = new THREE.MeshStandardMaterial({ color: st.plate, metalness: .85, roughness: st.rough, envMapIntensity: 1.4, side: THREE.DoubleSide }), trim = new THREE.MeshStandardMaterial({ color: st.trim, metalness: 1, roughness: .25, envMapIntensity: 1.5, side: THREE.DoubleSide }), glow = new THREE.MeshBasicMaterial({ color: C(k).clone().lerp(new THREE.Color(1, 1, 1), .22).multiplyScalar(1.7) }), dark = new THREE.MeshBasicMaterial({ color: 0x08060c }), crest = new THREE.MeshPhysicalMaterial({ color: st.crest, roughness: .15, clearcoat: 1, flatShading: k !== 'fire', emissive: st.crest, emissiveIntensity: k === 'ice' ? .12 : .75 })
  addRim(plate, 0xbfd8ff, 3, .5); addRim(trim, 0xffffff, 3, .3)
  const root = new THREE.Group(), body = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(), solid: THREE.Object3D[] = []; root.add(body); body.add(torso); const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o }
  // วุ้น: ฐานเหมือนชายกระโปรงแผ่บนพื้น คอดเอว อกกลม
  const skirt = lathe([[0, .0], [.86, .02], [.9, .09], [.74, .22], [.6, .42], [.47, .62], [.36, .74]], 0, Math.PI * 2, 48), sp = skirt.attributes.position; for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getZ(i), sp.getX(i)), r = Math.hypot(sp.getX(i), sp.getZ(i)), w = 1 + Math.sin(a * 6 + 1) * .07 * THREE.MathUtils.smoothstep(r, .35, .8); sp.setX(i, sp.getX(i) * w); sp.setZ(i, sp.getZ(i) * w) } skirt.computeVertexNormals(); const base = add(body, skirt, jelly.m)
  torso.position.y = .7; const T = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => add(torso, g, m, x, y - .7, z)
  T(lathe([[.34, .66], [.4, .82], [.44, 1], [.36, 1.18], [.17, 1.28], [.13, 1.4]]), jelly.m)
  // เกราะอก: เปิดด้านหลังให้เห็นวุ้น ขอบทองสองเส้น
  const chest = lathe([[.4, .8], [.49, .92], [.52, 1.04], [.45, 1.18], [.3, 1.26]], -1.95, 3.9); solid.push(T(chest, plate))
  for (const [r, y] of [[.405, .8], [.305, 1.262]]) { const t = T(new THREE.TorusGeometry(r, .026, 8, 40, 3.9), trim, 0, y); t.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.95); solid.push(t) }
  // ตรามงกุฎบนอก
  const cr = new THREE.Shape(); cr.moveTo(-.13, -.07); cr.lineTo(-.16, .1); cr.lineTo(-.07, .03); cr.lineTo(0, .14); cr.lineTo(.07, .03); cr.lineTo(.16, .1); cr.lineTo(.13, -.07); const em = T(new THREE.ExtrudeGeometry(cr, { depth: .03, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 2 }), trim, 0, 1.0, .505); em.rotation.x = -.05; solid.push(em); T(new THREE.OctahedronGeometry(.045), glow, 0, 1.02, .56)
  // แผ่นเกราะรอบเอว
  for (let i = 0; i < 6; i++) { const a = -1.75 + i * .7, g = lathe([[.4, 0], [.5, -.16], [.57, -.36], [.55, -.4]], a - .3, .6, 10), t = T(g, i % 2 ? plate : plate, 0, .83); solid.push(t); const e = T(new THREE.TorusGeometry(.565, .02, 6, 12, .6), trim, 0, .45); e.rotation.set(Math.PI / 2, 0, Math.PI / 2 - a - .3); solid.push(e) }
  // หมวก: ทรงถัง ช่องตาเรือง ยอดตามธาตุ
  torso.add(head); head.position.y = .74; const H = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = add(head, g, m, x, y, z); solid.push(o); return o }
  H(lathe([[.24, -.12], [.31, -.04], [.335, .12], [.325, .3], [.25, .46], [.1, .54], [0, .555]]), plate); const slit = H(new THREE.CylinderGeometry(.342, .342, .1, 30, 1, true, -.95, 1.9), dark, 0, .17); slit.renderOrder = 1
  for (const s of [-1, 1]) { const e = H(new THREE.SphereGeometry(.05, 14, 10), glow, s * .125, .17, .322); e.scale.set(1.35, .72, .4); e.rotation.y = s * .38; e.rotation.z = s * .22 }
  const brow = H(new THREE.TorusGeometry(.342, .024, 8, 30, 2.1), trim, 0, .235); brow.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.05); H(new THREE.BoxGeometry(.05, .3, .04), trim, 0, -.0, .335)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) H(new THREE.SphereGeometry(.014, 6, 5), dark, s * (.09 + (i % 2) * .06), .03 - Math.floor(i / 2) * .055, .325)
  if (k === 'fire') for (let i = 0; i < 6; i++) { const z = .2 - i * .13, h = .5 - Math.abs(i - 2) * .06, g = new THREE.ConeGeometry(.095, h, 10).translate(0, h / 2, 0); g.rotateX(-.35 - i * .22); H(g, crest, 0, .5 - Math.max(0, i - 2) * .07, z) }
  else if (k === 'ice') for (let i = 0; i < 7; i++) { const a = (i - 3) * .36, h = i === 3 ? .58 : .42 - Math.abs(i - 3) * .06, g = new THREE.CylinderGeometry(.0, .062, h, 5).translate(0, h / 2, 0); g.rotateZ(-a); H(g, crest, Math.sin(a) * .28, .3 + Math.cos(a) * .18, .06) }
  else for (const s of [-1, 1]) { const z = new THREE.Shape(); z.moveTo(0, 0); z.lineTo(.26, .2); z.lineTo(.16, .24); z.lineTo(.5, .62); z.lineTo(.2, .36); z.lineTo(.28, .32); z.lineTo(-.02, .16); const h = H(new THREE.ExtrudeGeometry(z, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1 }).translate(0, 0, -.025), crest, s * .24, .3); if (s < 0) h.rotation.y = Math.PI }
  // เกราะไหล่ซ้อนสองชั้น
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const g = new THREE.SphereGeometry(.27 - i * .03, 24, 12, 0, 6.283, 0, 1.5).scale(1.1, .8, 1.05), o = T(g, plate, s * (.5 + i * .1), 1.13 - i * .13, 0); o.rotation.z = -s * (.35 + i * .3); solid.push(o); const t = T(new THREE.TorusGeometry(.27 - i * .03, .022, 8, 30).rotateX(Math.PI / 2).scale(1.1, 1, 1.05), trim, s * (.5 + i * .1), 1.13 - i * .13, 0); t.rotation.z = -s * (.35 + i * .3); solid.push(t) }
  if (k !== 'ice') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const g = new THREE.ConeGeometry(.05, .24 - i * .04, 8).translate(0, .12, 0); g.rotateZ(-s * (.3 + i * .45)); solid.push(T(g, trim, s * (.52 + i * .09), 1.33 - i * .05, 0)) }
  // มือเกราะ
  const arms = [new Arm(jelly.m), new Arm(jelly.m)], hands = [-1, 1].map(() => { const h = new THREE.Group(); torso.add(h); const f = add(h, new THREE.SphereGeometry(.13, 16, 12).scale(1, .95, 1.1), plate), c = add(h, new THREE.CylinderGeometry(.12, .16, .16, 14, 1, true), trim, 0, -.02, 0); c.rotation.x = Math.PI / 2; c.position.z = -.1; solid.push(f); return h }); torso.add(arms[0].mesh, arms[1].mesh)
  // อาวุธ: ชี้ +y ความกว้างอยู่แกน x
  const wield = (h: THREE.Group, len: number, make: (g: THREE.Group) => void) => { const g = new THREE.Group(); make(g); h.add(g); g.traverse(o => { o.castShadow = true }); return { g, len, on: h, edge: V(1, 0, 0), dir: V(0, 1, 0) } }
  const arms2: ReturnType<typeof wield>[] = []
  if (k === 'fire') arms2.push(wield(hands[0], 1.75, g => {
    const s = new THREE.Shape(); s.moveTo(-.1, .16); s.lineTo(-.17, .5); s.lineTo(-.15, 1.1); s.lineTo(-.23, 1.42); s.lineTo(-.02, 1.82); s.lineTo(.2, 1.48); s.lineTo(.16, 1.05); s.lineTo(.18, .5); s.lineTo(.1, .16)
    const lava = new THREE.MeshStandardMaterial({ color: 0x2a1c20, metalness: .5, roughness: .5 }), u = jelly.u.uTime; lava.userData.rim = true; lava.onBeforeCompile = q => { q.uniforms.uT = u; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; uniform float uT; float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat cr = abs(hn(vB.xy * vec2(9., 5.) + 3.) - .5) + abs(hn(vB.xy * vec2(21., 14.)) - .5) * .4; totalEmissiveRadiance += vec3(2.6, .55, .06) * smoothstep(.16, .0, cr) * (.75 + .25 * sin(uT * 3. + vB.y * 5.)) + vec3(1.6, .3, .03) * smoothstep(.09, .19, abs(vB.x));') }
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .03, bevelSize: .04, bevelOffset: -.04, bevelSegments: 1 }).translate(0, 0, -.025), lava)); const bar = new THREE.Mesh(new THREE.BoxGeometry(.62, .09, .13), trim); bar.position.y = .14; const grip = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, .62, 10), dark); grip.position.y = -.14; const pom = new THREE.Mesh(new THREE.OctahedronGeometry(.08), glow); pom.position.y = -.48; g.add(bar, grip, pom)
  }))
  else if (k === 'ice') {
    arms2.push(wield(hands[0], 2.05, g => { const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, 1.1, 10), trim); shaft.position.y = -.2; const guard = new THREE.Mesh(lathe([[.05, .3], [.2, .24], [.24, .3], [.07, .46]]), plate), tip = new THREE.Mesh(new THREE.CylinderGeometry(.0, .12, 1.7, 7), crest); tip.position.y = 1.2; const sp = new THREE.Mesh(new THREE.TorusGeometry(.1, .02, 6, 20), trim); sp.position.y = .5; sp.rotation.x = Math.PI / 2; g.add(shaft, guard, tip, sp) }))
    const sh = new THREE.Shape(); sh.moveTo(0, .52); sh.quadraticCurveTo(.4, .48, .42, .3); sh.quadraticCurveTo(.42, -.25, 0, -.62); sh.quadraticCurveTo(-.42, -.25, -.42, .3); sh.quadraticCurveTo(-.4, .48, 0, .52); const S = new THREE.Group(), pane = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }), crest), rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sh.getPoints(24).map(p => V(p.x * 1.06, p.y * 1.06, .04)), true), 60, .035, 8, true), trim), boss = new THREE.Mesh(new THREE.OctahedronGeometry(.13).scale(1, 1.4, .6), glow); boss.position.z = .12; S.add(pane, rim, boss); S.position.z = .14; S.traverse(o => { o.castShadow = true }); hands[1].add(S)
  } else for (const i of [0, 1]) arms2.push(wield(hands[i], 1.15, g => { const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, 1.25, 10), trim); shaft.position.y = .35; const hd = new THREE.Mesh(new THREE.BoxGeometry(.52, .3, .3, 1, 1, 1), plate), cap = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.19, .15, .1, 8).rotateZ(Math.PI / 2 * -s), trim); m.position.set(s * .3, .98, 0); return m }), core = new THREE.Mesh(new THREE.OctahedronGeometry(.13), glow); hd.position.y = .98; core.position.set(0, .98, .14); const c2 = core.clone(); c2.position.z = -.14; g.add(shaft, hd, ...cap, core, c2) }))
  root.scale.setScalar(KNIGHT.scale); return { root, body, base, torso, head, hands, arms, weapons: arms2, jelly, solid, glow }
}

// ---------- สมอง ----------
export class SlimeKnight {
  body: ReturnType<typeof forge>; hp: number; maxHp: number; active = false; dead = false; rage = 0; name: string; tint: string; pos: THREE.Vector3
  onDefeat: (at: THREE.Vector3) => void = () => {}
  /** ตัวเป็นวุ้น ไม่มีขา: เคลื่อนที่ด้วยการกระโดด เพลิงหนัก น้ำแข็งถี่ สายฟ้าซิกแซก */ private hop: Hop; private zig = 0
  private pose: Pose; private yaw = 0; private y = 0; private flash = 0; private co?: Co; private wait = 0; private dt = 0; private t = Math.random() * 9; private trails: SwordTrail[]; private slash = false; private lastSwing = -1; private lastBash = -1; private keys = new Set<number>(); private poise = 0; private last = ''; private prev: THREE.Vector3[][] = []; private spin = 0; private shade: THREE.Mesh; private glint: THREE.Sprite; private glintT = 0; private shards: { o: THREE.Object3D; v: THREE.Vector3; r: THREE.Vector3; t: number }[] = []; private fade = 1; private lane?: Mark; private dragged = V()
  readonly aim: AimTarget; private hidden = false; private slide = 0; private home: Glade
  constructor(readonly k: Element, private hero: Player, private stage: Stage, private fx: ElementFx, private world: THREE.Object3D) {
    const I = KNIGHTS[k]; this.home = LAIR[k]; this.name = I.name; this.tint = I.tint; this.hp = this.maxHp = I.hp; this.body = forge(k); this.pos = this.body.root.position; this.pose = structuredClone(REST[k]); this.aim = { p: this.pos, r: .95 }
    this.hop = k === 'fire' ? new Hop(.62, .8, .34) : k === 'ice' ? new Hop(.46, .42, .3) : new Hop(.36, .55, .26); this.hop.onLand = () => { impact.dust(this.pos, 6, 2, .4, STYLE[k].crest); this.fx.burst.emit(this.pos.clone().setY(.15), 5, C(k), 3); this.stage.sfx('plop', this.pos, k === 'fire' ? .55 : .35, k === 'fire' ? .7 : k === 'ice' ? 1 : 1.3) }
    this.trails = this.body.weapons.map(() => new SwordTrail()); this.shade = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xfff6c8, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); this.glint.renderOrder = 10; this.glint.visible = false
    world.add(this.body.root, this.shade, this.glint, ...this.trails.map(t => t.mesh)); this.reset()
  }
  get hitR() { return .95 } get focus() { return V(this.pos.x, this.y + 1.7, this.pos.z) }
  /** กลับไปยืนกลางลาน เลือดเต็ม */
  /** ปรับความแข็งตามจำนวนอัศวินที่ล้มไปแล้ว */
  harden(n: number) { this.maxHp = Math.round(KNIGHTS[this.k].hp * (1 + n * KNIGHT.grow)); this.force_ = 1 + n * .12; if (!this.active) this.hp = this.maxHp } private force_ = 1
  reset() { this.hop.stop(); this.rising = 0; this.hp = this.maxHp; this.active = false; this.co = undefined; this.rage = 0; this.poise = 0; this.y = 0; this.spin = 0; this.slash = false; this.hidden = false; this.fade = 1; if (this.lane) { this.fx.drop(this.lane); this.lane = undefined } this.pose = structuredClone(REST[this.k]); this.pos.set(this.home.x, 0, this.home.z); this.yaw = Math.atan2(WOOD_FIRE.x - this.home.x, WOOD_FIRE.z - this.home.z); this.body.root.visible = this.shade.visible = !this.dead; this.glint.visible = false; for (const t of this.trails) t.mesh.visible = false }
  /** ซ่อนชั่วคราวในฉากเล่าเรื่อง (update รอบถัดไปจะแสดงเอง) */
  vanish() { this.body.root.visible = this.shade.visible = false }
  warm(v: boolean) { for (const t of this.trails) t.mesh.visible = v; this.glint.visible = v }
  targets(): AimTarget[] { return !this.dead && !this.sealed && this.up && this.hp > 0 && !this.hidden && this.y < 1.4 ? [this.aim] : [] }
  smite(at: THREE.Vector3, r: number, dmg: number, key: number) { if (!this.targets().length || this.keys.has(key) || Math.hypot(at.x - this.pos.x, at.z - this.pos.z) - this.hitR > r) return 0; this.keys.add(key); this.damage(dmg); return 1 }

  /** ยังอยู่ใต้ผนึก ต้องแก้ปริศนาก่อน */ sealed = false; private rising = 0; private walk = 0
  /** ผนึกแตก: ผุดขึ้นมาจากแอ่งเมือกกลางลาน */
  emerge() { this.sealed = false; this.reset(); this.rising = 2.4; this.fade = .02; this.yaw = this.toHero() }
  get up() { return this.rising <= 0 }
  update(dt: number) {
    this.dt = dt; this.t += dt; const h = this.hero, hp = h.root.position, d = this.dist(); this.tickShards(dt)
    if (this.dead) return
    if (this.sealed) { this.vanish(); return }
    if (this.rising > 0) {
      const a = this.rising; this.rising -= dt; const k = 1 - Math.max(0, this.rising) / 2.4; if (Math.floor(a * 5) !== Math.floor(this.rising * 5) && k < .7) { this.fx.pool(this.k, this.pos.clone().add(V((Math.random() - .5) * 2.4 * k, 0, (Math.random() - .5) * 2.4 * k)), .9 + k * 1.2, 3); this.fx.burst.emit(this.pos.clone().setY(.3), 12, C(this.k), 6); this.stage.sfx('gloop', this.pos, .8, 1 - k * .4) }
      const s = THREE.MathUtils.smoothstep(k, .3, .72); this.fade = Math.max(.02, s); this.pose = structuredClone(REST[this.k]); this.pose.sq = 1 + Math.sin(k * 30) * .16 * (1 - k); if (a > .62 && this.rising <= .62) { this.pose.sq = 1.3; this.fx.ring(this.pos, 6, this.k, .6); this.stage.shake(.5); this.stage.sfx('roar', this.pos, .9, 1.2) }
      if (this.rising <= 0) { this.fade = 1; this.pose = structuredClone(REST[this.k]) }
    } else if (!this.active && this.hp > 0 && d < 40) {
      // ยังไม่เห็นเรา: เดินวนเฝ้าลาน หยุดมองเป็นระยะ
      this.walk += dt; if (this.walk % 9 < 6.4) { const a = Math.atan2(this.pos.x - this.home.x, this.pos.z - this.home.z), R = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z), to = a + Math.PI / 2 + (R - 5.5) * .35; let q = to - this.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); this.yaw += q * Math.min(1, 2.5 * dt); this.stride(1.7) } else this.yaw += Math.sin(this.walk * 2.4) * dt * .9
    }
    this.body.root.visible = !this.hidden && Math.hypot(hp.x - this.home.x, hp.z - this.home.z) < 72; if (!this.body.root.visible && !this.active) { this.shade.visible = false; return }
    if (!this.active && this.rising <= 0 && this.hp > 0 && !h.dead && d < 9.5) { this.active = true; this.co = this.brain(); this.wait = 0 }
    if (this.active && (Math.hypot(hp.x - this.home.x, hp.z - this.home.z) > this.home.r + 9) && this.hp > 0) { this.reset(); return } // หนีออกจากลาน: กลับไปเฝ้าที่เดิม
    if (this.co) { this.wait -= dt; while (this.co && this.wait <= 0) { const r = this.co.next(); if (r.done) { this.co = undefined; break } if (r.value <= 0) { this.wait = 0; break } this.wait = r.value } }
    this.checkHits(); this.clamp(); this.draw(dt)
    // กันเดินทะลุ
    if (!this.hidden && this.y < 1.4 && this.hp > 0) { const dx = hp.x - this.pos.x, dz = hp.z - this.pos.z, q = Math.hypot(dx, dz) || .01, R = this.hitR + .3; if (q < R && hp.y < 3) { hp.x = this.pos.x + dx / q * R; hp.z = this.pos.z + dz / q * R } }
  }
  private draw(dt: number) {
    const B = this.body, P = this.pose, br = Math.sin(this.t * 2.6) * .018, hurt = Math.max(0, this.flash), mv = Math.hypot(this.pos.x - this.dragged.x, this.pos.z - this.dragged.z) / Math.max(dt, 1e-4); this.dragged.copy(this.pos); this.slide += (Math.min(1, mv / 9) * .6 - this.slide) * Math.min(1, 8 * dt)
    this.flash = Math.max(0, this.flash - dt * 6); B.jelly.u.uTime.value = this.t; B.jelly.u.uFlash.value = hurt * .5
    let a = this.yaw + this.spin - B.root.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); B.root.rotation.y = this.spin ? this.yaw + this.spin : B.root.rotation.y + a * Math.min(1, 16 * dt); this.pos.y = this.y
    const H = this.hop; H.tick(dt); B.body.position.y = H.y / KNIGHT.scale; const sq = P.sq * (1 + br) * H.sq, w = 1 / Math.sqrt(sq); B.body.scale.set(w * this.fade, sq * this.fade, w * this.fade); B.base.scale.set(1 + Math.sin(this.t * 5) * .02, 1, 1 + this.slide * .3); B.base.position.z = -this.slide * .16
    B.torso.rotation.set(P.lean[0] + this.slide * .12 + H.lean, P.lean[1], P.lean[2] + (this.k === 'ice' ? (H.count % 2 ? 1 : -1) * Math.min(.16, H.y * .5) : this.k === 'shock' ? -this.zig * Math.min(.3, H.y) : 0), 'YXZ'); B.torso.position.y = .7 + br * 1.4; B.head.rotation.set(-P.lean[0] * .6, -P.lean[1] * .7, Math.sin(this.t * 1.7) * .03)
    const sway = (i: number) => Math.sin(this.t * 2.6 + i) * .02, at = [V(...P.R), V(...P.L)]
    const main = B.weapons[0]; at.forEach((p, i) => { p.y += sway(i) - .7 - H.v * .028; B.hands[i].position.copy(p) }); if (this.k === 'fire') { const g = V(...P.b).normalize(); B.hands[1].position.copy(at[0]).addScaledVector(g, -.32) } // จับดาบสองมือ
    ;[-1, 1].forEach((s, i) => B.arms[i].pose(V(s * .44, .42, 0), B.hands[i].position.clone(), s))
    B.weapons.forEach((W, i) => { const dir = V(...(i ? P.lb : P.b)).normalize(), v = dir.clone().sub(W.dir), sp = v.length() / Math.max(dt, 1e-4); if (sp > 3) W.edge.lerp(v.normalize(), Math.min(1, 12 * dt)); W.dir.copy(dir); const x = W.edge.clone().addScaledVector(dir, -W.edge.dot(dir)); if (x.lengthSq() < .01) x.set(1, 0, .01).addScaledVector(dir, -dir.x); x.normalize(); W.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, dir, V().crossVectors(x, dir))) })
    if (this.k === 'ice') B.hands[1].quaternion.setFromUnitVectors(V(0, 0, 1), V(...P.lb).normalize())
    B.root.updateMatrixWorld(true)
    B.weapons.forEach((W, i) => { const a = W.g.localToWorld(V(0, W.len * .25, 0)), b = W.g.localToWorld(V(0, W.len, 0)); this.trails[i].update(dt, a, b, this.slash, C(this.k)); this.prev[i] = [a, b] })
    this.shade.visible = !this.hidden; this.shade.position.set(this.pos.x, .04, this.pos.z); this.shade.scale.setScalar(1.45 * this.fade / (1 + (this.y + H.y) * .12)); if (this.y + H.y < 1) press.stamp(this.pos.x, this.pos.z, 1.7)
    if (this.glintT > 0) { this.glintT -= dt; const k = 1 - this.glintT / .4; this.glint.visible = this.glintT > 0; this.glint.position.copy(this.focus).setY(this.y + 3.7); this.glint.scale.setScalar(Math.sin(Math.min(k * 1.6, 1) * Math.PI / 2) * 3 * (1 - Math.max(0, k - .6) / .4)); this.glint.material.rotation = k * 1.2 }
    if (this.active && Math.random() < dt * (this.rage ? 14 : 5)) skillFx.motes(this.pos.clone().add(V((Math.random() - .5) * 1.4, .4 + Math.random() * 2, (Math.random() - .5) * 1.4)), 1, C(this.k), .5, .1, .9, 1)
    void main
  }

  // ---------- โดนตี ----------
  private checkHits() {
    const h = this.hero, p = h.root.position, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz); if (!this.targets().length) return
    if (h.bashing) { if (h.bashId !== this.lastBash && d < this.hitR + 1) { this.lastBash = h.bashId; if (h.dash.stagger) this.poise += 90; this.damage(h.dash.dmg); this.stage.sfx('bash', this.pos); h.bashHit(); this.stage.hit() } return }
    if (!h.swinging || h.swingId === this.lastSwing || d - this.hitR > h.reach) return
    let a = Math.atan2(dx, dz) - h.facing; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (a > h.arc && d > this.hitR + .4) return
    this.lastSwing = h.swingId; this.damage(h.swingDamage); this.stage.hit()
  }
  private damage(n: number) {
    if (this.hp <= 0) return; if (!this.active) { this.active = true; this.co = this.brain(); this.wait = 0 }
    this.hp = Math.max(0, this.hp - n); this.flash = 1; this.poise += n; this.stage.sfx('squish', this.pos); this.stage.sfx('block', this.pos, .3, .8)
    const d = this.hero.root.position.clone().sub(this.pos).setY(0).normalize().multiplyScalar(this.hitR), at = this.pos.clone().add(d).setY(this.y + 1.4); impact.flash(at, n >= 70 ? 3.4 : 2.3, 0xfff4d0); this.fx.burst.emit(at, 12, C(this.k), 5)
    if (this.hp <= 0) { this.co = this.death(); this.wait = 0 } else if (this.poise >= KNIGHT.poise && this.y < .1) { this.poise = 0; this.cancel(); this.co = this.staggered(); this.wait = 0 }
  }
  private cancel() { this.slash = false; this.spin = 0; this.y = 0; this.glintT = 0; this.hidden = false; this.fade = 1; if (this.lane) { this.fx.drop(this.lane); this.lane = undefined } }

  // ---------- เครื่องมือ ----------
  private dist() { const h = this.hero.root.position; return Math.hypot(h.x - this.pos.x, h.z - this.pos.z) }
  private toHero() { const h = this.hero.root.position; return Math.atan2(h.x - this.pos.x, h.z - this.pos.z) }
  private get fwd() { return V(Math.sin(this.yaw), 0, Math.cos(this.yaw)) }
  private turn(rate: number) { let d = this.toHero() - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, rate * this.dt) }
  private go(v: number) { this.pos.addScaledVector(this.fwd, v * this.dt) }
  /** ก้าวแบบวุ้น: ไปข้างหน้าเฉพาะตอนลอย */
  private stride(v: number) { const k = this.hop.go(); this.go(v * k); if (this.k === 'shock' && k) { this.zig = this.hop.count % 2 ? 1 : -1; const f = this.fwd; this.pos.x += f.z * this.zig * v * k * .55 * this.dt; this.pos.z -= f.x * this.zig * v * k * .55 * this.dt } }
  private inHome(p: THREE.Vector3, pad = 1.2) { const dx = p.x - this.home.x, dz = p.z - this.home.z, d = Math.hypot(dx, dz), L = this.home.r - pad; if (d > L) { p.x = this.home.x + dx / d * L; p.z = this.home.z + dz / d * L } return p }
  private clamp() { this.inHome(this.pos) }
  private get pace() { return this.rage ? 1.22 : 1 }
  private hurt(dmg: number, knock: number, from = this.pos) { if (this.hero.hurt(Math.round(dmg * this.force_ * (this.rage ? 1.15 : 1)), from, knock)) this.stage.shake(.28) }
  private cue() { this.glintT = .4; this.stage.sfx('tell', this.pos) }
  private *over(dur: number, fn: (k: number) => void): Co { let t = 0; while (t < dur) { t = Math.min(dur, t + this.dt); fn(t / dur); yield 0 } }
  /** ขยับจากท่าปัจจุบันไปท่าใหม่ */
  private *to(p: Partial<Pose>, dur: number, e: keyof typeof EASE = 'io', fn?: (k: number) => void): Co {
    const a = structuredClone(this.pose), b = { ...a, ...p }; yield* this.over(dur, k => { const q = EASE[e](k); this.pose = { lean: lerp3(a.lean, b.lean, q), R: lerp3(a.R, b.R, q), L: lerp3(a.L, b.L, q), b: arc(a.b, b.b, q), lb: arc(a.lb, b.lb, q), sq: a.sq + (b.sq - a.sq) * q, y: 0 }; fn?.(k) })
  }
  /** อาวุธพาดผ่านตัวผู้เล่นไหม (ไล่ระหว่างเฟรม) */
  private touches(i: number, last: THREE.Vector3[], r = .42) { const h = this.hero.root.position, now = this.prev[i]; if (!now || h.y > 2.2) return false; for (let s = 0; s <= 3; s++) { const a = last[0].clone().lerp(now[0], s / 3), b = last[1].clone().lerp(now[1], s / 3); for (let j = 0; j <= 5; j++) { const q = a.clone().lerp(b, j / 5); if (Math.hypot(q.x - h.x, q.z - h.z) < r + .3 && q.y > h.y - .5 && q.y < h.y + 2.3) return true } } return false }
  /** เหวี่ยงอาวุธไปท่าใหม่ โดนได้ครั้งเดียว */
  private *swing(p: Partial<Pose>, dur: number, dmg: number, step = 0, i: number[] = [0], e: keyof typeof EASE = 'in'): Co {
    let hit = false; this.slash = true; this.stage.sfx('swing', this.pos, 1, .65); let last = i.map(n => this.prev[n]?.map(v => v.clone()) ?? [V(), V()])
    yield* this.to(p, dur, e, () => { this.go(step); if (!hit) for (const [j, n] of i.entries()) if (this.touches(n, last[j])) { hit = true; this.hurt(dmg, 8) } last = i.map(n => this.prev[n].map(v => v.clone())) })
  }
  private *rest(t: number): Co { this.slash = false; yield* this.to(REST[this.k], Math.min(.35, t), 'io', () => this.turn(3)); if (t > .35) yield* this.over(t - .35, () => { let a = this.toHero() - this.yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); this.turn(3); if (this.dist() > 5.5) this.stride(3); else if (a > .3) this.hop.go() }) }
  /** กระโดดเข้าหาจนได้ระยะ */
  private *approach(to: number, v: number, max = 1.6): Co { let t = 0; while (this.dist() > to && t < max) { t += this.dt; this.turn(8); this.stride(v * this.pace); yield 0 } }

  private *brain(): Co {
    this.stage.sfx('roar', this.pos, .7, 1.3); this.cancel()
    yield* this.to({ lean: [-.3, 0, 0], sq: 1.16 }, .45, 'out', () => this.turn(8)); this.fx.ring(this.pos, 4.5, this.k); this.stage.shake(.35); yield* this.to(REST[this.k], .4); yield* this.loop()
  }
  private *loop(): Co {
    while (true) {
      if (this.hero.dead) { yield* this.rest(.6); continue }
      if (!this.rage && this.hp < this.maxHp * KNIGHT.enrage) yield* this.enrage()
      const near = this.dist() < 5, W = MOVES[this.k], list = Object.keys(W).filter(m => m !== this.last && (!W[m][2] || this.rage)); let r = Math.random() * list.reduce((n, m) => n + W[m][near ? 0 : 1], 0), m = list[0]; for (const x of list) if ((r -= W[x][near ? 0 : 1]) <= 0) { m = x; break }
      this.last = m; yield* this.perform(m); yield* this.rest(this.rage ? .55 : .95)
    }
  }
  private perform(m: string): Co { return (this as unknown as Record<string, () => Co>)[m]() }
  /** ทดสอบ: เล่นท่าที่ต้องการ */
  force(m: string) { this.cancel(); this.active = true; const s = this; this.co = (function* () { yield* s.perform(m); yield* s.rest(1); while (true) yield 1 })(); this.wait = 0 }
  private *enrage(): Co { this.stage.sfx('roar', this.pos, 1, 1.1); yield* this.to({ lean: [.4, 0, 0], sq: .8 }, .4, 'io'); this.rage = 1; this.stage.shake(.5); this.fx.ring(this.pos, 6, this.k, .6); this.fx.burst.emit(this.focus, 60, C(this.k), 9); this.body.glow.color.multiplyScalar(1.6); yield* this.to({ lean: [-.35, 0, 0], sq: 1.2 }, .3, 'out'); yield .4 }
  private *staggered(): Co { this.stage.sfx('squish', this.pos, 1, .6); this.stage.sfx('block', this.pos, .8, .6); yield* this.to({ lean: [-.45, .3, .2], R: [-.8, .5, -.1], b: [-.6, -.5, -.3], L: [.7, .5, 0], sq: .84 }, .22, 'out'); yield* this.over(KNIGHT.stagger, k => { this.pose.lean = [.35 + Math.sin(k * 16) * .06, Math.sin(k * 9) * .15, Math.sin(k * 12) * .1]; this.pose.sq = .86 + Math.sin(k * 18) * .03 }); yield* this.loop() }

  // ---------- เพลิง: ดาบใหญ่ ----------
  protected *combo(): Co {
    yield* this.approach(3.2, 5.5); this.stage.sfx('huff', this.pos)
    yield* this.to({ lean: [.1, -1, .1], R: [-.62, .8, -.05], b: [-.7, .15, -.8] }, .55 / this.pace, 'out', k => { if (k < .8) this.turn(8) }); this.cue(); yield* this.over(.16, () => {})
    yield* this.swing({ lean: [.2, .9, -.08], R: [.3, .72, .45], b: [1, -.02, .25] }, .24, KNIGHT.slash, 5); this.slash = false; yield* this.over(.12, () => this.turn(9)); this.cue(); yield* this.over(.16 / this.pace, () => this.turn(6))
    yield* this.swing({ lean: [.15, -.9, .08], R: [-.6, .82, .3], b: [-1, .05, .1] }, .24, KNIGHT.slash, 5)
    this.slash = false; yield* this.to({ lean: [-.3, 0, 0], R: [-.12, 1.45, .1], b: [0, .6, -.8], sq: 1.1 }, .4 / this.pace, 'out', () => this.turn(8)); this.cue(); yield* this.over(.2, () => {})
    yield* this.swing({ lean: [.6, 0, 0], R: [-.1, .55, .62], b: [0, -.22, 1], sq: .88 }, .15, KNIGHT.slam, 4)
    const at = this.pos.clone().addScaledVector(this.fwd, 2.7); this.crash(at, 2.4); if (this.rage) for (let i = 1; i < 5; i++) this.fx.pool('fire', at.clone().addScaledVector(this.fwd, i * 1.5), .9, 5); yield .5
  }
  private crash(at: THREE.Vector3, r: number) { skillFx.slam(at, r, C(this.k), .9); this.stage.sfx('slam', at); this.stage.shake(.5); this.fx.pool(this.k, at, 1.3); this.slash = false }
  protected *leap(): Co {
    this.stage.sfx('swell', this.pos, .7, 1.3); yield* this.to({ lean: [.45, 0, 0], sq: .62, R: [-.2, .9, .3], b: [0, .9, -.4] }, .6 / this.pace, 'out', () => this.turn(8))
    const from = this.pos.clone(), aim = this.inHome(this.hero.root.position.clone().setY(0)), mk = this.lane = this.fx.mark(aim, 3.2, .95); this.stage.sfx('boing', this.pos); let to = aim.clone()
    yield* this.to({ lean: [-.3, 0, 0], sq: 1.2, R: [-.08, 1.35, .25], b: [0, -.95, .3] }, .62, 'out', k => { if (k < .7) { to.lerp(this.inHome(this.hero.root.position.clone().setY(0)), .09); mk.m.position.set(to.x, .15, to.z) } this.pos.lerpVectors(from, to, k * .92); this.y = 6 * Math.sin(k * Math.PI / 2); this.turn(8) }); this.cue()
    const m2 = this.pos.clone(); yield* this.over(.16, () => {}); yield* this.to({ lean: [.4, 0, 0], R: [-.06, .75, .5], b: [0, -1, .05] }, .17, 'in', k => { this.pos.lerpVectors(m2, to, k); this.y = 6 * (1 - k * k) })
    this.y = 0; this.lane = undefined; this.fx.drop(mk); this.pose.sq = .7; this.crash(this.pos, 3.4); this.fx.strike(this.pos, 3.2, KNIGHT.slam, 11); if (this.k === 'fire') for (let i = 0; i < (this.rage ? 9 : 5); i++) { const a = i / (this.rage ? 9 : 5) * 6.283; this.fx.pool('fire', this.pos.clone().add(V(Math.sin(a) * 3, 0, Math.cos(a) * 3)), .85, 4.5) } yield .75
  }
  protected *flames(): Co {
    this.stage.sfx('chargeUp', this.pos, 1, 1.2); yield* this.to({ lean: [.05, -1.15, .12], R: [-.6, .78, -.2], b: [-.6, -.15, -.9], sq: .92 }, .8 / this.pace, 'out', () => { this.turn(7); if (Math.random() < .5) this.fx.burst.emit(this.prev[0]?.[1] ?? this.pos, 2, C('fire'), 2) }); this.cue(); yield* this.over(.2, () => {})
    const n = this.rage ? 2 : 1; for (let j = 0; j < n; j++) {
      yield* this.swing(j ? { lean: [.15, -.9, 0], R: [-.6, .82, .3], b: [-1, .05, .1] } : { lean: [.2, .9, 0], R: [.3, .75, .45], b: [1, 0, .25] }, .22, KNIGHT.slash, 1); this.stage.sfx('dash', this.pos, 1, .8); this.stage.sfx('crackle', this.pos)
      for (const o of this.rage || Math.random() < .5 ? [-.38, 0, .38] : [0]) this.fx.cut(this.pos.clone().addScaledVector(this.fwd, 1.6), this.yaw + o + (j ? .19 : 0)); if (j < n - 1) { this.slash = false; yield* this.over(.34, () => this.turn(9)) }
    } yield .55
  }
  protected *whirl(): Co {
    yield* this.to({ lean: [.12, -.6, 0], R: [-.7, .85, .1], b: [-1, .02, .1], sq: .9 }, .6, 'out', () => this.turn(8)); this.cue(); yield* this.over(.2, () => {})
    let hitT = 0, last = this.prev[0].map(v => v.clone()); this.slash = true; let hum = 0
    yield* this.over(1.9, k => { this.spin += 13 * this.dt; this.turn(3.4); this.go(4.4 * Math.min(1, k * 4)); hitT -= this.dt; if ((hum -= this.dt) < 0) { hum = .24; this.stage.sfx('swing', this.pos, .8, .7); this.fx.pool('fire', this.pos, .7, 2.5) } if (hitT <= 0 && this.touches(0, last)) { hitT = .7; this.hurt(KNIGHT.spin, 7) } last = this.prev[0].map(v => v.clone()) })
    this.yaw += this.spin; this.spin = 0; this.slash = false; yield* this.to({ lean: [.3, .5, .2], sq: .85 }, .3, 'out'); yield .9
  }
  // ---------- น้ำแข็ง: หอกกับโล่ ----------
  protected *charge(): Co {
    this.stage.sfx('scrape', this.pos); const L = 13, mk = this.lane = this.fx.mark(this.pos, 1.7, 9, undefined, L, this.yaw); const place = () => { mk.m.position.copy(this.pos).addScaledVector(this.fwd, L / 2).setY(.15); mk.m.rotation.z = this.yaw }
    yield* this.to({ lean: [.3, -.5, 0], R: [-.5, .72, -.35], b: [.06, .02, 1], L: [.3, .9, .6], sq: .84 }, .85 / this.pace, 'out', k => { this.turn(7); place(); mk.t = k * 9 * .74; this.pos.addScaledVector(this.fwd, -.6 * this.dt) }); this.cue(); mk.t = 9 * .8; yield* this.over(.24, () => { place(); mk.t = 9 * .8 })
    this.lane = undefined; this.fx.drop(mk); this.stage.sfx('dash', this.pos, 1.2); let hit = false, tr = 0, last = this.prev[0].map(v => v.clone()); this.slash = true
    yield* this.to({ lean: [.42, -.1, 0], R: [-.3, .85, .62], b: [.02, .02, 1], sq: .95 }, .5, 'out', () => { this.go(24); tr += this.dt; if (tr > .05) { tr = 0; this.fx.pool('ice', this.pos, .95, 5) } if (!hit && (this.touches(0, last, .5) || this.dist() < 1.6)) { hit = true; this.hurt(KNIGHT.charge, 13) } last = this.prev[0].map(v => v.clone()) })
    this.slash = false; if (this.rage && !hit) { yield* this.over(.25, () => this.turn(14)); yield* this.stab(true) } else yield* this.to({ lean: [.35, .2, .1], sq: .84 }, .25, 'out'); yield .75
  }
  protected *stab(quick = false): Co {
    if (!quick) yield* this.approach(3.8, 6); const n = this.rage ? 4 : 3
    for (let i = 0; i < n; i++) { const end = i === n - 1; yield* this.to({ lean: [.05, -.75, 0], R: [-.55, .85, -.25 - (end ? .15 : 0)], b: [.05, .02, 1] }, (i ? end ? .42 : .22 : .5) / this.pace, 'out', () => this.turn(9)); if (!i || end) this.cue(); yield* this.over(end || !i ? .16 : .05, () => {}); yield* this.swing({ lean: [.28, .3, 0], R: [-.18, .88, .75], b: [.02, -.02, 1] }, .11, end ? KNIGHT.stab * 1.5 : KNIGHT.stab, end ? 12 : 6); this.slash = false } yield .4
  }
  protected *spikes(): Co {
    yield* this.to({ lean: [-.3, 0, 0], R: [-.3, 1.35, .25], b: [0, .9, -.3], sq: 1.1 }, .6 / this.pace, 'out', () => this.turn(8)); this.cue(); yield* this.over(.15, () => {}); yield* this.to({ lean: [.5, 0, 0], R: [-.2, .75, .5], b: [0, -1, .12], sq: .84 }, .14, 'in'); this.crash(this.pos.clone().addScaledVector(this.fwd, .8), 1.6)
    const rows = this.rage ? [-.42, 0, .42] : [-.16, .16], from = this.pos.clone(), y0 = this.yaw
    for (let i = 1; i <= 8; i++) { for (const o of rows) { const a = y0 + o * (this.rage ? 1 : 1), at = this.inHome(from.clone().add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(1 + i * 1.45)), -.5); this.fx.mark(at, 1.05, .5, () => this.fx.spike(at, KNIGHT.spike)) } yield .085 }
    yield .75
  }
  protected *guard(): Co {
    yield* this.approach(2.4, 6.5, 1.1); yield* this.to({ lean: [.1, .7, 0], L: [.4, .85, .15], lb: [.2, 0, 1], sq: .9 }, .38 / this.pace, 'out', () => this.turn(9)); this.cue(); yield* this.over(.16, () => {})
    let hit = false; this.stage.sfx('bash', this.pos); yield* this.to({ lean: [.2, -.5, 0], L: [.2, .95, .95], lb: [0, 0, 1], sq: 1.05 }, .16, 'in', () => { this.go(13); const h = this.hero.root.position, f = this.pos.clone().addScaledVector(this.fwd, 1.5); if (!hit && Math.hypot(h.x - f.x, h.z - f.z) < 1.3 && h.y < 2) { hit = true; this.hurt(KNIGHT.stab, 12) } }); this.fx.ring(this.pos.clone().addScaledVector(this.fwd, 1.6), 2, 'ice', .3); yield .12; yield* this.stab(true)
  }
  // ---------- อัสนี: ค้อนคู่ ----------
  protected *drum(): Co {
    yield* this.approach(2.9, 6.5)
    for (let i = 0; i < (this.rage ? 4 : 3); i++) { const r = i % 2 === 0; yield* this.to(r ? { lean: [-.15, -.6, 0], R: [-.4, 1.4, -.05], b: [-.1, .6, -.7], sq: 1.06 } : { lean: [-.15, .6, 0], L: [.4, 1.4, -.05], lb: [.1, .6, -.7], sq: 1.06 }, (i ? .24 : .5) / this.pace, 'out', () => this.turn(9)); if (!i) { this.cue(); yield* this.over(.14, () => {}) } yield* this.swing(r ? { lean: [.35, .3, 0], R: [-.15, .6, .75], b: [.1, -.1, 1], sq: .92 } : { lean: [.35, -.3, 0], L: [.15, .6, .75], lb: [-.1, -.1, 1], sq: .92 }, .13, KNIGHT.hammer, 6, [r ? 0 : 1]); this.stage.sfx('thud', this.pos); this.stage.shake(.2); this.fx.burst.emit(this.pos.clone().addScaledVector(this.fwd, 2).setY(.3), 10, C('shock'), 5); this.slash = false }
    yield* this.quake()
  }
  protected *quake(): Co {
    yield* this.to({ lean: [-.4, 0, 0], R: [-.35, 1.5, -.05], b: [0, .7, -.6], L: [.35, 1.5, -.05], lb: [0, .7, -.6], sq: 1.16 }, .55 / this.pace, 'out', () => this.turn(6)); this.cue(); yield* this.over(.22, () => {}); yield* this.swing({ lean: [.6, 0, 0], R: [-.3, .45, .65], b: [0, -.3, 1], L: [.3, .45, .65], lb: [0, -.3, 1], sq: .78 }, .13, KNIGHT.slam, 2, [0, 1])
    const at = this.pos.clone().addScaledVector(this.fwd, 1.8); this.crash(at, 2.6); for (let i = 0; i < (this.rage ? 2 : 1); i++) { this.fx.wave(this.pos, KNIGHT.quake, 'shock', 8.5); yield .55 } yield .35
  }
  protected *blink(): Co {
    for (let n = 0; n < (this.rage ? 2 : 1); n++) {
      this.stage.sfx('zap', this.pos, .7, 1.4); yield* this.to({ lean: [.4, 0, 0], sq: .6 }, .35 / this.pace, 'io', () => { this.turn(8); this.fx.burst.emit(this.focus, 2, C('shock'), 5) }); this.fx.bolt(this.pos, 0, .8); this.hidden = true; yield .32
      const h = this.hero, a = h.facing + Math.PI + (Math.random() - .5) * 1.4, to = this.inHome(h.root.position.clone().setY(0).add(V(Math.sin(a) * 2.6, 0, Math.cos(a) * 2.6))); this.fx.mark(to, 1.1, .3); yield .3; this.pos.copy(to); this.hidden = false; this.yaw = this.body.root.rotation.y = this.toHero(); this.dragged.copy(this.pos); this.fx.bolt(this.pos, 0, 1); this.pose = { ...structuredClone(REST.shock), lean: [-.3, 0, 0], R: [-.55, 1.35, -.1], b: [-.3, .6, -.7], L: [.55, 1.35, -.1], lb: [.3, .6, -.7], sq: 1.2 }
      this.cue(); yield* this.over(.42 / this.pace, () => this.turn(5)); yield* this.swing({ lean: [.45, 0, 0], R: [.05, .6, .7], b: [.55, -.1, .9], L: [-.05, .6, .7], lb: [-.55, -.1, .9], sq: .86 }, .14, KNIGHT.slam, 9, [0, 1]); this.crash(this.pos.clone().addScaledVector(this.fwd, 1.8), 1.8); yield .35
    } yield .4
  }
  protected *storm(): Co {
    this.stage.sfx('rumble', this.pos, .5, 1.6); yield* this.to({ lean: [-.3, 0, 0], R: [-.45, 1.6, .1], b: [.3, 1, 0], L: [.45, 1.6, .1], lb: [-.3, 1, 0], sq: 1.12 }, .6 / this.pace, 'out', () => this.turn(6)); this.cue()
    const n = this.rage ? 8 : 5; let v = V(), o = this.hero.root.position.clone(); for (let i = 0; i < n; i++) { const h = this.hero.root.position, at = this.inHome(h.clone().setY(0).addScaledVector(v, i % 2 ? 9 : 0), 0); this.fx.mark(at, 1.7, .72, () => this.fx.bolt(at, KNIGHT.bolt)); if (this.rage && i % 2) { const q = this.inHome(this.pos.clone().add(V((Math.random() - .5) * 14, 0, (Math.random() - .5) * 14)), 0); this.fx.mark(q, 1.7, .72, () => this.fx.bolt(q, KNIGHT.bolt)) } o = h.clone(); yield* this.over(.34, () => this.fx.burst.emit(this.pos.clone().setY(4.2), 1, C('shock'), 3)); v = this.hero.root.position.clone().sub(o).setY(0).multiplyScalar(.2) }
    yield .8
  }
  protected *discharge(): Co { const mk = this.lane = this.fx.mark(this.pos, 4.3, 1.05); this.stage.sfx('chargeUp', this.pos, 1, 1.5); yield* this.to({ lean: [.3, 0, 0], sq: .7, R: [-.5, .7, .3], L: [.5, .7, .3] }, .85, 'io', () => { mk.m.position.set(this.pos.x, .15, this.pos.z); this.fx.burst.emit(this.focus, 2, C('shock'), 4) }); this.cue(); yield* this.over(.2, () => {}); this.lane = undefined; this.pose.sq = 1.3; this.fx.ring(this.pos, 4.6, 'shock', .4); this.fx.bolt(this.pos, 0); this.stage.sfx('boom', this.pos); this.stage.shake(.5); this.fx.strike(this.pos, 4.2, KNIGHT.burst, 12); yield* this.rest(.8) }

  // ---------- ตาย: วุ้นระเบิด เกราะแตกกระจาย ----------
  private *death(): Co {
    this.cancel(); this.active = false; this.stage.sfx('bossDie', this.pos, .9, 1.2); yield* this.over(1.2, k => { this.pose.lean = [.2 + Math.sin(k * 40) * .08, Math.sin(k * 31) * .1, 0]; this.pose.sq = 1 + Math.sin(k * 46) * .12 * k; this.flash = k })
    const at = this.pos.clone(); for (const o of this.body.solid) { const p = o.getWorldPosition(V()), c = new THREE.Mesh((o as THREE.Mesh).geometry, (o as THREE.Mesh).material); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.castShadow = true; this.world.add(c); const a = Math.random() * 6.283, s = 2 + Math.random() * 5; this.shards.push({ o: c, v: V(Math.sin(a) * s, 4 + Math.random() * 6 + p.y, Math.cos(a) * s), r: V().randomDirection().multiplyScalar(8), t: 0 }) }
    for (let i = 0; i < 3; i++) this.fx.burst.emit(this.focus, 70, C(this.k), 11); this.fx.ring(at, 7, this.k, .7); this.stage.shake(.8); this.stage.sfx('pop', at, 1, .6); this.body.root.visible = this.shade.visible = this.glint.visible = false; for (const t of this.trails) t.mesh.visible = false; this.dead = true; this.onDefeat(at)
  }
  private tickShards(dt: number) { for (const s of [...this.shards]) { s.t += dt; s.v.y -= 20 * dt; s.o.position.addScaledVector(s.v, dt); if (s.o.position.y < .1) { s.o.position.y = .1; s.v.set(s.v.x * .5, Math.abs(s.v.y) * .3, s.v.z * .5); s.r.multiplyScalar(.5) } s.o.rotation.x += s.r.x * dt; s.o.rotation.z += s.r.z * dt; if (s.t > 2.6) s.o.scale.multiplyScalar(Math.pow(.02, dt)); if (s.t > 3.8) { s.o.removeFromParent(); this.shards.splice(this.shards.indexOf(s), 1) } } }
}
/** น้ำหนักการสุ่มท่า: [ใกล้, ไกล, ต้องคลุ้มคลั่งก่อน] */
const MOVES: Record<Element, Record<string, [number, number, boolean?]>> = {
  fire: { combo: [4, 1.6], leap: [1.4, 3], flames: [1.2, 3], whirl: [2, 1, true] },
  ice: { stab: [3, 1], guard: [2, .6], charge: [1, 3.4], spikes: [1.4, 2.6] },
  shock: { drum: [3, .8], blink: [1.4, 3], storm: [.8, 2.6], discharge: [2, 0], quake: [1, .8] },
}
