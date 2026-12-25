// มนุษย์และเทพธิดาที่ปั้นเอง: หน้าวาดบนผืนที่แนบหัว ผมเป็นช่อ กระโปรงเป็นแผ่นที่พลิ้วได้
import * as THREE from 'three'
import { stand, Rig, type Body, type Chain, type Clip, type Gait } from './rig.ts'
import { clay, Sculpt, strands, type Joint, type Lock, type Mat, type P3 } from './sculpt.ts'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), css = (c: number, a = 1) => { const k = new THREE.Color(c).getStyle(); return a < 1 ? k.replace('rgb', 'rgba').replace(')', `,${a})`) : k }
export type Mood = 'smile' | 'joy' | 'sad' | 'fear' | 'calm'
export interface Folk {
  scale: number; skin: number; blush: number; eye: [dark: number, light: number]; hair: [root: number, tip: number]
  style: 'princess' | 'goddess' | 'bun' | 'boy' | 'elder'; lash: boolean
  top: number; sleeve: number; skirt: [number, number]; under: number; trim: number; glove?: number; boots: number; pants: number
  /** ความยาวกระโปรง 1 = ถึงพื้น */ len: number; open: boolean; apron?: number; gold?: boolean; wide?: number; head?: number; mood: Mood; self?: number; rim?: number
}
export const FOLK: Record<'princess' | 'goddess' | 'baker' | 'child' | 'oldGuard' | 'lumber' | 'fisher' | 'armsman' | 'tailor' | 'grocer' | 'smith' | 'elder' | 'girl' | 'farmer' | 'charmer' | 'rigger' | 'docker' | 'lightman' | 'deckboy' | 'stranger', Folk> = {
  princess: { scale: .97, skin: 0xffdcc6, blush: 0xff8a8a, eye: [0x1c3f9a, 0x5cc8ff], hair: [0xe8952c, 0xffe28c], style: 'princess', lash: true, top: 0xfff4f2, sleeve: 0xffa9c4, skirt: [0xff8fb4, 0xffc2d6], under: 0xfffafa, trim: 0xf6c04a, glove: 0xffffff, boots: 0xffffff, pants: 0xffffff, len: 1, open: true, gold: true, mood: 'smile' },
  goddess: { scale: 1.4, skin: 0xffeede, blush: 0xffb09a, eye: [0xb06a10, 0xffdf70], hair: [0x9c96cc, 0xe6e4ff], style: 'goddess', lash: true, top: 0xfffaf0, sleeve: 0xbcd2f6, skirt: [0xfff8ea, 0xb4caf4], under: 0xf6e2b0, trim: 0xf2b838, boots: 0xf2c050, pants: 0xffeede, len: 1.06, open: true, gold: true, mood: 'calm', self: .05, rim: .7 },
  baker: { scale: 1, skin: 0xf6c6a0, blush: 0xf07860, eye: [0x3a2412, 0x9a6a34], hair: [0x6e3218, 0xa8562c], style: 'bun', lash: true, top: 0xf8ecd8, sleeve: 0xf8ecd8, skirt: [0x4f8a4c, 0x77b06a], under: 0xf2e6cc, trim: 0x8a5a30, boots: 0x6a4024, pants: 0xf2e6cc, len: .9, open: false, apron: 0xfffaf0, wide: 1.16, mood: 'smile' },
  child: { scale: .72, skin: 0xffd2ac, blush: 0xff8a70, eye: [0x3a2010, 0xa86a2c], hair: [0x5a2c14, 0x8e4c26], style: 'boy', lash: false, top: 0xf2b83a, sleeve: 0xf2b83a, skirt: [0xf2b83a, 0xe09a28], under: 0x3a66b0, trim: 0x3a66b0, boots: 0x7a4a2a, pants: 0x3a66b0, len: .34, open: false, head: 1.16, mood: 'joy' },
  oldGuard: { scale: 1.05, skin: 0xe8b48e, blush: 0xd87058, eye: [0x2c3a4a, 0x7a9ab8], hair: [0xb8b4ac, 0xf4f0e8], style: 'elder', lash: false, top: 0x34589e, sleeve: 0x34589e, skirt: [0x34589e, 0x274684], under: 0x5a4030, trim: 0xd8a848, boots: 0x4a3222, pants: 0x4c4a58, len: .38, open: false, wide: 1.24, mood: 'calm' },
  lumber: { scale: 1.08, skin: 0xe0a47a, blush: 0xd06a50, eye: [0x2a2010, 0x8a6a2c], hair: [0x5a2410, 0xb0562a], style: 'elder', lash: false, top: 0xa8382c, sleeve: 0xa8382c, skirt: [0x5c4230, 0x463022], under: 0x3a3026, trim: 0xc8a060, boots: 0x3a2618, pants: 0x4a5a3a, len: .3, open: false, wide: 1.3, mood: 'calm' },
  armsman: { scale: 1.06, skin: 0xd89a70, blush: 0xc86048, eye: [0x2a1a10, 0x8a5a2c], hair: [0x1c1a20, 0x4a4652], style: 'elder', lash: false, top: 0x7a3428, sleeve: 0xe8d8bc, skirt: [0x5a3a2a, 0x46301f], under: 0x3a2c24, trim: 0xc8a060, boots: 0x3a2418, pants: 0x4a4450, len: .3, open: false, apron: 0x6a4428, wide: 1.28, mood: 'smile' },
  tailor: { scale: 1, skin: 0xffd8bc, blush: 0xf08070, eye: [0x1c3a5a, 0x5a9ad8], hair: [0x24365a, 0x5a7ab0], style: 'bun', lash: true, top: 0x3f78b8, sleeve: 0xf4ecdc, skirt: [0x2c5688, 0x5a94cc], under: 0xf4ecdc, trim: 0xf0c868, boots: 0x3a3040, pants: 0xf4ecdc, len: .93, open: false, wide: 1.02, mood: 'smile' },
  grocer: { scale: .96, skin: 0xf0be98, blush: 0xf07860, eye: [0x2a3a14, 0x7aa83c], hair: [0x8a3a14, 0xe07a34], style: 'boy', lash: false, top: 0x5a9a56, sleeve: 0xf0e4c8, skirt: [0x5a9a56, 0x3c7040], under: 0x6a5038, trim: 0xf0d068, boots: 0x5a3a24, pants: 0x6a5038, len: .36, open: false, apron: 0xf4e8cc, wide: 1.16, mood: 'joy' },
  smith: { scale: 1.12, skin: 0xb87a54, blush: 0xb85844, eye: [0x2a1a30, 0x8a5ab8], hair: [0x3a3444, 0x8a8298], style: 'elder', lash: false, top: 0x4a3c5c, sleeve: 0xb87a54, skirt: [0x3a2e2a, 0x2c2320], under: 0x2c2624, trim: 0x8a90a4, boots: 0x2c2220, pants: 0x3c3840, len: .34, open: false, apron: 0x5c4030, wide: 1.36, mood: 'calm' },
  elder: { scale: .94, skin: 0xe8bc98, blush: 0xd87860, eye: [0x34424a, 0x8aa8b0], hair: [0xc8c4bc, 0xffffff], style: 'elder', lash: false, top: 0x8a6a34, sleeve: 0x8a6a34, skirt: [0x8a6a34, 0x6a4e24], under: 0xe8dcc0, trim: 0xe8c060, boots: 0x4a3424, pants: 0x5a4a3a, len: .8, open: false, wide: 1.1, mood: 'calm' },
  girl: { scale: .7, skin: 0xffd8bc, blush: 0xff8a80, eye: [0x4a1c3a, 0xc86a9c], hair: [0xb8862c, 0xf8d878], style: 'bun', lash: true, top: 0xe86a8a, sleeve: 0xfff0e8, skirt: [0xe86a8a, 0xffa0b8], under: 0xfff0e8, trim: 0xfff0e8, boots: 0x8a4a3a, pants: 0xfff0e8, len: .72, open: false, head: 1.16, mood: 'joy' },
  farmer: { scale: 1.02, skin: 0xe4ac80, blush: 0xd87058, eye: [0x3a2810, 0x9a7a34], hair: [0x5a3a1c, 0x9a6a34], style: 'boy', lash: false, top: 0xc8a050, sleeve: 0xc8a050, skirt: [0x4a6a8a, 0x3a5470], under: 0x4a6a8a, trim: 0x6a4a2c, boots: 0x5a3c24, pants: 0x4a6a8a, len: .3, open: false, wide: 1.2, mood: 'smile' },
  fisher: { scale: .9, skin: 0xe6b894, blush: 0xd87860, eye: [0x24404a, 0x6ab0b8], hair: [0x9aa0ac, 0xf0f2f6], style: 'bun', lash: true, top: 0x2f6a8a, sleeve: 0x2f6a8a, skirt: [0x2a5068, 0x4a88a0], under: 0xe8e0cc, trim: 0xf0c050, boots: 0x3a4a50, pants: 0xe8e0cc, len: .95, open: false, apron: 0xf0c050, wide: 1.1, mood: 'calm' },
  charmer: { scale: .98, skin: 0xe8b48e, blush: 0xe07868, eye: [0x3a1a5a, 0xb07af0], hair: [0x2a1a44, 0x7a58b8], style: 'bun', lash: true, top: 0x5c3c94, sleeve: 0xd8c0f0, skirt: [0x46306e, 0x8060b8], under: 0xd8c0f0, trim: 0xf0c050, boots: 0x3a2850, pants: 0xd8c0f0, len: .95, open: true, gold: true, wide: 1, mood: 'smile' },
  rigger: { scale: 1.08, skin: 0xc88a60, blush: 0xc06048, eye: [0x14383a, 0x4ab0a8], hair: [0x6a3018, 0xc87038], style: 'elder', lash: false, top: 0xf0ece0, sleeve: 0xf0ece0, skirt: [0x2f7a80, 0x1f5a62], under: 0x2f7a80, trim: 0xd8a848, boots: 0x3a2a20, pants: 0x2c4a58, len: .28, open: false, apron: 0x2f7a80, wide: 1.26, mood: 'smile' },
  docker: { scale: 1.04, skin: 0xe4ac80, blush: 0xe07058, eye: [0x3a2010, 0xa8702c], hair: [0x20202a, 0x4c4c60], style: 'boy', lash: false, top: 0xd87a3a, sleeve: 0xd87a3a, skirt: [0x4a5a78, 0x36445e], under: 0x4a5a78, trim: 0xf4ecd8, boots: 0x4a3424, pants: 0x4a5a78, len: .26, open: false, apron: 0xe8dcc0, wide: 1.3, mood: 'joy' },
  lightman: { scale: .96, skin: 0xe0ac88, blush: 0xd07058, eye: [0x243a4a, 0x7aa8c0], hair: [0xb8bcc4, 0xffffff], style: 'elder', lash: false, top: 0xe8b02c, sleeve: 0xe8b02c, skirt: [0xe8b02c, 0xc48a1c], under: 0x3a4a5a, trim: 0x6a4a1c, boots: 0x2c3a40, pants: 0x3a4a5a, len: .72, open: false, wide: 1.12, mood: 'calm' },
  deckboy: { scale: .72, skin: 0xf0bc90, blush: 0xf08068, eye: [0x1a3a5a, 0x4aa0e0], hair: [0x3a2414, 0x8a5a30], style: 'boy', lash: false, top: 0xf4f4f4, sleeve: 0x3a78c0, skirt: [0xf4f4f4, 0xd8e4f0], under: 0x2c4a78, trim: 0x3a78c0, boots: 0x6a4428, pants: 0x2c4a78, len: .28, open: false, head: 1.16, mood: 'joy' },
  stranger: { scale: 1.1, skin: 0xb8c4cc, blush: 0x98a8b4, eye: [0x103a38, 0x6af0d8], hair: [0x14181e, 0x3a4450], style: 'boy', lash: false, top: 0x262e38, sleeve: 0x262e38, skirt: [0x20282f, 0x141a20], under: 0x1a2028, trim: 0x4a8a88, boots: 0x14181e, pants: 0x1a2028, len: .85, open: true, wide: 1, mood: 'calm' },
}
const BLADES = 10
function joints(f: Folk): Joint[] {
  const w = f.wide ?? 1, j: Joint[] = [], add = (name: string, a: P3, b: P3) => j.push({ name, a: V(...a), b: V(...b) })
  add('hips', [0, .68, 0], [0, .76, 0]); add('spine', [0, .78, 0], [0, .87, 0]); add('chest', [0, .88, 0], [0, 1.02, 0]); add('head', [0, 1.09, 0], [0, 1.4, 0])
  for (const [S, s] of [['R', -1], ['L', 1]] as const) {
    add('arm' + S, [s * .112 * w, 1.0, 0], [s * .175 * w, .825, 0]); add('fore' + S, [s * .175 * w, .825, 0], [s * .23 * w, .665, 0]); add('hand' + S, [s * .23 * w, .665, 0], [s * .255 * w, .59, 0])
    add('leg' + S, [s * .06, .66, 0], [s * .06, .36, 0]); add('shin' + S, [s * .06, .36, 0], [s * .06, .07, 0]); add('foot' + S, [s * .06, .07, 0], [s * .06, .03, .12])
  }
  for (let i = 0; i < BLADES; i++) { const a = i / BLADES * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); add('skirt' + i, [x * .09, .74, z * .08], [x * .3, .2, z * .3]) }
  if (f.style === 'princess' || f.style === 'goddess') { const L = f.style === 'goddess' ? 1.5 : 1, ys = [1.2, 1.2 - .17 * L, 1.2 - .33 * L, 1.2 - .48 * L, 1.2 - .62 * L]; for (let i = 0; i < 4; i++) add('hair' + i, [0, ys[i], -.17 - i * .012], [0, ys[i + 1], -.182 - i * .012]) }
  return j
}

