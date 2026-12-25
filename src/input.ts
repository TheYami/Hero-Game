// คีย์บอร์ด เมาส์ และจอย รวมเป็นชุดเดียว
export type Act = 'jump' | 'roll' | 'attack' | 'use' | 'heal' | 'lock' | 'skillQ' | 'skillE' | 'skillR' | 'bomb' | 'brew' | 'stone' | 'mana'
// F โต้ตอบ · Q E R สกิลของอาวุธ · 1 ดื่มยา · 2 ระเบิด 3 ยาพลัง 4 หินกลับกองไฟ 5 ยามานา · Tab ล็อกเป้า
const KEYS: Record<string, Act> = { Space: 'jump', Enter: 'use', ShiftLeft: 'roll', ShiftRight: 'roll', KeyJ: 'attack', KeyF: 'use', Digit1: 'heal', Numpad1: 'heal', Tab: 'lock', KeyQ: 'skillQ', KeyE: 'skillE', KeyR: 'skillR', Digit2: 'bomb', Numpad2: 'bomb', Digit3: 'brew', Numpad3: 'brew', Digit4: 'stone', Numpad4: 'stone', Digit5: 'mana', Numpad5: 'mana' }
// จอย: A กระโดด B กลิ้ง X ฟัน Y โต้ตอบ LB ยา LT/RT/RB สกิล Q/E/R R3 ล็อก
const PAD: Partial<Record<number, Act>> = { 0: 'jump', 1: 'roll', 2: 'attack', 3: 'use', 4: 'heal', 6: 'skillQ', 7: 'skillE', 5: 'skillR', 11: 'lock', 14: 'bomb', 15: 'brew', 12: 'stone', 13: 'mana' }
const down = new Set<string>(), pressed = new Map<Act, number>()
// กันปุ่มค้าง: บางครั้งเบราว์เซอร์ไม่ส่ง keyup มา (โฟกัสหลุด เมนูเด้ง สลับภาษา)
// ปุ่มที่กดล่าสุดจะส่งสัญญาณซ้ำเองตลอดที่ค้างอยู่ ถ้าเงียบไปแปลว่าปล่อยแล้ว
let last = '', lastAt = 0, repeats = false, focused = false
const letGo = () => { down.clear(); pressed.clear(); last = '' }
function unstick() {
  if (focused && !document.hasFocus()) { focused = false; letGo() }
  if (repeats && last && down.has(last) && performance.now() - lastAt > 1300) { down.delete(last); last = '' }
}
let padPrev: boolean[] = [], pad = { x: 0, y: 0, cx: 0, cy: 0 }
/** การหมุนกล้องและซูมของผู้เล่น สะสมไว้ให้ลูปหลักหยิบไปใช้ */
export const look = { dx: 0, dy: 0, zoom: 0 }

/** เล่นด้วยนิ้ว (touch.ts เป็นคนเขียนค่า): ทิศของจอย และปุ่มที่กดค้าง */
export const finger = { on: false, x: 0, y: 0, held: new Set<Act>() }
/** มือถือหรือแท็บเล็ต */
export const phone = matchMedia('(pointer: coarse)').matches
/** สลับหน้าจอแบบนิ้ว ตามอุปกรณ์ที่ใช้ล่าสุด */
export function fingers(on: boolean) { if (on === finger.on) return; finger.on = on; finger.x = finger.y = 0; finger.held.clear(); document.documentElement.classList.toggle('touch', on) }
if (phone) fingers(true)
export const press = (a: Act) => { pressed.set(a, performance.now()) }

