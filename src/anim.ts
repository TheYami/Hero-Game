// ท่าทางที่ออกแบบเอง: กำหนดตำแหน่งมือ เท้า และทิศใบดาบเป็นจังหวะ แล้วคำนวณข้อศอก/เข่าให้ (IK) อบเป็นคลิปแอนิเมชัน
// แกนตัวละคร: +z = หน้า, +y = บน, มือขวา (ถือดาบ) อยู่ฝั่ง -x
import * as THREE from 'three'

type V3 = [number, number, number]
/** ท่า ณ จังหวะหนึ่ง (ช่องที่ไม่ใส่ = คงค่าเดิมจากจังหวะก่อน) */
interface Pose {
  /** สะโพก: เลื่อนจากท่ายืน และหมุน [ก้ม, หัน, เอียง] (ขาหมุนตาม ใช้หมุนตัวหรือตีลังกาได้) */
  hp: V3; hr: V3
  /** ลำตัวและหัว [ก้ม, หัน, เอียง] */
  sr: V3; hd: V3
  /** มือขวา ทิศใบดาบ มือซ้าย ทิศหน้าโล่ (อิงหน้าอก) */
  R: V3; b: V3; L: V3; n: V3
  /** จับดาบสองมือ: มือซ้ายตามด้ามดาบเอง 0..1 */
  two: number
  /** ข้อเท้าขวา/ซ้าย (อิงพื้นตอนสะโพกไม่หมุน) */
  fR: V3; fL: V3
}
type Ease = 'in' | 'out' | 'io' | 'lin'
type Key = [t: number, p: Partial<Pose>, ease?: Ease]
const EASE: Record<Ease, (k: number) => number> = { in: k => k * k * k, out: k => 1 - (1 - k) ** 3, io: k => k * k * (3 - 2 * k), lin: k => k }
const T = Math.PI * 2

const READY: Pose = { hp: [0, -.04, 0], hr: [0, 0, 0], sr: [.08, 0, 0], hd: [0, 0, 0], R: [-.42, -.12, .22], b: [-.15, .55, .8], L: [.36, -.05, .3], n: [.25, 0, 1], two: 0, fR: [-.2, .14, -.12], fL: [.18, .14, .14] }
const READY2: Pose = { ...READY, sr: [.1, .25, 0], hd: [0, -.2, 0], R: [-.2, -.08, .38], b: [-.25, .75, .6], two: 1 }

