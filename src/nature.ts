// ธรรมชาติที่สร้างด้วยโค้ดทั้งหมด: หญ้าลู่ลม/ล้มตามรอยเหยียบ ดอกไม้ ต้นไม้ใบฟู พุ่มไม้ หินมีมอส
import * as THREE from 'three'
import { seeThrough } from './look.ts'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hash, noise } from './island.ts'

/** uniform ที่ใช้ร่วมกันทุกใบหญ้าใบไม้ */
export const wind = { uTime: { value: 0 }, uPress: { value: null as THREE.Texture | null }, /** 0 = เขียวปกติ 1 = ไหม้เป็นเถ้า */ uBurn: { value: 0 } }
const BURN = (k: string) => `{ float bl = dot(diffuseColor.rgb, vec3(.35, .5, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, ${k}, uBurn); }`

// ---------- แผนที่รอยเหยียบ ----------
const EXT = 24, WRAP = EXT * 2
/** พิกัดบนแผนที่รอยเหยียบ: แมพใหญ่กว่าภาพให้วนซ้ำ (ช่องที่ซ้ำอยู่ไกลเกินสายตา) */
const wrapAt = (v: number) => v - Math.round(v / WRAP) * WRAP
/** ภาพเล็กมองจากด้านบน: ตรงไหนถูกเหยียบหญ้าล้ม แล้วค่อย ๆ ตั้งขึ้นเอง */
class PressMap {
  private rt = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false })
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-EXT, EXT, EXT, -EXT, -1, 1)
  private fade: THREE.Mesh; private inst: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4(); private c = new THREE.Color(); private clear = true
  constructor() {
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(EXT * 2, EXT * 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }))
    // ใช้ค่ามากสุด (MAX) รอยซ้อนกันจึงไม่เข้มเกิน 1
    this.inst = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'varying vec2 vP; varying float vS; void main(){ vP = position.xy; vS = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vP; varying float vS; void main(){ gl_FragColor = vec4(vec3(smoothstep(1.0, .62, length(vP)) * vS), 1.0); }',
    }), 96)
    this.inst.setColorAt(0, this.c); this.inst.frustumCulled = false; this.fade.renderOrder = 0; this.inst.renderOrder = 1
    this.scene.add(this.fade, this.inst); wind.uPress.value = this.rt.texture; this.rt.texture.wrapS = this.rt.texture.wrapT = THREE.RepeatWrapping
  }
  reset() { this.clear = true }
  stamp(x: number, z: number, r: number, s = 1) {
    x = wrapAt(x); z = wrapAt(z); this.put(x, z, r, s)
    const ox = Math.abs(x) + r > EXT ? x - Math.sign(x) * WRAP : 0, oz = Math.abs(z) + r > EXT ? z - Math.sign(z) * WRAP : 0
    if (ox) this.put(ox, z, r, s); if (oz) this.put(x, oz, r, s); if (ox && oz) this.put(ox, oz, r, s)
  }
  private put(x: number, z: number, r: number, s: number) {
    if (this.n >= 96) return
    this.m.makeScale(r, r, 1).setPosition(x, z, 0); this.inst.setMatrixAt(this.n, this.m); this.inst.setColorAt(this.n++, this.c.setRGB(s, s, s))
  }
  render(r: THREE.WebGLRenderer, dt: number) {
    this.inst.count = this.n; this.n = 0; this.inst.instanceMatrix.needsUpdate = true; this.inst.instanceColor!.needsUpdate = true
    ;(this.fade.material as THREE.MeshBasicMaterial).opacity = this.clear ? 1 : Math.min(1, dt * .9); this.clear = false
    const auto = r.autoClear, old = r.getRenderTarget(); r.autoClear = false; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(old); r.autoClear = auto
  }
}
export const press = new PressMap()

