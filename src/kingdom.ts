// อาณาจักรก่อนล่มสลาย: ตลาด น้ำพุ บ้านเรือน และปราสาท · ฉากเดียวกันมีสองสภาพ กลางวันสงบสุข กับคืนที่ถูกเผา
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hash, makeIsland, noise, type Colliders, type Tick } from './island.ts'
import { Flame, rimAll, softDot } from './look.ts'
import { Grove, rock, wind } from './nature.ts'

export const KINGDOM_R = 25
export const FOUNTAIN = new THREE.Vector3(0, 0, 2)
export const CASTLE_Z = -15
/** กองเถ้าหน้าปราสาท ที่ที่อัศวินฟื้นขึ้นมา และเป็นกองไฟพักหลังจากนั้น */
export const PYRE = new THREE.Vector3(0, 0, -5.4)
export type KingdomState = 'day' | 'siege' | 'ruins'

/** ชุดก่อสร้าง: เก็บชิ้นส่วนทุกชิ้นลงสีที่จุดยอด แล้วรวมเป็นก้อนเดียว */
class Kit {
  parts: THREE.BufferGeometry[] = []; private stack = new THREE.Matrix4()
  at(x: number, y: number, z: number, ry = 0) { this.stack.makeRotationY(ry).setPosition(x, y, z); return this }
  add(g: THREE.BufferGeometry, color: number, p = [0, 0, 0], r = [0, 0, 0], shade = .12) {
    const q = g.index ? g.toNonIndexed() : g.clone(); q.deleteAttribute('uv'); q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2])).setPosition(p[0], p[1], p[2])).applyMatrix4(this.stack); q.computeVertexNormals()
    const n = q.attributes.position.count, k = 1 + (hash(this.parts.length, 7) - .5) * 2 * shade, c = new THREE.Color(color).multiplyScalar(k), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
    q.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(q); return this
  }
  box(w: number, h: number, d: number, color: number, p: number[], r?: number[], shade?: number) { return this.add(new THREE.BoxGeometry(w, h, d), color, p, r, shade) }
  mesh(m: THREE.Material) { const o = new THREE.Mesh(mergeGeometries(this.parts), m); o.castShadow = o.receiveShadow = true; return o }
}
const WALL = 0xf6e7c8, WOOD = 0x7a4a2c, STONE = 0xb9bdca, STONE2 = 0x9298aa

/** บ้านโครงไม้ หลังคากระเบื้อง · ruin = พังและโหว่ */
function house(k: Kit, win: Kit, x: number, z: number, ry: number, w: number, d: number, roof: number, i: number, ruin: boolean) {
  k.at(x, 0, z, ry); win.at(x, 0, z, ry); const h = 2.3, H = h + 1.7, R = (n: number) => hash(i * 7.3 + n, 3)
  k.box(w + .25, .4, d + .25, STONE2, [0, .2, 0]).box(w, h, d, WALL, [0, h / 2 + .2, 0], undefined, .03)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(.2, h, .2, WOOD, [sx * w / 2, h / 2 + .2, sz * d / 2])
  for (const sz of [-1, 1]) { k.box(w + .2, .18, .14, WOOD, [0, h + .15, sz * (d / 2 + .02)]).box(w, .14, .12, WOOD, [0, 1.35, sz * (d / 2 + .02)]); for (const s of [-1, 1]) k.box(.13, 1.25, .1, WOOD, [s * w * .33, 1.9, sz * (d / 2 + .03)], [0, 0, s * .6]) }
  for (const sx of [-1, 1]) k.box(.12, .14, d, WOOD, [sx * (w / 2 + .02), 1.35, 0])
  if (!ruin) { const t = new THREE.CylinderGeometry(.001, w / 2, 1.7, 2, 1); t.dispose(); const g = new THREE.BufferGeometry(), a = w / 2, y0 = h + .2, y1 = H + .1, zz = d / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([-a, y0, zz, a, y0, zz, 0, y1, zz, a, y0, -zz, -a, y0, -zz, 0, y1, -zz], 3)); k.add(g, WALL, undefined, undefined, .03) }
  // หลังคาเป็นแผ่น ๆ ตอนพังจะหายไปบางแผ่น
  const L = Math.hypot(w / 2 + .35, 1.95), ang = Math.atan2(1.95, w / 2 + .35)
  for (const s of [-1, 1]) for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
    if (ruin && R(r * 9 + c + s * 40) < .52) continue
    const u = (r + .5) / 5, cx = s * (w / 2 + .35) * (1 - u), cy = h + .05 + 1.95 * u; k.box(L / 5 + .12, .13, (d + .7) / 4 - .02, roof, [cx, cy + (ruin ? -R(r + c) * .3 : 0), -(d + .7) / 2 + (c + .5) * (d + .7) / 4], [ruin ? (R(c + r * 3) - .5) * .5 : 0, 0, -s * ang + .05 * s], .16)
  }
  k.box(.2, .2, d + .8, WOOD, [0, H + .33, 0])
  if (!ruin || R(5) > .5) k.box(.5, 1.5, .5, STONE2, [w * .27, H + .1, -d * .2]).box(.62, .16, .62, STONE, [w * .27, H + .9, -d * .2])
  k.box(.95, 1.55, .12, 0x8a4f2a, [0, .98, d / 2 + .05]).box(1.15, .14, .2, WOOD, [0, 1.8, d / 2 + .06]).box(.07, .07, .1, 0xffcf5a, [.32, .95, d / 2 + .13])
  for (const s of [-1, 1]) { win.box(.62, .62, .06, 0xffffff, [s * w * .32, 1.05 + .75, d / 2 + .1], undefined, 0); k.box(.76, .1, .16, WOOD, [s * w * .32, 1.43, d / 2 + .12]).box(.05, .62, .1, WOOD, [s * w * .32, 1.8, d / 2 + .12]).box(.62, .05, .1, WOOD, [s * w * .32, 1.8, d / 2 + .12]); if (!ruin) for (let f = 0; f < 3; f++) k.add(new THREE.IcosahedronGeometry(.11, 0), [0xff7a9a, 0xffd34a, 0xffffff][(f + i) % 3], [s * w * .32 + (f - 1) * .22, 1.55, d / 2 + .22]) }
  if (ruin) for (let q = 0; q < 6; q++) k.box(.3 + R(q) * .7, .2 + R(q + 9) * .3, .3 + R(q + 5) * .4, q % 2 ? WOOD : STONE2, [(R(q + 1) - .5) * w * 1.5, .15, d / 2 + .5 + R(q + 2) * 1.3], [R(q), R(q + 3) * 3, R(q + 4)])
}

