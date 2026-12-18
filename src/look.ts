// โทนภาพแบบเกาะลอยฟ้า: ขอบแสงรอบวัตถุ ท้องฟ้าดาว เปลวไฟ
import * as THREE from 'three'

/** ใส่แสงขอบ (rim light) ให้วัสดุมาตรฐาน ทำให้ตัวละครกับฉากลอยเด่นจากท้องฟ้า */
export function addRim(m: THREE.Material, color = 0x8fb8ff, power = 3, strength = .55) {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.rim) return
  m.userData.rim = true
  m.onBeforeCompile = s => {
    s.uniforms.uRim = { value: new THREE.Color(color).multiplyScalar(strength) }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), ${power.toFixed(1)});`)
  }
  m.customProgramCacheKey = () => 'rim' + color + power + strength
}
export function rimAll(o: THREE.Object3D, color?: number, power?: number, strength?: number) {
  o.traverse(c => { const m = (c as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => addRim(x, color, power, strength)) })
}

/** ท้องฟ้า: ไล่สีม่วงลึก มีเนบิวลาและดาวกะพริบ */
export function sky() {
  const g = new THREE.Group()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform float uTime;
      float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float y = vDir.y;
        vec3 c = mix(vec3(.05,.03,.16), vec3(.16,.08,.32), smoothstep(-.4,.5,y));
        c = mix(c, vec3(.03,.10,.24), smoothstep(.45,1.0,y));
        float f = n(vDir*3.0)*.55 + n(vDir*7.0)*.3 + n(vDir*15.0)*.15;
        c += vec3(.55,.18,.62) * smoothstep(.55,.85,f) * .55 * (1.0 - abs(y));
        c += vec3(.12,.42,.72) * smoothstep(.6,.9,n(vDir*4.0+5.0)) * .35;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  g.add(dome)
  const n = 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(380); pos.set([v.x, v.y, v.z], i * 3)
    const c = new THREE.Color().setHSL(Math.random() < .5 ? .6 : .12, .5, .75 + Math.random() * .25); col.set([c.r, c.g, c.b], i * 3); size[i] = Math.random() ** 3 * 5 + 1
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uTime;
      void main(){ vC = color * (.65 + .35 * sin(uTime * (1.0 + size) + position.x)); vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * 1.6; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float a = smoothstep(.5, 0.0, length(d)); a += smoothstep(.06, 0.0, abs(d.x)) * smoothstep(.5,0.,abs(d.y)) * .5 + smoothstep(.06,0.,abs(d.y)) * smoothstep(.5,0.,abs(d.x)) * .5; gl_FragColor = vec4(vC * a, a); }',
  }))
  g.add(stars)
  return { group: g, tick: (t: number) => { (stars.material as THREE.ShaderMaterial).uniforms.uTime.value = t } }
}

/** จุดแสงกลม ๆ นุ่ม ๆ สำหรับเปลวไฟและประกาย */
export function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

/** เปลวไฟแบบอนุภาค + ไฟส่องสว่างที่สั่นไหว */
export class Flame {
  group = new THREE.Group(); light: THREE.PointLight
  private pts: THREE.Points; private life: Float32Array; private vel: Float32Array; private seed: Float32Array; private n: number
  constructor(private o: { n: number; r: number; h: number; size: number; light: number; dist: number; sparks?: boolean }, dot: THREE.Texture) {
    const n = this.n = o.n, geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1))
    this.life = new Float32Array(n).map(() => Math.random()); this.vel = new Float32Array(n * 3); this.seed = new Float32Array(n).map(() => Math.random())
    this.pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uMap: { value: dot }, uScale: { value: 400 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float uScale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec3 vC; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vC * t.a, t.a); }',
    }))
    this.pts.frustumCulled = false; this.group.add(this.pts)
    this.light = new THREE.PointLight(0xff9a48, o.light, o.dist, 1.6); this.light.position.y = o.h * .45; this.group.add(this.light)
  }
  tick(dt: number, t: number) {
    const o = this.o, p = this.pts.geometry.attributes.position as THREE.BufferAttribute, c = this.pts.geometry.attributes.color as THREE.BufferAttribute, s = this.pts.geometry.attributes.size as THREE.BufferAttribute
    for (let i = 0; i < this.n; i++) {
      const spark = o.sparks && this.seed[i] < .12, span = spark ? 1.9 : .75 + this.seed[i] * .5
      this.life[i] += dt / span
      if (this.life[i] >= 1) { this.life[i] = 0; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * o.r; p.setXYZ(i, Math.cos(a) * r, 0, Math.sin(a) * r); this.vel.set([(Math.random() - .5) * .3, o.h * (spark ? 1.6 : .9 + Math.random() * .6), (Math.random() - .5) * .3], i * 3) }
      const l = this.life[i], x = p.getX(i), z = p.getZ(i)
      p.setXYZ(i, x + (this.vel[i * 3] - x * (spark ? 0 : 1.6)) * dt + Math.sin(t * 3 + i) * dt * (spark ? .6 : .08), p.getY(i) + this.vel[i * 3 + 1] * dt, z + (this.vel[i * 3 + 2] - z * (spark ? 0 : 1.6)) * dt)
      const col = spark ? new THREE.Color(1, .75, .35) : new THREE.Color().setHSL(.1 - l * .09, 1, .5 - l * .26)
      const fade = spark ? (1 - l) : Math.sin(Math.min(1, l * 1.2) * Math.PI) * (1 - l * .5)
      c.setXYZ(i, col.r * fade * .55, col.g * fade * .55, col.b * fade * .55); s.setX(i, spark ? .09 : o.size * (1 - l * .7))
    }
    p.needsUpdate = c.needsUpdate = s.needsUpdate = true
    this.light.intensity = this.o.light * (.82 + Math.sin(t * 11) * .07 + Math.sin(t * 23.7) * .05 + Math.sin(t * 5.3) * .06)
  }
}
