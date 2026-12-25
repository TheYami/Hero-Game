// แถบเลือด สตามินา ยา แถบบอส ป้ายข้อความ จอมืด และเป้าล็อก
import type * as THREE from 'three'
import type { Player, Tool } from './player.ts'
import { derive, GROWTH, LEVEL_MAX, needOf, SHEET, spentOf, STAT_MAX, type Build, type Power, type StatKey } from './growth.ts'
import type { FoeBar } from './horde.ts'
import { ARMORY, BONUS, itemOf, kindOf, SET_FX, SLOTS, WARDROBE, type Inventory, type Place, type SetId, type Slot } from './gear.ts'
import type { Outfit } from './outfit.ts'
import { finger, press } from './input.ts'
import { SKILL_SVG, type SkillKey, type Weapon } from './weapons.ts'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
interface BossView { hp: number; maxHp: number; rage: number }
/** ชิ้นส่วนกุญแจ: เสี้ยวหนึ่งของมงกุฎกับอัญมณี */
export const KEY_SVG = '<svg viewBox="0 0 32 32"><path d="M5 27 7 11l6 5 3-11 3 11 6-5 2 16z" fill="#ffc84a" stroke="#7a4a10" stroke-width="1.500" stroke-linejoin="round"/><path d="M16 14l5 6-5 6-5-6z" fill="currentColor" stroke="#fff" stroke-opacity=".7" stroke-width="1.200"/></svg>'

