// หน้าจอที่คลุมเกม: เมนูหลัก หยุดเกม ปุ่มควบคุม และหน้าเลือกบอสของห้องทดสอบ · ใช้ได้ทั้งเมาส์ คีย์บอร์ด และจอย
import { finger, flush, gate, pollPad } from './input.ts'
import type { Sfx } from './sfx.ts'
import { TOUCH_SVG as T } from './touch.ts'

export type Screen = 'main' | 'sure' | 'keys' | 'pause' | 'pick'
/** ศัตรูที่เลือกสู้ได้ในห้องทดสอบ */
export type BoutId = 'fire' | 'ice' | 'shock' | 'slime' | 'king' | 'keeper' | 'crow' | 'lantern' | 'captain' | 'crab' | 'kraken'
export interface Bout { id: BoutId; name: string; tint: string; mini: boolean; pic?: string }
export interface MenuEnv {
  sfx: Sfx; /** ความคืบหน้าของเซฟ (ไม่มี = ยังไม่เคยเล่น) */ saved?: string; /** อยู่ในห้องทดสอบ */ dev: boolean; bouts: Bout[]
  /** กำลังสู้อยู่ในห้องทดสอบ */ fighting: () => boolean; canPause: () => boolean
  play: () => void; fresh: () => void; lab: () => void; quit: () => void; fight: (id?: BoutId) => void; camp: () => void
}
const KEYS: [string, string][] = [['W A S D', 'เดิน'], ['คลิกซ้าย', 'ฟัน'], ['Shift', 'กลิ้งหลบ'], ['Space', 'กระโดด'], ['Q E R', 'สกิลของอาวุธ'], ['1', 'ดื่มยา'], ['2 3 4', 'ระเบิด · ยาพลัง · หินกลับกองไฟ'], ['5', 'ดื่มยามานา'], ['F', 'พัก คุย เปิด เก็บของ'], ['Tab', 'ล็อกเป้า'], ['M', 'แผนที่'], ['ลูกศร · คลิกขวาลาก', 'หมุนกล้อง'], ['ล้อเมาส์', 'ซูม'], ['Esc', 'หยุดเกม · ค้างเพื่อข้ามฉาก']]
const FINGERS: [string, string][] = [[T.stick, 'เดิน'], [T.drag, 'หมุนกล้อง'], [T.pinch, 'ซูม'], [T.attack, 'ฟัน · ค้างฟันต่อเนื่อง'], [T.roll, 'กลิ้งหลบ'], [T.jump, 'กระโดด'], [T.heal, 'ดื่มยา'], [T.lock, 'ล็อกเป้า'], [T.map, 'แผนที่']]
const VOLUME = 'hero3d-volume'

