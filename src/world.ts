// ฉากแรก: เกาะลอยฟ้า มีกองไฟกลางลาน และกำแพงโบราณพร้อมประตูไปห้องบอส
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Flame, rimAll, softDot } from './look.ts'
import { Grove, rock } from './nature.ts'
import { floaters, hash, makeIsland, type Colliders, type Tick } from './island.ts'

export const ISLAND_R = 14
export const FIRE = new THREE.Vector3(0, 0, 0)
export const DOOR_Z = -9.5

/** แท่นหินที่มีดวงแสงลอยอยู่ แตะเพื่อรับของ */
export function relic(at: THREE.Vector3, color: number, dot: THREE.Texture) {
  const root = new THREE.Group(), light = new THREE.Group(), c = new THREE.Color(color); root.position.copy(at)
  const stone = new THREE.MeshStandardMaterial({ color: 0x8b8f9e, roughness: .9, flatShading: true })
  for (const [r, h, y] of [[.62, .2, .1], [.44, .5, .42], [.54, .12, .72]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .94, r, h, 8), stone); m.position.y = y; m.castShadow = m.receiveShadow = true; root.add(m) }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6) })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }))
  halo.scale.setScalar(1.5); light.add(gem, halo); root.add(light)
  return { root, light, at, tick: (t: number) => { light.position.y = 1.25 + Math.sin(t * 1.8) * .09; gem.rotation.y = t * 1.4; halo.scale.setScalar(1.4 + Math.sin(t * 3) * .15) } }
}

/** กองไฟจุดพัก: วงหิน ฟืน เปลว */
export function campfire(at: THREE.Vector3, dot: THREE.Texture) {
  const fire = new THREE.Group(); fire.position.copy(at)
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, roughness: .9, flatShading: true })
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, s = new THREE.Mesh(new THREE.DodecahedronGeometry(.28 + hash(i, 31) * .1, 0), stoneMat); s.position.set(Math.cos(a) * .85, .12, Math.sin(a) * .85); s.rotation.set(hash(i, 2) * 3, hash(i, 3) * 3, 0); s.scale.y = .7; s.castShadow = true; fire.add(s) }
  const logMat = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: .9 }), emberMat = new THREE.MeshStandardMaterial({ color: 0x2a1008, emissive: 0xff5a1a, emissiveIntensity: 1.4 })
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 1.25, 7), i % 2 ? logMat : logMat); l.rotation.set(1.05, i * 1.57 + .4, 0); l.position.set(Math.cos(i * 1.57 + .4) * .18, .32, -Math.sin(i * 1.57 + .4) * .18); l.castShadow = true; fire.add(l) }
  const coals = new THREE.Mesh(new THREE.CylinderGeometry(.5, .55, .1, 12), emberMat); coals.position.y = .05; fire.add(coals)
  const flame = new Flame({ n: 170, r: .3, h: 1.7, size: .95, light: 38, dist: 16, sparks: true }, dot); flame.group.position.y = .15; fire.add(flame.group);
  flame.light.castShadow = true; flame.light.shadow.mapSize.set(512, 512); flame.light.shadow.bias = -.004; flame.light.shadow.camera.near = .3
  /** heat 0..1 = ยังไม่จุด..ลุกเต็มที่ */
  const heat = (k: number) => { for (const o of flame.group.children) if (o !== flame.light) { o.visible = k > .01; o.scale.setScalar(Math.max(.01, k)) } emberMat.emissiveIntensity = 1.4 * k; flame.light.intensity *= k }
  return { root: fire, light: flame.light, heat, tick: (d: number, t: number) => flame.tick(d, t) }
}

