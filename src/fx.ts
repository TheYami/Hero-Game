// เอฟเฟกต์ท่าต่อสู้: เส้นดาบ ฝุ่น แสงวาบตอนโดน โดมโล่ วงคลื่นกระแทก และวงเตือนจุดตก
import * as THREE from 'three'
import { starTex } from './look.ts'

// ---------- เส้นดาบ ----------
/** ริบบิ้นแสงตามปลายดาบ เก็บตำแหน่งดาบย้อนหลังแล้วลากเส้นโค้งผ่าน */
export class SwordTrail {
  mesh: THREE.Mesh; glow: THREE.Sprite
  private hist: { a: THREE.Vector3; b: THREE.Vector3; t: number; on: boolean }[] = []; private readonly SEG = 60; private life = .17
  private u = { uColor: { value: new THREE.Color() } }
  constructor() {
    const n = this.SEG + 1, g = new THREE.BufferGeometry(), idx: number[] = []
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n * 4), 2))
    for (let i = 0; i < this.SEG; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'attribute vec2 aT; varying vec2 vT; void main(){ vT = aT; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vT; uniform vec3 uColor;
        void main(){ float e = vT.y, a = vT.x; float body = smoothstep(0., 1., e) * a * .5, rim = smoothstep(.82, .97, e) * smoothstep(1., .985, e) * a, streak = smoothstep(.35, 1., sin(e * 38.) * .5 + .5) * a * a * .3 * e;
          gl_FragColor = vec4(uColor * (body + streak) + vec3(1.) * rim * 1.3, 1.); }`,
    })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xffb050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.glow.visible = false
  }
  update(dt: number, a: THREE.Vector3, b: THREE.Vector3, on: boolean, color: THREE.ColorRepresentation) {
    for (const h of this.hist) h.t += dt
    while (this.hist.length && this.hist[0].t > this.life) this.hist.shift()
    if (on) { this.hist.push({ a: a.clone(), b: b.clone(), t: 0, on }); if (this.hist.length > 24) this.hist.shift(); this.u.uColor.value.set(color) }
    const n = this.hist.length; this.mesh.visible = n > 2; if (!this.mesh.visible) return
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, T = this.mesh.geometry.attributes.aT as THREE.BufferAttribute, v = new THREE.Vector3()
    const ca = new THREE.CatmullRomCurve3(this.hist.map(h => h.a)), cb = new THREE.CatmullRomCurve3(this.hist.map(h => h.b))
    for (let i = 0; i <= this.SEG; i++) {
      const k = i / this.SEG, f = k * (n - 1), j = Math.min(n - 2, Math.floor(f)), age = THREE.MathUtils.lerp(this.hist[j].t, this.hist[j + 1].t, f - j), fade = Math.max(0, 1 - age / this.life)
      ca.getPoint(k, v); P.setXYZ(i * 2, v.x, v.y, v.z); cb.getPoint(k, v); P.setXYZ(i * 2 + 1, v.x, v.y, v.z); T.setXY(i * 2, fade * Math.min(1, k * 4), 0); T.setXY(i * 2 + 1, fade * Math.min(1, k * 4), 1)
    }
    P.needsUpdate = T.needsUpdate = true
  }
}

// ---------- ฝุ่น ----------
function puffTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 11 : 0, X = 32 + Math.cos(a) * r, Y = 32 + Math.sin(a) * r, g = x.createRadialGradient(X, Y, 0, X, Y, 17); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64) }
  return new THREE.CanvasTexture(c)
}
/** ฝุ่นก้อนนุ่ม พองแล้วจาง และแสงวาบรูปดาว ใช้ร่วมกันทั้งเกม */
class Impact {
  root = new THREE.Group()
  private N = 140; private pts: THREE.Points; private vel = new Float32Array(this.N * 3); private life = new Float32Array(this.N); private span = new Float32Array(this.N).fill(1); private base = new Float32Array(this.N); private next = 0
  private stars: { s: THREE.Sprite; t: number; size: number }[] = []; private si = 0
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.N * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(this.N * 3), 3))
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uMap: { value: puffTex() }, uH: { value: 700 } },
      vertexShader: 'attribute vec3 aS; attribute vec3 color; varying vec3 vC; varying vec2 vA; uniform float uH; void main(){ vC = color; vA = aS.yz; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = aS.x * uH / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec3 vC; varying vec2 vA; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(vA.y), s = sin(vA.y); float a = texture2D(uMap, vec2(p.x*c - p.y*s, p.x*s + p.y*c) + .5).a * vA.x; gl_FragColor = vec4(vC * (1.12 - gl_PointCoord.y * .3), a); }',
    })); this.pts.frustumCulled = false; this.root.add(this.pts)
    const map = starTex()
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 9; this.root.add(s); this.stars.push({ s, t: 1, size: 1 }) }
  }
  /** ฝุ่นกระจายออกรอบจุด */
  dust(at: THREE.Vector3, n: number, speed: number, size = .5, color: THREE.ColorRepresentation = 0xd8c09a, ring = 0) {
    const p = this.pts.geometry.attributes.position as THREE.BufferAttribute, c = this.pts.geometry.attributes.color as THREE.BufferAttribute, col = new THREE.Color(color)
    for (let k = 0; k < n; k++) {
      const i = this.next = (this.next + 1) % this.N, a = ring ? k / n * 6.283 + Math.random() * .3 : Math.random() * 6.283, sp = speed * (.5 + Math.random() * .6), l = .88 + Math.random() * .2
      p.setXYZ(i, at.x + Math.cos(a) * ring, Math.max(at.y, .12), at.z + Math.sin(a) * ring); this.vel.set([Math.cos(a) * sp, .5 + Math.random() * speed * .25, Math.sin(a) * sp], i * 3); c.setXYZ(i, col.r * l, col.g * l, col.b * l)
      this.life[i] = 0; this.span[i] = .45 + Math.random() * .4; this.base[i] = size * (.7 + Math.random() * .6)
    }
    c.needsUpdate = true
  }
  /** แสงวาบตอนฟันโดน */
  flash(at: THREE.Vector3, size = 2.2, color: THREE.ColorRepresentation = 0xfff0c0) {
    const f = this.stars[this.si = (this.si + 1) % this.stars.length]; f.t = 0; f.size = size; f.s.position.copy(at); f.s.material.color.set(color); f.s.material.rotation = Math.random() * 3
  }
  update(dt: number, viewH: number) {
    (this.pts.material as THREE.ShaderMaterial).uniforms.uH.value = viewH
    const p = this.pts.geometry.attributes.position as THREE.BufferAttribute, s = this.pts.geometry.attributes.aS as THREE.BufferAttribute, drag = Math.pow(.03, dt)
    for (let i = 0; i < this.N; i++) {
      const k = Math.min(1, (this.life[i] += dt) / this.span[i]); if (!this.base[i]) continue
      this.vel[i * 3] *= drag; this.vel[i * 3 + 2] *= drag
      p.setXYZ(i, p.getX(i) + this.vel[i * 3] * dt, p.getY(i) + this.vel[i * 3 + 1] * dt * (1 - k), p.getZ(i) + this.vel[i * 3 + 2] * dt)
      s.setXYZ(i, this.base[i] * (.6 + k * 1.1), Math.min(1, k * 8) * (1 - k) * .75, i + k * .8); if (k >= 1) this.base[i] = 0
    }
    p.needsUpdate = s.needsUpdate = true
    for (const f of this.stars) { f.t += dt; const k = f.t / .16; f.s.visible = k < 1; if (k < 1) { f.s.scale.setScalar(f.size * (.5 + Math.sqrt(k) * .8)); f.s.material.opacity = 1 - k * k } }
  }
}
export const impact = new Impact()

// ---------- โดมโล่ ----------
/** เกราะแสงลายหกเหลี่ยมด้านหน้าตัวละครตอนยกโล่ */
export function guardDome() {
  const u = { uTime: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color(.25, .6, 1) } }
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.05, 40, 24, 0, Math.PI, .35, 2.1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vV; varying vec2 vU; uniform float uTime, uK; uniform vec3 uC;
      float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.) * .5; p = abs(fract(p) - .5); return abs(max(p.x * 1.5 + p.y, p.y * 2.) - 1.); }
      void main(){ float f = pow(max(1. - abs(dot(vN, vV)), 0.), 2.), hx = smoothstep(.12, .0, hex(vU * vec2(14., 12.))), e = smoothstep(0., .12, vU.x) * smoothstep(1., .88, vU.x) * smoothstep(0., .15, vU.y) * smoothstep(1., .85, vU.y);
        float sweep = smoothstep(.1, 0., abs(fract(vU.y - uTime * .8) - .5));
        gl_FragColor = vec4(mix(uC, vec3(1.), f * .7) * (f * .7 + hx * (.18 + sweep * .5) + .05) * e * uK, 1.); }`,
  })); m.position.y = .75; m.visible = false; m.renderOrder = 6
  return { mesh: m, color: u.uC.value, tick: (dt: number, on: boolean) => { u.uTime.value += dt; u.uK.value += ((on ? 1 : 0) - u.uK.value) * Math.min(1, 14 * dt); m.visible = u.uK.value > .02; m.scale.setScalar(.8 + u.uK.value * .2) } }
}

