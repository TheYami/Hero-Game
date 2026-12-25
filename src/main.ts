import './style.css'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { buildKingdom, PYRE } from './kingdom.ts'
import { Story, type Chapter } from './story.ts'
import { ARENA_SPAWN, buildArena, GATE } from './arena.ts'
import { BOSS, BOSS_NAME, KingSlime } from './boss.ts'
import { Cinders, LEVEL_MAX, needOf, POINTS, spentOf, type Build, type StatKey } from './growth.ts'
import { Horde, RUINS } from './horde.ts'
import { Hud, KEY_SVG } from './hud.ts'
import { Inventory, type ArmId, type SetId } from './gear.ts'
import { Menu, type Bout, type BoutId } from './menu.ts'
import { DemonKing, KING } from './foe.ts'
import { shootItems } from './thumbs.ts'
import { bindInput, camKeys, gate, look, phone, pollPad, take } from './input.ts'
import { Touch } from './touch.ts'
import { impact, skillFx } from './fx.ts'
import { GRADE, MOODS, sky, softDot } from './look.ts'
import { press, setGrassDensity, wind } from './nature.ts'
import { OUTFITS, ROYAL, type OutfitId } from './outfit.ts'
import { Player } from './player.ts'
import { Sfx } from './sfx.ts'
import { buildWorld, DOOR_Z, FIRE, relic } from './world.ts'
import { DAWNBLADE, SWORD_SHIELD, WEAPONS, type WeaponId } from './weapons.ts'
import { divine } from './divine.ts'
import type { Element } from './boss.ts'
import { Brood } from './brood.ts'
import { collide } from './island.ts'
import { buildForest, CAGE, forestMap, HEARTHS, KING_DOOR, KINDS, LAIR, signpost, WOOD_FIRE, WOOD_IN } from './forest.ts'
import { chartOf, MiniMap, type Spot } from './minimap.ts'
import { Riddles } from './riddles.ts'
import { ElementFx, KNIGHT, KNIGHTS, SlimeKnight } from './slimeknight.ts'
import { Tale, type Script, type Villager } from './tale.ts'
import { waveMat } from './slimefx.ts'

/** จี้ของเจ้าหญิง */
const PENDANT_SVG = '<svg viewBox="0 0 32 32"><path d="M4 3c2 9 7 13 12 14 5-1 10-5 12-14" stroke="#ffd87a" stroke-width="1.800" fill="none"/><circle cx="16" cy="22" r="7" fill="#ffcf5a" stroke="#8a5a14" stroke-width="1.200"/><path d="M16 27l-4.500-4.500a2.700 2.700 0 0 1 4.500-3 2.700 2.700 0 0 1 4.500 3z" fill="#ff6aa0"/></svg>'

const canvas = document.getElementById('view') as HTMLCanvasElement
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x1a1240, .006)
const camera = new THREE.PerspectiveCamera(50, 1, .1, 1200)
// ภาพกลางแบบ HDR ลบรอยหยัก 4 เท่า
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: phone ? 2 : 4 })); composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .38, .55, .95); composer.addPass(bloom); composer.addPass(new OutputPass()); const grade = new ShaderPass(GRADE); composer.addPass(grade)

// แสงหลักเปลี่ยนตามโซน (ดู MOODS ใน look.ts)
const hemi = new THREE.HemisphereLight(); scene.add(hemi)
const star = new THREE.DirectionalLight(); star.castShadow = true
star.shadow.mapSize.setScalar(phone ? 1024 : 2048); Object.assign(star.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); star.shadow.bias = -.0005; star.shadow.normalBias = .04
scene.add(star)
const heavens = sky(); scene.add(heavens.group, heavens.cloud)
const ENV = { camp: heavens.bakeEnv(renderer, MOODS.camp), arena: heavens.bakeEnv(renderer, MOODS.arena), kingdom: heavens.bakeEnv(renderer, MOODS.kingdom), siege: heavens.bakeEnv(renderer, MOODS.siege), ruins: heavens.bakeEnv(renderer, MOODS.ruins), forest: heavens.bakeEnv(renderer, MOODS.forest) }

const MODELS = ['wall', 'wall_doorway', 'wall_broken', 'wall_half', 'pillar_decorated', 'column', 'torch_mounted', 'banner_patternA_red', 'floor_tile_large', 'floor_tile_small_broken_A', 'floor_tile_small_weeds_A', 'barrel_small', 'chest']
const bar = document.getElementById('loading')!
const manager = new THREE.LoadingManager(); manager.onProgress = (_, a, b) => bar.style.setProperty('--p', String(a / b))
const loader = new GLTFLoader(manager)
const load = (u: string) => loader.loadAsync(u)

// ?prologue ท้ายที่อยู่เว็บ = เล่นบทเปิดเรื่องใหม่ (?prologue=night / king / prayer เริ่มที่บทนั้น)
// ?test = ห้องทดสอบ (เข้าได้จากปุ่มลับในเมนูหลัก) ของครบ ตั้งสเตตัสเอง เลือกบอสที่ประตู · ใช้เซฟแยก ไม่แตะเนื้อเรื่อง
const query = new URLSearchParams(location.search), ask = query.get('prologue'), lab = query.has('test')
/** มาจากการกดเริ่มเกมใหม่: เข้าเรื่องเลยไม่ต้องผ่านเมนูอีก */
const straight = sessionStorage.getItem('hero3d-go') === 'new'; sessionStorage.removeItem('hero3d-go')
const SAVE_KEY = lab ? 'hero3d-test' : 'hero3d-save'
const save: { slimeDead?: boolean; weapon?: WeaponId; outfit?: OutfitId; outfits?: OutfitId[]; story?: Chapter; worn?: Inventory['worn']; bag?: Inventory['bag']; build?: Build; level?: number; exp?: number; /** ระบบเก่า: ถ่านไฟที่ถืออยู่ */ embers?: number; /** EXP ที่ทำตกไว้ */ lost?: { x: number; z: number; n: number; zone?: Zone }
  /** ป่าสไลม์: ชิ้นส่วนกุญแจ ประตูเปิดแล้ว ปราบราชาแล้ว ได้จี้แล้ว เคยเข้าป่าแล้ว ถ่านไฟที่เก็บแล้ว · hearth = กองไฟที่พักล่าสุด · arms = อาวุธหายาก */
  keys?: Element[]; door?: boolean; king?: boolean; pendant?: boolean; wood?: boolean; caches?: string[]; hearth?: Zone; arms?: WeaponId[]
  /** ผนึกที่แก้แล้ว หัวเสาที่เก็บได้/ใส่แล้ว พักที่กองไฟไหน กองไหนจุดแล้ว (ลำดับใน HEARTHS) · woods = รุ่นของป่า */
  seals?: Element[]; orbs?: string[]; poles?: string[]; rest?: number; lit?: number[]; woods?: number } = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}')
const writeSave = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save))
// ป่ารุ่นใหม่ (มีปริศนาและชาวบ้าน): เซฟที่เคยผ่านป่าเก่าให้เริ่มป่าใหม่ เลเวล แต้ม และของทั้งหมดอยู่ครบ
if (!lab && save.woods !== 2) { if (save.wood) { localStorage.setItem('hero3d-save-old', JSON.stringify(save)); for (const k of ['keys', 'door', 'king', 'pendant', 'wood', 'caches'] as const) delete save[k] } save.woods = 2; if (save.story) writeSave() }

// กองไฟในป่าต้องจุดเอง: เซฟที่เคยพักในป่าแล้วนับว่าจุดกองนั้นไว้ (กองกลางป่าไม่มีแล้ว ย้ายไปกองหน้าทางเข้า)
if (!save.lit) { if ((save.rest ?? 0) >= HEARTHS.length) save.rest = 0; save.lit = save.hearth === 'forest' ? [save.rest ?? 0] : [] }

type Zone = 'camp' | 'arena' | 'kingdom' | 'siege' | 'ruins' | 'forest'
const chapter: Chapter = lab ? 'done' : ask !== null ? (['night', 'king', 'prayer'].includes(ask) ? ask as Chapter : 'day') : save.story ?? 'day'
const CAMP_START = new THREE.Vector3(1.1, 0, 2.2), CAMP_FACE = Math.atan2(-1.1, -2.2)
const DOOR_FRONT = new THREE.Vector3(0, 0, DOOR_Z + 2), FIRE_SIDE = new THREE.Vector3(0, 0, 2)
const HOME_START = PYRE.clone().add(new THREE.Vector3(1.3, 0, 2)), HOME_FACE = Math.atan2(-1.3, -2)
const homeFire = () => HEARTHS[save.lit!.includes(save.rest ?? -1) ? save.rest! : save.lit![0] ?? 0], woodStart = () => homeFire().clone().add(new THREE.Vector3(-1.3, 0, -2)), WOOD_FACE = Math.atan2(1.3, 2), CITY_EXIT = new THREE.Vector3(0, 0, 22.4), WOOD_EXIT = WOOD_IN.clone().add(new THREE.Vector3(0, 0, -5)), DOOR_STEP = KING_DOOR.clone().add(new THREE.Vector3(0, 0, -3.4))
const inWood = chapter === 'done' && !lab && save.hearth === 'forest' && save.lit!.length > 0, START = lab ? CAMP_START : inWood ? woodStart() : HOME_START, START_FACE = lab ? CAMP_FACE : inWood ? WOOD_FACE : HOME_FACE

