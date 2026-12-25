// โทนภาพแบบเกาะลอยฟ้า: ขอบแสงรอบวัตถุ ท้องฟ้าดาว เปลวไฟ
import * as THREE from 'three'

/** มองทะลุสิ่งที่บัง: ส่วนของฉากที่อยู่ระหว่างกล้องกับตัวเราหายเป็นจุดตะแกรง กล้องจึงไม่ต้องขยับหนี (พื้นไม่หาย) */
export const sight = { uEye: { value: new THREE.Vector3() }, uSee: { value: 0 } }
export function seeThrough(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, floor = .7) {
  Object.assign(s.uniforms, sight)
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee;').replace('#include <project_vertex>', `#include <project_vertex>
    vec4 seeP = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      seeP = instanceMatrix * seeP;
    #endif
    vSee = (modelMatrix * seeP).xyz;`)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee; uniform vec3 uEye; uniform float uSee;').replace('#include <color_fragment>', `#include <color_fragment>
    if (uSee > .5 && vSee.y > ${floor.toFixed(2)}) {
      vec3 seeA = uEye - cameraPosition, seeD = vSee - cameraPosition; float seeL = length(seeA); seeA /= seeL; float seeK = dot(seeD, seeA), seeR = length(seeD - seeA * seeK) / max(seeK, .01);
      float gone = max(smoothstep(seeL * .98, seeL * .87, seeK) * smoothstep(.62, .4, seeR), smoothstep(seeL * .62, seeL * .45, seeK));
      vec2 sp = mod(floor(gl_FragCoord.xy), 4.); if (mod(sp.x * 2. + sp.y * 3. + floor(sp.y * .5) * 5., 8.) / 8. < gone) discard;
    }`)
}

/** ใส่แสงขอบ (rim light) ให้วัสดุมาตรฐาน ทำให้ตัวละครกับฉากลอยเด่นจากท้องฟ้า */
export function addRim(m: THREE.Material, color = 0x8fb8ff, power = 3, strength = .55, clear = false) {
  if (!(m instanceof THREE.MeshStandardMaterial) || m.userData.rim) return
  m.userData.rim = true
  m.onBeforeCompile = s => {
    if (clear) seeThrough(s)
    s.uniforms.uRim = { value: new THREE.Color(color).multiplyScalar(strength) }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += uRim * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), ${power.toFixed(1)});`)
  }
  m.customProgramCacheKey = () => 'rim' + color + power + strength + clear
}
export function rimAll(o: THREE.Object3D, color?: number, power?: number, strength?: number) {
  o.traverse(c => { const m = (c as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => addRim(x, color, power, strength, true)) })
}

const NOISE = `float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ return n(p)*.5 + n(p*2.1+3.)*.27 + n(p*4.3+7.)*.15 + n(p*8.7+1.)*.08; }`

