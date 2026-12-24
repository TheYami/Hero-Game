// เล่นด้วยนิ้ว: ครึ่งซ้ายของจอเป็นจอย ครึ่งขวาลากหมุนกล้อง ปุ่มโจมตีวงใหญ่มีสกิลล้อม
// ปุ่มสกิลใช้ตัวเดียวกับ #skills ของ hud (คูลดาวน์มาด้วยเลย) CSS เป็นคนจัดให้ล้อมปุ่มโจมตี
import { finger, fingers, gate, look, press, type Act } from './input.ts'
import type { Player } from './player.ts'
import { SKILL_SVG, type SkillKey, type Weapon } from './weapons.ts'

const ico = (d: string) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
export const TOUCH_SVG = {
  attack: ico('<path d="M27 3l-2 7-12 12-4-4L21 6z" fill="currentColor" stroke-width="1.500"/><path d="M6 16l10 10M10 22l-6 6" stroke-width="3.600"/><path d="M29 15c-1 6-5 11-10 13" stroke-width="2.200" opacity=".7"/>'),
  roll: ico('<path d="M26 16a10 10 0 1 1-3.500-7.600"/><path d="M24 2.500v7h-7"/><circle cx="16" cy="16" r="2.600" fill="currentColor" stroke="none"/>'),
  jump: ico('<path d="M8 13l8-8 8 8M16 6v13M9 27h14"/>'),
  heal: ico('<path d="M12 4h8M13 4v7c-5 2-7 5-7 9a10 8 0 0 0 20 0c0-4-2-7-7-9V4" stroke-width="2.600"/><path d="M8 18h16c1 5-3 8-8 8s-9-3-8-8z" fill="#ff8a2a" stroke="none"/>'),
  lock: ico('<circle cx="16" cy="16" r="8"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7" stroke-width="2.600"/>'),
  stick: ico('<circle cx="16" cy="16" r="5" fill="currentColor" stroke="none"/><path d="M12 6l4-4 4 4M12 26l4 4 4-4M6 12l-4 4 4 4M26 12l4 4-4 4" stroke-width="2.400"/>'),
  drag: ico('<path d="M6 16h20M10 11l-5 5 5 5M22 11l5 5-5 5"/>'),
  pinch: ico('<path d="M13 19l-9 9M4 21v7h7M19 13l9-9M21 4h7v7"/>'),
  map: ico('<circle cx="16" cy="16" r="12"/><path d="M16 9l5 13-5-3-5 3z" fill="currentColor" stroke="none"/>'),
  pause: ico('<path d="M11 7v18M21 7v18" stroke-width="4.400"/>'),
}
const ICON: Record<string, string> = { WASD: TOUCH_SVG.stick, 'คลิกขวาลาก': TOUCH_SVG.drag, 'คลิกซ้าย': TOUCH_SVG.attack, Shift: TOUCH_SVG.roll, '1': TOUCH_SVG.heal }
/** ป้ายปุ่มในภารกิจ: ตัวอักษรบนคีย์บอร์ด หรือรูปปุ่มบนมือถือ (CSS เลือกให้) */
export const keyTip = (k: string, t: string, w: Weapon) => `<span><kbd>${k}</kbd><em>${ICON[k] ?? SKILL_SVG[w.skills[k.toLowerCase() as SkillKey].icon]}</em>${t}</span>`
const R = 52 // ระยะดันจอยสุด (หน่วยก่อนคูณ --u)
const SKILL: Record<string, Act> = { q: 'skillQ', e: 'skillE', r: 'skillR' }
const el = (id: string) => document.getElementById(id)!

interface Finger { kind: 'stick' | 'look' | 'act' | 'skip'; x: number; y: number; x0: number; y0: number; act?: Act; node?: HTMLElement; at: number; moved?: boolean }