function tower(k: Kit, win: Kit, x: number, z: number, r: number, h: number, i: number, ruin: boolean) {
  k.at(x, 0, z); win.at(x, 0, z); const H = ruin ? h * (.45 + hash(i, 12) * .35) : h, rows = Math.ceil(H / .8)
  for (let y = 0; y < rows; y++) { const g = new THREE.CylinderGeometry(r * (1 - y * .006), r * (1.004 - y * .006), .8, 18, 1, false); k.add(g, y % 2 ? STONE : 0xc6cad6, [0, y * .8 + .4, 0], [0, y * .17, 0], .07) }
  if (ruin) { for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283; if (hash(q, i) > .4) k.box(r * .55, .5 + hash(q, i + 2), .4, STONE, [Math.cos(a) * r * .8, rows * .8 + .2, Math.sin(a) * r * .8], [0, -a, (hash(q, 1) - .5) * .4]) } return }
  k.add(new THREE.CylinderGeometry(r * 1.2, r, .5, 18), STONE2, [0, h + .1, 0]); for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; k.box(.34, .5, .5, STONE, [Math.cos(a) * r * 1.1, h + .6, Math.sin(a) * r * 1.1], [0, -a, 0]) }
  k.add(new THREE.ConeGeometry(r * 1.22, r * 2.4, 18), 0x3a6ad0, [0, h + .6 + r * 1.2, 0], undefined, .05).add(new THREE.SphereGeometry(.17, 10, 8), 0xffcf5a, [0, h + .7 + r * 2.4, 0])
  for (const a of [Math.PI / 2, .6, 2.5]) for (const y of [.45, .75]) win.box(.32, .75, .1, 0xffffff, [Math.cos(a) * r, h * y, Math.sin(a) * r], [0, Math.PI / 2 - a, 0], 0)
}

