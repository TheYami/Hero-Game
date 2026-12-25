// เรื่องของเมืองท่าม่านหมอก: ฉากเล่าเรื่อง คนในเมือง และสัญญาณสามอย่างที่เรียกเรือดำเข้าฝั่ง
import * as THREE from 'three'
import { CAPE, DIALS, FLAME, POLES, WRECK, type Coast } from './coast.ts'
import type { Hud } from './hud.ts'
import type { Kraken } from './kraken.ts'
import type { Player } from './player.ts'
import { LIGHTHOUSE, PIER_END, PORT_FIRE, PORT_SHOPS, portFront, type Port, type PortShop } from './port.ts'
import { CABIN, ROOM, SHIP_IN, type Ship } from './ship.ts'
import type { Captain } from './seabeasts.ts'
import type { Sfx } from './sfx.ts'
import { PORTFOLK, type Script, type Tale, type Villager } from './tale.ts'
import type { SignalId } from './tides.ts'

/** ความคืบหน้าในเซฟ */
export interface Bay {
  /** มาถึงแล้ว จุดกองไฟแล้ว เคยลงชายฝั่ง */ seen?: boolean; fire?: boolean; beach?: boolean
  /** ธงตรงแล้ว ได้ไฟวิญญาณแล้ว คำตอบของธง */ flags?: boolean; flame?: boolean; answer?: number[]
  /** เรียกเรือแล้ว เจอคราเคนแล้ว ปราบแล้ว อ่านห้องท้ายเรือแล้ว */ called?: boolean; met?: boolean; clear?: boolean; end?: boolean
  minis: ('captain' | 'crab')[]; loot: string[]
}
export const signalsOf = (b: Bay): SignalId[] => [...(b.minis.includes('captain') ? ['horn' as const] : []), ...(b.minis.includes('crab') ? ['lens' as const] : []), ...(b.flame ? ['flame' as const] : [])]
export const SIGNAL: Record<SignalId, { name: string; svg: string }> = {
  horn: { name: 'แตรเรือดำ', svg: '<svg viewBox="0 0 32 32"><path d="M4 12c6 1 10 0 15-6 4 5 6 11 5 18-6-3-11-4-17-3z" fill="#d8a23c" stroke="#5a3a10" stroke-width="1.4" stroke-linejoin="round"/><path d="M19 6c4 5 6 11 5 18" fill="none" stroke="#fff0b8" stroke-width="2.4"/><circle cx="5" cy="16.500" r="2.600" fill="#5ae0d0"/></svg>' },
  lens: { name: 'เลนส์ประภาคาร', svg: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#8ad8f4" stroke="#b88a34" stroke-width="2.600"/><circle cx="16" cy="16" r="7.500" fill="none" stroke="#e4fbff" stroke-width="1.400"/><circle cx="16" cy="16" r="3" fill="#fff6d0"/><path d="M9 11c1.500-3 4-4.500 7-4.500" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' },
  flame: { name: 'ไฟวิญญาณ', svg: '<svg viewBox="0 0 32 32"><path d="M16 3c1 6 9 9 9 17a9 9 0 0 1-18 0c0-4 2-6 4-9 1 2 2 3 3 3 1-4 0-7 2-11z" fill="#3ac8b8" stroke="#0c4a48" stroke-width="1.300"/><path d="M16 16c1 3 4 4 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z" fill="#e0fff4"/></svg>' },
}
export const RIBBON_SVG = '<svg viewBox="0 0 32 32"><path d="M15 13C10 5 3 6 4 12s7 6 11 2zM17 13c5-8 12-7 11-1s-7 6-11 2z" fill="#ff8fb4" stroke="#a83a64" stroke-width="1.200"/><path d="M14 15l-5 13 5-3 2-9zM18 15l5 13-5-3-2-9z" fill="#ffc2d6" stroke="#a83a64" stroke-width="1.200"/><circle cx="16" cy="13.500" r="3" fill="#f6c04a"/></svg>'
export const PORT_KEEP: Record<PortShop, Villager> = { charm: 'charmer', dock: 'docker', rig: 'rigger' }
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const TALK: Partial<Record<Villager, { before: string[]; called: string[]; after: string[] }>> = {
  lightman: { before: ['แตรเรือ เลนส์ ไฟวิญญาณ ครบสามอย่างเมื่อไร ข้าจะจุดประภาคารให้', 'กัปตันของพวกมันจะออกมาก็ต่อเมื่อเห็นธงชักถูกลำดับ ลายธงคงเขียนทิ้งไว้แถวชายฝั่งนั่นล่ะ', 'ปูยักษ์นั่นคาบเลนส์ของข้าไปซ่อนที่ปลายแหลม ข้ามเขื่อนก็ดูคลื่นให้ดี'], called: ['เรือมาแล้ว ขึ้นจากปลายสะพานได้เลย', 'น้ำใต้ท้องเรือดำผิดปกติ… มีอะไรเกาะมันมาด้วย'], after: ['ประภาคารนี้จะส่องทางให้ท่านกลับบ้านเสมอ', 'ฝั่งโน้นของทะเลไม่มีใครกลับมาเล่าหรอก ระวังตัวด้วย'] },
  deckboy: { before: ['น้ำลงทีไร มีทางเดินโผล่ขึ้นมาตั้งหลายที่แน่ะ!', 'ในถ้ำมีแพด้วยนะ แต่ต้องให้น้ำขึ้นมันถึงจะลอย'], called: ['เรือลำใหญ่จัง! แต่ไม่เห็นมีใครอยู่บนนั้นเลย', 'ในน้ำมีหนวดด้วย หนูเห็นจริง ๆ นะ!'], after: ['ขอขึ้นไปเป็นลูกเรือด้วยได้ไหม!', 'หนูเห็นทะเลชัดแจ๋วเลย!'] },
  stranger: { before: ['ไม่มีเรือดำลำไหนทั้งนั้น… กลับไปเถอะ อัศวิน', 'ชายฝั่งน่ะรึ ไม่มีอะไรให้ดูหรอก'], called: ['ขอบใจนะ… ที่เรียกมันกลับมาให้', 'มันหิวมานานแล้ว'], after: [''] },
}

export function voyage(e: { tale: Tale; hero: Player; hud: Hud; sfx: Sfx; port: Port; coast: Coast; ship: Ship; kraken: Kraken; captain: Captain; bay: Bay; lab: boolean; shake: (v: number) => void; toPort: () => void; toShip: () => void }) {
  const { tale, hero, hud, sfx, port, ship, kraken, captain, bay } = e, WALK: [number, number][] = [[-5, 8], [5.5, 13], [1, 22], [0.6, 34], [1, 22], [-7, 15]], stroll = { i: 0, t: 1 }; let gossip = 0
  /** วางคนในเมืองให้ตรงกับเรื่อง */
  const settle = () => {
    for (const v of PORTFOLK) { const a = tale.cast[v]; a.show(!e.lab && !!bay.seen && !(v === 'stranger' && !!bay.clear)); a.feel(); a.idle = 'Idle'; a.goal = undefined }
    for (const [id, v] of Object.entries(PORT_KEEP) as [PortShop, Villager][]) { const q = portFront(id, 3.7), S = PORT_SHOPS[id]; tale.cast[v].place(q.x, q.z, Math.atan2(PORT_FIRE.x - S.x, PORT_FIRE.z - S.z)) }
    const L = V3(PORT_FIRE.x - LIGHTHOUSE.x, 0, PORT_FIRE.z - LIGHTHOUSE.z).normalize(); tale.cast.lightman.place(LIGHTHOUSE.x + L.x * 3.8 + L.z * 1.6, LIGHTHOUSE.z + L.z * 3.8 - L.x * 1.6, Math.atan2(L.x, L.z))
    tale.cast.stranger.place(6.5, 21.5, -2.4); const b = tale.cast.deckboy; b.speed = 1.9; b.place(WALK[0][0], WALK[0][1]); stroll.i = 0; stroll.t = 1; for (const v of PORTFOLK) tale.cast[v].play('Idle', 0)
  }
  const tick = (dt: number) => { if (!bay.seen || e.lab || tale.on) return; const a = tale.cast.deckboy; if (a.goal) return; if (a.pos.distanceTo(hero.root.position) < 2) { a.look(hero.root.position); return } if ((stroll.t -= dt) > 0) return; stroll.i = (stroll.i + 1) % WALK.length; stroll.t = 1 + Math.random() * 3; a.goal = V3(WALK[stroll.i][0], 0, WALK[stroll.i][1]) }
  const light = (d: number, h: number, s = 0) => { const n = V3(PORT_FIRE.x - LIGHTHOUSE.x, 0, PORT_FIRE.z - LIGHTHOUSE.z).normalize(); return V3(LIGHTHOUSE.x + n.x * d + n.z * s, h, LIGHTHOUSE.z + n.z * d - n.x * s) }

  return {
    settle, tick, /** คนที่คุยได้ตอนนี้ */ get folk() { return (['lightman', 'deckboy', 'stranger'] as Villager[]).filter(v => tale.cast[v].root.visible) },
    chat: function* (v: Villager): Script { const a = tale.cast[v], g = a.goal, T = TALK[v]!, L = bay.clear ? T.after : bay.called ? T.called : T.before; a.goal = undefined; a.look(hero.root.position); hero.turn(a.pos); yield .2; yield* tale.talk(v, L[gossip++ % L.length], .8); if (g) stroll.t = 1 },
    /** มาถึงเมืองท่าครั้งแรก */
    arrive: function* (): Script {
      settle(); for (const v of PORTFOLK) tale.cast[v].show(true)
      tale.cut(V3(-9, 15, -40), V3(0, 2, 6), V3(-5, 11, -33), V3(0, 1, 14), 9, 54); yield* tale.tell('เมืองท่าม่านหมอก')
      tale.cut(V3(7, 5, 26), V3(0, .6, 46), V3(4, 3.6, 31), V3(0, .8, 52), 8, 50); yield* tale.tell('ท่าเรือว่างเปล่า… เรือสีดำไม่อยู่แล้ว')
      hero.place(V3(0, 0, -24), 0); const a = tale.cast.lightman; a.place(1, -21.6, Math.PI + .4); a.look(hero.root.position)
      yield* tale.talk('lightman', 'มาหาเรือดำใช่ไหม ช้าไปคืนเดียวเอง มันถอยออกไปลอยลำในหมอกแล้ว', .7)
      tale.cut(light(15, 3, 5), light(0, 5.5), light(12, 2.4, 4), light(0, 7), 8, 50); yield* tale.say('คนเฝ้าประภาคาร', 'มันจะเข้าฝั่งก็ต่อเมื่อเห็นสัญญาณจากประภาคาร แต่คนไร้เงาขนของข้าไปหมด', .68)
      tale.cut(V3(17, 3.2, .5), V3(29, 1.8, -5), V3(20.5, 2.6, -1.4), V3(31, 1.8, -5), 8, 48); yield* tale.say('คนเฝ้าประภาคาร', 'แตรเรือ เลนส์ แล้วก็ไฟวิญญาณ อยู่บนชายฝั่งทางตะวันออกทั้งสามอย่าง', .68)
      yield* tale.talk('charmer', 'แวะมาก่อนสิ เครื่องรางชิ้นเดียวช่วยชีวิตคนได้ทั้งคนนะ', .35); tale.hush()
    },
    beach: function* (): Script {
      tale.cut(V3(-44, 4.6, 12), V3(-27, 2.6, 34), V3(-40, 3.6, 15), V3(-25, 3, 36), 8, 54); yield* tale.tell('ชายฝั่งเรือดำ')
      const [x, z] = DIALS[0]; tale.cut(V3(x - 6, 2.6, z - 4), V3(x, 1.8, z), V3(x - 4, 2.2, z - 3), V3(x, 2, z), 7, 44); yield* tale.tell('เสาหินรูปจันทร์… น้ำทั้งอ่าวขึ้นลงตามมัน')
    },
    /** ธงตรงครบ กัปตันปรากฏตัว */
    flags: function* (): Script {
      const P = POLES[1]; tale.cut(V3(P[0] - 5, 2, P[1] - 9), V3(P[0], 3.4, P[1]), V3(P[0] - 3, 1.8, P[1] - 7), V3(P[0], 3.8, P[1]), 5, 50); yield* tale.tell('ธงสามผืนโบกพร้อมกัน… คำสั่งเรียกกัปตัน')
      captain.asleep = false; captain.reset(); hero.place(V3(WRECK.x + 1, 0, WRECK.z - 11.5), 0); tale.cut(V3(WRECK.x + 5, 2.2, WRECK.z - 7), V3(WRECK.x, 1.7, WRECK.z), V3(WRECK.x + 3, 1.7, WRECK.z - 5), V3(WRECK.x, 2, WRECK.z), 6, 44); sfx.play('roar', { pos: captain.pos, pitch: .8, vol: .7 }); e.shake(.4)
      yield* tale.say('กัปตันไร้เงา', 'ใครชักธงของข้า… เจ้าเองรึ อัศวินที่ควรตายไปแล้ว', .5); tale.hush()
    },
    /** ครบสามอย่าง: จุดประภาคาร เรือดำแล่นเข้ามา */
    call: function* (): Script {
      settle(); const at = light(4.6, 0, -1.2); hero.place(at, Math.atan2(LIGHTHOUSE.x - at.x, LIGHTHOUSE.z - at.z)); const a = tale.cast.lightman; a.look(at); a.root.rotation.y = a.face; yield* tale.talk('lightman', 'ครบแล้ว! ถอยไปหน่อย ข้าจะจุดมันเดี๋ยวนี้ล่ะ', .8, 'joy'); tale.hush()
      tale.cut(light(17, 2.6, 6), light(0, 7), light(20, 4, 7), light(0, 9), 5, 54); yield .5; port.shine(true); sfx.play('holy'); sfx.play('chargeUp', { vol: .7 }); yield* tale.tell('แสงประภาคารพุ่งทะลุม่านหมอก')
      port.set(true, false); tale.cut(V3(-9, 4, 34), V3(20, 4, 90), V3(-10, 5, 38), V3(11, 4.5, 57), 9, 54); sfx.play('roar', { pitch: .45, vol: .6 }); yield 1.4; yield* tale.tell('เรือสีดำแล่นตามแสงเข้ามา… ไม่มีใครถือท้ายสักคน'); yield () => port.docked; e.shake(.35); sfx.play('rumble'); yield 1
    },
    /** ขึ้นเรือครั้งแรก: คราเคนโผล่จากใต้ท้องเรือ */
    rise: function* (): Script {
      kraken.reset(); hero.place(V3(0, 0, SHIP_IN.z + 4), 0); tale.cut(V3(-9, 6, -17), V3(0, 1, 2), V3(-5, 4.6, -14), V3(0, 1, 6), 6, 52); yield* tale.tell('บนเรือไม่มีใครเลย… มีแต่เสียงไม้ลั่น')
      sfx.play('rumble'); e.shake(.7); tale.cut(V3(-7.5, 3, -5), V3(1, 3, 20), V3(-6.5, 2.6, -1), V3(1, 5.2, 24), 5.5, 60); for (let i = 0; i <= 80; i++) { kraken.peek(Math.min(1, i / 70)); if (i === 34) { sfx.play('roar', { pitch: .5 }); e.shake(.8) } yield .03 }
      yield* tale.tell('บางอย่างใต้ท้องเรือตื่นแล้ว')
    },
    /** พายุสงบ */
    calm: function* (): Script {
      hud.curtain(true, '#fff'); yield .8; e.toShip(); hero.place(V3(0, 0, 2), Math.PI); hud.curtain(false); tale.cut(V3(7, 7, 13), V3(0, 3, -6), V3(5, 5.4, 10), V3(0, 2.4, -10), 8, 54); sfx.play('holy'); yield* tale.tell('พายุสงบ ฟ้าเปิดเป็นครั้งแรกในรอบหลายคืน')
      tale.cut(V3(2.4, 2.4, -10), V3(CABIN.x, 1.6, CABIN.z), V3(1.4, 2, -13), V3(CABIN.x, 1.6, CABIN.z), 6, 46); yield* tale.tell('เหลือแต่ห้องท้ายเรือที่ยังปิดอยู่')
    },
    /** ห้องท้ายเรือ: มาช้าไปก้าวเดียว */
    late: function* (): Script {
      hero.place(V3(CABIN.x, 0, CABIN.z + 1.6), Math.PI); tale.cut(V3(2.6, 2.1, CABIN.z + 5.6), V3(0, 1.3, CABIN.z), V3(1.5, 1.7, CABIN.z + 4.4), V3(0, 1.3, CABIN.z), 6, 42); sfx.play('thud', { vol: .7 }); yield 1.4
      const R = (x: number, y: number, z: number) => V3(ROOM.x + x, ROOM.y + y, ROOM.z + z); ship.room.visible = true; tale.cut(R(1.5, 2.1, 2.5), R(-.2, 1.1, -.5), R(.9, 1.9, 2.1), R(-.2, 1.1, -.4), 7, 46); yield* tale.tell('ในห้องไม่มีใคร… แต่เทียนบนโต๊ะยังลุกอยู่')
      tale.cut(R(.35, 1.85, .95), R(-.02, 1.02, .08), R(.2, 1.62, .72), R(-.04, 1.02, .08), 9, 40);       yield* tale.tell('ผ้าผูกผมของเจ้าหญิงวางทับกระดาษไว้หนึ่งแผ่น'); yield* tale.say('ลายมือของเจ้าหญิง', 'ถ้าเป็นเจ้า… ราชาปีศาจพาข้าข้ามทะเลไปแล้ว ข้ายังไม่เป็นอะไร', 0); tale.hush(); ship.room.visible = false
      tale.cut(V3(-6, 4.4, 8), V3(0, 1.2, 22), V3(-4, 3.4, 11), V3(0, 1.6, 40), 8, 50); yield* tale.tell('เจ้ามาช้าไปก้าวเดียว'); hud.curtain(true, '#000'); yield .9
      e.toPort(); settle(); hero.place(V3(0, 0, 41.5), Math.PI); const L = tale.cast.lightman, B = tale.cast.deckboy, C = tale.cast.charmer; L.place(.9, 39, 0); B.place(-1.1, 39.2, .2); C.place(0, 37.6, 0); for (const a of [L, B, C]) a.look(hero.root.position); hud.curtain(false)
      B.act('Cheer', 1); tale.cut(V3(7, 3, 45), V3(0, 1.1, 40), V3(5.6, 2.6, 43.8), V3(0, 1.1, 40), 6, 46); yield 1.2; yield* tale.talk('deckboy', 'หมอกหายแล้ว! เห็นทะเลหมดเลย!', .7, 'joy'); yield* tale.talk('lightman', 'นางไปแล้วสินะ… แต่เรือลำนี้ไม่มีเจ้าของแล้ว ท่านเอาไปเถอะ', -.6, 'calm')
      tale.cut(V3(-10, 5, 38), V3(10, 5, 56), V3(-8, 4, 40), V3(14, 6, 57), 8, 52); yield* tale.say('คนเฝ้าประภาคาร', 'มันข้ามทะเลไปฝั่งของราชาปีศาจได้ พวกเราจะซ่อมใบเรือรอไว้ให้', .68); tale.hush(); hud.curtain(true, '#000'); yield .6
    },
    /** จุดที่ยืนหลังจบฉากท้ายเรื่อง */ after: V3(0, 0, PIER_END.z - 7), lairs: { captain: WRECK, crab: CAPE, flame: FLAME },
  }
}