// ---------- หน้า ----------
const faces = new Map<string, THREE.CanvasTexture>()
function paintFace(f: Folk, id: string, mood: Mood, blink: boolean) {
  const key = id + mood + blink; if (faces.has(key)) return faces.get(key)!
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!, line = css(new THREE.Color(f.hair[0]).multiplyScalar(.32).getHex()), brow = css(new THREE.Color(f.hair[0]).multiplyScalar(f.style === 'elder' ? 1 : .6).getHex())
  const old = f.style === 'elder'
  for (const s of [-1, 1]) { // แก้มแดง
    const g = x.createRadialGradient(512 + s * 232, 640, 0, 512 + s * 232, 640, 105); g.addColorStop(0, css(f.blush, .5)); g.addColorStop(1, css(f.blush, 0)); x.fillStyle = g; x.beginPath(); x.ellipse(512 + s * 232, 640, 105, 66, 0, 0, 7); x.fill()
    const ex = 512 + s * 168, ey = 508, w = f.lash ? 82 : 66, h = (f.lash ? 116 : 92) * (mood === 'fear' ? 1.08 : mood === 'calm' ? .84 : 1), shut = blink || mood === 'joy'
    x.save(); x.translate(ex, ey); x.scale(s, 1); x.lineCap = 'round'; x.lineJoin = 'round'
    if (shut) { x.strokeStyle = line; x.lineWidth = 15; x.beginPath(); if (mood === 'joy' && !blink) { x.moveTo(-w * .85, 30); x.quadraticCurveTo(0, -62, w * .9, 26) } else { x.moveTo(-w * .85, 18); x.quadraticCurveTo(0, 62, w * .95, 8) } x.stroke(); if (f.lash) { x.lineWidth = 9; x.beginPath(); x.moveTo(w * .85, 16); x.lineTo(w * 1.3, mood === 'joy' && !blink ? 6 : -4); x.stroke() } }
    else {
      const eye = () => { x.beginPath(); x.moveTo(-w * .86, h * .2); x.bezierCurveTo(-w * .86, -h * .75, w * .3, -h * 1.12, w * .94, -h * .22); x.bezierCurveTo(w * 1.02, h * .42, w * .4, h * .92, -w * .1, h * .9); x.bezierCurveTo(-w * .6, h * .88, -w * .86, h * .6, -w * .86, h * .2); x.closePath() }
      eye(); x.save(); x.clip(); x.fillStyle = '#fffdfa'; x.fillRect(-200, -200, 400, 400)
      const sc = mood === 'fear' ? .8 : 1, ig = x.createLinearGradient(0, -h * .7, 0, h * .85); ig.addColorStop(0, css(new THREE.Color(f.eye[0]).multiplyScalar(.45).getHex())); ig.addColorStop(.45, css(f.eye[0])); ig.addColorStop(1, css(f.eye[1])); x.fillStyle = ig; x.beginPath(); x.ellipse(-4, 6, w * .66 * sc, h * .78 * sc, 0, 0, 7); x.fill()
      x.strokeStyle = css(new THREE.Color(f.eye[0]).multiplyScalar(.4).getHex()); x.lineWidth = 7; x.stroke(); x.fillStyle = '#140c18'; x.beginPath(); x.ellipse(-4, 0, w * .27 * sc, h * .36 * sc, 0, 0, 7); x.fill()
      const lg = x.createRadialGradient(-2, h * .52, 0, -2, h * .52, w * .5); lg.addColorStop(0, css(f.eye[1], .95)); lg.addColorStop(1, css(f.eye[1], 0)); x.fillStyle = lg; x.beginPath(); x.ellipse(-2, h * .5, w * .5, h * .25, 0, 0, 7); x.fill()
      x.fillStyle = 'rgba(40,20,50,.26)'; x.beginPath(); x.ellipse(0, -h * .86, w * 1.2, h * .5, .05, 0, 7); x.fill()
      x.restore(); x.save(); x.scale(s, 1); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-20, -h * .32, 22, 29, -.3, 0, 7); x.fill(); x.beginPath(); x.ellipse(24, h * .38, 11, 13, 0, 0, 7); x.fill(); x.restore()
      x.fillStyle = line; x.beginPath(); x.moveTo(-w * .98, h * .16); x.bezierCurveTo(-w * .9, -h * .92, w * .34, -h * 1.34, w * 1.04, -h * .3); if (f.lash) { x.lineTo(w * 1.42, -h * .62); x.lineTo(w * 1.16, -h * .16); x.lineTo(w * 1.36, -h * .2); x.lineTo(w * 1.04, h * .06) } x.bezierCurveTo(w * .4, -h * .98, -w * .7, -h * .82, -w * .82, h * .12); x.closePath(); x.fill()
      x.strokeStyle = line; x.globalAlpha = .55; x.lineWidth = 5; x.beginPath(); x.moveTo(w * .84, h * .34); x.quadraticCurveTo(w * .4, h * .98, -w * .25, h * .95); x.stroke(); x.globalAlpha = .3; x.beginPath(); x.moveTo(-w * .6, -h * .98); x.quadraticCurveTo(w * .2, -h * 1.5, w * .95, -h * .78); x.stroke(); x.globalAlpha = 1
    }
    const t = mood === 'sad' ? -1 : mood === 'fear' ? -.8 : mood === 'joy' ? .35 : 0, by = -(f.lash ? 172 : 146) - (mood === 'fear' || mood === 'joy' ? 18 : 0); x.strokeStyle = brow; x.lineWidth = old ? 34 : f.lash ? 13 : 20; x.beginPath(); x.moveTo(-w * .75, by + t * 26); x.quadraticCurveTo(w * .15, by - 30, w * 1.05, by + 14 - t * 20); x.stroke(); x.restore()
    if (old) { x.strokeStyle = 'rgba(120,60,40,.35)'; x.lineWidth = 5; for (const k of [0, 1]) { x.beginPath(); x.moveTo(ex + s * 100, ey + 20 + k * 22); x.lineTo(ex + s * 142, ey + 6 + k * 40); x.stroke() } }
  }
  x.strokeStyle = 'rgba(190,90,80,.55)'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(502, 632); x.quadraticCurveTo(512, 640, 523, 632); x.stroke()
  const my = 724; x.lineWidth = 9; x.strokeStyle = '#a8433e'
  if (mood === 'joy') { x.fillStyle = '#8a2430'; x.beginPath(); x.moveTo(452, my - 14); x.quadraticCurveTo(512, my + 4, 572, my - 14); x.quadraticCurveTo(560, my + 68, 512, my + 70); x.quadraticCurveTo(464, my + 68, 452, my - 14); x.fill(); x.fillStyle = '#ff8a90'; x.beginPath(); x.ellipse(512, my + 52, 32, 15, 0, 0, 7); x.fill() }
  else if (mood === 'fear') { x.fillStyle = '#7a2230'; x.beginPath(); x.ellipse(512, my + 8, 25, 32, 0, 0, 7); x.fill() }
  else { const d = mood === 'sad' ? -20 : mood === 'smile' ? 26 : 13, w = mood === 'sad' ? 32 : 46; if (f.lash) { x.fillStyle = 'rgba(226,96,104,.75)'; x.beginPath(); x.ellipse(512, my + (d > 0 ? d * .75 : 4), w * .5, 10, 0, 0, 7); x.fill() } x.beginPath(); x.moveTo(512 - w, my + (d < 0 ? 12 : 0)); x.quadraticCurveTo(512, my + d + (d < 0 ? 4 : 0), 512 + w, my + (d < 0 ? 12 : 0)); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; faces.set(key, t); return t
}
/** ผืนหน้าแนบผิวหัว */
function faceMesh(head: Sculpt, cy: number, r: number) {
  const N = 40, g = new THREE.PlaneGeometry(1, 1, N, N), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i) * 2 - 1, v = uv.getY(i) * 2 - 1, X = u * r * .93, Y = cy + v * r * .93 - r * .06; let z = r * 1.6; for (let k = 0; k < 40; k++) { const d = head.dist(X, Y, z); if (d < .0008) break; z -= Math.max(.0008, d * .7); if (z < -r * .2) break } p.setXYZ(i, X, Y, z + .0022) }
  g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ transparent: true, roughness: .5, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false }))
}