const TOOLS: [Tool, string][] = [['bomb', '2'], ['brew', '3'], ['stone', '4']]
export class Hud {
  private hp = $('#hp i'); private hpLag = $('#hp b'); private st = $('#st i'); private stLag = $('#st b'); private sLag = 1; private mp = $('#mp i'); private mpLag = $('#mp b'); private mLag = 1; private flask = $('#flask span')
  private slow = $('#slow'); private bossBox = $('#boss'); private bossHp = $('#boss i'); private bossLag = $('#boss b')
  private promptEl = $('#prompt'); private bannerEl = $('#banner'); private fadeEl = $('#fade'); private ret = $('#reticle')
  private wide = ''; private lag = 1; private bLag = 1; private promptKey = ''
  private skills = $('#skills'); private gearEl = $('#gear'); private skillWeapon = ''; private wasReady: Record<string, boolean> = {}
  constructor(bossName: string) { $('#boss span').textContent = bossName; this.bindBag() }
  update(dt: number, h: Player, boss: BossView | null, purse = false) {
    this.purse(dt, purse); const wide = `${h.max.hp}/${h.max.st}/${h.max.mp}`; if (wide !== this.wide) { this.wide = wide; $('#hp').style.width = `${Math.min(100, 62 + (h.max.hp - 100) * .22)}%`; $('#st').style.width = `${Math.min(100, 52 + (h.max.st - 100) * .3)}%`; $('#mp').style.width = `${Math.min(100, 52 + (h.max.mp - 100) * .3)}%` }
    const mb = $('#mp'), mp = h.mp / h.max.mp, ch = h.chanting, cast = $('#cast'); mb.classList.toggle('on', !!h.weapon.magic); mb.classList.toggle('deny', h.dry > 0); this.mLag = mp < this.mLag ? Math.max(mp, this.mLag - dt * .5) : mp; this.mp.style.width = `${mp * 100}%`; this.mpLag.style.width = `${this.mLag * 100}%`
    cast.classList.toggle('on', ch !== null); if (ch !== null) { (cast.lastElementChild as HTMLElement).style.setProperty('--p', `${ch * 100}%`); cast.firstElementChild!.textContent = h.weapon.skills[h.chantK].name }
    const hp = h.hp / h.max.hp; this.lag = hp < this.lag ? Math.max(hp, this.lag - dt * .35) : hp
    this.hp.style.width = `${hp * 100}%`; this.hpLag.style.width = `${this.lag * 100}%`; const st = h.st / h.max.st; this.sLag = st < this.sLag ? Math.max(st, this.sLag - dt * .5) : st; this.st.style.width = `${st * 100}%`; this.stLag.style.width = `${this.sLag * 100}%`; const bar = $('#st'); bar.classList.toggle('tired', h.tired); bar.classList.toggle('deny', h.denied > 0); this.skills.classList.toggle('tired', h.tired)
    this.flask.textContent = String(h.flasks); this.slow.classList.toggle('on', h.slow > 0)
    this.bossBox.classList.toggle('on', !!boss); this.bossBox.classList.toggle('rage', !!boss && boss.rage > .5)
    this.skillBar(h)
    if (boss) { const b = boss.hp / boss.maxHp; this.bLag = b < this.bLag ? Math.max(b, this.bLag - dt * .25) : b; this.bossHp.style.width = `${b * 100}%`; this.bossLag.style.width = `${this.bLag * 100}%` }
  }
  private toolKey = ''
  /** ของใช้: โชว์เฉพาะที่มี · left = เวลาที่ยาพลังยังเหลือ 0..1 */
  tools(kit: Record<Tool, number>, left: number, vials = -1) {
    const e = $('#items'), k = TOOLS.map(([t]) => kit[t]).join() + (left > 0) + vials; if (k !== this.toolKey) { this.toolKey = k; e.innerHTML = TOOLS.filter(([t]) => kit[t] > 0 || (t === 'brew' && left > 0)).map(([t, n]) => `<div class="im" data-act="${t}"><img src="${this.pics[t] ?? ''}" alt="" draggable="false"><b>${kit[t]}</b><kbd>${n}</kbd></div>`).join('') + (vials < 0 ? '' : `<div class="im${vials ? '' : ' none'}" data-act="mana"><img src="${this.pics.mana ?? ''}" alt="" draggable="false"><b>${vials}</b><kbd>5</kbd></div>`) }
    if (left > 0) e.querySelector<HTMLElement>('[data-act=brew]')?.style.setProperty('--p', String(left))
  }
  /** แถบสกิล: ไอคอนตามอาวุธ คูลดาวน์เป็นเงาหมุนพร้อมตัวเลข */
  private skillBar(h: Player) {
    const keys: SkillKey[] = ['q', 'e', 'r']
    if (this.skillWeapon !== h.weapon.id) {
      this.skillWeapon = h.weapon.id
      this.skills.innerHTML = keys.map(k => `<div class="sk" data-k="${k}">${SKILL_SVG[h.weapon.skills[k].icon]}<i></i><span></span><kbd>${k.toUpperCase()}</kbd>${h.weapon.skills[k].mp ? `<u>${h.weapon.skills[k].mp}</u>` : ''}</div>`).join('')
    }
    for (const k of keys) {
      const el = this.skills.querySelector<HTMLElement>(`[data-k="${k}"]`)!, left = h.cd[k], max = h.cdOf(k), ready = left <= 0
      el.style.setProperty('--p', String(ready ? 0 : left / max)); el.querySelector('span')!.textContent = ready ? '' : String(Math.ceil(left))
      el.classList.toggle('wait', !ready); el.classList.toggle('dry', h.mp < (h.weapon.skills[k].mp ?? 0)); el.classList.toggle('on', h.activeSkill === k)
      if (ready && this.wasReady[k] === false) { el.classList.remove('ready'); void el.offsetWidth; el.classList.add('ready') }
      this.wasReady[k] = ready
    }
  }
  /** หน้าต่างตอนนั่งพักที่กองไฟ: อัพเลเวล กับ อุปกรณ์ */
  gear(h: Player | null) {
    this.skills.style.opacity = $('#items').style.opacity = h ? '0' : ''
    if (!h) { this.gearEl.classList.remove('on'); this.plan = {}; this.endDrag(); this.showTip(null); return }
    this.hero = h
    this.gearEl.innerHTML = `<div class="tabs"><button data-t="level" class="${this.tab === 'level' ? 'on' : ''}">สเตตัส${this.points ? `<mark>${this.points}</mark>` : ''}</button><button data-t="gear" class="${this.tab === 'gear' ? 'on' : ''}">อุปกรณ์</button>${finger.on ? '<button data-x aria-label="ลุกขึ้น">✕</button>' : ''}</div>` + (this.tab === 'level' ? this.levelTab(h) : this.gearTab(h))
    const each = (sel: string, f: (b: HTMLButtonElement) => void) => { for (const b of this.gearEl.querySelectorAll<HTMLButtonElement>(sel)) b.onclick = () => { f(b); this.gear(h) } }
    each('[data-t]', b => { this.tab = b.dataset.t as 'level' | 'gear' })
    for (const b of this.gearEl.querySelectorAll<HTMLButtonElement>('[data-x]')) b.onclick = () => press('jump')
    each('[data-up]', b => { const k = b.dataset.up as StatKey; this.plan[k] = (this.plan[k] ?? 0) + 1 })
    each('[data-dn]', b => { const k = b.dataset.dn as StatKey; this.plan[k] = Math.max(0, (this.plan[k] ?? 0) - 1) })
    each('[data-add]', b => { const [k, n] = b.dataset.add!.split(':'); this.put(k as StatKey, (this.build[k as StatKey] ?? 0) + +n) })
    each('.wipe', () => this.onSet!({}))
    for (const i of this.gearEl.querySelectorAll<HTMLInputElement>('.gr input')) { i.onfocus = () => i.select(); i.onchange = () => { this.put(i.dataset.k as StatKey, +i.value); setTimeout(() => this.gear(h)) } }
    each('.ok', () => { const p = this.plan; this.plan = {}; if (spentOf(p)) this.onSpend(p) })
    this.gearEl.classList.add('on')
  }
  /** แต้มที่เลือกไว้แต่ยังไม่ยืนยัน */
  private plan: Build = {}; private tab: 'level' | 'gear' = 'level'
  /** ห้องทดสอบ: ตั้งสเตตัสเท่าไรก็ได้ มีผลทันที */
  onSet?: (b: Build) => void
  private put(k: StatKey, n: number) { this.onSet!({ ...this.build, [k]: Math.max(0, Math.min(9999, Math.round(n) || 0)) }) }
  /** ตารางค่าพลังแบบ ค่าเดิม + ที่เพิ่มมา · then = ค่าหลังยืนยันแต้มที่เลือกไว้ */
  private sheet(now: Power, then = now, more = '') {
    const zero = derive({}); return `<dl class="sheet">${SHEET.map(([n, f]) => { const b = f(zero), v = f(then); return `<dt>${n}</dt><dd${v !== f(now) ? ' class="new"' : ''}>${b}<i>+ ${v - b}</i></dd>` }).join('')}${more}</dl>`
  }
  private swings(p: Power, w: Weapon) { const k = w.magic ? p.mag : p.atk; return `<dt>ดาเมจฟัน</dt><dd class="wide">${w.combo.map(c => Math.round(c.dmg * k)).join(' · ')}</dd>` }
  private freeTab(h: Player) {
    return `${GROWTH.map(g => `<div class="gr free" style="--c:${g.color}"><b>${g.name}</b><em>${g.gives}</em>
        ${[-10, -1].map(n => `<button data-add="${g.key}:${n}">−${-n}</button>`).join('')}<input type="number" min="0" max="9999" data-k="${g.key}" aria-label="${g.name}" value="${this.build[g.key] ?? 0}">${[1, 10, 100].map(n => `<button data-add="${g.key}:${n}">+${n}</button>`).join('')}</div>`).join('')}
      <button class="wipe"${spentOf(this.build) ? '' : ' disabled'}>ล้างเป็น 0</button>${this.sheet(h.max, h.max, this.swings(h.max, h.weapon))}`
  }
  private levelTab(h: Player) {
    if (this.onSet) return this.freeTab(h)
    const n = spentOf(this.plan), left = this.points - n, next = needOf(this.level), top = this.level >= LEVEL_MAX, sum: Build = {}
    for (const g of GROWTH) sum[g.key] = (this.build[g.key] ?? 0) + (this.plan[g.key] ?? 0)
    const gear = this.inv.bonus(), now = derive(this.build, gear), then = derive(sum, gear)
    return `<div class="lv"><div><small>เลเวล</small><b>${this.level}</b></div><div class="xp"><small>EXP</small><b>${top ? 'สูงสุด' : `${this.exp} / ${next}`}</b><i style="--p:${top ? 100 : this.exp / next * 100}%"></i></div><div class="${left ? 'pts' : ''}"><small>แต้มเหลือ</small><b>${left}</b></div></div>
      <div class="ro"><div>${GROWTH.map(g => { const v = sum[g.key]!, add = this.plan[g.key] ?? 0; return `<div class="gr" style="--c:${g.color}"><b>${g.name}</b><em>${g.gives}</em>
        <button data-dn="${g.key}" aria-label="ลด${g.name}"${add ? '' : ' disabled'}>−</button><strong class="${add ? 'up' : ''}">${v}</strong><button data-up="${g.key}" aria-label="เพิ่ม${g.name}"${left > 0 && v < STAT_MAX ? '' : ' disabled'}>+</button></div>` }).join('')}</div>${this.sheet(now, then, this.swings(then, h.weapon))}</div>
      <button class="ok"${n ? '' : ' disabled'}>ยืนยัน</button>`
  }
  // ---------- ช่องสวมใส่และกระเป๋า ----------
  inv!: Inventory; /** รูปไอคอนของแต่ละชิ้น */ pics: Record<string, string> = {}
  /** เปิดแท็บอุปกรณ์อยู่ (กล้องอ้อมมาดูตัว) */
  get dressing() { return this.gearEl.classList.contains('on') && this.tab === 'gear' }
  private hero?: Player; private tip = $('#tip'); private drag?: { from: Place; id: string; x: number; y: number; ghost?: HTMLElement; over?: HTMLElement }
  private pic(id: string) { return this.pics[kindOf(id)] ?? '' }
  private icon(id: string) { const i = itemOf(id); return `<div class="it" data-id="${id}" style="--a:#${i.accent.toString(16).padStart(6, '0')}"><img src="${this.pic(id)}" alt="${i.name}" draggable="false">${this.inv.plus[id] ? `<b>+${this.inv.plus[id]}</b>` : ''}</div>` }
  /** แถบผลครบชุด: จุดบอกจำนวนชิ้น ผลปกติ และผลเมื่อถืออาวุธคู่ชุด */
  private setBox(set: SetId) {
    const f = SET_FX[set], n = this.inv.worns(set), p = this.inv.perk, on = p?.id === set, o = WARDROBE[set]
    return `<div class="set${on ? ' on' : ''}" style="--s:#${o.accent.toString(16).padStart(6, '0')}"><b>${o.name} · ${f.name}</b><span>${[0, 1, 2].map(i => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span><p${on && !p!.lv ? ' class="lit"' : ''}>${f.text(f.v[0])}</p><small${on && p!.lv ? ' class="lit"' : ''}>คู่กับ${ARMORY[f.arm].name}: <u>${f.v[0]} → ${f.v[1]}</u></small></div>`
  }
  private setNow() { const s = (Object.keys(WARDROBE) as SetId[]).map(id => [id, this.inv.worns(id)] as const).sort((a, b) => b[1] - a[1])[0]; return s[1] > 1 ? this.setBox(s[0]) : '' }
  private gearTab(h: Player) {
    return `<div class="kit"><div class="doll" style="--n:${this.inv.slots.length}">${this.inv.slots.map(s => { const id = this.inv.worn[s.key]; return `<div class="slot" data-slot="${s.key}"><small>${s.name}</small><div class="cell">${id ? this.icon(id) : ''}</div></div>` }).join('')}</div>${this.setNow()}
      ${this.sheet(h.max, h.max, this.swings(h.max, h.weapon))}
      <h3>กระเป๋า</h3><div class="bag">${this.inv.bag.map((id, i) => `<div class="cell" data-cell="${i}">${id ? this.icon(id) : ''}</div>`).join('')}</div></div>`
  }
  private placeOf(e: Element | null): { p: Place; el: HTMLElement } | null {
    const el = e?.closest<HTMLElement>('[data-slot],[data-cell]'); if (!el || !this.gearEl.contains(el)) return null
    return { el, p: el.dataset.slot ? { slot: el.dataset.slot as Slot } : { cell: +el.dataset.cell! } }
  }
  private fits(from: Place, id: string, to: Place) { return 'slot' in to ? 'cell' in from && itemOf(id).slot === to.slot : true }
  private bindBag() {
    const g = this.gearEl
    g.addEventListener('pointerdown', e => { const q = this.placeOf(e.target as Element), id = q && this.inv.at(q.p); if (e.button || !q || !id) return; e.preventDefault(); this.drag = { from: q.p, id, x: e.clientX, y: e.clientY } })
    addEventListener('pointermove', e => {
      const d = this.drag; if (!d) { if (e.pointerType !== 'mouse') return; const q = g.classList.contains('on') ? this.placeOf(e.target as Element) : null; this.showTip(q && this.inv.at(q.p), q?.p, q?.el); return }
      if (!d.ghost) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < (e.pointerType === 'mouse' ? 5 : 10)) return
        const src = this.placeOf(document.elementFromPoint(d.x, d.y))?.el; d.ghost = document.createElement('div'); d.ghost.className = 'ghost'; d.ghost.innerHTML = this.icon(d.id); document.body.append(d.ghost); src?.querySelector('.it')?.classList.add('gone'); this.showTip(null)
        for (const c of g.querySelectorAll<HTMLElement>('[data-slot]')) c.classList.toggle('can', 'cell' in d.from && c.dataset.slot === itemOf(d.id).slot)
      }
      d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`
      const q = this.placeOf(document.elementFromPoint(e.clientX, e.clientY)), over = q && this.fits(d.from, d.id, q.p) ? q.el : undefined
      if (over !== d.over) { d.over?.classList.remove('over'); over?.classList.add('over'); d.over = over }
    })
    addEventListener('pointerup', e => {
      const d = this.drag; if (!d) return; this.endDrag(); if (!d.ghost) { if (e.pointerType !== 'mouse') { const q = this.placeOf(e.target as Element); if (q) this.showTip(d.id, q.p, q.el, true) } return }
      const q = this.placeOf(document.elementFromPoint(e.clientX, e.clientY)), ok = q && this.inv.move(d.from, q.p); this.redraw(); if (!ok && q) this.nope('slot' in d.from ? d.from.slot : itemOf(d.id).slot)
    })
    addEventListener('pointercancel', () => { if (this.drag) { this.endDrag(); this.redraw() } })
    const quick = (e: MouseEvent) => { const q = this.placeOf(e.target as Element); if (!q || !this.inv.at(q.p)) return; const ok = this.inv.quick(q.p); this.redraw(); if (!ok && 'slot' in q.p) this.nope(q.p.slot) }
    g.addEventListener('dblclick', quick); g.addEventListener('contextmenu', e => { e.preventDefault(); if (!finger.on) quick(e) })
    // นิ้ว: แตะของ = การ์ดพร้อมปุ่มสวม แตะที่ว่าง = ปิดการ์ด
    addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !(e.target as Element).closest?.('#tip, .it')) this.showTip(null) })
    this.tip.addEventListener('click', e => { const p = this.tipAt; if (!p || !(e.target as Element).closest('button')) return; const ok = this.inv.quick(p); this.redraw(); if (!ok && 'slot' in p) this.nope(p.slot) })
  }
  private redraw() { this.showTip(null); if (this.hero && this.gearEl.classList.contains('on')) this.gear(this.hero) }
  private endDrag() { this.drag?.ghost?.remove(); this.drag = undefined }
  /** วางไม่ได้: ช่องสั่น */
  private nope(s: Slot) { this.gearEl.querySelector(`[data-slot="${s}"]`)?.classList.add('nope') }
  /** การ์ดค่าพลังของชิ้นที่ชี้อยู่ เทียบกับชิ้นที่สวม */
  private tipKey = ''
  private tipAt?: Place
  private showTip(id: string | null, at?: Place, el?: HTMLElement, tap = false) {
    const key = id && at ? id + JSON.stringify(at) : ''; if (key === this.tipKey) return; this.tipKey = key; this.tipAt = at; const t = this.tip; t.classList.toggle('on', !!key); if (!id || !at || !el) return
    const it = itemOf(id), worn = 'slot' in at, curId = worn ? null : this.inv.worn[it.slot], cur = curId ? itemOf(curId) : null, h = this.hero!, dif = (v: number, s: string) => worn || Math.abs(v) < 1e-6 ? '' : `<i class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '▲' : '▼'}${s}</i>`
    const own = this.inv.bonusOf(id), had = curId ? this.inv.bonusOf(curId) : {}; let rows = ''
    if (it.weapon) {
      const w = it.weapon, c = cur?.weapon, base = (id: string, k: 'atk' | 'mag') => h.max[k] - (this.inv.bonusOf(this.inv.worn.weapon!)[k] ?? 0) + (this.inv.bonusOf(id)[k] ?? 0), path = (x: Weapon) => x.magic ? 'mag' as const : 'atk' as const, atk = base(id, path(w)), sum = (x: Weapon, id: string) => Math.round(x.combo.reduce((s, q) => s + q.dmg, 0) * base(id, path(x)) / x.combo.length), row = (n: string, v: string | number, d: number) => `<dt>${n}</dt><dd>${v}${c ? dif(d, `${+Math.abs(d).toFixed(1)}`) : ''}</dd>`
      rows = row('ดาเมจเฉลี่ย', sum(w, id), c ? sum(w, id) - sum(c, curId!) : 0) + `<dt>คอมโบ</dt><dd>${w.combo.map(q => Math.round(q.dmg * atk)).join(' · ')}</dd>` + row('ระยะ', w.reach, c ? w.reach - c.reach : 0) + `<dt>สตามินาต่อฟัน</dt><dd>${w.stAttack}</dd>`
      rows = `<dl>${rows}</dl>` + (['q', 'e', 'r'] as SkillKey[]).map(k => { const s = w.skills[k]; return `<div class="skl${s.mp ? ' mag' : ''}"><kbd>${finger.on ? SKILL_SVG[s.icon] : k.toUpperCase()}</kbd><b>${s.name}</b><em>${s.mp ? `มานา ${s.mp} · ` : ''}${s.chant ? `ร่าย ${+(s.chant / h.max.chant).toFixed(1)} วิ · ` : ''}${s.mp ? 'คูลดาวน์ ' : ''}${+(s.cd * h.max.cool).toFixed(1)} วิ</em><small>${s.text}</small></div>` }).join('')
    } else rows = `<dl>${BONUS.filter(b => own[b.key] || had[b.key]).map(b => { const v = own[b.key] ?? 0, d = v - (had[b.key] ?? 0); return `<dt>${b.name}</dt><dd>${v ? b.fmt(v) : '–'}${dif(d, b.fmt(Math.abs(d)).slice(1))}</dd>` }).join('')}</dl>`
    t.style.setProperty('--a', '#' + it.accent.toString(16).padStart(6, '0')); t.innerHTML = `<header><img src="${this.pic(id)}" alt=""><div><small>${it.weapon ? it.weapon.magic ? 'อาวุธสายเวทย์' : 'อาวุธสายกายภาพ' : SLOTS.find(s => s.key === it.slot)!.name}${worn ? ' · สวมอยู่' : ''}</small><b>${this.inv.nameOf(id)}</b></div></header>${rows}${it.set ? this.setBox(it.set) : ''}${tap && !(worn && it.weapon) ? `<button>${worn ? 'ถอด' : 'สวมใส่'}</button>` : ''}`
    const r = el.getBoundingClientRect(), g = this.gearEl.getBoundingClientRect(); t.style.right = `${innerWidth - g.left + 12}px`; t.style.top = `${Math.max(12, Math.min(innerHeight - t.offsetHeight - 12, r.top - 20))}px`
  }
  // ---------- EXP และเลเวล ----------
  /** เลเวล EXP แต้มที่ยังไม่ใช้ (main.ts เป็นคนใส่) และการกดยืนยันใช้แต้ม */
  build: Build = {}; level = 1; exp = 0; points = 0; onSpend: (add: Build) => void = () => {}
  /** ป้ายเลเวลอัพกลางจอ */
  levelUp(points: number) { const e = $('#levelup'); e.innerHTML = `<b>เลเวลอัพ</b><span>Lv ${this.level}</span><em>+${points} แต้ม</em>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on') }
  private shown = 0; private cinder = $('#ember'); private gainT = 0; private gained = 0
  gain(n: number) { this.gained = (this.gainT > 0 ? this.gained : 0) + n; this.gainT = 1.8; const e = this.cinder.querySelector('u')!; e.textContent = `+${this.gained} EXP`; this.cinder.classList.remove('pop'); void this.cinder.offsetWidth; this.cinder.classList.add('pop') }
  // ---------- soul ----------
  soul = 0; private souls = -1; private soulT = 0; private reaped = 0; private rising: { e: HTMLElement; at: THREE.Vector3; t: number }[] = []
  /** ได้ soul: ตัวเลขลอยขึ้นตรงที่ศัตรูล้ม และยอดรวมบนแถบ */
  reap(n: number, at: THREE.Vector3) {
    this.reaped = (this.soulT > 0 ? this.reaped : 0) + n; this.soulT = 1.8; $('#soul u').textContent = `+${this.reaped}`
    const e = document.createElement('div'); e.className = 'reap'; e.innerHTML = `<em></em>${n}`; e.style.opacity = '0'; $('#foes').append(e); this.rising.push({ e, at: at.clone().setY(at.y + 1.4), t: 0 })
  }
  floats(dt: number, cam: THREE.Camera) {
    for (const f of [...this.rising]) {
      f.t += dt; if (f.t > 1.3) { f.e.remove(); this.rising.splice(this.rising.indexOf(f), 1); continue }
      const v = f.at.clone().setY(f.at.y + f.t * .9).project(cam); f.e.style.cssText = `transform:translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px) translate(-50%,-50%);opacity:${v.z > 1 ? 0 : Math.min(1, f.t * 8, (1.3 - f.t) * 2.5)}`
    }
  }
  private purse(dt: number, on: boolean) {
    const s = $('#soul'); s.classList.toggle('off', !on); this.soulT -= dt; s.classList.toggle('gain', this.soulT > 0)
    if (this.souls !== this.soul) { this.souls = this.souls < 0 || this.souls > this.soul ? this.soul : Math.min(this.soul, this.souls + Math.max(1, Math.ceil((this.soul - this.souls) * 8 * dt))); s.querySelector('b')!.textContent = this.souls.toLocaleString('en-US') }
    this.cinder.classList.toggle('off', !on); this.gainT -= dt; this.cinder.classList.toggle('gain', this.gainT > 0)
    // แถบวิ่งไปข้างหน้าเสมอ: เลเวลอัพแล้ววิ่งจนเต็มก่อนเริ่มเลเวลใหม่
    const want = this.level + (this.level >= LEVEL_MAX ? 0 : this.exp / needOf(this.level)), d = want - this.shown; this.shown = d < 0 || d > 3 ? want : this.shown + Math.min(d, Math.max(d * 6, .25) * dt)
    this.cinder.querySelector<HTMLElement>('i')!.style.setProperty('--p', `${this.level >= LEVEL_MAX ? 100 : (this.shown % 1) * 100}%`)
    const l = this.cinder.querySelector('b')!, lv = `Lv ${this.level}`, m = this.cinder.querySelector('mark')!, pt = this.points ? `${this.points} แต้ม` : ''; if (l.textContent !== lv) l.textContent = lv; if (m.textContent !== pt) m.textContent = pt
  }
  // ---------- แถบเลือดเหนือหัวปีศาจ ----------
  private bars: HTMLElement[] = []
  foes(list: FoeBar[], cam: THREE.Camera) {
    let n = 0
    for (const f of list) {
      const v = f.at.project(cam); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue
      let e = this.bars[n]; if (!e) { e = document.createElement('div'); e.className = 'foe'; e.innerHTML = '<i></i><span></span>'; $('#foes').append(e); this.bars.push(e) } n++
      e.style.cssText = `transform:translate(${(v.x * .5 + .5) * innerWidth}px,${(-v.y * .5 + .5) * innerHeight}px) translate(-50%,-100%);opacity:${f.fade};width:${f.big ? 110 : 64}px`; (e.firstChild as HTMLElement).style.setProperty('--p', `${f.hp * 100}%`); e.lastChild!.textContent = f.dmg ? String(f.dmg) : ''
    }
    for (let i = n; i < this.bars.length; i++) this.bars[i].style.opacity = '0'
  }
  /** การ์ดได้ชุดใหม่ */
  loot(o: Outfit) { this.got('ได้ชุดใหม่', o.name, ['helm', 'armor', 'cape'].map(s => `<img src="${this.pics[`${o.id}.${s}`] ?? ''}" alt="">`).join('')) }
  /** การ์ดได้ของ: ป้ายเล็ก ชื่อ และรูป (HTML) */
  got(kind: string, name: string, art: string) { const el = $('#loot'); el.innerHTML = `${art}<div><small>${kind}</small><b>${name}</b></div>`; el.classList.add('on'); clearTimeout(this.lootT); this.lootT = window.setTimeout(() => el.classList.remove('on'), 4200) }
  private lootT = 0; private keysNow = ''
  /** ชิ้นส่วนกุญแจราชาสไลม์ที่มีแล้ว (null = ซ่อน) */
  keys(have: string[] | null) { const k = have ? 'on' + have.join() : ''; if (k === this.keysNow) return; const more = k.length > this.keysNow.length && this.keysNow !== ''; this.keysNow = k; const e = $('#keys'); e.classList.toggle('on', !!have); if (have) e.innerHTML = ['fire', 'ice', 'shock'].map(x => `<i class="${x}${have.includes(x) ? ' have' : ''}">${KEY_SVG}</i>`).join(''); if (more) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop') } }
  prompt(key: string, html: string) { if (key === this.promptKey) return; this.promptKey = key; if (key) this.promptEl.innerHTML = html; this.promptEl.classList.toggle('on', !!key) }
  banner(text: string, kind: '' | 'dead' | 'win') {
    this.bannerEl.textContent = text; this.bannerEl.className = kind ? `on ${kind}` : ''
    if (kind === 'win') setTimeout(() => { if (this.bannerEl.textContent === text) this.bannerEl.className = '' }, 4500)
  }
  /** ม่านสีของคัตซีน (now = ขึ้นทันทีไม่ไล่) */
  curtain(on: boolean, color = '#000', now = false) { const f = this.fadeEl; f.style.transition = now ? 'none' : ''; if (on) f.style.background = color; f.classList.toggle('on', on); if (now) void f.offsetWidth }
  bossName(n: string, tint = '') { if (this.bossHp.style.background !== tint) this.bossHp.style.background = tint; const s = $('#boss span'); if (s.textContent !== n) s.textContent = n }
  fade(on: boolean) { this.fadeEl.style.background = '#000'; this.fadeEl.style.transition = ''; this.fadeEl.classList.toggle('on', on); return new Promise<void>(r => setTimeout(r, 550)) }
  reticle(ndc: THREE.Vector3 | null) {
    const on = !!ndc && ndc.z < 1; this.ret.classList.toggle('on', on)
    if (on) this.ret.style.transform = `translate(${(ndc!.x * .5 + .5) * innerWidth}px, ${(-ndc!.y * .5 + .5) * innerHeight}px)`
  }
}