/** ท่าทั้งหมด หน่วยเวลาเป็นวินาทีจริง */
const MOVES: Record<string, { base: Pose; keys: Key[] }> = {
  // ---------- ดาบโล่ ----------
  // ตั้งโล่: กระทืบเท้าหน้า ย่อตัวหลบหลังโล่ ดาบเงื้อพร้อมสวน
  X_Guard: { base: READY, keys: [
    [0, {}],
    [.12, { hp: [0, -.12, -.03], sr: [.22, -.45, 0], hd: [.02, .4, 0], L: [.12, .06, .47], n: [.35, .05, 1], R: [-.44, .18, -.12], b: [-.25, .75, -.35], fR: [-.24, .14, -.24], fL: [.2, .14, .22] }, 'out'],
    [.3, { hp: [0, -.1, -.01] }, 'io'], [1.1, { hp: [0, -.115, -.01], sr: [.25, -.45, 0] }, 'io'], [2, { hp: [0, -.1, -.01] }, 'io'],
  ] },
  // กระแทกโล่: บิดตัวเก็บแรง → พุ่งต่ำไหล่นำหลังโล่ → เหวี่ยงโล่ฟาดออก
  X_Bash: { base: READY, keys: [
    [0, {}],
    [.1, { hp: [0, -.16, -.12], sr: [.2, .75, 0], hd: [0, -.55, 0], L: [.3, .02, .1], n: [.5, .1, .8], R: [-.4, .02, -.25], b: [-.4, .3, -.85], fR: [-.2, .14, -.26], fL: [.2, .14, .06] }, 'out'],
    [.17, { hp: [0, -.12, .1], sr: [.62, -.55, .1], hd: [-.42, .4, 0], L: [.1, .1, .5], n: [.55, .15, .8], fR: [-.16, .24, -.42], fL: [.17, .16, .36] }, 'in'],
    [.27, { fR: [-.16, .18, .3], fL: [.17, .3, -.4] }, 'io'],
    [.38, { fR: [-.16, .26, -.4], fL: [.17, .14, .34] }, 'io'],
    [.47, { hp: [0, -.06, .1], sr: [-.12, .55, 0], hd: [.05, -.35, 0], L: [.42, .22, .36], n: [.75, .5, .5], R: [-.42, -.1, .1], fR: [-.2, .14, -.3], fL: [.2, .14, .28] }, 'out'],
    [.72, { ...READY }, 'io'],
  ] },
  // กระโดดปักดาบ: ย่อเก็บแรง → ตีลังกาหน้า → แอ่นตัวค้างกลางอากาศ กลับดาบชี้ลง
  X_Leap: { base: READY, keys: [
    [0, {}],
    [.17, { hp: [0, -.19, -.04], sr: [.65, .2, 0], hd: [-.35, 0, 0], R: [-.42, -.12, -.25], b: [-.3, -.1, -.95], L: [.42, -.12, -.2], n: [.8, 0, .4], fR: [-.2, .14, -.1], fL: [.2, .14, .1] }, 'out'],
    [.25, { hp: [0, .06, .05], sr: [-.15, 0, 0], hd: [-.2, 0, 0], R: [-.34, .38, .3], b: [-.2, .9, .2], L: [.34, .3, .32], fR: [-.14, .02, -.12], fL: [.16, .16, .22] }, 'out'],
    [.36, { hr: [1.5, 0, 0], sr: [.65, 0, 0], hd: [.3, 0, 0], R: [-.3, -.02, .4], b: [-.6, .5, .6], L: [.28, -.04, .42], fR: [-.15, .32, .18], fL: [.15, .32, .2] }, 'lin'],
    [.55, { hr: [T, 0, 0] }, 'out'],
    [.66, { hr: [T - .3, 0, 0], sr: [-.5, 0, 0], hd: [.3, 0, 0], R: [-.09, .34, .44], b: [0, -1, .18], two: 1, fR: [-.17, .2, -.3], fL: [.17, .28, -.14] }, 'io'],
    [.76, { hr: [T - .38, 0, 0], sr: [-.6, 0, 0], R: [-.07, .4, .42] }, 'io'],
    [.95, { hr: [T + .2, 0, 0], sr: [.45, 0, 0], hd: [.1, 0, 0], R: [-.07, .02, .45], b: [0, -1, .02], fR: [-.2, .2, -.22], fL: [.2, .16, .16] }, 'in'],
  ] },
  // ปักลงพื้น: คุกเข่าทิ้งน้ำหนักลงดาบ ค้าง แล้วกระชากขึ้น
  X_Plant: { base: { ...READY, two: 1 }, keys: [
    [0, { hp: [0, -.2, .02], hr: [0, 0, 0], sr: [.75, 0, 0], hd: [.15, 0, 0], R: [-.07, -.06, .46], b: [0, -1, -.3], fR: [-.2, .14, -.26], fL: [.21, .14, .2] }],
    [.07, { hp: [0, -.23, .02], sr: [.88, 0, 0], hd: [.25, 0, 0] }, 'out'],
    [.4, { hp: [0, -.21, .02], sr: [.8, 0, 0], hd: [-.1, 0, 0] }, 'io'],
    [.52, { hp: [0, -.02, -.05], sr: [-.15, -.4, 0], hd: [-.1, .3, 0], R: [-.45, .24, .22], b: [-.5, .75, .4], two: 0, L: [.4, 0, .2], n: [.6, 0, .8] }, 'out'],
    [.8, { ...READY }, 'io'],
  ] },
  // ---------- ดาบสองมือ ----------
  // หมุนดาบ: บิดตัวเก็บแรงสุด → หมุนสองรอบแขนเหยียด รอบสองย่อต่ำลง → ลากดาบเบรก
  X_Spin: { base: READY2, keys: [
    [0, {}],
    [.2, { hp: [0, -.14, 0], hr: [0, -.9, 0], sr: [.25, -.65, 0], hd: [0, 1.1, 0], R: [-.42, -.05, .05], b: [-.75, -.1, -.65] }, 'out'],
    [.3, { hr: [0, .2, 0], sr: [.22, -.35, 0], hd: [0, .3, 0], R: [-.36, .02, .32], b: [-1, .02, .1], fR: [-.24, .14, -.16], fL: [.24, .14, .16] }, 'in'],
    [.55, { hr: [0, T, 0], hp: [0, -.16, 0], b: [-1, .1, .25] }, 'lin'],
    [.82, { hr: [0, T * 2, 0], hp: [0, -.2, 0], b: [-1, -.1, .2] }, 'lin'],
    [.98, { hr: [0, T * 2 + .75, 0], sr: [.3, .5, 0], hd: [0, -.7, 0], R: [.05, -.08, .44], b: [.75, -.25, .5], hp: [0, -.17, 0] }, 'out'],
    [1.25, { ...READY2, hr: [0, T * 2, 0] }, 'io'],
  ] },
  // ฟันหนัก: ลากดาบไปหลังสุดตัว (ค้างระหว่างชาร์จ) → กระโจนเหวี่ยงข้ามหัวจมพื้น → งัดขึ้น
  X_Heavy: { base: READY2, keys: [
    [0, {}],
    [.36, { hp: [0, -.17, -.14], hr: [0, -.35, 0], sr: [-.1, -.8, .12], hd: [.05, 1.05, 0], R: [-.44, .1, -.05], b: [-.25, -.05, -1], fR: [-.26, .14, -.28], fL: [.2, .14, .26] }, 'out'],
    [.4, { hp: [0, -.18, -.15] }, 'lin'],
    [.48, { hp: [0, .12, .06], hr: [0, 0, 0], sr: [-.3, -.2, 0], hd: [.15, .15, 0], R: [-.16, .4, .4], b: [-.12, .9, -.25], fR: [-.2, .2, -.3], fL: [.2, .32, .2] }, 'in'],
    [.57, { hp: [0, -.21, .12], sr: [.85, .1, 0], hd: [-.35, 0, 0], R: [-.08, -.1, .47], b: [0, -.12, 1], fR: [-.24, .14, -.3], fL: [.22, .14, .32] }, 'in'],
    [.62, { hp: [0, -.23, .12], sr: [.92, .1, 0], b: [0, -.2, 1] }, 'out'],
    [.85, {}, 'lin'],
    [1.15, { ...READY2 }, 'io'],
  ] },
  // แทงพุ่ง: ดึงดาบเก็บข้างเอว หมอบต่ำ → ทะยานเหยียดสุดตัว → ไถลเบรก สะบัดดาบ
  X_Thrust: { base: READY2, keys: [
    [0, {}],
    [.15, { hp: [0, -.19, -.16], hr: [0, -.5, 0], sr: [.35, -.6, 0], hd: [-.2, 1, 0], R: [-.4, -.05, -.12], b: [.5, .02, .85], fR: [-.24, .14, -.3], fL: [.2, .14, .24] }, 'out'],
    [.21, { hp: [0, -.1, .2], hr: [0, 0, 0], sr: [1.0, .3, 0], hd: [-.8, -.25, 0], R: [-.08, .32, .5], b: [.12, .98, .5], fR: [-.15, .3, -.5], fL: [.16, .24, -.2] }, 'in'],
    [.46, { hp: [0, -.08, .2], fR: [-.15, .34, -.5], fL: [.16, .3, -.34] }, 'lin'],
    [.56, { hp: [0, -.2, .02], sr: [.35, .2, 0], hd: [-.2, -.1, 0], R: [-.1, .06, .48], b: [.05, .25, 1], fR: [-.22, .14, -.34], fL: [.2, .14, .34] }, 'out'],
    [.72, { sr: [.1, -.5, 0], hd: [0, .5, 0], R: [-.42, -.08, .25], b: [-.8, -.3, .5] }, 'out'],
    [.95, { ...READY2 }, 'io'],
  ] },
  // ---------- ดาบรุ่งอรุณ ----------
  // กวาดขวาไปซ้าย
  X_Cut1: { base: READY2, keys: [
    [0, {}],
    [.1, { hp: [0, -.14, -.08], hr: [0, -.3, 0], sr: [.12, -.8, .06], hd: [0, .9, 0], R: [-.46, .12, -.02], b: [-.7, .3, -.75], fR: [-.24, .14, -.24], fL: [.2, .14, .16] }, 'out'],
    [.19, { hp: [0, -.15, .12], hr: [0, .15, 0], sr: [.25, .3, -.04], hd: [0, -.3, 0], R: [-.04, -.02, .47], b: [.05, .04, 1], fL: [.18, .14, .34], fR: [-.22, .16, -.32] }, 'in'],
    [.27, { sr: [.22, .85, -.08], hd: [0, -.75, 0], R: [.24, -.02, .36], b: [1, .14, .1] }, 'out'],
    [.42, { sr: [.2, .9, -.08] }, 'lin'], [.62, { ...READY2 }, 'io'],
  ] },
  // ตวัดกลับซ้ายไปขวา
  X_Cut2: { base: READY2, keys: [
    [0, { hp: [0, -.14, .1], hr: [0, .15, 0], sr: [.2, .9, -.08], hd: [0, -.8, 0], R: [.24, -.02, .36], b: [1, .14, .1], fL: [.18, .14, .34], fR: [-.22, .16, -.32] }],
    [.08, { sr: [.15, 1.05, -.08], b: [.85, .35, -.45] }, 'out'],
    [.17, { hp: [0, -.12, .16], hr: [0, -.1, 0], sr: [.16, 0, .04], hd: [0, 0, 0], R: [-.14, .06, .48], b: [-.05, .08, 1], fR: [-.2, .14, .12] }, 'in'],
    [.25, { sr: [.06, -.85, .1], hd: [0, .75, 0], R: [-.46, .14, .2], b: [-1, .3, .1] }, 'out'],
    [.42, { sr: [.04, -.9, .1] }, 'lin'], [.62, { ...READY2 }, 'io'],
  ] },
  // ชูดาบเรียกดาบแสง แล้วสั่งพุ่ง
  X_Call: { base: READY2, keys: [
    [0, {}],
    [.12, { hp: [0, -.18, 0], sr: [.4, 0, 0], hd: [-.2, 0, 0], R: [-.12, -.2, .4], b: [0, .1, 1] }, 'out'],
    [.26, { hp: [0, .03, 0], sr: [-.22, 0, 0], hd: [-.35, 0, 0], R: [-.16, .56, .16], b: [0, 1, .02], two: 0, L: [.52, .1, .1], n: [.8, 0, .4], fR: [-.22, .14, -.12], fL: [.22, .14, .12] }, 'out'],
    [.42, { R: [-.16, .58, .14] }, 'lin'],
    [.52, { hp: [0, -.14, .1], sr: [.3, .35, 0], hd: [-.2, -.3, 0], R: [-.12, .16, .5], b: [0, .02, 1], L: [.46, -.1, -.2], fL: [.2, .14, .32], fR: [-.22, .16, -.3] }, 'in'],
    [.7, {}, 'lin'], [.95, { ...READY2 }, 'io'],
  ] },
  // ทะยานขึ้นฟ้า ชูดาบค้าง แล้วดิ่งปักลงพร้อมดาบยักษ์
  X_Judge: { base: READY2, keys: [
    [0, {}],
    [.14, { hp: [0, -.24, 0], sr: [.6, 0, 0], hd: [-.4, 0, 0], R: [-.3, -.2, -.1], b: [-.2, -.2, -1], fR: [-.2, .14, -.12], fL: [.2, .14, .12] }, 'out'],
    [.3, { hp: [0, .06, 0], hr: [0, T * .5, 0], sr: [-.2, 0, 0], hd: [-.3, 0, 0], R: [-.12, .56, .16], b: [0, 1, 0], fR: [-.12, .04, -.14], fL: [.13, .24, .16] }, 'out'],
    [.55, { hr: [0, T, 0], hd: [-.5, 0, 0], sr: [-.32, 0, 0], R: [-.1, .6, .1], two: 1 }, 'out'],
    [.95, { sr: [-.42, 0, 0], b: [0, .95, -.35], R: [-.1, .58, .06], fR: [-.14, .22, -.3], fL: [.15, .32, -.06] }, 'io'],
    [1.12, { sr: [-.2, 0, 0], hd: [.2, 0, 0], R: [-.08, .4, .42], b: [0, -.6, .8] }, 'in'],
    [1.35, { sr: [.5, 0, 0], hd: [.1, 0, 0], R: [-.07, .02, .45], b: [0, -1, .02], fR: [-.2, .2, -.22], fL: [.2, .16, .16] }, 'in'],
  ] },
  // ---------- ดื่มยา ----------
  // ควักขวดจากเอว → ดึงจุก → แหงนหน้ากระดก (คอขยับสองอึก) → ปาดปาก กำหมัดฮึดสู้
  X_Drink: { base: READY, keys: [
    [0, { b: [0, 1, .2] }],
    [.16, { hp: [0, -.08, 0], sr: [.25, .35, 0], hd: [.3, .1, 0], R: [-.3, -.3, .14], b: [-.2, 1, .1], L: [.36, -.12, .22] }, 'out'],
    [.34, { hp: [0, -.03, 0], sr: [.05, 0, 0], hd: [.1, 0, 0], R: [-.16, .16, .46], b: [-.1, 1, .1] }, 'io'],
    [.48, { hp: [0, 0, -.03], sr: [-.28, 0, 0], hd: [-.42, 0, 0], R: [-.13, .4, .47], b: [0, -.35, -.95] }, 'io'],
    [.58, { hd: [-.5, 0, 0], R: [-.13, .42, .46] }, 'io'], [.66, { hd: [-.42, 0, 0] }, 'io'], [.76, { hd: [-.52, 0, 0], b: [0, -.5, -.85] }, 'io'],
    [.9, { sr: [.12, .3, 0], hd: [.12, 0, 0], R: [-.44, .02, .3], b: [-.6, .7, .2], hp: [0, -.08, 0] }, 'out'],
    [1.05, { sr: [-.12, 0, 0], hd: [-.12, 0, 0], R: [-.4, .24, .24], L: [.42, .1, .2], b: [-.3, 1, .1], hp: [0, .01, 0] }, 'out'],
    [1.3, { ...READY }, 'io'],
  ] },
}
export const MOVE_NAMES = Object.keys(MOVES)

