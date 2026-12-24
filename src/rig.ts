// โครงท่าทางของตัวละครที่ปั้นเอง: เดินวิ่งคำนวณสดตามระยะที่เคลื่อนจริง (เท้าไม่ไถล) ท่าอื่นเป็นจังหวะโพสผสมเข้าหากัน
import * as THREE from 'three'
import type { Joint, P3 } from './sculpt.ts'

/** โพส: หน่วยเป็นสัดส่วนของความยาวขา/แขน จึงใช้ข้ามตัวละครได้ · +z หน้า · มือขวาอยู่ฝั่ง -x */
export interface Pose {
  /** สะโพก เลื่อน (ช่วงขา) และหมุน [ก้ม หัน เอียง] */ hp: P3; hr: P3
  /** ลำตัว หัว */ cr: P3; hd: P3
  /** มือ (ช่วงแขน อิงหัวไหล่) */ R: P3; L: P3
  /** ทิศของที่ถือมือขวา อิงลำตัว */ b: P3
  /** มือซ้ายจับด้ามเดียวกัน, ศอกกางออก */ two: number; el: number
  /** เท้า (ช่วงขา อิงจุดยืน) และมุมข้อเท้า */ fR: P3; fL: P3; tR: number; tL: number
}
export type Ease = 'in' | 'out' | 'io' | 'lin'
export type Clip = { loop?: boolean; keys: [number, Partial<Pose>, Ease?][] }
export interface Gait { duty: number; stride: number; lift: number; bob: number; sway: number; lean: number; arm: number; crouch: number; twist: number; wide: number; hop?: number; /** ทับท่าส่วนบนระหว่างเดิน (เช่น ลากดาบ) */ over?: Partial<Pose> }
const EASE = { in: (k: number) => k * k * k, out: (k: number) => 1 - (1 - k) ** 3, io: (k: number) => k * k * (3 - 2 * k), lin: (k: number) => k }
const ORDER: (keyof Pose)[] = ['hp', 'hr', 'cr', 'hd', 'R', 'L', 'b', 'two', 'el', 'fR', 'fL', 'tR', 'tL']
const copy = (p: Pose): Pose => Object.fromEntries(ORDER.map(k => [k, Array.isArray(p[k]) ? [...p[k] as P3] : p[k]])) as unknown as Pose
const mix = (a: Pose, b: Partial<Pose>, k: number, out: Pose) => { for (const n of ORDER) { const y = b[n]; if (y === undefined) { (out as any)[n] = Array.isArray(a[n]) ? [...a[n] as P3] : a[n]; continue } const x = a[n]; (out as any)[n] = Array.isArray(x) ? x.map((v, i) => v + ((y as P3)[i] - v) * k) : (x as number) + ((y as number) - (x as number)) * k } return out }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const basis = (y: THREE.Vector3, z: THREE.Vector3) => { const Y = y.clone().normalize(), Z = z.clone().addScaledVector(Y, -z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(Y.y, -Y.x, .01); Z.normalize(); return new THREE.Matrix4().makeBasis(V().crossVectors(Y, Z), Y, Z) }
const turn = (y0: THREE.Vector3, z0: THREE.Vector3, y1: THREE.Vector3, z1: THREE.Vector3) => new THREE.Quaternion().setFromRotationMatrix(basis(y1, z1).multiply(basis(y0, z0).transpose()))

export interface Chain { names: string[]; stiff: number; drag: number; grav: number; parent: string; pts?: THREE.Vector3[]; old?: THREE.Vector3[]; /** รัศมีลำตัวที่ห้ามทะลุ */ body?: number }
export interface Body {
  joints: Joint[]; hipY: number; rest: Pose; walk: Gait; run: Gait; clips: Record<string, Clip>
  chains: Chain[]; /** จำนวนแผ่นกระโปรง */ skirt?: number; weapon?: boolean
}
const STAND: Pose = { hp: [0, -.02, 0], hr: [0, 0, 0], cr: [0, 0, 0], hd: [0, 0, 0], R: [-.22, -.94, .06], L: [.22, -.94, .06], b: [0, 0, 1], two: 0, el: .4, fR: [0, 0, -.04], fL: [0, 0, .04], tR: 0, tL: 0 }
export const stand = (o: Partial<Pose> = {}): Pose => ({ ...copy(STAND), ...o })

export class Rig {
  root = new THREE.Group(); bones: THREE.Bone[]; skeleton: THREE.Skeleton; private J = new Map<string, number>(); private rest: THREE.Vector3[]
  private pose: Pose; private from: Pose; private tgt: Pose; private fade = 1; private fadeDur = .2; clip?: Clip; private t = 0; private speed = 1; private phase = Math.random(); private pace = 0; private vel = V(); private last?: THREE.Vector3; private tilt: { a: number; v: number }[] = []; time = Math.random() * 9; private leanX = 0; private lastYaw = 0; private spin = 0; private dir = V(0, 0, 1); /** จำนวนก้าวที่เท้าลงพื้นแล้ว */ steps = 0
  constructor(public b: Body) {
    this.bones = b.joints.map((j, i) => { const o = new THREE.Bone(); o.name = j.name; o.position.copy(j.a); this.J.set(j.name, i); this.root.add(o); return o }); this.rest = b.joints.map(j => j.a.clone())
    this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); this.pose = copy(b.rest); this.from = copy(b.rest); this.tgt = copy(b.rest); if (b.skirt) this.tilt = Array.from({ length: b.skirt }, () => ({ a: 0, v: 0 }))
  }
  bone(n: string) { return this.bones[this.J.get(n)!] }
  /** ผิวที่ขยับตามกระดูก */
  skin(g: THREE.BufferGeometry, m: THREE.Material) { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = s.receiveShadow = true; this.root.add(s); return s }
  /** ของแข็งติดกระดูก (วางในพิกัดท่าตั้งต้น) */
  pin(n: string, o: THREE.Object3D) { const g = new THREE.Group(); g.position.copy(this.rest[this.J.get(n)!]).negate(); g.add(o); this.bone(n).add(g); o.traverse(x => { x.castShadow = true }); return o }
  len(n: string) { const k = this.b.clips[n]?.keys; return k ? k[k.length - 1][0] : 1 }
  play(name: string, fade = .2, speed = 1, at = 0) { this.clip = this.b.clips[name]; this.t = at; this.speed = speed; this.from = copy(this.pose); this.fade = 0; this.fadeDur = Math.max(.001, fade) }
  private sample(c: Clip, t: number) {
    const k = c.keys, T = k[k.length - 1][0]; if (c.loop) t %= T; let cur = copy(this.b.rest); mix(cur, k[0][1], 1, cur)
    for (let i = 1; i < k.length; i++) { const [t1, p, e] = k[i], t0 = k[i - 1][0]; if (t >= t1) { cur = mix(cur, p, 1, copy(cur)); continue } return mix(cur, p, EASE[e ?? 'io'](Math.max(0, (t - t0) / (t1 - t0))), copy(cur)) } return cur
  }
  private gait(g: Gait, ph: number, w: number, run: boolean) {
    const r = this.b.rest, foot = (f: number): [P3, number] => { f = ((f % 1) + 1) % 1; const S = g.stride * w; if (f < g.duty) { const u = f / g.duty; return [[0, Math.max(0, u - .7) * .28 * w, S * (.5 - u)], u < .2 ? -(.2 - u) * 2 * w : Math.max(0, u - .55) * 1.6 * w] } const u = (f - g.duty) / (1 - g.duty), e = u * u * (3 - 2 * u); return [[0, (g.lift * Math.sin(Math.PI * Math.pow(u, .8)) + (1 - u) ** 2 * .08) * w, S * (-.5 + e)], (.75 - u * 1.15) * w] }
    const [fr, tr] = foot(ph), [fl, tl] = foot(ph + .5), c = Math.cos(ph * Math.PI * 2), s = Math.sin(ph * Math.PI * 2), c2 = Math.cos(ph * Math.PI * 4 - .5), p = copy(r)
    const D = this.dir; p.fR = [-g.wide + r.fR[0] * .5 + fr[2] * D.x, fr[1], fr[2] * D.z]; p.fL = [g.wide + r.fL[0] * .5 + fl[2] * D.x, fl[1], fl[2] * D.z]; p.tR = tr; p.tL = tl
    p.hp = [r.hp[0] - s * g.sway * w, r.hp[1] - g.crouch * w - (run ? -c2 : c2) * g.bob * w + (g.hop ?? 0) * Math.max(0, -c2) * w, r.hp[2]]; p.hr = [r.hr[0] + g.lean * .35 * w, -c * g.twist * w, s * g.sway * 1.3 * w]
    p.cr = [r.cr[0] + g.lean * .65 * w + c2 * .03 * w, c * g.twist * 1.7 * w, -s * g.sway * 1.6 * w]; p.hd = [r.hd[0] - g.lean * .8 * w - c2 * .025 * w, -c * g.twist * .7 * w, s * g.sway * .5 * w]
    if (g.over) for (const n of ['R', 'L', 'cr', 'hd'] as const) { const o = g.over[n]; if (o) p[n] = p[n].map((v, i) => v + (o[i] - r[n][i]) * w) as P3 } if (g.over?.b) p.b = p.b.map((v, i) => v + (g.over!.b![i] - v) * w) as P3; const a = g.arm * w, bend = run ? .34 * w : .05 * w; const Q = g.over?.R ? p.R : [r.R[0], r.R[1] + bend, r.R[2] + (run ? .16 : 0) * w], Z = g.over?.L ? p.L : [r.L[0], r.L[1] + bend, r.L[2] + (run ? .16 : 0) * w], ar = g.over?.R ? a * .35 : a; p.R = [Q[0], Q[1] + Math.abs(c) * ar * .2, Q[2] - c * ar]; p.L = [Z[0], Z[1] + Math.abs(c) * a * .2, Z[2] + c * a]; return p
  }
  /** face = ทิศที่หัน (ใช้เอียงตัวเข้าโค้ง) */
  update(dt: number) {
    this.time += dt; this.root.parent?.updateWorldMatrix(true, false); const w = this.root.getWorldPosition(V()), sc = this.root.getWorldScale(V()).x, yaw = Math.atan2(this.root.matrixWorld.elements[8], this.root.matrixWorld.elements[10])
    if (dt > 1e-4) { const v = this.last ? w.clone().sub(this.last).divideScalar(dt) : V(); if (v.length() > 14) v.set(0, 0, 0); this.vel.lerp(v, Math.min(1, 14 * dt)); let dy = yaw - this.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.spin += (THREE.MathUtils.clamp(dy / dt, -6, 6) - this.spin) * Math.min(1, 8 * dt); this.lastYaw = yaw } this.last = w
    const flat = Math.hypot(this.vel.x, this.vel.z) / sc, B = this.b, leg = B.hipY, moving = !this.clip && flat > .15, target = this.clip ? 0 : flat
    this.pace += (target - this.pace) * Math.min(1, 12 * dt); const v = this.pace / leg, runK = THREE.MathUtils.smoothstep(v, 2.7, 3.5), amt = Math.min(1, v / 1.1), cyc = THREE.MathUtils.lerp(B.walk.stride * Math.max(.45, amt) / B.walk.duty, B.run.stride / B.run.duty, runK)
    // หนึ่งรอบก้าวกินระยะ stride/duty จึงไม่ไถล
    if (moving) { const l = this.vel.clone().setY(0).applyAxisAngle(V(0, 1, 0), -yaw).normalize(); this.dir.lerp(l, Math.min(1, 10 * dt)) }
    if (moving) { this.phase += flat * dt / (cyc * leg); this.steps = Math.floor(this.phase * 2) }
    if (this.clip) { this.t += dt * this.speed; this.tgt = this.sample(this.clip, this.t) } else if (amt > .02) { this.tgt = this.gait(B.walk, this.phase, Math.max(.45, amt), false); if (runK > 0) mix(this.tgt, this.gait(B.run, this.phase, 1, true), runK, this.tgt); if (amt < .45) this.tgt = mix(B.rest, this.tgt, amt / .45, copy(B.rest)) } else this.tgt = copy(B.rest)
    const br = Math.sin(this.time * 1.9); if (!this.clip) { this.tgt.hp[1] += br * .004; this.tgt.cr[0] += br * .018; this.tgt.hd[0] -= br * .012; this.tgt.R[1] += br * .012; this.tgt.L[1] += br * .012 }
    this.fade = Math.min(1, this.fade + dt / this.fadeDur); mix(this.from, this.tgt, EASE.io(this.fade), this.pose); this.solve(dt, yaw, sc)
  }
  private solve(dt: number, yaw: number, sc: number) {
    const P = this.pose, B = this.b, leg = B.hipY, q = (n: string) => this.bone(n), rj = (n: string) => this.rest[this.J.get(n)!], end = (n: string) => B.joints[this.J.get(n)!].b, eu = (r: P3) => new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'YXZ'))
    this.leanX += (this.spin * Math.min(1, this.pace / leg / 3) * .07 - this.leanX) * Math.min(1, 6 * dt)
    const hq = eu([P.hr[0], P.hr[1], P.hr[2] - this.leanX]), hip = rj('hips').clone().add(V(...P.hp).multiplyScalar(leg)); q('hips').position.copy(hip); q('hips').quaternion.copy(hq)
    const cq = hq.clone().multiply(eu(P.cr)), sq = hq.clone().slerp(cq, .5), sp = rj('spine').clone().sub(rj('hips')).applyQuaternion(hq).add(hip); q('spine').position.copy(sp); q('spine').quaternion.copy(sq)
    const cp = rj('chest').clone().sub(rj('spine')).applyQuaternion(sq).add(sp); q('chest').position.copy(cp); q('chest').quaternion.copy(cq)
    // หัวพยายามมองตรง ไม่โยกตามตัว
    const dq = cq.clone().slerp(new THREE.Quaternion(), .55).multiply(eu(P.hd)), hp = rj('head').clone().sub(rj('chest')).applyQuaternion(cq).add(cp); q('head').position.copy(hp); q('head').quaternion.copy(dq)
    const limb = (s: THREE.Vector3, t: THREE.Vector3, pole: THREE.Vector3, up: string, lo: string, tip: string, rp: THREE.Vector3) => {
      const l1 = rj(up).distanceTo(rj(lo)), l2 = rj(lo).distanceTo(rj(tip)), d = t.clone().sub(s), D = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + .001, (l1 + l2) * .999); d.normalize(); const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pp = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), e = s.clone().addScaledVector(d, a).addScaledVector(pp, h), f = s.clone().addScaledVector(d, D), r0 = rj(lo).clone().sub(rj(up)), r1 = rj(tip).clone().sub(rj(lo))
      q(up).position.copy(s); q(up).quaternion.copy(turn(r0, rp, e.clone().sub(s), pp)); q(lo).position.copy(e); q(lo).quaternion.copy(turn(r1, rp, f.clone().sub(e), pp)); q(tip).position.copy(f); return f
    }
    const arm = (side: number, h: P3, S: 'R' | 'L', over?: THREE.Vector3) => { const s = rj('arm' + S).clone().sub(rj('chest')).applyQuaternion(cq).add(cp), L = rj('arm' + S).distanceTo(rj('fore' + S)) + rj('fore' + S).distanceTo(rj('hand' + S)), t = V(...h).multiplyScalar(L).applyQuaternion(cq).add(s); if (over) t.lerp(over, P.two); return limb(s, t, V(side * P.el, -.25, -.85).applyQuaternion(cq), 'arm' + S, 'fore' + S, 'hand' + S, V(0, 0, -1)) }
    const fr = arm(-1, P.R, 'R'), blade = V(...P.b).normalize().applyQuaternion(cq), fore = (S: string) => q('hand' + S).position.clone().sub(q('fore' + S).position), r1 = (S: string) => rj('hand' + S).clone().sub(rj('fore' + S))
    if (B.weapon) q('handR').quaternion.setFromRotationMatrix(basis(blade, fore('R')).multiply(basis(V(0, 0, 1), r1('R')).transpose())); else q('handR').quaternion.copy(q('foreR').quaternion)
    arm(1, P.L, 'L', B.weapon ? fr.clone().addScaledVector(blade, -.16 * leg) : undefined); if (B.weapon && P.two > .5) q('handL').quaternion.setFromRotationMatrix(basis(blade, fore('L')).multiply(basis(V(0, 0, 1), r1('L')).transpose())); else q('handL').quaternion.copy(q('foreL').quaternion)
    const knee: THREE.Vector3[] = []
    for (const [S, f, t] of [['R', P.fR, P.tR], ['L', P.fL, P.tL]] as const) { const s = rj('leg' + S).clone().sub(rj('hips')).applyQuaternion(hq).add(hip), a = rj('foot' + S), pitch = f[1] + f[2], tg = V(a.x + f[0] * leg, a.y + f[1] * leg + Math.max(0, t) * .1 * leg, a.z + f[2] * leg); void pitch; limb(s, tg, V(f[0] * .4 + (S === 'R' ? -.12 : .12), .05, 1).applyQuaternion(eu([Math.min(0, P.hr[0] + .9) * 1, P.hr[1] * .6, 0])), 'leg' + S, 'shin' + S, 'foot' + S, V(0, 0, 1)); q('foot' + S).quaternion.copy(eu([t + (Math.abs(P.hr[0]) > 1 ? P.hr[0] : 0), P.hr[1] * .5, 0])); knee.push(q('shin' + S).position.clone()) }
    // กระโปรงแต่ละแผ่นถูกเข่าดันและสะบัดตามแรง
    const inv = hq.clone().invert(), lv = this.vel.clone().applyAxisAngle(V(0, 1, 0), -yaw).divideScalar(sc)
    this.tilt.forEach((s, i) => { const a = i / this.tilt.length * Math.PI * 2, d = V(Math.sin(a), 0, Math.cos(a)); let push = 0; for (const k of knee) { const r = k.clone().sub(hip).applyQuaternion(inv); push = Math.max(push, (r.x * d.x + r.z * d.z) / leg * 1.5 - .1) } const want = Math.max(push, -.12) - d.dot(lv) * .085 + Math.sin(this.time * 1.7 + i) * .012 + Math.abs(this.spin) * .02, st = Math.min(dt, .033); s.v += ((want - s.a) * 90 - s.v * 10) * st; s.a = THREE.MathUtils.clamp(s.a + s.v * st, -.2, 1.1); const o = q('skirt' + i); o.position.copy(rj('skirt' + i)).sub(rj('hips')).applyQuaternion(hq).add(hip); o.quaternion.copy(hq).multiply(new THREE.Quaternion().setFromAxisAngle(V(-d.z, 0, d.x), s.a).normalize()) })
    // ผม หาง และผ้าที่ห้อย: โซ่จุดในพิกัดโลก
    if (B.chains.length) { this.root.updateWorldMatrix(true, false); const M = this.root.matrixWorld, Mi = M.clone().invert()
      for (const c of B.chains) {
        const pq = q(c.parent).quaternion, pp = q(c.parent).position, n = c.names, ideal = [...n.map(x => rj(x)), end(n[n.length - 1])].map(v => v.clone().sub(rj(c.parent)).applyQuaternion(pq).add(pp)), W = ideal.map(v => v.clone().applyMatrix4(M))
        if (!c.pts || c.pts[0].distanceTo(W[0]) > 1.2) { c.pts = W.map(v => v.clone()); c.old = W.map(v => v.clone()) } const p = c.pts, o = c.old!, st = Math.min(dt, .033), k = st * 60
        for (let i = 1; i < p.length; i++) { const v = p[i].clone().sub(o[i]).multiplyScalar(Math.pow(1 - c.drag, k)); o[i].copy(p[i]); p[i].add(v); p[i].y -= c.grav * st * st; p[i].lerp(W[i], 1 - Math.pow(1 - c.stiff * (1 - (i - 1) / p.length * .6), k)) } p[0].copy(W[0]); o[0].copy(W[0])
        for (let it = 0; it < 3; it++) for (let i = 1; i < p.length; i++) { const L = W[i].distanceTo(W[i - 1]), d = p[i].clone().sub(p[i - 1]); d.setLength(L); p[i].copy(p[i - 1]).add(d); if (c.body) { const l = p[i].clone().applyMatrix4(Mi), back = -c.body - .02 * i; if (l.z > back + cp.z && l.y < hp.y) { l.z = back + cp.z; p[i].copy(l.applyMatrix4(M)) } } if (p[i].y < .04) p[i].y = .04 }
        for (let i = 0; i < n.length; i++) { const A = p[i].clone().applyMatrix4(Mi), Z = p[i + 1].clone().applyMatrix4(Mi), r = (i + 1 < n.length ? rj(n[i + 1]) : end(n[i])).clone().sub(rj(n[i])), b = q(n[i]); b.position.copy(A); b.quaternion.setFromUnitVectors(r.normalize().applyQuaternion(pq), Z.sub(A).normalize()).multiply(pq) }
      } }
  }
}
