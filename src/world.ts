// ฉากแรก: เกาะลอยฟ้า มีกองไฟกลางลาน และกำแพงโบราณพร้อมประตูไปห้องบอส
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Flame, rimAll, softDot } from './look.ts'
import { floaters, hash, makeIsland, type Colliders, type Tick } from './island.ts'

export const ISLAND_R = 14
export const FIRE = new THREE.Vector3(0, 0, 0)
export const DOOR_Z = -9.5

export function buildWorld(models: Record<string, GLTF>) {
  const root = new THREE.Group(), col: Colliders = { circles: [], boxes: [] }, ticks: Tick[] = [], dot = softDot()
  const place = (k: string, x: number, y: number, z: number, ry = 0, s = 1) => { const m = models[k].scene.clone(true); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.traverse(c => { if ((c as THREE.Mesh).isMesh) { c.castShadow = c.receiveShadow = true } }); root.add(m); return m }

  // ---------- เกาะ หญ้า ดอกไม้ ----------
  root.add(makeIsland(ISLAND_R, { free: (x, z) => !(Math.hypot(x, z) < 2.4 || (Math.abs(x) < 2.6 && z < -2 && z > DOOR_Z - 1) || z < DOOR_Z + 1.2) }))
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
  const fire = new THREE.Group(); fire.position.copy(FIRE); root.add(fire)
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, roughness: .9, flatShading: true })
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, s = new THREE.Mesh(new THREE.DodecahedronGeometry(.28 + hash(i, 31) * .1, 0), stoneMat); s.position.set(Math.cos(a) * .85, .12, Math.sin(a) * .85); s.rotation.set(hash(i, 2) * 3, hash(i, 3) * 3, 0); s.scale.y = .7; s.castShadow = true; fire.add(s) }
  const logMat = new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: .9 }), emberMat = new THREE.MeshStandardMaterial({ color: 0x2a1008, emissive: 0xff5a1a, emissiveIntensity: 1.4 })
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, 1.25, 7), i % 2 ? logMat : logMat); l.rotation.set(1.05, i * 1.57 + .4, 0); l.position.set(Math.cos(i * 1.57 + .4) * .18, .32, -Math.sin(i * 1.57 + .4) * .18); l.castShadow = true; fire.add(l) }
  const coals = new THREE.Mesh(new THREE.CylinderGeometry(.5, .55, .1, 12), emberMat); coals.position.y = .05; fire.add(coals)
  const flame = new Flame({ n: 170, r: .3, h: 1.7, size: .95, light: 38, dist: 16, sparks: true }, dot); flame.group.position.y = .15; fire.add(flame.group); ticks.push((d, t) => flame.tick(d, t))
  flame.light.castShadow = true; flame.light.shadow.mapSize.set(512, 512); flame.light.shadow.bias = -.004; flame.light.shadow.camera.near = .3
  col.circles.push([FIRE.x, FIRE.z, 1.15])

  // ---------- ของประดับรอบลาน ----------
  place('barrel_small', -4.6, 0, 3.6, .4); place('chest', 6.2, 0, -3.4, -.6)
  col.circles.push([-4.6, 3.6, .5], [6.2, -3.4, .7])
  for (const [x, z, h] of [[-9.5, 2, 2.6], [9.8, -1, 3.4], [-3, 10.5, 1.8], [7.5, 8.5, 2.2], [-6.6, -6, 3], [6.8, -6.4, 1.6]]) { // เสาหักโผล่จากหญ้า
    const c = place('column', x, -.1, z, hash(x, z) * 6); c.scale.y = h / 4; c.rotation.z = (hash(z, x) - .5) * .18; col.circles.push([x, z, .7])
  }

  ticks.push(floaters(root, 12, 19, 33))

  rimAll(root, 0x8fb8ff, 3, .4)
  return { root, col, tick: (dt: number, t: number) => ticks.forEach(f => f(dt, t)) }
}