export function buildWorld(models: Record<string, GLTF>) {
  const root = new THREE.Group(), col: Colliders = { circles: [], boxes: [] }, ticks: Tick[] = [], dot = softDot()
  const place = (k: string, x: number, y: number, z: number, ry = 0, s = 1) => { const m = models[k].scene.clone(true); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.traverse(c => { if ((c as THREE.Mesh).isMesh) { c.castShadow = c.receiveShadow = true } }); root.add(m); return m }

  // ---------- เกาะ หญ้า ดอกไม้ ----------
  // ดินโล่งรอบกองไฟ ต่อเป็นทางเดินไปประตู
  root.add(makeIsland({
    R: ISLAND_R, seed: 0, clumps: 9500, flowers: 420, dark: 0x2f7f52, mid: 0x55a552, light: 0x93c860, soil: 0x9a7656,
    dirt: (x, z) => Math.max(1.35 - Math.hypot(x, z) * .42, z < 0 && z > DOOR_Z - 1 ? 1.25 - Math.abs(x + Math.sin(z * .8) * .4) * .45 : 0, z < DOOR_Z + 1 ? .8 : 0, 0),
  }))
  col.circles.push([0, 0, -(ISLAND_R - .9)]) // ขอบเกาะ ห้ามออก

  // ---------- ทางหินจากกองไฟไปประตู ----------
  for (const [z, k] of [[-4.6, 'floor_tile_large'], [-8.6, 'floor_tile_large']] as const) place(k, 0, .01, z)
  place('floor_tile_small_broken_A', -2.6, .005, -3.6, .3); place('floor_tile_small_weeds_A', 2.4, .005, -6.8, -.2)

  // ---------- กำแพงโบราณกับประตูห้องบอส ----------
  const wz = DOOR_Z
  place('wall_doorway', 0, 0, wz); place('wall', -4, 0, wz); place('wall', 4, 0, wz); place('wall_broken', -8, 0, wz + .2, .12); place('wall_half', 8, 0, wz + .25, -.12)
  place('pillar_decorated', -2.05, 0, wz + .55, 0, .9); place('pillar_decorated', 2.05, 0, wz + .55, 0, .9)
  place('banner_patternA_red', -4, 0, wz); place('banner_patternA_red', 4, 0, wz)
  col.boxes.push([-10, wz - .6, 10, wz + .6]); col.circles.push([-2.05, wz + .7, .9], [2.05, wz + .7, .9])
  for (const x of [-2.05, 2.05]) { // คบเพลิงบนเสา
    place('torch_mounted', x, 2.2, wz + 1.2)
    const f = new Flame({ n: 40, r: .07, h: .9, size: .22, light: 9, dist: 7 }, dot); f.group.position.set(x, 2.85, wz + 1.55); root.add(f.group); ticks.push((d, t) => f.tick(d, t))
  }
  // ประตูห้องบอส: ยังไม่มีห้องถัดไป จึงปิดไว้ก่อน
  const doorLight = new THREE.PointLight(0xbfd8ff, 6, 6, 1.5); doorLight.position.set(0, 1.6, wz + 1.2); root.add(doorLight)

  // ---------- กองไฟ: วงหิน ฟืน เปลว ----------
  const hearth = campfire(FIRE, dot); root.add(hearth.root); ticks.push(hearth.tick)
  col.circles.push([FIRE.x, FIRE.z, 1.15])

  // ---------- ของประดับรอบลาน ----------
  place('barrel_small', -4.6, 0, 3.6, .4); const box = place('chest', 6.2, 0, -3.4, -.6), lid = box.getObjectByName('chest_lid')!
  const chest = { at: new THREE.Vector3(6.2, 0, -3.4), set: (open: boolean, dt: number) => { lid.rotation.x += ((open ? -1.9 : 0) - lid.rotation.x) * Math.min(1, 5 * dt) } }
  const shrine = relic(new THREE.Vector3(.6, 0, 11.7), 0xffe08a, dot); root.add(shrine.root); ticks.push((_, t) => shrine.tick(t)); col.circles.push([.6, 11.7, .6])
  col.circles.push([-4.6, 3.6, .5], [6.2, -3.4, .7])
  for (const [x, z, h] of [[-9.5, 2, 2.6], [9.8, -1, 3.4], [-3, 10.5, 1.8], [7.5, 8.5, 2.2], [-6.6, -6, 3], [6.8, -6.4, 1.6]]) { // เสาหักโผล่จากหญ้า
    const c = place('column', x, -.1, z, hash(x, z) * 6); c.scale.y = h / 4; c.rotation.z = (hash(z, x) - .5) * .18; col.circles.push([x, z, .7])
  }

  // ต้นไม้ พุ่มไม้ หินรอบเกาะ
  const grove = new Grove(); root.add(grove.root)
  for (const [k, [x, z, sc, c]] of ([[-11.4, -3.4, 1.25, 0x4fa86a], [-11.8, 5, 1.05, 0xff9db4], [11.6, 3.6, 1.2, 0x5fb566], [10.9, -6.2, .95, 0x4fa86a], [-6.5, 10.6, .9, 0x74bd5a], [3.4, 12.2, 1.1, 0xff9db4], [-7.6, -11, 1.15, 0x4fa86a], [6.6, -11.6, 1.3, 0x5fb566]] as const).entries()) { grove.tree(x, z, sc, k, c); col.circles.push([x, z, .45]) }
  for (const [k, [x, z, s]] of ([[-12.2, .8, 1.2], [-9.8, -7.6, 1.3], [12, .6, 1.1], [9.2, 7.6, 1.3], [-4.6, 12, 1.2], [6, 11, 1.1], [-9.6, 8, 1], [2.6, -11.4, 1.3], [-3.6, -11.4, 1.3]] as const).entries()) grove.bush(x, z, s, k, [0x4c9a58, 0x68b052][k % 2])
  for (const [k, [x, z, s]] of ([[-10.6, 3.4, .8], [8.8, 1.8, .6], [-2, 12, .7], [-6, -7.4, .55], [11.4, 6, .9]] as const).entries()) { root.add(rock(x, z, s, k)); col.circles.push([x, z, s]) }
  // ท่อนซุงนั่งข้างกองไฟ
  const bark = new THREE.MeshStandardMaterial({ color: 0x6d4a30, roughness: .95, flatShading: true }), cut = new THREE.MeshStandardMaterial({ color: 0xd9b07a, roughness: .9 })
  for (const [x, z, r] of [[-2.9, 1.2, 1.25], [2.9, .5, -1.4]] as const) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(.3, .34, 1.9, 11), [bark, cut, cut]); l.rotation.set(Math.PI / 2, 0, r - Math.PI / 2, 'YXZ'); l.rotation.y = r + Math.PI / 2; l.rotation.z = 0; l.position.set(x, .26, z); l.castShadow = l.receiveShadow = true; root.add(l); col.circles.push([x, z, .55])
  }

  ticks.push(floaters(root, 12, 19, 33))

  rimAll(root, 0x8fb8ff, 3, .4)
  return { root, col, chest, shrine, occlude: grove.occlude.bind(grove), tick: (dt: number, t: number) => ticks.forEach(f => f(dt, t)) }
}
