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
import { BOSS_NAME, KingSlime } from './boss.ts'
import { Cinders, LEVEL_MAX, needOf, POINTS, spentOf, type Build, type StatKey } from './growth.ts'
import { Horde, RUINS } from './horde.ts'
import { Hud } from './hud.ts'
import { Inventory } from './gear.ts'
import { shootItems } from './thumbs.ts'
import { bindInput, camKeys, look, pollPad, take } from './input.ts'
import { impact, skillFx } from './fx.ts'
import { GRADE, MOODS, sky, softDot } from './look.ts'
import { press, setGrassDensity, wind } from './nature.ts'
import { OUTFITS, ROYAL, type OutfitId } from './outfit.ts'
import { Player } from './player.ts'
import { Sfx } from './sfx.ts'
import { buildWorld, DOOR_Z, FIRE, relic } from './world.ts'
import { DAWNBLADE, SWORD_SHIELD, WEAPONS, type WeaponId } from './weapons.ts'
import { divine } from './divine.ts'

const canvas = document.getElementById('view') as HTMLCanvasElement
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x1a1240, .006)
const camera = new THREE.PerspectiveCamera(50, 1, .1, 1200)
// ภาพกลางแบบ HDR ลบรอยหยัก 4 เท่า
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .38, .55, .95); composer.addPass(bloom); composer.addPass(new OutputPass()); const grade = new ShaderPass(GRADE); composer.addPass(grade)

// แสงหลักเปลี่ยนตามโซน (ดู MOODS ใน look.ts)
const hemi = new THREE.HemisphereLight(); scene.add(hemi)
const star = new THREE.DirectionalLight(); star.castShadow = true
star.shadow.mapSize.set(2048, 2048); Object.assign(star.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 }); star.shadow.bias = -.0005; star.shadow.normalBias = .04
scene.add(star)
const heavens = sky(); scene.add(heavens.group, heavens.cloud)
const ENV = { camp: heavens.bakeEnv(renderer, MOODS.camp), arena: heavens.bakeEnv(renderer, MOODS.arena), kingdom: heavens.bakeEnv(renderer, MOODS.kingdom), siege: heavens.bakeEnv(renderer, MOODS.siege), ruins: heavens.bakeEnv(renderer, MOODS.ruins) }

const MODELS = ['wall', 'wall_doorway', 'wall_broken', 'wall_half', 'pillar_decorated', 'column', 'torch_mounted', 'banner_patternA_red', 'floor_tile_large', 'floor_tile_small_broken_A', 'floor_tile_small_weeds_A', 'barrel_small', 'chest']
const bar = document.getElementById('loading')!
const manager = new THREE.LoadingManager(); manager.onProgress = (_, a, b) => bar.style.setProperty('--p', String(a / b))
const loader = new GLTFLoader(manager)
const load = (u: string) => loader.loadAsync(u)

const SAVE_KEY = 'hero3d-save'
const save: { slimeDead?: boolean; weapon?: WeaponId; outfit?: OutfitId; outfits?: OutfitId[]; story?: Chapter; worn?: Inventory['worn']; bag?: Inventory['bag']; build?: Build; level?: number; exp?: number; /** ระบบเก่า: ถ่านไฟที่ถืออยู่ */ embers?: number; /** EXP ที่ทำตกไว้ในซากเมือง */ lost?: { x: number; z: number; n: number } } = JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}')
const writeSave = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save))

type Zone = 'camp' | 'arena' | 'kingdom' | 'siege' | 'ruins'
// ?prologue ท้ายที่อยู่เว็บ = เล่นบทเปิดเรื่องใหม่ (?prologue=night / king / prayer เริ่มที่บทนั้น)
// ?test = ห้องซ้อมต่อสู้ (ทุ่งหญ้ากับราชาสไลม์) ไม่เกี่ยวกับเนื้อเรื่อง
const query = new URLSearchParams(location.search), ask = query.get('prologue'), lab = query.has('test'), chapter: Chapter = lab ? 'done' : ask !== null ? (['night', 'king', 'prayer'].includes(ask) ? ask as Chapter : 'day') : save.story ?? 'day'
const CAMP_START = new THREE.Vector3(1.5, 0, 3.1), CAMP_FACE = Math.atan2(-1.5, -3.1)
const DOOR_FRONT = new THREE.Vector3(0, 0, DOOR_Z + 2), FIRE_SIDE = new THREE.Vector3(0, 0, 2)
const HOME_START = PYRE.clone().add(new THREE.Vector3(1.3, 0, 2)), HOME_FACE = Math.atan2(-1.3, -2), START = lab ? CAMP_START : HOME_START, START_FACE = lab ? CAMP_FACE : HOME_FACE

