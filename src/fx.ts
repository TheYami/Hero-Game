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
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 9; this.root.add(s); this.stars.push({ s, t: 1, size: 1 }) }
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
  const u = { uTime: { value: 0 }, uK: { value: 0 } }
  const m = new THREE.Mesh(new THREE.SphereGeometry(1.05, 40, 24, 0, Math.PI, .35, 2.1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'varying vec3 vN, vV; varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vV; varying vec2 vU; uniform float uTime, uK;
      float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.) * .5; p = abs(fract(p) - .5); return abs(max(p.x * 1.5 + p.y, p.y * 2.) - 1.); }
      void main(){ float f = pow(max(1. - abs(dot(vN, vV)), 0.), 2.), hx = smoothstep(.12, .0, hex(vU * vec2(14., 12.))), e = smoothstep(0., .12, vU.x) * smoothstep(1., .88, vU.x) * smoothstep(0., .15, vU.y) * smoothstep(1., .85, vU.y);
        float sweep = smoothstep(.1, 0., abs(fract(vU.y - uTime * .8) - .5));
        gl_FragColor = vec4(mix(vec3(.25,.6,1.), vec3(.8,.95,1.), f) * (f * .7 + hx * (.18 + sweep * .5) + .05) * e * uK, 1.); }`,
  })); m.position.y = .75; m.visible = false; m.renderOrder = 6
  return { mesh: m, tick: (dt: number, on: boolean) => { u.uTime.value += dt; u.uK.value += ((on ? 1 : 0) - u.uK.value) * Math.min(1, 14 * dt); m.visible = u.uK.value > .02; m.scale.setScalar(.8 + u.uK.value * .2) } }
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
