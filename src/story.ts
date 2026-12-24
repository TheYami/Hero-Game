// บทเปิดเรื่อง และตัวกำกับคัตซีนที่บทต่อ ๆ ไปใช้ซ้ำได้
// แต่ละบทเป็น generator: yield ตัวเลข = รอกี่วินาที, yield ฟังก์ชัน = รอจนเป็นจริง
import * as THREE from 'three'
import { Actor } from './actor.ts'
import { DemonKing, KING, type Stage } from './foe.ts'
import { Horde } from './horde.ts'
import { impact, skillFx, spiritMat } from './fx.ts'
import type { Hud } from './hud.ts'
import { flush, gate, tapped } from './input.ts'
import { collide } from './island.ts'
import { CASTLE_Z, FOUNTAIN, PYRE, type Kingdom } from './kingdom.ts'
import { FOLK, makeFolk } from './people.ts'
import type { AimTarget, Player } from './player.ts'
import type { Sfx } from './sfx.ts'

export type Chapter = 'day' | 'night' | 'king' | 'prayer' | 'done'
export type StoryZone = 'kingdom' | 'siege' | 'ruins'
type Step = number | (() => boolean)
type Script = Generator<Step, void, void>
export interface Shot { p0: THREE.Vector3; p1: THREE.Vector3; l0: THREE.Vector3; l1: THREE.Vector3; t: number; dur: number; fov: number }
export interface Prey { pos: THREE.Vector3; focus: THREE.Vector3; hitR: number }
export interface StoryEnv {
  scene: THREE.Scene; hero: Player; hud: Hud; sfx: Sfx; kingdom: Kingdom; stage: Stage
  setZone: (z: StoryZone) => void; omen: () => void; aimCam: (yaw?: number) => void; /** ใส่/ถอดพลังองครักษ์ */ power: (v: boolean) => void; shake: (v: number) => void
  save: (c: Chapter) => void; ending: () => void
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** ระดับเสียงติ๊กของบทพูดแต่ละคน */
const VOICE: Record<string, number> = { เจ้าหญิง: 1.35, คนขายขนมปัง: 1.1, เด็กน้อย: 1.7, ทหารเฒ่า: .75, ราชาปีศาจ: .4, เทพธิดา: 1.55 }
const words = new Intl.Segmenter('th', { granularity: 'grapheme' })

export class Story {
  on = false; shot?: Shot
  /** ไฟต์กับราชาปีศาจกำลังดำเนินอยู่ */
  duel = false
  private run?: Script; private wait: Step = 0; private inScene = false; private skipping = false; private esc = 0; private escDown = false; private chapter: Chapter = 'day'
  private box = document.getElementById('talk')!; private narr = document.getElementById('narr')!; private ui = document.getElementById('ui')!; private questEl = document.getElementById('quest')!; private skipEl = document.getElementById('skip')!
  private line?: { el: HTMLElement; chars: string[]; n: number; voice: number; done: boolean }
  private cast: Actor[] = []; private princess: Actor; private baker: Actor; private child: Actor; private guard: Actor; private goddess: Actor
  horde: Horde; king: DemonKing
  private follow = false; private orb: THREE.Mesh; private orbMat: THREE.ShaderMaterial; private blast: THREE.Mesh; private blastMat: THREE.ShaderMaterial; private blastT = -1
  private glow = 0; private kids = 0
  private e: StoryEnv; private lastHit = -1; private hits = 0; private rolled = false; private wob = 0

