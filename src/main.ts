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
import { Cinders, LEVEL_MAX, needOf, outdated, POINTS, soulOf, spentOf, type Build, type StatKey } from './growth.ts'
import { Horde, RUINS } from './horde.ts'
import { Hud, KEY_SVG } from './hud.ts'
import { CHARMS, Inventory, ITEMS, itemOf, kindOf, type CharmId, type SetId } from './gear.ts'
import { charmMesh } from './charms.ts'
import { Menu, type Bout, type BoutId } from './menu.ts'
import { DemonKing, KING } from './foe.ts'
import { shootItems } from './thumbs.ts'
import { bindInput, camKeys, gate, look, phone, pollPad, take } from './input.ts'
import { Touch } from './touch.ts'
import { impact, skillFx } from './fx.ts'
import { GRADE, MOODS, sight, sky, softDot } from './look.ts'
import { press, setGrassDensity, wind } from './nature.ts'
import { OUTFITS, ROYAL, type OutfitId } from './outfit.ts'
import { Player } from './player.ts'
import { Sfx } from './sfx.ts'
import { buildWorld, DOOR_Z, FIRE, relic } from './world.ts'
import { DAWNBLADE, MOON, WEAPONS, type WeaponId } from './weapons.ts'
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
import { buildVillage, ELDER_DOOR, front as shopFront, SHOPS, TOWN_FIRE, TOWN_IN, TOWN_R, TOWN_SOUTH, TOWN_WEST, type ShopId } from './village.ts'
import { buildMoor, DEN, FOG_GATE, LAMP_AT, LAMPS, lootMesh, MOOR_EXIT, MOOR_IN, moorMap, type LampId, type LootKind } from './moor.ts'
import { Orbs, Phantoms } from './phantoms.ts'
import { Crow, HAUNT, Keeper, Lantern, type HauntId } from './fogfoes.ts'
import { Lamps } from './lamps.ts'
import { BREW, Gadgets, moonScythe } from './gadgets.ts'
import { Shop } from './shop.ts'
import { PORTFOLK, TOWNSFOLK, type WoodFolk } from './tale.ts'
import { buildPort, LIGHTHOUSE, PIER_END, PORT_EAST, PORT_FIRE, PORT_IN, PORT_SHOPS, portFront, portMap, type PortShop } from './port.ts'
import { buildCoast, CAPE, CAVES, COAST_EXIT, COAST_IN, coastMap, DIALS, FLAGS, JETTY, WRECK } from './coast.ts'
import { buildShip, CABIN, SHIP_EXIT, SHIP_IN } from './ship.ts'
import { SIGNALS, Tides, type SignalId } from './tides.ts'
import { Crew } from './crew.ts'
import { Captain, Crab } from './seabeasts.ts'
import { Kraken, KRAKEN } from './kraken.ts'
import { PORT_KEEP, RIBBON_SVG, SIGNAL, signalsOf, voyage, type Bay } from './voyage.ts'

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
const ENV = { camp: heavens.bakeEnv(renderer, MOODS.camp), arena: heavens.bakeEnv(renderer, MOODS.arena), kingdom: heavens.bakeEnv(renderer, MOODS.kingdom), siege: heavens.bakeEnv(renderer, MOODS.siege), ruins: heavens.bakeEnv(renderer, MOODS.ruins), forest: heavens.bakeEnv(renderer, MOODS.forest), village: heavens.bakeEnv(renderer, MOODS.village), villageDay: heavens.bakeEnv(renderer, MOODS.villageDay), moor: heavens.bakeEnv(renderer, MOODS.moor), moorDay: heavens.bakeEnv(renderer, MOODS.moorDay), port: heavens.bakeEnv(renderer, MOODS.port), portDay: heavens.bakeEnv(renderer, MOODS.portDay), coast: heavens.bakeEnv(renderer, MOODS.coast), coastDay: heavens.bakeEnv(renderer, MOODS.coastDay), ship: heavens.bakeEnv(renderer, MOODS.ship), shipDay: heavens.bakeEnv(renderer, MOODS.shipDay) }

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
const save: { slimeDead?: boolean; weapon?: WeaponId; outfit?: OutfitId; outfits?: OutfitId[]; story?: Chapter; worn?: Inventory['worn']; bag?: Inventory['bag']; build?: Build; level?: number; exp?: number; /** รุ่นของสเตตัส (1 = แยกสายกายภาพ/เวทย์) */ paths?: number; /** ระบบเก่า: ถ่านไฟที่ถืออยู่ */ embers?: number; /** EXP ที่ทำตกไว้ */ lost?: { x: number; z: number; n: number; zone?: Zone }
  /** ป่าสไลม์: ชิ้นส่วนกุญแจ ประตูเปิดแล้ว ปราบราชาแล้ว ได้จี้แล้ว เคยเข้าป่าแล้ว · hearth = กองไฟที่พักล่าสุด · arms = อาวุธหายาก */
  keys?: Element[]; door?: boolean; king?: boolean; pendant?: boolean; wood?: boolean; /** soul ที่สะสมไว้ */ soul?: number; hearth?: Zone; arms?: WeaponId[]
  /** ผนึกที่แก้แล้ว หัวเสาที่เก็บได้/ใส่แล้ว พักที่กองไฟไหน กองไหนจุดแล้ว (ลำดับใน HEARTHS) · woods = รุ่นของป่า */
  seals?: Element[]; orbs?: string[]; poles?: string[]; rest?: number; lit?: number[]; woods?: number
  /** หมู่บ้านสายหมอก: มาถึงแล้ว จุดกองไฟแล้ว เจอปีศาจแล้ว ปราบแล้ว ตะเกียงที่จุด มินิบอสที่ล้ม ของที่เก็บแล้ว */
  fog?: { seen?: boolean; fire?: boolean; met?: boolean; clear?: boolean; lamps: LampId[]; minis: HauntId[]; loot: string[] }
  /** ของใช้ คริสตัลตีบวก ขวดยาที่ซื้อเพิ่ม ขั้นตีบวก ชิ้นที่ซื้อแยก */
  kit?: Record<LootKind, number>; flask?: number; plus?: Record<string, number>; pieces?: string[]; /** ของทุกอันที่มี · เปิดช่องเครื่องรางแล้ว (เมืองท่า) */ own?: string[]; charms?: boolean; /** เมืองท่าม่านหมอก */ port?: Bay } = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}')
const writeSave = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save))
// ป่ารุ่นใหม่ (มีปริศนาและชาวบ้าน): เซฟที่เคยผ่านป่าเก่าให้เริ่มป่าใหม่ เลเวล แต้ม และของทั้งหมดอยู่ครบ
if (!lab && save.woods !== 2) { if (save.wood) { localStorage.setItem('hero3d-save-old', JSON.stringify(save)); for (const k of ['keys', 'door', 'king', 'pendant', 'wood'] as const) delete save[k] } save.woods = 2; if (save.story) writeSave() }

// กองไฟในป่าต้องจุดเอง: เซฟที่เคยพักในป่าแล้วนับว่าจุดกองนั้นไว้ (กองกลางป่าไม่มีแล้ว ย้ายไปกองหน้าทางเข้า)
if (!save.lit) { if ((save.rest ?? 0) >= HEARTHS.length) save.rest = 0; save.lit = save.hearth === 'forest' ? [save.rest ?? 0] : [] }

const fog = save.fog ??= { lamps: [], minis: [], loot: [] }, kit = save.kit ??= { crystal: 0, bomb: 0, brew: 0, stone: 0 }; if (lab) Object.assign(kit, { crystal: 99, bomb: 20, brew: 20, stone: 0 })

const bay = save.port ??= { minis: [], loot: [] }; bay.answer ??= Array.from({ length: FLAGS }, (_, i) => i).sort(() => Math.random() - .5).slice(0, 3)

type Zone = 'camp' | 'arena' | 'kingdom' | 'siege' | 'ruins' | 'forest' | 'village' | 'moor' | 'port' | 'coast' | 'ship'
const chapter: Chapter = lab ? 'done' : ask !== null ? (['night', 'king', 'prayer'].includes(ask) ? ask as Chapter : 'day') : save.story ?? 'day'
const CAMP_START = new THREE.Vector3(1.1, 0, 2.2), CAMP_FACE = Math.atan2(-1.1, -2.2)
const DOOR_FRONT = new THREE.Vector3(0, 0, DOOR_Z + 2), FIRE_SIDE = new THREE.Vector3(0, 0, 2)
const HOME_START = PYRE.clone().add(new THREE.Vector3(1.3, 0, 2)), HOME_FACE = Math.atan2(-1.3, -2)
const homeFire = () => HEARTHS[save.lit!.includes(save.rest ?? -1) ? save.rest! : save.lit![0] ?? 0], woodStart = () => homeFire().clone().add(new THREE.Vector3(-1.3, 0, -2)), WOOD_FACE = Math.atan2(1.3, 2), CITY_EXIT = new THREE.Vector3(0, 0, 22.4), WOOD_EXIT = WOOD_IN.clone().add(new THREE.Vector3(0, 0, -5)), DOOR_STEP = KING_DOOR.clone().add(new THREE.Vector3(0, 0, -3.4))
const inWood = chapter === 'done' && !lab && save.hearth === 'forest' && save.lit!.length > 0, inTown = chapter === 'done' && !lab && save.hearth === 'village' && !!fog.fire, inPort = chapter === 'done' && !lab && save.hearth === 'port' && !!bay.fire
const TOWN_START = TOWN_FIRE.clone().add(new THREE.Vector3(1.3, 0, 2)), TOWN_BACK = TOWN_WEST.clone().setX(-23.5), PORT_START = PORT_FIRE.clone().add(new THREE.Vector3(1.3, 0, 2)), PORT_BACK = PORT_EAST.clone().setX(25.4), PIER_BACK = PIER_END.clone().setZ(PIER_END.z - 4)
/** ที่เกิดของกองไฟแต่ละโซน */
const homeAt = (z?: Zone): [Zone, THREE.Vector3, number] => lab ? ['camp', FIRE_SIDE, Math.PI] : z === 'port' && bay.fire ? ['port', PORT_START, HOME_FACE] : (z === 'village' || z === 'port') && fog.fire ? ['village', TOWN_START, HOME_FACE] : z && z !== 'ruins' && save.lit!.length ? ['forest', woodStart(), WOOD_FACE] : ['ruins', HOME_START, HOME_FACE]
const START = lab ? CAMP_START : inPort ? PORT_START : inTown ? TOWN_START : inWood ? woodStart() : HOME_START, START_FACE = lab ? CAMP_FACE : inWood ? WOOD_FACE : HOME_FACE, START_FIRE = inPort ? PORT_FIRE : inTown ? TOWN_FIRE : inWood ? homeFire() : PYRE

