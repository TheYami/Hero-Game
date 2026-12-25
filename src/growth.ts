// เลเวลและสเตตัส: ล้มปีศาจได้ EXP เต็มแล้วเลเวลอัพ ได้แต้มไปอัพสเตตัสที่กองไฟ ตายแล้วทำ EXP ของเลเวลนี้ตกไว้ตรงที่ตาย
import * as THREE from 'three'
import type { Bonus } from './gear.ts'
import { softDot } from './look.ts'

export type StatKey = 'str' | 'agi' | 'vit' | 'int' | 'dex' | 'luk'
/** แต้มที่อัพแล้วของแต่ละค่า */
export type Build = Partial<Record<StatKey, number>>
/** ค่าที่ใช้จริงหลังคิดแต้ม · atk/mag = ตัวคูณดาเมจ (ทั้งฟันและสกิล) ของอาวุธสายกายภาพ/สายเวทย์, cool = ตัวคูณคูลดาวน์ */
export interface Power { hp: number; st: number; atk: number; /** ตัวคูณดาเมจอาวุธเวทย์ */ mag: number; /** มานา ความเร็วร่าย จำนวนยามานา */ mp: number; chant: number; vials: number; cool: number; heal: number; flasks: number; /** สัดส่วนดาเมจที่กันได้ */ def: number; /** ตัวคูณ EXP ที่ได้ */ find: number; regen: number; dodge: number; soul: number; mend: number; last: number; /** ตัวคูณความเร็วฟัน */ haste: number; /** ตัวคูณสตามินาที่ใช้ */ thrift: number; /** โอกาสคริติคอล 0..1 */ crit: number }

/** อัพได้สูงสุดค่าละกี่แต้ม และแต้มที่เริ่มได้ผลครึ่งเดียว */
export const STAT_MAX = 30, STAT_SOFT = 15
const curve = (n: number, per: number) => per * (Math.min(n, STAT_SOFT) + Math.max(0, n - STAT_SOFT) * .5)
export const derive = (b: Build, g: Bonus = {}): Power => {
  const n = (k: StatKey) => b[k] ?? 0
  return {
    hp: Math.round(100 + curve(n('vit'), 8)) + (g.hp ?? 0), st: Math.round(100 + curve(n('vit'), 3)) + (g.st ?? 0),
    atk: 1 + curve(n('str'), .05) + (g.atk ?? 0), mag: 1 + curve(n('int'), .06) + (g.mag ?? 0), mp: Math.round(100 + curve(n('int'), 4)), chant: 1 + curve(n('dex'), .025), vials: 3 + Math.min(4, Math.floor(n('int') / 5)), cool: Math.max(.05, 1 - n('dex') * .01 - (g.cool ?? 0)),
    heal: Math.round(45 + curve(n('vit'), 3)) + (g.heal ?? 0), flasks: 3 + Math.min(4, Math.floor(n('vit') / 5)) + (g.flask ?? 0), def: g.def ?? 0, find: 1 + (g.find ?? 0),
    regen: 1 + curve(n('agi'), .02) + (g.regen ?? 0), dodge: g.dodge ?? 0, soul: 1 + curve(n('luk'), .02) + (g.soul ?? 0), mend: g.mend ?? 0, last: g.last ?? 0,
    haste: 1 + curve(n('agi'), .012), thrift: 1 - curve(n('dex'), .008), crit: .05 + curve(n('luk'), .01),
  }
}
/** แถวในหน้าอัพเลเวล · gives = ค่าที่เพิ่มเมื่ออัพ */
export const GROWTH: { key: StatKey; name: string; color: string; gives: string }[] = [
  { key: 'str', name: 'STR', color: '#ff9a5a', gives: 'พลังโจมตี' },
  { key: 'agi', name: 'AGI', color: '#8ae06a', gives: 'ความเร็วฟัน · สตามินาฟื้น' },
  { key: 'vit', name: 'VIT', color: '#ff6a7a', gives: 'เลือด · สตามินา · ยา' },
  { key: 'int', name: 'INT', color: '#9ab4ff', gives: 'โจมตีเวทย์ · มานา' },
  { key: 'dex', name: 'DEX', color: '#6ae0d8', gives: 'ร่ายเร็ว · ความไวสกิล' },
  { key: 'luk', name: 'LUK', color: '#ffd84a', gives: 'คริติคอล · โบนัส soul' },
]
/** ค่าพลังที่โชว์ในหน้าสเตตัสและอุปกรณ์ เป็นตัวเลขล้วน (พลังโจมตี 100 = ดาเมจตามอาวุธ) */
export const SHEET: [string, (p: Power) => number][] = [
  ['เลือด', p => p.hp], ['สตามินา', p => p.st], ['พลังโจมตี', p => Math.round(p.atk * 100)], ['โจมตีเวทย์', p => Math.round(p.mag * 100)], ['มานา', p => p.mp], ['ป้องกัน', p => Math.round(p.def * 100)],
  ['ความเร็วฟัน', p => Math.round(p.haste * 100)], ['คริติคอล', p => Math.round(p.crit * 100)], ['ความเร็วร่าย', p => Math.round(p.chant * 100)], ['ความไวสกิล', p => Math.round((1 - p.cool) * 100)], ['สตามินาฟื้น', p => Math.round(p.regen * 100)], ['ประหยัดแรง', p => Math.round((1 - p.thrift) * 100)],
  ['ยาฟื้น', p => p.heal], ['จำนวนยา', p => p.flasks], ['ยามานา', p => p.vials], ['โบนัส EXP', p => Math.round((p.find - 1) * 100)], ['โบนัส soul', p => Math.round((p.soul - 1) * 100)],
]
/** แต้มที่ได้ต่อหนึ่งเลเวล */
export const POINTS = 3
/** เซฟที่อัพสเตตัสชุดเก่าไว้ (พลังชีวิต ความอึด …) ใช้กับชุดนี้ไม่ได้ ต้องคืนแต้ม */
export const outdated = (b: Build) => Object.keys(b).some(k => !GROWTH.some(g => g.key === k))
/** แต้มที่ใช้ไปแล้ว */
export const spentOf = (b: Build) => GROWTH.reduce((s, g) => s + (b[g.key] ?? 0), 0)
/** เลเวลสูงสุด = แต้มพออัพทุกค่าเต็มพอดี */
export const LEVEL_MAX = 1 + STAT_MAX * GROWTH.length / POINTS
/** EXP ที่ต้องได้เพื่อขึ้นจากเลเวลนี้ไปเลเวลถัดไป */
export const needOf = (level: number) => Math.round(120 * 1.15 ** (level - 1) / 5) * 5

