// บทเปิดเรื่อง และตัวกำกับคัตซีนที่บทต่อ ๆ ไปใช้ซ้ำได้
// แต่ละบทเป็น generator: yield ตัวเลข = รอกี่วินาที, yield ฟังก์ชัน = รอจนเป็นจริง
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Actor, LOOKS } from './actor.ts'
import { DemonKing, Imp, type Stage } from './foe.ts'
import { impact, skillFx, spiritMat } from './fx.ts'
import type { Hud } from './hud.ts'
import { flush, gate, tapped } from './input.ts'
import { collide } from './island.ts'
import { CASTLE_Z, FOUNTAIN, type Kingdom } from './kingdom.ts'
import { softDot } from './look.ts'
import type { AimTarget, Player } from './player.ts'
import type { Sfx } from './sfx.ts'

export type Chapter = 'day' | 'night' | 'king' | 'prayer' | 'done'
export type StoryZone = 'camp' | 'kingdom' | 'siege' | 'void'
type Step = number | (() => boolean)
type Script = Generator<Step, void, void>
export interface Shot { p0: THREE.Vector3; p1: THREE.Vector3; l0: THREE.Vector3; l1: THREE.Vector3; t: number; dur: number; fov: number }
export interface Prey { pos: THREE.Vector3; focus: THREE.Vector3; hitR: number }
export interface StoryEnv {
  scene: THREE.Scene; hero: Player; hud: Hud; sfx: Sfx; knight: GLTF; kingdom: Kingdom; stage: Stage
  setZone: (z: StoryZone) => void; omen: () => void; aimCam: (yaw?: number) => void; shake: (v: number) => void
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
  imps: Imp[] = []; king: DemonKing
  private follow = false; private orb: THREE.Mesh; private orbMat: THREE.ShaderMaterial; private blast: THREE.Mesh; private blastMat: THREE.ShaderMaterial; private blastT = -1
  voidRoot = new THREE.Group(); private ash: THREE.Mesh; private ember: THREE.Sprite; private glow = 0; private kids = 0
  private e: StoryEnv; private lastHit = -1; private hits = 0; private rolled = false; private wob = 0

