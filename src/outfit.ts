// ชุดของฮีโร่: สีและเนื้อวัสดุของเกราะ ของประดับหมวก/ไหล่ และผ้าคลุมที่พลิ้วตามการเคลื่อนไหว
// เพิ่มชุดใหม่ = เพิ่มหนึ่งรายการใน OUTFITS แล้วเรียก giveOutfit(id) ใน main.ts ตรงจุดที่อยากให้เจอ
import * as THREE from 'three'

export type OutfitId = 'wanderer' | 'shadow' | 'holy' | 'ember' | 'mist' | 'slime' | 'tide'
type Ramp = [dark: number, light: number]
/** ข้อมูลสีและของประดับ ใช้ได้กับทุกตัวละคร */
export interface Dress {
  id: string
  /** ไล่สีของแต่ละเนื้อ: เหล็ก เหล็กเข้ม ผ้า ขอบทอง หนัง */
  steel: Ramp; plate: Ramp; cloth: Ramp; trim: Ramp; leather: Ramp
  /** ความเงาโลหะ 0..1 และความหยาบ */
  metal: number; rough: number
  /** สีประจำชุด ใช้กับเส้นดาบและเอฟเฟกต์สกิลด้วย */
  accent: number
  /** รอยแตกเรืองแสงบนเกราะ ตาเรืองแสง */
  cracks?: number; eyes?: number
  cape: { out: number; lining: number; len: number; tatter: number; edge?: number }
  helm?: 'horns' | 'wings' | 'crown' | 'rags' | 'hat' | 'gel' | 'tricorn'
  /** เขม่าและรอยไหม้บนชุด 0..1 */
  burn?: number
}
export interface Outfit extends Dress { id: OutfitId | 'royal'; name: string }
/** ชุดองครักษ์หลวงในบทเปิดเรื่อง (ถูกเผาไปพร้อมปราสาท ไม่อยู่ในหน้าเลือกชุด) */
export const ROYAL: Outfit = { id: 'royal', name: 'องครักษ์หลวง', steel: [0xa9adc4, 0xffffff], plate: [0xa8701c, 0xffdc80], cloth: [0x12286e, 0x4a7cf0], trim: [0xc07a1c, 0xffe69a], leather: [0x2a2440, 0x5a4a78], metal: .15, rough: .34, accent: 0xffc65a, eyes: 0xffd890, cape: { out: 0x1f46b8, lining: 0xe8b04a, len: 1.02, tatter: .02, edge: 0x8a5a14 }, helm: 'wings' }
export const OUTFITS: Record<OutfitId, Outfit> = {
  wanderer: { id: 'wanderer', name: 'อัศวินจากเถ้า', steel: [0x2b2827, 0xa39a94], plate: [0x1c1918, 0x665c56], cloth: [0x1c0a0a, 0x7a2a26], trim: [0x3a2a1a, 0x9a7a4e], leather: [0x1c110d, 0x6a4634], metal: .35, rough: .55, accent: 0xffa860, burn: 1, cape: { out: 0x5a1c1c, lining: 0x2a0f10, len: .66, tatter: .95, edge: 0x6a2408 }, helm: 'rags' },
  shadow: { id: 'shadow', name: 'อัศวินเงา', steel: [0x2a2d3f, 0x8a93b8], plate: [0x1b1d2c, 0x59628a], cloth: [0x120c20, 0x43305f], trim: [0x3a3448, 0x8d86a6], leather: [0x17121a, 0x4a3f4c], metal: .45, rough: .45, accent: 0xa46bff, eyes: 0xb98aff, cape: { out: 0x3d2a6e, lining: 0x7a4fd0, len: 1, tatter: .55, edge: 0x5a2fb0 }, helm: 'crown' },
  holy: { id: 'holy', name: 'อัศวินศักดิ์สิทธิ์', steel: [0x8d9ab8, 0xffffff], plate: [0xb8821f, 0xffe79a], cloth: [0x173a8c, 0x5b9bff], trim: [0xc98a1c, 0xffeaa0], leather: [0x5b6aa0, 0xcfdcff], metal: .35, rough: .25, accent: 0xffe08a, eyes: 0x9fe0ff, cape: { out: 0x2f6be0, lining: 0xf4e6b0, len: .95, tatter: 0, edge: 0xffd76a }, helm: 'wings' },
  ember: { id: 'ember', name: 'อัศวินถ่านไฟ', steel: [0x241b17, 0x7a6257], plate: [0x17100e, 0x513f37], cloth: [0x3c0a04, 0xc4360f], trim: [0xa8590f, 0xffc45a], leather: [0x24120c, 0x6b3a22], metal: .45, rough: .4, accent: 0xff7a26, cracks: 0xff5a14, eyes: 0xffa03a, cape: { out: 0x5e1208, lining: 0xd8480f, len: 1.05, tatter: .4, edge: 0xff6a1a }, helm: 'horns' },
  mist: { id: 'mist', name: 'นักล่าหมอก', steel: [0x2c3a44, 0xa8c0cc], plate: [0x1c2830, 0x5c7684], cloth: [0x14282e, 0x3f7478], trim: [0x6a5a34, 0xe0cc90], leather: [0x2a1c14, 0x7a5638], metal: .35, rough: .5, accent: 0x7ae8e0, eyes: 0x9afff0, cape: { out: 0x24464c, lining: 0x8a7a54, len: 1.08, tatter: .3, edge: 0x3a8a88 }, helm: 'hat' },
  slime: { id: 'slime', name: 'นักล่าสไลม์', steel: [0x2c4a34, 0xb8e8b0], plate: [0x1c3a2c, 0x5aa070], cloth: [0x123a2a, 0x3fae6a], trim: [0x7a5a1c, 0xffd87a], leather: [0x3a2414, 0x9a6a3c], metal: .3, rough: .32, accent: 0x8ae85a, eyes: 0xc8ff8a, cape: { out: 0x3fa860, lining: 0xc8f08a, len: .92, tatter: .42, edge: 0x4aa03a }, helm: 'gel' },
  tide: { id: 'tide', name: 'กะลาสีไร้เงา', steel: [0x1c343e, 0x8ab4bc], plate: [0x4a3418, 0xd8a850], cloth: [0x0c2a34, 0x2f7480], trim: [0x8a6420, 0xffd880], leather: [0x2a1a18, 0x7a4a3c], metal: .35, rough: .42, accent: 0x5ae0d0, eyes: 0x7affe0, cape: { out: 0x173c48, lining: 0x8a2f38, len: 1.04, tatter: .35, edge: 0xb88a3a }, helm: 'tricorn' },
}

