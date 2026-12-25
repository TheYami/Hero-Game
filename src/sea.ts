// ทะเล: ผืนน้ำที่รู้ระยะถึงฝั่ง น้ำตื้นใส น้ำลึกทึบ ฟองคลื่นซัดตามแนวหาด และระดับน้ำขึ้นลงได้
import * as THREE from 'three'

/** ภาพความสูงของฝั่ง: ค่าบวก = อยู่บนบกลึกเข้าไปกี่เมตร ลบ = ใต้น้ำ */
export function shoreMap(land: (x: number, z: number) => number, R: number, n = 512) {
  const d = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = land((i + .5) / n * 2 * R - R, (j + .5) / n * 2 * R - R)
  const h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i])
  const t = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
export interface SeaLook { deep: number; shallow: number; foam: number; glint: number }
export const SEA: Record<'dusk' | 'day' | 'storm', SeaLook> = {
  dusk: { deep: 0x0c2436, shallow: 0x2f7a80, foam: 0xb8dce0, glint: 0xffc890 }, day: { deep: 0x0f5c94, shallow: 0x46c4c0, foam: 0xffffff, glint: 0xfff4d0 }, storm: { deep: 0x070d1c, shallow: 0x14304a, foam: 0x8ab0c8, glint: 0x9ab8ff },
}
/** shore = ภาพจาก shoreMap (ไม่ใส่ = ทะเลลึกล้วน) y = ความสูงผิวน้ำ */
export function makeSea(shore: THREE.Texture | null, R: number, y: number, look: SeaLook, rough = 1) {
  const C = (v: number) => ({ value: new THREE.Color(v) })
  const u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uShore: { value: shore }, uR: { value: R }, uHas: { value: shore ? 1 : 0 }, uTide: { value: 0 }, uT: { value: 0 }, uRough: { value: rough }, uDeep: C(look.deep), uShallow: C(look.shallow), uFoam: C(look.foam), uGlint: C(look.glint) }
  const m = new THREE.ShaderMaterial({
    fog: true, transparent: true, uniforms: u,
    vertexShader: `varying vec3 vW; uniform float uT, uRough;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vW; uniform sampler2D uShore; uniform float uR, uHas, uTide, uT, uRough; uniform vec3 uDeep, uShallow, uFoam, uGlint;
      #include <fog_pars_fragment>
      float h2(vec2 p){ return fract(sin(dot(mod(p, 289.), vec2(127.1,311.7))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float swell(vec2 p){ return n2(p * .16 + uT * vec2(.12, .2)) * .5 + n2(p * .42 - uT * vec2(.3, .16)) * .3 + n2(p * 1.1 + uT * vec2(.5, -.4)) * .2; }
      void main(){
        vec2 p = vW.xz; float d = 40.; vec2 q = p / (2. * uR) + .5;
        if (uHas > .5 && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) d = mix(uTide - texture2D(uShore, q).r, 40., smoothstep(.46, .5, max(abs(q.x - .5), abs(q.y - .5))));
        float w = swell(p); d += (w - .5) * 1.1 + sin(uT * .9 + n2(p * .05) * 6.) * .35; if (d < 0.) discard;
        float e = .5; vec3 nr = normalize(vec3((w - swell(p + vec2(e, 0.))) * uRough, .55, (w - swell(p + vec2(0., e))) * uRough)), v = normalize(cameraPosition - vW);
        float fr = pow(1. - max(dot(nr, v), 0.), 4.), k = smoothstep(.2, 9., d);
        vec3 c = mix(uShallow, uDeep, k) * (.82 + w * .5); c = mix(c, fogColor * .8 + uShallow * .15, fr * .6);
        c += uGlint * pow(max(dot(reflect(-v, nr), normalize(vec3(-.5, .55, .45))), 0.), 60.) * .8;
        float line = smoothstep(.55, .0, abs(fract(d * .22 + uT * .11 + n2(p * .3) * .25) - .5) * 5.) * smoothstep(7., .6, d) * smoothstep(.35, .6, n2(p * 1.6 + uT * .2));
        float edge = smoothstep(.75, .1, d) * (.55 + .45 * n2(p * 3. + uT * .5)), cap = smoothstep(.74, .86, w) * uRough * .22;
        c = mix(c, uFoam, clamp(line * .55 + edge * .85 + cap, 0., 1.));
        gl_FragColor = vec4(c, clamp(smoothstep(0., 2.6, d) * .5 + .4 + edge * .4, 0., .97));
        #include <fog_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), m); mesh.position.y = y; mesh.renderOrder = -1
  return { mesh, look(l: SeaLook) { u.uDeep.value.set(l.deep); u.uShallow.value.set(l.shallow); u.uFoam.value.set(l.foam); u.uGlint.value.set(l.glint) }, tick(t: number, tide = 0) { u.uT.value = t; u.uTide.value = tide } }
}
export type Sea = ReturnType<typeof makeSea>
