// มินิแมพซ้ายล่าง: หมุนตามกล้อง (ข้างหน้า = ขึ้นบน) จุดสำคัญที่อยู่นอกวงเกาะอยู่ขอบวง · กด M ดูแผนที่ทั้งผืน
import type { Colliders } from './island.ts'
import { gate } from './input.ts'

export interface Chart { image: HTMLCanvasElement; /** ครึ่งความกว้างของแมพ (เมตร) */ R: number }
export interface Spot { x: number; z: number; icon: 'camp' | 'fire' | 'ice' | 'shock' | 'door' | 'exit' | 'folk' | 'cage' | 'orb' | 'torch' | 'lit' | 'board' | 'foe' | 'lost'; /** อยู่นอกวงก็ยังเห็นที่ขอบ */ far?: boolean; dim?: boolean }
const ELEM = { fire: '#ff6a3a', ice: '#6ad8ff', shock: '#ffd93a' } as const

/** แผนที่จากตัวชนของฉาก ใช้กับฉากที่ไม่ได้วาดแผนที่เอง */
export function chartOf(col: Colliders, R: number): Chart {
  const n = R * 8, image = document.createElement('canvas'); image.width = image.height = n; const x = image.getContext('2d')!; x.translate(n / 2, n / 2); x.scale(4, 4)
  for (const [a, b, r] of col.circles) if (r < 0) { x.fillStyle = '#6f6670'; x.beginPath(); x.arc(a, b, -r, 0, 7); x.fill() }
  x.fillStyle = '#35293c'; for (const [a, b, r] of col.circles) if (r > .3) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() } for (const [a, b, c, d] of col.boxes) x.fillRect(a, b, c - a, d - b)
  return { image, R }
}