export function bindInput(canvas: HTMLCanvasElement) {
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLInputElement) { if (!/^(Key[WASD]|Space|Tab)/.test(e.code)) return; e.target.blur() } // กำลังพิมพ์ตัวเลข
    if (KEYS[e.code] || /^(Key[WASD]|Arrow)/.test(e.code)) e.preventDefault()
    if (KEYS[e.code] || /^Key[WASD]/.test(e.code)) fingers(false)
    focused = document.hasFocus(); last = e.code; lastAt = performance.now()
    if (e.repeat) { repeats = true; down.add(e.code); return }
    down.add(e.code); const a = KEYS[e.code]; if (a) pressed.set(a, performance.now())
  })
  addEventListener('keyup', e => { down.delete(e.code); if (e.code === last) last = '' })
  addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo() })
  // เมาส์: คลิกซ้ายฟันทันที · กดปุ่มขวาค้างแล้วลากหมุนกล้อง · คลิกกลางล็อกเป้า
  canvas.addEventListener('mousedown', e => {
    if (finger.on) return
    if (e.button === 0) pressed.set('attack', performance.now())
    else if (e.button === 1) { pressed.set('lock', performance.now()); e.preventDefault() }
  })
  addEventListener('contextmenu', e => e.preventDefault())
  addEventListener('mousemove', e => { if (e.buttons & 2) { look.dx += e.movementX; look.dy += e.movementY } })
  canvas.addEventListener('wheel', e => { look.zoom += Math.sign(e.deltaY); e.preventDefault() }, { passive: false })
}
export function pollPad() {
  unstick()
  const p = navigator.getGamepads?.().find(g => g?.connected && g.mapping === 'standard'); pad = { x: 0, y: 0, cx: 0, cy: 0 }
  if (!p) return
  const dz = (v: number) => Math.abs(v) < .18 ? 0 : v
  pad = { x: dz(p.axes[0]), y: dz(p.axes[1]), cx: dz(p.axes[2]), cy: dz(p.axes[3]) }
  const b = p.buttons.map(x => x.pressed); if (finger.on && (b.some(Boolean) || pad.x || pad.y || pad.cx || pad.cy)) fingers(false); b.forEach((v, i) => { const a = PAD[i]; if (a && v && !padPrev[i]) pressed.set(a, performance.now()) }); padPrev = b
}
/** ปิดระหว่างคัตซีน: ตัวเกมจะไม่เห็นปุ่มใด ๆ (บทพูดใช้ tapped แทน) */
export const gate = { open: true }
/** ปุ่มไปต่อของบทพูด: F Enter Space หรือคลิกซ้าย */
export function tapped() { let hit = false; for (const a of ['use', 'jump', 'attack'] as Act[]) { const t = pressed.get(a); if (t !== undefined) { pressed.delete(a); hit ||= performance.now() - t < 250 } } return hit }
export const flush = () => pressed.clear()
/** กดภายในช่วงเวลาที่ผ่านมาไหม (ใช้แล้วหาย) */
export function take(a: Act, ms = 180) { if (!gate.open) return false; const t = pressed.get(a); if (t === undefined) return false; pressed.delete(a); return performance.now() - t <= ms }
/** ปุ่มของการกระทำนี้ยังกดค้างอยู่ไหม */
export function held(a: Act) { if (!gate.open) return false; if (finger.held.has(a)) return true; for (const c of down) if (KEYS[c] === a) return true; return padPrev.some((v, i) => v && PAD[i] === a) }
/** กดไปแล้วภายในช่วงเวลา (ไม่ลบออก) */
export function peek(a: Act, ms = 180) { if (!gate.open) return false; const t = pressed.get(a); return t !== undefined && performance.now() - t <= ms }
export function moveVec() {
  if (!gate.open) return { x: 0, y: 0, len: 0 }
  const k = (...c: string[]) => c.some(x => down.has(x)) ? 1 : 0
  let x = k('KeyD') - k('KeyA') + pad.x + finger.x, y = k('KeyS') - k('KeyW') + pad.y + finger.y
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l }
  return { x, y, len: Math.min(1, l) }
}
/** หมุนกล้องจากลูกศรหรือก้านขวาของจอย (-1..1) */
export function camKeys() {
  const k = (c: string) => down.has(c) ? 1 : 0
  const x = k('ArrowRight') - k('ArrowLeft') + pad.cx, y = k('ArrowDown') - k('ArrowUp') + pad.cy
  return { x, y }
}