// ---------- สีเกราะ ----------
// ภาพสีของโมเดลเป็นตารางแถบไล่สี 8 ช่อง x 3 แถว บอกว่าแต่ละช่องเป็นเนื้ออะไร (s เหล็ก p เหล็กเข้ม c ผ้า t ทอง l หนัง . คงเดิม)
const TILES = ['...spll' + 's', 'c.sstllp', '..clll..']
function paint(src: CanvasImageSource, o: Dress) {
  const N = 512, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c }, a = mk(), b = mk(), x = a.getContext('2d', { willReadFrequently: true })!, y = b.getContext('2d')!; x.drawImage(src, 0, 0, N, N)
  const im = x.getImageData(0, 0, N, N), d = im.data, m = y.createImageData(N, N), ramp: Record<string, Ramp> = { s: o.steel, p: o.plate, c: o.cloth, t: o.trim, l: o.leather }, rgb = (h: number) => [h >> 16, h >> 8 & 255, h & 255]
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 4, t = TILES[Math.floor(j / 128)]?.[Math.floor(i / 64)] ?? '.', r = ramp[t], metal = t === 's' || t === 'p' ? 1 : t === 't' ? 1 : 0
    if (r) { const l = THREE.MathUtils.clamp((Math.max(d[k], d[k + 1], d[k + 2]) / 255 - .25) / .65, 0, 1), A = rgb(r[0]), C = rgb(r[1]); for (let q = 0; q < 3; q++) d[k + q] = A[q] + (C[q] - A[q]) * l }
    m.data[k] = 255; m.data[k + 1] = (metal ? t === 't' ? .3 : o.rough : .85) * 255; m.data[k + 2] = metal * o.metal * 255; m.data[k + 3] = 255
  }
  x.putImageData(im, 0, 0); y.putImageData(m, 0, 0)
  const tex = (c: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(c); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
  return { map: tex(a, true), orm: tex(b, false) }
}