function castle(k: Kit, win: Kit, ruin: boolean) {
  const Z = CASTLE_Z, wall = (x0: number, x1: number, z: number, h: number) => {
    k.at(0, 0, 0); const n = Math.round((x1 - x0) / 1.1), w = (x1 - x0) / n
    for (let i = 0; i < n; i++) for (let y = 0; y < h / .8; y++) { const X = x0 + (i + .5) * w; if (ruin && y > 1 && noise(X * .55 + 3, y * .35) * h < y * .62) continue; k.box(w * .985, .78, 1.3, STONE, [X, y * .8 + .4, z], undefined, .08) }
    if (!ruin) for (let i = 0; i < n; i += 2) k.box(w * .9, .6, 1.4, STONE2, [x0 + (i + .5) * w, h + .3, z])
  }
  wall(-12, -4.6, Z - 1, 4.8); wall(4.6, 12, Z - 1, 4.8); k.at(0, 0, 0)
  if (!ruin) wall(-3, 3, Z - 1.4, 6.4)
  // ซุ้มประตู
  k.at(0, 0, 0); for (const s of [-1, 1]) k.box(.7, 3.5, .5, STONE2, [s * 1.75, 1.75, Z - .55]); for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; if (!ruin || i % 3) k.box(.62, .5, .55, STONE2, [Math.cos(a) * 1.75, 3.4 + Math.sin(a) * 1.3, Z - .55], [0, 0, a]) }
  if (!ruin) { k.box(3, 4.2, .2, 0x8a5230, [0, 2.1, Z - .65]); for (const x of [-1, -.35, .35, 1]) k.box(.07, 4.2, .1, WOOD, [x, 2.1, Z - .52]); for (const y of [.8, 2.6]) k.box(3, .16, .12, 0xd8a03a, [0, y, Z - .5]) }
  tower(k, win, -4, Z - .7, 1.45, 8, 1, ruin); tower(k, win, 4, Z - .7, 1.45, 8, 2, ruin); tower(k, win, -12.4, Z - 1, 1.8, 6.6, 3, ruin); tower(k, win, 12.4, Z - 1, 1.8, 6.6, 4, ruin)
  tower(k, win, 0, Z - 7, 2.3, 14.5, 5, ruin); tower(k, win, -5.4, Z - 5.6, 1.6, 10.5, 6, ruin); tower(k, win, 5.4, Z - 5.6, 1.6, 11.5, 7, ruin)
  if (ruin) { k.at(0, 0, 0); for (let q = 0; q < 46; q++) { const s = .3 + hash(q, 50) * .8, a = (hash(q, 51) - .5) * 25; if (Math.abs(a) < 3) continue; k.box(s, s * .7, s, q % 4 ? STONE2 : WOOD, [a, s * .3, Z + .6 + hash(q, 52) * 1.7], [hash(q, 53), hash(q, 54) * 3, hash(q, 55)]) } }
}

const cobble = () => {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!; x.fillStyle = '#8f8474'; x.fillRect(0, 0, N, N)
  for (let r = 0; r < 12; r++) for (let q = 0; q < 10; q++) { const w = N / 10, h = N / 12, l = 66 + hash(q, r) * 14; x.fillStyle = `hsl(${32 + hash(r, q) * 14} ${16 + hash(q, r + 9) * 10}% ${l}%)`; const X = (q + (r % 2) * .5) * w, Y = r * h; for (const o of [0, -N]) { x.beginPath(); x.roundRect(X + 3 + o, Y + 3, w - 6, h - 6, 11); x.fill() } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
const banner = (c1: number, c2: number, w: number, h: number) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color(c1) }, uB: { value: new THREE.Color(c2) }, uDim: { value: 1 } },
  vertexShader: 'varying vec2 vU; varying float vS; uniform float uT; void main(){ vU = uv; vec3 p = position; float k = 1. - uv.y; vec4 w = modelMatrix * vec4(p, 1.); float s = sin(uT * 2.4 + uv.y * 5. + w.x) * k; p.z += s * .16; vS = cos(uT * 2.4 + uv.y * 5. + w.x) * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
  fragmentShader: `varying vec2 vU; varying float vS; uniform vec3 uA, uB; uniform float uDim; void main(){ vec2 p = (vU - .5) * vec2(${w.toFixed(2)}, ${h.toFixed(2)}); if (vU.y < .14 * abs(vU.x - .5) * 2.) discard; float e = step(${(w / 2 - .09).toFixed(3)}, abs(p.x)); vec2 q = p - vec2(0., .15); float d = abs(q.x) + abs(q.y) * .7; float m = max(e, step(d, .26) - step(d, .13)); gl_FragColor = vec4(mix(uA, uB, m) * (.85 + vS * .2) * uDim, 1.); }`,
})