// ---------- กระโปรง ----------
function skirt(j: Joint[], o: { y0: number; y1: number; r0: number; r1: number; from: number; to: number; folds: number; amp: number; c0: number; c1: number; trim: number; trimH: number; scallop?: number; out?: number; yr?: number; gold?: boolean }) {
  const A = 120, H = 26, pos: number[] = [], col: number[] = [], surf: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], c = new THREE.Color(), a0 = new THREE.Color(o.c0), a1 = new THREE.Color(o.c1), tr = new THREE.Color(o.trim), J = (n: string) => j.findIndex(q => q.name === n), base = J('skirt0'), hips = J('hips'), full = o.to - o.from > 6.2
  for (let h = 0; h <= H; h++) for (let i = 0; i <= A; i++) {
    const t = h / H, a = o.from + (o.to - o.from) * i / A, edge = full ? 1 : Math.min(1, Math.min(i, A - i) / 9), sc = (o.scallop ?? 0) * (Math.abs(Math.sin(a * o.folds * .5)) - .5), len = o.y0 - (o.y0 - o.y1) * (t * (1 + sc * t)) + (full ? 0 : (1 - edge) * t * .1)
    const tq = o.yr === undefined ? t : (o.y0 - len) / (o.y0 - o.yr), bell = Math.sin(Math.min(1, tq * 1.15) * Math.PI / 2), r = o.r0 + (o.r1 - o.r0) * (bell * .62 + tq * .38) + (o.out ?? 0) + Math.sin(a * o.folds) * o.amp * Math.pow(tq, 1.3) + Math.sin(a * o.folds * 2.3 + 1) * o.amp * .28 * tq
    pos.push(Math.sin(a) * r, len, Math.cos(a) * r * .95); const trimmed = t > 1 - o.trimH || (!full && Math.min(i, A - i) < 3); c.copy(a0).lerp(a1, t); if (Math.sin(a * o.folds) < 0) c.multiplyScalar(1 + Math.sin(a * o.folds) * .1 * t); if (trimmed) c.copy(tr); col.push(c.r, c.g, c.b); surf.push(trimmed && o.gold ? .75 : 0, trimmed && o.gold ? .32 : .62, 0)
    const f = ((a / (Math.PI * 2) * BLADES) % BLADES + BLADES) % BLADES, k = Math.floor(f), u = f - k, w = THREE.MathUtils.smoothstep(t, 0, .3); si.push(hips, base + k, base + (k + 1) % BLADES, 0); sw.push(1 - w, w * (1 - u), w * u, 0)
    if (h < H && i < A) { const q = h * (A + 1) + i; idx.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.Float32BufferAttribute(surf, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals(); return g
}

// ---------- ผม ----------
/** ปั้นฐานผมลง s แล้วคืนช่อผมที่วางทับ */
function hair(s: Sculpt, f: Folk): Lock[] {
  const [root, tip] = f.hair, m: Mat = { color: new THREE.Color(root).lerp(new THREE.Color(tip), .35).getHex(), rough: .5 }, out: Lock[] = [], long = f.style === 'princess' || f.style === 'goddess', B = ['hair0', 'hair1', 'hair2', 'hair3']
  const lock = (p: Lock['p'], n: P3, o: Partial<Lock> = {}) => { out.push({ p, n, bones: ['head'], c: [root, tip], ...o }) }
  s.on('head', m)
  if (f.style === 'elder') {
    for (const q of [-1, 1]) { s.ell([q * .178, 1.25, -.04], [.036, .075, .095], .02); for (let i = 0; i < 5; i++) lock([[q * .185, 1.33 - i * .012, .03 - i * .045, .02], [q * .212, 1.25, .02 - i * .045, .03], [q * .2, 1.15, .01 - i * .042, .003]], [q, 0, 0]) }
    s.ell([0, 1.2, -.14], [.16, .085, .07], .03).ell([0, 1.12, .1], [.12, .07, .07], .03)
    for (let i = 0; i < 11; i++) { const a = (i - 5) / 5; lock([[a * .155, 1.17 - (1 - a * a) * .035, .165 - a * a * .07, .026], [a * .15, 1.09, .18 - a * a * .08, .036], [a * .06, .96 + a * a * .06, .17 - a * a * .05, .003]], [a * .7, -.1, 1]) }
    for (const q of [-1, 1]) lock([[0, 1.178, .196, .012], [q * .045, 1.172, .2, .024], [q * .1, 1.14, .175, .017], [q * .145, 1.15, .14, .002]], [q * .3, .2, 1], { thick: .7 }); return out
  }
  s.ell([0, 1.29, -.02], [.207, .2, .205], .01).ell([0, 1.225, -.06], [.212, .17, .17], .04).cut([0, 1.2, .2], [.186, .175, .165], .03)
  if (long || f.style === 'bun') {
    // ผมหน้าแสกข้าง หวีปัดเป็นช่อซ้อนกัน
    const P: P3 = [.045, 1.487, .03]
    for (const [x, y, z, w, e] of [[-.045, 1.385, .186, .036, .05], [-.095, 1.345, .176, .042, .075], [-.14, 1.29, .15, .042, .1], [-.182, 1.235, .1, .04, .12], [.085, 1.392, .176, .036, .05], [.128, 1.345, .158, .04, .08], [.166, 1.285, .125, .042, .1], [.192, 1.225, .08, .038, .12]] as const) lock([[...P, .022], [(P[0] + x) * .52, (P[1] + y) / 2 + .042, z * .72 + .03, w], [x, y, z + .01, w * .95], [x * 1.07 + (x < 0 ? -.006 : .006), y - e, z - .004, .002]], [x * 1.4, .35, 1], { thick: .34 })
    lock([[.05, 1.485, .05, .012], [.03, 1.45, .15, .024], [-.005, 1.385, .197, .018], [.012, 1.32, .2, .002]], [0, .3, 1], { thick: .4 })
    // ผมบนหัวหวีไปหลัง
    for (let i = 0; i < 13; i++) { const a = (i - 6) / 6 * 2.05, x = Math.sin(a), z = -Math.cos(a), end = f.style === 'bun' ? .5 : 1; lock([[.03, 1.492, -.01, .016], [x * .13, 1.45, z * .13 - .012, .042], [x * .212, 1.3, z * .212 - .012, .052], [x * (.12 + .098 * end), 1.3 - .13 * end, z * (.13 + .088 * end) - .018, .045 * end + .004], [x * (.1 + .105 * end), 1.33 - .23 * end, z * (.13 + .08 * end) - .02, .004]], [x, .15, z], { thick: .3 }) }
  }
  if (long) {
    for (const q of [-1, 1]) { const b = { bones: ['head', 'chest'] }; lock([[q * .135, 1.4, .07, .012], [q * .213, 1.24, .068, .036], [q * .18, 1.05, .1, .034], [q * .15, .94, .124, .028], [q * .18, .87, .118, .022], [q * .145, .8, .125, .002]], [q, 0, .8], { ...b, thick: .5 }); lock([[q * .14, 1.39, .04, .012], [q * .218, 1.2, .035, .03], [q * .2, 1.02, .07, .028], [q * .19, .93, .08, .02], [q * .215, .87, .075, .002]], [q, 0, .5], { ...b, thick: .5 }) }
    const G = f.style === 'goddess' ? 1.5 : 1, Y = (v: number) => 1.2 - v * G
    for (const [n, back, w0, L0] of [[9, 0, .055, .5], [8, .028, .05, .4]] as const) for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) / ((n - 1) / 2), x = a * .17, wv = (i % 2 ? 1 : -1) * .018, L = L0 + (1 - a * a) * .13 + (i % 2) * .04, z = -.165 + a * a * .075 - back; lock([[x * .7, 1.41, -.13 + a * a * .04, .02], [x * 1.12, 1.28, z - .035, w0], [x * 1.15, Y(.05), z - .035, w0], [x * 1.2 + wv, Y(.05 + L * .35), z - .03, w0 * 1.05], [x * 1.25 - wv, Y(.05 + L * .68), z - .04, w0 * .85], [x * 1.1 + wv * 2, Y(.05 + L), z - .015, .002]], [a * .9, 0, -1], { bones: ['head', ...B], thick: .42 }) }
  } else if (f.style === 'bun') {
    s.ell([0, 1.5, -.1], [.08, .072, .08], .012); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; lock([[0, 1.585, -.1, .012], [Math.sin(a) * .07, 1.558, -.1 + Math.cos(a) * .07, .034], [Math.sin(a + .5) * .092, 1.5, -.1 + Math.cos(a + .5) * .092, .038], [Math.sin(a + 1) * .06, 1.44, -.1 + Math.cos(a + 1) * .06, .01]], [Math.sin(a), .4, Math.cos(a)], { thick: .4 }) }
    for (const q of [-1, 1]) lock([[q * .185, 1.27, .09, .012], [q * .208, 1.17, .09, .017], [q * .185, 1.08, .1, .002]], [q, 0, .6])
  } else {
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = Math.sqrt((i + .5) / 34), x = Math.sin(a), z = Math.cos(a), R = r * .19, y = 1.29 + Math.sqrt(Math.max(0, 1 - r * r * .85)) * .195, g = 1 + (i % 3) * .12; if (z > .55 && r > .8) continue; lock([[x * R * .75, y, z * R * .75 - .02, .03], [x * R * 1.08, y + .012, z * R * 1.08 - .02, .044], [x * R * 1.3 * g + .02, y - .055 * r + .03 * (1 - r), z * R * 1.32 * g - .02, .002]], [x * r, 1 - r * .6, z * r], { thick: .5 }) }
    for (const [x, y, d] of [[-.15, 1.29, -.02], [-.1, 1.33, .02], [-.045, 1.325, -.018], [.02, 1.345, .022], [.075, 1.32, -.014], [.13, 1.31, .02]] as const) lock([[x * .5, 1.48, .06, .024], [x * .9, 1.42, .165 - x * x * 1.5, .038], [x * 1.1 + d, y, .2 - x * x * 2.6, .002]], [x * 2, .3, 1], { thick: .42 })
    for (const q of [-1, 1]) lock([[q * .17, 1.36, .07, .024], [q * .207, 1.25, .06, .03], [q * .195, 1.15, .07, .002]], [q, 0, .4])
  }
  return out
}