/** วัสดุฮีโร่: เกราะเงา ขอบแสง รอยแตกเรืองแสง และแสงใบดาบ */
export class HeroSkin {
  u = { uTime: { value: 0 }, uRim: { value: new THREE.Color(0xa8c8ff) }, uCrack: { value: new THREE.Color(0) }, uFlash: { value: new THREE.Color(0) }, uBurn: { value: 0 } }
  glow = { value: new THREE.Color(0) }
  body: THREE.MeshStandardMaterial; blade: THREE.MeshStandardMaterial
  private src: CanvasImageSource; private cache = new Map<string, ReturnType<typeof paint>>()
  /** share = ใช้เวลาและแสงวาบร่วมกับอีกผิว */
  constructor(base: THREE.MeshStandardMaterial, share?: HeroSkin) {
    if (share) { this.u.uTime = share.u.uTime; this.u.uFlash = share.u.uFlash; this.cache = share.cache }
    this.src = base.map!.image as CanvasImageSource
    const mk = (blade: boolean) => {
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 1, envMapIntensity: 1.5 })
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u, { uGlow: this.glow })
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;')
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vO; uniform vec3 uRim, uCrack, uFlash, uGlow; uniform float uTime, uBurn; float gSoot, gEmber;
          vec3 h3(vec3 p){ return fract(sin(vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6)))) * 43758.5453); }
          float crack(vec3 p){ vec3 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++) { vec3 g = vec3(x,y,z); float d = length(g + h3(i + g) - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
          float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
          float sn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h1(i), h1(i+vec3(1,0,0)), f.x), mix(h1(i+vec3(0,1,0)), h1(i+vec3(1,1,0)), f.x), f.y), mix(mix(h1(i+vec3(0,0,1)), h1(i+vec3(1,0,1)), f.x), mix(h1(i+vec3(0,1,1)), h1(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
          .replace('#include <color_fragment>', `#include <color_fragment>
          gSoot = 0.; gEmber = 0.;
          if (uBurn > .01) { float n = sn(vO * 3.4) * .6 + sn(vO * 9.) * .28 + sn(vO * 24.) * .12; gSoot = smoothstep(.46, .6, n) * uBurn; gEmber = smoothstep(.035, 0., abs(n - .5)) * smoothstep(.55, .75, sn(vO * 2.1 + 7.)) * uBurn; diffuseColor.rgb *= mix(1., .16, gSoot) * (.82 + .3 * sn(vO * 40.)); }`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += uRim * .5 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.8) * (1. - gSoot * .7) + uFlash + vec3(1., .26, .05) * gEmber * step(.04, metalnessFactor) * (.55 + .35 * sin(uTime * 1.8 + vO.x * 6. + vO.y * 4.));
          ${blade ? 'totalEmissiveRadiance += uGlow * smoothstep(.15, .5, vO.y);' : `if (uCrack.r + uCrack.g + uCrack.b > .01) { float ck = crack(vO * 4.2); totalEmissiveRadiance += uCrack * (smoothstep(.07, .0, ck) * 1.6 + smoothstep(.22, .0, ck) * .25) * smoothstep(.2, .6, metalnessFactor) * (.75 + .35 * sin(uTime * 2.2 + vO.y * 5.)); }`}`)
      }
      m.customProgramCacheKey = () => 'hero' + blade; return m
    }
    this.body = mk(false); this.blade = mk(true)
  }
  wear(o: Dress) {
    if (!this.cache.has(o.id)) this.cache.set(o.id, paint(this.src, o))
    const t = this.cache.get(o.id)!; this.body.map = t.map; this.body.roughnessMap = this.body.metalnessMap = t.orm; this.body.needsUpdate = true
    this.blade.map = t.map; this.blade.roughnessMap = this.blade.metalnessMap = t.orm; this.blade.needsUpdate = true
    this.u.uCrack.value.set(o.cracks ?? 0); this.u.uBurn.value = o.burn ?? 0; this.u.uRim.value.set(0xa8c8ff).lerp(new THREE.Color(o.accent), .5)
  }
}

// ---------- ของประดับ ----------
const tube = (pts: number[][], r0: number, r1: number, mat: THREE.Material) => {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, 20, 1, 10), p = g.attributes.position, q = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 11) / 20, o = c.getPointAt(k), r = r0 + (r1 - r0) * k; q.fromBufferAttribute(p, i).sub(o).multiplyScalar(r).add(o); p.setXYZ(i, q.x, q.y, q.z) }
  g.computeVertexNormals(); return new THREE.Mesh(g, mat)
}
/** ริ้วผ้าขาด ปลายแหว่งไหม้เกรียม ห้อยจาก y = 0 ลงมา */
function rag(w: number, len: number, seed: number, mat: THREE.Material) {
  const R = 8, C = 5, pos: number[] = [], col: number[] = [], idx: number[] = [], h = (x: number) => { const v = Math.sin(x * 91.7 + seed * 37.3) * 4375.5; return v - Math.floor(v) }
  for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) { const v = r / R, u = c / C - .5, L = len * (.62 + h(c + 3) * .38), k = Math.max(.12, 1 - v * v * (1.05 - h(c + 11) * .4)), g = v < .75 ? 1 : 1 - (v - .75) * 3.4; pos.push(u * w * (1 + v * .18), -L * v, Math.sin(u * 7 + seed) * .025 * v + v * v * .05); col.push(k * (.5 + g * .5), k * (.5 + g * .5), k * (.5 + g * .5)); if (r < R && c < C) { const i = r * (C + 1) + c; idx.push(i, i + C + 1, i + 1, i + 1, i + C + 1, i + C + 2) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return new THREE.Mesh(g, mat)
}
/** ของประดับของชุด: head วางบนหมวก (พิกัดหมวก) shoulder วางที่กระดูกต้นแขน hips ห้อยจากเอว */
export function ornaments(o: Dress) {
  const head = new THREE.Group(), trim = new THREE.MeshStandardMaterial({ color: o.trim[1], metalness: 1, roughness: .28, envMapIntensity: 1.6 }), steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.steel[0]).lerp(new THREE.Color(o.steel[1]), .55), metalness: o.metal, roughness: o.rough, envMapIntensity: 1.5, side: THREE.DoubleSide }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(o.accent).multiplyScalar(1.6) })
  if (o.eyes) for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.eyes).multiplyScalar(2) })); e.scale.set(1.25, .8, .5); e.position.set(s * .17, .4, .53); head.add(e) }
  if (o.helm === 'horns') {
    const horn = new THREE.MeshStandardMaterial({ color: 0x2a1a14, roughness: .55, metalness: .3, envMapIntensity: 1.3 })
    for (const s of [-1, 1]) {
      head.add(tube([[s * .42, .72, .05], [s * .78, .86, -.02], [s * .95, 1.2, -.16], [s * .84, 1.6, -.2]], .13, .012, horn), tube([[s * .87, 1.47, -.19], [s * .845, 1.58, -.2], [s * .835, 1.64, -.2]], .034, .01, glow))
      const r = new THREE.Mesh(new THREE.TorusGeometry(.14, .03, 8, 20), trim); r.position.set(s * .5, .745, .04); r.rotation.y = Math.PI / 2; r.rotation.x = s * -.3; head.add(r)
    }
  }
  if (o.helm === 'wings') {
    const feather = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: 0, emissive: 0xc8d4ff, emissiveIntensity: .45, side: THREE.DoubleSide })
    const fg = new THREE.SphereGeometry(1, 14, 8)
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const L = .34 - i * .035, a = .25 + i * .33, f = new THREE.Mesh(fg, i ? feather : trim); f.scale.set(.03, L, .085); const piv = new THREE.Group(); piv.position.set(s * .56, .52 + i * .015, -.02); piv.rotation.set(-a, 0, s * -.42); f.position.y = L * .9; piv.add(f); head.add(piv) }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(.4, .022, 8, 48), glow); halo.position.set(0, 1.5, -.12); halo.rotation.x = Math.PI / 2 - .25; halo.name = 'halo'; head.add(halo)
  }
  if (o.helm === 'crown') { // มงกุฎหนามหัก สูงต่ำไม่เท่ากัน ปลายเรืองแสง
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a3f5c, metalness: .7, roughness: .35, envMapIntensity: 1.6, flatShading: true }), H = [.62, .34, .5, .24, .56, .3, .46, .4]
    H.forEach((h, i) => {
      const a = (i + .5) / H.length * T2, x = Math.sin(a), z = Math.cos(a), base = new THREE.Vector3(x * .47, .86, z * .47 - .02), dir = new THREE.Vector3(x * .42, 1, z * .42 - .12).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
      const s = new THREE.Mesh(new THREE.ConeGeometry(.085, h, 4), dark); s.position.copy(base).addScaledVector(dir, h / 2); s.quaternion.copy(q)
      const t = new THREE.Mesh(new THREE.ConeGeometry(.03, h * .32, 4), glow); t.position.copy(base).addScaledVector(dir, h * .9); t.quaternion.copy(q); head.add(s, t)
    })
    const band = new THREE.Mesh(new THREE.TorusGeometry(.49, .045, 6, 32), dark); band.rotation.x = Math.PI / 2; band.position.set(0, .87, -.02); head.add(band)
  }
  if (o.helm === 'hat') { // หมวกปีกกว้างของนักล่า ปีกตกด้านหนึ่ง คาดเข็มขัดกับขนนก
    const felt = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.cloth[0]).lerp(new THREE.Color(o.cloth[1]), .45), roughness: .95, side: THREE.DoubleSide }), band = new THREE.MeshStandardMaterial({ color: o.leather[1], roughness: .8 }), g = new THREE.LatheGeometry([[0, 1.72], [.16, 1.68], [.3, 1.42], [.44, 1.08], [.52, .84], [.78, .79], [1.02, .74], [1.1, .72], [1.02, .7], [.5, .77]].map(p => new THREE.Vector2(p[0], p[1])), 40), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), e = Math.max(0, r - .55); p.setXYZ(i, x + Math.max(0, y - 1.2) * .3, y + e * (Math.abs(x) * .22 - Math.max(0, z) * .16), z - Math.max(0, y - 1.2) * .5) } g.computeVertexNormals()
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.475, .52, .12, 32, 1, true), band), k = new THREE.Mesh(new THREE.BoxGeometry(.14, .13, .03), trim), f = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(.03, .36, .09), glow); b.position.y = .92; k.position.set(0, .92, .52); f.position.set(.5, 1.18, -.04); f.rotation.set(-.5, 0, -.35); head.add(new THREE.Mesh(g, felt), b, k, f)
  }
  if (o.helm === 'tricorn') { // หมวกสามมุม ปีกพับขึ้นสามด้านขลิบทอง ขนนกยาว และหัวกะโหลกไขว้
    const felt = new THREE.MeshStandardMaterial({ color: 0x15323c, roughness: .92, side: THREE.DoubleSide }), g = new THREE.LatheGeometry([[0, 1.46], [.2, 1.44], [.4, 1.3], [.5, 1.04], [.54, .84], [.8, .8], [1.06, .8]].map(p => new THREE.Vector2(p[0], p[1])), 72), p = g.attributes.position, fold = (x: number, y: number, z: number) => { const r = Math.hypot(x, z), a = Math.atan2(x, z), e = Math.max(0, r - .56) / .5, u = (.5 - Math.cos(a * 3) * .5) * e; return [x * (1 - u * .34), y + u * .5 + e * .02, z * (1 - u * .34)] }
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fold(p.getX(i), p.getY(i), p.getZ(i)) as [number, number, number]); g.computeVertexNormals(); head.add(new THREE.Mesh(g, felt))
    const edge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 72 }, (_, i) => new THREE.Vector3(...fold(Math.sin(i / 72 * T2) * 1.06, .8, Math.cos(i / 72 * T2) * 1.06))), true), 144, .026, 7, true), band = new THREE.Mesh(new THREE.TorusGeometry(.535, .035, 8, 40).rotateX(Math.PI / 2), trim); band.position.y = .9; head.add(new THREE.Mesh(edge, trim), band)
    const bone = new THREE.MeshStandardMaterial({ color: 0xf0ead8, roughness: .7 }), sk = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12).scale(1, 1, .6), bone), dark = new THREE.MeshBasicMaterial({ color: 0x081418 }); sk.position.set(0, 1.12, .52); head.add(sk); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(.032, 9, 7), dark), b = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .34, 4, 8), bone); h.position.set(s * .045, 1.12, .588); b.position.set(0, 1.02, .52); b.rotation.z = s * 1.05; head.add(h, b) }
    const fm = new THREE.MeshStandardMaterial({ color: 0xe8fff8, roughness: .7, emissive: o.accent, emissiveIntensity: .35, side: THREE.DoubleSide }); for (let i = 0; i < 3; i++) { const L = tube([[.5, .95, -.05 - i * .1], [.72, 1.35 - i * .06, -.2 - i * .12], [.7, 1.6 - i * .14, -.6 - i * .1], [.52, 1.5 - i * .18, -.95 - i * .06]], .1 - i * .015, .012, i === 1 ? glow : fm); L.scale.x = 1; head.add(L) }
  }
  if (o.helm === 'gel') { // วุ้นสไลม์หุ้มหัวหมวก ไหลย้อยเป็นหยด มีฟองและแกนเรืองแสงข้างใน
    const gel = new THREE.MeshPhysicalMaterial({ color: 0x6ad84a, roughness: .08, clearcoat: 1, transparent: true, opacity: .78, envMapIntensity: 1.8, emissive: 0x1c5a14, emissiveIntensity: .6 }), g = new THREE.SphereGeometry(1, 48, 24, 0, T2, 0, 1.75), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = THREE.MathUtils.smoothstep(.45 - y, 0, .6), drip = Math.max(0, Math.sin(a * 5 + 1) * .6 + Math.sin(a * 8) * .4), front = Math.max(0, z) * low; p.setXYZ(i, x * (.6 + low * .02), .84 + y * .52 - low * drip * .3 + front * .2 + Math.max(0, y - .8) * .5, z * .6 - .01) } g.computeVertexNormals(); head.add(new THREE.Mesh(g, gel))
    for (const [x, y, z, r] of [[.2, 1.12, .2, .07], [-.24, 1.05, .16, .05], [-.06, 1.24, .02, .06], [.1, 1.02, -.3, .08]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), glow); b.position.set(x, y, z); head.add(b) }
    for (const s of [-1, 1]) { const h = tube([[s * .3, 1.22, 0], [s * .42, 1.46, -.03], [s * .6, 1.58, -.08]], .09, .035, gel), b = new THREE.Mesh(new THREE.SphereGeometry(.085, 16, 12), glow); b.position.set(s * .62, 1.6, -.08); head.add(h, b) }
  }
  const shoulder = () => {
    const s = new THREE.Group()
    for (let i = 0; i < 3; i++) { // เกราะไหล่ซ้อนสามชั้น
      const r = .19 - i * .02, plate = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, T2, 0, 1.45), steel); plate.position.y = .015 + i * .05; plate.rotation.x = Math.PI; plate.scale.y = .75
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * .995, .011, 6, 28), i ? steel : trim); rim.rotation.x = Math.PI / 2; rim.position.y = plate.position.y - .01; s.add(plate, rim)
    }
    if (o.helm === 'gel') for (const [x, z, r] of [[.1, .06, .08], [-.08, .08, .06], [0, -.1, .07]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x6ad84a, roughness: .08, clearcoat: 1, transparent: true, opacity: .8 })); b.position.set(x, -.12, z); s.add(b) }
    if (o.helm === 'horns') for (const a of [.6, 2.2, 3.8]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.035, .15, 6), trim); c.position.set(Math.cos(a) * .17, .0, Math.sin(a) * .17); c.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); s.add(c) }
    return s
  }
  const hips = new THREE.Group(); let r = shoulder(), l = shoulder()
  if (o.helm === 'rags') { // เกราะไหล่เหลือข้างเดียว อีกข้างเป็นผ้าพันขาด ชายเสื้อเป็นริ้ว
    const cloth = new THREE.MeshStandardMaterial({ color: o.cape.out, vertexColors: true, side: THREE.DoubleSide, roughness: .95 }), wrap = new THREE.MeshStandardMaterial({ color: 0x8a7462, vertexColors: true, side: THREE.DoubleSide, roughness: .95 })
    r = new THREE.Group(); const p = new THREE.Mesh(new THREE.SphereGeometry(.19, 20, 10, 0, T2 * .72, 0, 1.4), steel); p.rotation.set(Math.PI, .6, .18); p.scale.y = .75; r.add(p)
    l = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(.15 - i * .008, .028, 6, 20), i % 2 ? cloth.clone() : new THREE.MeshStandardMaterial({ color: 0x6e5a4a, roughness: .95 })); if (i % 2) (b.material as THREE.MeshStandardMaterial).vertexColors = false; b.rotation.set(Math.PI / 2 + (i - 1) * .22, 0, 0); b.position.y = .03 + i * .055; l.add(b) }
    const tail = rag(.1, .3, 4, wrap); tail.rotation.set(Math.PI, 0, .3); tail.position.set(.12, .1, -.08); l.add(tail)
    for (let i = 0; i < 9; i++) { const a = i / 9 * T2 + .35, m = rag(.2 + (i % 3) * .03, .3 + (i * 7 % 5) * .055, i, i % 4 === 3 ? wrap : cloth); m.position.set(Math.sin(a) * .34, .04, Math.cos(a) * .27); m.rotation.set(-.16, a, 0, 'YXZ'); hips.add(m) }
    const belt = new THREE.Mesh(new THREE.TorusGeometry(.32, .035, 6, 28), new THREE.MeshStandardMaterial({ color: o.leather[1], roughness: .9 })); belt.scale.z = 1; belt.rotation.x = Math.PI / 2; belt.scale.set(1.06, .84, 1); belt.position.y = .05; hips.add(belt)
  }
  const all = { head, r, l, hips }; for (const g of Object.values(all)) g.traverse(m => { m.castShadow = true }); return all
}
const T2 = Math.PI * 2

// ---------- ผ้าคลุม ----------
/** ผ้าจำลองแบบจุดต่อสปริง ยึดที่ไหล่ ชนลำตัวและพื้น */
export class Cape {
  mesh: THREE.Mesh
  private readonly C = 9; private readonly R = 11; private p: THREE.Vector3[] = []; private o: THREE.Vector3[] = []; private len = .8; private fresh = true; private acc = 0; private t = 0
  private u = { uOut: { value: new THREE.Color() }, uIn: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uTat: { value: 0 } }
  private hips: THREE.Object3D; private chest: THREE.Object3D
  constructor(model: THREE.Object3D, private S = .72, pin?: THREE.Object3D) {
    this.hips = model.getObjectByName('hips')!; this.chest = pin ?? model.getObjectByName('chest')!
    const g = new THREE.BufferGeometry(), idx: number[] = [], uv: number[] = []
    for (let r = 0; r < this.R; r++) for (let c = 0; c < this.C; c++) { this.p.push(new THREE.Vector3()); this.o.push(new THREE.Vector3()); uv.push(c / (this.C - 1), r / (this.R - 1)); if (r < this.R - 1 && c < this.C - 1) { const i = r * this.C + c; idx.push(i, i + this.C, i + 1, i + 1, i + this.C, i + this.C + 1) } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p.length * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8, envMapIntensity: .6 })
    m.defines = { USE_UV: '' }
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uOut, uIn, uEdge; uniform float uTat; float ch(float x){ return fract(sin(x * 91.7) * 4375.5); }
        float cn(float x){ float i = floor(x); return mix(ch(i), ch(i + 1.), smoothstep(0., 1., fract(x))); }`)
        .replace('#include <color_fragment>', `
        float cut = 1. - uTat * (cn(vUv.x * 9.) * .45 + cn(vUv.x * 23. + 5.) * .28); if (vUv.y > cut) discard;
        float hem = smoothstep(.07, .0, cut - vUv.y) + smoothstep(.035, .0, min(vUv.x, 1. - vUv.x));
        diffuseColor.rgb = gl_FrontFacing ? uOut * (.8 + .3 * cn(vUv.x * 60.) * .5) : uIn; diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, clamp(hem, 0., 1.) * step(.001, uEdge.r + uEdge.g + uEdge.b));`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uEdge * smoothstep(.12, .0, cut - vUv.y) * step(.01, uTat) * .9;')
    }
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true
  }
  wear(o: Dress) { this.len = o.cape.len; this.u.uOut.value.set(o.cape.out); this.u.uIn.value.set(o.cape.lining); this.u.uEdge.value.set(o.cape.edge ?? 0); this.u.uTat.value = o.cape.tatter; this.fresh = true }
  update(dt: number) {
    const { C, R, p, o } = this, chest = this.chest, S = this.S, pin = (c: number) => { const u = c / (C - 1) * 2 - 1; return chest.localToWorld(new THREE.Vector3(-u * .38, .235 - u * u * .04, -.25 + u * u * .13)) }
    const back = new THREE.Vector3(0, 0, -1).transformDirection(chest.matrixWorld), pins = Array.from({ length: C }, (_, c) => pin(c)), row = this.len * S / (R - 1), wid = (r: number) => .76 * S / (C - 1) * (1 + r / (R - 1) * .75)
    if (this.fresh || p[0].distanceTo(pins[0]) > 1.5) { this.fresh = false; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const q = p[r * C + c].copy(pins[c]).addScaledVector(back, r * row * .3); q.y -= r * row * .95; o[r * C + c].copy(q) } }
    const a = this.hips.getWorldPosition(new THREE.Vector3()), b = chest.localToWorld(new THREE.Vector3(0, .1, 0)), ab = b.clone().sub(a), L2 = ab.lengthSq() || 1, rad = .4 * S, H = 1 / 90, d = new THREE.Vector3()
    const hold = (i: number, j: number, rest: number, wi: number, wj: number) => { d.subVectors(p[j], p[i]); const l = d.length() || 1e-5, k = (l - rest) / l / (wi + wj || 1); if (wi) p[i].addScaledVector(d, k * wi); if (wj) p[j].addScaledVector(d, -k * wj) }
    this.acc = Math.min(this.acc + dt, .05)
    while (this.acc >= H) {
      this.acc -= H; this.t += H; const w = .8 + Math.sin(this.t * 1.7) * .6
      for (let i = C; i < p.length; i++) {
        const x = p[i], y = o[i], vx = (x.x - y.x) * .965, vy = (x.y - y.y) * .965, vz = (x.z - y.z) * .965, f = Math.sin(this.t * 4 + (i % C) * .7 - Math.floor(i / C) * .5) * .9; y.copy(x)
        x.x += vx + (.6 * w + back.x * (1.4 + f)) * H * H; x.y += vy - 11 * H * H; x.z += vz + (.4 * w + back.z * (1.4 + f)) * H * H
      }
      for (let c = 0; c < C; c++) { p[c].copy(pins[c]); o[c].copy(pins[c]) }
      for (let it = 0; it < 5; it++) {
        for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) { const i = r * C + c; hold(i - C, i, row, r === 1 ? 0 : 1, 1); if (c) hold(i - 1, i, wid(r), 1, 1) }
        for (let i = C; i < p.length; i++) { // ชนลำตัวและพื้น
          const k = THREE.MathUtils.clamp(d.subVectors(p[i], a).dot(ab) / L2, -.6, 1); d.copy(a).addScaledVector(ab, k); d.subVectors(p[i], d); const l = d.length(); if (l < rad && l > 1e-4) p[i].addScaledVector(d, (rad - l) / l)
          if (p[i].y < .04) p[i].y = .04
        }
      }
    }
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute; p.forEach((q, i) => P.setXYZ(i, q.x, q.y, q.z)); P.needsUpdate = true; this.mesh.geometry.computeVertexNormals()
  }
}