/** อารมณ์แสงของแต่ละโซน: ลานกองไฟ = คืนพลบ · ลานบอส = แดดเย็นสีทอง */
export interface Mood {
  zenith: number; mid: number; horizon: number; below: number; nebula: number; stars: number
  sun: number; sunDir: [number, number, number]; sunPower: number; hemiSky: number; hemiGround: number; hemi: number
  fog: number; /** ความหนาหมอก (ไม่ใส่ = บาง) */ dense?: number; cloudLit: number; cloudShade: number; env: number
}
export const MOODS: Record<'camp' | 'arena' | 'kingdom' | 'siege' | 'ruins' | 'forest' | 'village' | 'villageDay' | 'moor' | 'moorDay' | 'port' | 'portDay' | 'coast' | 'coastDay' | 'ship' | 'shipDay', Mood> = {
  camp: { zenith: 0x070b2a, mid: 0x2b2468, horizon: 0x86559c, below: 0x372e6c, nebula: .8, stars: 1, sun: 0xb4c4ff, sunDir: [-14, 24, 12], sunPower: 1.45, hemiSky: 0x7f8cf0, hemiGround: 0x322c58, hemi: .85, fog: 0x443a80, cloudLit: 0x9a80c8, cloudShade: 0x4a3c86, env: .55 },
  arena: { zenith: 0x2b3f9c, mid: 0x8a6fd0, horizon: 0xffb27a, below: 0xe79a9a, nebula: .35, stars: .35, sun: 0xffdca8, sunDir: [-16, 19, -11], sunPower: 2.9, hemiSky: 0x98a4ff, hemiGround: 0x5a6a48, hemi: .85, fog: 0xb088b0, cloudLit: 0xffe0c4, cloudShade: 0x9a72b4, env: .55 },
  ruins: { zenith: 0x3c5488, mid: 0x9a94b4, horizon: 0xffc692, below: 0xc0a8a0, nebula: .08, stars: .12, sun: 0xffd09a, sunDir: [-16, 15, 9], sunPower: 2.5, hemiSky: 0xb0b8dc, hemiGround: 0x6a5a54, hemi: .95, fog: 0xc0aca8, cloudLit: 0xffe0c0, cloudShade: 0x9a88a0, env: .5 },
  kingdom: { zenith: 0x2a74d8, mid: 0x6cb4f2, horizon: 0xa8d4fa, below: 0x8cc0f0, nebula: .05, stars: 0, sun: 0xfff0d0, sunDir: [14, 22, 12], sunPower: 2.8, hemiSky: 0xb4d4ff, hemiGround: 0x7a8a58, hemi: 1.05, fog: 0xb8d8f8, cloudLit: 0xffffff, cloudShade: 0xa8c4e8, env: .6 },
  forest: { zenith: 0x123a5c, mid: 0x2f7f86, horizon: 0x9ce0b0, below: 0x4a9a88, nebula: .25, stars: .3, sun: 0xffe6b0, sunDir: [-13, 21, -9], sunPower: 2.5, hemiSky: 0x8ad8d8, hemiGround: 0x3f6a4a, hemi: 1.05, fog: 0x4f9a90, dense: .0175, cloudLit: 0xb8f0d8, cloudShade: 0x3f8a8a, env: .5 },
  village: { zenith: 0x3a3858, mid: 0x5c5878, horizon: 0x8c86a4, below: 0x6a6484, nebula: .1, stars: 0, sun: 0xc0c0e0, sunDir: [-12, 22, 10], sunPower: 1.15, hemiSky: 0xa0a0c4, hemiGround: 0x4a4658, hemi: 1.15, fog: 0x7a7494, dense: .042, cloudLit: 0xa09abc, cloudShade: 0x5a5478, env: .42 },
  villageDay: { zenith: 0x3a86dc, mid: 0x8cc4f0, horizon: 0xffe0b0, below: 0xa8d0e8, nebula: 0, stars: 0, sun: 0xffecc4, sunDir: [-13, 22, 11], sunPower: 2.2, hemiSky: 0xb4d0f4, hemiGround: 0x6a7a50, hemi: .85, fog: 0xc4dcec, cloudLit: 0xffffff, cloudShade: 0xb4c8e0, env: .55 },
  moor: { zenith: 0x1c1c3c, mid: 0x3c3a60, horizon: 0x746c98, below: 0x4a4670, nebula: .15, stars: .1, sun: 0xb4c0f0, sunDir: [-12, 22, -10], sunPower: 1.35, hemiSky: 0x8c90c4, hemiGround: 0x3c3a50, hemi: 1.15, fog: 0x5a5680, dense: .036, cloudLit: 0x8a84b0, cloudShade: 0x3c3860, env: .4 },
  moorDay: { zenith: 0x3c6cb0, mid: 0x9ab4d8, horizon: 0xffd8a0, below: 0xb0b8c0, nebula: 0, stars: 0, sun: 0xffe0ac, sunDir: [-13, 19, -10], sunPower: 2.6, hemiSky: 0xb4c8ec, hemiGround: 0x6a6a50, hemi: 1.05, fog: 0xb4bccc, dense: .0165, cloudLit: 0xffecd0, cloudShade: 0xa0a8c4, env: .5 },
  port: { zenith: 0x2c4468, mid: 0x5a7490, horizon: 0xd8a890, below: 0x5a7488, nebula: .08, stars: 0, sun: 0xffd4b0, sunDir: [-15, 18, 12], sunPower: 1.7, hemiSky: 0x9ab8d4, hemiGround: 0x4a5058, hemi: 1.1, fog: 0x7c94a8, dense: .02, cloudLit: 0xe0b8a8, cloudShade: 0x566c88, env: .45 },
  portDay: { zenith: 0x2a7ad8, mid: 0x7cc4f4, horizon: 0xffe8c0, below: 0x8cd0e8, nebula: 0, stars: 0, sun: 0xfff0cc, sunDir: [-14, 22, 11], sunPower: 2.4, hemiSky: 0xb8dcf8, hemiGround: 0x7a7a60, hemi: .85, fog: 0xbce0f0, cloudLit: 0xffffff, cloudShade: 0xb0cce4, env: .55 },
  coast: { zenith: 0x26405c, mid: 0x54788c, horizon: 0xc8b0a0, below: 0x507484, nebula: .08, stars: 0, sun: 0xffdcc0, sunDir: [-14, 20, 11], sunPower: 1.8, hemiSky: 0x98bccc, hemiGround: 0x5a5648, hemi: 1.1, fog: 0x7898a4, dense: .02, cloudLit: 0xd8c0b4, cloudShade: 0x50708a, env: .45 },
  coastDay: { zenith: 0x2a7ad8, mid: 0x84c8f0, horizon: 0xffe8c0, below: 0x8cd0e8, nebula: 0, stars: 0, sun: 0xfff0cc, sunDir: [-14, 21, 11], sunPower: 2.4, hemiSky: 0xb8dcf8, hemiGround: 0x8a8060, hemi: .85, fog: 0xbce0f0, dense: .009, cloudLit: 0xffffff, cloudShade: 0xb0cce4, env: .55 },
  ship: { zenith: 0x141c34, mid: 0x2c4058, horizon: 0x5c7c8c, below: 0x28404c, nebula: .1, stars: 0, sun: 0xe0e0dc, sunDir: [-13, 22, 8], sunPower: 1.9, hemiSky: 0xa4b0b4, hemiGround: 0x5a4c44, hemi: 1.25, fog: 0x3c5468, dense: .013, cloudLit: 0x6c8498, cloudShade: 0x263448, env: .42 },
  shipDay: { zenith: 0x2a6cc8, mid: 0x88c0ec, horizon: 0xffdca8, below: 0x84c4dc, nebula: 0, stars: 0, sun: 0xffe8bc, sunDir: [-13, 20, 8], sunPower: 2.3, hemiSky: 0xb4d8f4, hemiGround: 0x6a6450, hemi: .9, fog: 0xb8d8e8, cloudLit: 0xfff4e4, cloudShade: 0xa8c4dc, env: .55 },
  siege: { zenith: 0x0a0308, mid: 0x3c0c14, horizon: 0xe8441c, below: 0x5a1410, nebula: .5, stars: .1, sun: 0xff7a4a, sunDir: [-10, 18, -14], sunPower: 1.5, hemiSky: 0xb88a98, hemiGround: 0x4a2420, hemi: 1.15, fog: 0x5a1a18, cloudLit: 0xc04a2a, cloudShade: 0x2a0a10, env: .45 },
}