// ---------- ท่า ----------
const WALK: Gait = { duty: .6, stride: .72, lift: .11, bob: .022, sway: .035, lean: .04, arm: .34, crouch: .02, twist: .1, wide: 0 }, RUN: Gait = { duty: .4, stride: .95, lift: .26, bob: .05, sway: .02, lean: .24, arm: .5, crouch: .05, twist: .16, wide: 0 }
function clips(f: Folk): Record<string, Clip> {
  const lady = f.lash
  return {
    Interact: { keys: [[0, {}], [.3, { R: [-.18, -.42, .62], cr: [.05, .1, 0], hd: [-.03, -.05, .08], el: .7 }, 'out'], [.75, { R: [-.4, -.36, .66], hd: [.03, .06, -.06] }], [1.25, { R: [-.22, -.46, .6] }], [1.7, {}], [2.1, { ...stand() }]] },
    Cheer: { keys: [[0, {}], [.16, { hp: [0, -.09, 0], R: [-.3, -.55, .5], L: [.3, -.55, .5], cr: [.16, 0, 0] }, 'out'], [.4, { hp: [0, .13, 0], fR: [0, .16, -.12], fL: [0, .13, .1], tR: .6, tL: .5, R: [-.34, .78, .28], L: [.34, .78, .28], cr: [-.1, 0, 0], hd: [-.12, 0, .1] }, 'out'], [.62, { hp: [0, -.06, 0], fR: [0, 0, -.04], fL: [0, 0, .04], tR: 0, tL: 0 }, 'in'], [.8, { hp: [0, 0, 0] }, 'out'], [1.1, { R: [-.2, -.2, .5], L: [.2, -.2, .5], hd: [0, 0, -.08] }], [1.7, { ...stand() }]] },
    Pray: { loop: true, keys: [[0, { R: [.24, -.2, .56], L: [-.24, -.2, .56], el: .75, hd: [.24, 0, 0], cr: [.06, 0, 0] }], [1.6, { cr: [.09, 0, 0], hd: [.27, 0, 0] }], [3.2, { cr: [.06, 0, 0], hd: [.24, 0, 0] }]] },
    Fear: { loop: true, keys: [[0, { R: [.2, -.12, .52], L: [-.16, -.2, .5], el: .8, cr: [.12, 0, 0], hd: [-.08, 0, .04], hp: [0, -.04, -.03], fR: [.02, 0, -.09] }], [.9, { cr: [.15, .03, 0] }], [1.8, { cr: [.12, 0, 0] }]] },
    Reach: { keys: [[0, {}], [.35, { R: [-.05, -.02, .99], L: [.2, -.1, .9], cr: [.3, 0, 0], hd: [-.3, 0, 0], hp: [0, 0, .06], fL: [0, .1, -.3], tL: .7 }, 'out'], [3, { cr: [.26, 0, 0] }]] },
    Bless: { loop: true, keys: [[0, { R: [-.5, -.5, .52], L: [.5, -.5, .52], el: .5, hd: [.1, 0, 0], fR: [0, .02, -.16], tR: .9, fL: [0, -.02, -.02], tL: .75 }], [2.2, { hp: [0, .03, 0], R: [-.56, -.42, .5], L: [.56, -.42, .5] }], [4.4, { hp: [0, -.02, 0], R: [-.5, -.5, .52], L: [.5, -.5, .52] }]] },
    Spellcast_Raise: { keys: [[0, {}], [.8, { R: [-.3, .6, .62], L: [.55, -.5, .4], hd: [.05, 0, 0], cr: [-.06, .15, 0] }], [4, { R: [-.26, .7, .55] }]] },
    Chop: { keys: [[0, {}], [.3, { R: [-.2, .85, -.1], cr: [-.15, -.3, 0] }, 'out'], [.46, { R: [.05, -.3, .9], cr: [.35, .25, 0], hp: [0, -.1, .05], fL: [0, 0, .3] }, 'in'], [.8, {}], [1.2, { ...stand() }]] },
    Lie_Idle: { loop: true, keys: [[0, { hp: [0, -.86, 0], hr: [-1.5, 0, .08], cr: [.05, .1, 0], hd: [.1, .45, 0], R: [-.75, -.6, .1], L: [.35, -.55, .5], fR: [-.05, .05, .98], fL: [.12, .05, .86] }], [2, { cr: [.08, .1, 0] }], [4, { cr: [.05, .1, 0] }]] },
    Float: { loop: true, keys: [[0, { R: [-.45, -.75, .1], L: [.45, -.75, .1], fR: [0, .02, -.14], fL: [0, 0, -.04], tR: .9, tL: .8, cr: [-.05, 0, 0], hd: [lady ? .1 : 0, 0, 0] }], [1.5, { cr: [-.1, 0, 0] }], [3, { cr: [-.05, 0, 0] }]] },
  }
}