export class MiniMap {
  private small = document.getElementById('map') as HTMLCanvasElement; private big = document.getElementById('atlas') as HTMLCanvasElement; private carry = document.getElementById('carry')!; private open = false; private was = ''
  toggle() { this.open = !this.open && gate.open }
  constructor() { addEventListener('keydown', e => { if (e.code !== 'KeyM' || e.repeat || e.target instanceof HTMLInputElement) return; this.toggle() }) }
  /** ของที่ถืออยู่: ไฟ (สัดส่วนที่เหลือ) กับหัวเสา */
  hold(torch: number, orbs: number) { const k = torch > 0 ? 'torch' : orbs ? 'orb' + orbs : ''; if (k !== this.was) { this.was = k; this.carry.className = k ? 'on ' + (torch > 0 ? 'torch' : 'orbs') : ''; this.carry.innerHTML = torch > 0 ? '<i></i>' : '<em></em>'.repeat(orbs) } if (torch > 0) this.carry.style.setProperty('--p', String(torch)) }
  private icon(c: CanvasRenderingContext2D, s: Spot, x: number, y: number, k: number, t: number) {
    c.save(); c.translate(x, y); c.scale(k, k); c.globalAlpha = s.dim ? .45 : 1; c.lineWidth = 2; c.strokeStyle = '#1a1024'; const dot = (r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke() }
    const drop = (w: number, h: number, f: string) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(w * .4, -h * .4, w, -h * .1, w * .8, h * .45); c.quadraticCurveTo(0, h * 1.05, -w * .8, h * .45); c.bezierCurveTo(-w, -h * .1, -w * .15, -h * .15, 0, -h); c.fill() }
    if (s.icon === 'camp') { dot(11 + Math.sin(t * 3) * .7, '#ff8a2a'); drop(6, 8, '#fff0b0') }
    else if (s.icon === 'fire' || s.icon === 'ice' || s.icon === 'shock') { c.rotate(Math.PI / 4); c.fillStyle = ELEM[s.icon]; c.beginPath(); c.rect(-7, -7, 14, 14); c.fill(); c.stroke() }
    else if (s.icon === 'door') { c.fillStyle = '#ff9ad8'; c.beginPath(); c.moveTo(-8, 8); c.lineTo(-8, -2); c.arc(0, -2, 8, Math.PI, 0); c.lineTo(8, 8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#3a1838'; c.fillRect(-3, -2, 6, 10) }
    else if (s.icon === 'exit') { c.fillStyle = '#e8e0d0'; c.beginPath(); c.moveTo(0, -8); c.lineTo(8, 0); c.lineTo(3, 0); c.lineTo(3, 8); c.lineTo(-3, 8); c.lineTo(-3, 0); c.lineTo(-8, 0); c.closePath(); c.fill(); c.stroke() }
    else if (s.icon === 'folk') dot(5, '#8af08a')
    else if (s.icon === 'cage') { dot(8, '#ffffff'); c.fillStyle = '#d02a4a'; c.fillRect(-1.6, -5, 3.2, 6); c.fillRect(-1.6, 2.6, 3.2, 2.8) }
    else if (s.icon === 'orb') dot(5.5, '#ffd93a')
    else if (s.icon === 'torch') dot(6, '#6a5a66')
    else if (s.icon === 'lit') { dot(8, '#ff8a2a'); drop(4, 6, '#fff0b0') }
    else if (s.icon === 'board') { c.fillStyle = '#bff0ff'; c.beginPath(); c.rect(-6, -6, 12, 12); c.fill(); c.stroke() }
    else if (s.icon === 'lost') { c.rotate(Math.PI / 4); c.fillStyle = '#ffb03a'; c.beginPath(); c.rect(-5, -5, 10, 10); c.fill(); c.stroke() }
    else { c.lineWidth = 1; dot(2.6, '#ff4a5a') }
    c.restore()
  }
  private me(c: CanvasRenderingContext2D, a: number, k: number) { c.save(); c.rotate(a); c.scale(k, k); c.fillStyle = '#fff'; c.strokeStyle = '#1a1024'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7); c.lineTo(0, 3.5); c.lineTo(-7, 7); c.closePath(); c.fill(); c.stroke(); c.restore() }
  /** yaw = มุมกล้อง, face = ทิศที่ตัวละครหัน */
  draw(chart: Chart | undefined, p: { x: number; z: number }, yaw: number, face: number, spots: Spot[], t: number) {
    if (!gate.open) this.open = false; const show = !!chart; this.small.classList.toggle('on', show); const large = show && this.open; this.big.classList.toggle('on', large); if (!chart) return
    const dpr = Math.min(devicePixelRatio, 2), S = this.small.clientWidth * dpr, c = this.small.getContext('2d')!; if (!S) return; if (this.small.width !== S) this.small.width = this.small.height = S
    const ppm = chart.image.width / chart.R / 2, view = Math.min(38, chart.R * 1.2), k = S / 2 / view, H = S / 2, cs = Math.cos(yaw), sn = Math.sin(yaw)
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.save(); c.beginPath(); c.arc(H, H, H - 1, 0, 7); c.clip(); c.fillStyle = '#12202a'; c.fillRect(0, 0, S, S); c.translate(H, H); c.rotate(yaw); c.scale(k / ppm, k / ppm); c.translate(-(p.x + chart.R) * ppm, -(p.z + chart.R) * ppm); c.drawImage(chart.image, 0, 0); c.restore()
    c.setTransform(1, 0, 0, 1, H, H); const edge = H - 13 * dpr
    for (const far of [false, true]) for (const s of spots) { let x = ((s.x - p.x) * cs - (s.z - p.z) * sn) * k, y = ((s.x - p.x) * sn + (s.z - p.z) * cs) * k; const d = Math.hypot(x, y), out = d > edge; if (out !== far || (out && !s.far)) continue; if (out) { x *= edge / d; y *= edge / d } this.icon(c, s, x, y, dpr * (out ? .82 : 1), t) }
    this.me(c, yaw - face + Math.PI, dpr)
    if (!large) return
    const W = this.big.clientWidth * dpr, b = this.big.getContext('2d')!; if (!W) return; if (this.big.width !== W) this.big.width = this.big.height = W; b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, W); b.drawImage(chart.image, 0, 0, W, W); const q = W / 2 / chart.R
    b.translate(W / 2, W / 2); for (const s of spots) if (s.icon !== 'foe') this.icon(b, s, s.x * q, s.z * q, dpr * 1.25, t); b.translate(p.x * q, p.z * q); this.me(b, Math.PI - face, dpr * 1.2)
  }
}