// ---------- สีพื้นหญ้า ----------
export interface Meadow {
  R: number
  /** สีหญ้า: มืด กลาง สว่าง และสีดิน */
  dark: THREE.ColorRepresentation; mid: THREE.ColorRepresentation; light: THREE.ColorRepresentation; soil: THREE.ColorRepresentation
  /** 0 = หญ้าเต็ม 1 = ดินโล่ง */
  dirt: (x: number, z: number) => number
  seed: number; clumps: number; flowers: number
  /** สูงของหญ้า */
  tall?: number
  /** แมพใหญ่: กว้างของภาพสีพื้น และขนาดช่องที่แบ่งหญ้าเป็นแปลง (การ์ดจอข้ามแปลงที่อยู่นอกจอ) */
  span?: number; tile?: number
  /** มีหญ้าตรงนี้ไหม */
  grows?: (x: number, z: number) => boolean
  /** แต้มสีเฉพาะที่ทับสีหญ้า */
  tone?: (x: number, z: number, c: THREE.Color) => void
}
/** สีหญ้า ณ จุดหนึ่ง ใช้ทั้งกับพื้นและใบหญ้า ทั้งสองจึงกลืนกันพอดี */
function painter(o: Meadow) {
  const a = new THREE.Color(o.dark), b = new THREE.Color(o.mid), c = new THREE.Color(o.light), out = new THREE.Color(), sd = o.seed * 13.7
  return (x: number, z: number) => {
    const n = noise(x * .16 + sd, z * .16) * .6 + noise(x * .45, z * .45 + sd) * .4, k = THREE.MathUtils.smoothstep(n, .2, .8)
    if (k < .5) out.copy(a).lerp(b, k * 2); else out.copy(b).lerp(c, k * 2 - 1); o.tone?.(x, z, out); return out
  }
}
const dirtAt = (o: Meadow, x: number, z: number) => { const d = o.dirt(x, z); return d > 0 ? THREE.MathUtils.clamp(d + (noise(x * 1.7 + o.seed, z * 1.7) - .5) * .7 * Math.min(1, d * 4), 0, 1) : 0 }

/** ผิวเกาะ: จานขอบมนไม่เรียบ พร้อมภาพสีพื้นที่อบไว้ */
export function groundTop(o: Meadow) {
  const W = o.span ?? EXT * 2.2, seg = 120, rings = 26, pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const a = i / seg * Math.PI * 2, wob = 1 + (noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + o.seed) - .3) * .05, k = j / rings
    // วงนอกสุดม้วนลงเป็นขอบหญ้าห้อย
    const lip = Math.max(0, (j - (rings - 5)) / 5), r = o.R * wob * Math.min(1, k * rings / (rings - 5)) + Math.sin(lip * Math.PI) * .22, x = Math.cos(a) * r, z = Math.sin(a) * r
    const y = -(lip ** 2) * (.75 + noise(a * 14, 3) * .7) + (lip ? 0 : 0)
    pos.push(x, y, z); uv.push(x / W + .5, z / W + .5)
    if (j < rings && i < seg) { const p = j * (seg + 1) + i, q = p + seg + 1; idx.push(p, p + 1, q, p + 1, q + 1, q) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  const N = o.span ? o.span > 300 ? 1536 : 1024 : 256, data = new Uint8Array(N * N * 4), paint = painter(o), soil = new THREE.Color(o.soil), c = new THREE.Color(), rgb = { r: 0, g: 0, b: 0 }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) - .5) * W, z = (j / (N - 1) - .5) * W; if (Math.hypot(x, z) > o.R * 1.06) continue; const d = THREE.MathUtils.smoothstep(dirtAt(o, x, z), .25, .6)
    c.copy(paint(x, z)).multiplyScalar(.72); if (d > 0) c.lerp(soil, d * (.85 + noise(x * 3, z * 3) * .15)); c.getRGB(rgb, THREE.SRGBColorSpace)
    data.set([rgb.r * 255, rgb.g * 255, rgb.b * 255, 255], (j * N + i) * 4)
  }
  const map = new THREE.DataTexture(data, N, N); map.colorSpace = THREE.SRGBColorSpace; map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, envMapIntensity: .4 }); mat.userData.rim = true // พื้นมี shader ของตัวเอง ห้าม addRim มาเขียนทับ
  // ลายละเอียดของพื้น: เม็ดดินและรอยพู่กัน
  mat.onBeforeCompile = s => {
    s.uniforms.uBurn = wind.uBurn
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr = position.xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vGr; uniform float uBurn; float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= .8 + .4 * (gn(vGr * 3.1) * .55 + gn(vGr * 9.7) * .45);\n' + BURN('vec3(.55, .5, .52) * (bl * .5 + .03 + .16 * gn(vGr * .9))'))
  }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m
}