async function start() {
  const [knight, ...props] = await Promise.all([load('models/Knight.glb'), ...MODELS.map(m => load(`models/dungeon/${m}.glb`))])
  const models: Record<string, GLTF> = Object.fromEntries(MODELS.map((m, i) => [m, props[i]]))
  const world = buildWorld(models), arena = buildArena(); const kingdom = buildKingdom(); scene.add(world.root, arena.root, kingdom.root)
  const hero = new Player(knight); scene.add(hero.root, hero.blob, hero.trail.mesh, hero.trail.glow, impact.root, skillFx.root, divine.root, hero.ghosts, hero.cape.mesh)
  // ของที่ซ่อนอยู่ในซากเมือง
  const box = models.chest.scene.clone(true), lid = box.getObjectByName('chest_lid')!, altar = relic(new THREE.Vector3(-5.2, 0, 19.2), 0xffe08a, softDot()); box.position.set(8.4, 0, -11.4); box.rotation.y = -.5; box.traverse(o => { o.castShadow = o.receiveShadow = true }); kingdom.after.add(box, altar.root)
  const boss = new KingSlime(hero); boss.reset(); arena.root.add(boss.root, boss.fx) // ห้องทดสอบ: สู้ซ้ำได้เสมอ
  const hud = new Hud(BOSS_NAME), sfx = new Sfx()
  // ของสวมใส่กับกระเป๋า จำไว้ในเซฟ (เซฟเก่าเก็บเป็นชุดเดียวทั้งตัว)
  const owned = new Set<OutfitId>(['wanderer', ...(save.outfits ?? []).filter(id => id in OUTFITS)]), inv = new Inventory(owned), old = save.outfit && owned.has(save.outfit) ? save.outfit : 'wanderer'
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
  const giveOutfit = (id: OutfitId) => { if (owned.has(id)) return; owned.add(id); save.outfits = [...owned]; inv.sync(); inv.onChange(); hud.loot(OUTFITS[id]); sfx.play('victory') }
  /** จุดที่มีชุดให้เก็บในแต่ละฉาก */
  const finds: { zone: Zone; at: THREE.Vector3; r: number; id: OutfitId; text: string; when?: () => boolean; show?: (there: boolean, dt: number) => void }[] = [
    { zone: 'ruins', at: box.position, r: 1.9, id: 'shadow', text: 'เปิดหีบ', show: (there, dt) => { lid.rotation.x += ((there ? 0 : -1.9) - lid.rotation.x) * Math.min(1, 5 * dt) } },
    { zone: 'ruins', at: altar.at, r: 2, id: 'holy', text: 'แตะแสง', show: there => { altar.light.visible = there; altar.tick(t) } },
    { zone: 'arena', at: arena.reward.at, r: 2.2, id: 'ember', text: 'หยิบถ่านไฟ', when: () => boss.dead || !!save.slimeDead, show: there => { arena.reward.root.visible = there } },
  ]
  for (const ev of ['keydown', 'pointerdown', 'gamepadconnected']) addEventListener(ev, () => sfx.unlock())
  hero.onSfx = (n, pitch) => sfx.play(n, { pos: hero.root.position, pitch })
  boss.onSfx = (n, at, vol, pitch) => sfx.play(n, { pos: at, vol, pitch })
  hero.place(START, START_FACE)
  bindInput(canvas)

  // กล้องตามหลังแบบเกมแพลตฟอร์ม 3D: หมุนรอบตัวละคร ระยะซูมได้ ค่อย ๆ ไล่ตาม
  const cam = { yaw: .42, pitch: .38, dist: 8.5, zoom: 0, steep: 0, target: START.clone().setY(1.1), shake: 0 }
  let low = 0, dressed = 0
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
  const growing = () => zone === 'ruins' && !story?.on // ห้องซ้อมกับบทเปิดเรื่องไม่ได้และไม่เสีย EXP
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
  const showLost = () => cinders.drop(save.lost && new THREE.Vector3(save.lost.x, 0, save.lost.z))
  hud.build = save.build ?? {}; showExp(); showLost()
  horde.onSlain = (at, big) => { if (!growing()) return; const n = Math.round((big ? RUINS.brute.exp : RUINS.imp.exp) * hero.max.find); gainExp(n); cinders.release(at, big ? 14 : 5) }
  hud.onSpend = add => {
    const b: Build = { ...save.build }; for (const k of Object.keys(add) as StatKey[]) b[k] = (b[k] ?? 0) + add[k]!
    save.build = b; hud.build = b; showExp(); writeSave(); hero.grow(b, inv.bonus()); hero.refill()
    const p = hero.root.position; sfx.play('holy'); cinders.release(PYRE.clone().setY(.6), 24); skillFx.motes(p.clone().setY(.6), 50, 0xffa040, 2.6, .5, 1.2, 1.8); skillFx.pulse(p, 2.6, 0xffb050); skillFx.flash(p, 0xffa040, 10)
  }
  hero.onQuake = v => { cam.shake = Math.max(cam.shake, v) }
  hero.targets = () => zone === 'arena' ? boss.targets() : story?.on ? story.targets() : growing() ? horde.targets() : []
  // R กระโดดฟาดพื้น: สั่นกล้องแรง ในลานบอสส่งดาเมจให้บอสและร่างแยก
  hero.onSlam = at => { cam.shake = Math.max(cam.shake, .75); hitstop = .06; if (zone === 'arena') boss.playerSlam(at); else if (growing() && horde.smite(at, SWORD_SHIELD.slamR, hero.slamDmg, 7, ++slams + 1e6)) onHit() }
  boss.onDefeat = () => { save.slimeDead = true; writeSave(); locked = false; hud.banner('ปราบราชาสไลม์ได้แล้ว', 'win'); setTimeout(() => sfx.play('victory'), 600) }

  let story: Story | undefined
  divine.sfx = (n, pos, vol, pitch) => sfx.play(n, { pos, vol, pitch }); divine.shake = v => { cam.shake = Math.max(cam.shake, v) }; divine.smite = (at, r, dmg, force, key) => story?.on ? story.smite(at, r, dmg, force, key) : 0
  const inCity = (z: Zone) => z === 'kingdom' || z === 'siege' || z === 'ruins'
  const colOf = () => zone === 'arena' ? arena.col : zone === 'camp' ? world.col : kingdom.col
  const setZone = (z: Zone) => {
    kingdom.root.visible = inCity(z); kingdom.setState(z === 'siege' ? 'siege' : z === 'ruins' ? 'ruins' : 'day')
    zone = z; world.root.visible = z === 'camp'; arena.root.visible = z === 'arena'; locked = false
    applyMood(z); press.reset()
  }
  const applyMood = (z: Zone) => {
    const m = MOODS[z]; heavens.setMood(m); scene.environment = ENV[z]; scene.environmentIntensity = m.env; scene.fog = new THREE.FogExp2(m.fog, .008)
    hemi.color.set(m.hemiSky); hemi.groundColor.set(m.hemiGround); hemi.intensity = m.hemi; star.color.set(m.sun); star.intensity = m.sunPower
  }
  setZone(lab ? 'camp' : 'ruins')
  // บทเปิดเรื่อง: สร้างอาณาจักรและตัวละครเฉพาะตอนที่ยังเล่นไม่จบ · ในเรื่องใส่ชุดตั้งต้นกับดาบโล่ จบแล้วคืนของเดิม
  if (chapter !== 'done') {
    title.classList.add('gone')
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

  hud.pics = shootItems(renderer, hero, ENV.camp, scene); hero.place(START, START_FACE); dress(); hero.refill()
  const clock = new THREE.Clock(); let t = 0
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w, h); camera.aspect = w / h; camera.updateProjectionMatrix() }
  addEventListener('resize', resize); resize()
  // เตรียม shader ของทั้งสองฉากไว้ก่อน จะได้ไม่กระตุกตอนเข้าห้องบอส
  for (const z of [...(story ? ['kingdom', 'siege'] : []), ...(lab ? ['arena', 'camp'] : ['ruins'])] as Zone[]) {
    setZone(z); story?.warm(true); horde.warm(true); if (z === 'arena') boss.warm(); hero.warm(true); divine.warm(!!story)
    renderer.setRenderTarget(composer.renderTarget1); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); composer.render()
  }
  hero.warm(false); horde.warm(false); divine.clear(); boss.reset(); story?.begin(chapter)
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
    const p = hero.root.position, told = !!story?.on, prey = told ? story!.prey() : zone === 'arena' && boss.active && !boss.dead ? boss : growing() ? horde.nearest(locked ? 24 : 15) ?? null : null, canLock = !!prey
    if (take('lock')) { locked = !locked && canLock && p.distanceTo(prey.pos) < 32; if (locked) sfx.play('lock') }
    if (!canLock) locked = false
    horde.hold = locked
    // ระหว่างสู้บอส กล้องค่อย ๆ หมุนไปอยู่หลังเรามองไปทางบอสเอง (หยุดช่วยชั่วคราวเมื่อหมุนกล้องเอง)
    const fight = !!prey && !hero.dead && (told ? story!.duel : zone === 'arena'), manual = performance.now() - look.manual < 1500
    if (prey && (locked || (fight && !manual))) {
      const best = Math.atan2(p.x - prey.pos.x, p.z - prey.pos.z)
      let d = best - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d))
      const near = Math.hypot(p.x - prey.pos.x, p.z - prey.pos.z) < prey.hitR + 1.2
      cam.yaw += d * Math.min(1, (locked ? 6 : near ? .8 : 2) * dt)
      if (!manual) cam.pitch += (.5 - cam.pitch) * Math.min(1, 1.5 * dt)
    }

    hero.update(wdt, cam.yaw, colOf(), locked && prey ? prey.focus : undefined); if (told) story!.update(wdt, () => take('use')); else if (growing()) { if (!horde.roaming) horde.scatter(haven); horde.update(wdt, true) }
    if (!started && !told && (p.distanceTo(START) > .4 || hero.sitting)) { started = true; title.classList.add('gone') }

    // ---------- จุดโต้ตอบ ----------
    let prompt: [string, string] = ['', '']
    if (told) prompt = story!.ask ? ['talk', story!.ask] : ['', '']
    const hearth = zone === 'camp' ? FIRE : zone === 'ruins' ? PYRE : undefined
    if (hearth && !told && !busy && !hero.dead) {
      const nearFire = Math.hypot(p.x - hearth.x, p.z - hearth.z) < 2.7, nearDoor = zone === 'camp' && Math.abs(p.x) < 1.8 && p.z < DOOR_Z + 2.4
      if (hero.sitting) prompt = rested ? ['', ''] : ['sit', '…']
      else if (nearFire) prompt = ['fire', '<kbd>F</kbd>นั่งพักข้างกองไฟ']
      else if (nearDoor) prompt = ['door', '<kbd>F</kbd>เข้าห้องบอส']
      if (nearFire && !hero.sitting && take('use')) hero.sit(hearth, () => { rested = true; hero.refill(); boss.dead = false; boss.reset(); if (zone === 'ruins') horde.scatter(haven) })
      else if (nearDoor && hero.state === 'move' && take('use')) travel('arena', ARENA_SPAWN, Math.PI)
      if (!hero.sitting) rested = false
      if (rested !== gearOpen) { gearOpen = rested; hud.gear(rested ? hero : null) }
    }
    if (zone === 'arena' && !busy && !hero.dead) {
      if (!boss.active && !boss.dead && p.z < ARENA_SPAWN.z - 3) boss.start() // เดินเข้าลาน บอสตกลงมา
      const nearGate = Math.hypot(p.x - GATE.x, p.z - GATE.z) < 3.4
      if (nearGate && !boss.active) { prompt = ['gate', '<kbd>F</kbd>กลับไปกองไฟ']; if (hero.state === 'move' && take('use')) travel('camp', DOOR_FRONT, Math.PI) }
    }
    // ชุดที่รอให้เก็บ
    for (const f of finds) {
      const there = !owned.has(f.id) && (!f.when || f.when()); f.show?.(there, dt)
      if (!there || told || zone !== f.zone || busy || hero.dead || hero.sitting || Math.hypot(p.x - f.at.x, p.z - f.at.z) > f.r) continue
      prompt = ['find-' + f.id, `<kbd>F</kbd>${f.text}`]; if (hero.state === 'move' && take('use')) giveOutfit(f.id)
    }
    // กองถ่านที่ทำตกไว้
    if (cinders.pile.visible = growing() && !!save.lost) {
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
      if (deathT < 0) { deathT = 0; locked = false; if (growing()) { const n = save.exp ?? 0; save.lost = n ? { x: p.x, z: p.z, n } : undefined; save.exp = 0; showExp(); writeSave(); showLost() } }
      deathT += dt
      if (deathT > .9 && deathT - dt <= .9) hud.banner('คุณตายแล้ว', 'dead')
      if (deathT > 4 && told) { deathT = -1; story!.retry() }
      else if (deathT > 4 && !busy) { const back = zone === 'camp' || zone === 'arena', at = back ? FIRE_SIDE : HOME_START, f = back ? Math.PI : HOME_FACE; travel(back ? 'camp' : 'ruins', at, f, () => { hero.respawn(at, f); boss.reset(); if (!back) horde.scatter(haven); hud.banner('', '') }) }
    } else deathT = -1

    if (zone === 'arena') { boss.update(wdt); arena.tick(dt, t) } else if (zone === 'camp') world.tick(dt, t); else kingdom.tick(dt, t)
    // เสียงไฟปะทุเป็นจังหวะ ดังขึ้นเมื่อเข้าใกล้กองไฟ
    const fireNear = hearth && !told ? 1 / (1 + Math.max(0, p.distanceTo(hearth) - 1.5) * .35) : 0
    if (fireNear > .05 && Math.random() < dt * 9) sfx.play('crackle', { pos: hearth, vol: .5 + Math.random() * .5, pitch: .7 + Math.random() * .8 })
    sfx.ear.copy(p); sfx.right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw))
    heavens.tick(t); heavens.group.position.copy(camera.position)
    hud.update(dt, hero, zone === 'arena' && (boss.active || boss.hp < boss.maxHp) && !boss.dead ? boss : told ? story!.bossView : null, growing()); if (told && story!.duel) hud.bossName('ราชาปีศาจ')

    // ---------- กล้อง ----------
    // ระหว่างสู้: มองกึ่งกลางระหว่างเรากับบอส และถอยกล้องตามระยะห่าง ให้เห็นทั้งคู่กับวงเตือนบนพื้น
    const sep = fight ? Math.hypot(p.x - prey!.pos.x, p.z - prey!.pos.z) : 0, eye = fight ? prey!.focus.clone() : p
    const focus = new THREE.Vector3(p.x, p.y * .6 + 1.1 + low * 1.8, p.z); if (fight) focus.lerp(eye.clone().setY(Math.min(eye.y, 3)), Math.min(.35, 4 / Math.max(sep, 1) * .35))
    cam.target.lerp(focus, 1 - Math.pow(.002, dt))
    cam.dist += ((fight ? (told ? 8.6 : 10.5) + Math.min(sep * .25, 5) : told && story!.crowd ? 11.5 : 8.5) + cam.zoom + (hero.judging ? 7 : 0) - cam.dist) * Math.min(1, (hero.judging ? 3.5 : 2) * dt)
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
    if (inCity(zone)) kingdom.clearCam(want, cam.target, 1 - low)
    want.y = Math.max(want.y, .6); camera.position.lerp(want, 1 - Math.pow(.0005, dt))
    // มุมสูงชิดขอบลาน: เลื่อนจุดมองไปทางบอสให้ยังเห็นบอสในจอ
    cam.steep += (steep - cam.steep) * Math.min(1, 3 * dt); if (fight && cam.steep > .01) aimAt = cam.target.clone().lerp(eye.clone().setY(0), Math.min(.42, cam.steep * .6))
    cam.shake = Math.max(0, cam.shake - dt * 1.8)
    // คัตซีน: กล้องของตัวกำกับแทนกล้องผู้เล่น
    const sh = told ? story!.shot : undefined; if (sh) { const k = Math.min(1, sh.t / sh.dur), s = k * k * (3 - 2 * k); camera.position.lerpVectors(sh.p0, sh.p1, s); aimAt = sh.l0.clone().lerp(sh.l1, s); if (camera.fov !== sh.fov) { camera.fov = sh.fov; camera.updateProjectionMatrix() } }
    const fov = sh ? sh.fov : 50 + hero.fov + low * 16; if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * Math.min(1, 22 * dt); camera.updateProjectionMatrix() }
    // หน้าอุปกรณ์: กล้องอ้อมมาด้านหน้า ให้เห็นชุดบนตัวเยื้องซ้ายของจอ
    dressed += ((hud.dressing ? 1 : 0) - dressed) * Math.min(1, 5 * dt)
    if (dressed > .002 && !sh) {
      const a = hero.facing + .85, D = 3.5, at = p.clone().setY(.72), eyeAt = at.clone().add(new THREE.Vector3(Math.sin(a) * D, .75, Math.cos(a) * D)), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.tan(camera.fov * Math.PI / 360) * camera.aspect * D * .42)
      camera.position.lerp(eyeAt, dressed); aimAt = aimAt.clone().lerp(at.add(side), dressed)
    }
    const sk = cam.shake * cam.shake * .5; camera.position.add(new THREE.Vector3((Math.random() - .5) * sk, (Math.random() - .5) * sk, (Math.random() - .5) * sk)); camera.lookAt(aimAt)
    ;(zone === 'arena' ? arena : zone === 'camp' ? world : kingdom).occlude(camera.position, sh ? [aimAt] : fight ? [p, prey!.pos] : [p], dt)
    hud.foes(growing() ? horde.bars() : [], camera); hud.reticle(locked && prey ? prey.focus.clone().project(camera) : null)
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
  const LEVELS = [[2, 1], [1.5, 1], [1.25, .85], [1, .7], [.8, .5], [.65, .35]] as const
  let level = LEVELS.findIndex(l => l[0] <= devicePixelRatio), slow = 0, seen = 0, before = 0, settled = false
  const setLevel = (i: number) => { level = i; const pr = Math.min(devicePixelRatio, LEVELS[i][0]); renderer.setPixelRatio(pr); composer.setPixelRatio(pr); setGrassDensity(LEVELS[i][1]); resize() }
  setLevel(level < 0 ? 3 : level)
  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta(); frame(Math.min(raw, 1 / 20))
    if (settled || raw > .25 || !document.hasFocus()) return
    seen++; slow += raw; if (seen < 90) return
    const avg = slow / seen; seen = slow = 0
    // ลดแล้วไม่ลื่นขึ้น = ช้าเพราะเบราว์เซอร์จำกัดความถี่ ไม่ใช่การ์ดจอ: คืนคุณภาพเดิมแล้วเลิกปรับ
    if (before && avg > before * .92) { settled = true; setLevel(level - 1); return }
    before = 0
    if (avg > 1 / 45 && level < LEVELS.length - 1) { before = avg; setLevel(level + 1) }
  })
  if (import.meta.env.DEV) Object.assign(window, { __game: { get story() { return story }, horde, inv, save, cinders, gainExp, kingdom, hero, boss, cam, scene, camera, renderer, world, arena, frame, travel, hud, sfx, skillFx, giveOutfit, OUTFITS, composer, divine, get zone() { return zone }, get level() { return level }, setLevel } })
}
start().catch(e => { bar.textContent = String(e); console.error(e) })
