// หน้าร้านในหมู่บ้านสายหมอก: อาวุธ ชุดเกราะ ของใช้ จ่ายด้วย soul · ร้านตีบวกใช้คริสตัลด้วย
import { BONUS, ITEMS, PLUS_MAX, type Inventory } from './gear.ts'
import { BOMB, BREW } from './gadgets.ts'
import { finger, flush, gate, pollPad } from './input.ts'
import type { Tool } from './player.ts'
import type { Sfx } from './sfx.ts'
import { SHOPS, type ShopId } from './village.ts'

/** ราคาเป็น soul */
export const PRICE: Record<string, number> = { moonScythe: 500, 'shadow.helm': 100, 'shadow.armor': 180, 'shadow.cape': 100, 'mist.helm': 120, 'mist.armor': 220, 'mist.cape': 120, bomb: 15, brew: 30, stone: 20 }
/** ขวดยาเพิ่ม: ซื้อได้สามขวด แพงขึ้นทุกขวด · ตีบวกแต่ละขั้น [คริสตัล, soul] */
export const FLASKS = [150, 300, 450], FORGE: [number, number][] = [[1, 40], [2, 80], [3, 120]]
export const TOOL_MAX = 20
const TOOLS: Record<Tool, [string, string]> = { bomb: ['ระเบิด', `ดาเมจ ${BOMB.dmg} เป็นวง`], brew: ['ยาพลัง', `พลังโจมตีและสกิล +${BREW.power * 100} นาน ${BREW.time} วิ`], stone: ['หินกลับกองไฟ', 'กลับกองไฟล่าสุด EXP ไม่หาย'] }
export interface Till { soul: number; crystal: number; flask: number; tools: Record<Tool, number> }
interface Row { id: string; pic: string; name: string; text: string; soul: number; gems?: number; tag?: string; /** ซื้อไม่ได้แล้ว */ done?: string }

