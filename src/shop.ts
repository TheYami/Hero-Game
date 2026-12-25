// หน้าร้านในหมู่บ้านสายหมอก: อาวุธ ชุดเกราะ ของใช้ จ่ายด้วย soul · ร้านตีบวกใช้คริสตัลด้วย
import { BONUS, itemOf, kindOf, PLUS_MAX, SLOTS, type Inventory } from './gear.ts'
import { BOMB, BREW } from './gadgets.ts'
import { finger, flush, gate, pollPad } from './input.ts'
import type { Tool } from './player.ts'
import type { Sfx } from './sfx.ts'
import { SHOPS, type ShopId } from './village.ts'
import { PORT_SHOPS, type PortShop } from './port.ts'

export type StoreId = ShopId | PortShop
const SIGNS: Record<StoreId, { sign: string; tint: string }> = { ...SHOPS, ...PORT_SHOPS }

/** ราคาเป็น soul */
export const PRICE: Record<string, number> = { moonScythe: 500, emberStaff: 500, 'shadow.helm': 100, 'shadow.armor': 180, 'shadow.cape': 100, 'mist.helm': 120, 'mist.armor': 220, 'mist.cape': 120, harpoon: 900, 'tide.helm': 190, 'tide.armor': 340, 'tide.cape': 190, 'charm.dew': 450, 'charm.bell': 700, bomb: 15, brew: 30, stone: 20 }
/** ขวดยาเพิ่ม: ซื้อได้สามขวด แพงขึ้นทุกขวด · ตีบวกแต่ละขั้น [คริสตัล, soul] */
export const FLASKS = [150, 300, 450], FORGE: [number, number][] = [[1, 40], [2, 80], [3, 120]]
/** ราคาที่ร้านรับซื้อต่ออัน บวกเพิ่มให้ทุกขั้นที่ตีบวก · ของที่หาใหม่ไม่ได้ไม่อยู่ในนี้ = ขายไม่ได้ */
export const WORTH: Record<string, number> = { moonScythe: 120, emberStaff: 120, harpoon: 200, 'tide.helm': 60, 'tide.armor': 105, 'tide.cape': 60, slimeHammer: 90, 'slime.helm': 25, 'slime.armor': 45, 'slime.cape': 25, 'mist.helm': 40, 'mist.armor': 70, 'mist.cape': 40, 'shadow.helm': 30, 'shadow.armor': 60, 'shadow.cape': 30 }, WORTH_PLUS = 20
export const TOOL_MAX = 20
const TOOLS: Record<Tool, [string, string]> = { bomb: ['ระเบิด', `ดาเมจ ${BOMB.dmg} เป็นวง`], brew: ['ยาพลัง', `พลังโจมตีและพลังโจมตีเวทย์ +${BREW.power * 100} นาน ${BREW.time} วิ`], stone: ['หินกลับกองไฟ', 'กลับกองไฟล่าสุด EXP ไม่หาย'] }
export interface Till { soul: number; crystal: number; flask: number; tools: Record<Tool, number> }
interface Row { id: string; pic: string; name: string; text: string; soul: number; tag?: string; /** ซื้อไม่ได้แล้ว */ done?: string; /** แถวขาย: soul ที่ได้ */ sell?: boolean }

