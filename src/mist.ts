// หมอกปีศาจ: ก้อนหมอกลอยรอบตัว กำแพงหมอกขวางทาง และเสาตะเกียงริมทาง ใช้ร่วมกันทั้งหมู่บ้านและทุ่ง
import * as THREE from 'three'
import { hash } from './island.ts'

const N2 = 'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }'

/** ก้อนหมอกเตี้ย ๆ ไหลตามลม อยู่รอบจุดที่ให้เสมอ */
export class Mist {
  root = new THREE.Group(); /** ความหนา 0..1 */ power = 1; private k = 1; private mat: THREE.SpriteMaterial
  constructor(dot: THREE.Texture, color: number, private n = 34, private span = 46) {
    this.mat = new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity: .2, depthWrite: false, fog: false })
    for (let i = 0; i < n; i++) { const s = new THREE.Sprite(this.mat); s.scale.set(9 + hash(i, 61) * 8, 2.6 + hash(i, 62) * 2.6, 1); this.root.add(s) }
  }
  tick(dt: number, t: number, at: THREE.Vector3, now = false) {
    this.k += (this.power - this.k) * (now ? 1 : Math.min(1, .8 * dt)); this.root.visible = this.k > .02; this.mat.opacity = .2 * this.k; if (!this.root.visible) return
    const W = this.span, wrap = (v: number, c: number) => c + ((v - c + W / 2) % W + W) % W - W / 2
    for (let i = 0; i < this.n; i++) this.root.children[i].position.set(wrap(hash(i, 63) * W + t * (.5 + hash(i, 64) * .6), at.x), .7 + hash(i, 65) * 1.5, wrap(hash(i, 66) * W + Math.sin(t * .1 + i) * 3, at.z))
  }
}

/** ม่านหมอกขวางทาง open 0 = ทึบ 1 = จางหมด */
export function fogWall(w: number, hgt: number, a: number, b: number) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOpen: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } },
    vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 v = modelViewMatrix * vec4(position, 1.); vD = length(v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec2 vU; varying float vD; uniform float uT, uOpen; uniform vec3 uA, uB; ${N2}
      void main(){ vec2 p = vU * vec2(${(w / 3.4).toFixed(1)}, ${(hgt / 3.4).toFixed(1)}); float t = uT * .3, f = n(p + vec2(t, -t * .6)) * .5 + n(p * 2.1 - vec2(t * 1.3, t * .4)) * .3 + n(p * 4.3 + t) * .2;
        float e = smoothstep(0., .3, min(vU.x, 1. - vU.x) + (f - .5) * .12) * (1. - smoothstep(.35, .95, vU.y + (f - .5) * .5)) * exp(-pow(vD * .03, 2.)); // ไกลแล้วกลืนไปกับหมอกของฉาก
        gl_FragColor = vec4(mix(uA, uB, smoothstep(.15, .85, f)), clamp((.62 + f * .7) * e * (1. - uOpen) - uOpen * f * .4, 0., 1.)); }`,
  })
  const root = new THREE.Group(); for (const z of [-.7, .1, .8]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), m); o.position.set(0, hgt / 2 - .1, z); root.add(o) }
  return { root, tick: (t: number, open: number) => { m.uniforms.uT.value = t; m.uniforms.uOpen.value = open; root.visible = open < .99 } }
}

/** ป้ายร้านแขวนเหนือประตู */
export function board(text: string, color: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144; const x = c.getContext('2d')!
  x.fillStyle = color; x.fillRect(0, 0, 512, 144); for (let i = 0; i < 22; i++) { x.fillStyle = `rgba(20,10,4,${.05 + hash(i, 1) * .1})`; x.fillRect(0, hash(i, 2) * 144, 512, 1 + hash(i, 3) * 4) }
  x.strokeStyle = '#ffdf9a'; x.lineWidth = 8; x.strokeRect(9, 9, 494, 126); x.fillStyle = '#fff4d8'; x.font = "700 74px 'Mali', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 78, 450)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
  const side = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: .9 }), o = new THREE.Mesh(new THREE.BoxGeometry(2.2, .62, .1), [side, side, side, side, new THREE.MeshStandardMaterial({ map, roughness: .85 }), side]); o.castShadow = true; return o
}