export class Shop {
  at?: ShopId; private el = document.getElementById('shop')!; private rows: Row[] = []; private sel = 0; private pad: boolean[] = []; private axis = 0
  constructor(private e: { inv: Inventory; sfx: Sfx; pics: () => Record<string, string>; till: () => Till; /** จ่ายแล้วรับของ */ buy: (id: string, soul: number, gems: number) => void; closed: () => void }) {
    addEventListener('keydown', x => {
      if (!this.at || x.ctrlKey || x.metaKey || x.altKey || /^F\d/.test(x.code)) return
      x.stopImmediatePropagation(); const d = x.code === 'ArrowDown' || x.code === 'KeyS' ? 1 : x.code === 'ArrowUp' || x.code === 'KeyW' ? -1 : 0
      if (d) { x.preventDefault(); this.move(d) } else if (/^(Enter|Space|KeyF|NumpadEnter)$/.test(x.code)) { x.preventDefault(); if (!x.repeat) this.pay(this.sel) } else if (x.code === 'Escape' && !x.repeat) this.close()
    }, true)
    this.el.addEventListener('click', x => { const t = x.target as Element; if (t.closest('[data-x]')) { this.close(); return } const b = t.closest<HTMLElement>('[data-i]'); if (!b) return; this.sel = +b.dataset.i!; if (t.closest('button')) this.pay(this.sel); else this.draw() })
  }
  open(id: ShopId) { this.at = id; this.sel = 0; gate.open = false; flush(); this.draw(); this.el.classList.add('on'); this.el.scrollTop = 0 }
  close() { if (!this.at) return; this.at = undefined; this.el.classList.remove('on'); pollPad(); flush(); gate.open = true; this.e.closed() }
  private effect(id: string, n?: number) {
    const b = this.e.inv.bonusOf(id, n), w = ITEMS[id].weapon; if (w) { const k = 1 + (b.atk ?? 0); return `ดาเมจฟัน ${w.combo.map(c => Math.round(c.dmg * k)).join(' · ')}` }
    return BONUS.filter(x => b[x.key]).map(x => `${x.name} ${x.fmt(b[x.key]!)}`).join(' · ')
  }
  private list(): Row[] {
    const { inv } = this.e, t = this.e.till(), pic = (k: string) => this.e.pics()[k] ?? '', item = (id: string): Row => ({ id, pic: pic(id), name: ITEMS[id].name, text: ITEMS[id].weapon ? `${this.effect(id)}<br>${Object.values(ITEMS[id].weapon!.skills).map(s => s.name).join(' · ')}` : this.effect(id), soul: PRICE[id], done: inv.has(id) ? 'มีแล้ว' : undefined })
    if (this.at === 'arms') return [item('moonScythe')]
    if (this.at === 'armor') return ['mist', 'shadow'].flatMap(s => ['helm', 'armor', 'cape'].map(p => item(`${s}.${p}`)))
    if (this.at === 'goods') return [{ id: 'flask', pic: pic('flask'), name: 'ขวดยาเพิ่ม', text: 'จำนวนยา +1 ถาวร', tag: `${t.flask}/${FLASKS.length}`, soul: FLASKS[t.flask] ?? 0, done: t.flask >= FLASKS.length ? 'ครบแล้ว' : undefined }, ...(Object.keys(TOOLS) as Tool[]).map(k => ({ id: k, pic: pic(k), name: TOOLS[k][0], text: TOOLS[k][1], tag: `มี ${t.tools[k]}`, soul: PRICE[k], done: t.tools[k] >= TOOL_MAX ? 'เต็ม' : undefined }))]
    const worn = Object.values(inv.worn).filter(Boolean) as string[]; return [...worn, ...inv.bag.filter(Boolean) as string[]].map(id => { const n = inv.plus[id] ?? 0, top = n >= PLUS_MAX, [gems, soul] = FORGE[n] ?? [0, 0]; return { id, pic: pic(id), name: inv.nameOf(id), text: top ? this.effect(id) : `${this.effect(id)}<br><i>+${n + 1}</i> ${this.effect(id, n + 1)}`, tag: worn.includes(id) ? 'สวมอยู่' : undefined, soul, gems, done: top ? 'สูงสุด' : undefined } })
  }
  private can(r: Row) { const t = this.e.till(); return !r.done && t.soul >= r.soul && t.crystal >= (r.gems ?? 0) }
  private draw() {
    const t = this.e.till(), s = SHOPS[this.at!], forge = this.at === 'smith'; this.rows = this.list(); this.sel = Math.min(this.sel, this.rows.length - 1); const top = this.el.scrollTop, gem = `<img src="${this.e.pics().crystal ?? ''}" alt="คริสตัลตีบวก">`
    this.el.innerHTML = `<header style="--a:${s.tint}"><b>${s.sign}</b><span class="soul"><em></em>${t.soul.toLocaleString('en-US')}</span>${forge ? `<span>${gem}${t.crystal}</span>` : ''}<button data-x aria-label="ปิด">✕</button></header>` + this.rows.map((r, i) => `<div class="row${i === this.sel ? ' sel' : ''}" data-i="${i}"><img src="${r.pic}" alt=""><div><b>${r.name}</b>${r.tag ? `<mark>${r.tag}</mark>` : ''}<small>${r.text}</small></div><button${this.can(r) ? '' : ' disabled'}>${r.done ?? `${r.gems ? `<span class="${t.crystal < r.gems ? 'no' : ''}">${gem}${r.gems}</span>` : ''}<span class="soul${t.soul < r.soul ? ' no' : ''}"><em></em>${r.soul}</span>`}</button></div>`).join('')
    this.el.scrollTop = top
  }
  private move(d: number) { this.sel = (this.sel + d + this.rows.length) % this.rows.length; this.draw(); this.el.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }) }
  private pay(i: number) { const r = this.rows[i]; if (!r) return; if (!this.can(r)) { this.draw(); this.e.sfx.play('bump', { vol: .5 }); const b = this.el.querySelector(`[data-i="${i}"]`); b?.classList.add('nope'); return } this.e.buy(r.id, r.soul, r.gems ?? 0); this.e.sfx.play(this.at === 'smith' ? 'crown' : 'holy', { vol: .8 }); this.draw(); this.el.querySelector(`[data-i="${i}"]`)?.classList.add('got') }
  /** จอย */
  tick() {
    if (!this.at || finger.on) return; const p = navigator.getGamepads?.().find(g => g?.connected && g.mapping === 'standard'); if (!p) return
    const b = p.buttons.map(x => x.pressed), edge = (i: number) => b[i] && !this.pad[i], ax = Math.abs(p.axes[1]) > .6 ? Math.sign(p.axes[1]) : 0, turn = ax !== this.axis ? ax : 0; this.axis = ax; const d = edge(13) || turn > 0 ? 1 : edge(12) || turn < 0 ? -1 : 0, ok = edge(0), no = edge(1); this.pad = b
    if (d) this.move(d); else if (ok) this.pay(this.sel); else if (no) this.close()
  }
}