async function start() {
  const [knight, ...props] = await Promise.all([load('models/Knight.glb'), ...MODELS.map(m => load(`models/dungeon/${m}.glb`))])
  const models: Record<string, GLTF> = Object.fromEntries(MODELS.map((m, i) => [m, props[i]]))
  const world = buildWorld(models), arena = buildArena(); const kingdom = buildKingdom(), forest = buildForest(); scene.add(world.root, arena.root, kingdom.root, forest.root)
  const hero = new Player(knight); scene.add(hero.root, hero.blob, hero.trail.mesh, hero.trail.glow, impact.root, skillFx.root, divine.root, hero.ghosts, hero.cape.mesh, hero.whip.mesh)
  // ของที่ซ่อนอยู่ในซากเมือง
  const box = models.chest.scene.clone(true), lid = box.getObjectByName('chest_lid')!, altar = relic(new THREE.Vector3(-5.2, 0, 19.2), 0xffe08a, softDot()); box.position.set(8.4, 0, -11.4); box.rotation.y = -.5; box.traverse(o => { o.castShadow = o.receiveShadow = true }); kingdom.after.add(box, altar.root)
  const boss = new KingSlime(hero); boss.dead = !lab && !!save.king; boss.reset(); arena.root.add(boss.root, boss.fx) // ห้องซ้อมสู้ซ้ำได้เสมอ ในเนื้อเรื่องปราบแล้วไม่กลับมา
  const nextTown = signpost('เมืองท่าม่านหมอก'); nextTown.position.set(0, 0, -15.6); arena.root.add(nextTown)
  const hud = new Hud(BOSS_NAME), sfx = new Sfx()
  // ของสวมใส่กับกระเป๋า จำไว้ในเซฟ (เซฟเก่าเก็บเป็นชุดเดียวทั้งตัว)
  const owned = new Set<SetId>(lab ? [...Object.keys(OUTFITS) as OutfitId[], 'royal'] : ['wanderer', ...(save.outfits ?? []).filter(id => id in OUTFITS)]), arms = new Set<ArmId>(lab ? ['slimeWhip', 'dawnblade'] : save.arms), inv = new Inventory(owned, arms), old = save.outfit && owned.has(save.outfit) ? save.outfit : 'wanderer'
  inv.load(save.worn ?? { weapon: save.weapon ?? 'swordShield', helm: `${old}.helm`, armor: `${old}.armor`, cape: `${old}.cape` }, save.bag); hud.inv = inv
  /** ให้ตัวละครตรงกับของที่สวมอยู่ */
  const dress = () => { hero.wear({ helm: inv.look('helm'), armor: inv.look('armor'), cape: inv.look('cape') }); if (hero.weapon !== inv.weapon) hero.setWeapon(inv.weapon); hero.grow(save.build ?? {}, inv.bonus()) }
  let looks = ''
  inv.onChange = () => {
    save.worn = { ...inv.worn }; save.bag = [...inv.bag]; delete save.outfit; delete save.weapon; writeSave()
    const now = JSON.stringify(inv.worn); if (now === looks) { sfx.play('lock'); return } looks = now // แค่สลับช่องในกระเป๋า
    dress(); if (hero.sitting) { hero.refill(); const p = hero.root.position, c = hero.outfit.accent; skillFx.motes(p.clone().setY(.7), 26, c, 2.4, .5, .9, 1.4); skillFx.pulse(p, 1.8, c); sfx.play('guard') }
  }
  looks = JSON.stringify(inv.worn)
  /** ได้ชุดใหม่: ทั้งสามชิ้นลงกระเป๋า และขึ้นการ์ดชื่อชุด */
  const giveOutfit = (id: OutfitId) => { if (owned.has(id)) return; owned.add(id); save.outfits = [...owned] as OutfitId[]; inv.sync(); inv.onChange(); hud.loot(OUTFITS[id]); sfx.play('victory') }
  /** จุดที่มีชุดให้เก็บในแต่ละฉาก */
  const finds: { zone: Zone; at: THREE.Vector3; r: number; id: OutfitId; text: string; when?: () => boolean; show?: (there: boolean, dt: number) => void }[] = [
    { zone: 'ruins', at: box.position, r: 1.9, id: 'shadow', text: 'เปิดหีบ', show: (there, dt) => { lid.rotation.x += ((there ? 0 : -1.9) - lid.rotation.x) * Math.min(1, 5 * dt) } },
    { zone: 'ruins', at: altar.at, r: 2, id: 'holy', text: 'แตะแสง', show: there => { altar.light.visible = there; altar.tick(t) } },
    { zone: 'arena', at: arena.reward.at, r: 2.2, id: 'ember', text: 'หยิบถ่านไฟ', when: () => lab ? boss.dead || !!save.slimeDead : !!save.king, show: there => { arena.reward.root.visible = there } },
  ]
  for (const ev of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'gamepadconnected']) addEventListener(ev, () => sfx.unlock())
  hero.onSfx = (n, pitch) => sfx.play(n, { pos: hero.root.position, pitch })
  boss.onSfx = (n, at, vol, pitch) => sfx.play(n, { pos: at, vol, pitch })
  hero.place(START, START_FACE)
  const wipe = () => { for (const k of knights) k.reset(); fx.clear(); kingFx.clear() }
  bindInput(canvas); const touch = new Touch({ map: () => map.toggle() })

  // กล้องตามหลังแบบเกมแพลตฟอร์ม 3D: หมุนรอบตัวละคร ระยะซูมได้ ค่อย ๆ ไล่ตาม
  const cam = { yaw: .42, pitch: .38, dist: 8.5, zoom: 0, steep: 0, target: START.clone().setY(1.1), shake: 0 }
  let low = 0, dressed = 0, snug = 1, plotted = false
  const snapCam = () => { const cp = Math.cos(cam.pitch); camera.position.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist).add(cam.target); camera.lookAt(cam.target) }
  snapCam()
  const title = document.getElementById('title')!
  let zone: Zone = 'camp', started = false, rested = false, gearOpen = false, locked = false, busy = false, deathT = -1
  boss.onShake = v => { cam.shake = Math.max(cam.shake, v) }
  // ฟันโดน: หยุดจังหวะสั้น ๆ กับกล้องสะเทือนนิด ให้รู้ว่าโดนจริง
  // สกิลโดน: หยุดนานกว่า แล้วสโลว์ต่ออีกครู่
  let hitstop = 0, slowmo = 0
  const onHit = (light = false) => {
    if (light || hero.weapon.ward) { hitstop = Math.max(hitstop, light ? .03 : .045); cam.shake = Math.max(cam.shake, .2); return }
    const heavy = hero.state === 'bash' || hero.state === 'slam' || (hero.state === 'attack' && hero.swingDamage / hero.max.atk >= 80)
    hitstop = heavy ? .11 : .07; if (heavy) slowmo = .2; cam.shake = Math.max(cam.shake, heavy ? .4 : .18)
  }
  boss.onHit = () => onHit()
  // ปีศาจ: กองทัพในบทเปิดเรื่อง และพวกที่หลงเหลือในซากเมือง
  const shakeCam = (v: number) => { cam.shake = Math.max(cam.shake, v) }
  const stage = { sfx: (n: Parameters<Sfx['play']>[0], pos: THREE.Vector3, vol?: number, pitch?: number) => sfx.play(n, { pos, vol, pitch }), shake: shakeCam, hit: (light?: boolean) => onHit(light && !!story?.on), col: kingdom.col }
  const horde = new Horde(hero, stage), cinders = new Cinders(), haven = { x: PYRE.x, z: PYRE.z, r: 11 }; scene.add(horde.mesh, cinders.root); let slams = 0
  // ---------- EXP และเลเวล ----------
  const growing = () => !lab && !story?.on && (zone === 'ruins' || zone === 'forest' || zone === 'arena') // ห้องซ้อมกับบทเปิดเรื่องไม่ได้และไม่เสีย EXP
  const city = () => zone === 'ruins' && !story?.on
  // ---------- ป่าสไลม์ ----------
  const woodStage = { ...stage, hit: (light?: boolean) => onHit(light), col: forest.col }, brood = new Brood(hero, woodStage), fx = new ElementFx(hero, woodStage), kingFx = new ElementFx(hero, { ...stage, col: arena.col }), knights = KINDS.map(k => new SlimeKnight(k, hero, woodStage, fx, forest.root)), woodHaven = HEARTHS.map((f, i) => ({ x: f.x, z: f.z, r: i ? 12 : 14 })), riddles = new Riddles(hero, forest.col, woodStage), map = new MiniMap(), charts = { forest: forestMap(), city: chartOf(kingdom.col, 26) }
  forest.root.add(brood.root, fx.root, riddles.root); arena.root.add(kingFx.root); boss.magic = kingFx; kingFx.mul = BOSS.blade / KNIGHT.wave
  for (const k of knights) if (save.keys?.includes(k.k)) { k.dead = true; k.reset() }
  if (lab) riddles.bare(); else { riddles.load([...new Set([...save.seals ?? [], ...save.keys ?? []])], save.orbs ?? [], save.poles ?? []); for (const k of save.keys ?? []) riddles.free(k, true); for (const k of knights) { k.sealed = !riddles.done.has(k.k); k.harden(save.keys?.length ?? 0) } }
  forest.kindle(save.lit!, true)
  riddles.onChange = () => { save.orbs = [...riddles.orbs]; save.poles = [...riddles.placed]; writeSave() }
  forest.set(save.keys ?? [], !!save.door, true); const tale = new Tale(hero, sfx, forest.root), foe = () => knights.find(k => k.active)
  // ---------- ชาวบ้าน: ถูกขังอยู่ในลานของอัศวิน ช่วยได้แล้วมาอยู่ที่กองไฟ ----------
  const HELD: Record<Element, Villager> = { fire: 'child', ice: 'lumber', shock: 'fisher' }, REST_AT: Record<Villager, [number, number]> = { baker: [2.5, .3], child: [2.3, 1.75], fisher: [2.5, -1.5], lumber: [1, 2.9] }, folkCol = {} as Record<Villager, [number, number, number]>
  for (const v of Object.keys(REST_AT) as Villager[]) forest.col.circles.push(folkCol[v] = [1e4, 0, .34])
  const captive = (v: Villager) => KINDS.find(k => HELD[k] === v && !save.keys?.includes(k)), atCamp = () => (Object.keys(REST_AT) as Villager[]).filter(v => !captive(v))
  const settle = tale.settle = () => {
    for (const v of Object.keys(REST_AT) as Villager[]) {
      const a = tale.cast[v], k = captive(v); if (lab) { a.show(false); continue } a.show(true); a.goal = undefined
      if (k) { a.feel('fear').place(CAGE[k].x, CAGE[k].z, Math.atan2(LAIR[k].x - CAGE[k].x, LAIR[k].z - CAGE[k].z), .3); a.idle = 'Float' } else { const [x, z] = REST_AT[v]; a.feel().place(WOOD_FIRE.x + x, WOOD_FIRE.z + z, Math.atan2(-x, -z)); a.idle = 'Idle' }
      a.play(a.idle, 0); folkCol[v][0] = k ? 1e4 : WOOD_FIRE.x + REST_AT[v][0]; folkCol[v][1] = WOOD_FIRE.z + REST_AT[v][1]
    }
  }
  /** อัศวินที่เพิ่งล้ม: รอเก็บกุญแจแล้วไปช่วยคน */
  let freed: Element | undefined, gossip = 0
  /** ระดับของป่า: เลเวลเกินแล้วลูกกระจ๊อกให้ EXP น้อยลงเรื่อย ๆ */
  const WOOD_LEVEL = 6
  // ---------- ห้องทดสอบ: ศัตรูที่เลือกสู้ ----------
  const demon = lab ? new DemonKing(hero, stage).addTo(scene) : undefined; let bout: BoutId | undefined, won = false
  const duel = () => bout === 'king' && zone === 'siege' && !won ? { pos: demon!.pos, focus: demon!.pos.clone().setY(2.1), hitR: 1.2 } : null
  /** เก็บทุกอย่างของไฟต์ที่แล้ว */
  const endBout = () => { bout = undefined; won = false; locked = false; wipe(); divine.clear(); boss.dead = false; boss.reset(); if (demon) { demon.rest(); demon.free(); demon.show(false) } }
  const win = (text?: string) => { won = true; locked = false; if (text) { hud.banner(text, 'win'); setTimeout(() => sfx.play('victory'), 600) } }
  const camp = () => travel('camp', DOOR_FRONT, Math.PI, () => { endBout(); hero.refill() })
  const fight = async (id: BoutId) => {
    const L = id === 'slime' || id === 'king' ? null : LAIR[id], f = L ? Math.atan2(WOOD_FIRE.x - L.x, WOOD_FIRE.z - L.z) : 0, at = L ? new THREE.Vector3(L.x + Math.sin(f) * 13, 0, L.z + Math.cos(f) * 13) : id === 'slime' ? ARENA_SPAWN : new THREE.Vector3(0, 0, -2.6)
    await travel(L ? 'forest' : id === 'slime' ? 'arena' : 'siege', at, L ? f + Math.PI : Math.PI, () => {
      endBout(); bout = id; hero.respawn(at, Math.PI); for (const k of knights) { k.dead = k.k !== id; k.reset() }
      if (id === 'king') { demon!.show(true).place(0, -10.5, 0); demon!.idle = 'Idle'; demon!.play('Idle', 0) }
    })
    if (id === 'king' && bout === 'king') { demon!.fight(); sfx.play('roar', { pos: demon!.pos }); shakeCam(.6) }
  }
  brood.onSlain = (at, exp) => { gainExp(Math.max(1, Math.round(exp * hero.max.find * Math.max(.05, 1 - .25 * Math.max(0, save.level! - WOOD_LEVEL))))); cinders.release(at, exp > 10 ? 10 : 4) }
  // ของที่ตกจากตัวใหญ่: เด้งขึ้น ลอยครู่หนึ่ง แล้วพุ่งเข้าหาตัว
  const falls: { o: THREE.Group; t: number; from: THREE.Vector3; got: () => void }[] = []
  const fall = (at: THREE.Vector3, color: number, art: THREE.Object3D, got: () => void) => { const o = new THREE.Group(), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(2.2); o.add(art, halo); o.position.copy(at).setY(1); scene.add(o); falls.push({ o, t: 0, from: at.clone().setY(1), got }) }
  const shard = (color: THREE.ColorRepresentation) => { const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .25 }), ring = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 10, 24, 2.3), gold), gem = new THREE.Mesh(new THREE.OctahedronGeometry(.17), new THREE.MeshPhysicalMaterial({ color, roughness: .1, clearcoat: 1, emissive: color, emissiveIntensity: .7 })); ring.rotation.z = .42; ring.position.y = -.12; gem.position.y = .1; const spike = new THREE.Mesh(new THREE.ConeGeometry(.07, .24, 8), gold); spike.position.y = .32; g.add(ring, gem, spike); return g }
  const tickFalls = (dt: number) => { for (const f of [...falls]) { f.t += dt; const p = hero.root.position, k = THREE.MathUtils.clamp((f.t - 1.7) / .5, 0, 1); f.o.position.copy(f.from).setY(1 + 1.1 * Math.sin(Math.min(1, f.t / .8) * Math.PI / 2) + Math.sin(f.t * 3) * .08).lerp(p.clone().setY(p.y + 1), k * k); f.o.rotation.y += dt * (2 + k * 12); if (k >= 1) { f.o.removeFromParent(); falls.splice(falls.indexOf(f), 1); f.got() } } }
  const art = (k: string, svg: string) => `<span class="art ${k}">${svg}</span>`
  for (const k of knights) k.onDefeat = at => {
    if (lab) { fx.clear(); win(`ล้ม${k.name}ได้แล้ว`); return }
    save.keys = [...(save.keys ?? []), k.k]; locked = false; fx.clear(); gainExp(Math.round(KNIGHT.exp * hero.max.find)); cinders.release(at, 20)
    fall(at, KNIGHTS[k.k] && LAIR[k.k] ? { fire: 0xff5a2a, ice: 0x6ad4ff, shock: 0xffe24a }[k.k] : 0, shard({ fire: 0xff4a1a, ice: 0x5ac8ff, shock: 0xffd42a }[k.k]), () => { forest.set(save.keys!, !!save.door); hud.got('ได้ชิ้นส่วนกุญแจ', { fire: 'เสี้ยวเพลิง', ice: 'เสี้ยวน้ำแข็ง', shock: 'เสี้ยวอัสนี' }[k.k], art(k.k, KEY_SVG)); sfx.play('victory'); freed = k.k; for (const o of knights) o.harden(save.keys!.length) })
  }
  const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const lead = () => { hud.curtain(false); cam.yaw = hero.facing + Math.PI; cam.target.copy(hero.root.position).setY(1.1); snapCam() }
  /** ให้ผู้เล่นกับชาวบ้านยืนคุยกันข้างกองไฟ */
  const meet = (v: Villager, d = 1.5) => { const a = tale.cast[v], [x, z] = REST_AT[v], n = Math.hypot(x, z), at = V3(WOOD_FIRE.x + x + x / n * d, 0, WOOD_FIRE.z + z + z / n * d); hero.place(at, Math.atan2(a.pos.x - at.x, a.pos.z - at.z)); a.look(at); a.root.rotation.y = a.face }
  /** เข้าป่าครั้งแรก: เจอชาวบ้านที่หนีรอดมาได้ */
  const woodScene = function* (): Script {
    tale.cut(V3(4, 3.4, -84), V3(0, 1.2, -91), V3(1.5, 2.2, -86), V3(0, 1.1, -91), 6, 44); yield* tale.tell('รอยไหม้พาเจ้ามาถึงป่าสไลม์')
    tale.cut(V3(0, 15, -82), V3(0, 5, -36), V3(0, 24, -66), V3(0, 4, -10), 9, 58); yield* tale.tell('ในป่ามีรอยเท้า… ยังมีใครรอดอยู่')
    hud.curtain(true, '#000'); yield .5; settle(); meet('baker'); hud.curtain(false)
    yield* tale.talk('baker', 'ท่านอัศวิน!? ข้านึกว่าท่านตายไปในกองเพลิงแล้ว', .8, 'joy'); yield* tale.talk('baker', 'คืนนั้นพวกเราหนีเข้าป่ามาได้แค่หยิบมือ แต่ฝูงสไลม์มันตามมาจับไปทีละคน', -.8, 'sad')
    const C = CAGE.ice, L = LAIR.ice, k = 7 / Math.hypot(L.x - C.x, L.z - C.z), n = V3((L.x - C.x) * k, 0, (L.z - C.z) * k); tale.cut(V3(C.x + n.x, 2.6, C.z + n.z), V3(C.x, .9, C.z), V3(C.x + n.x * .55, 1.6, C.z + n.z * .55), V3(C.x, .9, C.z), 7, 42)
    yield* tale.say('คนขายขนมปัง', 'อัศวินสไลม์สามตนขังพวกเขาไว้ ทั้งเจ้าหนู คนตัดไม้ แล้วก็ยายชาวประมง'); tale.cut(V3(L.x - 8, 6, L.z - 9), V3(L.x, .5, L.z), V3(L.x - 6, 4.6, L.z - 8), V3(L.x, .5, L.z), 7, 46); yield* tale.say('คนขายขนมปัง', 'ตัวมันซ่อนอยู่ใต้ผนึก ต้องแก้ผนึกให้ได้ก่อน มันถึงจะยอมโผล่หัวออกมา')
    tale.cut(V3(KING_DOOR.x - 6, 2.2, KING_DOOR.z - 11), V3(KING_DOOR.x, 2.8, KING_DOOR.z), V3(KING_DOOR.x - 2, 1.8, KING_DOOR.z - 8), V3(KING_DOOR.x, 3, KING_DOOR.z), 7, 46); yield* tale.say('คนขายขนมปัง', 'ส่วนราชาของมันอยู่หลังประตูใต้ป่า ใครจะลงใต้ก็ต้องผ่านมันไป')
    yield* tale.talk('baker', 'ได้โปรดเถอะท่าน ช่วยพวกเขาด้วย', .8, 'sad')
  }
  /** ผนึกแตก: อัศวินผุดขึ้นมากลางลาน */
  const sealScene = function* (k: Element): Script {
    const L = LAIR[k], C = CAGE[k], n = V3(L.x - C.x, 0, L.z - C.z).normalize(), q = knights.find(o => o.k === k)!, at = (d: number, h: number, s = 0) => V3(L.x + n.x * d + n.z * s, h, L.z + n.z * d - n.x * s)
    tale.cut(at(8.5, 4.2, 3), at(0, .8), at(7, 2.6, 2.4), at(0, 1.4), 4.5, 46); yield .9; q.emerge(); yield () => q.up; yield .5
  }
  /** ช่วยคนออกจากก้อนเมือก */
  const freeScene = function* (k: Element): Script {
    const v = HELD[k], a = tale.cast[v], C = CAGE[k], L = LAIR[k], n = V3(L.x - C.x, 0, L.z - C.z).normalize(), f = Math.atan2(n.x, n.z)
    hud.curtain(true, '#000'); yield .4; hero.place(V3(C.x + n.x * 2.7, 0, C.z + n.z * 2.7), f + Math.PI); a.feel('fear').place(C.x, C.z, f, .3); a.idle = 'Float'; hud.curtain(false)
    tale.cut(V3(C.x + n.x * 5.4 + n.z * 2.4, 2.3, C.z + n.z * 5.4 - n.x * 2.4), V3(C.x, .9, C.z), V3(C.x + n.x * 4.4 + n.z * 2.2, 1.8, C.z + n.z * 4.4 - n.x * 2.2), V3(C.x, .9, C.z), 3, 42); yield .8; riddles.free(k); yield .55; a.place(C.x, C.z, f); a.idle = 'Idle'; a.act('Cheer', 1); yield 1.2
    if (k === 'fire') { yield* tale.talk(v, 'พี่อัศวิน! หนูรู้อยู่แล้วว่าพี่ต้องมา!', .7, 'joy'); yield* tale.talk(v, 'คืนนั้นหนูเห็นราชาปีศาจพาพี่เจ้าหญิงบินข้ามป่า พี่เขาโยนของวิบวับลงมาด้วย', -.7, 'calm'); yield* tale.talk(v, 'แต่ราชาสไลม์มันกลืนลงท้องไปแล้ว ต้องไปเอาคืนมานะ!') }
    else if (k === 'ice') { yield* tale.talk(v, 'หนาวเข้ากระดูกเลย… ขอบใจมากท่าน', .7, 'smile'); yield* tale.talk(v, 'ข้าตัดไม้ป่านี้มาทั้งชีวิต ประตูศิลาทางใต้ไม่เคยปิด จนราชาสไลม์มันมา', -.7, 'calm'); yield* tale.talk(v, 'ข้าวางฟืนไว้หน้าประตูนั่น จุดไฟพักให้หายเหนื่อยก่อนค่อยเข้าไปล่ะ') }
    else { yield* tale.talk(v, 'โอย… ผมยายตั้งไปหมดทั้งหัวแล้ว', .7, 'smile'); yield* tale.talk(v, 'ยายมาจากเมืองท่าม่านหมอก มีเรือสีดำมาเทียบท่าตั้งแต่คืนที่ฟ้าแดง', -.7, 'calm'); yield* tale.talk(v, 'คนบนเรือไม่มีเงาสักคน… พวกมันรอใครบางคนอยู่', undefined, 'fear') }
    tale.hush(); hud.curtain(true, '#000'); yield .5
  }
  /** จี้ในท้องราชาสไลม์ แล้วกลับไปหาชาวบ้าน */
  const pendantScene = function* (): Script {
    const p = hero.root.position.clone(), f = hero.facing
    tale.cut(p.clone().add(V3(Math.sin(f + .5) * 3, 1.5, Math.cos(f + .5) * 3)), p.clone().setY(1), p.clone().add(V3(Math.sin(f + .4) * 2.3, 1.35, Math.cos(f + .4) * 2.3)), p.clone().setY(1.05), 5, 40)
    yield* tale.tell('ในซากเมือก มีบางอย่างส่องแสงอยู่'); yield* tale.tell('จี้ของเจ้าหญิง… นางโยนมันลงมา ให้เจ้าตามรอยไป'); hud.curtain(true, '#000'); yield .7
    if (!save.lit!.includes(0)) save.lit!.push(0); forest.kindle(save.lit!, true); setZone('forest'); settle(); meet('child', 1.7); hero.turn(tale.cast.child.pos); hud.curtain(false); yield* tale.talk('child', 'นั่นไง! ของพี่เจ้าหญิงจริง ๆ ด้วย!', .8, 'joy')
    for (const v of ['baker', 'fisher', 'lumber'] as Villager[]) tale.cast[v].look(hero.root.position)
    yield* tale.talk('fisher', 'ถ้านางถูกพาลงใต้ ก็มีแต่เรือดำลำนั้นแหละ มันจะออกเมื่อหมอกลงจัด', .7, 'calm'); yield* tale.talk('lumber', 'ประตูเปิดแล้ว ทางลงใต้ไปเมืองท่าม่านหมอกโล่งแล้วล่ะ', -.6)
    yield* tale.talk('baker', 'พวกเราจะเฝ้ากองไฟรออยู่ตรงนี้ พานางกลับมาให้ได้นะ', .8, 'smile'); tale.hush(); hud.curtain(true, '#000'); yield .6
  }
  const endVision = () => { if (zone !== 'forest') setZone('forest'); settle(); brood.scatter(woodHaven); wipe(); hero.place(WOOD_FIRE.clone().add(V3(-1.3, 0, -2.6)), WOOD_FACE); lead(); hud.curtain(false); save.pendant = true; if (!save.lit!.includes(0)) save.lit!.push(0); forest.kindle(save.lit!, true); save.rest = 0; save.hearth = 'forest'; writeSave(); hud.got('ได้ของสำคัญ', 'จี้ของเจ้าหญิง', art('ice', PENDANT_SVG)); sfx.play('victory') }
  /** คุยกับชาวบ้านที่กองไฟ */
  const chat = function* (v: Villager): Script {
    const a = tale.cast[v]; a.look(hero.root.position); hero.turn(a.pos); yield .2; const say = (t: string, side?: number) => tale.talk(v, t, side)
    if (v === 'baker') {
      const left = KINDS.filter(k => !riddles.done.has(k)), n = save.keys?.length ?? 0
      if (save.king) yield* say('ขนมปังก้อนนี้เก็บไว้ให้เจ้าหญิงนะ พานางกลับมากินด้วยกัน', .8)
      else if (n >= 3) yield* say('ได้กุญแจครบแล้ว! ประตูอยู่ใต้สุดของป่า มีฟืนวางให้จุดพักอยู่ข้างหน้า', .8)
      else if (!left.length) yield* say('ผนึกแตกหมดแล้ว เหลือแค่ปราบอัศวินของมัน ระวังตัวด้วยล่ะ', .8)
      else { const k = left[gossip++ % left.length]
        if (k === 'fire') { yield* say('ผนึกเพลิงอยู่ทางตะวันตก เอาไฟจากกลางลานไปจุดกระถางในป่าให้ครบสามใบ', .8); yield* say('ไฟในมือดับเร็วนัก ใบที่อยู่ไกลต้องต่อไฟจากกระถางที่จุดไว้แล้ว') }
        else if (k === 'ice') { yield* say('ผนึกน้ำแข็งอยู่ทางตะวันออก ดันก้อนน้ำแข็งแล้วมันจะไถลไปจนกว่าจะชน', .8); yield* say('ต้องให้มันไปหยุดบนแท่นทองให้ครบทั้งสองแท่น') }
        else { yield* say('ผนึกอัสนีอยู่ทางตะวันตกเฉียงใต้ หัวเสาหายไปสองอัน ฝูงสไลม์คงลากไปทิ้งแถวใต้ป่า', .8); yield* say('ใส่ครบแล้วหมุนเสาให้สายฟ้าวิ่งผ่านทุกต้น ก่อนไปจบที่แก่นตรงกลาง') } }
    } else if (v === 'child') yield* say(save.king ? 'โตขึ้นหนูจะปราบสไลม์ให้ได้แบบพี่เลย!' : 'ราชาสไลม์ชอบขโมยท่าของอัศวินมันมาใช้ หนูแอบเห็นด้วยแหละ!', .8)
    else if (v === 'lumber') yield* say(save.king ? 'ทางใต้หมอกหนา เดินตามป้ายไปนะท่าน' : 'มีถ่านไฟเก่าซ่อนอยู่ในป่านี้ห้าแห่ง ลองเดินออกนอกทางดูบ้าง', .8)
    else yield* say(save.king ? 'ถึงท่าเรือแล้ว อย่าเชื่อคนที่ไม่มีเงาเชียวนะ' : 'ราชาสไลม์ตัวใหญ่ก็จริง แต่ตอนมันมึนหลังกลิ้งชนขอบลานน่ะ ฟันได้เต็มที่เลย', .8)
  }
  // เซฟจากระบบเก่า (จ่ายถ่านไฟซื้อแต้ม): แต้มที่อัพไว้ยังอยู่ คิดเลเวลจากแต้มนั้น ถ่านไฟที่เหลือกลายเป็น EXP
  if (save.level === undefined) { save.level = 1 + Math.ceil(spentOf(save.build ?? {}) / POINTS); save.exp = save.embers ?? 0; delete save.embers }
  const climb = () => { while (save.level! < LEVEL_MAX && save.exp! >= needOf(save.level!)) { save.exp! -= needOf(save.level!); save.level!++ } if (save.level! >= LEVEL_MAX) save.exp = 0 }
  climb()
  const showExp = () => { hud.level = save.level!; hud.exp = save.exp ?? 0; hud.points = (save.level! - 1) * POINTS - spentOf(save.build ?? {}) }
  /** ได้ EXP: เต็มแล้วเลเวลอัพ (อาจขึ้นหลายเลเวล) เลือดกับสตามินาเต็ม ได้แต้มไปใช้ที่กองไฟ */
  const gainExp = (n: number) => {
    const from = save.level!; if (from >= LEVEL_MAX) return
    save.exp = (save.exp ?? 0) + n; hud.gain(n); climb()
    showExp(); writeSave(); if (save.level === from) return
    hero.hp = hero.max.hp; hero.st = hero.max.st; hud.levelUp((save.level! - from) * POINTS); const p = hero.root.position
    sfx.play('holy'); skillFx.motes(p.clone().setY(.4), 60, 0xffc860, 3, .6, 1.3, 2.2); skillFx.pulse(p, 3, 0xffd070); skillFx.flash(p, 0xffc060, 11)
  }
  // แผนที่เปลี่ยนรูปได้: กอง EXP ที่ตกอยู่ในเซฟเก่าต้องอยู่ในที่ที่เดินถึง
  if (save.lost?.zone === 'forest') { const q = new THREE.Vector3(save.lost.x, 0, save.lost.z); for (let i = 0; i < 8; i++) collide(q, 1, forest.col); save.lost.x = q.x; save.lost.z = q.z }
  const showLost = () => cinders.drop(save.lost && (save.lost.zone ?? 'ruins') === zone ? new THREE.Vector3(save.lost.x, 0, save.lost.z) : undefined)
  riddles.onSolve = k => { save.seals = [...riddles.done]; writeSave(); sfx.play('holy'); shakeCam(.4); tale.play(sealScene(k), lead) }
  settle()
  hud.build = save.build ?? {}; showExp(); showLost()
  horde.onSlain = (at, big) => { if (!growing()) return; const n = Math.round((big ? RUINS.brute.exp : RUINS.imp.exp) * hero.max.find); gainExp(n); cinders.release(at, big ? 14 : 5) }
  hud.onSpend = add => {
    const b: Build = { ...save.build }; for (const k of Object.keys(add) as StatKey[]) b[k] = (b[k] ?? 0) + add[k]!
    save.build = b; hud.build = b; showExp(); writeSave(); hero.grow(b, inv.bonus()); hero.refill()
    const p = hero.root.position; sfx.play('holy'); cinders.release((zone === 'forest' ? homeFire() : PYRE).clone().setY(.6), 24); skillFx.motes(p.clone().setY(.6), 50, 0xffa040, 2.6, .5, 1.2, 1.8); skillFx.pulse(p, 2.6, 0xffb050); skillFx.flash(p, 0xffa040, 10)
  }
  if (lab) hud.onSet = b => { save.build = b; hud.build = b; writeSave(); hero.grow(b, inv.bonus()); hero.refill(); sfx.play('lock') }
  hero.onQuake = v => { cam.shake = Math.max(cam.shake, v) }
  hero.targets = () => zone === 'arena' ? boss.targets() : zone === 'forest' ? [...knights.flatMap(k => k.targets()), ...brood.targets()] : story?.on ? story.targets() : duel() ? [{ p: demon!.pos, r: demon!.r }] : city() ? horde.targets() : []
  /** ดาเมจเป็นวงของผู้เล่น ส่งให้ทุกอย่างในฉาก */
  const blast = (at: THREE.Vector3, r: number, dmg: number, force: number) => { const key = ++slams + 1e6; if (zone === 'arena') boss.playerSlam(at, r, dmg); else if (zone === 'forest') { if (brood.smite(at, r, dmg, force, key) + knights.reduce((n, k) => n + k.smite(at, r, dmg, key), 0)) onHit() } else if (duel()) { if (demon!.smite(at, r, dmg, key)) onHit() } else if (city() && horde.smite(at, r, dmg, force, key)) onHit() }
  hero.onBurst = blast
  // R กระโดดฟาดพื้น: สั่นกล้องแรง ในลานบอสส่งดาเมจให้บอสและร่างแยก
  hero.onSlam = at => { cam.shake = Math.max(cam.shake, .75); hitstop = .06; blast(at, SWORD_SHIELD.slamR, hero.slamDmg, 7) }
  boss.onDefeat = () => { if (lab) win(); else { // ราชาสไลม์ตัวจริง: ได้แส้ แล้วเจอจี้ในตัวมัน
      save.king = true; arms.add('slimeWhip'); save.arms = [...arms] as WeaponId[]; inv.sync(); gainExp(Math.round(450 * hero.max.find)); cinders.release(boss.pos, 40)
      const w = hero.whip.handle.clone(true); w.traverse(x => { x.visible = true }); w.position.y = -.4; w.scale.setScalar(1.1); setTimeout(() => fall(boss.pos.clone(), 0xff9ad8, w, () => { hud.got('ได้อาวุธใหม่', WEAPONS.slimeWhip.name, `<img src="${hud.pics.slimeWhip}" alt="">`); sfx.play('victory'); vision = 4.6 }), 1800)
    }
    writeSave(); locked = false; hud.banner('ปราบราชาสไลม์ได้แล้ว', 'win'); setTimeout(() => sfx.play('victory'), 600) }

  let story: Story | undefined
  divine.sfx = (n, pos, vol, pitch) => sfx.play(n, { pos, vol, pitch }); divine.shake = v => { cam.shake = Math.max(cam.shake, v) }; divine.smite = (at, r, dmg, force, key) => story?.on ? story.smite(at, r, dmg, force, key) : !lab ? 0 : zone === 'arena' ? boss.smite(at, r, dmg, key) : zone === 'forest' ? knights.reduce((n, k) => n + k.smite(at, r, dmg, key), 0) : duel() ? demon!.smite(at, r, dmg, key) : 0
  const inCity = (z: Zone) => z === 'kingdom' || z === 'siege' || z === 'ruins'
  let vision = save.king && !save.pendant ? 2 : -1
  const colOf = () => zone === 'arena' ? arena.col : zone === 'forest' ? forest.col : zone === 'camp' ? world.col : kingdom.col
  const setZone = (z: Zone) => {
    kingdom.root.visible = inCity(z); kingdom.setState(z === 'siege' ? 'siege' : z === 'ruins' ? 'ruins' : 'day')
    zone = z; world.root.visible = z === 'camp'; arena.root.visible = z === 'arena'; forest.root.visible = z === 'forest'; locked = false
    applyMood(z); press.reset(); showLost(); nextTown.visible = !lab && !!save.king; waveMat.emissive.set(0xffffff)
  }
  const applyMood = (z: Zone) => {
    const m = MOODS[z]; heavens.setMood(m); scene.environment = ENV[z]; scene.environmentIntensity = m.env; scene.fog = new THREE.FogExp2(m.fog, m.dense ?? .008)
    hemi.color.set(m.hemiSky); hemi.groundColor.set(m.hemiGround); hemi.intensity = m.hemi; star.color.set(m.sun); star.intensity = m.sunPower
  }
  setZone(lab ? 'camp' : inWood ? 'forest' : 'ruins')
  // บทเปิดเรื่อง: สร้างอาณาจักรและตัวละครเฉพาะตอนที่ยังเล่นไม่จบ · ในเรื่องใส่ชุดตั้งต้นกับดาบโล่ จบแล้วคืนของเดิม
  title.classList.add('gone'); started = true
  if (chapter !== 'done') {
    story = new Story({
      scene, hero, hud, sfx, kingdom, setZone, omen: () => applyMood('siege'), shake: shakeCam, stage, horde,
      // ก่อนตาย = องครักษ์ผู้มีดาบเทพ · ฟื้นจากเถ้า = เหลือแค่ชุดพเนจรกับดาบโล่
      power: v => { divine.clear(); if (v) { hero.wearSet(ROYAL); hero.setWeapon(DAWNBLADE); hero.grow({}) } else { hero.wearSet(OUTFITS.wanderer); hero.setWeapon(WEAPONS.swordShield); hero.grow(save.build ?? {}, inv.bonus()); hero.refill() } },
      aimCam: yaw => { cam.yaw = yaw ?? hero.facing + Math.PI; cam.pitch = .34; cam.target.copy(hero.root.position).setY(1.1); cam.dist = 8.5; snapCam(); if (inCity(zone)) kingdom.clearCam(camera.position, cam.target); camera.lookAt(cam.target); look.manual = -1e9 },
      save: c => { save.story = c; writeSave() },
      // จบบทเปิดเรื่องด้วยชุดขาดกับดาบไหม้เสมอ อยากเปลี่ยนค่อยไปเปลี่ยนที่กองไฟ
      ending: () => { inv.wearAll('wanderer', 'swordShield'); hero.refill(); hud.bossName(BOSS_NAME); title.classList.remove('gone'); started = false },
    })
  }
  /** ย้ายที่แบบจอมืด */
  const travel = async (z: Zone, at: THREE.Vector3, face: number, before?: () => void) => {
    if (busy) return; busy = true; sfx.play('travel')
    await hud.fade(true); before?.(); setZone(z); hero.place(at, face); cam.yaw = face + Math.PI; cam.target.copy(at).setY(1.1); snapCam()
    await hud.fade(false); busy = false
  }

  hud.pics = shootItems(renderer, hero, ENV.camp, scene, lab); hero.place(START, START_FACE); dress(); hero.refill()
  const clock = new THREE.Clock(); let t = 0
  /** ถ่ายรูปบอสในฉากจริงไว้ทำการ์ดเลือก */
  const portrait = (id: BoutId) => {
    const L = id === 'slime' || id === 'king' ? null : LAIR[id]; setZone(L ? 'forest' : id === 'slime' ? 'arena' : 'siege'); hero.hidden = true; hero.root.visible = false; hero.cape.mesh.visible = false
    let at: THREE.Vector3, face: number, h: number, D: number
    if (L) { const k = knights.find(q => q.k === id)!; k.reset(); hero.place(new THREE.Vector3(L.x, 0, L.z + 14), 0); for (let i = 0; i < 20; i++) k.update(1 / 60); at = k.pos.clone(); face = Math.atan2(WOOD_FIRE.x - L.x, WOOD_FIRE.z - L.z); h = 1.42; D = 6; forest.tick(0, t, at) }
    else if (id === 'slime') { arena.reward.root.visible = false; hero.place(ARENA_SPAWN, Math.PI); boss.reset(); boss.start(); for (let i = 0; i < 95; i++) boss.update(1 / 60); at = boss.pos.clone(); face = 0; h = 1.7; D = 11 }
    else { demon!.show(true).place(0, -8, 0); demon!.idle = 'Idle'; demon!.play('Idle', 0); for (let i = 0; i < 30; i++) demon!.update(1 / 30); at = demon!.pos.clone(); face = 0; h = 1.9; D = 6.4 }
    const a = face + .45, sd = MOODS[zone].sunDir; camera.fov = 40; camera.aspect = 1.6; camera.updateProjectionMatrix(); camera.position.set(at.x + Math.sin(a) * D, h + .5, at.z + Math.cos(a) * D); camera.lookAt(at.x, h, at.z); heavens.group.position.copy(camera.position)
    star.position.set(at.x + sd[0], sd[1], at.z + sd[2]); star.target.position.set(at.x, 0, at.z); star.target.updateMatrixWorld()
    renderer.setPixelRatio(1); renderer.setSize(512, 320, false); composer.setPixelRatio(1); composer.setSize(512, 320); composer.render(); const pic = canvas.toDataURL('image/jpeg', .85)
    hero.hidden = false; endBout(); cam.shake = 0; setZone('camp'); hero.place(START, START_FACE); camera.fov = 50; const pr = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); resize(); return pic
  }
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
  addEventListener('resize', resize); resize()
  // เตรียม shader ของทั้งสองฉากไว้ก่อน จะได้ไม่กระตุกตอนเข้าห้องบอส
  for (const z of [...(story ? ['kingdom', 'siege'] : []), ...(lab ? ['siege', 'forest', 'arena', 'camp'] : inWood ? ['arena', 'ruins', 'forest'] : ['arena', 'forest', 'ruins'])] as Zone[]) {
    setZone(z); story?.warm(true); demon?.show(true).warmFx(true); horde.warm(true); if (z === 'arena') { boss.warm(); kingFx.warm() } if (z === 'forest') { hero.place(woodStart(), WOOD_FACE); cam.target.copy(woodStart()); snapCam(); brood.warm(woodStart()); fx.warm(); for (const k of knights) k.warm(true) } hero.warm(true); divine.warm(!!story || lab)
    renderer.setRenderTarget(composer.renderTarget1); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); composer.render()
  }
  hero.warm(false); story?.warm(false); horde.warm(false); divine.clear(); brood.clear(); fx.clear(); kingFx.clear(); settle(); for (const k of knights) k.warm(false); hero.place(START, START_FACE); cam.target.copy(START).setY(1.1); if (inWood) cam.yaw = START_FACE + Math.PI; snapCam(); boss.reset(); if (lab) endBout()
  // ---------- เมนูหลัก หยุดเกม และประตูเลือกบอส ----------
  const ZONES: Partial<Record<Zone, string>> = { forest: 'ป่าสไลม์' }, bouts: Bout[] = [...KINDS.map(k => ({ id: k, name: KNIGHTS[k].name, tint: { fire: '#ff6a3a', ice: '#6ad4ff', shock: '#ffe24a' }[k], mini: true })), { id: 'slime', name: BOSS_NAME, tint: '#ff8ad0', mini: false }, { id: 'king', name: 'ราชาปีศาจ', tint: '#ff4a2a', mini: false }]
  const menu = new Menu({
    sfx, dev: lab, bouts, saved: save.story === undefined ? undefined : chapter === 'done' ? `Lv ${save.level} · ${ZONES[save.hearth ?? 'ruins'] ?? 'ซากเมือง'}` : 'บทเปิดเรื่อง',
    fighting: () => !!bout, canPause: () => gate.open && !busy && !hero.dead,
    play: () => { if (story) { busy = true; gate.open = false; hud.fade(true).then(() => { busy = false; front = 0; hero.hidden = false; story!.begin(chapter) }) } else hero.stand() },
    fresh: () => { localStorage.removeItem(SAVE_KEY); sessionStorage.setItem('hero3d-go', 'new'); location.assign(location.pathname) },
    lab: () => location.assign(location.pathname + '?test'), quit: () => location.assign(location.pathname),
    fight: id => { const to = id ?? bout; if (to) fight(to) }, camp,
  })
  /** กล้องเมนูหลัก: 1 = ภาพกองไฟ, ไล่ไปหา 0 = กล้องหลังตัวละคร */
  let front = 0
  if (lab) { bouts.forEach(b => { b.pic = portrait(b.id) }); snapCam() }
  if (lab || ask !== null || straight || (save.story === undefined && chapter === 'done')) story?.begin(chapter)
  else { front = 1; if (story) hero.hidden = true; else hero.sit(inWood ? homeFire() : PYRE); menu.open('main') }
  bar.classList.add('done')

  const frame = (dt: number) => {
    t += dt
    pollPad(); const ck = camKeys()
    // หมุนกล้องเอง: คลิกขวาค้างลาก · ลูกศร · ก้านขวาจอย
    if (!locked) cam.yaw -= look.dx * .005 + ck.x * 2.4 * dt
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + look.dy * .004 + ck.y * 1.4 * dt, -.1, 1.2); look.dx = look.dy = 0
    cam.zoom = THREE.MathUtils.clamp(cam.zoom + look.zoom * .8, -4, 6); look.zoom = 0
    const wdt = hitstop > 0 ? dt * .08 : slowmo > 0 ? dt * .4 : dt; if (hitstop <= 0) slowmo -= dt; hitstop -= dt

    // ล็อกเป้าบอส: กล้องหมุนให้บอสอยู่ตรงหน้า ฟันกับกลิ้งหันเข้าหาบอส
    const p = hero.root.position, told = !!story?.on || tale.on, prey = tale.on ? null : told ? story!.prey() : zone === 'arena' && boss.active && !boss.dead ? boss : zone === 'forest' ? foe() ?? brood.nearest(locked ? 24 : 13) ?? null : duel() ? duel() : city() ? horde.nearest(locked ? 24 : 15) ?? null : null, canLock = !!prey
    if (take('lock')) { locked = !locked && canLock && p.distanceTo(prey.pos) < 32; if (locked) sfx.play('lock') }
    if (!canLock) locked = false
    touch.tick(hero, canLock, locked)
    horde.hold = brood.hold = locked
    // ระหว่างสู้บอส กล้องค่อย ๆ หมุนไปอยู่หลังเรามองไปทางบอสเอง (หยุดช่วยชั่วคราวเมื่อหมุนกล้องเอง)
    const fight = !!prey && !hero.dead && (told ? story!.duel : zone === 'arena' || !!foe() || !!duel()), manual = performance.now() - look.manual < 1500
    if (prey && (locked || (fight && !manual))) {
      const best = Math.atan2(p.x - prey.pos.x, p.z - prey.pos.z)
      let d = best - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d))
      const near = Math.hypot(p.x - prey.pos.x, p.z - prey.pos.z) < prey.hitR + 1.2
      cam.yaw += d * Math.min(1, (locked ? 6 : near ? .8 : 2) * dt)
      if (!manual) cam.pitch += (.5 - cam.pitch) * Math.min(1, 1.5 * dt)
    }

    // บนลานปริศนา: กล้องยกสูงให้เห็นทั้งกระดาน
    const plot = zone === 'forest' && !fight && !tale.on && !locked ? riddles.view(p) : undefined; if (plot && !manual) cam.pitch += (.98 - cam.pitch) * Math.min(1, 2 * dt); else if (!plot && plotted) cam.pitch = Math.min(cam.pitch, .5); plotted = !!plot
    hero.update(wdt, cam.yaw, colOf(), locked && prey ? prey.focus : undefined); tale.update(dt); if (story?.on) story.update(wdt, () => take('use')); else if (zone === 'forest' && tale.on) { for (const k of knights) if (!k.up || k.dead) k.update(dt); riddles.update(dt); fx.update(dt, camera.position) } else if (zone === 'forest') { riddles.update(wdt); if (!lab && !brood.haven) brood.scatter(woodHaven); brood.calm = !!foe(); brood.update(wdt); for (const k of knights) k.update(wdt); fx.update(wdt, camera.position) } else if (bout === 'king') { if (won) { demon!.update(wdt); demon!.effects(wdt) } else { demon!.tickFoe(wdt, true); if (demon!.broken) { win('ราชาปีศาจเข่าทรุดแล้ว'); demon!.rest(); demon!.act('Stagger', 1, true, .1); skillFx.motes(demon!.pos.clone().setY(1.8), 40, 0xff3a1a, 3, .6, 1.2, -1); shakeCam(1) } } } else if (city() && !(menu.front && story)) { if (!horde.roaming) horde.scatter(haven); horde.update(wdt, true) }
    if (!started && !told && (p.distanceTo(START) > .4 || hero.sitting)) { started = true; title.classList.add('gone') }

    // ---------- จุดโต้ตอบ ----------
    let prompt: [string, string] = ['', '']
    if (story?.on) prompt = story.ask ? ['talk', story.ask] : ['', '']
    const hearth = lab && zone !== 'camp' ? undefined : zone === 'camp' ? FIRE : zone === 'ruins' ? PYRE : zone === 'forest' ? HEARTHS.reduce((a, b) => p.distanceTo(b) < p.distanceTo(a) ? b : a) : undefined, free = !told && !busy && !hero.dead && !menu.front, by = (q: THREE.Vector3, r: number) => Math.hypot(p.x - q.x, p.z - q.z) < r, go = () => hero.state === 'move' && take('use')
    if (hearth && !told && !busy && !hero.dead) {
      const nearFire = Math.hypot(p.x - hearth.x, p.z - hearth.z) < 2.7, cold = zone === 'forest' && !save.lit!.includes(HEARTHS.indexOf(hearth)), nearDoor = zone === 'camp' && Math.abs(p.x) < 1.8 && p.z < DOOR_Z + 2.4
      if (hero.sitting) prompt = rested ? ['', ''] : ['sit', '…']
      else if (nearFire) prompt = cold ? ['kindle', '<kbd>F</kbd>จุดไฟ'] : ['fire', '<kbd>F</kbd>นั่งพักข้างกองไฟ']
      else if (nearDoor) prompt = ['door', '<kbd>F</kbd>เลือกบอส']
      if (nearFire && cold) { if (go()) { save.lit!.push(HEARTHS.indexOf(hearth)); writeSave(); forest.kindle(save.lit!); hero.turn(hearth); sfx.play('holy'); skillFx.motes(hearth.clone().setY(.5), 40, 0xffa040, 2.4, .5, 1.1, 1.8); skillFx.pulse(hearth, 2.4, 0xffb050); skillFx.flash(hearth, 0xffa040, 10) } }
      else if (nearFire && !hero.sitting && take('use')) hero.sit(hearth, () => { rested = true; hero.refill(); if (lab) boss.dead = false; boss.reset(); if (!lab) { save.hearth = zone; save.rest = Math.max(0, HEARTHS.indexOf(hearth)); writeSave() } if (zone === 'ruins') horde.scatter(haven); if (zone === 'forest') { brood.scatter(woodHaven); wipe() } })
      else if (nearDoor && hero.state === 'move' && take('use')) menu.open('pick')
      if (!hero.sitting) rested = false
      if (rested !== gearOpen) { gearOpen = rested; hud.gear(rested ? hero : null) }
    }
    if (zone === 'arena' && !busy && !hero.dead) {
      if (!boss.active && !boss.dead && p.z < ARENA_SPAWN.z - 3) boss.start() // เดินเข้าลาน บอสตกลงมา
      const nearGate = Math.hypot(p.x - GATE.x, p.z - GATE.z) < 3.4
      if (nearGate && !boss.active && !told && !falls.length) { prompt = ['gate', lab ? '<kbd>F</kbd>กลับไปกองไฟ' : '<kbd>F</kbd>กลับป่าสไลม์']; if (go()) { if (lab) camp(); else travel('forest', DOOR_STEP, Math.PI) } }
    }
    // เดินทางระหว่างซากเมืองกับป่าสไลม์
    if (free && zone === 'ruins' && by(CITY_EXIT, 2.6)) { prompt = ['south', '<kbd>F</kbd>ไปป่าสไลม์']; if (go()) travel('forest', WOOD_IN, 0, () => brood.scatter(woodHaven)) }
    if (won && free && hero.state === 'move') { prompt = ['camp', '<kbd>F</kbd>กลับไปกองไฟ']; if (go()) camp() }
    if (free && zone === 'forest' && !lab) {
      if (by(WOOD_EXIT, 2.4)) { prompt = ['north', '<kbd>F</kbd>กลับซากเมือง']; if (go()) { wipe(); travel('ruins', CITY_EXIT.clone().setZ(20.6), Math.PI) } }
      if (by(DOOR_STEP, 3)) {
        const n = save.keys?.length ?? 0
        if (save.door) { prompt = ['door', '<kbd>F</kbd>เข้าไปข้างใน']; if (go()) travel('arena', ARENA_SPAWN, Math.PI, () => { wipe(); boss.reset() }) }
        else if (n < 3 || falls.length) prompt = ['door' + n, `ชิ้นส่วนกุญแจ ${n}/3`]
        else { prompt = ['unlock', '<kbd>F</kbd>ไขประตู']; if (go()) { save.door = true; writeSave(); forest.set(save.keys!, true); sfx.play('crown'); sfx.play('rumble', { vol: .6 }); shakeCam(.5); for (const c of [0xff5a2a, 0x6ad4ff, 0xffe24a]) skillFx.motes(KING_DOOR.clone().setY(3), 40, c, 6, 1.4, 1.2, .2); skillFx.flash(KING_DOOR.clone().setY(2.4), 0xfff0c0, 14) } }
      }
      for (const c of forest.caches) { if (save.caches?.includes(c.id) || !by(c.at, 1.9)) continue; prompt = ['cache' + c.id, '<kbd>F</kbd>หยิบถ่านไฟ']; if (go()) { save.caches = [...(save.caches ?? []), c.id]; gainExp(90); writeSave(); cinders.release(c.at, 24); sfx.play('holy') } }
      if (!foe()) {
        const a = riddles.ask(p); if (a) { prompt = [a.id, a.text]; if (go()) a.act() }
        for (const v of atCamp()) if (!a && !tale.on && by(tale.cast[v].pos, 1.6)) { prompt = ['chat' + v, '<kbd>F</kbd>คุย']; if (go()) tale.play(chat(v), lead) }
      }
      if (hero.state === 'move' && hero.grounded && !tale.on) {
        if (!save.wood) { save.wood = true; writeSave(); tale.play(woodScene(), lead) }
        else if (freed && !falls.length) { const k = freed; freed = undefined; tale.play(freeScene(k), () => { riddles.free(k, true); hero.place(hero.root.position.clone(), hero.facing); hud.curtain(false); lead() }) }
      }
    }
    for (const c of forest.caches) c.light.visible = !save.caches?.includes(c.id)
    tickFalls(dt)
    if (vision > 0 && zone === 'arena' && !told && !busy && !hero.dead && !falls.length && hero.state === 'move' && hero.grounded && (vision -= dt) <= 0) tale.play(pendantScene(), endVision)
    // ชุดที่รอให้เก็บ
    for (const f of finds) {
      const there = !owned.has(f.id) && (!f.when || f.when()); f.show?.(there, dt)
      if (!there || told || zone !== f.zone || busy || hero.dead || hero.sitting || Math.hypot(p.x - f.at.x, p.z - f.at.z) > f.r) continue
      prompt = ['find-' + f.id, `<kbd>F</kbd>${f.text}`]; if (hero.state === 'move' && take('use')) giveOutfit(f.id)
    }
    // กองถ่านที่ทำตกไว้
    if (cinders.pile.visible = growing() && !!save.lost && (save.lost.zone ?? 'ruins') === zone) {
      const L = save.lost!
      if (!busy && !hero.dead && !hero.sitting && Math.hypot(p.x - L.x, p.z - L.z) < 1.9) {
        prompt = ['lost', '<kbd>F</kbd>เก็บ EXP คืน']
        if (hero.state === 'move' && take('use')) { save.lost = undefined; gainExp(L.n); writeSave(); cinders.release(new THREE.Vector3(L.x, .3, L.z), 24); skillFx.pulse(p, 2, 0xffa040); sfx.play('heal'); prompt = ['', ''] }
      }
    }
    arena.setGateOpen(!boss.active)
    hud.prompt(...prompt)

    // ---------- ตาย: ขึ้นข้อความ แล้วฟื้นที่กองไฟ บอสกลับมาเต็มเลือด ----------
    if (hero.dead) {
      if (deathT < 0) { deathT = 0; locked = false; if (growing()) { const n = save.exp ?? 0; save.lost = n ? zone === 'arena' ? { x: DOOR_STEP.x, z: DOOR_STEP.z - 2.5, n, zone: 'forest' } : { x: p.x, z: p.z, n, zone } : undefined; save.exp = 0; showExp(); writeSave(); showLost() } }
      deathT += dt
      if (deathT > .9 && deathT - dt <= .9) hud.banner('คุณตายแล้ว', 'dead')
      if (deathT > 4 && story?.on) { deathT = -1; story.retry() }
      else if (deathT > 4 && !busy) { const wood = !lab && zone !== 'ruins' && save.lit!.length > 0, at = lab ? FIRE_SIDE : wood ? woodStart() : HOME_START, f = lab ? Math.PI : wood ? WOOD_FACE : HOME_FACE; travel(lab ? 'camp' : wood ? 'forest' : 'ruins', at, f, () => { hero.respawn(at, f); if (lab) endBout(); boss.reset(); wipe(); if (wood) brood.scatter(woodHaven); else if (!lab) horde.scatter(haven); hud.banner('', '') }) }
    } else deathT = -1

    if (zone === 'arena') { boss.update(wdt); kingFx.update(wdt, camera.position); arena.tick(dt, t) } else if (zone === 'camp') world.tick(dt, t); else if (zone === 'forest') forest.tick(dt, t, tale.shot ? camera.position : p); else kingdom.tick(dt, t)
    // เสียงไฟปะทุเป็นจังหวะ ดังขึ้นเมื่อเข้าใกล้กองไฟ
    const fireNear = hearth && !told && !(zone === 'forest' && !save.lit!.includes(HEARTHS.indexOf(hearth))) ? 1 / (1 + Math.max(0, p.distanceTo(hearth) - 1.5) * .35) : 0
    if (fireNear > .05 && Math.random() < dt * 9) sfx.play('crackle', { pos: hearth, vol: .5 + Math.random() * .5, pitch: .7 + Math.random() * .8 })
    sfx.ear.copy(p); sfx.right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw))
    heavens.tick(t); heavens.group.position.copy(camera.position)
    const guardian = zone === 'forest' ? foe() : undefined
    hud.update(dt, hero, zone === 'arena' && (boss.active || boss.hp < boss.maxHp) && !boss.dead ? boss : story?.on ? story.bossView : guardian ?? (duel() ? { hp: demon!.hp, maxHp: KING.hp, rage: 1 } : null), growing()); if ((story?.on && story.duel) || duel()) hud.bossName('ราชาปีศาจ'); else if (guardian) hud.bossName(guardian.name, guardian.tint); else if (zone === 'arena') hud.bossName(BOSS_NAME); hud.keys(zone === 'forest' && !told && !lab && !save.king ? falls.length ? forest.keys : save.keys ?? [] : null)

    // ---------- กล้อง ----------
    // ระหว่างสู้: มองกึ่งกลางระหว่างเรากับบอส และถอยกล้องตามระยะห่าง ให้เห็นทั้งคู่กับวงเตือนบนพื้น
    const sep = fight ? Math.hypot(p.x - prey!.pos.x, p.z - prey!.pos.z) : 0, eye = fight ? prey!.focus.clone() : p
    const focus = new THREE.Vector3(p.x, p.y * .6 + 1.1 + low * 1.8, p.z); if (fight) focus.lerp(eye.clone().setY(Math.min(eye.y, 3)), Math.min(.35, 4 / Math.max(sep, 1) * .35))
    if (plot) { focus.x += (plot.x - focus.x) * .5; focus.z += (plot.z - focus.z) * .5 }
    cam.target.lerp(focus, 1 - Math.pow(.002, dt))
    cam.dist += ((fight ? (story?.on ? 8.6 : 10.5) + Math.min(sep * .25, 5) : story?.on && story.crowd ? 11.5 : plot ? 13.5 : 8.5) + cam.zoom + (hero.judging ? 7 : 0) - cam.dist) * Math.min(1, (hero.judging ? 3.5 : 2) * dt)
    // เรียกดาบยักษ์: ก้มกล้องลงให้เห็นดาบทั้งเล่ม แล้วค่อยกลับมุมเดิม
    low += ((hero.judging ? 1 : 0) - low) * Math.min(1, (hero.judging ? 6 : 1.6) * dt)
    let aimAt = cam.target, steep = 0
    const pitch = cam.pitch + (Math.min(cam.pitch, .22) - cam.pitch) * low, cp = Math.cos(pitch), want = new THREE.Vector3(Math.sin(cam.yaw) * cp, Math.sin(pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist).add(cam.target)
    // ในลานบอส กล้องอยู่ในแนวต้นไม้เสมอ: ถ้าถอยออกไม่ได้ก็ยกขึ้นเป็นมุมสูงแทน
    if (zone === 'arena') {
      const arm = want.clone().sub(cam.target), R = 17.8, rAt = (k: number) => Math.hypot(cam.target.x + arm.x * k, cam.target.z + arm.z * k)
      if (rAt(1) > R) {
        let lo = 0, hi = 1; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (rAt(m) > R) hi = m; else lo = m }
        // ระยะแนวนอนที่เหลือใช้ได้เท่าไร ที่เหลือยกขึ้นเป็นมุมสูง (ความยาวแขนกล้องเท่าเดิม)
        const L = Math.max(arm.length(), fight ? Math.min(sep * .9 + 6, 24) : 0), flat = Math.hypot(arm.x, arm.z), hl = flat * lo; steep = 1 - lo
        want.set(cam.target.x + arm.x * lo, cam.target.y + Math.sqrt(Math.max(L * L - hl * hl, 0)), cam.target.z + arm.z * lo)
      }
    }
    // ในป่า กล้องไม่ถอยเข้าไปในดงไม้ทึบ: ถอยไม่ได้ก็ยกขึ้นเป็นมุมสูง
    if (zone === 'forest') {
      const arm = want.clone().sub(cam.target); let lo = 1; for (let i = 1; i <= 12; i++) if (!forest.clear(cam.target.x + arm.x * i / 12, cam.target.z + arm.z * i / 12)) { lo = Math.max(.34, (i - 1) / 12); break }
      steep = 1 - lo; snug += (lo - snug) * Math.min(1, (lo < snug ? 9 : 2.5) * dt); if (snug < .995) { const L = arm.length(), flat = Math.hypot(arm.x, arm.z) * snug; want.set(cam.target.x + arm.x * snug, cam.target.y + Math.sqrt(Math.max(0, L * L - flat * flat)) * .72, cam.target.z + arm.z * snug) }
    }
    if (inCity(zone)) kingdom.clearCam(want, cam.target, 1 - low)
    want.y = Math.max(want.y, .6); camera.position.lerp(want, 1 - Math.pow(.0005, dt))
    // มุมสูงชิดขอบลาน: เลื่อนจุดมองไปทางบอสให้ยังเห็นบอสในจอ
    cam.steep += (steep - cam.steep) * Math.min(1, 3 * dt); if (fight && cam.steep > .01) aimAt = cam.target.clone().lerp(eye.clone().setY(0), Math.min(.42, cam.steep * .6))
    cam.shake = Math.max(0, cam.shake - dt * 1.8)
    // คัตซีน: กล้องของตัวกำกับแทนกล้องผู้เล่น
    const sh = tale.on ? tale.shot : story?.on ? story.shot : undefined; if (sh) { const k = Math.min(1, sh.t / sh.dur), s = k * k * (3 - 2 * k); camera.position.lerpVectors(sh.p0, sh.p1, s); aimAt = sh.l0.clone().lerp(sh.l1, s); if (camera.fov !== sh.fov) { camera.fov = sh.fov; camera.updateProjectionMatrix() } }
    const fov = sh ? sh.fov : 50 + hero.fov + low * 16; if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * Math.min(1, 22 * dt); camera.updateProjectionMatrix() }
    // หน้าอุปกรณ์: กล้องอ้อมมาด้านหน้า ให้เห็นชุดบนตัวเยื้องซ้ายของจอ
    dressed += ((hud.dressing ? 1 : 0) - dressed) * Math.min(1, 5 * dt)
    if (dressed > .002 && !sh) {
      const a = hero.facing + .85, D = 3.5, at = p.clone().setY(.72), eyeAt = at.clone().add(new THREE.Vector3(Math.sin(a) * D, .75, Math.cos(a) * D)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.tan(camera.fov * Math.PI / 360) * camera.aspect * D * .42)
      camera.position.lerp(eyeAt, dressed); aimAt = aimAt.clone().lerp(at.add(side), dressed)
    }
    // เมนูหลัก: ภาพข้างกองไฟ ตัวละครอยู่ครึ่งขวาของจอ กล้องแกว่งช้า ๆ เริ่มเล่นแล้วกล้องลอยกลับไปหลังตัว
    if (!menu.front) front = Math.max(0, front - dt / 1.6)
    if (front > 0 && !sh) {
      const s = inWood ? -1 : 1, k = front * front * (3 - 2 * front), F = inWood ? homeFire() : PYRE, a = Math.atan2(1.9 * s, -1.2 * s) + Math.sin(t * .16) * .16, D = 5.2, mid = new THREE.Vector3(F.x + .7 * s, 1.05 + Math.sin(t * .23) * .08, F.z + 1.1 * s)
      const eyeAt = mid.clone().add(new THREE.Vector3(Math.sin(a) * D, .55, Math.cos(a) * D)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(-Math.tan(camera.fov * Math.PI / 360) * camera.aspect * D * .42)
      camera.position.lerp(eyeAt, k); aimAt = aimAt.clone().lerp(mid.add(side), k)
    }
    const sk = cam.shake * cam.shake * .5; camera.position.add(new THREE.Vector3((Math.random() - .5) * sk, (Math.random() - .5) * sk, (Math.random() - .5) * sk)); camera.lookAt(aimAt)
    ;(zone === 'arena' ? arena : zone === 'camp' ? world : zone === 'forest' ? forest : kingdom).occlude(camera.position, sh ? [aimAt] : fight ? [p, prey!.pos] : [p], dt)
    if (zone === 'forest' && !lab && !tale.on) for (const a of Object.values(tale.cast)) a.root.visible = a.pos.distanceTo(p) < 30 // ไกลแล้วไม่ต้องวาด
    // มินิแมพ
    const wild = zone === 'forest' && !lab, chart = told || menu.front || gearOpen ? undefined : wild ? charts.forest : zone === 'ruins' ? charts.city : undefined
    if (chart) {
      const L: Spot[] = []; if (save.lost && (save.lost.zone ?? 'ruins') === zone) L.push({ ...save.lost, icon: 'lost', far: true })
      if (wild) {
        for (const m of brood.list) if (Math.hypot(m.p.x - p.x, m.p.z - p.z) < 26) L.push({ x: m.p.x, z: m.p.z, icon: 'foe' }); L.push({ x: WOOD_EXIT.x, z: WOOD_EXIT.z, icon: 'exit' })
        for (const q of riddles.pins(p)) L.push({ x: q.x, z: q.z, icon: q.kind, far: riddles.torch > 0 && q.kind === 'torch' }); for (const v of atCamp()) L.push({ ...REST_AT[v] && { x: tale.cast[v].pos.x, z: tale.cast[v].pos.z }, icon: 'folk' })
        for (const k of KINDS) if (!save.keys?.includes(k)) L.push({ x: LAIR[k].x, z: LAIR[k].z, icon: k, far: true }, { ...CAGE[k], icon: 'cage' })
        L.push({ x: KING_DOOR.x, z: KING_DOOR.z, icon: 'door', far: (save.keys?.length ?? 0) > 2 }, ...HEARTHS.map((f, i) => ({ x: f.x, z: f.z, icon: 'camp' as const, far: true, dim: !save.lit!.includes(i) })))
      } else L.push({ x: CITY_EXIT.x, z: CITY_EXIT.z, icon: 'exit', far: true }, { x: PYRE.x, z: PYRE.z, icon: 'camp', far: true })
      map.draw(chart, p, cam.yaw, hero.facing, L, t); map.hold(wild ? riddles.torch / riddles.burn : 0, wild ? riddles.held : 0)
    } else { map.draw(undefined, p, 0, 0, [], t); map.hold(0, 0) }
    hud.foes(city() ? horde.bars() : zone === 'forest' ? brood.bars() : [], camera); hud.reticle(locked && prey ? prey.focus.clone().project(camera) : null)
    const sd = MOODS[zone].sunDir, sc = sh ? aimAt : p; star.position.set(sc.x + sd[0], sd[1], sc.z + sd[2]); star.target.position.set(sc.x, 0, sc.z); star.target.updateMatrixWorld()
    impact.update(wdt, renderer.domElement.height); skillFx.update(wdt, renderer.domElement.height); divine.update(wdt); cinders.update(dt, p)
    const fl = skillFx.flat; if (fl.t > 0) press.stamp(fl.at.x, fl.at.z, fl.r, Math.min(1, fl.t * 2))
    // หญ้าล้มตามที่เหยียบ
    if (p.y < .5) press.stamp(p.x, p.z, .62, hero.state === 'roll' ? 1 : .8)
    wind.uTime.value = t; press.render(renderer, dt)
    grade.uniforms.uHurt.value += ((hero.dead ? .7 : hero.hp < hero.max.hp * .35 ? .35 + Math.sin(t * 5) * .12 : 0) - grade.uniforms.uHurt.value) * Math.min(1, 5 * dt)
    composer.render()
  }
  // ปรับความละเอียดกับความหนาแน่นหญ้าให้พอดีแรงเครื่องเอง: ช้าเกิน ~45 เฟรม/วินาที ลดลงทีละขั้น
  const LEVELS: [number, number][] = phone ? [[1.5, .6], [1.25, .5], [1, .4], [.8, .28], [.65, .18]] : [[2, 1], [1.5, 1], [1.25, .85], [1, .7], [.8, .5], [.65, .35]]
  let level = LEVELS.findIndex(l => l[0] <= devicePixelRatio), slow = 0, seen = 0, before = 0, settled = false
  const setLevel = (i: number) => { level = i; const pr = Math.min(devicePixelRatio, LEVELS[i][0]); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); setGrassDensity(LEVELS[i][1]); resize() }
  setLevel(level < 0 ? 3 : level)
  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta(); menu.tick(); if (menu.frozen || touch.upright) { composer.render(); return } frame(Math.min(raw, 1 / 20))
    if (settled || raw > .25 || !document.hasFocus()) return
    seen++; slow += raw; if (seen < 90) return
    const avg = slow / seen; seen = slow = 0
    // ลดแล้วไม่ลื่นขึ้น = ช้าเพราะเบราว์เซอร์จำกัดความถี่ ไม่ใช่การ์ดจอ: คืนคุณภาพเดิมแล้วเลิกปรับ
    if (before && avg > before * .92) { settled = true; setLevel(level - 1); return }
    before = 0
    if (avg > 1 / 45 && level < LEVELS.length - 1) { before = avg; setLevel(level + 1) }
  })
  if (import.meta.env.DEV) Object.assign(window, { __game: { menu, fight, endBout, demon, get bout() { return bout }, get won() { return won }, get story() { return story }, forest, brood, riddles, settle, knights, fx, tale, falls, horde, go: (z: Zone, x: number, zz: number, f = 0) => { setZone(z); hero.place(new THREE.Vector3(x, 0, zz), f) }, inv, save, cinders, gainExp, kingdom, hero, boss, cam, scene, camera, renderer, world, arena, frame, travel, hud, sfx, skillFx, giveOutfit, OUTFITS, composer, divine, get zone() { return zone }, get level() { return level }, setLevel } })
}
start().catch(e => { bar.textContent = String(e); console.error(e) })
