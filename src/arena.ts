// ห้องบอส: เกาะทุ่งหญ้าล้อมด้วยป่าต้นไม้กลม ทางเข้าเป็นม่านหมอกด้านใต้
import * as THREE from 'three'
import { floaters, hash, makeIsland, type Colliders, type Tick } from './island.ts'
import { rimAll, softDot } from './look.ts'

export const ARENA_R = 17.5
export const GATE = new THREE.Vector3(0, 0, 18.4)
export const ARENA_SPAWN = new THREE.Vector3(0, 0, 14)

export function buildArena() {
  const root = new THREE.Group(), col: Colliders = { circles: [[0, 0, -ARENA_R]], boxes: [] }, ticks: Tick[] = []
  root.add(makeIsland(23, { grass: [.24, .6, .4], tufts: 2200, petals: 380, seed: 7, depth: 14 }))
  // แสงทุ่งหญ้า สว่างอุ่นกว่าลานกองไฟ
  root.add(new THREE.HemisphereLight(0xfff0c8, 0x2a5020, .55))

  // ---------- ต้นไม้ทรงกลมแบบของเล่น ----------
  const trunkGeo = new THREE.CylinderGeometry(.28, .45, 1, 8).translate(0, .5, 0), ball = new THREE.IcosahedronGeometry(1, 2)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5030, roughness: .9 })
  const leafMats = [0x4fae3c, 0x63c24a, 0x3f9a46, 0x86cf4e].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .75 }))
  // ต้นไม้แต่ละต้นมีวัสดุของตัวเอง เพื่อทำให้จางลงเฉพาะต้นที่บังกล้อง
  const trees: { x: number; z: number; r: number; mats: THREE.MeshStandardMaterial[]; o: number }[] = []
  const tree = (x: number, z: number, s: number, i: number) => {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = hash(i, 5) * 6; t.scale.setScalar(s)
    const tm = trunkMat.clone(), lm = leafMats.map(m => m.clone()), mats = [tm, ...lm]
    const h = 2.2 + hash(i, 6) * 1.6, trunk = new THREE.Mesh(trunkGeo, tm); trunk.scale.y = h; t.add(trunk)
    trees.push({ x, z, r: 1.6 * s, mats, o: 1 })
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(ball, lm[(i + k) % lm.length]), r = 1.3 - k * .25
      b.position.set((hash(i, k) - .5) * 1.1, h + .4 + k * .85, (hash(k, i) - .5) * 1.1); b.scale.set(r * 1.15, r, r * 1.15); b.castShadow = true; t.add(b)
    }
    trunk.castShadow = true; root.add(t)
  }
  let i = 0
  for (let a = 0; a < 6.283; a += .2 + hash(a, 1) * .12) { // วงต้นไม้รอบขอบ เว้นช่องทางเข้า
    const x = Math.sin(a), z = Math.cos(a); if (Math.abs(a) < .25 || a > 6.03) continue
    tree(x * (19.2 + hash(a, 2) * 2.4), z * (19.2 + hash(a, 2) * 2.4), .9 + hash(a, 3) * .5, i++)
    if (hash(a, 4) > .45) tree(x * (21.6 + hash(a, 7)), z * (21.6 + hash(a, 7)), .7 + hash(a, 8) * .4, i++)
  }
  tree(-2.8, 19.4, 1.2, 99); tree(2.8, 19.4, 1.15, 98) // คู่ต้นไม้ขนาบประตูหมอก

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
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x5bb043, roughness: .8 })
  for (let k = 0; k < 26; k++) {
    const a = hash(k, 71) * 6.283, r = ARENA_R + .6 + hash(k, 72) * 1.8; if (Math.abs(Math.sin(a) * r) < 4 && Math.cos(a) > 0) continue
    for (let j = 0; j < 3; j++) { const b = new THREE.Mesh(ball, bushMat), s = .5 + hash(k, j + 73) * .4; b.position.set(Math.sin(a) * r + (j - 1) * .55, s * .5, Math.cos(a) * r + (hash(j, k) - .5) * .5); b.scale.set(s, s * .8, s); b.castShadow = true; root.add(b) }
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

  ticks.push(floaters(root, 14, 30, 44, 5))
  rimAll(root, 0xbfe0ff, 3, .3)
  /** ต้นไม้ที่อยู่ระหว่างกล้องกับตัวละครจะจางลง */
  const occlude = (cam: THREE.Vector3, target: THREE.Vector3, dt: number) => {
    const ax = cam.x, az = cam.z, bx = target.x - ax, bz = target.z - az, L = bx * bx + bz * bz || 1
    for (const tr of trees) {
      const k = THREE.MathUtils.clamp(((tr.x - ax) * bx + (tr.z - az) * bz) / L, 0, 1), d = Math.hypot(ax + bx * k - tr.x, az + bz * k - tr.z)
      const want = k < .97 && d < tr.r + 1 ? .18 : 1; if (tr.o === want) continue
      tr.o += (want - tr.o) * Math.min(1, 8 * dt); if (Math.abs(tr.o - want) < .02) tr.o = want
      for (const m of tr.mats) { m.transparent = tr.o < 1; m.opacity = tr.o; m.depthWrite = tr.o >= 1 }
    }
  }
  return { root, col, occlude, tick: (dt: number, t: number) => ticks.forEach(f => f(dt, t)), setGateOpen: (v: boolean) => { fogMat.uniforms.uOpen.value = v ? 1 : 0 } }
}