  constructor(e: StoryEnv) {
    this.e = e; const c = e.knight.animations, mk = (k: keyof typeof LOOKS) => { const a = new Actor(e.knight, c, LOOKS[k] as never).addTo(e.scene); this.cast.push(a); return a }
    this.princess = mk('princess'); this.baker = mk('baker'); this.child = mk('child'); this.guard = mk('oldGuard'); this.goddess = mk('goddess')
    for (let i = 0; i < 4; i++) { const m = new Imp(e.knight, c, e.hero, e.stage); m.addTo(e.scene); this.imps.push(m) }
    this.king = new DemonKing(e.knight, c, e.hero, e.stage); this.king.addTo(e.scene)
    const ball = new THREE.SphereGeometry(1, 40, 28); this.orbMat = spiritMat(0xff2a4a); this.orb = new THREE.Mesh(ball, this.orbMat); this.blastMat = spiritMat(0xff6a2a); this.blastMat.side = THREE.DoubleSide; this.blast = new THREE.Mesh(ball, this.blastMat); e.scene.add(this.orb, this.blast)
    // ความว่างเปล่าหลังความตาย: กองเถ้ากลางวงแสง
    const hc = document.createElement('canvas'); hc.width = hc.height = 128; const hx = hc.getContext('2d')!, hg = hx.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) { const v = Math.round(255 * Math.exp(-i * .42) * (1 - i / 10)); hg.addColorStop(i / 10, `rgb(${v},${v},${v})`) } hx.fillStyle = hg; hx.fillRect(0, 0, 128, 128); const halo = new THREE.CanvasTexture(hc)
    const dot = softDot(), floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, color: 0x5a5a9a, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); floor.position.y = -.08
    const g = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), k = 1 + Math.sin(a * 3 + 1) * .05 + Math.sin(a * 7) * .03; p.setXYZ(i, x * .95 * k, .36 * Math.pow(Math.max(0, 1 - r), .9) + (r < .98 ? (Math.sin(x * 11 + 2) * Math.sin(z * 9) + Math.sin(x * 23) * Math.sin(z * 21 + 1) * .5) * .035 * (1 - r) : -.06), z * .95 * k) } g.computeVertexNormals()
    this.ash = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x77737f, roughness: 1, envMapIntensity: .4 })); this.ember = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: 0xff7a2a, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); this.ember.position.y = .35
    const lens = new THREE.Shape(); lens.moveTo(-1, .1); lens.quadraticCurveTo(0, .55, 1, -.35); lens.quadraticCurveTo(0, -.45, -1, .1); const slit = new THREE.Shape(); slit.ellipse(.05, .02, .1, .33, 0, Math.PI * 2, false, 0)
    for (const s of [-1, 1]) { const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.ShapeGeometry(lens, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .28, .12), side: THREE.DoubleSide, fog: false })), new THREE.Mesh(new THREE.ShapeGeometry(slit, 16).translate(0, 0, .02), new THREE.MeshBasicMaterial({ color: 0x120004, side: THREE.DoubleSide, fog: false }))); o.position.x = s * 6.2; o.scale.set(-s * 4.6, 4.6, 1); this.eyes.add(o) }
    this.eyes.position.set(0, 17, 34); this.eyes.rotation.y = Math.PI; this.eyes.visible = false; e.scene.add(this.eyes)
    this.voidRoot.add(floor, this.ash, this.ember); this.voidRoot.visible = false; e.scene.add(this.voidRoot)
    this.clear()
    addEventListener('keydown', x => { if (x.code === 'Escape') this.escDown = true }); addEventListener('keyup', x => { if (x.code === 'Escape') this.escDown = false }); addEventListener('blur', () => { this.escDown = false })
    document.addEventListener('pointerdown', x => { if (this.inScene && (x.target as HTMLElement).id !== 'view') this.poke = true })
  }
  /** ดวงตาราชาปีศาจบนฟ้า */
  private eyes = new THREE.Group(); private eyeT = -1
  private poke = false; private dt = 0
  /** ทุกตัวขึ้นจอพร้อมกันครั้งหนึ่งตอนโหลด เพื่อเตรียม shader */
  warm(v: boolean) { for (const a of [...this.cast, ...this.imps, this.king]) { a.show(v); if (a.spirit) a.spirit.uniforms.uA.value = v ? .5 : 0 } this.orb.visible = this.blast.visible = this.eyes.visible = v }
  private clear() { this.warm(false); this.follow = this.duel = false; this.kids = 0; this.blastT = this.eyeT = -1; this.glow = 0; this.quest(''); this.e.hero.onFall = undefined; this.e.hero.hidden = false }

  // ---------- เริ่มบท ----------
  begin(c: Chapter, retry = false) {
    this.on = true; this.chapter = c; this.clear(); this.e.save(c); this.wait = 0; this.skipping = false
    this.run = c === 'day' ? this.day() : c === 'night' ? this.night(retry) : c === 'king' ? this.duelKing(retry) : this.prayer()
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
  private close(a: { pos: THREE.Vector3; face: number; scale: number }, dist = 3, side = .85, up = .15, push = .25) {
    const at = a.pos.clone().add(V(0, a.scale * 1.62, 0)), l = at.clone().add(V(0, -.12, 0)), off = (d: number) => at.clone().add(V(Math.sin(a.face + side) * d, up, Math.cos(a.face + side) * d))
    // เลือกมุมแรกที่ไม่มีบ้าน ของตั้ง หรือคู่สนทนาบังระหว่างกล้องกับหน้า
    const k = this.e.kingdom, want = side, others = [this.e.hero.root, this.princess.root].filter(o => o.visible && o.position.distanceTo(a.pos) > .1)
    const clear = () => { const c = off(dist); for (let i = 0; i < 6; i++) { const q = c.clone().lerp(at, i / 7); if ((k.root.visible && k.inside(q)) || others.some(o => Math.hypot(o.position.x - q.x, o.position.z - q.z) < .55)) return false } return true }
    for (const m of [1, -1, .7, -.7, 1.6, -1.6, 2.4, -2.4]) { side = want * m; if (clear()) break; side = want }
    this.cut(off(dist), l, off(dist - push), l, 5, 38)
  }
  private closeHero(dist = 3, side = .85, up = .1) { const h = this.e.hero; this.close({ pos: h.root.position, face: h.facing, scale: .72 }, dist, side, up) }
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
        yield* this.say('ทหารเฒ่า', 'มาแล้วรึ ดาบที่ไม่ได้ซ้อมก็แค่เหล็กท่อนหนึ่ง'); a.look(e.kingdom.dummy.position); a.act('1H_Melee_Attack_Chop'); yield* this.say('ทหารเฒ่า', 'ไหน ฟันหุ่นฟางให้ข้าดูสักสามที')
        this.scene(false); this.hits = 0
        this.quest('ฟันหุ่นฟาง 0/3', key('คลิกซ้าย', 'ฟัน')); yield () => { this.quest(`ฟันหุ่นฟาง ${Math.min(3, this.hits)}/3`, key('คลิกซ้าย', 'ฟัน')); return this.hits >= 3 }
        this.rolled = false; this.quest('กลิ้งหลบ', key('Shift', 'กลิ้ง')); yield () => this.rolled && hero.state === 'move'
        let used = false; this.quest('ใช้สกิลของอาวุธ', key('Q', '') + key('E', '') + key('R', 'สกิล')); yield () => { used ||= hero.state === 'guard' || hero.state === 'bash' || hero.state === 'leap'; return used && hero.state === 'move' }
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
    this.hush(); e.sfx.play('rumble'); e.shake(.8); yield .7; hero.scene(true); P.look(V(0, 0, 20)); hero.turn(V(0, 0, 20)); this.cut(V(0, 1.2, -13.6), V(0, 5, 0), V(0, 1.4, -13.2), V(0, 8, 0), 2.4, 55); e.shake(.6); e.omen(); this.eyeT = 0; yield 1.6
    yield* this.say('ราชาปีศาจ', 'สายเลือดบริสุทธิ์…'); e.sfx.play('roar'); e.shake(.9); yield* this.say('ราชาปีศาจ', 'ข้าหาเจ้าพบแล้ว'); e.sfx.play('boom'); yield* this.black(true, '#fff', .5); yield .5
    this.begin('night')
  }

  // ---------- บทที่ 2: คืนที่ถูกเผา ----------
  private *night(retry: boolean): Script {
    const e = this.e, { hero } = e, P = this.princess
    if (retry) { yield* this.black(true); e.hud.banner('', '') } else e.hud.curtain(true, '#000', true)
    this.scene(true); e.setZone('siege'); hero.respawn(V(0, 0, -8.6), 0); hero.scene(true); this.guard.show(true).place(-2.6, 5.4, 2.4); this.guard.play('Lie_Idle', 0); this.guard.idle = 'Lie_Idle'; this.imps.forEach(i => i.reset(0, 40).show(false))
    if (!retry) {
      P.sad(true).show(true).place(.9, -9.4, 0); this.baker.sad(true).show(true).place(-4, 1.4, 0); this.child.show(true).place(-3.2, .6, 0); yield .9; e.sfx.play('boom', { vol: .8 })
      this.cut(V(-6, 6, 16), V(0, 3, -4), V(5, 4, 13), V(0, 3, -8), 7, 52); yield* this.black(false); e.shake(.6); yield 1.4; e.sfx.play('boom', { vol: .6, pitch: .8 }); e.shake(.5); yield 1.2
      this.cut(V(-1, 1.2, 9), V(-3.4, 1, 1.5), V(-.4, 1.2, 10), V(-2, 1, 6), 3, 48); this.baker.speed = 5.4; this.child.speed = 5.2; this.baker.goal = V(-3.2, 0, 17); this.child.goal = V(-2, 0, 16); yield 1.1; yield* this.say('คนขายขนมปัง', 'หนีเร็ว! พวกปีศาจบุกเข้ามาแล้ว!'); this.baker.show(false); this.child.show(false)
      P.look(hero.root.position); hero.turn(P.pos); this.close(P, 2.6, .85); yield* this.say('เจ้าหญิง', 'มันมาเพราะฉัน… ทุกคนต้องเดือดร้อนเพราะฉัน')
      this.closeHero(2.6, -.85); hero.pose('Interact'); yield 1.2; this.close(P, 2.6, .85); yield* this.say('เจ้าหญิง', '…เข้าใจแล้ว ฉันจะรออยู่ในปราสาท เธอต้องกลับมานะ')
      this.hush(); P.speed = 5; P.goal = V(0, 0, CASTLE_Z + .9); hero.turn(V(0, 0, 10)); this.cut(V(2.4, 1.6, -5.6), V(0, 1.2, -11), V(2.2, 1.6, -6), V(0, 1.3, -13), 2, 46); yield () => !P.goal; P.show(false)
    } else yield* this.black(false)
    // ศึกสามระลอก
    const WAVES = [[[-4, 9], [4, 9]], [[-7.6, 4], [7.6, 3], [0, 11]], [[-7, -3], [7, -3], [-3.4, 10], [3.4, 10]]], total = 9; let down = 0
    if (!retry) { this.wave(WAVES[0]); this.cut(V(0, 1.1, -6.4), V(0, 1.2, 6), V(0, 1.2, -4.8), V(0, 1.2, 8), 2, 44); e.sfx.play('roar', { pitch: 1.5, vol: .7 }); yield 1.9 }
    this.scene(false)
    for (const [n, w] of WAVES.entries()) {
      if (n || retry) this.wave(w)
      for (const i of this.imps) if (i.root.visible) i.wake()
      const base = down; yield () => { const d = this.imps.slice(0, w.length).filter(i => i.dead).length; down = base + d; this.quest(`ปราบลูกน้องปีศาจ ${down}/${total}`, hero.hp < 60 && hero.flasks ? '<span><kbd>1</kbd>ดื่มยา</span>' : ''); return d === w.length && !hero.dead }
      yield 1.3
    }
    this.quest('')
    this.scene(true); const G = this.guard; hero.place(V(-1.5, 0, 6.6), -2.4); G.place(-2.6, 5.4, 2.4); hero.pose('X_Plant', 1, .4); this.cut(V(-1.2, 1.6, 2.4), V(-2.1, .7, 5.9), V(-1.5, 1.4, 2.9), V(-2.1, .7, 5.9), 6, 40); yield .6
    yield* this.say('ทหารเฒ่า', 'ไอ้หนู… พวกนั้นแค่ตัวล่อ'); yield* this.say('ทหารเฒ่า', 'ตัวจริงมัน… อยู่ที่ปราสาท ไปหาเจ้าหญิง… เร็ว…'); e.sfx.play('rumble'); e.shake(.8); yield .6; yield* this.black(true)
    this.begin('king')
  }
  private wave(at: number[][]) { at.forEach(([x, z], i) => { const m = this.imps[i]; m.reset(x, z).show(true); m.look(this.e.hero.root.position); m.root.rotation.y = m.face; const p = V(x, .4, z); skillFx.motes(p, 26, 0xff3a2a, 3, .5, .8, 1.5); skillFx.pulse(p, 2, 0xff3a2a) }); this.e.sfx.play('tell', { pitch: .5 }) }

  // ---------- ราชาปีศาจ: ไฟต์ที่ไม่มีวันชนะ ----------
  private *duelKing(retry: boolean): Script {
    const e = this.e, { hero } = e, K = this.king, P = this.princess; void retry
    e.hud.curtain(true, '#000', true); this.scene(true); e.setZone('siege'); hero.respawn(V(0, 0, -4), Math.PI); hero.scene(true); K.rest(); P.sad(true).show(true).place(0, CASTLE_Z + 1.2, 0); K.show(true).place(0, -9.6, 0, 9); K.play('Jump_Idle', 0); this.imps.forEach(i => i.show(false))
    yield .5; this.cut(V(-4.4, 2, -2.2), V(0, 1.6, -11), V(-4, 1.4, -2.8), V(0, 1.6, -10), 5, 50); yield* this.black(false); yield .4
    let v = 0; yield () => { v += 30 * this.dt; K.pos.y = Math.max(0, K.pos.y - v * this.dt); return K.pos.y <= 0 }
    K.pos.y = 0; K.free(); skillFx.slam(K.pos, 5, 0xff3a2a, 1.4); e.sfx.play('slam'); e.sfx.play('boom'); e.shake(1); yield 1.1
    this.close(K, 4.4, 1.2, -.5); yield* this.say('ราชาปีศาจ', 'ลูกน้องข้าเก้าตน เจ้าล้มมันคนเดียวรึ'); this.close(P, 2.6, .85); P.look(K.pos); yield* this.say('เจ้าหญิง', 'หนีไป! เธอสู้มันไม่ได้หรอก!')
    this.close(K, 4, -1, -.5); yield* this.say('ราชาปีศาจ', 'ข้ามาเอาแค่สายเลือดนั้น หลีกไปเสีย แล้วเจ้าจะได้ตายเร็วขึ้นหน่อย')
    hero.turn(K.pos); this.closeHero(3, .9, -.2); hero.pose('X_Guard', 1, .3); this.hush(); yield 1.3
    this.scene(false); this.duel = true; K.fight(); let fell = false; hero.onFall = () => { fell = true }
    e.sfx.play('roar', { pos: K.pos }); let alive = 0; yield () => { alive += this.dt; return fell || alive > 50 }
    yield .5
    // แพ้ตามเรื่อง
    this.duel = false; hero.onFall = undefined; this.scene(true); K.rest(); yield* this.black(true, '#000', .55); hero.place(V(0, 0, -3.4), Math.PI); K.place(0, -8.4, 0); K.pos.y = 0; P.place(0, CASTLE_Z + 1.6, 0); hero.pose('X_Plant', 1, .4, 0)
    this.cut(V(2.6, 1.1, -.6), V(-.2, 1.2, -5), V(2.2, 1, -.9), V(-.2, 1.3, -5), 6, 42); yield* this.black(false); yield* this.say('ราชาปีศาจ', 'ยังลุกขึ้นอีก… น่าเสียดายที่เจ้าเกิดเป็นมนุษย์')
    this.close(P, 2.6, -.85); yield* this.say('เจ้าหญิง', 'พอได้แล้ว! ฉันจะไปกับเจ้า อย่าทำร้ายเขาอีกเลย!')
    this.hush(); P.speed = 4; P.goal = V(1.9, 0, -9.6); K.look(P.pos); this.cut(V(3.4, 1.7, -4), V(1.1, 1.5, -9), V(3.1, 1.6, -4.5), V(1.2, 1.7, -9), 5, 46); yield () => !P.goal; K.act('Spellcast_Raise', .9); e.sfx.play('swell'); this.orb.visible = true; this.glow = 1; yield 1.3
    let y = 0; yield () => { y += 1.1 * this.dt; P.pos.y = Math.min(1.5, y); return y >= 1.5 }
    yield* this.say('เจ้าหญิง', 'อัศวินของฉัน…!'); K.look(hero.root.position); yield .4; this.close(K, 4.2, 1, -.6); yield* this.say('ราชาปีศาจ', 'ดี แต่ข้าไม่เคยบอกว่าจะไว้ชีวิตใคร')
    // เผาทุกอย่าง
    this.hush(); K.act('Spellcast_Raise', .55, true); this.cut(V(4.6, 2.6, 4), V(0, 2.4, -8), V(6, 5, 9), V(0, 3.4, -8), 4, 50); e.sfx.play('chargeUp', { pitch: .5 }); e.sfx.play('swell')
    let c = 0; yield () => { c += this.dt; if (Math.random() < .7) skillFx.motes(K.pos.clone().add(V(0, 4, 0)), 3, 0xff5a2a, 1, 2.2, .7, .4); e.shake(.15 + c * .2); return c > 2.3 }
    this.blastT = 0; e.sfx.play('boom', { pitch: .6 }); e.sfx.play('bossDie', { vol: .7 }); e.shake(1.2); yield .45; hero.pose('Death_A', 1.1); yield .7; yield* this.black(true, '#ffe8c8', .7); yield .5; yield* this.black(true, '#000', 1.2)
    // เหลือแต่ซาก
    this.blastT = -1; this.blast.visible = false; P.place(1.9, -9.6, 0, 3.4); K.place(0, -9.6, 0, 2.6); K.play('Jump_Idle', 0); K.idle = 'Jump_Idle'; K.free(); this.guard.show(false)
    this.cut(V(1.6, .5, .6), V(-.2, 1.6, -5), V(1.9, .7, 1.4), V(.6, 5.4, -9), 5, 50); yield* this.black(false); let up = 0; yield () => { up += this.dt; K.pos.y += 1.5 * this.dt; P.pos.y += 1.5 * this.dt; return up > 3.4 }
    yield* this.black(true, '#000', 1); K.idle = '2H_Melee_Idle'; yield .4; this.begin('prayer')
  }

  // ---------- บทที่ 3: คำอธิษฐาน ----------
  private *prayer(): Script {
    const e = this.e, { hero } = e, G = this.goddess
    e.hud.curtain(true, '#000', true); this.scene(true); e.setZone('void'); hero.respawn(V(0, 0, 0), 0); hero.scene(true); hero.hidden = true; this.ash.visible = this.ember.visible = true; yield .8
    yield* this.tell('ไฟมอดลงในวันที่เจ็ด ไม่เหลืออะไรนอกจากเถ้าถ่าน'); yield .5
    yield* this.tell('“ถ้ายังมีใครได้ยินเสียงของฉัน…”', 1.35); yield* this.tell('“ฉันไม่ขอให้ช่วยฉัน… ขอแค่อย่าให้เขาจบลงตรงนั้น”', 1.35)
    this.cut(V(0, 1.6, 7.5), V(0, .6, 0), V(0, 1.2, 4.6), V(0, .6, 0), 7, 42); yield* this.black(false, '#000', 1); yield 1.2
    G.show(true).place(0, -2.6, 0, .5); G.idle = 'Idle'; e.sfx.play('holy'); let a = 0; yield () => { a += this.dt; G.spirit!.uniforms.uA.value = Math.min(1.25, a * .6); G.pos.y = .9 - Math.min(1, a / 2) * .5; if (Math.random() < .4) skillFx.motes(V(0, 1.6, -2.4), 1, 0xffd890, .5, 1.3, 1.4, .5); return a > 2.2 }
    this.cut(V(1.5, 1.2, 3), V(0, 1.7, -2.6), V(1.1, 1.3, 2.2), V(0, 1.75, -2.6), 8, 40); yield* this.say('เทพธิดา', 'คำอธิษฐานของนางเดินทางมาไกลเหลือเกิน'); yield* this.say('เทพธิดา', 'นางมีสิทธิ์ขอได้เพียงครั้งเดียว และนางเลือกเจ้า')
    this.cut(V(-1.6, .9, 2.4), V(0, .3, 0), V(-1.1, .7, 1.7), V(0, .3, 0), 7, 38); yield* this.say('เทพธิดา', 'เถ้าถ่านเอ๋ย ในตัวเจ้ายังมีถ่านไฟดวงสุดท้ายเหลืออยู่')
    this.hush(); this.glow = 2; e.sfx.play('holy', { pitch: 1.2 }); let r = 0; yield () => { r += this.dt; const q = r * 5; skillFx.motes(V(Math.cos(q) * 1.4, .2 + r * .7, Math.sin(q) * 1.4), 3, 0xffa040, .3, .15, .9, .8); return r > 2 }
    skillFx.motes(V(0, .8, 0), 60, 0xffb050, 4, .5, 1.3, 1.2); skillFx.pulse(V(0, 0, 0), 4, 0xffa040); hero.hidden = false; this.ash.visible = false; hero.pose('X_Plant', 1, .4, 0); this.cut(V(-2, 1.3, 3.4), V(0, .9, 0), V(-1.6, 1.2, 2.9), V(0, 1, 0), 5, 40); yield 1
    yield* this.say('เทพธิดา', 'จงลุกขึ้น ออกเดินทาง ตามหานาง และดับไฟของราชาปีศาจ'); yield* this.say('เทพธิดา', 'ตราบใดที่กองไฟยังลุก เจ้าจะไม่มีวันดับสูญ')
    this.hush(); e.sfx.play('holy', { pitch: 1.5 }); yield* this.black(true, '#fff', .9)
    // ตื่นข้างกองไฟ
    this.clear(); e.setZone('camp'); const at = V(1.5, 0, 3.1); hero.place(at, Math.atan2(-1.5, -3.1)); hero.pose('Lie_Idle', 1, 0, 0); this.cut(V(4.6, 1.2, 5.6), V(.9, .5, 2.2), V(5.4, 2.6, 7), V(.6, .9, 1.6), 8, 45); yield .5; yield* this.black(false, '#fff', 1.4); hero.pose('Lie_StandUp', .8); yield 2.6
    hero.pose(hero.weapon.idle, 1, 0, .3); yield* this.say('เทพธิดา', 'หลังประตูบานนั้น มีสัตว์ที่ความมืดของมันกัดกิน เบาะแสแรกของเจ้าอยู่ที่นั่น'); this.scene(false); this.on = false; this.run = undefined; e.save('done'); e.ending()
  }

  // ---------- ทุกเฟรม ----------
  /** ข้อความปุ่มโต้ตอบที่อยากให้ขึ้น */
  ask = ''; private useNow = false; private used() { return this.useNow }
  /** เป้าที่ช่วยเล็งตอนฟัน */
  targets(): AimTarget[] { return [...this.imps.filter(i => i.root.visible && !i.dead), ...(this.duel ? [this.king] : [])].map(f => ({ p: f.pos, r: f.r })) }
  slam(at: THREE.Vector3) { for (const i of this.imps) if (i.root.visible) i.slam(at); if (this.duel) this.king.slam(at) }
  /** ศัตรูที่ใกล้ที่สุดสำหรับล็อกเป้า */
  prey(): Prey | null {
    const p = this.e.hero.root.position; if (this.duel) return { pos: this.king.pos, focus: this.king.pos.clone().setY(1.9), hitR: 1.2 }
    const l = this.imps.filter(i => i.root.visible && !i.dead).sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0]; return l && l.pos.distanceTo(p) < 16 ? { pos: l.pos, focus: l.pos.clone().setY(.9), hitR: .5 } : null
  }
  get bossView() { return this.duel ? { hp: 1, maxHp: 1, rage: 1 } : null }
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
    if (hero.dead && !this.inScene && !this.reviving) { this.imps.forEach(i => i.root.visible && i.tickFoe(dt, false)); this.others(dt); return }
    if (typeof this.wait === 'number') this.wait -= dt
    for (let guard = 0; guard < 4000 && this.run; guard++) {
      const ok = typeof this.wait === 'number' ? this.wait <= 0 : this.wait(); if (!ok && !(this.skipping && this.inScene)) break
      if (this.skipping) for (const a of this.cast) if (a.goal) { a.pos.x = a.goal.x; a.pos.z = a.goal.z; a.goal = undefined }
      const cur = this.run, r = cur.next(); if (r.done) { if (this.run === cur) this.run = undefined; break } if (this.run !== cur) { this.wait = 0; continue } this.wait = r.value
    }
    this.foes(dt); this.others(dt); this.practice()
  }
  private foes(dt: number) {
    let busy = this.imps.filter(i => i.root.visible && i.attacking).length; const cap = this.imps.filter(i => i.root.visible && !i.dead).length > 3 ? 2 : 1
    for (const i of this.imps) { if (!i.root.visible) continue; const was = i.attacking; if (this.inScene) i.update(dt); else i.tickFoe(dt, was || busy < cap); if (!was && i.attacking) busy++; if (i.fade(dt)) i.show(false) }
    for (const a of this.imps) for (const b of this.imps) if (a !== b && !a.dead && !b.dead && a.root.visible && b.root.visible) { const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz) || .01; if (d < 1.1) { a.pos.x += dx / d * (1.1 - d) * .5; a.pos.z += dz / d * (1.1 - d) * .5 } }
    if (this.king.root.visible) { if (this.duel) this.king.tickFoe(dt, true); else this.king.update(dt) }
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
    // ลูกแก้วขังเจ้าหญิง คลื่นไฟเผาทุกอย่าง และถ่านในกองเถ้า
    if (this.orb.visible) { this.orbMat.uniforms.uA.value += ((this.glow ? 1.5 : 0) - this.orbMat.uniforms.uA.value) * Math.min(1, 3 * dt); this.orb.position.copy(P.pos).y += .75; this.orb.scale.setScalar(1.15 + Math.sin(performance.now() * .004) * .03) }
    if (this.eyeT >= 0) { this.eyeT += dt; this.eyes.visible = true; const k = Math.min(1, Math.max(0, this.eyeT - .5) / .9); this.eyes.scale.set(1, Math.max(.001, k * k * (3 - 2 * k)), 1) }
    if (this.blastT >= 0) { this.blastT += dt; const k = this.blastT; this.blast.visible = true; this.blast.position.copy(this.king.pos).setY(2); this.blast.scale.setScalar(.5 + k * k * 26); this.blastMat.uniforms.uA.value = 3 }
    if (this.voidRoot.visible) { const s = 1.5 + this.glow * 1.1 + Math.sin(performance.now() * .003) * .12; this.ember.scale.setScalar(this.ash.visible ? s : Math.max(0, this.ember.scale.x - dt * 3)) }
  }
  /** หุ่นฟาง: นับครั้งที่ฟันโดน และการกลิ้ง */
  private practice() {
    const { hero, kingdom, sfx } = this.e; if (hero.state === 'roll') this.rolled = true
    this.wob *= .9; kingdom.dummy.rotation.z = Math.sin(performance.now() * .03) * this.wob
    if (!hero.swinging || hero.swingId === this.lastHit || !this.near(kingdom.dummy.position, hero.reach + .4) || !kingdom.dummy.parent?.visible || !kingdom.root.visible) return
    this.lastHit = hero.swingId; this.hits++; this.wob = .28; impact.flash(kingdom.dummy.position.clone().setY(1.1), 1.6); impact.dust(kingdom.dummy.position, 8, 2, .5, 0xecc870, .3); sfx.play('bash', { vol: .6, pitch: 1.3 })
  }
}
