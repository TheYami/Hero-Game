// แถบเลือด สตามินา ยา แถบบอส ป้ายข้อความ จอมืด และเป้าล็อก
import type * as THREE from 'three'
import { STATS, type Player } from './player.ts'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
interface BossView { hp: number; maxHp: number; rage: number }

export class Hud {
  private hp = $('#hp i'); private hpLag = $('#hp b'); private st = $('#st i'); private flask = $('#flask span')
  private slow = $('#slow'); private bossBox = $('#boss'); private bossHp = $('#boss i'); private bossLag = $('#boss b')
  private promptEl = $('#prompt'); private bannerEl = $('#banner'); private fadeEl = $('#fade'); private ret = $('#reticle')
  private lag = 1; private bLag = 1; private promptKey = ''
  constructor(bossName: string) { $('#boss span').textContent = bossName }
  update(dt: number, h: Player, boss: BossView | null) {
    const hp = h.hp / STATS.hp; this.lag = hp < this.lag ? Math.max(hp, this.lag - dt * .35) : hp
    this.hp.style.width = `${hp * 100}%`; this.hpLag.style.width = `${this.lag * 100}%`; this.st.style.width = `${Math.max(0, h.st) / STATS.st * 100}%`
    this.flask.textContent = String(h.flasks); this.slow.classList.toggle('on', h.slow > 0)
    this.bossBox.classList.toggle('on', !!boss); this.bossBox.classList.toggle('rage', !!boss && boss.rage > .5)
    if (boss) { const b = boss.hp / boss.maxHp; this.bLag = b < this.bLag ? Math.max(b, this.bLag - dt * .25) : b; this.bossHp.style.width = `${b * 100}%`; this.bossLag.style.width = `${this.bLag * 100}%` }
  }
  prompt(key: string, html: string) { if (key === this.promptKey) return; this.promptKey = key; if (key) this.promptEl.innerHTML = html; this.promptEl.classList.toggle('on', !!key) }
  banner(text: string, kind: '' | 'dead' | 'win') {
    this.bannerEl.textContent = text; this.bannerEl.className = kind ? `on ${kind}` : ''
    if (kind === 'win') setTimeout(() => { if (this.bannerEl.textContent === text) this.bannerEl.className = '' }, 4500)
  }
  fade(on: boolean) { this.fadeEl.classList.toggle('on', on); return new Promise<void>(r => setTimeout(r, 550)) }
  reticle(ndc: THREE.Vector3 | null) {
    const on = !!ndc && ndc.z < 1; this.ret.classList.toggle('on', on)
    if (on) this.ret.style.transform = `translate(${(ndc!.x * .5 + .5) * innerWidth}px, ${(-ndc!.y * .5 + .5) * innerHeight}px)`
  }
}