/** soul ที่ได้จากศัตรู ตาม EXP ของตัวนั้น */
export const soulOf = (exp: number) => Math.max(1, Math.round(exp / 3))
const EMBER = new THREE.Color(1.6, .75, .22), SOUL = new THREE.Color(.45, 1.15, 1.6)

/** ถ่านไฟที่ลอยเข้าหาตัว และกองถ่านที่ทำตกไว้ตอนตาย */
export class Cinders {
  root = new THREE.Group(); pile = new THREE.Group()
  private bits: { s: THREE.Sprite; t: number; dur: number; from: THREE.Vector3; mid: THREE.Vector3 }[] = []; private next = 0; private time = 0; private core: THREE.Mesh; private halo: THREE.Sprite; private beam: THREE.Mesh
  constructor() {
    const map = softDot(), mat = (o: number) => new THREE.SpriteMaterial({ map, color: new THREE.Color(1.6, .75, .22), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(mat(.95)); s.visible = false; this.root.add(s); this.bits.push({ s, t: 0, dur: 1, from: new THREE.Vector3(), mid: new THREE.Vector3() }) }
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .9, .25) })); this.halo = new THREE.Sprite(mat(.6))
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.05, .16, 5, 12, 1, true).translate(0, 2.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float vY; void main(){ float a = max(0., 1. - vY); gl_FragColor = vec4(vec3(1.5, .62, .16) * a * a * .55, 1.); }',
    }))
    this.pile.add(this.core, this.halo, this.beam); this.pile.visible = false; this.root.add(this.pile)
  }
  /** ปล่อยถ่านไฟ (หรือ soul สีฟ้า) n ดวงจากจุดนี้ ลอยเข้าหาผู้เล่น */
  release(at: THREE.Vector3, n: number, soul = false) {
    for (let i = 0; i < n; i++) { const b = this.bits[this.next++ % this.bits.length]; b.t = -.25 - i * .03; b.dur = .55 + Math.random() * .25; b.from.set(at.x, at.y + .5, at.z); b.mid.set(at.x + (Math.random() - .5) * 2.6, 1.4 + Math.random() * 1.3, at.z + (Math.random() - .5) * 2.6); b.s.scale.setScalar(.2 + Math.random() * .16); b.s.position.copy(b.from); b.s.material.color.copy(soul ? SOUL : EMBER); b.s.visible = true }
  }
  drop(at?: THREE.Vector3) { this.pile.visible = !!at; if (at) this.pile.position.set(at.x, 0, at.z) }
  update(dt: number, hero: THREE.Vector3) {
    this.time += dt
    for (const b of this.bits) {
      if (!b.s.visible) continue; b.t += dt; const k = b.t / b.dur
      if (k >= 1) { b.s.visible = false; continue }
      if (k < 0) { b.s.position.lerp(b.mid, Math.min(1, dt * 7)); b.from.copy(b.s.position); continue }
      const e = k * k; b.s.position.set(b.from.x + (hero.x - b.from.x) * e, b.from.y + (hero.y + .9 - b.from.y) * e + Math.sin(k * Math.PI) * .4, b.from.z + (hero.z - b.from.z) * e)
    }
    if (this.pile.visible) { const y = .75 + Math.sin(this.time * 2) * .08; this.core.position.y = this.halo.position.y = y; this.core.rotation.set(this.time, this.time * 1.4, 0); this.halo.scale.setScalar(1.5 + Math.sin(this.time * 5) * .18) }
  }
}
