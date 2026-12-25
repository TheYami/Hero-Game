// ของที่ปล่อยออกจากมือ: ระเบิดที่ขว้าง และคมจันทร์ของเคียว · รวมถึงตัวเคียวเอง
import * as THREE from 'three'
import { impact, shockMat, skillFx } from './fx.ts'
import { lootMesh } from './moor.ts'
import type { SfxName } from './sfx.ts'
import { MOON } from './weapons.ts'

export const BOMB = { dmg: 130, r: 3.2, range: 12, time: .62 }, BREW = { time: 30, power: .3 }

/** เคียวจันทร์เสี้ยว: ด้ามไม้ดำ ใบโค้งใหญ่ คมเรืองแสง */
export function moonScythe() {
  const wood = new THREE.MeshStandardMaterial({ color: 0x2c2438, roughness: .7 }), gold = new THREE.MeshStandardMaterial({ color: 0xd8c078, metalness: .9, roughness: .3 }), steel = new THREE.MeshPhysicalMaterial({ color: 0xc8dcf4, metalness: .6, roughness: .2, clearcoat: 1 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(.7, 1.7, 2.4) })
  const o = new THREE.Mesh(new THREE.CylinderGeometry(.036, .044, 2.3, 12).translate(0, .45, 0), wood); o.name = 'MoonScythe'
  const blade = (w: number, d: number) => { const s = new THREE.Shape(); s.moveTo(.06, -.1); s.bezierCurveTo(.5, .14, 1, .1, 1.38, -.42 + (1 - w) * .1); s.bezierCurveTo(1.02, -.12 - w * .1, .5, -.14 - w * .06, .02, -.24 * w - .06); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .014, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -d / 2) }
  const b = new THREE.Mesh(blade(1, .03), steel), e = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CubicBezierCurve3(new THREE.Vector3(.04, -.31, 0), new THREE.Vector3(.5, -.22, 0), new THREE.Vector3(1.02, -.24, 0), new THREE.Vector3(1.38, -.44, 0)), 24, .013, 6), glow), g = new THREE.Group(); g.position.y = 1.62; g.add(b, e)
  const hub = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 12), gold), gem = new THREE.Mesh(new THREE.OctahedronGeometry(.075, 1), glow), back = new THREE.Mesh(new THREE.ConeGeometry(.05, .3, 6).rotateZ(Math.PI / 2 + .2).translate(-.2, 0, 0), steel), end = new THREE.Mesh(new THREE.OctahedronGeometry(.07), gold); hub.position.y = 1.52; gem.position.set(0, 1.52, .07); back.position.y = 1.52; end.position.y = -.74
  o.add(g, hub, gem, back, end); for (const y of [.2, .7, 1.3]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.045, .012, 6, 18).rotateX(Math.PI / 2), gold); r.position.y = y; o.add(r) } o.traverse(x => { x.castShadow = true }); return o
}
/** ค้อนวุ้น: ด้ามไม้พันเชือก หัวเป็นก้อนวุ้นเขียวรัดด้วยห่วงทอง มีแกนเรืองแสงข้างใน */
export function slimeHammer() {
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: .8 }), rope = new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: .95 }), gold = new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: .9, roughness: .3 }), gel = new THREE.MeshPhysicalMaterial({ color: 0x62d848, roughness: .06, clearcoat: 1, transparent: true, opacity: .8, emissive: 0x1c5a14, emissiveIntensity: .7 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 2.2, .6) })
  const o = new THREE.Mesh(new THREE.CylinderGeometry(.042, .05, 1.9, 12).translate(0, .4, 0), wood); o.name = 'SlimeHammer'
  const g = new THREE.SphereGeometry(1, 36, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = 1 + Math.abs(x) * .28 - Math.max(0, .35 - Math.abs(x)) * .35; p.setXYZ(i, x * .46, y * .27 * e - (y < 0 ? Math.max(0, Math.sin(x * 9 + z * 5)) * .07 : 0), z * .27 * e) } g.computeVertexNormals()
  const h = new THREE.Mesh(g, gel); h.position.y = 1.3; o.add(h); for (const [x, y, z, r] of [[.26, 1.34, .05, .075], [-.25, 1.27, -.04, .09], [.1, 1.24, .1, .04], [-.12, 1.4, .06, .045]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), glow); b.position.set(x, y, z); o.add(b) }
  const band = new THREE.Mesh(new THREE.TorusGeometry(.245, .035, 10, 32).rotateY(Math.PI / 2), gold), cap = new THREE.Mesh(new THREE.OctahedronGeometry(.085), gold), end = new THREE.Mesh(new THREE.SphereGeometry(.07, 14, 10), gold); band.position.y = 1.3; cap.position.y = 1.62; end.position.y = -.56; o.add(band, cap, end)
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.05, .014, 6, 16).rotateX(Math.PI / 2 + .12), rope); r.position.y = -.12 + i * .045; o.add(r) } o.traverse(x => { x.castShadow = true }); return o
}
const moonMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vP; uniform float uK; void main(){ float r = length(vP), q = length(vP - vec2(.42, 0.)), a = smoothstep(1.3, 1.22, r) * smoothstep(.98, 1.12, q), e = smoothstep(1.02, 1.26, r) * a; gl_FragColor = vec4((vec3(.25, .7, 1.3) * a + vec3(1.2, 1.5, 1.8) * e) * uK, 1.); }' })