// ---------- หญ้าและดอกไม้ ----------
/** ปรับลดจำนวนหญ้าตามแรงเครื่อง (0..1) */
const fields: { g: THREE.InstancedBufferGeometry; n: number }[] = []
export const setGrassDensity = (k: number) => fields.forEach(f => { f.g.instanceCount = Math.floor(f.n * k) })

let fieldMat: THREE.MeshLambertMaterial | undefined
function fieldMaterial() {
  if (fieldMat) return fieldMat
  const m = fieldMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, wind)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 iPos; attribute vec3 iBase; attribute vec3 iTint; attribute vec2 aInfo;
      varying vec3 vCol; varying float vTip; uniform float uTime; uniform sampler2D uPress;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `
        float cs = cos(iPos.w), sn = sin(iPos.w), h = aInfo.x; vec3 q = position * vec3(1., iPos.z, 1.);
        vec3 transformed = vec3(q.x*cs - q.z*sn + iPos.x, q.y, q.x*sn + q.z*cs + iPos.y);
        vec2 pu = iPos.xy / ${(EXT * 2).toFixed(1)} + .5; float e = .008, pr = texture2D(uPress, pu).r;
        vec2 gr = vec2(texture2D(uPress, pu + vec2(e, 0.)).r, texture2D(uPress, pu + vec2(0., e)).r) - pr;
        // ลมเป็นคลื่นวิ่งผ่านทุ่ง
        float gust = sin(dot(iPos.xy, vec2(.32, .2)) - uTime * 1.5) * .5 + .5, fl = sin(uTime * 5. + iPos.x * 3. + iPos.y * 4.);
        transformed.xz += (vec2(.8, .5) * (gust * gust * .2 + fl * .02) * (1. - pr) - gr * .55) * h * h * iPos.z;
        transformed.y *= 1. - pr * .8;
        float kind = aInfo.y; vTip = h * (1. - pr * .5);
        vCol = kind < .5 ? mix(iBase * .62, iTint, h * h) + vec3(.05, .06, .0) * gust * h : kind < 1.5 ? iBase * .9 : kind < 2.5 ? iTint : vec3(1., .72, .12);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying float vTip; uniform float uBurn;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;\n' + BURN('vec3(.62, .52, .46) * (bl * .55 + .05)'))
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
  }
  return m
}
/** กอหญ้า: ใบโค้ง 5 ใบ */
function clumpGeo() {
  const pos: number[] = [], info: number[] = [], idx: number[] = []
  for (let b = 0; b < 5; b++) {
    const a = b * 2.4 + 1, r = .05 + hash(b, 1) * .13, cx = Math.cos(a) * r, cz = Math.sin(a) * r, H = .26 + hash(b, 2) * .2, w = .03 + hash(b, 3) * .012, lx = Math.cos(a) * H * .45, lz = Math.sin(a) * H * .45, tx = -Math.sin(a + b) * w, tz = Math.cos(a + b) * w, n = pos.length / 3
    pos.push(cx - tx, 0, cz - tz, cx + tx, 0, cz + tz, cx - tx * .75 + lx * .3, H * .55, cz - tz * .75 + lz * .3, cx + tx * .75 + lx * .3, H * .55, cz + tz * .75 + lz * .3, cx + lx, H, cz + lz)
    info.push(0, 0, 0, 0, .55, 0, .55, 0, 1, 0); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4)
  }
  return { pos, info, idx }
}
/** ดอกไม้: ก้าน กลีบ 5 กลีบ เกสร */
function flowerGeo() {
  const pos: number[] = [], info: number[] = [], idx: number[] = [], H = .42
  pos.push(-.012, 0, 0, .012, 0, 0, 0, H, 0); info.push(0, 1, 0, 1, 1, 1); idx.push(0, 1, 2)
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * 6.283, n = pos.length / 3, P = (r: number, da: number, y: number) => pos.push(Math.cos(a + da) * r, H + y, Math.sin(a + da) * r)
    P(.015, 0, 0); P(.085, -.42, .025); P(.115, 0, .015); P(.085, .42, .025); for (let i = 0; i < 4; i++) info.push(1, 2); idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const n = pos.length / 3; pos.push(0, H + .045, 0); info.push(1, 3)
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; pos.push(Math.cos(a) * .034, H + .02, Math.sin(a) * .034); info.push(1, 3); idx.push(n, n + 1 + k, n + 1 + (k + 1) % 6) }
  return { pos, info, idx }
}
interface Blade { x: number; z: number; s: number; base: THREE.Color; tint: THREE.Color }
function field(src: ReturnType<typeof clumpGeo>, list: Blade[], R: number, at = new THREE.Vector3()) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(src.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(src.pos.length), 3)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(src.info, 2)); g.setIndex(src.idx)
  const p = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3), t = new Float32Array(list.length * 3)
  list.forEach((l, i) => { p.set([l.x, l.z, l.s, hash(i, 5) * 6.283], i * 4); l.base.toArray(b, i * 3); l.tint.toArray(t, i * 3) })
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('iBase', new THREE.InstancedBufferAttribute(b, 3)); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(t, 3)); g.instanceCount = list.length
  g.boundingSphere = new THREE.Sphere(at, R + 1); fields.push({ g, n: list.length })
  const m = new THREE.Mesh(g, fieldMaterial()); m.receiveShadow = true; return m
}
export function meadow(o: Meadow) {
  const g = new THREE.Group(), paint = painter(o), tall = o.tall ?? 1, blades: Blade[] = [], flowers: Blade[] = []
  for (let i = 0; blades.length < o.clumps && i < o.clumps * (o.grows ? 9 : 3); i++) {
    const a = hash(i, 1 + o.seed) * 6.283, r = Math.sqrt(hash(i, 2 + o.seed)) * (o.R - .1), x = Math.cos(a) * r, z = Math.sin(a) * r; if (o.grows && !o.grows(x, z)) continue; const d = dirtAt(o, x, z)
    if (d > .32 + hash(i, 3) * .25) continue
    const base = paint(x, z).clone(), tint = base.clone().multiplyScalar(1.3 + hash(i, 9) * .35).lerp(new THREE.Color(1, .85, .3), .03 + hash(i, 10) * .06)
    blades.push({ x, z, s: tall * (.65 + noise(x * .3 + 5, z * .3) * .65 + hash(i, 8) * .3) * (1 - d * 1.2), base, tint })
  }
  // ดอกไม้ขึ้นเป็นกลุ่ม ไม่โปรยทั่ว
  const cols = [0xffd84a, 0xff7fae, 0xffffff, 0x8fc8ff, 0xc79bff].map(c => new THREE.Color(c).multiplyScalar(.72))
  for (let i = 0; flowers.length < o.flowers && i < o.flowers * 12; i++) {
    const a = hash(i, 21 + o.seed) * 6.283, r = Math.sqrt(hash(i, 22 + o.seed)) * (o.R - .8), x = Math.cos(a) * r, z = Math.sin(a) * r, bed = noise(x * .32 + 40, z * .32 + o.seed)
    if (bed < .56 || (o.grows && !o.grows(x, z)) || dirtAt(o, x, z) > .2) continue
    flowers.push({ x, z, s: .8 + hash(i, 23) * .5, base: paint(x, z).clone(), tint: cols[Math.floor((noise(x * .2, z * .2 + 77) * .8 + hash(i, 24) * .35) * cols.length) % cols.length] })
  }
  if (o.tile) {
    const T = o.tile; for (const [src, list] of [[clumpGeo(), blades], [flowerGeo(), flowers]] as const) {
      const bins = new Map<string, Blade[]>(); for (const b of list) { const k = `${Math.floor(b.x / T)},${Math.floor(b.z / T)}`; if (!bins.has(k)) bins.set(k, []); bins.get(k)!.push(b) }
      for (const [k, l] of bins) { const [i, j] = k.split(',').map(Number); g.add(field(src, l, T * .75, new THREE.Vector3((i + .5) * T, 0, (j + .5) * T))) }
    }
    return g
  }
  g.add(field(clumpGeo(), blades, o.R)); if (flowers.length) g.add(field(flowerGeo(), flowers, o.R)); return g
}

// ---------- ต้นไม้ใบฟู ----------
type Tri = { pos: number[]; nor: number[]; col: number[]; leaf: number[] }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
/** ก้อนใบ: ใบไม้พับกลางเรียงบนทรงกลม ใช้ทิศทรงกลมเป็น normal แสงจึงนุ่มเป็นก้อน */
function puff(t: Tri, c: THREE.Vector3, r: number, count: number, seed: number, mid: THREE.Vector3, yMin: number, yMax: number) {
  const up = V(0, 1, 0), size = .2 + r * .1
  for (let i = 0; i < count; i++) {
    const y = 1 - (i + .5) / count * 2, a = i * 2.39996 + seed, rr = Math.sqrt(1 - y * y), n = V(Math.cos(a) * rr, y, Math.sin(a) * rr)
    const p = c.clone().addScaledVector(n, r * (.86 + hash(i, seed) * .24)), sn = n.clone().lerp(p.clone().sub(mid).normalize(), .5).normalize()
    const tan = V().crossVectors(up, n); if (tan.lengthSq() < .01) tan.set(1, 0, 0); tan.normalize().applyAxisAngle(n, hash(i, seed + 1) * 6.283)
    const side = V().crossVectors(n, tan).normalize(), out = n.clone().multiplyScalar(size * (.15 + hash(i, seed + 2) * .5)), s = size * (.8 + hash(i, seed + 3) * .5)
    const A = p.clone().addScaledVector(tan, -s), B = p.clone().addScaledVector(side, s * .55).add(out), C = p.clone().addScaledVector(tan, s).add(out), D = p.clone().addScaledVector(side, -s * .55).add(out)
    const k = THREE.MathUtils.clamp((p.y - yMin) / (yMax - yMin), 0, 1), l = .5 + k * .5 + (hash(i, seed + 4) - .5) * .22
    for (const v of [A, B, C, A, C, D]) { t.pos.push(v.x, v.y, v.z); t.nor.push(sn.x, sn.y, sn.z); t.col.push(l, l, l * (.9 + hash(i, seed + 5) * .2)); t.leaf.push(1) }
  }
  // ไส้ในสีเข้ม อุดช่องว่างระหว่างใบ
  const core = new THREE.IcosahedronGeometry(r * .86, 2), cp = core.attributes.position
  for (let i = 0; i < cp.count; i++) { const v = V().fromBufferAttribute(cp, i), n = v.clone().normalize(), k = THREE.MathUtils.clamp((v.y + c.y - yMin) / (yMax - yMin), 0, 1), l = .3 + k * .3; t.pos.push(v.x + c.x, v.y + c.y, v.z + c.z); t.nor.push(n.x, n.y, n.z); t.col.push(l, l, l); t.leaf.push(1) }
}
/** กิ่งหรือลำต้น: ท่อเรียวตามเส้นโค้ง */
function limb(t: Tri, pts: THREE.Vector3[], r0: number, r1: number, flare = 0) {
  const cv = new THREE.CatmullRomCurve3(pts), seg = 8, rad = 8, P: THREE.Vector3[][] = [], N: THREE.Vector3[][] = []
  for (let i = 0; i <= seg; i++) {
    const k = i / seg, c = cv.getPoint(k), d = cv.getTangent(k), x = V().crossVectors(d, V(0, 0, 1)).normalize(), z = V().crossVectors(x, d).normalize(); P.push([]); N.push([])
    for (let j = 0; j <= rad; j++) { const a = j / rad * 6.283, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)), f = flare * Math.pow(1 - k, 5) * (1 + .5 * Math.cos(a * 4)); N[i].push(n); P[i].push(c.clone().addScaledVector(n, THREE.MathUtils.lerp(r0, r1, k) + f)) }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) {
    const p = P[a][b], n = N[a][b], l = .75 + hash(b % rad, a) * .4; t.pos.push(p.x, p.y, p.z); t.nor.push(n.x, n.y, n.z); t.col.push(.36 * l, .22 * l, .14 * l); t.leaf.push(0)
  }
}
const toGeo = (t: Tri) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3)); g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(t.leaf, 1)); return g }
const blank = (): Tri => ({ pos: [], nor: [], col: [], leaf: [] })
let treeGeos: THREE.BufferGeometry[] | undefined, bushGeos: THREE.BufferGeometry[] | undefined
function buildTree(seed: number) {
  const t = blank(), h = 2.3 + hash(seed, 1) * .9, lean = V((hash(seed, 2) - .5) * .7, 0, (hash(seed, 3) - .5) * .7), top = V(lean.x, h, lean.z), mid = V(lean.x, h + .7, lean.z)
  limb(t, [V(), V(lean.x * -.25, h * .4, lean.z * .3), top], .27, .15, .22)
  const puffs = [{ c: V(lean.x, h + 1.15, lean.z), r: 1.15 }], m = 4 + Math.floor(hash(seed, 4) * 2)
  for (let i = 0; i < m; i++) {
    const a = i / m * 6.283 + hash(seed, 5) * 6, d = .85 + hash(seed, i + 6) * .3, c = V(lean.x + Math.cos(a) * d, h + .25 + hash(seed, i + 16) * .7, lean.z + Math.sin(a) * d)
    puffs.push({ c, r: .72 + hash(seed, i + 26) * .28 }); limb(t, [V(lean.x * .5, h * .6, lean.z * .5), c.clone().lerp(top, .5).setY(h * .85), c], .09, .05)
  }
  for (const [i, p] of puffs.entries()) puff(t, p.c, p.r, Math.round(190 * p.r * p.r + 40), seed * 7 + i, mid, h - .5, h + 2.3)
  return toGeo(t)
}
function buildBush(seed: number) {
  const t = blank(), mid = V(0, .1, 0)
  for (let i = 0; i < 3; i++) { const r = .42 + hash(seed, i) * .22, a = i * 2.1 + seed; puff(t, V(Math.cos(a) * .4, r * .6, Math.sin(a) * .35), r, 90, seed * 5 + i, mid, 0, 1.1) }
  return toGeo(t)
}
/** วัสดุใบไม้: ไหวตามลม แสงลอดใบ และจางแบบจุดตะแกรงตอนบังกล้อง */
function leafMat(color: THREE.ColorRepresentation) {
  const u = { uLeaf: { value: new THREE.Color(color) }, uFade: { value: 1 } }
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    seeThrough(s, .05); Object.assign(s.uniforms, u, { uTime: wind.uTime, uBurn: wind.uBurn })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLeaf; varying float vLeaf; varying vec3 vWp; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLeaf = aLeaf; vec3 wp0 = (modelMatrix * vec4(position, 1.)).xyz; vWp = wp0;
        float sway = sin(uTime * 1.3 + wp0.x * .3 + wp0.z * .2) * .05 * smoothstep(.5, 4., position.y);
        transformed.xz += sway + aLeaf * .03 * vec2(sin(uTime * 3.1 + wp0.y * 4. + wp0.x * 5.), cos(uTime * 2.7 + wp0.z * 5.));`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf; varying vec3 vWp; uniform vec3 uLeaf; uniform float uFade, uBurn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (uFade < .99) { vec2 dp = mod(floor(gl_FragCoord.xy), 4.); float b = mod(dp.x * 2. + dp.y * 3. + floor(dp.y * .5) * 5., 8.) / 8.; if (b >= uFade) discard; }
        diffuseColor.rgb *= mix(vec3(1.), uLeaf, vLeaf);
        ${BURN('vec3(.6, .4, .32) * (bl * .5 + .03)')}`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.);
        totalEmissiveRadiance += diffuseColor.rgb * vLeaf * (.1 + edge * .4);`)
  }
  m.customProgramCacheKey = () => 'leaf'
  return { m, u }
}
/** ป่า: วางต้นไม้และพุ่ม แล้วจางเฉพาะต้นที่บังกล้อง */
export class Grove {
  root = new THREE.Group(); private trees: { x: number; z: number; r: number; u: { uFade: { value: number } } }[] = []; private bushMats = new Map<number, THREE.Material>()
  tree(x: number, z: number, s: number, i: number, color: number) {
    treeGeos ??= [1, 2, 3, 4, 5].map(buildTree)
    const { m, u } = leafMat(color), t = new THREE.Mesh(treeGeos[i % treeGeos.length], m); t.position.set(x, 0, z); t.rotation.y = hash(i, 5) * 6.28; t.scale.setScalar(s); t.castShadow = t.receiveShadow = true
    this.root.add(t); this.trees.push({ x, z, r: 1.7 * s, u })
  }
  bush(x: number, z: number, s: number, i: number, color: number) {
    bushGeos ??= [1, 2, 3].map(buildBush); if (!this.bushMats.has(color)) this.bushMats.set(color, leafMat(color).m)
    const b = new THREE.Mesh(bushGeos[i % bushGeos.length], this.bushMats.get(color)!); b.position.set(x, 0, z); b.rotation.y = hash(i, 9) * 6.28; b.scale.setScalar(s); b.castShadow = b.receiveShadow = true; this.root.add(b)
  }
  /** ต้นไม้หรือพุ่มจำนวนมากวาดรวบทีละแปลง (ไม่จางตอนบังกล้อง ใช้กับแถวหลังและพุ่มเตี้ย) */
  many(kind: 'tree' | 'bush', list: { x: number; z: number; s: number; color: number }[], T = 18) {
    const geos = kind === 'tree' ? treeGeos ??= [1, 2, 3, 4, 5].map(buildTree) : bushGeos ??= [1, 2, 3].map(buildBush), { m } = leafMat(0xffffff), bins = new Map<string, typeof list>(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0), c = new THREE.Color()
    list.forEach((l, i) => { const k = `${Math.floor(l.x / T)},${Math.floor(l.z / T)},${i % geos.length}`; if (!bins.has(k)) bins.set(k, []); bins.get(k)!.push(l) })
    for (const [k, l] of bins) { const o = new THREE.InstancedMesh(geos[+k.split(',')[2]], m, l.length); l.forEach((b, i) => { o.setMatrixAt(i, M.compose(V(b.x, 0, b.z), q.setFromAxisAngle(Y, hash(b.x, b.z) * 6.28), V(b.s, b.s, b.s))); o.setColorAt(i, c.set(b.color)) }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); this.root.add(o) }
  }
  /** ต้นไม้ที่อยู่ระหว่างกล้องกับเป้า (ตัวเรา บอส) จะจางลง */
  occlude(cam: THREE.Vector3, targets: THREE.Vector3[], dt: number) {
    const ax = cam.x, az = cam.z
    for (const t of this.trees) {
      const blocks = targets.some(p => { const bx = p.x - ax, bz = p.z - az, k = THREE.MathUtils.clamp(((t.x - ax) * bx + (t.z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1); return k < .97 && Math.hypot(ax + bx * k - t.x, az + bz * k - t.z) < t.r + 1 }), want = Math.hypot(ax - t.x, az - t.z) < t.r + .9 ? 0 : blocks ? .2 : 1, f = t.u.uFade
      if (f.value !== want) { f.value += (want - f.value) * Math.min(1, 8 * dt); if (Math.abs(f.value - want) < .02) f.value = want }
    }
  }
}

// ---------- หินมีมอส ----------
let rockGeos: THREE.BufferGeometry[] | undefined
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true, envMapIntensity: .5 })
export function rock(x: number, z: number, s: number, i: number) {
  rockGeos ??= [1, 2, 3].map(sd => {
    const g = mergeGeometries([0, 1].map(k => {
      const q = new THREE.IcosahedronGeometry(k ? .5 : 1, 2), p = q.attributes.position
      for (let j = 0; j < p.count; j++) { const v = V().fromBufferAttribute(p, j).normalize(), n = noise(v.x * 1.8 + sd * 9 + v.z, v.y * 1.8 + k * 5) * .55 + noise(v.z * 4 + sd, v.x * 4 + v.y * 3) * .18; v.multiplyScalar((k ? .5 : 1) * (.65 + n)); v.y = Math.max(-.15, v.y * .75); p.setXYZ(j, v.x + k * 1.05, v.y, v.z + k * .3) }
      return q
    }))
    g.computeVertexNormals(); const c: number[] = [], N = g.attributes.normal, moss = new THREE.Color(0x7fae4a), st = new THREE.Color(0x8d8798), o = new THREE.Color()
    for (let j = 0; j < N.count; j++) { o.copy(st).multiplyScalar(.75 + hash(Math.floor(j / 3), sd) * .35).lerp(moss, THREE.MathUtils.smoothstep(N.getY(j), .55, .85)); c.push(o.r, o.g, o.b) }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g
  })
  const m = new THREE.Mesh(rockGeos[i % 3], rockMat); m.position.set(x, 0, z); m.rotation.y = hash(i, 12) * 6.28; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; return m
}
