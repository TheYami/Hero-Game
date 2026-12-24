// อาวุธเทพของอัศวินองครักษ์ (มีแค่ในบทเปิดเรื่อง): ดาบรุ่งอรุณ คลื่นดาบ ดาบแสงบินหาเป้า รอยฉีกแสง และดาบยักษ์ตกจากฟ้า
import * as THREE from 'three'
import { impact, skillFx, spiritMat } from './fx.ts'
import type { AimTarget } from './player.ts'
import type { SfxName } from './sfx.ts'
import { DAWN } from './weapons.ts'

const GOLD = 0xffc65a, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const NOISE = 'float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }'
const light = (frag: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 vU; varying vec3 vL; void main(){ vU = uv; vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vU; varying vec3 vL; uniform float uK, uT; ${NOISE} ${frag}` })

/** รูปใบดาบตามแนว +y · len ยาว w ครึ่งกว้าง */
function bladeGeo(len: number, w: number, thick: number) {
  const s = new THREE.Shape(); s.moveTo(-w * .7, 0); s.lineTo(-w * .62, len * .12); s.quadraticCurveTo(-w * 1.05, len * .55, -w * .8, len * .84); s.lineTo(0, len); s.lineTo(w * .8, len * .84); s.quadraticCurveTo(w * 1.05, len * .55, w * .62, len * .12); s.lineTo(w * .7, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: thick * .2, bevelEnabled: true, bevelThickness: thick * .5, bevelSize: w * .42, bevelOffset: -w * .42, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -thick * .1); return g
}
/** ดาบรุ่งอรุณในมือ: ใบแก้วแสง แกนทอง โกร่งปีก · ใส่ในกระดูกมือขวา ชี้ขึ้น +y */
export function dawnblade() {
  const gold = new THREE.MeshStandardMaterial({ color: 0xffcf62, metalness: 1, roughness: .22, envMapIntensity: 1.9, emissive: 0x7a4408, emissiveIntensity: .5 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.75, .5) })
  const o = new THREE.Mesh(bladeGeo(1.75, .135, .07).translate(0, .3, 0), new THREE.MeshPhysicalMaterial({ color: 0xfff6dc, metalness: .35, roughness: .12, clearcoat: 1, envMapIntensity: 2, emissive: 0xffb648, emissiveIntensity: .55 })); o.name = 'Dawnblade'
  const rune = new THREE.Mesh(bladeGeo(1.32, .03, .1).translate(0, .4, 0), glow), grip = new THREE.Mesh(new THREE.CylinderGeometry(.04, .046, .5, 12).translate(0, -.03, 0), new THREE.MeshStandardMaterial({ color: 0x20305e, roughness: .7 })), pommel = new THREE.Mesh(new THREE.OctahedronGeometry(.085, 0).translate(0, -.36, 0), gold), gem = new THREE.Mesh(new THREE.OctahedronGeometry(.1, 1).scale(.8, 1.25, .8).translate(0, .28, 0), glow)
  o.add(rune, grip, pommel, gem)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const f = new THREE.Shape(), L = .46 - i * .1; f.moveTo(0, -.045); f.quadraticCurveTo(L * .6, -.06, L, .16); f.quadraticCurveTo(L * .5, .08, 0, .06); const w = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .014, bevelSegments: 2 }).translate(0, 0, -.015), gold); w.position.y = .27 - i * .055; w.rotation.y = s < 0 ? Math.PI : 0; w.rotation.z = s * -.12 * i; o.add(w) }
  o.traverse(x => { x.castShadow = true }); return o
}

/** ดาบรุ่งอรุณหลังถูกเผา: ใบหักครึ่ง ขอบแหว่ง ดำเป็นถ่าน มีถ่านคุอยู่ในรอยแตก โกร่งปีกเหลือข้างเดียว */
export function burntblade() {
  const s = new THREE.Shape(), P: [number, number][] = [[-.095, 0], [-.1, .2], [-.128, .36], [-.082, .43], [-.135, .52], [-.142, .74], [-.1, .8], [-.138, .9], [-.13, 1.06], [-.06, 1.02], [-.03, 1.2], [.03, 1.08], [.062, 1.27], [.118, .98], [.138, .82], [.092, .72], [.14, .62], [.13, .34], [.1, .2], [.095, 0]]; P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y))
  const g = new THREE.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelThickness: .016, bevelSize: .045, bevelOffset: -.045, bevelSegments: 1 }).translate(0, .3, -.007), uT = { value: 0 }
  const m = new THREE.MeshStandardMaterial({ color: 0xa89e98, metalness: .6, roughness: .42 }); m.userData.rim = true
  m.onBeforeCompile = q => {
    q.uniforms.uT = uT; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;')
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vB; uniform float uT; ${NOISE}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat bn = hn(vB.xy * vec2(15., 5.)) * .75 + hn(vB.xy * 40.) * .25, keep = bn * .5 + .62 - abs(vB.x) * 2.6 - vB.y * .32; diffuseColor.rgb *= mix(.17, 1., smoothstep(.2, .5, keep)) * (.85 + bn * .3);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float cr = abs(hn(vB.xy * vec2(13., 7.) + 3.) - .5) + abs(hn(vB.xy * vec2(31., 19.)) - .5) * .35, heat = smoothstep(.45, 1.35, vB.y) * (.7 + .3 * sin(uT * 2.1 + vB.y * 6.));
        totalEmissiveRadiance += vec3(1.9, .5, .08) * smoothstep(.055, .0, cr) * (.12 + heat) + vec3(1.2, .22, .03) * smoothstep(1.25, 1.6, vB.y) * .4;`)
  }
  const soot = new THREE.MeshStandardMaterial({ color: 0x6b4a22, metalness: .7, roughness: .55 }), o = new THREE.Mesh(g, m); o.name = 'Burntblade'; o.onBeforeRender = () => { uT.value = performance.now() / 1000 }
  o.add(new THREE.Mesh(new THREE.CylinderGeometry(.04, .046, .5, 12).translate(0, -.03, 0), new THREE.MeshStandardMaterial({ color: 0x2a201c, roughness: .95 })), new THREE.Mesh(new THREE.OctahedronGeometry(.085, 0).translate(0, -.36, 0), soot), new THREE.Mesh(new THREE.OctahedronGeometry(.1, 1).scale(.8, 1.25, .8).translate(0, .28, 0), new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: .4, emissive: 0xff5a1a, emissiveIntensity: .35 })))
  for (let i = 0; i < 4; i++) { const f = new THREE.Shape(), L = i === 3 ? .16 : .44 - i * .12; f.moveTo(0, -.045); f.quadraticCurveTo(L * .6, -.06, L, i === 3 ? .02 : .15); f.quadraticCurveTo(L * .5, .08, 0, .06); const w = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .014, bevelSegments: 2 }).translate(0, 0, -.015), soot); w.position.y = i === 3 ? .27 : .27 - i * .055; if (i < 3) { w.rotation.y = Math.PI; w.rotation.z = .12 * i } o.add(w) }
  o.traverse(x => { x.castShadow = true }); return o
}