export class Gadgets {
  root = new THREE.Group(); /** ดาเมจเป็นวง (key เดียวกัน = โดนได้ครั้งเดียว) */ blast: (at: THREE.Vector3, r: number, dmg: number, force: number, key?: number) => void = () => {}; sfx: (n: SfxName, at: THREE.Vector3, vol?: number, pitch?: number) => void = () => {}; shake: (v: number) => void = () => {}
  private bombs: { o: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3; t: number }[] = []; private moons: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; from: THREE.Vector3; dir: THREE.Vector3; t: number; key: number; dmg: number; back: THREE.Vector3 }[] = []; private rings: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dmg: number }[] = []; private id = 2e6; private disc = new THREE.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2); private flat = new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2)
  toss(a: THREE.Vector3, b: THREE.Vector3) { const o = lootMesh('bomb'); o.scale.setScalar(1.15); this.root.add(o); this.bombs.push({ o, a: a.clone(), b: b.clone().setY(.2), t: 0 }) }
  /** คมจันทร์พุ่งออกแล้ววนกลับหาตัว */
  fly(at: THREE.Vector3, face: number, dmg: number) { const m = new THREE.Mesh(this.disc, moonMat()); m.scale.setScalar(1.15); this.root.add(m); this.moons.push({ m, from: at.clone().setY(1), dir: new THREE.Vector3(Math.sin(face), 0, Math.cos(face)), t: 0, key: this.id += 2, dmg, back: new THREE.Vector3() }) }
  /** วงแสงระเบิดซ้ำหลังกระโดดฟาด */
  echo(at: THREE.Vector3, dmg: number) { const m = new THREE.Mesh(this.flat, shockMat(new THREE.Color(.5, 1.1, 1.8))); m.position.copy(at).setY(.22); m.visible = false; this.root.add(m); this.rings.push({ m, t: -.32, dmg }) }
  clear() { for (const x of [...this.bombs.map(b => b.o), ...this.moons.map(b => b.m), ...this.rings.map(b => b.m)]) x.removeFromParent(); this.bombs = []; this.moons = []; this.rings = [] }
  warm() { const z = new THREE.Vector3(); this.toss(z, z); this.fly(z, 0, 0); this.echo(z, 0); this.rings[0].m.visible = true }
  update(dt: number, hero: THREE.Vector3) {
    for (const b of [...this.bombs]) { b.t += dt; const k = Math.min(1, b.t / BOMB.time); b.o.position.lerpVectors(b.a, b.b, k); b.o.position.y += Math.sin(k * Math.PI) * 2.4; b.o.rotation.x += dt * 9; if (Math.random() < dt * 40) skillFx.motes(b.o.position.clone().setY(b.o.position.y + .4), 1, 0xffa040, .6, .05, .4, .4)
      if (k >= 1) { b.o.removeFromParent(); this.bombs.splice(this.bombs.indexOf(b), 1); const at = b.b.clone().setY(0); skillFx.slam(at, BOMB.r, 0xff8a3a, 1.2); skillFx.motes(at.clone().setY(.7), 46, 0xffa040, 9, .4, .8, .4); impact.flash(at.clone().setY(1), 6, 0xffd090); impact.dust(at, 18, 6, 1, 0x6a5a58); this.sfx('boom', at, 1.1); this.shake(.5); this.blast(at, BOMB.r, BOMB.dmg, 9) } }
    for (const q of [...this.moons]) { q.t += dt; const O = .46, p = q.m.position, out = q.t < O; if (out) { const k = q.t / O; p.copy(q.from).addScaledVector(q.dir, MOON.flyRange * (1 - (1 - k) ** 2)); q.back.copy(p) } else { const k = Math.min(1, (q.t - O) / .42); p.lerpVectors(q.back, hero.clone().setY(1), k * k); if (k >= 1) { q.m.removeFromParent(); q.m.material.dispose(); this.moons.splice(this.moons.indexOf(q), 1); continue } }
      q.m.rotation.y += dt * 24; if (Math.random() < dt * 60) skillFx.motes(p.clone(), 1, 0x8ad4ff, .8, .5, .4, .2); this.blast(p.clone().setY(0), 1.2, q.dmg, 3, q.key + (out ? 0 : 1)) }
    for (const r of [...this.rings]) { const was = r.t; r.t += dt; if (r.t < 0) continue; r.m.visible = true; const k = Math.min(1, r.t / .4); r.m.scale.setScalar(.6 + (MOON.echoR - .6) * (1 - (1 - k) ** 2)); r.m.material.uniforms.uK.value = k; if (was < 0) { this.sfx('holy', r.m.position, .5, 1.5); skillFx.motes(r.m.position.clone(), 40, 0x8ad4ff, 8, 1, .8, .6); this.blast(r.m.position.clone().setY(0), MOON.echoR, r.dmg, 8) } if (k >= 1) { r.m.removeFromParent(); this.rings.splice(this.rings.indexOf(r), 1) } }
  }
}