export interface Built { rig: Rig; u: ReturnType<typeof clay>['u']; face?: (m: Mood, blink: boolean) => void; tick?: (dt: number, t: number) => void }
const shapes = new Map<string, { parts: THREE.BufferGeometry[]; face: THREE.BufferGeometry }>()
export function makeFolk(id: keyof typeof FOLK): Built {
  const f = FOLK[id], j = joints(f), w = f.wide ?? 1, hs = f.head ?? 1, arm = (s: number, k: number): P3 => { const a = V(s * .112 * w, 1, 0), b = V(s * .175 * w, .825, 0), c = V(s * .23 * w, .665, 0), d = V(s * .255 * w, .59, 0), q = k < 1 ? a.lerp(b, k) : k < 2 ? b.lerp(c, k - 1) : c.lerp(d, k - 2); return [q.x, q.y, q.z] }
  const long = f.style === 'princess' || f.style === 'goddess', chains: Chain[] = long ? [{ names: ['hair0', 'hair1', 'hair2', 'hair3'], parent: 'head', stiff: .09, drag: .07, grav: 5, body: .1 }] : []
  const body: Body = { joints: j, hipY: .62, rest: stand(f.lash ? { R: [-.26, -.9, .16], L: [.26, -.9, .16], el: .5, hd: [0, 0, .03] } : { R: [-.3, -.92, .08], L: [.3, -.92, .08], fR: [-.04, 0, 0], fL: [.04, 0, .03] }), walk: { ...WALK, stride: f.lash ? .8 : .85, lift: f.lash ? .06 : .11 }, run: f.lash ? { ...RUN, stride: .72, lift: .1, duty: .45, over: { R: [-.5, -.62, .3], L: [.5, -.62, .3] }, arm: .2 } : RUN, clips: clips(f), chains, skirt: BLADES }
  const rig = new Rig(body); const { m, u } = clay({ rim: f.self ? 0xffe2a0 : 0xe8f0ff, rimK: f.rim ?? .28, self: f.self, double: true })
  if (!shapes.has(id)) {
    const skin: Mat = { color: f.skin, rough: .62 }, H = new Sculpt()
    H.on('head', skin).ell([0, 1.27, 0], [.186, .185, .182], .02).ell([0, 1.165, .05], [.118, .095, .105], .1).ell([0, 1.2, .07], [.145, .07, .1], .06).ell([0, 1.212, .182], [.011, .012, .013], .022)
    H.on(['head', 'chest']).tube([[0, 1.02, -.012, .042], [0, 1.14, -.004, .04]], .03)
    const face = H.blobs.slice(0, 4); H.on('head'); const at = H.blobs.length; H.ell([-.186, 1.225, -.005], [.02, .042, .03], .012, [0, .3, .1]); H.mirror(at)
    const B = new Sculpt(), top: Mat = { color: f.top, rough: .6 }, gold: Mat = { color: f.trim, metal: f.gold ? .85 : 0, rough: f.gold ? .3 : .7 }, waist = f.lash && f.style !== 'bun' ? .066 : .092 * w
    B.on('chest', f.lash ? { color: f.skin, rough: .62 } : top).ell([0, .985, 0], [.115 * w, .05, .062], .03)
    B.on(['chest', 'spine'], top).ell([0, .925, .004], [.1 * w, .075, .074 * w], .012).ell([0, .93, .035], [.082 * w, .05, .05], .04)
    B.on(['spine', 'hips'], top).ell([0, .81, 0], [waist, .1, waist * .86], .05).on('hips').ell([0, .72, 0], [.095 * w, .07, .085 * w], .05)
    B.on('spine', gold).tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [Math.sin(a) * (waist + .008), .775, Math.cos(a) * (waist * .9 + .008), .0125] as [number, number, number, number] }), .004)
    if (f.gold) { B.on('chest', gold).tube([[-.098, .985, .03, .007], [-.05, .957, .076, .008], [0, .945, .088, .009], [.05, .957, .076, .008], [.098, .985, .03, .007]], .004).ell([0, .945, .096], [.017, .021, .011], .003); B.mat({ color: id === 'princess' ? 0x3aa8ff : 0xffffff, rough: .08 }).ell([0, .945, .105], [.01, .014, .008], .001) }
    const n0 = B.blobs.length
    // แขน ถุงมือ นิ้ว
    if (f.lash) { B.on(['armR', 'chest'], { color: f.sleeve, rough: .6 }).ell([-.13 * w, .985, 0], [.056, .052, .056], .015).ell([-.142 * w, .952, 0], [.05, .036, .05], .02); B.on(['armR', 'foreR'], skin).tube([[...arm(-1, .15), .033], [...arm(-1, 1), .027], [...arm(-1, 2), .021]], .01) } else B.on(['armR', 'foreR', 'chest'], { color: f.sleeve, rough: .75 }).tube([[...arm(-1, .05), .05 * w], [...arm(-1, 1), .04 * w], [...arm(-1, 1.8), .038 * w]], .025)
    if (f.glove) B.on(['armR', 'foreR'], { color: f.glove, rough: .5 }).tube([[...arm(-1, .92), .0335], [...arm(-1, 1), .0315], [...arm(-1, 2), .025]], .004).mat(gold).tube([[...arm(-1, .88), .035], [...arm(-1, .95), .035]], .003)
    B.on('handR', f.glove ? { color: f.glove, rough: .5 } : skin); const hp = arm(-1, 2.3), kk = f.lash ? 1 : 1.25; B.ell(hp, [.017 * kk, .032 * kk, .026 * kk], .012, [0, 0, -.32]); for (let i = 0; i < 4; i++) { const z = (.019 - i * .0125) * kk, l = [.058, .066, .062, .05][i] * kk; B.tube([[hp[0] - .004, hp[1] - .02 * kk, z, .0095 * kk], [hp[0] - .012, hp[1] - .02 * kk - l * .55, z * 1.15, .0088 * kk], [hp[0] - .006, hp[1] - .02 * kk - l, z * 1.1 + .004, .0065 * kk]], .004) } B.tube([[hp[0] + .002, hp[1] + .01, .022 * kk, .01 * kk], [hp[0] + .008, hp[1] - .018, .043 * kk, .009 * kk], [hp[0] + .008, hp[1] - .04 * kk, .045 * kk, .0065 * kk]], .008)
    // ขาและรองเท้า
    B.on(['legR', 'shinR'], { color: f.pants, rough: .8 }).tube([[-.06, .68, 0, .062 * w], [-.06, .36, .004, .045 * w], [-.06, .09, 0, .032 * w]], .02); B.on(['shinR', 'footR'], { color: f.boots, rough: .5 }); if (!f.lash || f.style === 'bun') B.tube([[-.06, .2, -.002, .05], [-.06, .07, 0, .042]], .012); B.on('footR').ell([-.06, .04, .035], [.04, .035, .078], .02)
    B.mirror(n0); if (id === 'oldGuard') { B.on('chest', { color: 0xb8c0cc, metal: .8, rough: .35 }).ell([0, .93, .035], [.125, .085, .08], .004); const q = B.blobs.length; B.on(['armR', 'chest']).ell([-.15, 1.0, 0], [.075, .05, .07], .008).mat(gold).ell([-.155, .972, 0], [.077, .012, .072], .003); B.mirror(q) }
    if (f.apron) B.on('chest', { color: f.apron, rough: .85 }).box([0, .9, .072], [.07, .07, .018], .012, .006)
    if (id === 'princess') { B.on('hips', { color: 0xff6f9c, rough: .5 }); const q = B.blobs.length; B.ell([-.075, .775, -.1], [.075, .045, .025], .006, [0, .4, .3]).tube([[-.02, .76, -.105, .02], [-.05, .64, -.17, .026], [-.07, .5, -.215, .02]], .006, { flat: [[0, .3, 1], .4] }); B.mirror(q).ell([0, .775, -.11], [.025, .025, .022], .004); B.on('chest', { color: 0xff5a8c }).ell([.075, .985, .06], [.024, .024, .016], .004).mat({ color: 0xffd0e0 }).ell([.075, .987, .073], [.012, .012, .01], .003) }
    const S = new Sculpt(), locks = hair(S, f), parts = [H.build(.0085, j), B.build(.0078, j), S.build(.011, j), strands(locks, j)]
    if (hs !== 1) for (const g of [parts[0], parts[2], parts[3]]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.09) p.setXYZ(i, p.getX(i) * hs, 1.09 + (p.getY(i) - 1.09) * hs, p.getZ(i) * hs) }
    const y1 = .76 - .73 * f.len, r1 = f.lash ? .2 + .2 * f.len : .17 + .08 * f.len, T = Math.PI * 2
    if (f.open) { parts.push(skirt(j, { y0: .775, y1: y1 + .012, r0: .07, r1: r1 - .034, from: 0, to: T, folds: 18, amp: .013, c0: f.under, c1: f.under, trim: f.under, trimH: .05 })); parts.push(skirt(j, { y0: .785, y1: y1 + .03, r0: .076, r1: r1 + .012, from: .42, to: T - .42, folds: 11, amp: .02, c0: f.skirt[0], c1: f.skirt[1], trim: f.trim, trimH: .035, gold: true, scallop: .05 })); parts.push(skirt(j, { y0: .79, y1: .57, r0: .08, r1: .235, from: .62, to: T - .62, folds: 9, amp: .014, c0: f.skirt[1], c1: f.top, trim: f.trim, trimH: .07, gold: true, scallop: .16 })) }
    else { parts.push(skirt(j, { y0: .775, y1, r0: waist + .008, r1: r1 * (w > 1 ? 1.08 : 1), from: 0, to: T, folds: f.lash ? 13 : 8, amp: .013, c0: f.skirt[0], c1: f.skirt[1], trim: f.trim, trimH: .06 })); if (f.apron) parts.push(skirt(j, { y0: .775, y1: y1 + .12, yr: y1, out: .009, r0: waist + .008, r1: r1 * (w > 1 ? 1.08 : 1), from: -.85, to: .85, folds: 13, amp: .013, c0: f.apron, c1: f.apron, trim: 0xf0d8b8, trimH: .05 })) }
    const only = new Sculpt(); only.blobs = face; const fm = faceMesh(only, 1.235, .186).geometry; if (hs !== 1) { const p = fm.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * hs, 1.09 + (p.getY(i) - 1.09) * hs, p.getZ(i) * hs) } shapes.set(id, { parts, face: fm })
  }
  const sh = shapes.get(id)!; for (const g of sh.parts) rig.skin(g, m)
  const fmat = new THREE.MeshStandardMaterial({ transparent: true, roughness: .45, envMapIntensity: .4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, emissive: 0xffffff, emissiveIntensity: .12 + (f.self ?? 0) }), fm = new THREE.Mesh(sh.face, fmat); rig.pin('head', fm); fm.castShadow = false
  const face = (mo: Mood, blink: boolean) => { const t = paintFace(f, id, mo, blink); if (fmat.map !== t) { fmat.map = fmat.emissiveMap = t } }; for (const mo of ['smile', 'joy', 'sad', 'fear', 'calm'] as Mood[]) if (mo === f.mood || id === 'princess') face(mo, false); face(f.mood, true); face(f.mood, false)
  let tick: Built['tick']; const metal = new THREE.MeshStandardMaterial({ color: 0xffc84a, metalness: 1, roughness: .22, envMapIntensity: 1.5 })
  if (id === 'princess') { // มงกุฎฉลุ
    const g = new THREE.Group(), arc = (a: number, r = .178): P3 => [Math.sin(a) * r, 0, Math.cos(a) * r], tb = (p: P3[], r: number) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q))), 40, r, 8), metal)); tb(Array.from({ length: 15 }, (_, i) => arc((i - 7) * .2)), .0075)
    for (let i = -3; i <= 3; i++) { const h = .1 - Math.abs(i) * .02, a = i * .36, [x, , z] = arc(a), [xl, , zl] = arc(a - .17), [xr, , zr] = arc(a + .17); tb([[xl, 0, zl], [x * .99, h * .45, z * .99], [x * 1.03, h, z * 1.03]], .0045); tb([[xr, 0, zr], [x * .99, h * .45, z * .99], [x * 1.03, h, z * 1.03]], .0045); const b = new THREE.Mesh(new THREE.OctahedronGeometry(i ? .013 : .021), new THREE.MeshPhysicalMaterial({ color: i % 2 ? 0xff6f9c : 0x3ab0ff, roughness: .05, clearcoat: 1, emissive: i % 2 ? 0x801838 : 0x0a4a90 })); b.scale.y = 1.4; b.position.set(x * 1.04, h + (i ? .008 : .014), z * 1.04); g.add(b) }
    g.position.set(0, 1.436, -.012); g.rotation.x = -.16; rig.pin('head', g)
  }
  if (id === 'goddess') {
    const halo = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, .8) }); halo.add(new THREE.Mesh(new THREE.TorusGeometry(.27, .009, 8, 64), glow), new THREE.Mesh(new THREE.TorusGeometry(.33, .004, 6, 64), glow)); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, L = i % 2 ? .06 : .12, r = new THREE.Mesh(new THREE.ConeGeometry(.011, L, 5), glow); r.position.set(Math.cos(a) * (.345 + L / 2), Math.sin(a) * (.345 + L / 2), 0); r.rotation.z = a - Math.PI / 2; halo.add(r) } halo.position.set(0, 1.36, -.17); rig.pin('head', halo)
    const leaf = new THREE.SphereGeometry(1, 10, 6); for (let i = -6; i <= 6; i++) if (i) for (const k of [-1, 1]) { const a = i * .23, l = new THREE.Mesh(leaf, metal); l.scale.set(.01, .03, .017); l.position.set(Math.sin(a) * .222, 1.4 + k * .008 - Math.abs(i) * .006, Math.cos(a) * .215); l.rotation.set(k * .6, a, Math.sign(i) * 1.1); rig.pin('head', l) }
    // ปีกสามชั้น ขนเรียงเป็นพัด กระพือช้า ๆ
    const fg = new THREE.SphereGeometry(1, 12, 10).translate(0, -1, 0), pg = fg.attributes.position; for (let i = 0; i < pg.count; i++) { const y = -pg.getY(i) / 2; pg.setX(i, pg.getX(i) * (.55 + y * .75)); pg.setZ(i, pg.getZ(i) * .22 + Math.sin(y * 2) * .12) } fg.computeVertexNormals()
    const fmatW = clay({ rim: 0xffe0a0, rimK: .9, self: .34 }).m; fmatW.vertexColors = false; fmatW.color.set(0xfffaf0); fmatW.onBeforeCompile = () => {}; fmatW.emissive.set(0xffe6b8); fmatW.emissiveIntensity = .3; const arms: { p: THREE.Group; s: number; k: number }[] = []
    for (const s of [-1, 1]) { const wing = new THREE.Group(); wing.position.set(s * .04, .97, -.09); for (const [n, len, wd, z, reach] of [[11, .56, .052, 0, .56], [9, .36, .05, .018, .48], [8, .2, .045, .034, .4]] as const) for (let i = 0; i < n; i++) { const u = i / (n - 1), q = new THREE.Group(), fe = new THREE.Mesh(fg, fmatW); fe.scale.set(wd, len * (.5 + .5 * Math.sin(.5 + u * 1.75)) * .52, wd); q.position.set(s * (.05 + u * reach), .06 + Math.sin(u * 2.2) * .3, -z * .3 + z); q.rotation.z = s * (.12 + u * u * 1.5); q.add(fe); wing.add(q) } const bone = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(s * .2, .24, .02), V(s * .42, .36, .02), V(s * .62, .34, .01)]), 24, .035, 8), fmatW); bone.scale.z = .8; wing.add(bone); rig.pin('chest', wing); arms.push({ p: wing, s, k: 0 }) }
    tick = (_, t) => { const a = Math.sin(t * 1.5) * .16; for (const q of arms) q.p.rotation.set(0, q.s * (.38 + a), q.s * a * .35); halo.rotation.z = t * .12 }
  }
  return { rig, u, face, tick }
}