interface Wave { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; on: boolean; t: number; dir: THREE.Vector3; step: number; ground: boolean; id: number }
interface Dart { m: THREE.Mesh; tail: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; st: 0 | 1 | 2; t: number; wait: number; at: THREE.Vector3; aim?: AimTarget; to: THREE.Vector3; from: THREE.Vector3; bend: THREE.Vector3 }
interface Rift { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; a: THREE.Vector3; b: THREE.Vector3; done: boolean }

class Divine {
  root = new THREE.Group()
  /** ฉากที่กำลังเล่นรับดาเมจเป็นวง: คืนจำนวนที่โดน · key = ชุดการโจมตี ตัวที่โดนชุดนี้แล้วไม่โดนซ้ำ */
  smite: (at: THREE.Vector3, r: number, dmg: number, force: number, key: number) => number = () => 0
  sfx: (n: SfxName, at: THREE.Vector3, vol?: number, pitch?: number) => void = () => {}; shake: (v: number) => void = () => {}
  private waves: Wave[] = []; private darts: Dart[] = []; private rifts: Rift[] = []; private wi = 0; private ri = 0; private key = 0
  private sky: THREE.Group; private skyT = -1; private skyAt = V(); private skyLen = 1; private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private seal: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private beamT = 9; private rings: { at: THREE.Vector3; t: number }[] = []
  constructor() {
    const arc = new THREE.RingGeometry(.55, 1, 48, 6, Math.PI * .1, Math.PI * .8).rotateX(-Math.PI / 2).rotateY(Math.PI)
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(arc, light('void main(){ float r = clamp((length(vL.xz) - .55) / .45, 0., 1.), a = abs(atan(vL.x, vL.z)) / 1.257; float w = max(0., 1. - a * a), n = hn(vec2(a * 5. + uT, r * 6. - uT * 9.)); float e = smoothstep(.75, .97, r) * smoothstep(1., .985, r), b = pow(r, 2.4) * (.45 + n * .75); gl_FragColor = vec4((vec3(1.5, .72, .16) * b + vec3(2.2, 1.9, 1.2) * e) * w * uK, 1.); }')); m.visible = false; m.frustumCulled = false; m.renderOrder = 6; this.root.add(m); this.waves.push({ m, on: false, t: 0, dir: V(), step: 0, ground: false, id: 0 }) }
    const sg = bladeGeo(1.5, .1, .06).translate(0, -.75, 0).rotateX(Math.PI / 2), sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, .82, .3) }), tg = new THREE.ConeGeometry(.16, 3.4, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -2.2)
    for (let i = 0; i < DAWN.darts; i++) { const m = new THREE.Mesh(sg, sm), hilt = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .07).translate(0, 0, -.72), sm), tail = new THREE.Mesh(tg, light('void main(){ gl_FragColor = vec4(vec3(.85, .42, .1) * pow(max(0., 1. - vU.y), 2.) * uK, 1.); }')); m.add(hilt, tail); m.visible = false; this.root.add(m); this.darts.push({ m, tail, st: 0, t: 0, wait: 0, at: V(), to: V(), from: V(), bend: V() }) }
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), light('void main(){ float x = abs(vU.x - .5) * 2., y = vU.y, n = hn(vec2(y * 26., 3.)) * .5 + hn(vec2(y * 9., uT)) * .5; float open = uK < .55 ? .1 + uK * .2 : .2 + (uK - .55) * 2.4, fade = uK < .55 ? 1. : pow(max(0., 1. - (uK - .55) / .45), 2.); float w = open * smoothstep(0., .06, y) * smoothstep(1., .9, y) * (.6 + n * .8); gl_FragColor = vec4((vec3(1.6, .75, .16) * smoothstep(w, 0., x) + vec3(1.8, 1.5, 1.) * smoothstep(w * .4, 0., x)) * fade, 1.); }')); m.visible = false; m.frustumCulled = false; this.root.add(m); this.rifts.push({ m, t: 9, a: V(), b: V(), done: true }) }
    // ดาบยักษ์
    this.sky = new THREE.Group(); const big = new THREE.Mesh(bladeGeo(9, .85, .5).rotateX(Math.PI).translate(0, 9, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, .72, .24) })), core = new THREE.Mesh(bladeGeo(7, .2, .66).rotateX(Math.PI).translate(0, 8.4, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.6, 1) })), gd = new THREE.Mesh(new THREE.TorusGeometry(1.7, .2, 10, 40, Math.PI).rotateZ(Math.PI).translate(0, 10.4, 0), big.material), gr = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, 2.6, 12).translate(0, 10.3, 0), big.material), au = spiritMat(GOLD); au.uniforms.uA.value = .8; const halo = new THREE.Mesh(bladeGeo(9.6, 1.25, 1.1).rotateX(Math.PI).translate(0, 9.3, 0), au); this.sky.add(big, core, gd, gr, halo); this.sky.visible = false; this.root.add(this.sky)
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 26, 40, 1, true).translate(0, 13, 0), light('void main(){ float n = hn(vec2(vU.x * 24., vU.y * 5. - uT * 7.)) * .6 + hn(vec2(vU.x * 60., vU.y * 3. - uT * 12.)) * .4; gl_FragColor = vec4(mix(vec3(1.4, .62, .12), vec3(1.6, 1.3, .8), n) * (.25 + n * .7) * smoothstep(1., .25, vU.y) * uK, 1.); }')); this.beam.visible = false; this.beam.frustumCulled = false; this.root.add(this.beam)
    // ตราแสงบนพื้น
    this.seal = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), light('float ln(float d, float w){ return smoothstep(w, 0., abs(d)); } void main(){ vec2 p = vU * 2. - 1.; float r = length(p), a = atan(p.y, p.x) + uT * .5; if (r > 1.) discard; float s = 0.; for (int i = 0; i < 3; i++) { float q = a + float(i) * 1.0472, k = cos(mod(q, 2.0944) - 1.0472) * r; s += ln(k - .42, .012); } float t = step(.5, fract(a * 5.73)) * step(.86, r) * step(r, .92); float v = ln(r - .97, .014) + ln(r - .83, .01) + s * step(r, .83) + t * .6 + ln(r - .3, .01); gl_FragColor = vec4(vec3(1.6, .95, .3) * (v + (1. - r) * .12) * uK, 1.); }')); this.seal.visible = false; this.root.add(this.seal)
  }
  warm(v: boolean) { for (const e of [...this.waves, ...this.darts, ...this.rifts]) e.m.visible = v; this.sky.visible = this.beam.visible = this.seal.visible = v }
  clear() { this.warm(false); for (const w of this.waves) w.on = false; for (const d of this.darts) d.st = 0; for (const r of this.rifts) { r.t = 9; r.done = true } this.skyT = -1; this.beamT = 9; this.rings = [] }
  /** คลื่นดาบพุ่งจากจังหวะฟัน · tilt = เอียงใบ, ground = คลื่นตั้งไถพื้นระเบิดตามทาง */
  wave(at: THREE.Vector3, yaw: number, tilt: number, ground: boolean) {
    const w = this.waves[this.wi = (this.wi + 1) % this.waves.length]; w.on = true; w.t = 0; w.step = 1.5; w.ground = ground; w.id = ++this.key; w.dir.set(Math.sin(yaw), 0, Math.cos(yaw)); w.m.position.copy(at).setY(ground ? .1 : .95).addScaledVector(w.dir, .5); w.m.rotation.set(0, yaw, ground ? Math.PI / 2 : tilt, 'YXZ'); w.m.visible = true; this.sfx('ray', at, .55, ground ? .8 : 1 + Math.random() * .15)
  }
  /** วงดาบแสงลอยเหนือหัว แล้วพุ่งหาเป้าคนละตัว */
  volley(at: THREE.Vector3, yaw: number, list: AimTarget[]) {
    const n = this.darts.length, near = list.map(t => ({ t, d: Math.hypot(t.p.x - at.x, t.p.z - at.z) })).filter(q => q.d < DAWN.dartRange).sort((a, b) => a.d - b.d).map(q => q.t)
    this.darts.forEach((d, i) => { const a = i / n * Math.PI * 2; d.st = 1; d.t = 0; d.wait = .42 + i * .028; d.at.copy(at); d.bend.set(Math.sin(a) * 2.1, 2.5 + (i % 2) * .5, Math.cos(a) * 2.1); d.aim = near.length ? near[Math.floor(i * Math.max(1, near.length / n)) % near.length] : undefined; const q = yaw + (i / n - .5) * 1.8, r = 5 + i % 3 * 2; d.to.set(at.x + Math.sin(q) * r, 0, at.z + Math.cos(q) * r); d.m.visible = true })
    this.sfx('holy', at, .6, 1.5)
  }
  /** รอยฉีกตามทางที่พุ่งผ่าน ระเบิดตามหลัง */
  rift(a: THREE.Vector3, b: THREE.Vector3) { const r = this.rifts[this.ri = (this.ri + 1) % this.rifts.length], L = Math.max(.5, a.distanceTo(b)); r.t = 0; r.done = false; r.a.copy(a); r.b.copy(b); r.m.position.copy(a).lerp(b, .5).setY(.16); r.m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); r.m.scale.set(4.4, 1, L + 1.5); r.m.visible = true }
  /** ดาบยักษ์ตกลงตรงนี้ในอีก dur วินาที */
  judge(at: THREE.Vector3, dur: number) { this.skyT = 0; this.skyLen = dur; this.skyAt.copy(at).setY(0); this.beamT = 9; this.sky.visible = this.seal.visible = true; this.seal.position.copy(this.skyAt).setY(.18); this.sfx('swell', at, .8, 1.4) }
  private fall() {
    const p = this.skyAt; this.beamT = 0; this.beam.visible = true; this.beam.position.copy(p); this.shake(1.15); this.sfx('boom', p, 1, .8); this.sfx('holy', p, .9, .8); this.sfx('slam', p)
    skillFx.slam(p, 6.5, GOLD, .8); skillFx.pulse(p, 13, GOLD); skillFx.motes(p.clone().setY(1), 120, GOLD, 13, 1.6, 1.4, 1); this.smite(p, DAWN.judgeR, DAWN.judgeDmg, 17, ++this.key)
    const id = ++this.key; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; this.rings.push({ at: V(p.x + Math.sin(a) * 9.5, 0, p.z + Math.cos(a) * 9.5), t: .22 + i * .035 }) } this.ringKey = id
  }
  private ringKey = 0
  private pop(at: THREE.Vector3, r: number, dmg: number, force: number, id: number, size = 1) { const n = this.smite(at, r, dmg, force, id); skillFx.motes(at.clone().setY(.5), Math.round(9 * size), GOLD, 5, .3, .7, 1.5); skillFx.pulse(at, r * 1.2, GOLD); impact.flash(at.clone().setY(.8), 1.1 * size, 0xffe0a0); return n }
  update(dt: number) {
    for (const w of this.waves) {
      if (!w.on) continue; w.t += dt; const v = DAWN.waveSpeed * dt, k = w.t * DAWN.waveSpeed / DAWN.waveRange, s = w.ground ? 2 : 1.5 + k * 1.9; w.m.position.addScaledVector(w.dir, v); w.m.scale.set(s, 1, s * .8); const u = w.m.material.uniforms; u.uT.value = w.t; u.uK.value = Math.min(1, w.t * 14) * Math.min(1, (1 - k) * 3)
      const c = w.m.position.clone().setY(0).addScaledVector(w.dir, s * .5); this.smite(c, w.ground ? 1.7 : s * .85, DAWN.waveDmg, 9, w.id); if (Math.random() < .6) skillFx.motes(c.clone().setY(w.ground ? .4 : .9), 1, GOLD, 1, s * .5, .5, .5)
      if (w.ground && (w.step -= v) <= 0) { w.step = 2.1; skillFx.slam(c, 1.7, GOLD, .45); this.shake(.22) } if (k >= 1) { w.on = false; w.m.visible = false }
    }
    const up = V(0, 1, 0), dir = V()
    this.darts.forEach((d, i) => {
      if (!d.st) return; d.t += dt; const u = d.tail.material.uniforms
      if (d.st === 1) { const k = Math.min(1, d.t / .3), e = 1 - (1 - k) ** 3; d.m.position.copy(d.at).addScaledVector(d.bend, e); d.m.scale.setScalar(e); if (d.aim) d.to.copy(d.aim.p); dir.copy(d.to).setY(.5).sub(d.m.position); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), up.clone().lerp(dir.normalize(), THREE.MathUtils.smoothstep(d.t, .22, d.wait)).normalize()); d.m.quaternion.copy(q); u.uK.value = 0; if (d.t > d.wait) { d.st = 2; d.t = 0; d.from.copy(d.m.position); if (i % 3 === 0) this.sfx('ray', d.at, .4, 1.5) } return }
      if (d.aim) d.to.copy(d.aim.p); const L = d.from.distanceTo(d.to), k = Math.min(1, d.t * DAWN.dartSpeed / Math.max(2, L)), side = Math.sin(k * Math.PI) * .9 * (i % 2 ? 1 : -1), was = d.m.position.clone(); d.m.position.lerpVectors(d.from, V(d.to.x, .5, d.to.z), k); d.m.position.x += side; dir.copy(d.m.position).sub(was); if (dir.lengthSq() > 1e-5) d.m.quaternion.setFromUnitVectors(V(0, 0, 1), dir.normalize()); u.uK.value = 1
      if (k >= 1) { d.st = 0; d.m.visible = false; this.pop(V(d.to.x, 0, d.to.z), DAWN.dartR, DAWN.dartDmg, 8, ++this.key); if (i % 2) this.sfx('boom', d.to, .3, 1.6); this.shake(.14) }
    })
    for (const r of this.rifts) { if (r.t > 1) continue; r.t += dt / .75; r.m.material.uniforms.uK.value = Math.min(1, r.t); r.m.material.uniforms.uT.value += dt; if (!r.done && r.t > .5) { r.done = true; const n = Math.max(2, Math.round(r.a.distanceTo(r.b) / 1.8)), id = ++this.key; for (let i = 0; i <= n; i++) this.pop(r.a.clone().lerp(r.b, i / n), DAWN.riftR, DAWN.riftDmg, 10, id, i % 2 ? .6 : 1); this.sfx('boom', r.b, .7, 1.2); this.shake(.55) } if (r.t >= 1) r.m.visible = false }
    if (this.skyT >= 0) {
      const was = this.skyT; this.skyT += dt; const T = this.skyLen, a = Math.min(1, this.skyT / (T * .55)), k = THREE.MathUtils.clamp((this.skyT - T * .72) / (T * .28), 0, 1), y = 8.6 - k * k * k * 9.8, gone = Math.max(0, this.skyT - T - .55) / .35
      this.sky.position.copy(this.skyAt).setY(Math.max(-1.2, y)); const s = a * a * (3 - 2 * a); this.sky.scale.set(s * (1 - gone), .3 + s * .7, s * (1 - gone)); this.sky.rotation.y = (1 - s) * 5; const u = this.seal.material.uniforms; u.uT.value += dt * (1 + a * 3); u.uK.value = s * Math.max(0, 1 - gone) * (k >= 1 ? .9 : .7); this.seal.scale.setScalar(DAWN.judgeR * (.3 + .7 * s))
      if (Math.random() < .8) skillFx.motes(this.skyAt.clone().add(V((Math.random() - .5) * 9, .2, (Math.random() - .5) * 9)), 1, GOLD, .3, .2, .8, 3); if (was < T && this.skyT >= T) this.fall(); if (gone >= 1) { this.skyT = -1; this.sky.visible = this.seal.visible = false }
    }
    if (this.beamT < 1) { this.beamT += dt / .85; const k = this.beamT, u = this.beam.material.uniforms; u.uK.value = Math.max(0, 1 - k) ** 1.5 * .3; u.uT.value += dt; const r = 2.6 + Math.min(1, k * 5) * 1.6 * (1 - k * .5); this.beam.scale.set(r, 1, r); if (k >= 1) this.beam.visible = false }
    this.rings = this.rings.filter(r => { r.t -= dt; if (r.t > 0) return true; this.pop(r.at, 3, DAWN.riftDmg, 11, this.ringKey, 1.3); impact.dust(r.at, 5, 3, .7); return false })
  }
}
export const divine = new Divine()