async function start() {
  const [knight, ...props] = await Promise.all([load('models/Knight.glb'), ...MODELS.map(m => load(`models/dungeon/${m}.glb`))])
  const models: Record<string, GLTF> = Object.fromEntries(MODELS.map((m, i) => [m, props[i]]))
  const world = buildWorld(models), arena = buildArena(); const kingdom = buildKingdom(), forest = buildForest(), village = buildVillage(), moor = buildMoor(), port = buildPort(), coast = buildCoast(), ship = buildShip(); scene.add(world.root, arena.root, kingdom.root, forest.root, village.root, moor.root, port.root, coast.root, ship.root)
  const hero = new Player(knight); scene.add(hero.root, hero.blob, hero.trail.mesh, hero.trail.glow, impact.root, skillFx.root, divine.root, hero.ghosts, hero.cape.mesh, hero.whip.mesh)
  // ของที่ซ่อนอยู่ในซากเมือง
  const altar = relic(new THREE.Vector3(-5.2, 0, 19.2), 0xffe08a, softDot()); kingdom.after.add(altar.root)
  const boss = new KingSlime(hero); boss.dead = !lab && !!save.king; boss.reset(); arena.root.add(boss.root, boss.fx) // ห้องซ้อมสู้ซ้ำได้เสมอ ในเนื้อเรื่องปราบแล้วไม่กลับมา
  const nextTown = signpost('หมู่บ้านสายหมอก'); nextTown.position.set(0, 0, -15.6); arena.root.add(nextTown)
  const hud = new Hud(BOSS_NAME), sfx = new Sfx()
  // ของสวมใส่กับกระเป๋า จำไว้ในเซฟ (เซฟเก่าเก็บเป็นชุดเดียวทั้งตัว)
  // own = รหัสของทุกอันที่มี · เซฟเก่าเก็บเป็นรายชื่อชุด อาวุธ และชิ้นที่ซื้อ จึงรวมมาเป็นรายอันครั้งเดียว
  const owned = new Set<OutfitId>(['wanderer', ...(save.outfits ?? []).filter(id => id in OUTFITS)]), old = save.outfit && owned.has(save.outfit) ? save.outfit : 'wanderer'
  const own = new Set<string>(lab ? Object.keys(ITEMS) : save.own ?? ['swordShield', 'greatsword', ...[...owned].flatMap(o => [`${o}.helm`, `${o}.armor`, `${o}.cape`]), ...save.arms ?? [], ...save.pieces ?? []]), inv = new Inventory(own, save.plus ??= {}, lab || !!save.charms)
  /** จำของทั้งหมดลงเซฟ */
  const keep = () => { save.own = [...inv.own]; save.bag = [...inv.bag]; writeSave() }
  inv.flask = save.flask ?? 0; hero.kit = kit; let buff = 0
  inv.load(save.worn ?? { weapon: save.weapon ?? 'swordShield', helm: `${old}.helm`, armor: `${old}.armor`, cape: `${old}.cape` }, save.bag); hud.inv = inv
  /** ให้ตัวละครตรงกับของที่สวมอยู่ */
  /** คิดค่าพลังใหม่จากสเตตัส ของที่สวม และยาพลัง */
  const regrow = () => { hero.perk = inv.perk; hero.grow(save.build ?? {}, inv.bonus()); if (buff > 0) { hero.max.atk += BREW.power; hero.max.mag += BREW.power } }
  const dress = () => { hero.wear({ helm: inv.look('helm'), armor: inv.look('armor'), cape: inv.look('cape') }); if (hero.weapon !== inv.weapon) hero.setWeapon(inv.weapon); regrow() }
  let looks = ''
  inv.onChange = () => {
    save.worn = { ...inv.worn }; save.bag = [...inv.bag]; delete save.outfit; delete save.weapon; writeSave()
    const now = JSON.stringify(inv.worn); if (now === looks) { sfx.play('lock'); return } looks = now // แค่สลับช่องในกระเป๋า
    dress(); if (hero.sitting) { hero.refill(); const p = hero.root.position, c = hero.outfit.accent; skillFx.motes(p.clone().setY(.7), 26, c, 2.4, .5, .9, 1.4); skillFx.pulse(p, 1.8, c); sfx.play('guard') }
  }
  looks = JSON.stringify(inv.worn)
  /** ได้ชุดใหม่: ทั้งสามชิ้นลงกระเป๋า และขึ้นการ์ดชื่อชุด */
  const giveOutfit = (id: OutfitId) => { if (owned.has(id)) return; owned.add(id); save.outfits = [...owned]; for (const k of ['helm', 'armor', 'cape']) if (!inv.has(`${id}.${k}`)) inv.add(`${id}.${k}`); keep(); inv.onChange(); hud.loot(OUTFITS[id]); sfx.play('victory') }
  /** จุดที่มีชุดให้เก็บในแต่ละฉาก */
  const finds: { zone: Zone; at: THREE.Vector3; r: number; id: OutfitId; text: string; when?: () => boolean; show?: (there: boolean, dt: number) => void }[] = [
    { zone: 'ruins', at: altar.at, r: 2, id: 'holy', text: 'แตะแสง', show: there => { altar.light.visible = there; altar.tick(t) } },
    { zone: 'arena', at: arena.reward.at, r: 2.2, id: 'ember', text: 'หยิบถ่านไฟ', when: () => lab ? boss.dead || !!save.slimeDead : !!save.king, show: there => { arena.reward.root.visible = there } },
  ]
  for (const ev of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'gamepadconnected']) addEventListener(ev, () => sfx.unlock())
  hero.onSfx = (n, pitch) => sfx.play(n, { pos: hero.root.position, pitch })
  boss.onSfx = (n, at, vol, pitch) => sfx.play(n, { pos: at, vol, pitch })
  hero.place(START, START_FACE)
  const wipe = () => { for (const k of knights) k.reset(); for (const k of [...haunts, ...beasts]) k.reset(); kraken.reset(); tides.reset(); seaOrbs.clear(); deckOrbs.clear(); tideFx.clear(); deckFx.clear(); orbs.clear(); gear.clear(); fogFx.clear(); fx.clear(); kingFx.clear() }
  bindInput(canvas); const touch = new Touch({ map: () => map.toggle() })

  // กล้องตามหลังแบบเกมแพลตฟอร์ม 3D: หมุนรอบตัวละคร ระยะซูมได้ ค่อย ๆ ไล่ตาม
  const cam = { yaw: .42, pitch: .42, dist: 9.5, zoom: 0, target: START.clone().setY(1.1), shake: 0 }
  let low = 0, dressed = 0, rise = 0, glide = 0
  const snapCam = () => { const cp = Math.cos(cam.pitch); camera.position.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist).add(cam.target); camera.lookAt(cam.target) }
  snapCam()
  const title = document.getElementById('title')!
  let zone: Zone = 'camp', started = false, rested = false, gearOpen = false, locked = false, busy = false, deathT = -1
  boss.onShake = v => { cam.shake = Math.max(cam.shake, v) }
  // ฟันโดน: หยุดจังหวะสั้น ๆ กับกล้องสะเทือนนิด ให้รู้ว่าโดนจริง
  // สกิลโดน: หยุดนานกว่า แล้วสโลว์ต่ออีกครู่
  let hitstop = 0, slowmo = 0
  let pulsing = false // ดาเมจจากผลครบชุด: ไม่หยุดจังหวะ ไม่นับเป็นการฟัน
  const onHit = (light = false) => {
    if (pulsing) { cam.shake = Math.max(cam.shake, .12); return } hero.landed()
    if (light || hero.weapon.ward) { hitstop = Math.max(hitstop, light ? .03 : .045); cam.shake = Math.max(cam.shake, .2); return }
    const heavy = hero.state === 'bash' || hero.state === 'slam' || (hero.state === 'attack' && hero.swingDamage / hero.pow >= 80)
    hitstop = heavy ? .11 : .07; if (heavy) slowmo = .2; cam.shake = Math.max(cam.shake, heavy ? .4 : .18)
  }
  boss.onHit = () => onHit()
  // ปีศาจ: กองทัพในบทเปิดเรื่อง และพวกที่หลงเหลือในซากเมือง
  const shakeCam = (v: number) => { cam.shake = Math.max(cam.shake, v) }
  const stage = { sfx: (n: Parameters<Sfx['play']>[0], pos: THREE.Vector3, vol?: number, pitch?: number) => sfx.play(n, { pos, vol, pitch }), shake: shakeCam, hit: (light?: boolean) => onHit(light && !!story?.on), col: kingdom.col }
  const horde = new Horde(hero, stage), cinders = new Cinders(), haven = { x: PYRE.x, z: PYRE.z, r: 11 }; scene.add(horde.mesh, cinders.root); let slams = 0
  // ---------- EXP และเลเวล ----------
  const growing = () => !lab && !story?.on && zone !== 'camp' && zone !== 'kingdom' && zone !== 'siege' // ห้องซ้อมกับบทเปิดเรื่องไม่ได้และไม่เสีย EXP
  const city = () => zone === 'ruins' && !story?.on
  // ---------- ป่าสไลม์ ----------
  const woodStage = { ...stage, hit: (light?: boolean) => onHit(light), col: forest.col }, brood = new Brood(hero, woodStage), fx = new ElementFx(hero, woodStage), kingFx = new ElementFx(hero, { ...stage, col: arena.col }), knights = KINDS.map(k => new SlimeKnight(k, hero, woodStage, fx, forest.root)), woodHaven = HEARTHS.map((f, i) => ({ x: f.x, z: f.z, r: i ? 12 : 14 })), riddles = new Riddles(hero, forest.col, woodStage), map = new MiniMap(), charts = { forest: forestMap(), city: chartOf(kingdom.col, 26), village: chartOf(village.col, TOWN_R), moor: moorMap(), port: portMap(), coast: coastMap() }
  forest.root.add(brood.root, fx.root, riddles.root); arena.root.add(kingFx.root); boss.magic = kingFx; kingFx.mul = BOSS.blade / KNIGHT.wave
  for (const k of knights) if (save.keys?.includes(k.k)) { k.dead = true; k.reset() }
  if (lab) riddles.bare(); else { riddles.load([...new Set([...save.seals ?? [], ...save.keys ?? []])], save.orbs ?? [], save.poles ?? []); for (const k of save.keys ?? []) riddles.free(k, true); for (const k of knights) { k.sealed = !riddles.done.has(k.k); k.harden(save.keys?.length ?? 0) } }
  forest.kindle(save.lit!, true)
  riddles.onChange = () => { save.orbs = [...riddles.orbs]; save.poles = [...riddles.placed]; writeSave() }
  forest.set(save.keys ?? [], !!save.door, true); const tale = new Tale(hero, sfx, v => (TOWNSFOLK as readonly string[]).includes(v) ? village.root : (PORTFOLK as readonly string[]).includes(v) ? port.root : forest.root), foe = () => knights.find(k => k.active)
  // ---------- หมู่บ้านสายหมอกกับทุ่งตะเกียงดับ ----------
  const moorStage = { ...stage, hit: (light?: boolean) => onHit(light), col: moor.col }, fogFx = new ElementFx(hero, moorStage), orbs = new Orbs(hero, moorStage), ghosts = new Phantoms(hero, moorStage, orbs), gear = new Gadgets()
  const keeper = new Keeper(hero, moorStage, fogFx, orbs, moor.root), crow = new Crow(hero, moorStage, fogFx, orbs, moor.root), lantern = new Lantern(hero, moorStage, fogFx, orbs, moor.root), haunts = [keeper, crow, lantern], haunt = () => haunts.find(k => k.active && !k.dead), moorHaven = [{ x: MOOR_IN.x, z: MOOR_IN.z, r: 13 }]
  moor.root.add(fogFx.root, orbs.root, ghosts.root); scene.add(gear.root); const lamps = new Lamps(hero, moor, moorStage); if (fog.minis.includes('keeper') && !fog.lamps.includes('grave')) fog.lamps.push('grave') // ปิดเกมไปก่อนตะเกียงสุสานติด
  lamps.load(lab ? LAMPS : fog.lamps, !!fog.clear)
  for (const k of haunts) if (!lab && (fog.minis.includes(k.id as HauntId) || (k.id === 'lantern' && fog.clear))) { k.dead = true; k.reset() } lantern.asleep = !lab
  village.kindle(!!fog.fire, true); village.set(!!fog.clear, true); for (const l of moor.loot) l.g.visible = !lab && !fog.loot.includes(l.id)
  // ---------- เมืองท่าม่านหมอก ชายฝั่งเรือดำ และบนเรือดำ ----------
  const coastStage = { ...moorStage, col: coast.col }, shipStage = { ...moorStage, col: ship.col }, tideFx = new ElementFx(hero, coastStage), deckFx = new ElementFx(hero, shipStage), seaOrbs = new Orbs(hero, coastStage), deckOrbs = new Orbs(hero, shipStage), crew = new Crew(hero, coastStage, seaOrbs), coastHaven = [{ x: COAST_IN.x, z: COAST_IN.z, r: 13 }]
  const captain = new Captain(hero, coastStage, tideFx, seaOrbs, coast.root), crab = new Crab(hero, coastStage, tideFx, seaOrbs, coast.root), beasts = [captain, crab], beast = () => beasts.find(k => k.active && !k.dead), kraken = new Kraken(hero, shipStage, deckFx, deckOrbs), tides = new Tides(hero, coast, coastStage, tideFx, bay.answer!); crew.tide = () => coast.tide
  coast.root.add(tideFx.root, seaOrbs.root, crew.root); ship.root.add(deckFx.root, deckOrbs.root, kraken.root); for (const k of beasts) if (!lab && bay.minis.includes(k.id as 'captain')) { k.dead = true; k.reset() }
  if (!lab && bay.clear) { kraken.dead = true; kraken.reset() } captain.asleep = !lab && !bay.flags; tides.load(lab || !!bay.flags, !!bay.flame)
  const dressPort = () => { port.kindle(!!bay.fire, true); port.set(!!bay.called, !!bay.clear, true); port.shine(!!bay.called); coast.set(!bay.flame, !!bay.clear, !!bay.called); ship.set(!!bay.clear) }; dressPort(); for (const l of coast.loot) l.g.visible = !lab && !bay.loot.includes(l.id)
  // ---------- ชาวบ้าน: ถูกขังอยู่ในลานของอัศวิน ช่วยได้แล้วมาอยู่ที่กองไฟ ----------
  const HELD: Record<Element, WoodFolk> = { fire: 'child', ice: 'lumber', shock: 'fisher' }, REST_AT: Record<WoodFolk, [number, number]> = { baker: [2.5, .3], child: [2.3, 1.75], fisher: [2.5, -1.5], lumber: [1, 2.9] }, folkCol = {} as Record<WoodFolk, [number, number, number]>
  for (const v of Object.keys(REST_AT) as WoodFolk[]) forest.col.circles.push(folkCol[v] = [1e4, 0, .34])
  const captive = (v: WoodFolk) => KINDS.find(k => HELD[k] === v && !save.keys?.includes(k)), atCamp = () => (Object.keys(REST_AT) as WoodFolk[]).filter(v => !captive(v))
  // คนในหมู่บ้าน: หมอกยังอยู่ก็หลบในบ้าน หมอกหายแล้วออกมาเฝ้าร้านและเดินเล่น
  const KEEP: Record<ShopId, Villager> = { arms: 'armsman', armor: 'tailor', goods: 'grocer', smith: 'smith' }, WALKS: Partial<Record<Villager, [number, number][]>> = { girl: [[4.6, 4.8], [-4.4, 5.6], [-5.4, -3.2], [2.2, -6.2], [6.6, .6]], farmer: [[13.5, -3.5], [8.5, -1.8], [6.8, 6.6], [9.5, 11.5], [6.8, 6.6], [8.5, -1.8]] }, stroll: Partial<Record<Villager, { i: number; t: number }>> = {}
  const settleTown = () => {
    const show = !lab && !!fog.clear; for (const v of TOWNSFOLK) { const a = tale.cast[v]; a.show(show); a.feel(); a.idle = 'Idle'; a.goal = undefined }
    if (!show) return
    for (const [id, v] of Object.entries(KEEP) as [ShopId, Villager][]) { const q = shopFront(id, 3.7), a = tale.cast[v]; a.place(q.x, q.z, Math.atan2(-SHOPS[id].x, -SHOPS[id].z)); a.play('Idle', 0) }
    tale.cast.elder.place(ELDER_DOOR.x - .6, ELDER_DOOR.z - 1.6, Math.PI + .4); for (const v of ['girl', 'farmer'] as const) { const w = WALKS[v]!; tale.cast[v].speed = v === 'girl' ? 2 : 1.1; tale.cast[v].place(w[0][0], w[0][1]); stroll[v] = { i: 0, t: 1 } }
  }
  const tickTown = (dt: number) => { if (!fog.clear || lab) return; for (const v of ['girl', 'farmer'] as const) { const a = tale.cast[v], s = stroll[v]; if (!s || a.goal) continue; if (a.pos.distanceTo(hero.root.position) < 2) { a.look(hero.root.position); continue } if ((s.t -= dt) > 0) continue; s.i = (s.i + 1) % WALKS[v]!.length; s.t = 1.5 + Math.random() * 3; const [x, z] = WALKS[v]![s.i]; a.goal = new THREE.Vector3(x, 0, z) } }
  const bayTale = voyage({ tale, hero, hud, sfx, port, coast, ship, kraken, captain, bay, lab, shake: shakeCam, toPort: () => { dressPort(); setZone('port') }, toShip: () => { ship.set(true); setZone('ship') } })
  const settle = tale.settle = () => {
    settleTown(); bayTale.settle()
    for (const v of Object.keys(REST_AT) as WoodFolk[]) {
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
    const S = id === 'captain' ? WRECK : id === 'crab' ? CAPE : undefined, M = id === 'keeper' || id === 'crow' || id === 'lantern' ? DEN[id] : undefined, L = S ?? M ?? (id === 'fire' || id === 'ice' || id === 'shock' ? LAIR[id] : null), f = S === WRECK ? Math.PI : S ? Math.atan2(-JETTY.u.x, -JETTY.u.z) : M ? Math.PI / 2 : L ? Math.atan2(WOOD_FIRE.x - L.x, WOOD_FIRE.z - L.z) : 0, at = L ? new THREE.Vector3(L.x + Math.sin(f) * 13, 0, L.z + Math.cos(f) * 13) : id === 'slime' ? ARENA_SPAWN : id === 'kraken' ? SHIP_IN : new THREE.Vector3(0, 0, -2.6)
    await travel(S ? 'coast' : M ? 'moor' : L ? 'forest' : id === 'slime' ? 'arena' : id === 'kraken' ? 'ship' : 'siege', at, L ? f + Math.PI : id === 'kraken' ? 0 : Math.PI, () => {
      endBout(); bout = id; hero.respawn(at, Math.PI); for (const k of knights) { k.dead = k.k !== id; k.reset() } for (const k of [...haunts, ...beasts]) { k.dead = k.id !== id; k.reset() } if (id === 'kraken') { kraken.dead = false; kraken.reset() }
      if (id === 'king') { demon!.show(true).place(0, -10.5, 0); demon!.idle = 'Idle'; demon!.play('Idle', 0) }
    })
    if (id === 'king' && bout === 'king') { demon!.fight(); sfx.play('roar', { pos: demon!.pos }); shakeCam(.6) }
    if (id === 'kraken' && bout === 'kraken') { kraken.start(); sfx.play('roar', { pitch: .5 }); shakeCam(.6) }
  }
  brood.onSlain = (at, exp) => { gainExp(Math.max(1, Math.round(exp * hero.max.find * Math.max(.05, 1 - .25 * Math.max(0, save.level! - WOOD_LEVEL))))); gainSoul(exp, at); cinders.release(at, exp > 10 ? 10 : 4, true); spoil(at, 'slime', 'slimeHammer', exp > 10) }
  ghosts.onSlain = (at, exp) => { gainExp(Math.max(1, Math.round(exp * hero.max.find * Math.max(.05, 1 - .25 * Math.max(0, save.level! - MOOR_LEVEL))))); gainSoul(exp, at); cinders.release(at, exp > 20 ? 12 : 5, true); if (Math.random() < (exp > 20 ? .3 : .08)) drop(at, 'crystal', 1); spoil(at, 'mist', 'moonScythe', exp > 20) }
  crew.onSlain = (at, exp, big) => { gainExp(Math.max(1, Math.round(exp * hero.max.find * Math.max(.05, 1 - .25 * Math.max(0, save.level! - COAST_LEVEL))))); gainSoul(exp, at); cinders.release(at, big ? 12 : 5, true); if (Math.random() < (big ? .3 : .08)) drop(at, 'crystal', 1); spoil(at, 'tide', 'harpoon', big) }
  /** ระดับของทุ่ง ของชายฝั่ง */ const MOOR_LEVEL = 12, COAST_LEVEL = 18, NAMES: Record<LootKind, string> = { crystal: 'คริสตัลตีบวก', bomb: 'ระเบิด', brew: 'ยาพลัง', stone: 'หินกลับกองไฟ' }
  /** ได้ของใช้หรือคริสตัล */
  const gainKit = (k: LootKind, n: number) => { kit[k] += n; writeSave(); hud.got('ได้ของ', `${NAMES[k]}${n > 1 ? ` ×${n}` : ''}`, `<span class="art"><img src="${hud.pics[k]}" alt=""></span>`); sfx.play('heal', { pitch: 1.3 }) }
  const drop = (at: THREE.Vector3, k: LootKind, n: number) => { const m = lootMesh(k); m.scale.setScalar(1.5); fall(at, 0x8ae8ff, m, () => gainKit(k, n)) }
  // ของที่ตกจากตัวใหญ่: เด้งขึ้น ลอยครู่หนึ่ง แล้วพุ่งเข้าหาตัว
  const falls: { o: THREE.Group; t: number; from: THREE.Vector3; got: () => void }[] = []
  const fall = (at: THREE.Vector3, color: number, art: THREE.Object3D, got: () => void) => { const o = new THREE.Group(), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, transparent: true, opacity: .7, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(2.2); o.add(art, halo); o.position.copy(at).setY(1); scene.add(o); falls.push({ o, t: 0, from: at.clone().setY(1), got }) }
  const shard = (color: THREE.ColorRepresentation) => { const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .25 }), ring = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 10, 24, 2.3), gold), gem = new THREE.Mesh(new THREE.OctahedronGeometry(.17), new THREE.MeshPhysicalMaterial({ color, roughness: .1, clearcoat: 1, emissive: color, emissiveIntensity: .7 })); ring.rotation.z = .42; ring.position.y = -.12; gem.position.y = .1; const spike = new THREE.Mesh(new THREE.ConeGeometry(.07, .24, 8), gold); spike.position.y = .32; g.add(ring, gem, spike); return g }
  const tickFalls = (dt: number) => { for (const f of [...falls]) { f.t += dt; const p = hero.root.position, k = THREE.MathUtils.clamp((f.t - 1.7) / .5, 0, 1); f.o.position.copy(f.from).setY(1 + 1.1 * Math.sin(Math.min(1, f.t / .8) * Math.PI / 2) + Math.sin(f.t * 3) * .08).lerp(p.clone().setY(p.y + 1), k * k); f.o.rotation.y += dt * (2 + k * 12); if (k >= 1) { f.o.removeFromParent(); falls.splice(falls.indexOf(f), 1); f.got() } } }
  // ---------- ของสวมใส่ที่มอนทำตก: แต่ละพวกตกเฉพาะชุดและอาวุธของตัวเอง ----------
  /** โอกาสได้ชิ้นชุด (สุ่มหมวก เกราะ ผ้าคลุม) และโอกาสได้อาวุธ ของตัวเล็กกับตัวใหญ่ */
  const SPOIL = { small: { piece: .035, arm: .008 }, big: { piece: .12, arm: .035 } }
  const spoil = (at: THREE.Vector3, set: SetId, arm: string, big: boolean) => { if (lab) return; const S = big ? SPOIL.big : SPOIL.small, r = Math.random(); if (r < S.arm) dropItem(at, arm); else if (r < S.arm + S.piece) dropItem(at, `${set}.${['helm', 'armor', 'cape'][Math.floor(Math.random() * 3)]}`) }
  const dropItem = (at: THREE.Vector3, kind: string) => {
    const c = document.createElement('canvas'), x = c.getContext('2d')!, img = new Image(), tex = new THREE.CanvasTexture(c), it = itemOf(kind); c.width = c.height = 128; tex.colorSpace = THREE.SRGBColorSpace
    img.onload = () => { x.beginPath(); x.arc(64, 64, 60, 0, 7); x.save(); x.clip(); x.drawImage(img, 0, 0, 128, 128); x.restore(); x.lineWidth = 7; x.strokeStyle = '#' + it.accent.toString(16).padStart(6, '0'); x.stroke(); tex.needsUpdate = true }; img.src = hud.pics[kind]
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.setScalar(.95); s.renderOrder = 2; sfx.play('crown', { pos: at, vol: .7, pitch: 1.4 }); skillFx.motes(at.clone().setY(.8), 24, it.accent, 4, .3, 1, 1.6)
    fall(at, it.accent, s, () => { inv.add(kind); keep(); hud.got(it.weapon ? 'ได้อาวุธ' : it.slot === 'charm' ? 'ได้เครื่องราง' : 'ได้ชุดเกราะ', it.name, `<img src="${hud.pics[kind]}" alt="">`); sfx.play('heal', { pitch: 1.3 }) })
  }
  const art = (k: string, svg: string) => `<span class="art ${k}">${svg}</span>`
  for (const k of knights) k.onDefeat = at => {
    if (lab) { fx.clear(); win(`ล้ม${k.name}ได้แล้ว`); return }
    save.keys = [...(save.keys ?? []), k.k]; locked = false; fx.clear(); gainExp(Math.round(KNIGHT.exp * hero.max.find)); gainSoul(KNIGHT.exp, at); cinders.release(at, 20, true)
    fall(at, KNIGHTS[k.k] && LAIR[k.k] ? { fire: 0xff5a2a, ice: 0x6ad4ff, shock: 0xffe24a }[k.k] : 0, shard({ fire: 0xff4a1a, ice: 0x5ac8ff, shock: 0xffd42a }[k.k]), () => { forest.set(save.keys!, !!save.door); hud.got('ได้ชิ้นส่วนกุญแจ', { fire: 'เสี้ยวเพลิง', ice: 'เสี้ยวน้ำแข็ง', shock: 'เสี้ยวอัสนี' }[k.k], art(k.k, KEY_SVG)); sfx.play('victory'); freed = k.k; for (const o of knights) o.harden(save.keys!.length) })
  }
  for (const k of haunts) k.onDefeat = at => {
    orbs.clear(); fogFx.clear(); locked = false; if (lab) { win(`ล้ม${k.name}ได้แล้ว`); return }
    const id = k.id as HauntId, I = HAUNT[id]; gainExp(Math.round(I.exp * hero.max.find)); gainSoul(I.exp, at); cinders.release(at, 30, true); drop(at, 'crystal', I.gems)
    if (id === 'lantern') { fog.clear = true; save.hearth = 'village'; if (save.lost?.zone === 'moor') save.lost = undefined; dawn = 5; hud.banner('ปราบปีศาจตะเกียงหมอกได้แล้ว', 'win'); setTimeout(() => sfx.play('victory'), 600) } else { fog.minis.push(id); if (id === 'keeper') grave = 3; hud.banner(`ล้ม${k.name}ได้แล้ว`, 'win') } writeSave()
  }
  // ของสำคัญของเมืองท่า: แตรกับเลนส์มากับมินิบอสพร้อมเครื่องราง ไฟวิญญาณอยู่ในถ้ำ
  const signal = (id: SignalId) => { hud.got('ได้สัญญาณเรียกเรือ', SIGNAL[id].name, art(id, SIGNAL[id].svg)); sfx.play('victory') }
  const giveCharm = (id: CharmId) => { if (!inv.has(`charm.${id}`)) inv.add(`charm.${id}`); keep() }
  if (!lab) { if (bay.minis.includes('captain')) giveCharm('fang'); if (bay.minis.includes('crab')) giveCharm('heart') } // ปิดเกมไปก่อนเก็บ
  for (const k of beasts) k.onDefeat = at => {
    seaOrbs.clear(); tideFx.clear(); locked = false; if (lab) { win(`ล้ม${k.name}ได้แล้ว`); return }
    const id = k.id as 'captain' | 'crab', I = HAUNT[id], got: SignalId = id === 'captain' ? 'horn' : 'lens'; bay.minis.push(id); writeSave(); gainExp(Math.round(I.exp * hero.max.find)); gainSoul(I.exp, at); cinders.release(at, 30, true); drop(at, 'crystal', I.gems); hud.banner(`ล้ม${k.name}ได้แล้ว`, 'win')
    setTimeout(() => dropItem(at, id === 'captain' ? 'charm.fang' : 'charm.heart'), 2600); setTimeout(() => signal(got), 6800)
  }
  tides.onFlags = () => { bay.flags = true; writeSave(); flagged = 1.1 }
  tides.onFlame = () => { bay.flame = true; writeSave(); coast.set(false, !!bay.clear, !!bay.called); signal('flame'); skillFx.motes(hero.root.position.clone().setY(1), 40, 0x7affe0, 3, .5, 1.2, 1.6) }
  kraken.onDefeat = () => {
    deckOrbs.clear(); deckFx.clear(); locked = false; if (lab) { win(`ล้ม${KRAKEN.name}ได้แล้ว`); return }
    bay.clear = true; if (save.lost?.zone === 'ship') save.lost = undefined; writeSave(); gainExp(Math.round(KRAKEN.exp * hero.max.find)); gainSoul(KRAKEN.exp, V3(0, 0, 14)); cinders.release(V3(0, 0, 14), 40, true); drop(V3(0, 0, 11), 'crystal', 8); hud.banner(`ล้ม${KRAKEN.name}ได้แล้ว`, 'win'); setTimeout(() => sfx.play('victory'), 600); calmT = 5
  }
  /** นับถอยหลังก่อนฉากธงครบ และฉากพายุสงบ (เซฟที่ปิดไปก่อนก็แค่ข้ามฉาก) */
  let flagged = -1, calmT = -1
  /** นับถอยหลังก่อนฉากหมอกจาง และตะเกียงที่เพิ่งติดรอเล่นฉาก */
  let dawn = -1, grave = 0; const kindled: LampId[] = []
  lamps.onLit = id => { fog.lamps = [...lamps.on]; writeSave(); kindled.push(id) }
  const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const lead = () => { hud.curtain(false); cam.yaw = hero.facing + Math.PI; cam.target.copy(hero.root.position).setY(1.1); snapCam() }
  /** ให้ผู้เล่นกับชาวบ้านยืนคุยกันข้างกองไฟ */
  const meet = (v: WoodFolk, d = 1.5) => { const a = tale.cast[v], [x, z] = REST_AT[v], n = Math.hypot(x, z), at = V3(WOOD_FIRE.x + x + x / n * d, 0, WOOD_FIRE.z + z + z / n * d); hero.place(at, Math.atan2(a.pos.x - at.x, a.pos.z - at.z)); a.look(at); a.root.rotation.y = a.face }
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
    for (const v of ['baker', 'fisher', 'lumber'] as WoodFolk[]) tale.cast[v].look(hero.root.position)
    yield* tale.talk('fisher', 'ถ้านางถูกพาลงใต้ ก็มีแต่เรือดำลำนั้นแหละ มันจะออกเมื่อหมอกลงจัด', .7, 'calm'); yield* tale.talk('lumber', 'ประตูเปิดแล้ว ทางลงใต้ไปเมืองท่าม่านหมอกโล่งแล้วล่ะ', -.6)
    yield* tale.talk('baker', 'พวกเราจะเฝ้ากองไฟรออยู่ตรงนี้ พานางกลับมาให้ได้นะ', .8, 'smile'); tale.hush(); hud.curtain(true, '#000'); yield .6
  }
  // ---------- เรื่องของหมู่บ้านสายหมอก ----------
  const doorCut = (door: THREE.Vector3, side = 1.4) => { const n = door.clone().setY(0).normalize(), a = door.clone().addScaledVector(n, -5.2).add(V3(-n.z * side, 1.9, n.x * side)); tale.cut(a, door.clone().addScaledVector(n, 2).setY(1.5), a.clone().addScaledVector(n, .7), door.clone().addScaledVector(n, 2).setY(1.5), 8, 42) }
  const arriveScene = function* (): Script {
    tale.cut(V3(-5, 5.5, -29), V3(0, 1.5, 0), V3(-3.4, 4.4, -24), V3(0, 1.4, 2), 8, 50); yield* tale.tell('หมู่บ้านแห่งสายหมอก')
    tale.cut(V3(9, 2.4, 3), V3(-10, 1.6, -9), V3(5, 2.2, 5), V3(-11, 1.6, -9), 7, 46); yield* tale.tell('ไฟดับ ร้านปิด ไม่มีใครอยู่บนถนนสักคน')
    doorCut(ELDER_DOOR); yield* tale.say('เสียงจากในบ้าน', 'ใครน่ะ!? อย่าเปิดประตูเด็ดขาด… ถ้าเป็นคนก็พูดมา!', .7); yield* tale.say('ผู้ใหญ่บ้าน', 'อัศวินรึ… ฟังนะ หมอกนี่ไม่ใช่หมอกธรรมดา ใครเดินออกไปก็ไม่เคยกลับมา', .7)
    tale.cut(V3(-15, 3, 4), V3(-27, 1.6, 0), V3(-18, 2.4, 2.4), V3(-30, 1.8, 0), 8, 46); yield* tale.say('ผู้ใหญ่บ้าน', 'มันไหลมาจากทุ่งทางตะวันตก ตั้งแต่ตะเกียงศักดิ์สิทธิ์ทั้งสามดวงดับไป', .7)
    tale.cut(V3(4, 3, 14), V3(0, 2, 25), V3(2.4, 2.4, 17), V3(0, 2, 26), 7, 48); yield* tale.say('ผู้ใหญ่บ้าน', 'ทางลงใต้ไปเมืองท่าก็ถูกมันปิดไว้ ถ้าไม่ปราบต้นตอ ไม่มีใครไปไหนได้ทั้งนั้น', .7)
  }
  const HINT: Record<ShopId | 'elder', string[]> = {
    elder: ['จุดตะเกียงในทุ่งให้ครบสามดวง หมอกที่ปากถ้ำของมันถึงจะเปิด', 'กองไฟกลางลานยังจุดได้ พักให้หายเหนื่อยก่อนเถอะ'], arms: ['ร้านปิด! …ถ้าหมอกหายเมื่อไร ข้ามีเคียวดี ๆ ไว้ให้เจ้าเลย', 'ในไร่ร้างมีหุ่นไล่กาเดินได้ มันหวงคริสตัลนัก'],
    armor: ['นกฮูกศิลาน่ะ ต้องหมุนให้ตาส่องที่ตะเกียงทุกตัว หมุนตัวหนึ่งตัวถัดไปจะหมุนตาม', 'ตอนนี้ยังขายไม่ได้หรอก ขอโทษด้วยนะ'], goods: ['ระฆังในทุ่งมันร้องเองทุกคืน ถ้าตีตามลำดับเดียวกันได้ ตะเกียงคงติด', 'อย่าเคาะดังสิ เดี๋ยวมันได้ยิน!'], smith: ['ในหมอก มันแยกร่างหลอกคน… ดูที่ตะเกียง ของจริงไฟมันอุ่นและไหวไปมา', 'เจอคริสตัลตีบวกก็เก็บไว้ หมอกหายแล้วเอามาให้ข้า'],
  }
  let knocks = 0
  const knock = function* (id: ShopId | 'elder'): Script { const at = id === 'elder' ? ELDER_DOOR : shopFront(id, 2.4); hero.turn(at); sfx.play('thud', { vol: .7, pitch: 1.5 }); yield .3; sfx.play('thud', { vol: .7, pitch: 1.5 }); yield .5; doorCut(at); yield* tale.say(id === 'elder' ? 'ผู้ใหญ่บ้าน' : { arms: 'คนขายอาวุธ', armor: 'ช่างชุดเกราะ', goods: 'คนขายของชำ', smith: 'ช่างตีบวก' }[id], HINT[id][knocks++ % 2], { elder: .7, arms: .75, armor: 1.1, goods: 1.05, smith: .6 }[id]); tale.hush() }
  /** ตะเกียงติด: ลำแสงพุ่งขึ้นฟ้า ครบสามดวงแล้วหมอกหน้าลานปีศาจเปิด */
  const lampScene = function* (id: LampId): Script {
    const L = LAMP_AT[id], n = V3(hero.root.position.x - L.x, 0, hero.root.position.z - L.z).setY(0); if (n.length() < .5) n.set(1, 0, 0); n.normalize(); const at = (d: number, h: number, s = 0) => V3(L.x + n.x * d + n.z * s, h, L.z + n.z * d - n.x * s)
    tale.cut(at(8, 2.2, 2.6), at(0, 2.2), at(9.5, 3.4, 3), at(0, 4), 5, 48); yield .6; moor.set([...lamps.on], false); sfx.play('holy'); sfx.play('chargeUp', { vol: .7 }); skillFx.motes(V3(L.x, 2.4, L.z), 60, 0xffb050, 6, .6, 1.4, 2); skillFx.pulse(V3(L.x, 0, L.z), 9, 0xffb050); shakeCam(.35); yield 2.2
    const left = lamps.left.length; if (left) { yield* tale.tell(`หมอกจางลง… เหลืออีก ${left} ดวง`); return }
    hud.curtain(true, '#000'); yield .5; hud.curtain(false); tale.cut(V3(-72, 4.4, 5), V3(-88, 3, 0), V3(-77, 3.2, 3), V3(-89, 2.8, 0), 6, 48); sfx.play('rumble'); yield* tale.tell('แสงทั้งสามรวมกัน ม่านหมอกทางตะวันตกแยกออก')
  }
  const demonScene = function* (): Script {
    const D = DEN.lantern; hero.place(V3(D.x + 12.5, 0, 0), -Math.PI / 2); tale.cut(V3(D.x + 16, 2.6, 3.4), V3(D.x, 2.4, 0), V3(D.x + 11.5, 2, 2.2), V3(D.x, 3, 0), 6, 46); yield 1.6; sfx.play('roar', { pos: lantern.pos, pitch: .7 }); yield* tale.tell('ในหมอก มีแสงตะเกียงดวงหนึ่งลอยอยู่')
    tale.cut(V3(D.x + 6, 1.4, 2.6), V3(D.x, 4, 0), V3(D.x + 5, 1.2, 1.6), V3(D.x, 4.4, 0), 5, 50); yield* tale.say('ปีศาจตะเกียงหมอก', 'อีกหนึ่งดวงวิญญาณ… มาเป็นไส้ตะเกียงให้ข้าสิ', .45); tale.hush()
  }
  /** หมอกจาง ชาวบ้านออกมา */
  const dawnScene = function* (): Script {
    hud.curtain(true, '#fff'); yield 1; moor.set([...lamps.on], true, true); village.set(false, true); fog.fire = true; village.kindle(true, true); setZone('village'); hero.place(V3(0, 0, -3.4), Math.PI * 0); settleTown(); for (const v of TOWNSFOLK) tale.cast[v].show(false); hud.curtain(false)
    tale.cut(V3(-7, 7, -17), V3(0, 1.5, 2), V3(-5, 5.5, -14), V3(0, 1.5, 2), 7, 52); yield 1; village.set(true); applyMood('village'); sfx.play('holy'); yield* tale.tell('หมอกที่กลืนหมู่บ้านไว้ค่อย ๆ จางหายไป')
    settleTown(); const E = tale.cast.elder; E.place(1.1, -.8 - 1.0, Math.PI); hero.place(V3(.2, 0, -4.4), 0); tale.cast.girl.place(-2.4, -2.6, Math.PI - .6); tale.cast.farmer.place(3.4, -2.2, Math.PI + .6); for (const v of ['elder', 'girl', 'farmer'] as Villager[]) tale.cast[v].look(hero.root.position)
    tale.cast.girl.act('Cheer', 1); tale.cut(V3(-5, 2.4, -8), V3(.6, 1.1, -2), V3(-3.6, 2.1, -7.2), V3(.8, 1.1, -2), 5, 46); yield 1.4; yield* tale.talk('girl', 'แดด! ออกมาเล่นข้างนอกได้แล้ว!', .7, 'joy'); yield* tale.talk('elder', 'ท่านทำได้จริง ๆ … พวกเราเป็นหนี้ชีวิตท่านทั้งหมู่บ้าน', -.6, 'smile')
    tale.cut(V3(-3, 3, -3), V3(-11, 1.6, -10), V3(1, 3, -2), V3(11, 1.6, -10), 7, 50); yield* tale.say('ผู้ใหญ่บ้าน', 'ร้านทั้งสี่เปิดแล้ว อาวุธ ชุดเกราะ ของใช้ แล้วก็ช่างตีบวก ใช้ soul จ่ายได้เลย', .7)
    tale.cut(V3(3, 3, 15), V3(0, 1.6, 26), V3(1.6, 2.6, 18), V3(0, 1.6, 28), 6, 48); yield* tale.say('ผู้ใหญ่บ้าน', 'ทางลงใต้ก็โล่งแล้ว เมืองท่าม่านหมอกอยู่สุดถนนนี้', .7); tale.hush()
  }
  const endDawn = () => { fog.clear = fog.fire = true; writeSave(); setZone('village'); village.set(true, true); village.kindle(true, true); settle(); wipe(); hud.curtain(false); hero.place(V3(.2, 0, -4.4), 0); lead() }
  const TOWN_TALK: Partial<Record<Villager, string[]>> = { elder: ['อยู่พักให้หายเหนื่อยก่อนเถอะ กองไฟนี้เป็นของท่าน', 'เรือดำที่ท่านตามหา เทียบอยู่ที่เมืองท่าม่านหมอก ทางใต้นี่เอง'], girl: ['พี่อัศวินเก่งที่สุดเลย!', 'หนูจะไปเก็บดอกไม้ในทุ่งมาให้นะ!'], farmer: ['ฟักทองปีนี้รอดแล้ว ขอบใจมากนะ', 'ไร่ข้าวโพดทางใต้ของทุ่ง ข้าจะกลับไปปลูกใหม่'] }
  const townChat = function* (v: Villager): Script { const a = tale.cast[v], g = a.goal; a.goal = undefined; a.look(hero.root.position); hero.turn(a.pos); yield .2; yield* tale.talk(v, TOWN_TALK[v]![gossip++ % 2], .8); if (g) stroll[v]!.t = 1 }
  const endVision = () => { if (zone !== 'forest') setZone('forest'); settle(); brood.scatter(woodHaven); wipe(); hero.place(WOOD_FIRE.clone().add(V3(-1.3, 0, -2.6)), WOOD_FACE); lead(); hud.curtain(false); save.pendant = true; if (!save.lit!.includes(0)) save.lit!.push(0); forest.kindle(save.lit!, true); save.rest = 0; save.hearth = 'forest'; writeSave(); hud.got('ได้ของสำคัญ', 'จี้ของเจ้าหญิง', art('ice', PENDANT_SVG)); sfx.play('victory') }
  /** คุยกับชาวบ้านที่กองไฟ */
  const chat = function* (v: WoodFolk): Script {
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
    else if (v === 'lumber') yield* say(save.king ? 'ทางใต้หมอกหนา เดินตามป้ายไปนะท่าน' : 'ในป่านี้มีสามลาน อัศวินสไลม์เฝ้าอยู่ลานละตน ระวังตัวด้วยนะท่าน', .8)
    else yield* say(save.king ? 'ถึงท่าเรือแล้ว อย่าเชื่อคนที่ไม่มีเงาเชียวนะ' : 'ราชาสไลม์ตัวใหญ่ก็จริง แต่ตอนมันมึนหลังกลิ้งชนขอบลานน่ะ ฟันได้เต็มที่เลย', .8)
  }
  // เซฟจากระบบเก่า (จ่ายถ่านไฟซื้อแต้ม): แต้มที่อัพไว้ยังอยู่ คิดเลเวลจากแต้มนั้น ถ่านไฟที่เหลือกลายเป็น EXP
  if (save.level === undefined) { save.level = 1 + Math.ceil(Object.values(save.build ?? {}).reduce((a, b) => a + b, 0) / POINTS); save.exp = save.embers ?? 0; delete save.embers }
  // แยกสายกายภาพกับสายเวทย์แล้ว INT ไม่เพิ่มดาเมจอาวุธกายภาพ: คืนแต้มให้จัดใหม่หนึ่งครั้ง
  if (outdated(save.build ?? {}) || (!lab && save.paths !== 1)) save.build = {}; save.paths = 1
  const climb = () => { while (save.level! < LEVEL_MAX && save.exp! >= needOf(save.level!)) { save.exp! -= needOf(save.level!); save.level!++ } if (save.level! >= LEVEL_MAX) save.exp = 0 }
  climb()
  const showExp = () => { hud.level = save.level!; hud.exp = save.exp ?? 0; hud.points = (save.level! - 1) * POINTS - spentOf(save.build ?? {}) }
  /** ได้ EXP: เต็มแล้วเลเวลอัพ (อาจขึ้นหลายเลเวล) เลือดกับสตามินาเต็ม ได้แต้มไปใช้ที่กองไฟ */
  const gainExp = (n: number) => {
    const from = save.level!; if (from >= LEVEL_MAX) return
    save.exp = (save.exp ?? 0) + n; hud.gain(n); climb()
    showExp(); writeSave(); if (save.level === from) return
    hero.hp = hero.max.hp; hero.st = hero.max.st; hero.mp = hero.max.mp; hero.tired = false; hud.levelUp((save.level! - from) * POINTS); const p = hero.root.position
    sfx.play('holy'); skillFx.motes(p.clone().setY(.4), 60, 0xffc860, 3, .6, 1.3, 2.2); skillFx.pulse(p, 3, 0xffd070); skillFx.flash(p, 0xffc060, 11)
  }
  /** ได้ soul จากศัตรูที่ล้ม แยกจาก EXP ตายแล้วไม่หาย */
  const gainSoul = (exp: number, at: THREE.Vector3) => { const n = Math.round(soulOf(exp) * hero.max.soul); hud.soul = save.soul = (save.soul ?? 0) + n; hud.reap(n, at); writeSave() }
  hud.soul = save.soul ?? 0
  // แผนที่เปลี่ยนรูปได้: กอง EXP ที่ตกอยู่ในเซฟเก่าต้องอยู่ในที่ที่เดินถึง
  if (save.lost?.zone === 'forest') { const q = new THREE.Vector3(save.lost.x, 0, save.lost.z); for (let i = 0; i < 8; i++) collide(q, 1, forest.col); save.lost.x = q.x; save.lost.z = q.z }
  const showLost = () => cinders.drop(save.lost && (save.lost.zone ?? 'ruins') === zone ? new THREE.Vector3(save.lost.x, 0, save.lost.z) : undefined)
  riddles.onSolve = k => { save.seals = [...riddles.done]; writeSave(); sfx.play('holy'); shakeCam(.4); tale.play(sealScene(k), lead) }
  settle()
  hud.build = save.build ?? {}; showExp(); showLost()
  horde.onSlain = (at, big) => { if (!growing()) return; const exp = (big ? RUINS.brute : RUINS.imp).exp; gainExp(Math.round(exp * hero.max.find)); gainSoul(exp, at); cinders.release(at, big ? 14 : 5, true) }
  hud.onSpend = add => {
    const b: Build = { ...save.build }; for (const k of Object.keys(add) as StatKey[]) b[k] = (b[k] ?? 0) + add[k]!
    save.build = b; hud.build = b; showExp(); writeSave(); regrow(); hero.refill()
    const p = hero.root.position; sfx.play('holy'); cinders.release((zone === 'port' ? PORT_FIRE : zone === 'village' ? TOWN_FIRE : zone === 'forest' ? homeFire() : PYRE).clone().setY(.6), 24); skillFx.motes(p.clone().setY(.6), 50, 0xffa040, 2.6, .5, 1.2, 1.8); skillFx.pulse(p, 2.6, 0xffb050); skillFx.flash(p, 0xffa040, 10)
  }
  if (lab) hud.onSet = b => { save.build = b; hud.build = b; writeSave(); regrow(); hero.refill(); sfx.play('lock') }
  hero.onQuake = v => { cam.shake = Math.max(cam.shake, v) }
  hero.targets = () => zone === 'arena' ? boss.targets() : zone === 'forest' ? [...knights.flatMap(k => k.targets()), ...brood.targets()] : zone === 'moor' ? [...haunts.flatMap(k => k.targets()), ...ghosts.targets()] : zone === 'coast' ? [...beasts.flatMap(k => k.targets()), ...crew.targets()] : zone === 'ship' ? kraken.targets() : story?.on ? story.targets() : duel() ? [{ p: demon!.pos, r: demon!.r }] : city() ? horde.targets() : []
  /** ดาเมจเป็นวงของผู้เล่น ส่งให้ทุกอย่างในฉาก */
  const blast = (at: THREE.Vector3, r: number, dmg: number, force: number, once?: number) => { const key = once ?? ++slams + 1e6; if (zone === 'moor') { if (ghosts.smite(at, r, dmg, force, key) + haunts.reduce((n, k) => n + k.smite(at, r, dmg, key), 0)) onHit() } else if (zone === 'coast') { if (crew.smite(at, r, dmg, force, key) + beasts.reduce((n, k) => n + k.smite(at, r, dmg, key), 0)) onHit() } else if (zone === 'ship') { if (kraken.smite(at, r, dmg, key)) onHit() } else if (zone === 'arena') { if (once === undefined) boss.playerSlam(at, r, dmg); else if (boss.smite(at, r, dmg, key)) onHit() } else if (zone === 'forest') { if (brood.smite(at, r, dmg, force, key) + knights.reduce((n, k) => n + k.smite(at, r, dmg, key), 0)) onHit() } else if (duel()) { if (demon!.smite(at, r, dmg, key)) onHit() } else if (story?.on) { if (story.smite(at, r, dmg, force, key)) onHit() } else if (city() && horde.smite(at, r, dmg, force, key)) onHit() }
  hero.onBurst = blast; hero.onPulse = (at, r, dmg) => { pulsing = true; blast(at, r, dmg, 5, ++slams + 3e6); pulsing = false }
  // R กระโดดฟาดพื้น: สั่นกล้องแรง ในลานบอสส่งดาเมจให้บอสและร่างแยก
  hero.onSlam = (at, r, dmg) => { cam.shake = Math.max(cam.shake, .75); hitstop = .06; blast(at, r, dmg, 7) }
  gear.blast = blast; gear.sfx = stage.sfx; gear.shake = shakeCam; hero.onMoon = dmg => gear.fly(hero.root.position, hero.facing, dmg); gear.shades = hero.shades('X_Cut2', .2, moonScythe()); for (const s of gear.shades) gear.root.add(s.o)
  hero.onReap = (dmg, last) => { const p = hero.root.position, near = hero.targets().filter(t => Math.hypot(t.p.x - p.x, t.p.z - p.z) - t.r < MOON.reapRange), far = (t: { p: THREE.Vector3 }) => { const a = Math.atan2(t.p.x - p.x, t.p.z - p.z) - hero.facing; return t.p.distanceTo(p) + Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 4 }; near.sort((a, b) => far(a) - far(b)); gear.reap(p, hero.facing, near.slice(0, MOON.shades), dmg, last) }
  gear.foes = () => hero.targets(); hero.onSpell = (k, dmg, last, t) => { const p = hero.root.position; if (k === 'nova') gear.nova(p, dmg); else if (k === 'meteor') gear.meteor(t?.p ?? p.clone().add(V3(Math.sin(hero.facing) * 6, 0, Math.cos(hero.facing) * 6)), dmg, last, t); else gear.orb(hero.tip(), hero.facing, dmg, k === 'fire', t) }
  hero.onCancel = () => gear.drop(); hero.onRoll = () => { hitstop = slowmo = 0 }
  hero.onBall = (dmg, pop) => gear.ball(() => hero.root.position.clone().add(V3(Math.sin(hero.facing), 0, Math.cos(hero.facing)).multiplyScalar(1.9)), hero.facing, dmg, pop); gear.wall = (at, r) => hero.targets().some(t => !t.pull && Math.hypot(t.p.x - at.x, t.p.z - at.z) < t.r + r - .2)
  // ฉมวก: ขว้างโซ่เกี่ยว วังน้ำวน แทงรัวเป็นแนว · ลากเฉพาะตัวเล็ก
  hero.onHook = dmg => gear.hook(hero.root.position, hero.facing, dmg); hero.onPool = (at, dmg, burst) => gear.pool(at, dmg, burst); hero.onSpear = (a, b, r, dmg, force) => { const key = ++slams + 1e6, n = Math.max(1, Math.ceil(a.distanceTo(b) / r)); for (let i = 0; i <= n; i++) blast(a.clone().lerp(b, i / n), r, dmg, force, key) }
  gear.drag = (at, r, to) => { for (const q of hero.targets()) if (q.pull && Math.hypot(q.p.x - at.x, q.p.z - at.z) - q.r < r) q.pull(to) }
  // ของใช้: หักตอนที่ออกฤทธิ์จริง โดนขัดก่อนไม่เสียของ
  hero.onTool = (k, to) => {
    if (k === 'stone') { if (busy || story?.on || lab) return; kit.stone--; writeSave(); const [z, at, f] = homeAt(save.hearth); travel(z, at, f, () => { wipe(); boss.reset(); regroup(z); hero.refill() }); return }
    if (!lab) { kit[k]--; writeSave() } if (k === 'brew') { buff = BREW.time; regrow() } else gear.toss(hero.root.position.clone().add(V3(Math.sin(hero.facing) * .4, 1.5, Math.cos(hero.facing) * .4)), to)
  }
  /** ลูกกระจ๊อกของโซนกลับมาใหม่ */
  const regroup = (z: Zone) => { if (z === 'ruins') horde.scatter(haven); else if (z === 'forest') brood.scatter(woodHaven); else if (z === 'moor') { if (fog.clear) ghosts.scatter([...moorHaven, { x: DEN.lantern.x, z: 0, r: 24 }]); else ghosts.scatter(moorHaven) } else if (z === 'coast') crew.scatter(coastHaven) }
  // ร้านค้า
  const shop = new Shop({ inv, sfx, pics: () => hud.pics, till: () => ({ soul: save.soul ?? 0, crystal: kit.crystal, flask: save.flask ?? 0, tools: kit }), closed: () => {}, buy: (id, soul, gems) => {
    hud.soul = save.soul = (save.soul ?? 0) - soul; kit.crystal -= gems
    if (gems) { inv.plus[id] = (inv.plus[id] ?? 0) + 1; dress() } else if (id === 'flask') { inv.flask = save.flask = (save.flask ?? 0) + 1; regrow(); hero.flasks++ } else if (id === 'bomb' || id === 'brew' || id === 'stone') kit[id]++
    else { inv.add(id); keep() } writeSave()
  }, sell: (id, soul) => { if (!inv.drop(id)) return; hud.soul = save.soul = (save.soul ?? 0) + soul; keep() } })
  boss.onDefeat = () => { if (lab) win(); else { // ราชาสไลม์ตัวจริง: ได้แส้ แล้วเจอจี้ในตัวมัน
      save.king = true; if (!inv.has('slimeWhip')) inv.add('slimeWhip'); keep(); gainExp(Math.round(450 * hero.max.find)); gainSoul(450, boss.pos); cinders.release(boss.pos, 40, true)
      const w = hero.whip.handle.clone(true); w.traverse(x => { x.visible = true }); w.position.y = -.4; w.scale.setScalar(1.1); setTimeout(() => fall(boss.pos.clone(), 0xff9ad8, w, () => { hud.got('ได้อาวุธใหม่', WEAPONS.slimeWhip.name, `<img src="${hud.pics.slimeWhip}" alt="">`); sfx.play('victory'); vision = 4.6 }), 1800)
    }
    writeSave(); locked = false; hud.banner('ปราบราชาสไลม์ได้แล้ว', 'win'); setTimeout(() => sfx.play('victory'), 600) }

  let story: Story | undefined
  divine.sfx = (n, pos, vol, pitch) => sfx.play(n, { pos, vol, pitch }); divine.shake = v => { cam.shake = Math.max(cam.shake, v) }; divine.smite = (at, r, dmg, force, key) => story?.on ? story.smite(at, r, dmg, force, key) : !lab ? 0 : zone === 'arena' ? boss.smite(at, r, dmg, key) : zone === 'forest' ? knights.reduce((n, k) => n + k.smite(at, r, dmg, key), 0) : zone === 'moor' ? haunts.reduce((n, k) => n + k.smite(at, r, dmg, key), 0) : zone === 'coast' ? beasts.reduce((n, k) => n + k.smite(at, r, dmg, key), 0) : zone === 'ship' ? kraken.smite(at, r, dmg, key) : duel() ? demon!.smite(at, r, dmg, key) : 0
  const inCity = (z: Zone) => z === 'kingdom' || z === 'siege' || z === 'ruins'
  let vision = save.king && !save.pendant ? 2 : -1
  const colOf = () => zone === 'port' ? port.col : zone === 'coast' ? coast.col : zone === 'ship' ? ship.col : zone === 'village' ? village.col : zone === 'moor' ? moor.col : zone === 'arena' ? arena.col : zone === 'forest' ? forest.col : zone === 'camp' ? world.col : kingdom.col
  const setZone = (z: Zone) => {
    kingdom.root.visible = inCity(z); kingdom.setState(z === 'siege' ? 'siege' : z === 'ruins' ? 'ruins' : 'day')
    zone = z; world.root.visible = z === 'camp'; arena.root.visible = z === 'arena'; forest.root.visible = z === 'forest'; village.root.visible = z === 'village'; moor.root.visible = z === 'moor'; port.root.visible = z === 'port'; coast.root.visible = z === 'coast'; ship.root.visible = z === 'ship'; gear.clear(); locked = false
    applyMood(z); press.reset(); showLost(); nextTown.visible = !lab && !!save.king; waveMat.emissive.set(0xffffff)
  }
  const moodOf = (z: Zone) => fog.clear && !lab && (z === 'village' || z === 'moor') ? `${z}Day` as const : bay.clear && !lab && (z === 'port' || z === 'coast' || z === 'ship') ? `${z}Day` as const : z
  const applyMood = (z: Zone) => {
    const q = moodOf(z), m = MOODS[q]; heavens.setMood(m); scene.environment = ENV[q]; scene.environmentIntensity = m.env; scene.fog = new THREE.FogExp2(m.fog, m.dense ?? .008)
    hemi.color.set(m.hemiSky); hemi.groundColor.set(m.hemiGround); hemi.intensity = m.hemi; star.color.set(m.sun); star.intensity = m.sunPower
  }
  setZone(lab ? 'camp' : inPort ? 'port' : inTown ? 'village' : inWood ? 'forest' : 'ruins')
  // บทเปิดเรื่อง: สร้างอาณาจักรและตัวละครเฉพาะตอนที่ยังเล่นไม่จบ · ในเรื่องใส่ชุดตั้งต้นกับดาบโล่ จบแล้วคืนของเดิม
  title.classList.add('gone'); started = true
  if (chapter !== 'done') {
    story = new Story({
      scene, hero, hud, sfx, kingdom, setZone, omen: () => applyMood('siege'), shake: shakeCam, stage, horde,
      // ก่อนตาย = องครักษ์ผู้มีดาบเทพ · ฟื้นจากเถ้า = เหลือแค่ชุดพเนจรกับดาบโล่
      power: v => { divine.clear(); if (v) { hero.perk = null; hero.wearSet(ROYAL); hero.setWeapon(DAWNBLADE); hero.grow({}) } else { hero.wearSet(OUTFITS.wanderer); hero.setWeapon(WEAPONS.swordShield); hero.grow(save.build ?? {}, inv.bonus()); hero.refill() } },
      aimCam: yaw => { cam.yaw = yaw ?? hero.facing + Math.PI; cam.pitch = .4; cam.target.copy(hero.root.position).setY(1.1); cam.dist = 9.5; snapCam() },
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

  hud.pics = shootItems(renderer, hero, ENV.camp, scene, lab, { crystal: [lootMesh('crystal'), 0x7ae8ff], bomb: [lootMesh('bomb'), 0xff8a3a], brew: [lootMesh('brew'), 0xc85aff], stone: [lootMesh('stone'), 0x7affb0], flask: [lootMesh('flask'), 0xff9a3a], mana: [lootMesh('mana'), 0x5aa8ff], ...Object.fromEntries((Object.keys(CHARMS) as CharmId[]).map(k => [`charm.${k}`, [charmMesh(k), CHARMS[k].accent]])) }); hero.place(START, START_FACE); dress(); hero.refill()
  const clock = new THREE.Clock(); let t = 0
  /** ถ่ายรูปบอสในฉากจริงไว้ทำการ์ดเลือก */
  const portrait = (id: BoutId) => {
    const L = id === 'fire' || id === 'ice' || id === 'shock' ? LAIR[id] : null, S = beasts.find(k => k.id === id), M = haunts.find(k => k.id === id); setZone(S ? 'coast' : id === 'kraken' ? 'ship' : M ? 'moor' : L ? 'forest' : id === 'slime' ? 'arena' : 'siege'); hero.hidden = true; hero.root.visible = false; hero.cape.mesh.visible = false
    let at: THREE.Vector3, face: number, h: number, D: number
    if (S) { const H = S === captain ? WRECK : CAPE; S.dead = false; S.reset(); S.frozen = true; hero.place(new THREE.Vector3(H.x + 14, 0, H.z), 0); for (let i = 0; i < 20; i++) S.update(1 / 60); S.frozen = false; at = S.pos.clone(); face = Math.PI / 2; h = 1.8; D = S === captain ? 6 : 8.4; coast.tick(.3, t, at) }
    else if (id === 'kraken') { kraken.dead = false; kraken.reset(); hero.place(SHIP_IN, 0); kraken.start(); for (let i = 0; i < 1500 && !kraken.open; i++) { if (i % 60 === 59) kraken.expose(); kraken.update(1 / 60) } for (let i = 0; i < 50; i++) kraken.update(1 / 60); at = new THREE.Vector3(0, 0, 17); face = Math.PI; h = 3; D = 11.5; ship.tick(.1, t, at) }
    else if (M) { M.dead = false; M.reset(); M.frozen = true; const h0 = DEN[M.id as HauntId]; hero.place(new THREE.Vector3(h0.x + 14, 0, h0.z), 0); for (let i = 0; i < 20; i++) M.update(1 / 60); M.frozen = false; at = M.pos.clone(); face = Math.PI / 2; h = M.id === 'lantern' ? 3.2 : 1.8; D = M.id === 'lantern' ? 8.4 : 6; moor.tick(.3, t, at) }
    else if (L) { const k = knights.find(q => q.k === id)!; k.reset(); hero.place(new THREE.Vector3(L.x, 0, L.z + 14), 0); for (let i = 0; i < 20; i++) k.update(1 / 60); at = k.pos.clone(); face = Math.atan2(WOOD_FIRE.x - L.x, WOOD_FIRE.z - L.z); h = 1.42; D = 6; forest.tick(0, t, at) }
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
  for (const z of [...(story ? ['kingdom', 'siege'] : []), ...(lab ? ['siege', 'forest', 'moor', 'coast', 'ship', 'arena', 'camp'] : inPort ? ['arena', 'ruins', 'forest', 'moor', 'village', 'coast', 'ship', 'port'] : inTown ? ['arena', 'ruins', 'forest', 'port', 'coast', 'ship', 'moor', 'village'] : inWood ? ['arena', 'ruins', 'port', 'coast', 'ship', 'village', 'moor', 'forest'] : ['arena', 'port', 'coast', 'ship', 'village', 'moor', 'forest', 'ruins'])] as Zone[]) {
    setZone(z); story?.warm(true); demon?.show(true).warmFx(true); horde.warm(true); if (z === 'arena') { boss.warm(); kingFx.warm() } if (z === 'forest') { hero.place(woodStart(), WOOD_FACE); cam.target.copy(woodStart()); snapCam(); brood.warm(woodStart()); fx.warm(); for (const k of knights) k.warm(true) } if (z === 'moor') { const at = V3(DEN.lantern.x + 9, 0, 0); hero.place(at, -Math.PI / 2); cam.target.copy(at); snapCam(); ghosts.warm(at); fogFx.warm(); orbs.fire(at.clone().setY(1), 0, 0, 0); for (const k of haunts) { k.warm(true); k.body.root.position.set(at.x - 3, 0, 0) } moor.tick(0, t, at) } if (z === 'coast') { const at = V3(WRECK.x, 0, WRECK.z - 9); hero.place(at, 0); cam.target.copy(at); snapCam(); crew.warm(at); tideFx.warm(); seaOrbs.fire(at.clone().setY(1), 0, 0, 0); for (const k of beasts) { k.warm(true); k.body.root.position.set(at.x + 3, 0, at.z + 4); k.body.root.visible = true } coast.tick(0, t, at) } if (z === 'ship') { hero.place(SHIP_IN, 0); cam.target.copy(SHIP_IN); snapCam(); kraken.root.visible = true; kraken.warm(true); deckFx.warm(); deckOrbs.fire(V3(0, 1, 0), 0, 0, 0); ship.tick(0, t, SHIP_IN) } gear.warm(); hero.warm(true); divine.warm(!!story || lab)
    renderer.setRenderTarget(composer.renderTarget1); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); composer.render()
  }
  hero.warm(false); story?.warm(false); horde.warm(false); divine.clear(); brood.clear(); fx.clear(); kingFx.clear(); gear.clear(); ghosts.clear(); orbs.clear(); fogFx.clear(); crew.clear(); seaOrbs.clear(); deckOrbs.clear(); tideFx.clear(); deckFx.clear(); kraken.warm(false); settle(); for (const k of beasts) { k.warm(false); k.reset() } for (const k of haunts) { k.warm(false); k.reset() } for (const k of knights) k.warm(false); hero.place(START, START_FACE); cam.target.copy(START).setY(1.1); if (inWood || inTown || inPort) cam.yaw = START_FACE + Math.PI; snapCam(); boss.reset(); if (lab) endBout()
  // ---------- เมนูหลัก หยุดเกม และประตูเลือกบอส ----------
  const ZONES: Partial<Record<Zone, string>> = { forest: 'ป่าสไลม์', village: 'หมู่บ้านสายหมอก', port: 'เมืองท่าม่านหมอก' }, bouts: Bout[] = [...KINDS.map(k => ({ id: k, name: KNIGHTS[k].name, tint: { fire: '#ff6a3a', ice: '#6ad4ff', shock: '#ffe24a' }[k], mini: true })), ...(['keeper', 'crow'] as const).map(k => ({ id: k, name: HAUNT[k].name, tint: k === 'crow' ? '#ffc050' : '#a8c8ff', mini: true })), ...(['captain', 'crab'] as const).map(k => ({ id: k, name: HAUNT[k].name, tint: k === 'crab' ? '#ff9a5a' : '#7affe0', mini: true })), { id: 'slime', name: BOSS_NAME, tint: '#ff8ad0', mini: false }, { id: 'lantern', name: HAUNT.lantern.name, tint: '#c8a0ff', mini: false }, { id: 'kraken', name: KRAKEN.name, tint: '#ff7a9a', mini: false }, { id: 'king', name: 'ราชาปีศาจ', tint: '#ff4a2a', mini: false }]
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
  else { front = 1; if (story) hero.hidden = true; else hero.sit(START_FIRE); menu.open('main') }
  bar.classList.add('done')

  const frame = (dt: number) => {
    t += dt
    pollPad(); shop.tick(); const ck = camKeys()
    // หมุนกล้องเอง: คลิกขวาค้างลาก · ลูกศร · ก้านขวาจอย
    if (!locked) cam.yaw -= look.dx * .005 + ck.x * 2.4 * dt
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + look.dy * .004 + ck.y * 1.4 * dt, -.1, 1.2); look.dx = look.dy = 0
    cam.zoom = THREE.MathUtils.clamp(cam.zoom + look.zoom * .8, -4, 6); look.zoom = 0
    const wdt = hitstop > 0 ? dt * .08 : slowmo > 0 ? dt * .4 : dt; if (hitstop <= 0) slowmo -= dt; hitstop -= dt

    // ล็อกเป้าบอส: กล้องหมุนให้บอสอยู่ตรงหน้า ฟันกับกลิ้งหันเข้าหาบอส
    const p = hero.root.position, told = !!story?.on || tale.on, prey = tale.on ? null : told ? story!.prey() : zone === 'moor' ? (h => h ? { pos: h.pos, focus: h.focus, hitR: h.hitR } : null)(haunt()?.up ? haunt() : undefined) ?? ghosts.nearest(locked ? 24 : 13) ?? null : zone === 'coast' ? (h => h ? { pos: h.pos, focus: h.focus, hitR: h.hitR } : null)(beast()?.up ? beast() : undefined) ?? crew.nearest(locked ? 24 : 13) ?? null : zone === 'ship' ? kraken.active && !kraken.dead ? kraken.nearest(24) ?? null : null : zone === 'arena' && boss.active && !boss.dead ? boss : zone === 'forest' ? foe() ?? brood.nearest(locked ? 24 : 13) ?? null : duel() ? duel() : city() ? horde.nearest(locked ? 24 : 15) ?? null : null, canLock = !!prey
    if (take('lock')) { locked = !locked && canLock && p.distanceTo(prey.pos) < 32; if (locked) sfx.play('lock') }
    if (!canLock) locked = false
    touch.tick(hero, canLock, locked)
    horde.hold = brood.hold = ghosts.hold = crew.hold = locked
    // กล้องอยู่กับที่จนกว่าผู้เล่นจะหมุนเอง · ล็อกเป้าเท่านั้นที่หันตามศัตรู และหันไม่เร็วเกินไปตอนประชิดตัว
    const fight = !!prey && !hero.dead && (told ? story!.duel : zone === 'arena' || !!foe() || !!duel() || !!haunt() || !!beast() || zone === 'ship')
    if (prey && locked) {
      const dx = p.x - prey.pos.x, dz = p.z - prey.pos.z; let d = Math.atan2(dx, dz) - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d))
      const top = 3.2 * THREE.MathUtils.smoothstep(Math.hypot(dx, dz), prey.hitR * .5, prey.hitR + 2.5); cam.yaw += THREE.MathUtils.clamp(d * 5, -top, top) * dt
    }

    // บนลานปริศนา: กล้องยกสูงให้เห็นทั้งกระดาน ออกมาแล้วกลับมุมเดิมที่ผู้เล่นตั้งไว้
    const plot = zone === 'forest' && !fight && !tale.on && !locked ? riddles.view(p) : undefined; rise += ((plot ? 1 : 0) - rise) * Math.min(1, 2.5 * dt)
    if (buff > 0 && (buff -= wdt) <= 0) regrow(); if (zone === 'village') tickTown(dt); if (zone === 'port') bayTale.tick(dt); gear.update(wdt, p); { const c = hero.chanting; gear.chant(p, c, hero.chantK === 'r', wdt) }
    hero.update(wdt, cam.yaw, colOf(), locked && prey ? prey.focus : undefined); tale.update(dt); if (story?.on) story.update(wdt, () => take('use')); else if (zone === 'forest' && tale.on) { for (const k of knights) if (!k.up || k.dead) k.update(dt); riddles.update(dt); fx.update(dt, camera.position) } else if (zone === 'forest') { riddles.update(wdt); if (!lab && !brood.haven) brood.scatter(woodHaven); brood.calm = !!foe(); brood.update(wdt); for (const k of knights) k.update(wdt); fx.update(wdt, camera.position) } else if (zone === 'moor') { if (tale.on) { orbs.clear(); for (const k of haunts) { k.frozen = true; k.update(dt); k.frozen = false } fogFx.update(dt, camera.position) } else { if (!lab) { if (!ghosts.haven) regroup('moor'); lamps.update(wdt) } ghosts.calm = !!haunt(); ghosts.update(wdt); for (const k of haunts) k.update(wdt); orbs.update(wdt); fogFx.update(wdt, camera.position) } } else if (zone === 'coast') { if (tale.on) { seaOrbs.clear(); for (const k of beasts) if (!k.asleep) { k.frozen = true; k.update(dt); k.frozen = false } } else { if (!lab && !crew.haven) regroup('coast'); crew.calm = !!beast(); if (!lab || bout) { crew.update(wdt); for (const k of beasts) if (!k.asleep) k.update(wdt) } tides.update(wdt, !!beast() || lab); tides.wave(wdt); seaOrbs.update(wdt) } if (captain.asleep) captain.vanish(); tideFx.update(wdt, camera.position) } else if (zone === 'ship') { kraken.frozen = tale.on; if (tale.on) deckOrbs.clear(); kraken.update(wdt); deckOrbs.update(wdt); deckFx.update(wdt, camera.position) } else if (bout === 'king') { if (won) { demon!.update(wdt); demon!.effects(wdt) } else { demon!.tickFoe(wdt, true); if (demon!.broken) { win('ราชาปีศาจเข่าทรุดแล้ว'); demon!.rest(); demon!.act('Stagger', 1, true, .1); skillFx.motes(demon!.pos.clone().setY(1.8), 40, 0xff3a1a, 3, .6, 1.2, -1); shakeCam(1) } } } else if (city() && !(menu.front && story)) { if (!horde.roaming) horde.scatter(haven); horde.update(wdt, true) }
    if (!started && !told && (p.distanceTo(START) > .4 || hero.sitting)) { started = true; title.classList.add('gone') }

    // ---------- จุดโต้ตอบ ----------
    let prompt: [string, string] = ['', '']
    if (story?.on) prompt = story.ask ? ['talk', story.ask] : ['', '']
    const hearth = lab && zone !== 'camp' ? undefined : zone === 'camp' ? FIRE : zone === 'ruins' ? PYRE : zone === 'port' ? PORT_FIRE : zone === 'village' ? TOWN_FIRE : zone === 'forest' ? HEARTHS.reduce((a, b) => p.distanceTo(b) < p.distanceTo(a) ? b : a) : undefined, free = !told && !busy && !hero.dead && !menu.front, by = (q: THREE.Vector3, r: number) => Math.hypot(p.x - q.x, p.z - q.z) < r, go = () => hero.state === 'move' && take('use')
    if (hearth && !told && !busy && !hero.dead) {
      const nearFire = Math.hypot(p.x - hearth.x, p.z - hearth.z) < 2.7, cold = zone === 'port' ? !bay.fire : zone === 'village' ? !fog.fire : zone === 'forest' && !save.lit!.includes(HEARTHS.indexOf(hearth)), nearDoor = zone === 'camp' && Math.abs(p.x) < 1.8 && p.z < DOOR_Z + 2.4
      if (hero.sitting) prompt = rested ? ['', ''] : ['sit', '…']
      else if (nearFire) prompt = cold ? ['kindle', '<kbd>F</kbd>จุดไฟ'] : ['fire', '<kbd>F</kbd>นั่งพักข้างกองไฟ']
      else if (nearDoor) prompt = ['door', '<kbd>F</kbd>เลือกบอส']
      if (nearFire && cold) { if (go()) { if (zone === 'port') { bay.fire = true; port.kindle(true) } else if (zone === 'village') { fog.fire = true; village.kindle(true) } else save.lit!.push(HEARTHS.indexOf(hearth)); writeSave(); forest.kindle(save.lit!); hero.turn(hearth); sfx.play('holy'); skillFx.motes(hearth.clone().setY(.5), 40, 0xffa040, 2.4, .5, 1.1, 1.8); skillFx.pulse(hearth, 2.4, 0xffb050); skillFx.flash(hearth, 0xffa040, 10) } }
      else if (nearFire && !hero.sitting && take('use')) hero.sit(hearth, () => { rested = true; hero.refill(); if (lab) boss.dead = false; boss.reset(); if (!lab) { save.hearth = zone; if (zone === 'forest') save.rest = Math.max(0, HEARTHS.indexOf(hearth)); writeSave() } if (zone === 'village') { wipe(); regroup('moor') } if (zone === 'port') { wipe(); regroup('coast') } if (zone === 'ruins') horde.scatter(haven); if (zone === 'forest') { brood.scatter(woodHaven); wipe() } })
      else if (nearDoor && hero.state === 'move' && take('use')) menu.open('pick')
      if (!hero.sitting) rested = false
      if (rested !== gearOpen) { gearOpen = rested; hud.gear(rested ? hero : null) }
    }
    if (zone === 'arena' && !busy && !hero.dead) {
      if (!boss.active && !boss.dead && p.z < ARENA_SPAWN.z - 3) boss.start() // เดินเข้าลาน บอสตกลงมา
      const nearGate = Math.hypot(p.x - GATE.x, p.z - GATE.z) < 3.4
      if (nearGate && !boss.active && !told && !falls.length) { prompt = ['gate', lab ? '<kbd>F</kbd>กลับไปกองไฟ' : '<kbd>F</kbd>กลับป่าสไลม์']; if (go()) { if (lab) camp(); else travel('forest', DOOR_STEP, Math.PI) } }
    }
    // ทางใต้ของลานราชาสไลม์ไปหมู่บ้านสายหมอก
    if (free && zone === 'arena' && !lab && save.pendant && !boss.active && !falls.length && Math.hypot(p.x, p.z + 15.6) < 3) { prompt = ['town', '<kbd>F</kbd>ไปหมู่บ้านสายหมอก']; if (go()) travel('village', TOWN_IN, 0) }
    if (free && zone === 'village' && !shop.at) {
      if (by(TOWN_IN, 2.4)) { prompt = ['north', '<kbd>F</kbd>กลับป่าสไลม์']; if (go()) travel('forest', DOOR_STEP, Math.PI, () => brood.scatter(woodHaven)) }
      if (by(TOWN_WEST, 2.8)) { prompt = ['west', '<kbd>F</kbd>ไปทุ่งตะเกียงดับ']; if (go()) travel('moor', MOOR_IN, -Math.PI / 2, () => { wipe(); regroup('moor') }) }
      if (fog.clear && by(TOWN_SOUTH, 2.6)) { prompt = ['southport', '<kbd>F</kbd>ไปเมืองท่าม่านหมอก']; if (go()) travel('port', PORT_IN, 0, wipe) }
      for (const id of Object.keys(SHOPS) as ShopId[]) if (by(shopFront(id, fog.clear ? 6.3 : 6), 2.1)) { prompt = [(fog.clear ? 'shop' : 'knock') + id, `<kbd>F</kbd>${fog.clear ? SHOPS[id].sign : 'เรียกคนในร้าน'}`]; if (go()) { if (fog.clear) { hero.turn(shopFront(id, 3.7)); tale.cast[KEEP[id]].act('Cheer', 1); shop.open(id) } else tale.play(knock(id), lead) } }
      if (!fog.clear && by(ELDER_DOOR, 2.4)) { prompt = ['knockelder', '<kbd>F</kbd>เคาะประตู']; if (go()) tale.play(knock('elder'), lead) }
      if (fog.clear) for (const v of ['elder', 'girl', 'farmer'] as const) if (by(tale.cast[v].pos, 1.6)) { prompt = ['chat' + v, '<kbd>F</kbd>คุย']; if (go()) tale.play(townChat(v), lead) }
      if (!fog.seen && hero.state === 'move' && hero.grounded && !tale.on) { fog.seen = true; writeSave(); tale.play(arriveScene(), () => { hero.place(V3(0, 0, -21), 0); lead() }) }
    }
    if (free && zone === 'moor' && !lab && !tale.on) {
      if (by(MOOR_EXIT, 4.6)) { prompt = ['east', '<kbd>F</kbd>กลับหมู่บ้าน']; if (go()) travel('village', TOWN_BACK, Math.PI / 2, wipe) }
      const calm = !haunt(), a = calm ? lamps.ask(p) : undefined; if (a) { prompt = [a.id, `<kbd>F</kbd>${a.text}`]; if (go()) a.act() }
      if (!fog.clear && lamps.left.length && by(V3(FOG_GATE.x + 2.5, 0, 0), 4)) prompt = ['fog' + lamps.left.length, `ตะเกียง ${3 - lamps.left.length}/3`]
      for (const l of moor.loot) if (l.g.visible && Math.hypot(l.x - p.x, l.z - p.z) < 1.5) { l.g.visible = false; fog.loot.push(l.id); gainKit(l.kind, l.n); skillFx.motes(p.clone().setY(.8), 16, 0xa8f0ff, 2.4, .4, .8, 1.2) }
      if (grave > 0 && (grave -= dt) <= 0) lamps.light('grave')
      if (hero.state === 'move' && hero.grounded && !falls.length && calm) {
        if (kindled.length) tale.play(lampScene(kindled.shift()!), () => { moor.set([...lamps.on], false); hud.curtain(false); lead() })
        else if (dawn > 0) { if ((dawn -= dt) <= 0) tale.play(dawnScene(), endDawn) }
        else if (!fog.clear && lantern.asleep && by(V3(DEN.lantern.x, 0, 0), 15.5)) { const wake = () => { lantern.asleep = false; fog.met = true; writeSave() }; if (fog.met) wake(); else tale.play(demonScene(), () => { wake(); lead() }) }
      }
    }
    // เมืองท่าม่านหมอก
    if (free && zone === 'port' && !shop.at && !tale.on) {
      if (by(PORT_IN, 2.4)) { prompt = ['northtown', '<kbd>F</kbd>กลับหมู่บ้านสายหมอก']; if (go()) travel('village', TOWN_SOUTH, Math.PI, wipe) }
      if (by(PORT_EAST, 2.8)) { prompt = ['coast', '<kbd>F</kbd>ไปชายฝั่งเรือดำ']; if (go()) travel('coast', COAST_IN, Math.PI / 2, () => { wipe(); regroup('coast') }) }
      for (const id of Object.keys(PORT_SHOPS) as PortShop[]) if (by(portFront(id, 6.3), 2.1)) { prompt = ['store' + id, `<kbd>F</kbd>${PORT_SHOPS[id].sign}`]; if (go()) { hero.turn(portFront(id, 3.7)); tale.cast[PORT_KEEP[id]].act('Cheer', 1); shop.open(id) } }
      for (const v of bayTale.folk) if (by(tale.cast[v].pos, 1.6)) { prompt = ['chat' + v, '<kbd>F</kbd>คุย']; if (go()) tale.play(bayTale.chat(v), lead) }
      const n = signalsOf(bay).length; if (!bay.called && prompt[0].slice(0, 4) !== 'chat' && by(V3(LIGHTHOUSE.x, 0, LIGHTHOUSE.z), 4.4)) { if (n < SIGNALS.length) prompt = ['beacon' + n, `สัญญาณเรียกเรือ ${n}/${SIGNALS.length}`]; else { prompt = ['beacon', '<kbd>F</kbd>จุดประภาคาร']; if (go()) tale.play(bayTale.call(), () => { bay.called = true; writeSave(); dressPort(); hud.curtain(false); lead() }) } }
      if (bay.called && by(PIER_END, 3)) { prompt = ['board', '<kbd>F</kbd>ขึ้นเรือดำ']; if (go()) travel('ship', SHIP_IN, 0, wipe) }
      if (!bay.seen && hero.state === 'move' && hero.grounded) { bay.seen = true; save.charms = inv.charms = true; inv.sync(); writeSave(); tale.play(bayTale.arrive(), () => { hud.curtain(false); hero.place(V3(0, 0, -24), 0); lead(); hud.got('เปิดช่องใหม่', 'เครื่องราง', `<img src="${hud.pics['charm.dew']}" alt="">`); sfx.play('victory') }) }
    }
    // ชายฝั่งเรือดำ
    if (free && zone === 'coast' && !lab && !tale.on) {
      if (by(COAST_EXIT, 4.6)) { prompt = ['west', '<kbd>F</kbd>กลับเมืองท่า']; if (go()) travel('port', PORT_BACK, -Math.PI / 2, wipe) }
      const calm = !beast(), a = calm ? tides.ask(p) : undefined; if (a) { prompt = [a.id, a.act ? `<kbd>F</kbd>${a.text}` : a.text]; if (a.act && go()) a.act() }
      for (const l of coast.loot) if (l.g.visible && Math.hypot(l.x - p.x, l.z - p.z) < 1.5) { l.g.visible = false; bay.loot.push(l.id); skillFx.motes(p.clone().setY(.8), 16, 0xa8f0ff, 2.4, .4, .8, 1.2); if (l.charm) { giveCharm(l.charm); hud.got('ได้เครื่องราง', CHARMS[l.charm].name, `<img src="${hud.pics[`charm.${l.charm}`]}" alt="">`); sfx.play('victory') } else gainKit(l.kind, l.n) }
      if (hero.state === 'move' && hero.grounded && !falls.length && calm) {
        if (!bay.beach) { bay.beach = true; writeSave(); tale.play(bayTale.beach(), () => { hero.place(COAST_IN, Math.PI / 2); lead() }) }
        else if (flagged > 0 && (flagged -= dt) <= 0) { crew.scatter([...coastHaven, WRECK]); tale.play(bayTale.flags(), () => { captain.asleep = false; captain.reset(); hero.place(V3(WRECK.x + 1, 0, WRECK.z - 11.5), 0); lead() }) }
      }
    }
    // บนเรือดำ: ขึ้นมาแล้วสู้ทันที ชนะแล้วเปิดห้องท้ายเรือ
    if (free && zone === 'ship' && !lab && !tale.on && hero.state === 'move' && hero.grounded) {
      if (!bay.clear && !kraken.active && kraken.hp === kraken.maxHp) { const go1 = () => { kraken.reset(); kraken.start(); sfx.play('roar', { pitch: .5 }) }; if (bay.met) go1(); else { bay.met = true; writeSave(); tale.play(bayTale.rise(), () => { hero.place(V3(0, 0, SHIP_IN.z + 4), 0); lead(); go1() }) } }
      if (bay.clear && calmT <= 0) {
        if (by(SHIP_EXIT, 2.4)) { prompt = ['ashore', '<kbd>F</kbd>ลงจากเรือ']; if (go()) travel('port', PIER_BACK, Math.PI, () => { wipe(); dressPort() }) }
        if (!bay.end && by(CABIN, 3)) { prompt = ['cabin', '<kbd>F</kbd>เปิดห้องท้ายเรือ']; if (go()) tale.play(bayTale.late(), () => { bay.end = true; ship.room.visible = false; save.hearth = 'port'; bay.fire = true; writeSave(); wipe(); dressPort(); if (zone !== 'port') setZone('port'); hero.place(bayTale.after, Math.PI); hud.curtain(false); lead(); hud.got('ได้ของสำคัญ', 'ผ้าผูกผมของเจ้าหญิง', art('ice', RIBBON_SVG)); sfx.play('victory'); setTimeout(() => hud.banner('ได้เรือดำ', 'win'), 4600) }) }
      }
      if (calmT > 0 && !falls.length && (calmT -= dt) <= 0) tale.play(bayTale.calm(), () => { ship.set(true); applyMood('ship'); hud.curtain(false); hero.place(V3(0, 0, 2), Math.PI); lead() })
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
      if (!foe()) {
        const a = riddles.ask(p); if (a) { prompt = [a.id, a.text]; if (go()) a.act() }
        for (const v of atCamp()) if (!a && !tale.on && by(tale.cast[v].pos, 1.6)) { prompt = ['chat' + v, '<kbd>F</kbd>คุย']; if (go()) tale.play(chat(v), lead) }
      }
      if (hero.state === 'move' && hero.grounded && !tale.on) {
        if (!save.wood) { save.wood = true; writeSave(); tale.play(woodScene(), lead) }
        else if (freed && !falls.length) { const k = freed; freed = undefined; tale.play(freeScene(k), () => { riddles.free(k, true); hero.place(hero.root.position.clone(), hero.facing); hud.curtain(false); lead() }) }
      }
    }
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
      if (deathT < 0) { deathT = 0; locked = false; if (growing()) { const n = save.exp ?? 0; save.lost = n ? zone === 'arena' ? { x: DOOR_STEP.x, z: DOOR_STEP.z - 2.5, n, zone: 'forest' } : zone === 'ship' ? { x: PIER_BACK.x, z: PIER_BACK.z, n, zone: 'port' } : { x: p.x, z: p.z, n, zone } : undefined; save.exp = 0; showExp(); writeSave(); showLost() } }
      deathT += dt
      if (deathT > .9 && deathT - dt <= .9) hud.banner('คุณตายแล้ว', 'dead')
      if (deathT > 4 && story?.on) { deathT = -1; story.retry() }
      else if (deathT > 4 && !busy) { const [z, at, f] = homeAt(zone === 'moor' ? 'village' : zone === 'coast' || zone === 'ship' ? 'port' : zone); buff = 0; regrow(); travel(z, at, f, () => { hero.respawn(at, f); if (lab) endBout(); boss.reset(); wipe(); regroup(z); if (z === 'village') regroup('moor'); if (z === 'port') regroup('coast'); hud.banner('', '') }) }
    } else deathT = -1

    // หมอกปีศาจบางลงตามตะเกียงที่ติด และข้นขึ้นตามจังหวะของบอส
    const aimSpot = tale.shot?.l0 ?? p; if (zone === 'moor' && (lab || !fog.clear)) (scene.fog as THREE.FogExp2).density = lab ? .02 + lantern.thick * .03 : .037 - lamps.on.size * .003 + lantern.thick * .02
    if (zone === 'arena') { boss.update(wdt); kingFx.update(wdt, camera.position); arena.tick(dt, t) } else if (zone === 'camp') world.tick(dt, t); else if (zone === 'village') village.tick(dt, t, tale.shot ? aimSpot : p); else if (zone === 'moor') moor.tick(dt, t, tale.shot ? camera.position.clone().setY(0) : p); else if (zone === 'port') port.tick(dt, t, tale.shot ? aimSpot : p); else if (zone === 'coast') coast.tick(dt, t, tale.shot ? camera.position.clone().setY(0) : p); else if (zone === 'ship') ship.tick(dt, t, p); else if (zone === 'forest') forest.tick(dt, t, tale.shot ? camera.position : p); else kingdom.tick(dt, t)
    // เสียงไฟปะทุเป็นจังหวะ ดังขึ้นเมื่อเข้าใกล้กองไฟ
    const fireNear = hearth && !told && !(zone === 'forest' && !save.lit!.includes(HEARTHS.indexOf(hearth))) && !(zone === 'village' && !fog.fire) && !(zone === 'port' && !bay.fire) ? 1 / (1 + Math.max(0, p.distanceTo(hearth) - 1.5) * .35) : 0
    if (fireNear > .05 && Math.random() < dt * 9) sfx.play('crackle', { pos: hearth, vol: .5 + Math.random() * .5, pitch: .7 + Math.random() * .8 })
    sfx.ear.copy(p); sfx.right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw))
    heavens.tick(t); heavens.group.position.copy(camera.position)
    const guardian = zone === 'forest' ? foe() : zone === 'moor' ? haunt() : zone === 'coast' ? beast() : zone === 'ship' && kraken.active && !kraken.dead ? kraken : undefined; hud.tools(kit, buff / BREW.time, hero.weapon.magic ? hero.vials : -1)
    hud.update(dt, hero, zone === 'arena' && (boss.active || boss.hp < boss.maxHp) && !boss.dead ? boss : story?.on ? story.bossView : guardian ?? (duel() ? { hp: demon!.hp, maxHp: KING.hp, rage: 1 } : null), growing()); if ((story?.on && story.duel) || duel()) hud.bossName('ราชาปีศาจ'); else if (guardian) hud.bossName(guardian.name, guardian.tint); else if (zone === 'arena') hud.bossName(BOSS_NAME); hud.keys(zone === 'forest' && !told && !lab && !save.king ? falls.length ? forest.keys : save.keys ?? [] : null)

    // ---------- กล้อง ----------
    // ระยะกล้องคงที่ตามฉาก (ลานบอสกับดวลถอยกว้างกว่า) ไม่ขยับตามระยะห่างของศัตรู · ล็อกเป้าแล้วเลื่อนจุดมองไปทางศัตรูเล็กน้อย
    const focus = new THREE.Vector3(p.x, p.y * .4 + 1.1 + low * 1.8, p.z)
    if (locked && prey) { const sep = Math.hypot(p.x - prey.pos.x, p.z - prey.pos.z); focus.lerp(prey.focus.clone().setY(Math.min(prey.focus.y, 2.4)), Math.min(.3, 2.6 / Math.max(sep, 1) * .3)) }
    if (plot) { focus.x += (plot.x - focus.x) * .5; focus.z += (plot.z - focus.z) * .5 }
    cam.target.lerp(focus, 1 - Math.pow(1e-5, dt))
    const wide = zone === 'arena' || !!(zone === 'moor' && haunt()) || !!(zone === 'coast' && beast()) || !!duel() || (story?.on && (story.duel || story.crowd))
    cam.dist += ((plot || (zone === 'ship' && kraken.active) ? 13.5 : wide ? 11.5 : 9.5) + cam.zoom + (hero.judging ? 7 : 0) - cam.dist) * Math.min(1, (hero.judging ? 3.5 : 2) * dt)
    // เรียกดาบยักษ์: ก้มกล้องลงให้เห็นดาบทั้งเล่ม แล้วค่อยกลับมุมเดิม
    low += ((hero.judging ? 1 : 0) - low) * Math.min(1, (hero.judging ? 6 : 1.6) * dt)
    let aimAt = cam.target
    const up = cam.pitch + (Math.max(cam.pitch, .98) - cam.pitch) * rise, pitch = up + (Math.min(up, .22) - up) * low, cp = Math.cos(pitch), want = new THREE.Vector3(Math.sin(cam.yaw) * cp, Math.sin(pitch), Math.cos(cam.yaw) * cp).multiplyScalar(cam.dist).add(cam.target)
    // ต้นไม้ บ้าน กำแพงที่บังไม่ทำให้มุมเปลี่ยน: ส่วนที่บังตัวเราโปร่งไปเอง (sight ใน look.ts) · หลังคัตซีนกล้องลอยกลับมาหาตัว
    want.y = Math.max(want.y, .6); camera.position.lerp(want, glide > 0 ? 1 - Math.pow(.0005, dt) : 1); glide = Math.max(0, glide - dt / .9)
    cam.shake = Math.max(0, cam.shake - dt * 1.8)
    // คัตซีน: กล้องของตัวกำกับแทนกล้องผู้เล่น
    const sh = tale.on ? tale.shot : story?.on ? story.shot : undefined; sight.uEye.value.copy(p).setY(p.y + .9); sight.uSee.value = sh ? 0 : 1; if (sh) { glide = 1; const k = Math.min(1, sh.t / sh.dur), s = k * k * (3 - 2 * k); camera.position.lerpVectors(sh.p0, sh.p1, s); aimAt = sh.l0.clone().lerp(sh.l1, s); if (camera.fov !== sh.fov) { camera.fov = sh.fov; camera.updateProjectionMatrix() } }
    const fov = sh ? sh.fov : 50 + hero.fov * .4 + low * 16; if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * Math.min(1, 22 * dt); camera.updateProjectionMatrix() }
    // หน้าอุปกรณ์: กล้องอ้อมมาด้านหน้า ให้เห็นชุดบนตัวเยื้องซ้ายของจอ
    dressed += ((hud.dressing ? 1 : 0) - dressed) * Math.min(1, 5 * dt)
    if (dressed > .002 && !sh) {
      const a = hero.facing + .85, D = 3.5, at = p.clone().setY(.72), eyeAt = at.clone().add(new THREE.Vector3(Math.sin(a) * D, .75, Math.cos(a) * D)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.tan(camera.fov * Math.PI / 360) * camera.aspect * D * .42)
      camera.position.lerp(eyeAt, dressed); aimAt = aimAt.clone().lerp(at.add(side), dressed)
    }
    // เมนูหลัก: ภาพข้างกองไฟ ตัวละครอยู่ครึ่งขวาของจอ กล้องแกว่งช้า ๆ เริ่มเล่นแล้วกล้องลอยกลับไปหลังตัว
    if (!menu.front) front = Math.max(0, front - dt / 1.6)
    if (front > 0 && !sh) {
      const s = inWood ? -1 : 1, k = front * front * (3 - 2 * front), F = START_FIRE, a = Math.atan2(1.9 * s, -1.2 * s) + Math.sin(t * .16) * .16, D = 5.2, mid = new THREE.Vector3(F.x + .7 * s, 1.05 + Math.sin(t * .23) * .08, F.z + 1.1 * s)
      const eyeAt = mid.clone().add(new THREE.Vector3(Math.sin(a) * D, .55, Math.cos(a) * D)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(-Math.tan(camera.fov * Math.PI / 360) * camera.aspect * D * .42)
      camera.position.lerp(eyeAt, k); aimAt = aimAt.clone().lerp(mid.add(side), k)
    }
    const sk = cam.shake * cam.shake * .5; camera.position.add(new THREE.Vector3((Math.random() - .5) * sk, (Math.random() - .5) * sk, (Math.random() - .5) * sk)); camera.lookAt(aimAt)
    ;(zone === 'arena' ? arena : zone === 'camp' ? world : zone === 'forest' ? forest : zone === 'village' ? village : zone === 'moor' ? moor : zone === 'port' ? port : zone === 'coast' ? coast : zone === 'ship' ? ship : kingdom).occlude(camera.position, sh ? [aimAt] : [], dt)
    if (zone === 'forest' && !lab && !tale.on) for (const v of Object.keys(REST_AT) as WoodFolk[]) { const a = tale.cast[v]; a.root.visible = a.pos.distanceTo(p) < 30 } // ไกลแล้วไม่ต้องวาด
    // มินิแมพ
    const wild = zone === 'forest' && !lab, chart = told || menu.front || gearOpen || shop.at ? undefined : zone === 'village' ? charts.village : zone === 'moor' && !lab ? charts.moor : zone === 'port' ? charts.port : zone === 'coast' && !lab ? charts.coast : wild ? charts.forest : zone === 'ruins' ? charts.city : undefined
    if (chart) {
      const L: Spot[] = []; if (save.lost && (save.lost.zone ?? 'ruins') === zone) L.push({ ...save.lost, icon: 'lost', far: true })
      if (wild) {
        for (const m of brood.list) if (Math.hypot(m.p.x - p.x, m.p.z - p.z) < 26) L.push({ x: m.p.x, z: m.p.z, icon: 'foe' }); L.push({ x: WOOD_EXIT.x, z: WOOD_EXIT.z, icon: 'exit' })
        for (const q of riddles.pins(p)) L.push({ x: q.x, z: q.z, icon: q.kind, far: riddles.torch > 0 && q.kind === 'torch' }); for (const v of atCamp()) L.push({ ...REST_AT[v] && { x: tale.cast[v].pos.x, z: tale.cast[v].pos.z }, icon: 'folk' })
        for (const k of KINDS) if (!save.keys?.includes(k)) L.push({ x: LAIR[k].x, z: LAIR[k].z, icon: k, far: true }, { ...CAGE[k], icon: 'cage' })
        L.push({ x: KING_DOOR.x, z: KING_DOOR.z, icon: 'door', far: (save.keys?.length ?? 0) > 2 }, ...HEARTHS.map((f, i) => ({ x: f.x, z: f.z, icon: 'camp' as const, far: true, dim: !save.lit!.includes(i) })))
      } else if (zone === 'village') { L.push({ x: TOWN_FIRE.x, z: TOWN_FIRE.z, icon: 'camp', dim: !fog.fire }, { x: TOWN_WEST.x, z: 0, icon: 'exit', far: true }, { x: 0, z: TOWN_IN.z, icon: 'exit' }); if (fog.clear) { for (const v of TOWNSFOLK) L.push({ x: tale.cast[v].pos.x, z: tale.cast[v].pos.z, icon: 'folk' }); L.push({ x: 0, z: TOWN_SOUTH.z, icon: 'exit' }) } }
      else if (zone === 'port') { const ready = signalsOf(bay).length >= SIGNALS.length; L.push({ x: PORT_FIRE.x, z: PORT_FIRE.z, icon: 'camp', dim: !bay.fire }, { x: PORT_EAST.x, z: PORT_EAST.z, icon: 'exit', far: !bay.called && !ready }, { x: PORT_IN.x, z: PORT_IN.z, icon: 'exit' }, { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, icon: bay.called ? 'lit' : 'torch', far: ready && !bay.called }); for (const v of PORTFOLK) if (tale.cast[v].root.visible) L.push({ x: tale.cast[v].pos.x, z: tale.cast[v].pos.z, icon: 'folk' }); if (bay.called) L.push({ x: PIER_END.x, z: PIER_END.z, icon: 'door', far: !bay.clear }) }
      else if (zone === 'coast') {
        for (const m of crew.list) if (Math.hypot(m.p.x - p.x, m.p.z - p.z) < 24) L.push({ x: m.p.x, z: m.p.z, icon: 'foe' }); L.push({ x: COAST_EXIT.x, z: COAST_EXIT.z, icon: 'exit', far: true }); for (const [x, z] of DIALS) L.push({ x, z, icon: 'orb' })
        if (!captain.dead) L.push({ x: WRECK.x, z: WRECK.z, icon: 'cage', far: true }); if (!crab.dead) L.push({ x: CAPE.x, z: CAPE.z, icon: 'cage', far: true }); if (!bay.flame) L.push({ x: CAVES[2].x, z: CAVES[2].z, icon: 'torch', far: true })
      }
      else if (zone === 'moor') {
        for (const m of ghosts.list) if (Math.hypot(m.p.x - p.x, m.p.z - p.z) < 24) L.push({ x: m.p.x, z: m.p.z, icon: 'foe' }); L.push({ x: MOOR_EXIT.x, z: 0, icon: 'exit', far: true })
        for (const id of LAMPS) L.push({ x: LAMP_AT[id].x, z: LAMP_AT[id].z, icon: lamps.on.has(id) ? 'lit' : 'torch', far: !lamps.on.has(id) }); if (!fog.clear) L.push({ x: DEN.lantern.x, z: 0, icon: 'cage', far: !lamps.left.length }); if (!crow.dead) L.push({ x: DEN.crow.x, z: DEN.crow.z, icon: 'cage' })
      } else L.push({ x: CITY_EXIT.x, z: CITY_EXIT.z, icon: 'exit', far: true }, { x: PYRE.x, z: PYRE.z, icon: 'camp', far: true })
      map.draw(chart, p, cam.yaw, hero.facing, L, t); map.hold(wild ? riddles.torch / riddles.burn : 0, wild ? riddles.held : 0)
    } else { map.draw(undefined, p, 0, 0, [], t); map.hold(0, 0) }
    hud.floats(dt, camera); hud.foes(city() ? horde.bars() : zone === 'forest' ? brood.bars() : zone === 'moor' ? ghosts.bars() : zone === 'coast' ? crew.bars() : zone === 'ship' ? kraken.bars() : [], camera); hud.reticle(locked && prey ? prey.focus.clone().project(camera) : null)
    const sd = MOODS[moodOf(zone)].sunDir, sc = sh ? aimAt : p; star.position.set(sc.x + sd[0], sd[1], sc.z + sd[2]); star.target.position.set(sc.x, 0, sc.z); star.target.updateMatrixWorld()
    impact.update(wdt, renderer.domElement.height); skillFx.update(wdt, renderer.domElement.height); divine.update(wdt); cinders.update(dt, p)
    const fl = skillFx.flat; if (fl.t > 0) press.stamp(fl.at.x, fl.at.z, fl.r, Math.min(1, fl.t * 2))
    // หญ้าล้มตามที่เหยียบ
    if (p.y < .5) press.stamp(p.x, p.z, .62, hero.state === 'roll' ? 1 : .8)
    wind.uTime.value = t; press.render(renderer, dt)
    grade.uniforms.uHurt.value += ((hero.dead ? .7 : hero.hp < hero.max.hp * .35 ? .35 + Math.sin(t * 5) * .12 : 0) - grade.uniforms.uHurt.value) * Math.min(1, 5 * dt)
    composer.render()
  }
  // ปรับความละเอียดกับความหนาแน่นหญ้าให้พอดีแรงเครื่องเอง: ช้าเกิน ~55 เฟรม/วินาที ลดลงทีละขั้น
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
    if (avg > 1 / 55 && level < LEVELS.length - 1) { before = avg; setLevel(level + 1) }
  })
  if (import.meta.env.DEV) Object.assign(window, { __game: { port, coast, ship, crew, beasts, captain, crab, kraken, tides, bay, bayTale, tideFx, seaOrbs, deckOrbs, dressPort, menu, village, moor, ghosts, haunts, lamps, orbs, gear, shop, fog, kit, regroup, get buff() { return buff }, fight, endBout, demon, get bout() { return bout }, get won() { return won }, get story() { return story }, forest, brood, riddles, settle, knights, fx, tale, falls, horde, go: (z: Zone, x: number, zz: number, f = 0) => { setZone(z); hero.place(new THREE.Vector3(x, 0, zz), f) }, inv, save, cinders, gainExp, kingdom, hero, boss, cam, scene, camera, renderer, world, arena, frame, travel, hud, sfx, skillFx, giveOutfit, OUTFITS, composer, divine, get zone() { return zone }, get level() { return level }, setLevel } })
}
start().catch(e => { bar.textContent = String(e); console.error(e) })
