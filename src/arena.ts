// ห้องบอส: เกาะทุ่งหญ้าล้อมด้วยป่าต้นไม้กลม ทางเข้าเป็นม่านหมอกด้านใต้
import * as THREE from 'three'
import { floaters, hash, makeIsland, noise, type Colliders, type Tick } from './island.ts'
import { Grove, rock } from './nature.ts'
import { rimAll, softDot } from './look.ts'
import { relic } from './world.ts'

export const ARENA_R = 17.5
export const GATE = new THREE.Vector3(0, 0, 18.4)
export const ARENA_SPAWN = new THREE.Vector3(0, 0, 14)

export function buildArena() {
  const root = new THREE.Group(), col: Colliders = { circles: [[0, 0, -ARENA_R]], boxes: [] }, ticks: Tick[] = []
  // ทุ่งหญ้าโล่งกลางลาน มีดินเป็นหย่อมจากการต่อสู้
  root.add(makeIsland({
    R: 23, seed: 7, clumps: 26000, flowers: 900, tall: .95, dark: 0x2f7d3a, mid: 0x56a03c, light: 0x8cbf48, soil: 0xb08a5c,
    dirt: (x, z) => Math.max(0, Math.max(noise(x * .22 + 3, z * .22 + 8) - .7, .4 - Math.abs(Math.hypot(x, z) - 5.5) * .5 * (.6 + noise(x * .5, z * .5)), Math.abs(x) < 1.6 && z > 12 ? .55 - Math.abs(x) * .2 : 0) * 1.3),
  }, 14))

  // ---------- ต้นไม้ใบฟู ----------
  const grove = new Grove(); root.add(grove.root)
  const LEAF = [0x6cbf3f, 0x4fae4a, 0x8fce46, 0x5cb85a, 0xffa3b8, 0x7cc94a, 0xffb84d]
  let i = 0
  for (let a = 0; a < 6.283; a += .2 + hash(a, 1) * .12) { // วงต้นไม้รอบขอบ เว้นช่องทางเข้า
    const x = Math.sin(a), z = Math.cos(a); if (Math.abs(a) < .25 || a > 6.03) continue
    grove.tree(x * (19.2 + hash(a, 2) * 2), z * (19.2 + hash(a, 2) * 2), .95 + hash(a, 3) * .5, i, LEAF[Math.floor(hash(i, 40) * LEAF.length)]); i++
    if (hash(a, 4) > .45) { grove.tree(x * (21.3 + hash(a, 7)), z * (21.3 + hash(a, 7)), .75 + hash(a, 8) * .4, i, LEAF[Math.floor(hash(i, 40) * LEAF.length)]); i++ }
  }
  grove.tree(-3, 19.4, 1.2, 99, 0xffa3b8); grove.tree(3, 19.4, 1.15, 98, 0xffa3b8) // คู่ต้นไม้ขนาบประตูหมอก
  for (let k = 0; k < 14; k++) { const a = .3 + hash(k, 91) * 5.68, r = 18.3 + hash(k, 92) * 2.6; root.add(rock(Math.sin(a) * r, Math.cos(a) * r, .35 + hash(k, 93) * .55, k)) }

  // ---------- เห็ดหมวกแดงกับพุ่มไม้ตามขอบ ----------
  const stem = new THREE.MeshStandardMaterial({ color: 0xf4e8d0, roughness: .8 }), capMat = new THREE.MeshStandardMaterial({ color: 0xe8483a, roughness: .6 }), dotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 })
  const capGeo = new THREE.SphereGeometry(.5, 16, 10, 0, 6.283, 0, 1.6), stemGeo = new THREE.CylinderGeometry(.16, .2, .6, 10).translate(0, .3, 0), dotGeo = new THREE.SphereGeometry(.07, 6, 4)
  for (let k = 0; k < 16; k++) {
    const a = hash(k, 61) * 6.283, r = ARENA_R + .3 + hash(k, 62) * 1.2, s = .6 + hash(k, 63) * .8, m = new THREE.Group(); m.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); m.scale.setScalar(s)
    if (Math.abs(Math.sin(a) * r) < 4 && Math.cos(a) > 0) continue
    m.add(new THREE.Mesh(stemGeo, stem)); const c = new THREE.Mesh(capGeo, capMat); c.position.y = .5; c.scale.y = .7; m.add(c)
    for (let d = 0; d < 5; d++) { const p = new THREE.Mesh(dotGeo, dotMat), u = d / 5 * 6.283; p.position.set(Math.cos(u) * .32, .75, Math.sin(u) * .32); m.add(p) }
    m.traverse(o => { o.castShadow = true }); root.add(m)
  }
  for (let k = 0; k < 30; k++) {
    const a = hash(k, 71) * 6.283, r = ARENA_R + .7 + hash(k, 72) * 2.2; if (Math.abs(Math.sin(a) * r) < 4 && Math.cos(a) > 0) continue
    grove.bush(Math.sin(a) * r, Math.cos(a) * r, .9 + hash(k, 73) * .7, k, [0x5bb043, 0x7cc24a, 0x4a9f52][k % 3])
  }

  // ---------- ม่านหมอกทางเข้า ----------
  const fogMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uOpen;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 p = vUv * vec2(3.0, 3.0); float t = uTime * .35;
        float f = n(p + vec2(t, -t*.6)) * .5 + n(p*2.1 - vec2(t*1.3, t*.4)) * .3 + n(p*4.3 + t) * .2;
        float edge = smoothstep(0.0, .2, vUv.x) * smoothstep(1.0, .8, vUv.x) * smoothstep(1.0, .75, vUv.y) * smoothstep(0.0, .05, vUv.y);
        vec3 c = mix(vec3(.75,.85,1.0), vec3(1.0,.97,.9), f);
        gl_FragColor = vec4(c * 1.2, (.4 + f * .5) * edge * (1.0 - uOpen * .75)); }`,
  })
  const fog = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.2), fogMat); fog.position.set(GATE.x, 2, GATE.z + .3); root.add(fog)
  ticks.push((_, t) => { fogMat.uniforms.uTime.value = t })

  // ---------- หิ่งห้อยลอยต่ำเหนือหญ้า ----------
  const nF = 90, fp = new Float32Array(nF * 3), seeds = Array.from({ length: nF }, (_, k) => [hash(k, 81) * 6.283, Math.sqrt(hash(k, 82)) * 21, .4 + hash(k, 83) * 3, hash(k, 84) * 10])
  const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3))
  const flies = new THREE.Points(fgeo, new THREE.PointsMaterial({ map: softDot(), color: 0xd8ff8a, size: .35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); root.add(flies)
  ticks.push((_, t) => { seeds.forEach(([a, r, y, s], k) => fp.set([Math.sin(a + t * .05) * r + Math.sin(t * .7 + s) * .6, y + Math.sin(t * 1.3 + s) * .3, Math.cos(a + t * .05) * r + Math.cos(t * .5 + s) * .6], k * 3)); fgeo.attributes.position.needsUpdate = true })

  // ถ่านไฟที่บอสทิ้งไว้ โผล่หลังปราบได้
  const reward = relic(new THREE.Vector3(0, 0, 0), 0xff7a26, softDot()); reward.root.visible = false; root.add(reward.root); ticks.push((_, t) => reward.tick(t))

  ticks.push(floaters(root, 14, 30, 44, 5))
  rimAll(root, 0xbfe0ff, 3, .3)
  return { root, col, reward, occlude: grove.occlude.bind(grove), tick: (dt: number, t: number) => ticks.forEach(f => f(dt, t)), setGateOpen: (v: boolean) => { fogMat.uniforms.uOpen.value = v ? 1 : 0 } }
}