export class Menu {
  at: Screen | null = null; private from: Screen = 'main'; private el = document.getElementById('menu')!; private pad: boolean[] = []; private axis = 0
  constructor(private e: MenuEnv) {
    const v = localStorage.getItem(VOLUME); if (v !== null) this.volume(+v)
    // จับปุ่มก่อนตัวเกม: ตอนหน้าจอเปิดอยู่ เกมจะไม่เห็นปุ่มเลย
    addEventListener('keydown', x => {
      if (!this.at) { if (x.code === 'Escape' && !x.repeat && e.canPause()) { x.stopImmediatePropagation(); this.open('pause') } return }
      if (x.ctrlKey || x.metaKey || x.altKey || /^F\d/.test(x.code)) return
      x.stopImmediatePropagation(); e.sfx.unlock(); const side = x.code === 'ArrowRight' || x.code === 'KeyD' ? 1 : x.code === 'ArrowLeft' || x.code === 'KeyA' ? -1 : 0, up = x.code === 'ArrowDown' || x.code === 'KeyS' ? 1 : x.code === 'ArrowUp' || x.code === 'KeyW' ? -1 : 0
      if (up || side) { x.preventDefault(); this.move(side, up) } else if (/^(Enter|Space|KeyF|NumpadEnter)$/.test(x.code)) { x.preventDefault(); if (!x.repeat) this.hit() } else if (x.code === 'Escape' && !x.repeat) this.back()
    }, true)
    this.el.addEventListener('click', x => { const b = (x.target as Element).closest<HTMLElement>('[data-do]'); if (b) this.act(b.dataset.do!) })
    this.el.addEventListener('input', x => this.volume(+(x.target as HTMLInputElement).value)); this.el.addEventListener('change', () => e.sfx.play('lock'))
    this.el.addEventListener('pointerover', x => { const b = (x.target as Element).closest<HTMLElement>('[data-do]:not(.spark), input'); if (b) this.pick(b) })
    // คลิกที่ว่างแล้วตัวเลือกไม่หาย
    this.el.addEventListener('pointerdown', x => { if (!(x.target as Element).closest('[data-do], label')) x.preventDefault() })
  }
  /** หยุดเวลาในเกมไว้ */
  get frozen() { return this.at === 'pause' || (this.at === 'keys' && this.from === 'pause') }
  /** อยู่ที่เมนูหลัก (รวมหน้าย่อย) */
  get front() { return this.at === 'main' || this.at === 'sure' || (this.at === 'keys' && this.from === 'main') }
  private volume(v: number) { const s = this.e.sfx; s.volume = v; if (s.master) s.master.gain.value = v; localStorage.setItem(VOLUME, String(v)) }
  open(s: Screen) {
    const e = this.e, item = (d: string, t: string, more = '') => `<button data-do="${d}">${t}${more ? `<small>${more}</small>` : ''}</button>`, vol = `<label class="vol">เสียง<input type="range" min="0" max="1" step="0.05" value="${e.sfx.volume}"></label>`
    const logo = '<h1>ถ่านไฟสุดท้าย</h1><h2>THE LAST EMBER</h2>'
    this.at = s; gate.open = false; flush(); this.el.className = `on ${s}`; document.getElementById('ui')!.classList.toggle('front', this.front)
    this.el.innerHTML = s === 'main' ? `${logo}<nav>${e.saved ? item('play', 'เล่นต่อ', e.saved) + item('sure', 'เริ่มเกมใหม่') : item('play', 'เริ่มเกม')}${item('keys', 'ปุ่มควบคุม')}${vol}</nav><button class="spark" data-do="lab" tabindex="-1" aria-label="ห้องทดสอบ"></button>`
      : s === 'sure' ? `${logo}<nav><p>ลบความคืบหน้าเดิมแล้วเริ่มใหม่?</p>${item('back', 'ยกเลิก')}${item('fresh', 'ลบแล้วเริ่มใหม่')}</nav>`
      : s === 'keys' ? `<h1>ปุ่มควบคุม</h1><dl>${(finger.on ? FINGERS : KEYS).map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl><nav>${item('back', 'กลับ')}</nav>`
      : s === 'pause' ? `<h1>หยุดเกม</h1><nav>${item('back', 'เล่นต่อ')}${e.dev && e.fighting() ? item('again', 'สู้ใหม่') + item('camp', 'กลับไปกองไฟ') : ''}${item('keys', 'ปุ่มควบคุม')}${vol}${item('quit', 'กลับเมนูหลัก')}</nav>`
      : `<div class="pick">${[true, false].map(m => `<h1>${m ? 'มินิบอส' : 'บอส'}</h1><div>${e.bouts.filter(b => b.mini === m).map(b => `<button data-do="fight:${b.id}" style="--a:${b.tint}">${b.pic ? `<img src="${b.pic}" alt="">` : ''}<b>${b.name}</b></button>`).join('')}</div>`).join('')}<nav>${item('back', 'กลับ')}</nav></div>`
    this.pick(this.items()[0])
  }
  close() { this.at = null; this.el.className = ''; (document.activeElement as HTMLElement | null)?.blur(); document.getElementById('ui')!.classList.remove('front'); pollPad(); flush(); gate.open = true }
  private items() { return [...this.el.querySelectorAll<HTMLElement>('[data-do]:not(.spark), input')] }
  /** ตัวเลือกที่ชี้อยู่ (ใช้คลาสแทน :focus เพราะหน้าเว็บอาจยังไม่ได้โฟกัส) */
  private sel?: HTMLElement
  private pick(e?: HTMLElement) { this.sel?.classList.remove('sel'); this.sel = e; e?.classList.add('sel'); e?.focus({ preventScroll: true }) }
  private back() { if (this.at === 'keys') this.open(this.from); else if (this.at === 'sure') this.open('main'); else if (this.at !== 'main') this.close() }
  private act(d: string) {
    const e = this.e, [k, id] = d.split(':'); e.sfx.unlock(); e.sfx.play('lock')
    if (k === 'back') this.back()
    else if (k === 'keys') { this.from = this.at as Screen; this.open('keys') } else if (k === 'sure') this.open('sure')
    else if (k === 'play') { this.close(); e.play() } else if (k === 'fresh') e.fresh(); else if (k === 'lab') e.lab(); else if (k === 'quit') e.quit()
    else { this.close(); if (k === 'camp') e.camp(); else e.fight(id as BoutId | undefined) }
  }
  private hit() { const a = this.sel; if (a?.dataset.do) this.act(a.dataset.do) }
  /** เลื่อนตัวเลือกไปทางที่กด: ชิ้นที่ใกล้สุดในทิศนั้น */
  private move(x: number, y: number) {
    const l = this.items(), a = this.sel; if (!a || !l.includes(a)) { this.pick(l[0]); return }
    if (a instanceof HTMLInputElement && x) { a.value = String(+a.value + x * .05); this.volume(+a.value); this.e.sfx.play('lock'); return }
    const c = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, [ax, ay] = c(a); let best: HTMLElement | undefined, d = 1e9
    for (const e of l) { if (e === a) continue; const [ex, ey] = c(e), f = (ex - ax) * x + (ey - ay) * y, s = Math.abs((ex - ax) * y) + Math.abs((ey - ay) * x), q = f + s * (y ? .6 : 3); if (f > 8 && q < d) { d = q; best = e } }
    if (best) this.pick(best)
  }
  /** จอย: ก้านหรือปุ่มทิศเลื่อน A เลือก B กลับ Start หยุดเกม */
  tick() {
    const p = navigator.getGamepads?.().find(g => g?.connected && g.mapping === 'standard'); if (!p) return
    const b = p.buttons.map(x => x.pressed), edge = (i: number) => b[i] && !this.pad[i], ax = Math.abs(p.axes[0]) > .6 ? 1 + +(p.axes[0] > 0) : Math.abs(p.axes[1]) > .6 ? 3 + +(p.axes[1] > 0) : 0, turn = ax !== this.axis ? ax : 0; this.axis = ax
    const x = edge(15) || turn === 2 ? 1 : edge(14) || turn === 1 ? -1 : 0, y = edge(13) || turn === 4 ? 1 : edge(12) || turn === 3 ? -1 : 0, ok = edge(0), no = edge(1), start = edge(9); this.pad = b
    if (!this.at) { if (start && this.e.canPause()) this.open('pause'); return }
    if (x || y) this.move(x, y); else if (ok) this.hit(); else if (no || (start && this.at === 'pause')) this.back()
  }
}