/** ท้องฟ้า: ไล่สีตามโซน เนบิวลา ดวงอาทิตย์ ดาวกะพริบ ดาวเคราะห์มีวงแหวน และทะเลเมฆใต้เกาะ */
export function sky() {
  const g = new THREE.Group(), C = () => ({ value: new THREE.Color() })
  const u = { uTime: { value: 0 }, uZenith: C(), uMid: C(), uHor: C(), uBelow: C(), uSun: C(), uDir: { value: new THREE.Vector3(0, 1, 0) }, uNeb: { value: 1 }, uLit: C(), uShade: C(), uStars: { value: 1 } }
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform float uTime, uNeb; uniform vec3 uZenith, uMid, uHor, uBelow, uSun, uDir; ${NOISE}
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 c = mix(uHor, uMid, smoothstep(-.02, .28, y)); c = mix(c, uZenith, smoothstep(.2, .8, y)); c = mix(c, uBelow, smoothstep(.0, -.25, y));
        float s = max(dot(d, uDir), 0.);
        c += uSun * (pow(s, 6.) * .22 + pow(s, 60.) * .5 + smoothstep(.9985, .9992, s) * 3.);
        float f = fbm(d * 3.2), g = fbm(d * 5. + 9.);
        c += (mix(vec3(.75,.2,.62), vec3(.2,.5,.95), g) * smoothstep(.48, .8, f) * .55 + vec3(.9,.7,1.) * smoothstep(.62,.85,f*g*2.2) * .35) * uNeb * smoothstep(-.1, .35, y);
        // ริ้วเมฆบางใกล้ขอบฟ้า
        float st = fbm(vec3(d.x * 3., y * 22., d.z * 3.) + vec3(uTime * .004, 0., 0.));
        c = mix(c, uHor * 1.25 + .05, smoothstep(.5, .75, st) * smoothstep(.0, .08, y) * smoothstep(.42, .12, y) * .55);
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), domeMat); dome.renderOrder = -10; g.add(dome)
  const n = 2600, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(380); pos.set([v.x, v.y, v.z], i * 3)
    const c = new THREE.Color().setHSL(Math.random() < .5 ? .6 : .12, .5, .75 + Math.random() * .25); col.set([c.r, c.g, c.b], i * 3); size[i] = Math.random() ** 3 * 5 + 1
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float uTime, uStars;
      void main(){ vC = color * (.65 + .35 * sin(uTime * (1.0 + size) + position.x)) * uStars * smoothstep(-20., 90., position.y); vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * 1.6; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float a = smoothstep(.5, 0.0, length(d)); a += smoothstep(.06, 0.0, abs(d.x)) * smoothstep(.5,0.,abs(d.y)) * .5 + smoothstep(.06,0.,abs(d.y)) * smoothstep(.5,0.,abs(d.x)) * .5; gl_FragColor = vec4(vC * a, a); }',
  })); g.add(stars)
  // ดาวเคราะห์: ลายแถบ ขอบบรรยากาศ ด้านมืดกลืนไปกับฟ้า
  for (const [x, y, z, r, c1, c2, ring] of [[-190, 105, -270, 38, 0xff9ad0, 0xffd9a8, true], [230, 60, -200, 16, 0x6fd0ff, 0xc8f4ff, false], [90, 130, 300, 14, 0xffd46a, 0xff9a6a, false], [-280, 45, 120, 20, 0xa78bff, 0xffb4e0, true]] as const) {
    const pm = new THREE.ShaderMaterial({
      uniforms: { ...u, uA: { value: new THREE.Color(c1) }, uB: { value: new THREE.Color(c2) } },
      vertexShader: 'varying vec3 vN, vP, vV; void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN, vP, vV; uniform vec3 uA, uB, uMid, uHor, uDir; ${NOISE}
        void main(){ float w = fbm(vP * 3.) * .5; float b = sin((vP.y + w * .35) * 16.) * .5 + .5; vec3 c = mix(uA, uB, b * .7 + w * .4);
          vec3 L = normalize(vec3(uDir.x, .5, .8)); float l = smoothstep(-.25, .9, dot(vN, L)), f = pow(clamp(1. - dot(vN, vV), 0., 1.), 2.5);
          gl_FragColor = vec4(mix(mix(uMid, c * .35, .35), c, l) + f * uHor * .7, 1.); }`,
    })
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), pm); p.position.set(x, y, z); p.rotation.set(.35, 0, .3); g.add(p)
    if (ring) {
      const rg = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 2.2, 96, 1), new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uB: { value: new THREE.Color(c2) }, uR: { value: r } },
        vertexShader: 'varying float vR; uniform float uR; void main(){ vR = (length(position.xy) / uR - 1.35) / .85; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
        fragmentShader: 'varying float vR; uniform vec3 uB; void main(){ float a = (.35 + .35 * sin(vR * 34.) + .3 * sin(vR * 13. + 1.)) * smoothstep(0., .08, vR) * smoothstep(1., .85, vR); gl_FragColor = vec4(uB, clamp(a, 0., 1.) * .6); }',
      })); rg.rotation.x = 1.25; p.add(rg)
    }
  }
  // ทะเลเมฆใต้เกาะ
  const cloud = new THREE.Mesh(new THREE.RingGeometry(1, 380, 64, 12).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 uLit, uShade, uHor; ${NOISE}
      void main(){ vec3 p = vec3(vW.xz * .028, uTime * .02) + vec3(uTime * .012, 0., 0.); float f = fbm(p), e = fbm(p + vec3(.12, .1, 0.)), d = length(vW.xz) / 380.;
        float lit = clamp(.45 + (f - e) * 4. + (f - .5) * .8, 0., 1.);
        vec3 c = mix(mix(uShade, uLit, lit), uHor, smoothstep(.15, .85, d));
        gl_FragColor = vec4(c, smoothstep(.36, .62, f + d * .25) * smoothstep(1., .6, d) * .95); }`,
  })); cloud.position.y = -19; cloud.renderOrder = -5
  const setMood = (m: Mood) => {
    u.uZenith.value.set(m.zenith); u.uMid.value.set(m.mid); u.uHor.value.set(m.horizon); u.uBelow.value.set(m.below); u.uNeb.value = m.nebula; u.uStars.value = m.stars; u.uLit.value.set(m.cloudLit); u.uShade.value.set(m.cloudShade); u.uSun.value.set(m.sun)
    u.uDir.value.set(...m.sunDir).setY(m.sunDir[1] * .45).normalize()
  }
  /** ภาพสะท้อนรอบตัวจากท้องฟ้าของโซนนั้น ใช้กับเกราะ มงกุฎ และเมือก */
  const bakeEnv = (r: THREE.WebGLRenderer, m: Mood) => {
    setMood(m); const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(r), d = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), domeMat); sc.add(d)
    const key = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(m.sun).multiplyScalar(14) })); key.position.set(...m.sunDir).normalize().multiplyScalar(30); sc.add(key)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: m.hemiGround })); floor.position.y = -6; sc.add(floor)
    const t = pm.fromScene(sc, .02).texture; pm.dispose(); return t
  }
  return { group: g, cloud, setMood, bakeEnv, tick: (t: number) => { u.uTime.value = t } }
}