  constructor(e: StoryEnv) {
    this.e = e; const mk = (k: keyof typeof FOLK) => { const a = new Actor(makeFolk(k), FOLK[k].scale, { eye: k === 'child' ? 1.29 : 1.25, mood: FOLK[k].mood }).addTo(e.scene); this.cast.push(a); return a }
    this.princess = mk('princess'); this.baker = mk('baker'); this.child = mk('child'); this.guard = mk('oldGuard'); this.goddess = mk('goddess')
    this.horde = new Horde(e.hero, e.stage); e.scene.add(this.horde.mesh)
    this.king = new DemonKing(e.hero, e.stage); this.king.addTo(e.scene)
    const ball = new THREE.SphereGeometry(1, 40, 28); this.orbMat = spiritMat(0xff2a4a); this.orb = new THREE.Mesh(ball, this.orbMat); this.blastMat = spiritMat(0xff6a2a); this.blastMat.side = THREE.DoubleSide; this.blast = new THREE.Mesh(ball, this.blastMat); e.scene.add(this.orb, this.blast)
    const lens = new THREE.Shape(); lens.moveTo(-1, .1); lens.quadraticCurveTo(0, .55, 1, -.35); lens.quadraticCurveTo(0, -.45, -1, .1); const slit = new THREE.Shape(); slit.ellipse(.05, .02, .1, .33, 0, Math.PI * 2, false, 0)
    for (const s of [-1, 1]) { const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.ShapeGeometry(lens, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .28, .12), side: THREE.DoubleSide, fog: false })), new THREE.Mesh(new THREE.ShapeGeometry(slit, 16).translate(0, 0, .02), new THREE.MeshBasicMaterial({ color: 0x120004, side: THREE.DoubleSide, fog: false }))); o.position.x = s * 6.2; o.scale.set(-s * 4.6, 4.6, 1); this.eyes.add(o) }
    this.eyes.position.set(0, 17, 34); this.eyes.rotation.y = Math.PI; this.eyes.visible = false; e.scene.add(this.eyes)
    this.clear()
    addEventListener('keydown', x => { if (x.code === 'Escape') this.escDown = true }); addEventListener('keyup', x => { if (x.code === 'Escape') this.escDown = false }); addEventListener('blur', () => { this.escDown = false })
    document.addEventListener('pointerdown', x => { if (this.inScene && (x.target as HTMLElement).id !== 'view') this.poke = true })
  }
  /** ดวงตาราชาปีศาจบนฟ้า */
  private eyes = new THREE.Group(); private eyeT = -1
  private poke = false; private dt = 0
  /** ทุกตัวขึ้นจอพร้อมกันครั้งหนึ่งตอนโหลด เพื่อเตรียม shader */
  warm(v: boolean) { for (const a of [...this.cast, this.king]) a.show(v); this.horde.warm(v); this.king.warmFx(v); this.orb.visible = this.blast.visible = this.eyes.visible = v }
  private clear() { this.warm(false); this.follow = this.duel = this.crowd = false; this.kids = 0; this.blastT = this.eyeT = -1; this.glow = 0; this.quest(''); this.e.hero.hidden = false; this.e.kingdom.pyre.light(true, true); this.e.kingdom.pyre.sword.visible = true; for (const a of this.cast) { a.idle = 'Idle'; a.feel() } }

  // ---------- เริ่มบท ----------
  begin(c: Chapter, retry = false) {
    this.on = true; this.chapter = c; this.clear(); this.e.power(c !== 'prayer'); this.e.save(c); this.wait = 0; this.skipping = false
    this.run = c === 'day' ? this.day() : c === 'night' ? this.night(retry) : c === 'king' ? this.duelKing() : this.prayer()
  }
  /** ตายกลางบท: เริ่มช่วงต่อสู้ใหม่ ไม่ต้องดูคัตซีนซ้ำ */
  retry() { this.begin(this.chapter, true); this.reviving = true }
  private reviving = false

  // ---------- เครื่องมือกำกับ ----------
  private scene(v: boolean) {
    const e = this.e; this.inScene = v; gate.open = !v; flush(); this.ui.classList.toggle('scene', v); this.skipEl.classList.toggle('on', v); this.box.classList.remove('on')
    if (v) { if (!e.hero.dead) e.hero.scene(true) } else { this.skipping = false; this.shot = undefined; this.narr.classList.remove('on'); e.hero.scene(false); e.aimCam() }
  }
  private cut(p: THREE.Vector3, l: THREE.Vector3, p1 = p, l1 = l, dur = 1, fov = 45) { this.shot = { p0: p, p1, l0: l, l1, t: 0, dur, fov } }
  /** ภาพระยะใกล้ของตัวละคร: side = มุมที่กล้องเบี่ยงจากหน้าตรง (เรเดียน) กันคู่สนทนาบังกล้อง */
  private close(a: { pos: THREE.Vector3; face: number; eyeY: number }, dist = 3, side = .85, up = .15, push = .25) {
    const at = a.pos.clone().add(V(0, a.eyeY, 0)), l = at.clone().add(V(0, -.12, 0)), off = (d: number) => at.clone().add(V(Math.sin(a.face + side) * d, up, Math.cos(a.face + side) * d))
    // เลือกมุมแรกที่ไม่มีบ้าน ของตั้ง หรือคู่สนทนาบังระหว่างกล้องกับหน้า
    const k = this.e.kingdom, want = side, others = [this.e.hero.root, this.princess.root].filter(o => o.visible && o.position.distanceTo(a.pos) > .1)
    const clear = () => { const c = off(dist); for (let i = 0; i < 6; i++) { const q = c.clone().lerp(at, i / 7); if ((k.root.visible && k.inside(q)) || others.some(o => Math.hypot(o.position.x - q.x, o.position.z - q.z) < 1.08)) return false } return true }
    for (const m of [1, -1, 1.3, -1.3, 1.6, -1.6, 2.4, -2.4]) { side = want * m; if (clear()) break; side = want }
    this.cut(off(dist), l, off(dist - push), l, 5, 38)
  }
  private closeHero(dist = 3, side = .85, up = .1) { const h = this.e.hero; this.close({ pos: h.root.position, face: h.facing, eyeY: 1.17 }, dist, side, up) }
  private begins(el: HTMLElement, text: string, voice: number) { this.line = { el, chars: [...words.segment(text)].map(s => s.segment), n: 0, voice, done: false }; el.textContent = ''; el.parentElement!.classList.remove('more') }
  private *say(who: string, text: string): Script {
    if (this.skipping) return
    this.box.querySelector('b')!.textContent = who; this.box.classList.add('on'); this.begins(this.box.querySelector('p')!, text, VOICE[who] ?? 1); flush(); this.poke = false; yield () => !!this.line?.done; this.line = undefined
  }
  /** คำบรรยายกลางจอ */
  private *tell(text: string, voice = 0): Script {
    if (this.skipping) return
    this.box.classList.remove('on'); this.narr.classList.add('on'); this.begins(this.narr.querySelector('p')!, text, voice); flush(); this.poke = false; yield () => !!this.line?.done; this.line = undefined; this.narr.classList.remove('on'); yield .35
  }
  private hush() { this.box.classList.remove('on') }
  private *black(v: boolean, color = '#000', t = .6): Script { this.hush(); this.e.hud.curtain(v, color); yield t }
  private quest(text: string, keys = '') { this.questEl.innerHTML = text ? `<b>${text}</b>${keys}` : ''; this.questEl.classList.toggle('on', !!text) }
  private near(a: THREE.Vector3, r: number) { const p = this.e.hero.root.position; return Math.hypot(a.x - p.x, a.z - p.z) < r }

  // ---------- บทที่ 1: วันสงบสุข ----------
  private *day(): Script {
    const e = this.e, { hero } = e, P = this.princess, key = (k: string, t: string) => `<span><kbd>${k}</kbd>${t}</span>`
    this.scene(true); e.hud.curtain(true, '#000', true); e.setZone('kingdom'); hero.refill(); hero.place(V(-.7, 0, -8.6), 0); hero.scene(true)
    P.sad(false).show(true).place(.75, -8.7, 0); this.baker.show(true).place(-3.9, 7.5, 2.6); this.child.show(true).place(3.4, 6.4, -2); this.guard.show(true).place(8, 7, -2.4); this.kids = 1
    yield .6
    yield* this.tell('กาลครั้งหนึ่ง มีอาณาจักรที่ไม่เคยรู้จักความมืด')
    this.cut(V(0, 9.5, 23), V(0, 4.5, 0), V(0, 5, 12), V(0, 4.4, -10), 11, 50); yield* this.black(false); yield 2.6
    yield* this.tell('ผู้คนอยู่กันอย่างเป็นสุข ใต้ร่มเงาของเจ้าหญิงผู้มีสายเลือดบริสุทธิ์')
    this.cut(V(3.4, 1.5, -4.2), V(.2, 1.1, -8.6), V(2.2, 1.4, -4.8), V(.1, 1.1, -8.6), 7, 40)
    yield* this.tell('และข้างกายนาง มีอัศวินผู้สาบานว่าจะปกป้องนางด้วยชีวิต')
    P.look(hero.root.position); hero.turn(P.pos); yield .5; this.close(P, 2.7, .85); P.act('Cheer', 1.1)
    yield* this.say('เจ้าหญิง', 'อัศวินของฉัน! วันนี้เทศกาลเก็บเกี่ยวนะ อย่าทำหน้าขรึมสิ')
    yield* this.say('เจ้าหญิง', 'ไปทักทายทุกคนด้วยกันเถอะ พวกเขาคิดถึงเธอแย่แล้ว')
    this.closeHero(2.8, -.85); hero.pose('Interact', 1); yield 1.1; hero.turn(V(0, 0, 20))
    this.scene(false); this.follow = true
    // เดินทักชาวบ้านครบสามคน
    const met = new Set<Actor>(), moveKeys = key('WASD', 'เดิน') + key('คลิกขวาลาก', 'หมุนกล้อง'), folk = [this.baker, this.child, this.guard]
    this.quest('ทักทายชาวบ้าน 0/3', moveKeys)
    while (met.size < 3) {
      let who: Actor | undefined
      yield () => { who = folk.find(f => !met.has(f) && this.near(f.pos, 2.1)); this.ask = who ? '<kbd>F</kbd>คุย' : ''; return !!who && hero.state === 'move' && this.used() }
      this.ask = ''; const a = who!; met.add(a); if (a === this.child) { this.kids = 0; a.goal = undefined }
      this.scene(true); hero.turn(a.pos); a.look(hero.root.position); this.princess.goal = undefined; P.look(a.pos); yield .25; this.close(a, 2.7, -.85)
      if (a === this.baker) {
        a.act('Interact'); yield* this.say('คนขายขนมปัง', 'ท่านอัศวิน! ข้าวปีนี้งามจนยุ้งจะแตก ขนมปังเลยหวานเป็นพิเศษ')
        yield* this.say('คนขายขนมปัง', 'เอายาสมุนไพรของข้าไปด้วยนะ เผื่อเจ็บตัว แต่บ้านเมืองสงบแบบนี้คงไม่ได้ใช้หรอก')
      } else if (a === this.child) {
        a.act('Cheer', 1.2); yield* this.say('เด็กน้อย', 'โตขึ้นหนูจะเป็นอัศวินแบบพี่! จะคุ้มครองเจ้าหญิงด้วย!')
        yield* this.say('เด็กน้อย', 'เมื่อคืนหนูฝันเห็นตาแดง ๆ บนฟ้าด้วยแหละ มันมองมาที่ปราสาท…'); this.close(P, 2.6, .85); yield* this.say('เจ้าหญิง', '…แค่ฝันร้ายน่ะ ไม่มีอะไรหรอกนะ')
      } else {
        yield* this.say('ทหารเฒ่า', 'มาแล้วรึ ดาบที่ไม่ได้ซ้อมก็แค่เหล็กท่อนหนึ่ง'); a.look(e.kingdom.dummy.position); a.act('Chop'); yield* this.say('ทหารเฒ่า', 'ไหน ฟันหุ่นฟางให้ข้าดูสักสามที')
        this.scene(false); this.hits = 0
        this.quest('ฟันหุ่นฟาง 0/3', key('คลิกซ้าย', 'ฟัน')); yield () => { this.quest(`ฟันหุ่นฟาง ${Math.min(3, this.hits)}/3`, key('คลิกซ้าย', 'ฟัน')); return this.hits >= 3 }
        this.rolled = false; this.quest('กลิ้งหลบ', key('Shift', 'กลิ้ง')); yield () => this.rolled && hero.state === 'move'
        let used = false; this.quest('ใช้สกิลของอาวุธ', key('Q', '') + key('E', '') + key('R', 'สกิล')); yield () => { used ||= hero.state === 'cast' || hero.state === 'bash' || hero.state === 'leap'; return used && hero.state === 'move' }
        this.quest(''); this.scene(true); a.look(hero.root.position); hero.turn(a.pos); this.close(a, 2.7, -.85); a.act('Cheer'); yield* this.say('ทหารเฒ่า', 'ดี! มีเจ้าอยู่ ข้าก็นอนตาหลับ')
      }
      this.scene(false); if (a === this.child) this.kids = 1; this.quest(`ทักทายชาวบ้าน ${met.size}/3`, met.size < 2 ? moveKeys : '')
    }
    this.scene(true); P.look(hero.root.position); hero.turn(P.pos); this.close(P, 2.7, .85); yield* this.say('เจ้าหญิง', 'ไปที่หน้าปราสาทกันเถอะ ฉันมีเรื่องอยากบอกเธอ'); this.scene(false)
    this.quest('ไปที่หน้าประตูปราสาท'); yield () => this.near(V(0, 0, CASTLE_Z + 2.6), 3.2) && hero.state === 'move'
    this.quest(''); this.follow = false; this.kids = 0; this.scene(true); yield* this.black(true); hero.place(V(-.8, 0, -11.2), Math.PI / 2); P.place(.8, -11.2, -Math.PI / 2)
    this.cut(V(0, 1.7, -5.6), V(0, 1.15, -11.2), V(0, 1.5, -6.6), V(0, 1.1, -11.2), 9, 40); yield* this.black(false)
    yield* this.say('เจ้าหญิง', 'เธอรู้ใช่ไหม ว่าทำไมฉันถึงออกนอกกำแพงไม่ได้')
    P.sad(true); this.close(P, 2.4, .85); yield* this.say('เจ้าหญิง', 'เลือดของฉัน… มีบางสิ่งต้องการมันมาตั้งแต่ก่อนฉันเกิดเสียอีก'); yield* this.say('เจ้าหญิง', 'ฉันกลัวนะ แต่พอเธออยู่ตรงนี้ ฉันก็นอนหลับได้')
    this.cut(V(2.6, 1.3, -8.4), V(-.2, .9, -11.2), V(2.1, 1.2, -8.8), V(-.2, .9, -11.2), 6, 38); hero.pose('X_Plant', .8, .4, .3); this.hush(); yield 1.6; P.sad(false)
    yield* this.say('เจ้าหญิง', 'สัญญาแล้วนะ')
    // ฟ้ามืด
    this.hush(); e.sfx.play('rumble'); e.shake(.8); yield .7; hero.scene(true); P.feel('fear').look(V(0, 0, 20)); hero.turn(V(0, 0, 20)); this.cut(V(0, 1.2, -13.6), V(0, 5, 0), V(0, 1.4, -13.2), V(0, 8, 0), 2.4, 55); e.shake(.6); e.omen(); this.eyeT = 0; yield 1.6
    yield* this.say('ราชาปีศาจ', 'สายเลือดบริสุทธิ์…'); e.sfx.play('roar'); e.shake(.9); yield* this.say('ราชาปีศาจ', 'ข้าหาเจ้าพบแล้ว'); e.sfx.play('boom'); yield* this.black(true, '#fff', .5); yield .5
    this.begin('night')
  }

  // ---------- บทที่ 2: คืนที่ถูกเผา ----------
  private *night(retry: boolean): Script {
    const e = this.e, { hero } = e, P = this.princess, key = (k: string, t: string) => `<span><kbd>${k}</kbd>${t}</span>`
    if (retry) { yield* this.black(true); e.hud.banner('', '') } else e.hud.curtain(true, '#000', true)
    this.scene(true); e.setZone('siege'); hero.respawn(V(0, 0, -8.6), 0); hero.scene(true); this.guard.sad(true).show(true).place(-2.6, 5.4, 2.4); this.guard.play('Lie_Idle', 0); this.guard.idle = 'Lie_Idle'; this.horde.muster()
    if (!retry) {
      P.feel('fear').show(true).place(.9, -9.4, 0); P.idle = 'Fear'; this.baker.feel('fear').show(true).place(-3.8, -5, 0); this.child.feel('fear').show(true).place(-2.8, -6, 0); yield .9; e.sfx.play('boom', { vol: .8 })
      this.cut(V(-6, 6, 16), V(0, 3, -4), V(5, 4, 13), V(0, 3, -8), 7, 52); yield* this.black(false); e.shake(.6); yield 1.4; e.sfx.play('boom', { vol: .6, pitch: .8 }); e.shake(.5); yield 1.2
      this.cut(V(-1, 1.2, 9), V(-3.4, 1, 1.5), V(-.4, 1.2, 10), V(-2, 1, 6), 3, 48); this.baker.speed = 3.6; this.child.speed = 3.7; this.baker.goal = V(-3.2, 0, 17); this.child.goal = V(-2, 0, 16); yield .5; yield* this.say('คนขายขนมปัง', 'หนีเร็ว! พวกปีศาจบุกเข้ามาแล้ว!'); this.baker.show(false); this.child.show(false)
      P.look(hero.root.position); hero.turn(P.pos); this.close(P, 2.6, .85); yield* this.say('เจ้าหญิง', 'มันมาเพราะฉัน… ทุกคนต้องเดือดร้อนเพราะฉัน')
      this.closeHero(2.6, -.85); hero.pose('Interact'); yield 1.2; this.close(P, 2.6, .85); P.sad(true); P.idle = 'Pray'; yield* this.say('เจ้าหญิง', '…เข้าใจแล้ว ฉันจะรออยู่ในปราสาท เธอต้องกลับมานะ')
      this.hush(); P.speed = 5; P.goal = V(0, 0, CASTLE_Z + .9); hero.turn(V(0, 0, 10)); this.cut(V(2.4, 1.6, -5.6), V(0, 1.2, -11), V(2.2, 1.6, -6), V(0, 1.3, -13), 2, 46); yield () => !P.goal; P.show(false)
    } else yield* this.black(false)
    // กองทัพปีศาจทั้งเมือง
    const H = this.horde
    if (!retry) {
      this.hush(); this.cut(V(4.6, .8, 3.4), V(0, 1.2, 12), V(-3.4, 1.1, 3.8), V(0, 1.2, 12), 3, 52); e.sfx.play('roar', { pitch: 1.4, vol: .8 }); e.shake(.4); H.taunt(); yield 2.8
      this.cut(V(-1.6, 1.5, -12.4), V(.4, 1.1, 0), V(-2.3, 3.9, -13.4), V(.2, .9, 0), 3, 52); hero.pose('X_Call', .7); e.sfx.play('holy', { pitch: 1.3 }); H.taunt(); yield .5; e.sfx.play('roar', { pitch: 1.1, vol: .7 }); yield 2.4
    }
    this.scene(false); this.crowd = true; H.charge(); this.quest('ปราบกองทัพปีศาจ', key('Q', 'พันดาบแสง') + key('E', 'ฉีกรุ่งอรุณ') + key('R', 'ดาบพิพากษา'))
    let low = false; yield () => { const need = hero.hp < 45 && hero.flasks > 0; if (need !== low) { low = need; this.quest('ปราบกองทัพปีศาจ', low ? key('1', 'ดื่มยา') : '') } return !H.left && !hero.dead }
    yield 1.8; this.crowd = false
    this.quest('')
    this.scene(true); const G = this.guard; hero.place(V(-1.5, 0, 6.6), -2.4); G.place(-2.6, 5.4, 2.4); hero.pose('X_Plant', 1, .4); this.cut(V(-1.2, 1.6, 2.4), V(-2.1, .7, 5.9), V(-1.5, 1.4, 2.9), V(-2.1, .7, 5.9), 6, 40); yield .6
    yield* this.say('ทหารเฒ่า', 'ไอ้หนู… พวกนั้นแค่ตัวล่อ'); yield* this.say('ทหารเฒ่า', 'ตัวจริงมัน… อยู่ที่ปราสาท ไปหาเจ้าหญิง… เร็ว…'); e.sfx.play('rumble'); e.shake(.8); yield .6; yield* this.black(true)
    this.begin('king')
  }

  // ---------- ราชาปีศาจ: เลือดเขาลดถึง KING.breakAt หรือเราล้มก่อน ก็เข้าคัตซีน ----------
  private *duelKing(): Script {
    const e = this.e, { hero } = e, K = this.king, P = this.princess
    e.hud.curtain(true, '#000', true); this.scene(true); e.setZone('siege'); hero.respawn(V(0, 0, -4), Math.PI); hero.scene(true); K.rest(); P.feel('fear').show(true).place(0, CASTLE_Z + 1.2, 0); P.idle = 'Fear'; K.show(true).place(0, -9.6, 0, 9); K.idle = 'Hover'; K.play('Hover', 0)
    yield .5; this.cut(V(-4.4, 2, -2.2), V(0, 1.6, -11), V(-4, 1.4, -2.8), V(0, 1.6, -10), 5, 50); yield* this.black(false); yield .4
    let v = 0; yield () => { v += 30 * this.dt; K.pos.y = Math.max(0, K.pos.y - v * this.dt); return K.pos.y <= 0 }
    K.pos.y = 0; K.idle = 'Idle'; K.act('Leap', 1, false, .04); K.rig.play('Leap', .05, 1, 1.12); skillFx.slam(K.pos, 5, 0xff3a2a, 1.4); e.sfx.play('slam'); e.sfx.play('boom'); e.shake(1); yield 1.3
    this.close(K, 4.4, 1.2, -.5); yield* this.say('ราชาปีศาจ', 'กองทัพทั้งกองของข้า… เจ้าล้มมันคนเดียวรึ'); this.close(P, 2.6, .85); P.look(K.pos); P.act('Reach', 1, true); yield* this.say('เจ้าหญิง', 'หนีไป! เธอสู้มันไม่ได้หรอก!')
    this.close(K, 4, -1, -.5); yield* this.say('ราชาปีศาจ', 'ข้ามาเอาแค่สายเลือดนั้น หลีกไปเสีย แล้วเจ้าจะได้ตายเร็วขึ้นหน่อย')
    hero.turn(K.pos); this.closeHero(3, .9, -.2); hero.pose('X_Guard', 1, .3); this.hush(); yield 1; P.free(); K.act('Roar'); this.close(K, 4.6, .7, -.9); e.sfx.play('roar', { pitch: .7 }); e.shake(.9); yield 1.7
    this.scene(false); this.duel = true; K.fight(); e.sfx.play('roar', { pos: K.pos }); yield () => K.broken || hero.dead
    if (hero.dead) yield* this.fallen(); else yield* this.broken()
    yield* this.black(true, '#000', .55); K.free(); K.place(0, -8.4, 0); hero.place(V(0, 0, -3.4), Math.PI); P.place(0, CASTLE_Z + 1.6, 0); P.free(); hero.pose('X_Plant', 1, .4, 0)
    this.cut(V(2.6, 1.1, -.6), V(-.2, 1.2, -5), V(2.2, 1, -.9), V(-.2, 1.3, -5), 6, 42); yield* this.black(false); yield* this.say('ราชาปีศาจ', 'ยังลุกขึ้นอีก… น่าเสียดายที่เจ้าเกิดเป็นมนุษย์')
    this.close(P, 2.6, -.85); yield* this.say('เจ้าหญิง', 'พอได้แล้ว! ฉันจะไปกับเจ้า อย่าทำร้ายเขาอีกเลย!')
    this.hush(); P.speed = 4; P.goal = V(1.9, 0, -9.6); K.look(P.pos); this.cut(V(3.4, 1.7, -4), V(1.1, 1.5, -9), V(3.1, 1.6, -4.5), V(1.2, 1.7, -9), 5, 46); yield () => !P.goal; K.act('Raise', 1, true); P.idle = 'Float'; e.sfx.play('swell'); this.orb.visible = true; this.glow = 1; yield 1.3
    let y = 0; yield () => { y += 1.1 * this.dt; P.pos.y = Math.min(1.5, y); return y >= 1.5 }
    yield* this.say('เจ้าหญิง', 'อัศวินของฉัน…!'); K.look(hero.root.position); yield .4; this.close(K, 4.2, 1, -.6); yield* this.say('ราชาปีศาจ', 'ดี แต่ข้าไม่เคยบอกว่าจะไว้ชีวิตใคร')
    // เผาทุกอย่าง
    this.hush(); K.act('Doom', .7, true); this.cut(V(4.6, 2.6, 4), V(0, 2.4, -8), V(6, 5, 9), V(0, 3.4, -8), 4, 50); e.sfx.play('chargeUp', { pitch: .5 }); e.sfx.play('swell')
    let c = 0; yield () => { c += this.dt; if (Math.random() < .7) skillFx.motes(K.pos.clone().add(V(0, 4, 0)), 3, 0xff5a2a, 1, 2.2, .7, .4); e.shake(.15 + c * .2); return c > 2.3 }
    this.blastT = 0; e.sfx.play('boom', { pitch: .6 }); e.sfx.play('bossDie', { vol: .7 }); e.shake(1.2); yield .45; hero.pose('Death_A', 1.1); yield .7; yield* this.black(true, '#ffe8c8', .7); yield .5; yield* this.black(true, '#000', 1.2)
    // เหลือแต่ซาก
    this.blastT = -1; this.blast.visible = false; P.place(1.9, -9.6, 0, 3.4); K.place(0, -9.6, 0, 2.6); K.idle = 'Hover'; K.free(); K.play('Hover', 0); this.guard.show(false)
    this.cut(V(1.6, .5, .6), V(-.2, 1.6, -5), V(1.9, .7, 1.4), V(.6, 5.4, -9), 5, 50); yield* this.black(false); let up = 0; yield () => { up += this.dt; K.pos.y += 1.5 * this.dt; P.pos.y += 1.5 * this.dt; return up > 3.4 }
    yield* this.black(true, '#000', 1); K.idle = 'Idle'; yield .4; this.begin('prayer')
  }

  /** เราล้มก่อน: เขายืนมองคนที่นอนอยู่ แล้วเรายังลุกขึ้นมาอีก */
  private *fallen(): Script {
    const e = this.e, { hero } = e, K = this.king, P = this.princess
    this.duel = false; this.scene(true); hero.scene(true); hero.hp = 40; hero.pose('Death_A', 1, 0, .1); this.hush(); K.rest(); e.sfx.play('boom'); e.shake(.6); yield 1.5
    yield* this.black(true, '#000', .5); hero.place(V(0, 0, -3.2), Math.PI); K.place(0, -8.4, 0); K.idle = 'Idle'; P.place(1.9, CASTLE_Z + 1.4, 0); P.look(hero.root.position)
    this.cut(V(1.9, .5, -.9), V(-.2, .9, -5), V(1.5, .6, -1.3), V(-.2, 1.5, -6), 7, 46); yield* this.black(false, '#000', .5); K.goal = V(0, 0, -6.4); K.speed = 1.8; yield 1.4
    yield* this.say('ราชาปีศาจ', 'อาวุธของเทพ ในมือของคนตาย'); this.close(P, 2.6, -.85); P.act('Reach', 1, true); yield* this.say('เจ้าหญิง', 'ไม่นะ… ลุกขึ้นสิ ได้โปรด…!'); this.hush()
  }
  /** เลือดเขาลดถึงจุด: เข่าทรุดเป็นครั้งแรก แล้วจับเจ้าหญิงมาบังดาบ */
  private *broken(): Script {
    const e = this.e, { hero } = e, K = this.king, P = this.princess
    // เลือดลดถึงจุด: ราชาปีศาจเข่าทรุดเป็นครั้งแรก
    this.duel = false; this.scene(true); e.shake(1); e.sfx.play('boom'); e.sfx.play('roar', { pitch: .8 }); yield* this.black(true, '#fff', .3); K.rest(); K.place(0, -8.4, 0); hero.place(V(0, 0, -3.2), Math.PI); P.place(0, CASTLE_Z + 1.2, 0); K.act('Stagger', 1, true, .01); hero.pose('X_Heavy', 1.4)
    this.cut(V(3.4, 1.1, -4.6), V(-.1, 1.5, -8.2), V(2.6, 1, -5.2), V(-.1, 1.4, -8.2), 6, 42); yield* this.black(false, '#fff', .5); skillFx.motes(K.pos.clone().setY(1.8), 40, 0xff3a1a, 3, .6, 1.2, -1); yield 1
    yield* this.say('ราชาปีศาจ', 'เลือดของข้า… ไม่มีใครทำให้มันไหลได้มาสามร้อยปี'); hero.pose(hero.weapon.idle, 1); this.closeHero(2.8, .8, -.1); this.hush(); yield 1.1
    K.act('Roar', 1, false, .4); this.close(K, 4.6, .7, -.9); yield .6; e.sfx.play('roar', { pitch: .6 }); e.shake(1); skillFx.slam(K.pos, 6, 0xff2a1a, 1.6); yield 1.1; yield* this.say('ราชาปีศาจ', 'พอแล้ว ข้าเลิกเล่นกับเจ้าแล้ว')
    // พุ่งไปคว้าตัวเจ้าหญิงมาบังดาบ
    this.hush(); K.act('Leap', 1.4, false, .08); this.cut(V(-2.6, 2, -.4), V(.6, 1.3, -10), V(-2.2, 1.8, -1), V(.7, 1.3, -11), 2.4, 48); yield .42; e.sfx.play('jump', { pitch: .5 }); { const a = K.pos.clone(), b = V(1.5, 0, -12.4); let j = 0; yield () => { j = Math.min(1, j + this.dt * 2.4); K.pos.lerpVectors(a, b, j); K.pos.y = Math.sin(j * Math.PI) * 3; return j >= 1 }; K.pos.copy(b) }
    K.face = 0; e.sfx.play('slam'); e.shake(.7); skillFx.slam(K.pos, 3, 0xff3a2a, 1); P.look(hero.root.position); P.act('Reach', 1, true); yield .7; K.act('Raise', 1.4, true); yield* this.say('ราชาปีศาจ', 'ฟันมาสิ อัศวิน แต่ดาบนั่นจะผ่านตัวนางก่อน')
    this.closeHero(2.6, -.8, -.05); hero.pose('Hit_A', .5, .3); this.hush(); yield 1.2
    // ลดดาบลงชั่วพริบตาเดียว
    K.act('Cast', 1.2, false, .15); this.cut(V(4.4, 2.2, -1.4), V(.4, 1.1, -6.4), V(4, 2, -1.6), V(.2, 1, -5), 2, 48); yield .66; e.sfx.play('slam', { pitch: .7 }); for (let i = 0; i < 5; i++) { skillFx.slam(V(1.3 - i * .3, 0, -10.6 + i * 1.75), 1.5 + i * .25, 0xff3a1a, .7); e.sfx.play('boom', { vol: .5, pitch: 1.2 }); e.shake(.6); yield .09 } hero.pose('Death_A', 1.3); yield .6
  }

  // ---------- บทที่ 3: คำอธิษฐาน ----------
  private *prayer(): Script {
    const e = this.e, { hero } = e, G = this.goddess, Y = e.kingdom.pyre, at = (x: number, y: number, z: number) => PYRE.clone().add(V(x, y, z))
    e.hud.curtain(true, '#000', true); this.scene(true); e.setZone('ruins'); hero.respawn(at(0, 0, 0), 0); hero.scene(true); hero.hidden = true; Y.light(false, true); Y.glow = .25; yield .8
    yield* this.tell('ไฟมอดลงในวันที่เจ็ด ไม่เหลืออะไรนอกจากเถ้าถ่าน')
    this.cut(V(3, 7.5, 17), V(0, 2.6, -8), V(1.4, 4.4, 8.6), V(0, 1.6, -8), 11, 48); yield* this.black(false, '#000', 1.4); yield 1.6
    yield* this.tell('“ถ้ายังมีใครได้ยินเสียงของฉัน…”', 1.35); this.cut(at(2.7, 1.5, 3.9), at(0, .4, 0), at(2, .9, 2.8), at(0, .45, 0), 9, 40); yield* this.tell('“ฉันไม่ขอให้ช่วยฉัน… ขอแค่อย่าให้เขาจบลงตรงนั้น”', 1.35)
    // เทพธิดาลงมาจากฟ้า
    this.cut(at(-1.6, .8, 5), at(0, 3, -2.4), at(-1.2, 1, 4.6), at(0, 1.75, -2.4), 3.4, 46); G.show(true).place(PYRE.x, PYRE.z - 2.5, 0, 6); G.idle = 'Float'; G.play('Float', 0); e.sfx.play('holy'); skillFx.flash(at(0, 4.6, -2.5), 0xffe0a0, 9)
    let a = 0; yield () => { a += this.dt; const k = Math.min(1, a / 3); G.pos.y = .35 + 5.65 * (1 - k) ** 3; if (Math.random() < .6) skillFx.motes(G.pos.clone().add(V(0, 1.4, 0)), 1, 0xffd890, .5, 1.4, 1.6, -.4); return a > 3.2 }
    G.idle = 'Bless'; this.close(G, 3.3, .5, -.1); yield* this.say('เทพธิดา', 'คำอธิษฐานของนางเดินทางมาไกลเหลือเกิน'); yield* this.say('เทพธิดา', 'นางมีสิทธิ์ขอได้เพียงครั้งเดียว และนางเลือกเจ้า')
    this.cut(at(-1.9, 1.1, 2.6), at(0, .4, 0), at(-1.4, .8, 2), at(0, .4, 0), 7, 38); yield* this.say('เทพธิดา', 'เถ้าถ่านเอ๋ย ในตัวเจ้ายังมีถ่านไฟดวงสุดท้ายเหลืออยู่')
    // เถ้าหมุนขึ้นมาเป็นร่าง
    this.hush(); G.act('Spellcast_Raise', 1, true); e.sfx.play('holy', { pitch: 1.2 }); this.cut(at(2.6, 1.3, 4.6), at(0, 1, -.8), at(2.2, 1.2, 4), at(0, 1.1, -.8), 5, 44)
    let r = 0; yield () => { r += this.dt; Y.glow = .25 + r * .9; const q = r * 6; for (const s of [0, Math.PI]) skillFx.motes(at(Math.cos(q + s) * (1.5 - r * .4), .2 + r * .55, Math.sin(q + s) * (1.5 - r * .4)), 2, s ? 0xffa040 : 0xb8a8a0, .3, .15, .9, 1); return r > 2.4 }
    skillFx.motes(at(0, .9, 0), 70, 0xffb050, 4, .5, 1.3, 1.2); skillFx.pulse(at(0, 0, 0), 4, 0xffa040); skillFx.flash(at(0, 1, 0), 0xffb050, 9); hero.hidden = false; hero.place(at(0, .3, 0), 0); hero.scene(true); hero.pose('X_Plant', 1, .4, 0); this.cut(at(-1.9, 1.2, 3.3), at(0, 1, 0), at(-1.5, 1.1, 2.8), at(0, 1.05, 0), 5, 40); yield 1.4
    G.free(); this.close(G, 3.4, -.5, -.1); yield* this.say('เทพธิดา', 'พลังขององครักษ์มอดไหม้ไปกับร่างเดิมแล้ว'); Y.sword.visible = false; hero.place(at(0, 0, 1.7), 0); hero.pose(hero.weapon.idle, 1, 0, 0); this.cut(at(.9, .75, 4), at(-.3, .55, 1.8), at(.5, .7, 3.7), at(-.35, .5, 1.9), 5, 38); yield* this.say('เทพธิดา', 'ดาบของเจ้าก็เหลือเพียงซากไหม้ แต่ไฟในรอยแตกนั้นยังไม่ดับ'); this.close(G, 3.4, -.5, -.1); yield* this.say('เทพธิดา', 'จงลุกขึ้น ออกเดินทาง ตามหานาง และดับไฟของราชาปีศาจ')
    // กองเถ้ากลายเป็นกองไฟ
    this.hush(); hero.place(at(1.3, 0, 2), Math.atan2(-1.3, -2)); hero.scene(true); hero.pose(hero.weapon.idle, 1, 0, 0); this.cut(at(-3, 1.5, 4.9), at(.2, 1, 0), at(-2.6, 1.4, 4.3), at(.2, 1.1, 0), 6, 46); Y.sword.visible = true; Y.light(true); Y.glow = 1.2; e.sfx.play('holy', { pitch: 1.5 }); e.sfx.play('guard', { pitch: .6 }); skillFx.motes(at(0, .6, 0), 50, 0xff9a40, 3.4, .5, 1.1, 2); yield 1.2
    yield* this.say('เทพธิดา', 'ตราบใดที่กองไฟยังลุก เจ้าจะไม่มีวันดับสูญ'); yield* this.say('เทพธิดา', 'รอยไหม้ของมันทอดออกไปทางทิศใต้ เบาะแสแรกของเจ้าเริ่มจากที่นั่น')
    this.hush(); G.idle = 'Float'; let u = 0; yield () => { u += this.dt; G.pos.y += u * 3.4 * this.dt; if (Math.random() < .7) skillFx.motes(G.pos.clone().add(V(0, 1, 0)), 1, 0xffd890, .6, 1.1, 1.4, -.5); return u > 2.4 }
    this.clear(); this.scene(false); this.on = false; this.run = undefined; e.save('done'); e.ending()
  }

  // ---------- ทุกเฟรม ----------
  /** ข้อความปุ่มโต้ตอบที่อยากให้ขึ้น */
  ask = ''; private useNow = false; private used() { return this.useNow }
  /** เป้าที่ช่วยเล็งตอนฟัน */
  targets(): AimTarget[] { if (this.chapter === 'day') return [{ p: this.e.kingdom.dummy.position, r: .4 }]; return this.duel ? [{ p: this.king.pos, r: this.king.r }] : this.horde.targets() }
  /** พลังเป็นวงของดาบรุ่งอรุณ: คืนจำนวนตัวที่โดน */
  smite(at: THREE.Vector3, r: number, dmg: number, force: number, key: number) {
    if (this.inScene) return 0
    const d = this.e.kingdom.dummy; if (d.parent?.visible && Math.hypot(d.position.x - at.x, d.position.z - at.z) < r + .4) this.wob = .3
    const n = this.duel ? this.king.smite(at, r, dmg, key) : this.horde.smite(at, r, dmg, force, key); if (n) this.e.stage.hit(true); return n
  }
  /** กำลังสู้ทั้งกองทัพ (กล้องถอยไกลขึ้น) */
  crowd = false
  /** ศัตรูที่ใกล้ที่สุดสำหรับล็อกเป้า */
  prey(): Prey | null { return this.duel ? { pos: this.king.pos, focus: this.king.pos.clone().setY(2.1), hitR: 1.2 } : this.horde.nearest() ?? null }
  get bossView() { return this.duel ? { hp: this.king.hp, maxHp: KING.hp, rage: 1 } : null }
  /** วิ่งบทไปหนึ่งเฟรม · take = ปุ่มโต้ตอบถูกกดไหม */
  update(dt: number, use: () => boolean) {
    if (!this.on) return
    const { hero } = this.e; this.dt = dt
    this.useNow = !this.inScene && !!this.ask && use()
    // บทพูดพิมพ์ทีละตัว กดหนึ่งครั้งขึ้นครบ กดอีกครั้งไปต่อ
    if (this.inScene) {
      const l = this.line, hit = tapped() || this.poke; this.poke = false
      if (l) {
        if (l.n < l.chars.length) { const before = Math.floor(l.n); l.n = hit ? l.chars.length : Math.min(l.chars.length, l.n + dt * 34); const now = Math.floor(l.n); if (now !== before) { l.el.textContent = l.chars.slice(0, now).join(''); if (l.voice && Math.floor(now / 3) !== Math.floor(before / 3)) this.e.sfx.play('talk', { pitch: l.voice, vol: .5 }) } if (l.n >= l.chars.length) l.el.parentElement!.classList.add('more') }
        else if (hit) l.done = true
      }
      this.esc = this.escDown ? this.esc + dt : 0; this.skipEl.style.setProperty('--p', String(Math.min(1, this.esc / .8))); if (this.esc > .8) { this.esc = 0; this.escDown = false; this.skipping = true; if (this.line) this.line.done = true; this.hush(); this.narr.classList.remove('on') }
    }
    if (this.shot) this.shot.t += dt
    if (!hero.dead) this.reviving = false
    if (hero.dead && !this.inScene && !this.reviving && !this.duel) { this.foes(dt); this.others(dt); return }
    if (typeof this.wait === 'number') this.wait -= dt
    for (let guard = 0; guard < 4000 && this.run; guard++) {
      const ok = typeof this.wait === 'number' ? this.wait <= 0 : this.wait(); if (!ok && !(this.skipping && this.inScene)) break
      if (this.skipping) for (const a of this.cast) if (a.goal) { a.pos.x = a.goal.x; a.pos.z = a.goal.z; a.goal = undefined }
      const cur = this.run, r = cur.next(); if (r.done) { if (this.run === cur) this.run = undefined; break } if (this.run !== cur) { this.wait = 0; continue } this.wait = r.value
    }
    this.foes(dt); this.others(dt); this.practice()
  }
  private foes(dt: number) {
    this.horde.update(dt, !this.inScene)
    if (this.king.root.visible) { if (this.duel) this.king.tickFoe(dt, true); else { this.king.update(dt); this.king.effects(dt) } }
  }
  private others(dt: number) {
    const { hero, kingdom } = this.e, p = hero.root.position, P = this.princess
    if (this.follow && !this.inScene) { const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d > 2.4) { P.goal = V(p.x + (P.pos.x - p.x) / d * 1.7, 0, p.z + (P.pos.z - p.z) / d * 1.7); P.speed = d > 5 ? 6.4 : 3.4 } else if (d < 1.6) { P.goal = undefined; P.look(p) } }
    if (this.kids) { const c = this.child; if (!c.goal && !this.near(c.pos, 2.6)) { const a = Math.atan2(c.pos.x - FOUNTAIN.x, c.pos.z - FOUNTAIN.z) + .5; c.goal = V(FOUNTAIN.x + Math.sin(a) * 4.4, 0, FOUNTAIN.z + Math.cos(a) * 4.4); c.speed = 4.2 } else if (this.near(c.pos, 1.8)) { c.goal = undefined; c.look(p) } }
    for (const a of this.cast) {
      if (!a.root.visible) continue; a.update(dt)
      if (a === this.goddess || this.inScene || !this.on) continue
      if (a !== this.baker && a !== this.guard) collide(a.pos, .35, kingdom.col)
      const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz) || .01; if (a.idle !== 'Lie_Idle' && d < .75) { p.x = a.pos.x + dx / d * .75; p.z = a.pos.z + dz / d * .75 }
    }
    // ลูกแก้วขังเจ้าหญิง และคลื่นไฟเผาทุกอย่าง
    if (this.orb.visible) { this.orbMat.uniforms.uA.value += ((this.glow ? 1.5 : 0) - this.orbMat.uniforms.uA.value) * Math.min(1, 3 * dt); this.orb.position.copy(P.pos).y += .75; this.orb.scale.setScalar(1.15 + Math.sin(performance.now() * .004) * .03) }
    if (this.eyeT >= 0) { this.eyeT += dt; this.eyes.visible = true; const k = Math.min(1, Math.max(0, this.eyeT - .5) / .9); this.eyes.scale.set(1, Math.max(.001, k * k * (3 - 2 * k)), 1) }
    if (this.blastT >= 0) { this.blastT += dt; const k = this.blastT; this.blast.visible = true; this.blast.position.copy(this.king.pos).setY(2); this.blast.scale.setScalar(.5 + k * k * 26); this.blastMat.uniforms.uA.value = 3 }
  }
  /** หุ่นฟาง: นับครั้งที่ฟันโดน และการกลิ้ง */
  private practice() {
    const { hero, kingdom, sfx } = this.e; if (hero.state === 'roll') this.rolled = true
    this.wob *= .9; kingdom.dummy.rotation.z = Math.sin(performance.now() * .03) * this.wob
    if (!hero.swinging || hero.swingId === this.lastHit || !this.near(kingdom.dummy.position, hero.reach + .4) || !kingdom.dummy.parent?.visible || !kingdom.root.visible) return
    this.lastHit = hero.swingId; this.hits++; this.wob = .28; impact.flash(kingdom.dummy.position.clone().setY(1.1), 1.6); impact.dust(kingdom.dummy.position, 8, 2, .5, 0xecc870, .3); sfx.play('bash', { vol: .6, pitch: 1.3 })
  }
}