// ---------- วงบนพื้น ----------
const FLAT_VS = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
/** วงคลื่นกระแทก: ขอบหน้าคมสว่าง หางจาง uK 0..1 */
export const shockMat = (color: THREE.Color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: color }, uK: { value: 0 } }, vertexShader: FLAT_VS,
  fragmentShader: `varying vec2 vP; uniform vec3 uColor; uniform float uK;
    void main(){ float r = length(vP), a = atan(vP.y, vP.x); float n = sin(a * 23.) * .5 + sin(a * 41. + 2.) * .5; float w = smoothstep(.45 + n * .08, .94, r) * smoothstep(1., .96, r);
      gl_FragColor = vec4((uColor * w * w + vec3(1.) * smoothstep(.88, .95, r) * smoothstep(1., .96, r) * .5) * (1. - uK) * 1.5, 1.); }`,
})
/** วงเตือนจุดตก: ขอบแดงคม ลายเฉียงวิ่ง และพื้นในค่อย ๆ เต็มจนถึงเวลาตก */
export const dangerMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uFill: { value: 0 }, uLock: { value: 0 } }, vertexShader: FLAT_VS,
  fragmentShader: `varying vec2 vP; uniform float uTime, uFill, uLock;
    void main(){ float r = length(vP); if (r > 1.) discard; float edge = smoothstep(.93, .955, r), fill = smoothstep(uFill, uFill - .03, r), st = smoothstep(.4, .6, sin((vP.x + vP.y) * 26. - uTime * 6.) * .5 + .5);
      float blink = uLock * (sin(uTime * 40.) * .5 + .5);
      vec3 c = mix(vec3(.85,.04,.03), vec3(1.,.3,.1), blink * .7); gl_FragColor = vec4(c * (1. + edge * .5), max(edge * .95, .22 + fill * .3 + st * .12 * r + blink * .15)); }`,
})