/** แต่งสีภาพขั้นสุดท้าย: คอนทราสต์ อิ่มสี เงาอมม่วง ขอบมืด และขอบแดงตอนเลือดน้อย */
export const GRADE = {
  uniforms: { tDiffuse: { value: null }, uHurt: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uHurt; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(.299,.587,.114));
      c = mix(vec3(l), c, 1.1); c = mix(c, c * c * (3. - 2. * c), .28); c += vec3(.03,.0,.055) * (1. - smoothstep(0., .45, l)); c *= mix(vec3(1.), vec3(1.03,1.,.96), smoothstep(.5,1.,l));
      float v = length((vUv - .5) * vec2(1.05, .95)); c *= 1. - smoothstep(.42, .85, v) * .42; c = mix(c, vec3(.55,.02,.05), smoothstep(.35, .8, v) * uHurt);
      gl_FragColor = vec4(c, 1.); }`,
}

/** ดาวสี่แฉก: ประกายบอกจังหวะหลบและแสงวาบตอนฟันโดน */
export function starTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  x.fillStyle = '#fff'; x.beginPath()
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = i % 2 ? 9 : 62; x.lineTo(64 + Math.sin(a) * r, 64 - Math.cos(a) * r) }
  x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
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
  private body: THREE.Mesh; private time = { value: Math.random() * 9 }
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
    this.body = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: this.time, uSize: { value: new THREE.Vector2(o.r * 5.6, o.h * 1.25) } },
      // หันหากล้องเฉพาะแกนตั้ง
      vertexShader: 'varying vec2 vUv; uniform vec2 uSize; void main(){ vUv = uv; vec3 o = (modelMatrix * vec4(0.,0.,0.,1.)).xyz, f = cameraPosition - o; f.y = 0.; f = normalize(f); vec3 r = vec3(f.z, 0., -f.x); vec3 w = o + r * position.x * uSize.x + vec3(0., position.y * uSize.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
        void main(){ vec2 p = vec2((vUv.x - .5) * 2., clamp(vUv.y, 0., 1.)); float t = uTime;
          p.x += (n(vec3(p.x * 1.6, p.y * 2.4 - t * 2.2, t * .5)) - .5) * .75 * p.y;
          float w = .62 * pow(1. - p.y, .75) * smoothstep(-.12, .22, p.y), nz = n(vec3(p.x * 4., p.y * 4. - t * 3.6, t)) * .6 + n(vec3(p.x * 9., p.y * 7. - t * 5.5, t)) * .4;
          float d = w - abs(p.x) + (nz - .55) * .42 * (.35 + p.y);
          float a = smoothstep(.0, .05, d); if (a < .01) discard;
          vec3 c = mix(vec3(.95,.13,.03), vec3(1.5,.42,.06), smoothstep(.02,.14,d)); c = mix(c, vec3(1.9,1.05,.25), smoothstep(.14,.3,d)); c = mix(c, vec3(2.2,1.9,1.1), smoothstep(.3,.48,d) * (1. - p.y));
          gl_FragColor = vec4(c, a * smoothstep(1., .75, p.y)); }`,
    })); this.body.frustumCulled = false; this.body.position.y = -.05; this.group.add(this.body)
    this.light = new THREE.PointLight(0xff9a48, o.light, o.dist, 1.6); this.light.position.y = o.h * .45; if (o.light) this.group.add(this.light)
  }
  /** ขนาดเปลว 0 = ดับ */
  power(k: number) { const m = this.body.material as THREE.ShaderMaterial; m.uniforms.uSize.value.set(this.o.r * 5.6 * Math.max(.001, k), this.o.h * 1.25 * Math.max(.001, k)); this.body.visible = this.pts.visible = k > .03 }
  tick(dt: number, t: number) {
    this.time.value += dt
    const o = this.o, p = this.pts.geometry.attributes.position as THREE.BufferAttribute, c = this.pts.geometry.attributes.color as THREE.BufferAttribute, s = this.pts.geometry.attributes.size as THREE.BufferAttribute
    for (let i = 0; i < this.n; i++) {
      const spark = o.sparks && this.seed[i] < .12, span = spark ? 1.9 : .75 + this.seed[i] * .5
      this.life[i] += dt / span
      if (this.life[i] >= 1) { this.life[i] = 0; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * o.r; p.setXYZ(i, Math.cos(a) * r, 0, Math.sin(a) * r); this.vel.set([(Math.random() - .5) * .3, o.h * (spark ? 1.6 : .9 + Math.random() * .6), (Math.random() - .5) * .3], i * 3) }
      const l = this.life[i], x = p.getX(i), z = p.getZ(i)
      p.setXYZ(i, x + (this.vel[i * 3] - x * (spark ? 0 : 1.6)) * dt + Math.sin(t * 3 + i) * dt * (spark ? .6 : .08), p.getY(i) + this.vel[i * 3 + 1] * dt, z + (this.vel[i * 3 + 2] - z * (spark ? 0 : 1.6)) * dt)
      const col = spark ? new THREE.Color(1, .75, .35) : new THREE.Color().setHSL(.1 - l * .09, 1, .5 - l * .26)
      const fade = spark ? (1 - l) : Math.sin(Math.min(1, l * 1.2) * Math.PI) * (1 - l * .5)
      const f2 = fade * (spark ? .9 : .09); c.setXYZ(i, col.r * f2, col.g * f2, col.b * f2); s.setX(i, spark ? .09 : o.size * (1 - l * .7))
    }
    p.needsUpdate = c.needsUpdate = s.needsUpdate = true
    this.light.intensity = this.o.light * (.82 + Math.sin(t * 11) * .07 + Math.sin(t * 23.7) * .05 + Math.sin(t * 5.3) * .06)
  }
}
