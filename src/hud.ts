// แถบเลือด สตามินา ยา แถบบอส ป้ายข้อความ จอมืด และเป้าล็อก
import type * as THREE from 'three'
import { STATS, type Player } from './player.ts'
import { OUTFITS, outfitSvg, type Outfit, type OutfitId } from './outfit.ts'
import { SKILL_SVG, WEAPONS, type SkillKey, type Weapon, type WeaponId } from './weapons.ts'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
interface BossView { hp: number; maxHp: number; rage: number }

export class Hud {
  private hp = $('#hp i'); private hpLag = $('#hp b'); private st = $('#st i'); private flask = $('#flask span')
  private slow = $('#slow'); private bossBox = $('#boss'); private bossHp = $('#boss i'); private bossLag = $('#boss b')
  private promptEl = $('#prompt'); private bannerEl = $('#banner'); private fadeEl = $('#fade'); private ret = $('#reticle')
  private lag = 1; private bLag = 1; private promptKey = ''
  /** กดเลือกอาวุธในหน้าต่างอุปกรณ์ */
  onPickWeapon: (w: Weapon) => void = () => {}
  /** ชุดที่มี และการกดเลือกชุด */
  owned = new Set<string>(['wanderer']); onPickOutfit: (o: Outfit) => void = () => {}
  private skills = $('#skills'); private gearEl = $('#gear'); private skillWeapon = ''; private wasReady: Record<string, boolean> = {}
  constructor(bossName: string) { $('#boss span').textContent = bossName }
  update(dt: number, h: Player, boss: BossView | null) {
    const hp = h.hp / STATS.hp; this.lag = hp < this.lag ? Math.max(hp, this.lag - dt * .35) : hp
    this.hp.style.width = `${hp * 100}%`; this.hpLag.style.width = `${this.lag * 100}%`; this.st.style.width = `${Math.max(0, h.st) / STATS.st * 100}%`
    this.flask.textContent = String(h.flasks); this.slow.classList.toggle('on', h.slow > 0)
    this.bossBox.classList.toggle('on', !!boss); this.bossBox.classList.toggle('rage', !!boss && boss.rage > .5)
    this.skillBar(h)
    if (boss) { const b = boss.hp / boss.maxHp; this.bLag = b < this.bLag ? Math.max(b, this.bLag - dt * .25) : b; this.bossHp.style.width = `${b * 100}%`; this.bossLag.style.width = `${this.bLag * 100}%` }
  }
  /** แถบสกิล: ไอคอนตามอาวุธ คูลดาวน์เป็นเงาหมุนพร้อมตัวเลข */
  private skillBar(h: Player) {
    const keys: SkillKey[] = ['q', 'e', 'r']
    if (this.skillWeapon !== h.weapon.id) {
      this.skillWeapon = h.weapon.id
      this.skills.innerHTML = keys.map(k => `<div class="sk" data-k="${k}">${SKILL_SVG[h.weapon.skills[k].icon]}<i></i><span></span><kbd>${k.toUpperCase()}</kbd></div>`).join('')
    }
    for (const k of keys) {
      const el = this.skills.querySelector<HTMLElement>(`[data-k="${k}"]`)!, left = h.cd[k], max = h.weapon.skills[k].cd, ready = left <= 0
      el.style.setProperty('--p', String(ready ? 0 : left / max)); el.querySelector('span')!.textContent = ready ? '' : String(Math.ceil(left))
      el.classList.toggle('wait', !ready); el.classList.toggle('on', h.activeSkill === k)
      if (ready && this.wasReady[k] === false) { el.classList.remove('ready'); void el.offsetWidth; el.classList.add('ready') }
      this.wasReady[k] = ready
    }
  }
  /** หน้าต่างอุปกรณ์และสถานะ (เปิดตอนนั่งพักที่กองไฟ) */
  gear(h: Player | null) {
    this.skills.style.opacity = h ? '0' : ''
    if (!h) { this.gearEl.classList.remove('on'); return }
    const w = h.weapon, keys: SkillKey[] = ['q', 'e', 'r']
    this.gearEl.innerHTML = `<h2>อุปกรณ์</h2>
      <div class="wps">${Object.values(WEAPONS).map(x => `<button class="wp${x.id === w.id ? ' on' : ''}" data-w="${x.id}">${SKILL_SVG[x.icon]}<b>${x.name}</b></button>`).join('')}</div>
      <h3>ชุด · ${h.outfit.name}</h3>
      <div class="ofs">${Object.values(OUTFITS).map(o => this.owned.has(o.id) ? `<button class="of${o.id === h.outfit.id ? ' on' : ''}" data-o="${o.id}" aria-label="${o.name}">${outfitSvg(o)}</button>` : '<div class="of no">?</div>').join('')}</div>
      <h3>สกิล</h3>
      ${keys.map(k => { const s = w.skills[k]; return `<div class="skl"><kbd>${k.toUpperCase()}</kbd><b>${s.name}</b><em>คูลดาวน์ ${s.cd} วิ</em><small>${s.text}</small></div>` }).join('')}
      <h3>สถานะ</h3>
      <dl><dt>พลังชีวิต</dt><dd>${STATS.hp}</dd><dt>ความอึด</dt><dd>${STATS.st}</dd>
      <dt>ดาเมจฟัน ${w.combo.length} จังหวะ</dt><dd>${w.combo.map(c => c.dmg).join(' · ')}</dd>
      <dt>ระยะดาบ</dt><dd>${w.reach}</dd><dt>สตามินาต่อการฟัน</dt><dd>${w.stAttack}</dd>
      <dt>ยาฟื้นฟู</dt><dd>${STATS.flasks} ขวด (+${STATS.flaskHeal})</dd>
      <dt>กลิ้งหลบอมตะ</dt><dd>${STATS.rollInvuln} วิ</dd></dl>`
    for (const b of this.gearEl.querySelectorAll<HTMLButtonElement>('[data-w]')) b.onclick = () => { const x = WEAPONS[b.dataset.w as WeaponId]; if (x.id !== h.weapon.id) { this.onPickWeapon(x); this.gear(h) } }
    for (const b of this.gearEl.querySelectorAll<HTMLButtonElement>('[data-o]')) b.onclick = () => { const o = OUTFITS[b.dataset.o as OutfitId]; if (o.id !== h.outfit.id) { this.onPickOutfit(o); this.gear(h) } }
    this.gearEl.classList.add('on')
  }
  /** การ์ดได้ชุดใหม่ */
  loot(o: Outfit) { const el = $('#loot'); el.innerHTML = `${outfitSvg(o)}<div><small>ได้ชุดใหม่</small><b>${o.name}</b></div>`; el.classList.add('on'); clearTimeout(this.lootT); this.lootT = window.setTimeout(() => el.classList.remove('on'), 4200) }
  private lootT = 0
  prompt(key: string, html: string) { if (key === this.promptKey) return; this.promptKey = key; if (key) this.promptEl.innerHTML = html; this.promptEl.classList.toggle('on', !!key) }
  banner(text: string, kind: '' | 'dead' | 'win') {
    this.bannerEl.textContent = text; this.bannerEl.className = kind ? `on ${kind}` : ''
    if (kind === 'win') setTimeout(() => { if (this.bannerEl.textContent === text) this.bannerEl.className = '' }, 4500)
  }
  /** ม่านสีของคัตซีน (now = ขึ้นทันทีไม่ไล่) */
  curtain(on: boolean, color = '#000', now = false) { const f = this.fadeEl; f.style.transition = now ? 'none' : ''; if (on) f.style.background = color; f.classList.toggle('on', on); if (now) void f.offsetWidth }
  bossName(n: string) { const s = $('#boss span'); if (s.textContent !== n) s.textContent = n }
  fade(on: boolean) { this.fadeEl.style.background = '#000'; this.fadeEl.style.transition = ''; this.fadeEl.classList.toggle('on', on); return new Promise<void>(r => setTimeout(r, 550)) }
  reticle(ndc: THREE.Vector3 | null) {
    const on = !!ndc && ndc.z < 1; this.ret.classList.toggle('on', on)
    if (on) this.ret.style.transform = `translate(${(ndc!.x * .5 + .5) * innerWidth}px, ${(-ndc!.y * .5 + .5) * innerHeight}px)`
  }
}