// ---------- เอฟเฟกต์สกิลฮีโร่ ----------
const POLAR = `float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }`
const UV_VS = 'varying vec2 vU; varying vec3 vL; void main(){ vU = uv; vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
const addMat = (frag: string, u: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: UV_VS, fragmentShader: `varying vec2 vU; varying vec3 vL; uniform float uK, uT; uniform vec3 uC; ${POLAR} ${frag}` })
const uni = () => ({ uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) } })
interface Timed { m: THREE.Mesh; u: ReturnType<typeof uni>; t: number; dur: number; size: number }

/** พื้นแตกเรืองแสง เศษหิน เปลวพุ่ง พายุหมุน กรวยพุ่ง ละอองแสง และแสงวาบ ของสกิลทุกท่า */
class SkillFx {
  root = new THREE.Group()
  /** ให้หญ้าราบ: ตำแหน่ง รัศมี เวลาที่เหลือ */
  flat = { at: new THREE.Vector3(), r: 0, t: 0 }
  private cracks: Timed[] = []; private crowns: Timed[] = []; private rings: Timed[] = []; private ci = 0; private wi = 0; private ri = 0
  private rocks: THREE.InstancedMesh; private rk: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; t: number; s: number }[] = []; private rn = 0
  private swirl = new THREE.Group(); private su = uni(); private swirlOn = false
  private cone: THREE.Mesh; private cu = uni(); private coneOn = false
  private gu = uni(); private glow!: THREE.Mesh // วงแสงบนพื้นแทนไฟจริง (ไฟจริงทำให้ทุกพิกเซลช้าลงแม้ไม่ได้ใช้)
  private N = 700; private pts: THREE.Points; private mv = new Float32Array(this.N * 3); private ml = new Float32Array(this.N); private ms = new Float32Array(this.N).fill(1); private mi = 0; private mg = new Float32Array(this.N)
  constructor() {
    const timed = (geo: THREE.BufferGeometry, frag: string) => { const u = uni(), m = new THREE.Mesh(geo, addMat(frag, u)); m.visible = false; this.root.add(m); return { m, u, t: 9, dur: 1, size: 1 } }
    const disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), crown = new THREE.CylinderGeometry(1, .62, 1, 48, 1, true).translate(0, .5, 0)
    for (let i = 0; i < 6; i++) this.cracks.push(timed(disc, `void main(){ vec2 p = vU * 2. - 1.; float r = length(p), a = atan(p.y, p.x); if (r > 1.) discard;
      float c = 0.; for (int i = 0; i < 9; i++) { float f = float(i), an = f * .698 + hh(vec2(f, 3.)) * .5, len = .55 + hh(vec2(f, 7.)) * .45, d = a - an - (hn(vec2(r * 7., f * 9.)) - .5) * .5; d = abs(atan(sin(d), cos(d))) * r; c += smoothstep(.028 * (1.1 - r / len), .0, d) * step(r, len) + smoothstep(.1 * (1.1 - r / len), 0., d) * step(r, len) * .25; }
      float grow = smoothstep(uK * 9. + .02, uK * 9. - .15, r), fade = pow(1. - uK, 1.6); gl_FragColor = vec4((uC * c * 1.3 + vec3(1.) * c * c * .15 * (1. - uK) + uC * exp(-r * 5.) * .35 * (1. - uK)) * grow * fade, 1.); }`))
    for (let i = 0; i < 6; i++) this.crowns.push(timed(crown, `void main(){ float n = hn(vec2(vU.x * 26., vU.y * 2.5 - uT * 5.)) * .6 + hn(vec2(vU.x * 60., vU.y * 4. - uT * 9.)) * .4, h = vU.y;
      float a = smoothstep(h * 1.05, h * 1.05 + .25, n + .28 - h * .25) * (1. - uK) * smoothstep(0., .06, h); gl_FragColor = vec4(mix(uC, vec3(1.), pow(max(1. - h, 0.), 3.) * .1) * a * .42, 1.); }`))
    for (let i = 0; i < 14; i++) this.rings.push(timed(new THREE.PlaneGeometry(2, 2), 'void main(){ float r = length(vU * 2. - 1.); float w = smoothstep(.72, .95, r) * smoothstep(1., .95, r); gl_FragColor = vec4(mix(uC, vec3(1.), .1) * (w * .55 + smoothstep(.9, .95, r) * smoothstep(1., .97, r) * .6) * (1. - uK), 1.); }'))
    // พายุหมุนรอบตัว: แผ่นเส้นลมแนวนอน + กำแพงลม
    const sw = `void main(){ vec2 p = vU * 2. - 1.; float r = length(p), a = atan(p.y, p.x); float s = hn(vec2(fract(a / 6.2832 - uT * 2.6 + r * .35) * 14., r * 12.)); float w = smoothstep(.32, .95, r) * smoothstep(1., .93, r); gl_FragColor = vec4(mix(uC, vec3(1.), .1) * (smoothstep(.55, .9, s) * w * .55 + smoothstep(.93, .97, r) * smoothstep(1., .98, r) * .35) * uK, 1.); }`
    for (const [y, s] of [[.35, 2.5], [.75, 3], [1.1, 2.7]] as const) { const d = new THREE.Mesh(disc, addMat(sw, this.su)); d.position.y = y; d.scale.setScalar(s); d.rotation.y = y * 5; this.swirl.add(d) }
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.3, 2, 48, 1, true).translate(0, 1, 0), addMat('void main(){ float s = hn(vec2(fract(vU.x + vU.y * .3 - uT * 1.9) * 26., vU.y * 7.)); gl_FragColor = vec4(uC * smoothstep(.62, .95, s) * smoothstep(0., .2, vU.y) * smoothstep(1., .3, vU.y) * uK * .7, 1.); }', this.su)); this.swirl.add(wall); this.swirl.visible = false; this.root.add(this.swirl)
    // กรวยพลังตอนพุ่ง ปลายชี้ไปข้างหน้า
    this.cone = new THREE.Mesh(new THREE.ConeGeometry(.85, 3, 40, 8, true).rotateX(Math.PI / 2), addMat('void main(){ float s = hn(vec2(vU.x * 22., vU.y * 3. + uT * 11.)), n = smoothstep(.45, .9, s); gl_FragColor = vec4((uC * n * (.25 + vU.y) + vec3(1.) * pow(vU.y, 6.) * .35 + uC * .12) * smoothstep(0., .45, vU.y) * uK, 1.); }', this.cu)); this.cone.visible = false; this.root.add(this.cone)
    this.rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x9a7a5c, roughness: 1, flatShading: true }), 36); this.rocks.castShadow = true; this.rocks.frustumCulled = false; this.rocks.count = 36
    for (let i = 0; i < 36; i++) { this.rk.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), t: 9, s: 0 }); this.rocks.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)) } this.root.add(this.rocks)
    const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['color', 3], ['aS', 1]] as const) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(this.N * k), k))
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 700 } }, vertexShader: 'attribute float aS; attribute vec3 color; varying vec3 vC; uniform float uH; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = aS * uH / -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(vC * a * a * 1.6 + vec3(1.) * pow(a, 5.) * .5 * step(.02, vC.r + vC.g + vC.b), 1.); }' })); this.pts.frustumCulled = false; this.root.add(this.pts)
    this.glow = new THREE.Mesh(disc, addMat('void main(){ float r = length(vU * 2. - 1.), f = max(0., 1. - r); gl_FragColor = vec4(uC * f * f * uK, 1.); }', this.gu)); this.glow.visible = false; this.root.add(this.glow)
  }
  private fire(list: Timed[], i: number, at: THREE.Vector3, size: number, dur: number, c: THREE.ColorRepresentation) { const e = list[i % list.length]; e.t = 0; e.dur = dur; e.size = size; e.m.position.copy(at); e.u.uC.value.set(c); e.m.visible = true; return e }
  flash(at: THREE.Vector3, c: THREE.ColorRepresentation, power: number) { this.gu.uC.value.set(c); this.gu.uK.value = Math.min(.9, power * .07); this.glow.scale.setScalar(2.5 + power * .25); this.glow.position.set(at.x, .16, at.z); this.glow.visible = true }
  /** ดาบกระแทกพื้น: พื้นแตก เปลวพุ่งเป็นมงกุฎ หินกระเด็น หญ้าราบ */
  slam(at: THREE.Vector3, r: number, c: THREE.ColorRepresentation, power = 1) {
    const g = at.clone().setY(.13); const k = this.fire(this.cracks, this.ci++, g, r, 1.9, c); k.m.rotation.y = Math.random() * 6
    this.fire(this.crowns, this.wi++, g.setY(.02), r * .8, .55, c); this.flash(at, c, 9 * power); this.flat.at.copy(at); this.flat.r = r * 1.05; this.flat.t = 1.1
    this.pulse(at, r * 1.5, c)
    for (let i = 0; i < 14 * power; i++) { const q = this.rk[this.rn = (this.rn + 1) % 36], a = Math.random() * 6.283, s = 2 + Math.random() * 4; q.p.set(at.x + Math.cos(a) * r * .3, .1, at.z + Math.sin(a) * r * .3); q.v.set(Math.cos(a) * s, 4 + Math.random() * 6, Math.sin(a) * s); q.r.randomDirection().multiplyScalar(9); q.t = 0; q.s = .06 + Math.random() * .15 }
    this.motes(at.clone().setY(.3), Math.round(22 * power), c, 8, .5, .9, -1.5); impact.dust(at, 9, r * 1.8, .7, 0xd9c19a, r * .3)
  }
  /** วงแหวนลมตั้งฉากกับทิศพุ่ง */
  ring(at: THREE.Vector3, yaw: number, size: number, c: THREE.ColorRepresentation) { this.fire(this.rings, this.ri++, at, size, .32, c).m.rotation.set(0, yaw, 0) }
  /** วงแสงแผ่ราบกับพื้น */
  pulse(at: THREE.Vector3, size: number, c: THREE.ColorRepresentation) { const e = this.fire(this.rings, this.ri++, at.clone().setY(.2), size, .45, c); e.m.rotation.set(-Math.PI / 2, 0, 0) }
  /** ละอองแสง: up = แรงลอยขึ้น (ลบ = ตก) */
  motes(at: THREE.Vector3, n: number, c: THREE.ColorRepresentation, speed: number, spread = .3, life = .8, up = 1.5) {
    const p = this.pts.geometry.attributes.position as THREE.BufferAttribute, col = this.pts.geometry.attributes.color as THREE.BufferAttribute, C = new THREE.Color(c), d = new THREE.Vector3()
    for (let i = 0; i < n; i++) { const k = this.mi = (this.mi + 1) % this.N; d.randomDirection(); p.setXYZ(k, at.x + d.x * spread, at.y + d.y * spread, at.z + d.z * spread); d.randomDirection(); d.y = Math.abs(d.y); this.mv.set([d.x * speed, d.y * speed, d.z * speed], k * 3); col.setXYZ(k, C.r, C.g, C.b); this.ml[k] = 0; this.ms[k] = life * (.6 + Math.random() * .7); this.mg[k] = up * 3 } col.needsUpdate = true
  }
  spin(on: boolean, at: THREE.Vector3, c: THREE.ColorRepresentation) { this.swirlOn = on; if (on) { this.swirl.position.copy(at); this.su.uC.value.set(c) } }
  dash(on: boolean, at: THREE.Vector3, yaw: number, c: THREE.ColorRepresentation, wide = 1) { this.coneOn = on; if (on) { this.cone.position.set(at.x + Math.sin(yaw) * .35, .85, at.z + Math.cos(yaw) * .35); this.cone.rotation.y = yaw; this.cone.scale.set(wide, wide, wide > 1 ? .5 : 1.5); this.cu.uC.value.set(c) } }
  /** โชว์ทุกอย่างครั้งหนึ่งตอนโหลด เพื่อเตรียม shader */
  warm(v: boolean) { for (const e of [...this.cracks, ...this.crowns, ...this.rings]) e.m.visible = v; this.swirl.visible = this.cone.visible = this.glow.visible = v }
  update(dt: number, viewH: number) {
    for (const [list, kind] of [[this.cracks, 0], [this.crowns, 1], [this.rings, 2]] as const) for (const e of list) {
      if (!e.m.visible) continue; e.t += dt; const k = e.t / e.dur; e.u.uK.value = Math.min(1, k); e.u.uT.value += dt; const o = 1 - (1 - Math.min(1, k)) ** 3
      if (kind === 0) e.m.scale.setScalar(e.size); else if (kind === 1) e.m.scale.set(e.size * (.35 + o * .75), 2.4 * (.3 + o * .7), e.size * (.35 + o * .75)); else e.m.scale.setScalar(e.size * (.25 + o * .75)); if (k >= 1) e.m.visible = false
    }
    const go = (u: ReturnType<typeof uni>, on: boolean, o: THREE.Object3D, up: number) => { u.uT.value += dt; u.uK.value += ((on ? 1 : 0) - u.uK.value) * Math.min(1, up * dt); o.visible = u.uK.value > .02 }
    go(this.su, this.swirlOn, this.swirl, 14); go(this.cu, this.coneOn, this.cone, 20)
    this.gu.uK.value *= Math.pow(.01, dt); if (this.gu.uK.value < .01) this.glow.visible = false; this.flat.t -= dt
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3()
    this.rk.forEach((r, i) => { if (r.t > 2) return; r.t += dt; r.v.y -= 20 * dt; r.p.addScaledVector(r.v, dt); if (r.p.y < .06) { r.p.y = .06; r.v.y *= -.35; r.v.x *= .6; r.v.z *= .6 } const s = r.s * Math.max(0, Math.min(1, (1.8 - r.t) * 3)); M.compose(r.p, q.setFromEuler(E.set(r.r.x * r.t, r.r.y * r.t, r.r.z * r.t)), S.setScalar(s)); this.rocks.setMatrixAt(i, M) }); this.rocks.instanceMatrix.needsUpdate = true
    const p = this.pts.geometry.attributes.position as THREE.BufferAttribute, a = this.pts.geometry.attributes.aS as THREE.BufferAttribute, drag = Math.pow(.12, dt); (this.pts.material as THREE.ShaderMaterial).uniforms.uH.value = viewH
    for (let i = 0; i < this.N; i++) { const k = (this.ml[i] += dt) / this.ms[i]; if (k >= 1) { a.setX(i, 0); continue } this.mv[i * 3] *= drag; this.mv[i * 3 + 2] *= drag; this.mv[i * 3 + 1] = this.mv[i * 3 + 1] * drag + this.mg[i] * dt; p.setXYZ(i, p.getX(i) + this.mv[i * 3] * dt, Math.max(.05, p.getY(i) + this.mv[i * 3 + 1] * dt), p.getZ(i) + this.mv[i * 3 + 2] * dt); a.setX(i, .17 * (1 - k) * (.6 + (i % 5) * .15)) }
    p.needsUpdate = a.needsUpdate = true
  }
}
export const skillFx = new SkillFx()

/** ร่างแสงโปร่งใส เห็นชัดที่ขอบ (เงาตามตัวของฮีโร่ และเทพธิดา) */
export const spiritMat = (color: THREE.ColorRepresentation) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: 0 }, uT: { value: 0 } },
  vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying float vF; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 mv = modelViewMatrix * vec4(transformed, 1.); vec3 n = normalize(normalMatrix * objectNormal); vF = pow(clamp(1. - abs(dot(n, normalize(-mv.xyz))), 0., 1.), 2.2); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying float vF; uniform vec3 uC; uniform float uA; void main(){ gl_FragColor = vec4(uC * (vF * .9 + .06) * uA, 1.); }',
})