export class Shop {
  at?: StoreId; private el = document.getElementById('shop')!; private rows: Row[] = []; private sel = 0; private pad: boolean[] = []; private axis = 0
  constructor(private e: { inv: Inventory; sfx: Sfx; pics: () => Record<string, string>; till: () => Till; /** จ่ายแล้วรับของ */ buy: (id: string, soul: number, gems: number) => void; sell: (id: string, soul: number) => void; closed: () => void }) {
    addEventListener('keydown', x => {
      if (!this.at || x.ctrlKey || x.metaKey || x.altKey || /^F\d/.test(x.code)) return
      x.stopImmediatePropagation(); const d = x.code === 'ArrowDown' || x.code === 'KeyS' ? 1 : x.code === 'ArrowUp' || x.code === 'KeyW' ? -1 : 0
      const side = x.code === 'ArrowRight' || x.code === 'KeyD' ? 1 : x.code === 'ArrowLeft' || x.code === 'KeyA' ? -1 : 0
      if (this.at === 'smith' && (d || side)) { x.preventDefault(); this.step(side, d) } else if (side && this.trades) { x.preventDefault(); this.turn(side > 0) } else if (d) { x.preventDefault(); this.move(d) } else if (/^(Enter|Space|KeyF|NumpadEnter)$/.test(x.code)) { x.preventDefault(); if (!x.repeat) this.hit() } else if (x.code === 'Escape' && !x.repeat) this.close()
    }, true)
    this.el.addEventListener('click', x => { const t = x.target as Element; if (t.closest('[data-x]')) { this.close(); return } const m = t.closest<HTMLElement>('[data-m]'); if (m) { this.turn(m.dataset.m === 'sell'); return } const f = t.closest<HTMLElement>('[data-f]'); if (f) { if (!this.dragged) { this.focus = f.dataset.f!; this.hit() } return } const b = t.closest<HTMLElement>('[data-i]'); if (!b) return; this.sel = +b.dataset.i!; if (this.sure && this.sure !== this.rows[this.sel]?.id) this.sure = ''; if (t.closest('button')) this.pay(this.sel); else this.draw() })
    this.bindDrag()
  }
  open(id: StoreId) { this.at = id; this.sel = 0; this.selling = false; this.sure = ''; this.put = undefined; this.focus = ''; this.el.classList.toggle('forge', id === 'smith'); gate.open = false; flush(); this.draw(); this.el.classList.add('on'); this.el.scrollTop = 0 }
  close() { if (!this.at) return; this.at = undefined; this.drag?.ghost?.remove(); this.drag = undefined; this.el.classList.remove('on'); pollPad(); flush(); gate.open = true; this.e.closed() }
  private effect(id: string, n?: number) {
    const b = this.e.inv.bonusOf(id, n), w = itemOf(id).weapon; if (w) { const k = 1 + ((w.magic ? b.mag : b.atk) ?? 0); return `${w.magic ? 'สายเวทย์' : 'สายกายภาพ'} · ดาเมจ ${w.combo.map(c => Math.round(c.dmg * k)).join(' · ')}` }
    return BONUS.filter(x => b[x.key]).map(x => `${x.name} ${x.fmt(b[x.key]!)}`).join(' · ')
  }
  private list(): Row[] {
    const { inv } = this.e, t = this.e.till(), pic = (k: string) => this.e.pics()[k] ?? '', item = (id: string): Row => ({ id, pic: pic(id), name: itemOf(id).name, text: itemOf(id).weapon ? `${this.effect(id)}<br>${Object.values(itemOf(id).weapon!.skills).map(s => s.name).join(' · ')}` : this.effect(id), soul: PRICE[id], done: inv.has(id) ? 'มีแล้ว' : undefined })
    if (this.selling) return inv.bag.filter((id): id is string => !!id && kindOf(id) in WORTH && (this.at === 'rig' || (itemOf(id).slot === 'weapon') === (this.at === 'arms'))).map(id => ({ ...item(id), pic: pic(kindOf(id)), name: inv.nameOf(id), text: this.effect(id), soul: WORTH[kindOf(id)] + (inv.plus[id] ?? 0) * WORTH_PLUS, done: undefined, sell: true }))
    if (this.at === 'arms') return [item('moonScythe'), item('emberStaff')]
    if (this.at === 'armor') return ['mist', 'shadow'].flatMap(s => ['helm', 'armor', 'cape'].map(p => item(`${s}.${p}`)))
    if (this.at === 'rig') return ['harpoon', 'tide.helm', 'tide.armor', 'tide.cape'].map(item)
    if (this.at === 'charm') return ['charm.dew', 'charm.bell'].map(item)
    if (this.at === 'goods' || this.at === 'dock') return [{ id: 'flask', pic: pic('flask'), name: 'ขวดยาเพิ่ม', text: 'จำนวนยา +1 ถาวร', tag: `${t.flask}/${FLASKS.length}`, soul: FLASKS[t.flask] ?? 0, done: t.flask >= FLASKS.length ? 'ครบแล้ว' : undefined }, ...(Object.keys(TOOLS) as Tool[]).map(k => ({ id: k, pic: pic(k), name: TOOLS[k][0], text: TOOLS[k][1], tag: `มี ${t.tools[k]}`, soul: PRICE[k], done: t.tools[k] >= TOOL_MAX ? 'เต็ม' : undefined }))]
    return []
  }
  /** ร้านอาวุธกับร้านชุดเกราะรับซื้อของด้วย · sure = แถวที่กดขายไปแล้วหนึ่งที */
  private selling = false; private sure = ''
  private get trades() { return this.at === 'arms' || this.at === 'armor' || this.at === 'rig' }
  private turn(sell: boolean) { if (sell === this.selling) return; this.selling = sell; this.sel = 0; this.sure = ''; this.e.sfx.play('lock'); this.draw(); this.el.scrollTop = 0 }
  private can(r: Row) { const t = this.e.till(); return r.sell || (!r.done && t.soul >= r.soul) }
  private head() { const t = this.e.till(), s = SIGNS[this.at!]; return `<header style="--a:${s.tint}"><b>${s.sign}</b><span class="soul"><em></em>${t.soul.toLocaleString('en-US')}</span>${this.at === 'smith' ? `<span>${this.gem}${t.crystal}</span>` : ''}<button data-x aria-label="ปิด">✕</button></header>` }
  private get gem() { return `<img src="${this.e.pics().crystal ?? ''}" alt="คริสตัลตีบวก">` }
  private draw() {
    if (this.at === 'smith') { this.drawForge(); return }
    const t = this.e.till(); this.rows = this.list(); this.sel = Math.max(0, Math.min(this.sel, this.rows.length - 1)); const top = this.el.scrollTop
    this.el.innerHTML = this.head() + (this.trades ? `<nav>${([['buy', 'ซื้อ'], ['sell', 'ขาย']] as const).map(([k, n]) => `<button data-m="${k}"${(k === 'sell') === this.selling ? ' class="on"' : ''}>${n}</button>`).join('')}</nav>` : '') + this.rows.map((r, i) => `<div class="row${i === this.sel ? ' sel' : ''}" data-i="${i}"><img src="${r.pic}" alt=""><div><b>${r.name}</b>${r.tag ? `<mark>${r.tag}</mark>` : ''}<small>${r.text}</small></div><button${this.can(r) ? '' : ' disabled'}>${r.sell && this.sure === r.id ? 'ยืนยันขาย' : r.done ?? `<span class="soul${!r.sell && t.soul < r.soul ? ' no' : ''}"><em></em>${r.sell ? '+' : ''}${r.soul}</span>`}</button></div>`).join('')
    this.el.scrollTop = top
  }
  private move(d: number) { if (!this.rows.length) return; this.sure = ''; this.sel = (this.sel + d + this.rows.length) % this.rows.length; this.draw(); this.el.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }) }
  private pay(i: number) { const r = this.rows[i]; if (!r) return
    if (r.sell) { if (this.sure !== r.id) { this.sure = r.id; this.e.sfx.play('lock'); this.draw(); return } this.sure = ''; this.e.sell(r.id, r.soul); this.e.sfx.play('holy', { vol: .8 }); this.draw(); return }
    if (!this.can(r)) { this.draw(); this.e.sfx.play('bump', { vol: .5 }); const b = this.el.querySelector(`[data-i="${i}"]`); b?.classList.add('nope'); return } this.e.buy(r.id, r.soul, 0); this.e.sfx.play('holy', { vol: .8 }); this.draw(); this.el.querySelector(`[data-i="${i}"]`)?.classList.add('got') }
  // ---------- ตีบวก: ซ้ายเป็นช่องใส่ของ ขวาเป็นของที่มี ----------
  /** ชิ้นที่วางในช่อง และตัวเลือกที่ชี้อยู่ */
  private put?: string; private focus = ''; private drag?: { id: string; x: number; y: number; ghost?: HTMLElement }; private dragged = false
  private cost(id: string) { const n = this.e.inv.plus[id] ?? 0; return n >= PLUS_MAX ? undefined : FORGE[n] }
  private icon(id: string) { const p = this.e.inv.plus[id]; return `<div class="it" style="--a:#${itemOf(id).accent.toString(16).padStart(6, '0')}"><img src="${this.e.pics()[kindOf(id)] ?? ''}" alt="${this.e.inv.nameOf(id)}" draggable="false">${p ? `<b>+${p}</b>` : ''}</div>` }
  /** ค่าที่จะเปลี่ยน: ก่อน → หลัง */
  private gains(id: string) {
    const { inv } = this.e, n = inv.plus[id] ?? 0, a = inv.bonusOf(id), b = n < PLUS_MAX ? inv.bonusOf(id, n + 1) : a, w = itemOf(id).weapon, row = (name: string, x: string, y: string) => `<dt>${name}</dt><dd>${x}${x === y ? '' : `<i>→</i><b>${y}</b>`}</dd>`, dmg = (k: number) => w!.combo.map(c => Math.round(c.dmg * (1 + k))).join(' · ')
    return (w ? row('ดาเมจฟัน', dmg(a.atk ?? 0), dmg(b.atk ?? 0)) : '') + BONUS.filter(x => (a[x.key] || b[x.key]) && !(w && x.key === 'atk')).map(x => row(x.name, a[x.key] ? x.fmt(a[x.key]!) : '0', x.fmt(b[x.key]!))).join('')
  }
  private drawForge() {
    const { inv } = this.e, t = this.e.till(), id = this.put, c = id && this.cost(id), n = id ? inv.plus[id] ?? 0 : 0, top = this.el.querySelector('.own')?.scrollTop ?? 0, cell = (i: string | null | undefined) => i ? `<div class="cell${i === id ? ' in' : ''}" data-f="${i}">${this.icon(i)}</div>` : '<div class="cell"></div>'
    this.el.innerHTML = this.head() + `<div class="two"><div class="anvil"><div class="cell put${id ? '' : ' none'}" data-f="put">${id ? this.icon(id) : '<svg viewBox="0 0 32 32"><path d="M16 6v20M6 16h20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>'}</div>`
      + (id ? `<h3>${itemOf(id).name}<em>${c ? `+${n} → +${n + 1}` : `+${n}`}</em></h3><dl>${this.gains(id)}</dl>` + (c ? `<div class="cost"><span class="${t.crystal < c[0] ? 'no' : ''}">${this.gem}${c[0]}</span><span class="soul${t.soul < c[1] ? ' no' : ''}"><em></em>${c[1]}</span></div><button data-f="up"${t.crystal >= c[0] && t.soul >= c[1] ? '' : ' disabled'}>ตีบวก</button>` : '<button disabled>สูงสุดแล้ว</button>') : '')
      + `</div><div class="own"><h3>สวมอยู่</h3><div class="grid">${SLOTS.filter(s => s.key !== 'charm').map(s => cell(inv.worn[s.key])).join('')}</div><h3>กระเป๋า</h3><div class="grid">${inv.bag.filter(i => !i || itemOf(i).slot !== 'charm').map(cell).join('')}</div></div></div>`
    this.el.querySelector('.own')!.scrollTop = top; this.mark()
  }
  private mark() { for (const e of this.el.querySelectorAll<HTMLElement>('[data-f]')) e.classList.toggle('sel', !finger.on && e.dataset.f === this.focus) }
  /** ยืนยันสิ่งที่ชี้อยู่: ของ = วางในช่อง · ช่อง = เอาออก · ปุ่ม = ตีบวก */
  private hit() {
    if (this.at !== 'smith') { this.pay(this.sel); return } const f = this.focus; if (!f) return
    if (f === 'put') { if (this.put) { this.put = undefined; this.e.sfx.play('lock'); this.drawForge() } return }
    if (f !== 'up') { this.place(f); return }
    const id = this.put, c = id && this.cost(id), t = this.e.till(); if (!id || !c) return; if (t.crystal < c[0] || t.soul < c[1]) { this.e.sfx.play('bump', { vol: .5 }); return }
    this.e.buy(id, c[1], c[0]); this.e.sfx.play('crown', { vol: .8 }); this.drawForge(); this.el.querySelector('.put')?.classList.add('got')
  }
  private place(id: string) { this.put = id; this.focus = this.cost(id) ? 'up' : id; this.e.sfx.play('lock'); this.drawForge() }
  /** เลื่อนตัวเลือกไปชิ้นที่ใกล้สุดในทิศที่กด */
  private step(x: number, y: number) {
    const l = [...this.el.querySelectorAll<HTMLElement>('[data-f]:not(:disabled)')], a = l.find(e => e.dataset.f === this.focus); let best = a ? undefined : l.find(e => !['put', 'up'].includes(e.dataset.f!)), d = 1e9
    if (a) { const c = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, [ax, ay] = c(a); for (const e of l) { const [ex, ey] = c(e), f = (ex - ax) * x + (ey - ay) * y, q = f + Math.abs((ex - ax) * y + (ey - ay) * x) * 2; if (f > 6 && q < d) { d = q; best = e } } }
    if (best) { this.focus = best.dataset.f!; this.mark(); best.scrollIntoView({ block: 'nearest' }) }
  }
  /** เมาส์ลากของไปวางในช่องได้ */
  private bindDrag() {
    this.el.addEventListener('pointerdown', e => { this.dragged = false; const f = (e.target as Element).closest<HTMLElement>('.own [data-f]'); if (f && !e.button && e.pointerType === 'mouse') this.drag = { id: f.dataset.f!, x: e.clientX, y: e.clientY } })
    addEventListener('pointermove', e => {
      const d = this.drag; if (!d) return; if (!d.ghost) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; this.dragged = true; d.ghost = document.createElement('div'); d.ghost.className = 'ghost'; d.ghost.innerHTML = this.icon(d.id); document.body.append(d.ghost) }
      d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`; this.el.querySelector('.put')?.classList.toggle('over', !!document.elementFromPoint(e.clientX, e.clientY)?.closest('.anvil'))
    })
    addEventListener('pointerup', e => { const d = this.drag; this.drag = undefined; if (!d?.ghost) return; d.ghost.remove(); if (document.elementFromPoint(e.clientX, e.clientY)?.closest('.anvil')) this.place(d.id); else this.el.querySelector('.put')?.classList.remove('over') })
    addEventListener('pointercancel', () => { this.drag?.ghost?.remove(); this.drag = undefined })
  }
  /** จอย */
  tick() {
    if (!this.at || finger.on) return; const p = navigator.getGamepads?.().find(g => g?.connected && g.mapping === 'standard'); if (!p) return
    const b = p.buttons.map(x => x.pressed), edge = (i: number) => b[i] && !this.pad[i], ax = Math.abs(p.axes[1]) > .6 ? Math.sign(p.axes[1]) : Math.abs(p.axes[0]) > .6 ? Math.sign(p.axes[0]) * 2 : 0, turn = ax !== this.axis ? ax : 0; this.axis = ax; const d = edge(13) || turn === 1 ? 1 : edge(12) || turn === -1 ? -1 : 0, side = edge(15) || turn === 2 ? 1 : edge(14) || turn === -2 ? -1 : 0, ok = edge(0), no = edge(1); this.pad = b
    if (this.at === 'smith' && (d || side)) this.step(side, d); else if (side && this.trades) this.turn(side > 0); else if (d) this.move(d); else if (ok) this.hit(); else if (no) this.close()
  }
}
