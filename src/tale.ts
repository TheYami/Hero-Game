// ฉากเล่าเรื่องสั้น ๆ ระหว่างการเดินทาง: คำบรรยาย บทพูด และมุมกล้อง (กดไปต่อ · Esc ค้างข้าม)
import * as THREE from 'three'
import { Actor } from './actor.ts'
import { flush, gate, tapped } from './input.ts'
import { FOLK, makeFolk, type Mood } from './people.ts'
import type { Player } from './player.ts'
import type { Sfx } from './sfx.ts'
import type { Shot } from './story.ts'

type Step = number | (() => boolean)
export type Script = Generator<Step, void, void>
const words = new Intl.Segmenter('th', { granularity: 'grapheme' }), el = (id: string) => document.getElementById(id)!
/** ชาวบ้านที่หนีมาหลบในป่า */
const CAST = { baker: ['คนขายขนมปัง', 1], child: ['เด็กน้อย', 1.45], lumber: ['คนตัดไม้', .72], fisher: ['ยายชาวประมง', .9], armsman: ['คนขายอาวุธ', .75], tailor: ['ช่างชุดเกราะ', 1.1], grocer: ['คนขายของชำ', 1.05], smith: ['ช่างตีบวก', .6], elder: ['ผู้ใหญ่บ้าน', .7], girl: ['เด็กหญิง', 1.5], farmer: ['ชาวไร่', .8], charmer: ['คนขายเครื่องราง', 1.12], rigger: ['ช่างเชือก', .72], docker: ['คนขายของท่าเรือ', .85], lightman: ['คนเฝ้าประภาคาร', .68], deckboy: ['เด็กท่าเรือ', 1.4], stranger: ['ชายแปลกหน้า', .5] } as const
/** คนที่อยู่ในป่า และคนในหมู่บ้านสายหมอก */
export type WoodFolk = 'baker' | 'child' | 'lumber' | 'fisher'
export const TOWNSFOLK = ['armsman', 'tailor', 'grocer', 'smith', 'elder', 'girl', 'farmer'] as const
export const PORTFOLK = ['charmer', 'rigger', 'docker', 'lightman', 'deckboy', 'stranger'] as const
export type Villager = keyof typeof CAST
export class Tale {
  on = false; shot?: Shot; /** กำลังกดข้าม */ skipping = false
  cast = {} as Record<Villager, Actor>; /** วางตัวชาวบ้านตามความคืบหน้า (เรียกหลังจบทุกฉาก) */ settle = () => {}
  private run?: Script; private wait: Step = 0; private end?: () => void; private line?: { p: HTMLElement; chars: string[]; n: number; voice: number; done: boolean }; private esc = 0; private down = false; private poke = false
  constructor(private hero: Player, private sfx: Sfx, scene: (v: Villager) => THREE.Object3D) {
    for (const k of Object.keys(CAST) as Villager[]) this.cast[k] = new Actor(makeFolk(k), FOLK[k].scale, { eye: 1.25, mood: FOLK[k].mood }).addTo(scene(k)).show(false)
    // เงาจริงของโมเดลละเอียดต้องวาดซ้ำทุกด้านของแสงกองไฟ แพงมาก ใช้เงากลมบนพื้นแทน
    const disc = new THREE.CircleGeometry(.36, 24).rotateX(-Math.PI / 2), dark = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }); for (const [k, a] of Object.entries(this.cast)) { a.root.traverse(o => { o.castShadow = false }); if (k === 'stranger') continue; /* คนบนเรือดำไม่มีเงา */ const s = new THREE.Mesh(disc, dark); s.position.y = .05; a.root.add(s) }
    addEventListener('keydown', e => { if (e.code === 'Escape') this.down = true }); addEventListener('keyup', e => { if (e.code === 'Escape') this.down = false }); addEventListener('blur', () => { this.down = false })
    document.addEventListener('pointerdown', e => { if (this.on && (e.target as HTMLElement).id !== 'view') this.poke = true })
  }
  play(s: Script, end?: () => void) { this.run = s; this.end = end; this.wait = 0; this.skipping = false; this.set(true) }
  private set(v: boolean) {
    this.on = v; gate.open = !v; flush(); el('ui').classList.toggle('scene', v); el('skip').classList.toggle('on', v); el('talk').classList.remove('on'); el('narr').classList.remove('on')
    this.hero.scene(v); if (!v) { this.shot = undefined; this.line = undefined; this.skipping = false; this.settle() }
  }
  private begin(p: HTMLElement, text: string, voice: number) { this.line = { p, chars: [...words.segment(text)].map(s => s.segment), n: 0, voice, done: false }; p.textContent = ''; p.parentElement!.classList.remove('more'); flush(); this.poke = false }
  /** คำบรรยายกลางจอ */
  *tell(text: string, voice = 0): Script { if (this.skipping) return; el('talk').classList.remove('on'); el('narr').classList.add('on'); this.begin(el('narr').querySelector('p')!, text, voice); yield () => !!this.line?.done; this.line = undefined; el('narr').classList.remove('on'); yield .3 }
  *say(who: string, text: string, voice = 1): Script { if (this.skipping) return; el('talk').querySelector('b')!.textContent = who; el('talk').classList.add('on'); this.begin(el('talk').querySelector('p')!, text, voice); yield () => !!this.line?.done; this.line = undefined }
  /** ชาวบ้านพูด กล้องจับหน้า (side = มุมกล้องเยื้องซ้ายหรือขวา) */
  *talk(who: Villager, text: string, side?: number, mood?: Mood): Script {
    const a = this.cast[who]; a.feel(mood); if (side !== undefined) { const f = a.face + side, s = (d: number, h: number) => a.pos.clone().add(new THREE.Vector3(Math.sin(f) * d, h, Math.cos(f) * d)); this.cut(s(2.7, a.eyeY + .25), a.pos.clone().setY(a.eyeY - .1), s(2.3, a.eyeY + .15), a.pos.clone().setY(a.eyeY - .08), 6, 40) }
    yield* this.say(CAST[who][0], text, CAST[who][1])
  }
  hush() { el('talk').classList.remove('on') }
  cut(p0: THREE.Vector3, l0: THREE.Vector3, p1 = p0, l1 = l0, dur = 1, fov = 45) { this.shot = { p0, p1, l0, l1, t: 0, dur, fov } }
  update(dt: number) {
    for (const a of Object.values(this.cast)) if (a.root.visible && a.root.parent!.visible) a.update(dt)
    if (!this.on) return
    const l = this.line, hit = tapped() || this.poke; this.poke = false
    if (l) {
      if (l.n < l.chars.length) { const a = Math.floor(l.n); l.n = hit ? l.chars.length : Math.min(l.chars.length, l.n + dt * 34); const b = Math.floor(l.n); if (a !== b) { l.p.textContent = l.chars.slice(0, b).join(''); if (l.voice && Math.floor(b / 3) !== Math.floor(a / 3)) this.sfx.play('talk', { pitch: l.voice, vol: .5 }) } if (l.n >= l.chars.length) l.p.parentElement!.classList.add('more') }
      else if (hit) l.done = true
    }
    this.esc = this.down ? this.esc + dt : 0; el('skip').style.setProperty('--p', String(Math.min(1, this.esc / .8))); if (this.esc > .8) { this.esc = 0; this.down = false; this.skipping = true; if (this.line) this.line.done = true; this.hush(); el('narr').classList.remove('on') }
    if (this.shot) this.shot.t += dt
    if (typeof this.wait === 'number') this.wait -= dt
    for (let i = 0; i < 400 && this.run; i++) {
      if (!(typeof this.wait === 'number' ? this.wait <= 0 : this.wait()) && !this.skipping) break
      const r = this.run.next(); if (r.done) { this.run = undefined; const e = this.end; this.set(false); e?.(); break } this.wait = r.value
    }
  }
}