const Y = new THREE.Vector3(0, 1, 0), v = (a: V3) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion()
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
/** หมุนทิศจาก a ไป b ตามส่วนโค้ง */
const arc = (a: V3, b: V3, k: number): V3 => { const p = v(a).normalize(), q = Q().slerp(Q().setFromUnitVectors(p, v(b).normalize()), k); return p.applyQuaternion(q).toArray() as V3 }

/** อบท่าทั้งหมดจากโครงกระดูกในท่าตั้งต้น */
export function bakeMoves(model: THREE.Object3D) {
  const B = (n: string) => model.getObjectByName(n)!, rest = (n: string) => B(n).quaternion.clone()
  const names = ['hips', 'spine', 'chest', 'head', 'upperarmr', 'lowerarmr', 'wristr', 'upperarml', 'lowerarml', 'wristl', 'upperlegr', 'lowerlegr', 'footr', 'upperlegl', 'lowerlegl', 'footl']
  const R0 = Object.fromEntries(names.map(n => [n, rest(n)])), hip0 = B('hips').position.clone()
  const blade = Y.clone().applyQuaternion(rest('handr').multiply(rest('handslotr'))), face = new THREE.Vector3(0, 0, 1).applyQuaternion(rest('handl').multiply(rest('handslotl')))
  const swing = (cur: THREE.Quaternion, axis: THREE.Vector3, dir: THREE.Vector3) => Q().setFromUnitVectors(axis.clone().applyQuaternion(cur).normalize(), dir.clone().normalize()).multiply(cur)
  /** แขนขาสองท่อน: คืนค่าการหมุนของท่อนบน/ล่างในพิกัดของแม่ */
  const limb = (up: string, low: string, target: THREE.Vector3, pole: THREE.Vector3) => {
    const o = B(up).position, a = B(low).position.length(), child = B(low).children.find(c => (c as THREE.Bone).isBone)!, b = child.position.length(), d = target.clone().sub(o), L = THREE.MathUtils.clamp(d.length(), .06, (a + b) * .998); d.normalize()
    const ca = (a * a + L * L - b * b) / (2 * a * L), h = a * Math.sqrt(Math.max(0, 1 - ca * ca)), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), elbow = d.clone().multiplyScalar(a * ca).addScaledVector(side, h)
    const qu = swing(R0[up], Y, elbow), ql = swing(qu.clone().multiply(R0[low]), Y, d.clone().multiplyScalar(L).sub(elbow)); return [qu, ql] as const
  }
  const eul = (r: V3) => Q().setFromEuler(new THREE.Euler(...r, 'YXZ'))
  const solve = (p: Pose) => {
    const o: Record<string, THREE.Quaternion> = {}, hr = eul(p.hr)
    o.hips = hr.clone().multiply(R0.hips); const half = eul(lerp3([0, 0, 0], p.sr, .5)); o.spine = half.clone(); o.chest = half; o.head = eul(p.hd)
    const [ru, rl] = limb('upperarmr', 'lowerarmr', v(p.R), new THREE.Vector3(-.7, -.6, -.35)); o.upperarmr = ru; o.lowerarmr = ru.clone().invert().multiply(rl)
    const wr = swing(rl.clone().multiply(R0.wristr), blade, v(p.b)); o.wristr = rl.clone().invert().multiply(wr)
    const lt = v(p.L).lerp(v(p.R).addScaledVector(v(p.b).normalize(), -.15).add(new THREE.Vector3(.07, 0, 0)), p.two)
    const [lu, ll] = limb('upperarml', 'lowerarml', lt, new THREE.Vector3(.7, -.6, -.35)); o.upperarml = lu; o.lowerarml = lu.clone().invert().multiply(ll)
    const flat = ll.clone().multiply(R0.wristl), wl = flat.clone().slerp(swing(flat, face, v(p.n)), 1 - p.two); o.wristl = ll.clone().invert().multiply(wl)
    const hp = v(p.hp).add(hip0)
    for (const [s, f] of [['r', p.fR], ['l', p.fL]] as const) {
      const [u, l] = limb('upperleg' + s, 'lowerleg' + s, v(f).sub(hp), new THREE.Vector3(0, .1, 1)); o['upperleg' + s] = u; o['lowerleg' + s] = u.clone().invert().multiply(l)
      o['foot' + s] = l.clone().invert().multiply(R0['upperleg' + s].clone().multiply(R0['lowerleg' + s]).multiply(R0['foot' + s]))
    }
    return { o, hp }
  }
  return Object.entries(MOVES).map(([name, mv]) => {
    let cur = mv.base; const full = mv.keys.map(([t, p, e]) => { cur = { ...cur, ...p }; return { t, p: cur, e: e ?? 'io' } }), dur = full[full.length - 1].t, n = Math.ceil(dur * 60), times: number[] = [], q: Record<string, number[]> = Object.fromEntries(names.map(k => [k, []])), hp: number[] = [], last: Record<string, THREE.Quaternion> = {}
    for (let i = 0; i <= n; i++) {
      const t = i / n * dur; let j = 1; while (j < full.length - 1 && t > full[j].t) j++
      const A = full[j - 1], C = full[j], k = EASE[C.e](THREE.MathUtils.clamp((t - A.t) / (C.t - A.t), 0, 1)), a = A.p, c = C.p, L = (x: 'hp' | 'hr' | 'sr' | 'hd' | 'R' | 'L' | 'fR' | 'fL') => lerp3(a[x], c[x], k)
      const s = solve({ hp: L('hp'), hr: L('hr'), sr: L('sr'), hd: L('hd'), R: L('R'), L: L('L'), fR: L('fR'), fL: L('fL'), b: arc(a.b, c.b, k), n: arc(a.n, c.n, k), two: a.two + (c.two - a.two) * k })
      times.push(t); hp.push(...s.hp.toArray())
      for (const b of names) { const x = s.o[b].normalize(); if (last[b] && last[b].dot(x) < 0) x.set(-x.x, -x.y, -x.z, -x.w); last[b] = x; q[b].push(x.x, x.y, x.z, x.w) }
    }
    return new THREE.AnimationClip(name, dur, [new THREE.VectorKeyframeTrack('hips.position', times, hp), ...names.map(b => new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, q[b]))])
  })
}