export function buildKingdom() {
  const root = new THREE.Group(), day = new THREE.Group(), night = new THREE.Group(), wreck = new THREE.Group(), after = new THREE.Group(), col: Colliders = { circles: [[0, 0, -(KINGDOM_R - 1)]], boxes: [[-26, -30, 26, CASTLE_Z + .1]] }, dayT: Tick[] = [], nightT: Tick[] = [], afterT: Tick[] = [], dot = softDot(); root.add(day, night, wreck, after); let wreckMat!: THREE.MeshStandardMaterial, winMat!: THREE.MeshStandardMaterial
  root.add(makeIsland({ R: KINGDOM_R, seed: 3, clumps: 21000, flowers: 1100, dark: 0x3d8f4a, mid: 0x62b04c, light: 0xa4d45c, soil: 0xa8906c, dirt: (x, z) => Math.max(0, 1.5 - Math.max(0, Math.hypot(x, z - 2) - 6.6) * .8, 1.4 - Math.max(0, Math.abs(x) - 1.9) * .9, z < CASTLE_Z + 3.4 ? 1.4 : 0) }, 14))
  const stone = cobble(), paved: THREE.MeshStandardMaterial[] = [], ground = (g: THREE.BufferGeometry, y: number) => { const p = g.attributes.position, uv: number[] = []; for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 3.4, p.getZ(i) / 3.4); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: stone, roughness: .95 })); m.position.y = y; m.receiveShadow = true; paved.push(m.material as THREE.MeshStandardMaterial); root.add(m) }
  ground(new THREE.CircleGeometry(6.7, 64).rotateX(-Math.PI / 2).translate(0, 0, 2), .035); ground(new THREE.PlaneGeometry(3.6, 36, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 3), .03); ground(new THREE.PlaneGeometry(9, 4.4).rotateX(-Math.PI / 2).translate(0, 0, CASTLE_Z + 1.9), .034)

  // ---------- บ้าน ปราสาท สองสภาพ ----------
  const HOUSES: [number, number, number, number, number, number][] = [[-10.6, 6.4, Math.PI / 2 - .2, 4.4, 3.6, 0xd8563c], [-11.4, -.6, Math.PI / 2 + .1, 4, 3.4, 0x4a8ed0], [10.8, 6, -Math.PI / 2 + .2, 4.4, 3.6, 0x5aa85a], [11.6, -1.4, -Math.PI / 2 - .1, 4, 3.4, 0xe0903a], [-7.4, 14.6, 2.45, 4.2, 3.4, 0x9a6ad0], [7.6, 14.4, -2.45, 4.2, 3.4, 0xd8563c], [-15.6, -8.2, 1.1, 3.8, 3.2, 0xe0a83a], [15.6, -8.4, -1.1, 3.8, 3.2, 0x4a8ed0], [-17.4, 9.6, 1.9, 3.8, 3.2, 0x5aa85a], [17.4, 9.4, -1.9, 3.8, 3.2, 0x9a6ad0]]
  for (const ruin of [false, true]) {
    const k = new Kit(), w = new Kit(); HOUSES.forEach(([x, z, r, a, d, c], i) => house(k, w, x, z, r, a, d, c, i, ruin)); castle(k, w, ruin)
    const m = k.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, color: ruin ? 0x5a4640 : 0xffffff, envMapIntensity: .6, side: THREE.DoubleSide })), wm = new THREE.Mesh(mergeGeometries(w.parts), new THREE.MeshStandardMaterial({ color: ruin ? 0x1a0a06 : 0x9fd4f4, roughness: .15, emissive: ruin ? 0xff5a14 : 0x000000, emissiveIntensity: 1.6 })); if (ruin) { wreckMat = m.material as THREE.MeshStandardMaterial; winMat = wm.material as THREE.MeshStandardMaterial } (ruin ? wreck : day).add(m, wm)
  }
  for (const [x, z] of HOUSES) col.circles.push([x, z, 2.5])

  // ---------- น้ำพุ ----------
  const F = FOUNTAIN, fk = new Kit().at(F.x, 0, F.z); fk.add(new THREE.CylinderGeometry(1.75, 1.9, .6, 28, 1, true), STONE, [0, .3, 0]).add(new THREE.TorusGeometry(1.75, .14, 8, 28).rotateX(Math.PI / 2), 0xd4d8e2, [0, .6, 0]).add(new THREE.CylinderGeometry(.24, .38, 1.5, 12), STONE, [0, .75, 0]).add(new THREE.CylinderGeometry(.85, .3, .3, 20), 0xd4d8e2, [0, 1.55, 0]).add(new THREE.CylinderGeometry(.12, .18, .7, 10), STONE, [0, 1.95, 0]).add(new THREE.SphereGeometry(.2, 12, 10), 0xffcf5a, [0, 2.4, 0])
  root.add(fk.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }))); col.circles.push([F.x, F.z, 1.95])
  const wu = { uT: { value: 0 } }, water = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4ab0e0, roughness: .08, metalness: .1 })); water.position.set(F.x, .48, F.z); day.add(water)
  const fall = new THREE.Mesh(new THREE.LatheGeometry([[.05, 2.5], [.4, 2.52], [.8, 2.1], [1.05, 1.3], [1.2, .48]].map(p => new THREE.Vector2(p[0], p[1])), 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: wu, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uT; float h(float x){ return fract(sin(x * 91.3) * 4375.5); } void main(){ float c = floor(vU.x * 60.), s = fract(vU.y * 2.2 - uT * 1.5 + h(c)); gl_FragColor = vec4(vec3(.75,.92,1.), (.12 + .55 * smoothstep(.45, 1., s)) * step(.35, h(c + 4.)) * smoothstep(1., .85, vU.y)); }' })); fall.position.set(F.x, 0, F.z); day.add(fall); dayT.push((_, t) => { wu.uT.value = t })

  // ---------- แผงขนมปัง ธงเทศกาล ----------
  const s = new Kit().at(-5.6, 0, 6.4, 2.2); for (const x of [-1.2, 1.2]) for (const z of [-.6, .6]) s.box(.1, 2.2 + z * .3, .1, WOOD, [x, 1.1, z]); s.box(2.5, .12, 1, 0xa8703f, [0, .95, .15]).box(2.4, .9, .1, 0x9a6234, [0, .45, .6])
  for (let i = 0; i < 6; i++) s.box(.44, .07, 1.7, i % 2 ? 0xffffff : 0xe8505a, [-1.1 + i * .44, 2.28, .1], [.2, 0, 0], .02)
  for (let i = 0; i < 9; i++) s.add(new THREE.SphereGeometry(.16, 10, 8).scale(1.3, .8, 1), [0xd8954a, 0xc07a34, 0xe8b060][i % 3], [-1 + i * .25, 1.1, .1 + (i % 2) * .3])
  day.add(s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }))); col.circles.push([-5.6, 6.4, 1.25])
  const bunt: number[] = [], bc: number[] = [], poles = [[-7.6, 8.6], [-8, .2], [7.8, 8.4], [8.2, -1], [-6.4, -10.4], [6.4, -10.4]], line = (a: number[], b: number[], n: number, k0: number) => { for (let i = 0; i < n; i++) { const P = (u: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * u, 4.1 - Math.sin(u * Math.PI) * .9, a[1] + (b[1] - a[1]) * u), p = P(i / n), q = P((i + .8) / n), c = new THREE.Color([0xff6a7a, 0xffd34a, 0x5ab8ff, 0x7ad87a, 0xffffff][(i + k0) % 5]); bunt.push(p.x, p.y, p.z, q.x, q.y, q.z, (p.x + q.x) / 2, (p.y + q.y) / 2 - .42, (p.z + q.z) / 2); for (let j = 0; j < 3; j++) bc.push(c.r, c.g, c.b) } }
  line(poles[0], poles[2], 26, 0); line(poles[1], poles[3], 28, 2); line(poles[0], poles[1], 14, 1); line(poles[2], poles[3], 15, 3); line(poles[1], poles[4], 16, 2); line(poles[3], poles[5], 14, 0)
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bunt, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bg.computeVertexNormals(); day.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })))
  const pk = new Kit().at(0, 0, 0); for (const [x, z] of poles) { pk.add(new THREE.CylinderGeometry(.06, .08, 4.2, 8), WOOD, [x, 2.1, z]).add(new THREE.SphereGeometry(.13, 10, 8), 0xffcf5a, [x, 4.25, z]); col.circles.push([x, z, .15]) } root.add(pk.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })))
  const flag = banner(0x2f5fd0, 0xffd35a, 1.3, 2.9); for (const x of [-7.2, -9.6, 7.2, 9.6]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.9, 1, 16), flag); f.position.set(x, 2.9, CASTLE_Z - .24); day.add(f) } dayT.push((_, t) => { flag.uniforms.uT.value = t })
  // หุ่นฟางซ้อมดาบ
  const dk = new Kit().at(0, 0, 0); dk.add(new THREE.CylinderGeometry(.07, .07, 1.5, 8), WOOD, [0, .75, 0]).add(new THREE.CylinderGeometry(.06, .06, 1.3, 8), WOOD, [0, 1.12, 0], [0, 0, Math.PI / 2]).add(new THREE.CylinderGeometry(.3, .36, .8, 12), 0xe0b858, [0, 1, 0]).add(new THREE.SphereGeometry(.26, 14, 10), 0xecc870, [0, 1.62, 0]).add(new THREE.TorusGeometry(.33, .04, 6, 16).rotateX(Math.PI / 2), 0xc84a3a, [0, 1, 0]).add(new THREE.ConeGeometry(.36, .3, 12), 0x9a6234, [0, 1.92, 0])
  const dummy = new THREE.Group(); dummy.add(dk.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))); dummy.position.set(6.4, 0, 5.4); day.add(dummy); const dummyCol: [number, number, number] = [6.4, 5.4, .4]; col.circles.push(dummyCol)

  // ---------- ต้นไม้ ----------
  const grove = new Grove(); root.add(grove.root); const leaves = [0x6cc04a, 0xffa8c0, 0x58b45a, 0xffc0d0, 0x86cc50]
  for (let i = 0; i < 24; i++) { const a = -2.05 + i / 23 * 4.1, r = 21.6 + hash(i, 61) * 1.8, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 3 || HOUSES.some(h => Math.hypot(h[0] - x, h[1] - z) < 3.4)) continue; grove.tree(x, z, .9 + hash(i, 62) * .45, i, leaves[i % 5]); col.circles.push([x, z, .45]) }
  for (let i = 0; i < 16; i++) { const a = hash(i, 71) * 6.283, r = 14 + hash(i, 72) * 8, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < CASTLE_Z + 4 || Math.abs(x) < 3 || HOUSES.some(h => Math.hypot(h[0] - x, h[1] - z) < 3.3)) continue; grove.bush(x, z, .8 + hash(i, 73) * .5, i, [0x5cb04a, 0x7cc454][i % 2]) }
  for (let i = 0; i < 6; i++) { const a = 1 + i * .9; root.add(rock(Math.sin(a) * 23, Math.cos(a) * 23, .6, i)) }

  // ---------- กลีบดอกไม้ปลิว / เถ้าไฟลอย ----------
  const drift = (parent: THREE.Object3D, T: Tick[], n: number, color: number, size: number, up: number, add: boolean) => {
    const p = new Float32Array(n * 3).map((_, i) => i % 3 === 1 ? Math.random() * 11 : (Math.random() - .5) * 42), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const o = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color, size, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); o.frustumCulled = false; parent.add(o)
    T.push((dt, t) => { for (let i = 0; i < n; i++) { const q = i * 3; p[q] += (Math.sin(t * .9 + i) * .7 + .5) * dt; p[q + 2] += Math.cos(t * .7 + i * 1.7) * .6 * dt; p[q + 1] += up * (.6 + (i % 5) * .2) * dt; if (p[q + 1] < 0) p[q + 1] = 11; if (p[q + 1] > 11) p[q + 1] = 0; if (p[q] > 21) p[q] = -21 } g.attributes.position.needsUpdate = true })
  }
  drift(day, dayT, 110, 0xffb8d0, .17, -.45, false); drift(night, nightT, 260, 0xff8a34, .16, 1.3, true)

  // ---------- ไฟไหม้และควัน ----------
  const fires: [number, number, number, number][] = [[-9.4, 6, 1.6, 2.2], [-10.6, -.4, 3, 1.6], [9.8, 6.4, 1.8, 2.3], [11, -1.8, 2.6, 1.9], [-7, 13.6, 2.2, 2], [7.4, 13.4, 1.4, 2.2], [-15, -7.8, 2.4, 1.8], [15, -8, 2.6, 1.8], [-8.4, CASTLE_Z + .8, 0, 2.4], [8.8, CASTLE_Z + .8, 0, 2.2], [-5.4, 6.4, 0, 1.7], [-5.4, CASTLE_Z - 5, 7, 3], [5.4, CASTLE_Z - 5, 6, 3], [0, CASTLE_Z - 6, 9, 3.6]]
  for (const [x, z, y, s2] of fires) { const f = new Flame({ n: 14, r: .34 * s2, h: 1.5 * s2, size: .7 * s2, light: 0, dist: 1 }, dot); f.group.position.set(x, y, z); night.add(f.group); nightT.push((d, t) => f.tick(d, t)) }
  const lamps: THREE.PointLight[] = []; for (const [x, z] of [[-7.5, 5], [7.8, 4], [0, -11]]) { const l = new THREE.PointLight(0xff6a24, 40, 17, 1.5); l.position.set(x, 3.2, z); night.add(l); lamps.push(l) } nightT.push((_, t) => lamps.forEach((l, i) => { l.intensity = 40 * (.85 + Math.sin(t * 9 + i * 2) * .1 + Math.sin(t * 21 + i) * .06) }))
  const smokeMat = new THREE.SpriteMaterial({ map: dot, color: 0x1a0f12, transparent: true, opacity: .4, depthWrite: false }), puffs: { s: THREE.Sprite; x: number; z: number; y: number; k: number }[] = []
  for (let i = 0; i < 36; i++) { const f = fires[i % fires.length], q = new THREE.Sprite(smokeMat); night.add(q); puffs.push({ s: q, x: f[0], z: f[1], y: f[2] + f[3] * 1.6, k: Math.random() }) } nightT.push((dt, t) => puffs.forEach((p, i) => { p.k = (p.k + dt * .13) % 1; p.s.position.set(p.x + p.k * 3 + Math.sin(t * .6 + i) * .5, p.y + p.k * 9, p.z + Math.sin(i) * p.k * 2); p.s.scale.setScalar((1.5 + p.k * 5) * Math.min(1, p.k * 6) * Math.min(1, (1 - p.k) * 3)) }))

  // ---------- ซากเมืองยามเช้า: เถ้าโปรย ควันจาง และกองเถ้าที่กลายเป็นกองไฟพัก ----------
  drift(after, afterT, 230, 0xd8d2d0, .1, -.38, false); drift(after, afterT, 46, 0xff9a4a, .09, .5, true)
  const wisp = new THREE.SpriteMaterial({ map: dot, color: 0x6a6068, transparent: true, opacity: .16, depthWrite: false }), wisps: { s: THREE.Sprite; f: typeof fires[number]; k: number }[] = []
  for (let i = 0; i < 25; i++) { const q = new THREE.Sprite(wisp); after.add(q); wisps.push({ s: q, f: fires[[1, 3, 7, 11, 13][i % 5]], k: (i / 25 * 3.1) % 1 }) } afterT.push((dt, t) => wisps.forEach((p, i) => { p.k = (p.k + dt * .07) % 1; p.s.position.set(p.f[0] + p.k * 3.4 + Math.sin(t * .4 + i) * .4, p.f[2] + .6 + p.k * 11, p.f[1] + Math.sin(i) * p.k * 2); p.s.scale.setScalar((.9 + p.k * 4.6) * Math.min(1, p.k * 5) * Math.min(1, (1 - p.k) * 2.5)) }))
  const rb = new Kit().at(0, 0, 0); for (let i = 0; i < 62; i++) { const a = hash(i, 80) * 6.283, r = 5 + hash(i, 81) * 13, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < 2.2 || Math.hypot(x - PYRE.x, z - PYRE.z) < 3.4 || z < CASTLE_Z + 1) continue; const q = .12 + hash(i, 82) * .32; if (i % 3) rb.box(q * 1.5, q, q * 1.2, i % 2 ? STONE2 : WALL, [x, q * .35, z], [hash(i, 83), hash(i, 84) * 6, hash(i, 85)]); else rb.box(.14, .14, 1 + hash(i, 86) * 1.3, 0x2a1c16, [x, .12, z], [hash(i, 83) * .2, hash(i, 84) * 6, 0]) }
  after.add(rb.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0xa89c94 })))
  // กองเถ้า: เนินขรุขระกับฟืนไหม้และดาบเก่าปักอยู่
  const pile = new THREE.Group(); pile.position.copy(PYRE); after.add(pile)
  const ag = new THREE.CircleGeometry(1, 72, 0, Math.PI * 2), seg: number[] = [], ai: number[] = []; ag.dispose(); const RN = 22, SN = 72; for (let r = 0; r <= RN; r++) for (let i = 0; i <= SN; i++) { const u = r / RN, a = i / SN * Math.PI * 2, R = 1.75 * u * (1 + Math.sin(a * 3 + 1) * .08 + Math.sin(a * 7) * .04), x = Math.cos(a) * R, z = Math.sin(a) * R; seg.push(x, .46 * Math.pow(1 - u, 1.15) * (1 + (noise(x * 2.2 + 9, z * 2.2) - .5) * .9) + (noise(x * 8 + 4, z * 8) - .5) * .09 * (1 - u) + .045 * (1 - u * u), z); if (r < RN && i < SN) { const q = r * (SN + 1) + i; ai.push(q, q + 1, q + SN + 1, q + 1, q + SN + 2, q + SN + 1) } }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); pg.setIndex(ai); pg.computeVertexNormals(); const coal = { value: 1 }
  const pm = new THREE.MeshStandardMaterial({ color: 0x67656f, roughness: 1, envMapIntensity: .4, side: THREE.DoubleSide }); pm.onBeforeCompile = sh => { sh.uniforms.uCoal = coal; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vA; uniform float uCoal; float qh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float qn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(qh(i), qh(i+vec2(1,0)), f.x), mix(qh(i+vec2(0,1)), qh(i+vec2(1,1)), f.x), f.y); }`)
    .replace('#include <map_fragment>', '#include <map_fragment>\n float an = qn(vA.xz * 5.) * .6 + qn(vA.xz * 17.) * .4; diffuseColor.rgb *= .55 + an * .75;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float er = 1. - smoothstep(.1, 1.1, length(vA.xz)); totalEmissiveRadiance += vec3(1.7, .36, .05) * smoothstep(.62, .85, an + er * .25) * er * uCoal;') }
  const ash = new THREE.Mesh(pg, pm); ash.receiveShadow = true; pile.add(ash)
  const lk = new Kit().at(0, 0, 0); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; lk.add(new THREE.CylinderGeometry(.06, .085, 1, 7), 0x2a1c18, [Math.cos(a) * .5, .28, Math.sin(a) * .5], [Math.sin(a) * 1.05, 0, -Math.cos(a) * -1.05]) } for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; lk.add(new THREE.DodecahedronGeometry(.17 + hash(i, 90) * .1, 0).scale(1, .7, 1), 0x7a7680, [Math.cos(a) * 1.5, .08, Math.sin(a) * 1.5], [i, i * 2, 0]) } pile.add(lk.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })))
  const sk = new Kit().at(0, 0, 0); sk.box(.085, 1.15, .022, 0xa8a4a8, [0, .85, 0], undefined, .02).box(.36, .06, .07, 0x9a6a34, [0, 1.42, 0]).add(new THREE.CylinderGeometry(.026, .03, .24, 8), 0x4a2a20, [0, 1.56, 0]).add(new THREE.SphereGeometry(.045, 10, 8), 0x9a6a34, [0, 1.7, 0]); const relicSword = sk.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .5 })); relicSword.rotation.set(.12, .5, .16); pile.add(relicSword)
  const pyreFire = new Flame({ n: 150, r: .3, h: 1.5, size: .85, light: 20, dist: 14, sparks: true }, dot); pyreFire.group.position.y = .3; pile.add(pyreFire.group); let heat = 0, want = 1
  afterT.push((dt, t) => { heat += (want - heat) * Math.min(1, 2.2 * dt); pyreFire.tick(dt, t); pyreFire.light.intensity *= heat; pyreFire.power(heat); coal.value = pyre.glow * (.75 + Math.sin(t * 2.6) * .25) })
  /** glow = ถ่านคุในกองเถ้า 0..1+, lit = จุดเป็นกองไฟแล้ว */
  const pyre = { at: PYRE, glow: 1, sword: relicSword, light(v: boolean, now = false) { want = v ? 1 : 0; if (now) heat = want } }
  const pyreCol: [number, number, number] = [PYRE.x, PYRE.z, .01]; col.circles.push(pyreCol)

  rimAll(root, 0xd8e8ff, 3, .22)
  /** กันกล้องทะลุกำแพงปราสาทกับบ้าน: ถอยไม่ได้ก็ยกขึ้นแทน */
  const clearCam = (cam: THREE.Vector3, at: THREE.Vector3, lift = 1) => {
    const lim = CASTLE_Z + 1.4, L = cam.distanceTo(at)
    if (cam.z < lim) { const k = THREE.MathUtils.clamp((lim - at.z) / (cam.z - at.z), 0, 1); cam.x = at.x + (cam.x - at.x) * k; cam.z = Math.max(lim, at.z + (cam.z - at.z) * k); cam.y = at.y + (cam.y - at.y) * (k + (1 - k) * lift); const h = Math.hypot(cam.x - at.x, cam.z - at.z); cam.y = Math.max(cam.y, at.y + Math.min(Math.sqrt(Math.max(0, L * L - h * h)), h * .45 + 1.3) * lift) }
    // บ้านบังตัวเรา: เงยกล้องขึ้นข้ามหลังคาทีละนิดจนเห็นตัว
    const dx = cam.x - at.x, dy = cam.y - at.y, dz = cam.z - at.z, h = Math.hypot(dx, dz) || .01, R = Math.hypot(h, dy), p0 = Math.atan2(dy, h), near = HOUSES.filter(q => Math.hypot(q[0] - at.x, q[1] - at.z) < R + 3.4)
    if (!near.length) return
    for (let p = p0; p < 1.4; p += .05) {
      const c = Math.cos(p) * R / h, y = Math.sin(p) * R; let hit = false
      for (let i = 2; i <= 14 && !hit; i++) { const k = i / 14, X = at.x + dx * c * k, Z = at.z + dz * c * k, Y = at.y + y * k; hit = Y < 5.2 && near.some(q => Math.hypot(q[0] - X, q[1] - Z) < 3.3) }
      if (!hit || p + .05 >= 1.4) { cam.set(at.x + dx * c, at.y + y, at.z + dz * c); return }
    }
  }
  /** จุดนี้อยู่ในบ้านหรือกำแพงไหม (ไว้เลือกมุมกล้องคัตซีน) */
  const inside = (p: THREE.Vector3) => p.z < CASTLE_Z + .6 || (p.y < 4.5 && HOUSES.some(h => Math.hypot(h[0] - p.x, h[1] - p.z) < 3.1)) || (p.y < 2.6 && ([[dummy.position.x, dummy.position.z, .8], [-5.6, 6.4, 1.6], [F.x, F.z, 1.9], ...poles.map(q => [...q, .2])]).some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < q[2]))
  /** สลับสภาพ: กลางวันสงบสุข / คืนที่ถูกเผา / ซากเมืองยามเช้า */
  const setState = (v: KingdomState) => { day.visible = v === 'day'; night.visible = v === 'siege'; wreck.visible = v !== 'day'; after.visible = v === 'ruins'; dummyCol[2] = v === 'day' ? .4 : .01; pyreCol[2] = v === 'ruins' ? 1.35 : .01; wreckMat.color.set(v === 'ruins' ? 0x9c8f8a : 0x5a4640); for (const m of paved) m.color.set(v === 'ruins' ? 0x9a94a0 : 0xffffff); winMat.emissiveIntensity = v === 'ruins' ? 0 : 1.6; wind.uBurn.value = v === 'day' ? 0 : v === 'siege' ? .55 : .93 }
  setState('day')
  return { root, col, dummy, setState, pyre, after, clearCam, inside, occlude: grove.occlude.bind(grove), tick: (dt: number, t: number) => (night.visible ? nightT : after.visible ? afterT : dayT).forEach(f => f(dt, t)) }
}
export type Kingdom = ReturnType<typeof buildKingdom>