export class Touch {
  private on = new Map<number, Finger>(); private pads = el('pads'); private stick: HTMLElement; private knob: HTMLElement; private count: HTMLElement; private heal: HTMLElement; private lock: HTMLElement
  private bx = 0; private by = 0; private asked = false; private was = ''
  /** ถือจอแนวตั้งอยู่: หยุดเกมรอให้หมุน */
  get upright() { return finger.on && innerHeight > innerWidth }
  constructor(private e: { map: () => void }) {
    const b = (a: Act, more = '') => `<div class="pad ${a}" data-act="${a}">${TOUCH_SVG[a as 'attack']}${more}</div>`
    this.pads.innerHTML = `<div id="stick"><i></i></div>${b('attack')}${b('roll')}${b('jump')}${b('heal', '<b></b>')}${b('lock')}<div class="pad pause">${TOUCH_SVG.pause}</div>`
    this.stick = el('stick'); this.knob = this.stick.firstChild as HTMLElement; this.heal = this.pads.querySelector('.heal')!; this.count = this.heal.querySelector('b')!; this.lock = this.pads.querySelector('.lock')!
    addEventListener('pointerdown', x => { if (x.pointerType === 'mouse') fingers(false); else { fingers(true); this.start(x) } }, { capture: true })
    addEventListener('pointermove', x => { const f = this.on.get(x.pointerId); if (f) this.drag(f, x) })
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, x => { this.full(x as PointerEvent); this.end((x as PointerEvent).pointerId) })
    addEventListener('blur', () => this.drop()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.drop() })
    // iOS: ห้ามหน้าเว็บซูมหรือเลื่อนตามนิ้ว
    addEventListener('gesturestart', x => x.preventDefault()); el('view').addEventListener('touchstart', x => x.preventDefault(), { passive: false }); this.pads.addEventListener('touchstart', x => x.preventDefault(), { passive: false })
  }
  /** แตะครั้งแรก (และตอนกดเล่นในเมนู): เต็มจอแนวนอน เครื่องที่ทำไม่ได้ก็เล่นต่อได้ปกติ */
  private full(x: PointerEvent) {
    if (x.type !== 'pointerup' || x.pointerType === 'mouse' || document.fullscreenElement || (this.asked && !(x.target as Element).closest?.('#menu [data-do]:not(.spark)'))) return
    this.asked = true; const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => o?.lock?.('landscape')).catch(() => {})
  }
  private esc(d: boolean) { dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: 'Escape', key: 'Escape' })) }
  private start(x: PointerEvent) {
    const t = x.target as Element, f = (kind: Finger['kind'], act?: Act, node?: HTMLElement) => { this.on.set(x.pointerId, { kind, act, node, x: x.clientX, y: x.clientY, x0: x.clientX, y0: x.clientY, at: performance.now() }); node?.classList.add('down') }
    if (!t.closest) return
    if (t.closest('#skip')) { x.stopPropagation(); f('skip', undefined, el('skip')); this.esc(true); return }
    if (t.closest('.pad.pause')) { this.esc(true); this.esc(false); return }
    if (t.closest('#map, #atlas')) { this.e.map(); return }
    const b = t.closest<HTMLElement>('[data-act], #skills .sk, #prompt')
    if (b && gate.open) { const a = b.id === 'prompt' ? 'use' : b.dataset.act as Act | undefined ?? SKILL[b.dataset.k!]; f('act', a, b); finger.held.add(a); press(a); return }
    if (t.id !== 'view' && !b) return
    if (!gate.open) { press('use'); return } // แตะตรงไหนก็ได้เพื่ออ่านบทพูดต่อ
    const left = x.clientX < innerWidth * .42, has = [...this.on.values()].some(q => q.kind === 'stick')
    if (left && !has) { f('stick'); this.bx = x.clientX; this.by = x.clientY; this.stick.classList.add('on'); this.show(0, 0) } else f('look')
  }
  private unit() { return this.stick.offsetWidth / 132 }
  private show(dx: number, dy: number) {
    const r = this.pads.getBoundingClientRect(); this.stick.style.left = `${this.bx - r.left}px`; this.stick.style.top = `${this.by - r.top}px`; this.knob.style.transform = `translate(${dx}px,${dy}px)`
  }
  private drag(f: Finger, x: PointerEvent) {
    const dx = x.clientX - f.x, dy = x.clientY - f.y
    if (f.kind === 'stick') {
      const m = R * this.unit(); let vx = x.clientX - this.bx, vy = x.clientY - this.by; const l = Math.hypot(vx, vy)
      if (l > m) { const k = (l - m) / l; this.bx += vx * k; this.by += vy * k; vx *= m / l; vy *= m / l } // ฐานจอยตามนิ้วไป ไม่หลุดมือ
      this.show(vx, vy); const n = Math.min(1, l / m), g = n < .16 ? 0 : Math.min(1, (n - .16) / .6); finger.x = l ? vx / Math.min(l, m) * g : 0; finger.y = l ? vy / Math.min(l, m) * g : 0
    } else if (f.kind === 'look' || f.kind === 'act') {
      // ลากจากปุ่มโจมตีหรือสกิลก็หมุนกล้องได้ ไม่ต้องยกนิ้ว
      if (f.kind === 'act' && !f.moved) { if (Math.hypot(x.clientX - f.x0, x.clientY - f.y0) < 16) return; f.moved = true; f.x = x.clientX; f.y = x.clientY; return }
      const o = f.kind === 'look' ? [...this.on.values()].find(q => q !== f && q.kind === 'look') : undefined
      if (o) look.zoom -= (Math.hypot(x.clientX - o.x, x.clientY - o.y) - Math.hypot(f.x - o.x, f.y - o.y)) * .035
      else { const s = 760 / Math.max(480, innerWidth) * 1.7; look.dx += dx * s; look.dy += dy * s; look.manual = performance.now() }
    }
    f.x = x.clientX; f.y = x.clientY
  }
  private end(id: number) {
    const f = this.on.get(id); if (!f) return; this.on.delete(id); f.node?.classList.remove('down')
    if (f.kind === 'stick') { finger.x = finger.y = 0; this.stick.classList.remove('on'); this.stick.style.left = this.stick.style.top = ''; this.knob.style.transform = '' }
    else if (f.kind === 'skip') this.esc(false)
    else if (f.act && ![...this.on.values()].some(q => q.act === f.act)) finger.held.delete(f.act)
  }
  private drop() { for (const id of [...this.on.keys()]) this.end(id); finger.held.clear() }
  /** เรียกทุกเฟรม */
  tick(h: Player, prey: boolean, locked: boolean) {
    if (!finger.on) return
    // ค้างปุ่มโจมตี = ฟันต่อเนื่อง
    if (gate.open) for (const f of this.on.values()) if (f.act === 'attack' && performance.now() - f.at > 260) press('attack')
    const k = `${h.flasks}|${h.hp < h.max.hp}|${prey}|${locked}`; if (k === this.was) return; this.was = k
    this.count.textContent = String(h.flasks); this.heal.classList.toggle('off', !h.flasks || h.hp >= h.max.hp); this.lock.classList.toggle('off', !prey); this.lock.classList.toggle('lit', locked)
  }
}
