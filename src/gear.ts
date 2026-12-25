// ของสวมใส่: อาวุธ หมวก เกราะ ผ้าคลุม ค่าพลังของแต่ละชิ้น และกระเป๋า
import { OUTFITS, ROYAL, type Outfit, type OutfitId } from './outfit.ts'
import { DAWNBLADE, WEAPONS, type Weapon, type WeaponId } from './weapons.ts'

export type Slot = 'weapon' | 'helm' | 'armor' | 'cape' | 'charm'
export type Piece = Exclude<Slot, 'weapon' | 'charm'>
export const SLOTS: { key: Slot; name: string; /** ถอดเปล่าได้ */ bare: boolean }[] = [{ key: 'weapon', name: 'อาวุธ', bare: false }, { key: 'helm', name: 'หมวก', bare: true }, { key: 'armor', name: 'เกราะ', bare: false }, { key: 'cape', name: 'ผ้าคลุม', bare: true }, { key: 'charm', name: 'เครื่องราง', bare: true }]
/** ค่าที่ของให้ · def atk mag cool find เป็นสัดส่วน (.05 = 5 แต้มบนหน้าจอ) */
export interface Bonus { def?: number; hp?: number; st?: number; atk?: number; mag?: number; cool?: number; heal?: number; find?: number; /** ขวดยาที่ซื้อเพิ่ม */ flask?: number; /** ของเครื่องราง: สตามินาฟื้นไว กลิ้งอมตะนานขึ้น (วิ) soul เลือดฟื้นต่อวิ รอดตายกี่ครั้งต่อการพัก */ regen?: number; dodge?: number; soul?: number; mend?: number; last?: number }
const pts = (v: number) => `+${Math.round(v * 100)}`, num = (v: number) => `+${v}`
export const BONUS: { key: keyof Bonus; name: string; fmt: (v: number) => string }[] = [
  { key: 'def', name: 'ป้องกัน', fmt: pts }, { key: 'hp', name: 'เลือด', fmt: num }, { key: 'st', name: 'สตามินา', fmt: num }, { key: 'atk', name: 'พลังโจมตี', fmt: pts },
  { key: 'mag', name: 'พลังโจมตีเวทย์', fmt: pts }, { key: 'cool', name: 'ความไวสกิล', fmt: pts }, { key: 'heal', name: 'ยาฟื้น', fmt: num }, { key: 'find', name: 'โบนัส EXP', fmt: pts },
  { key: 'regen', name: 'สตามินาฟื้นไว', fmt: pts }, { key: 'dodge', name: 'ระยะหลบตอนกลิ้ง', fmt: pts }, { key: 'soul', name: 'โบนัส soul', fmt: pts }, { key: 'mend', name: 'เลือดฟื้นต่อวิ', fmt: num }, { key: 'last', name: 'รอดตายต่อการพัก', fmt: v => `${v} ครั้ง` },
]
/** ชุดและอาวุธทั้งหมด รวมของในบทเปิดเรื่องที่ใส่เองได้เฉพาะห้องทดสอบ */
export type SetId = OutfitId | 'royal'
export type ArmId = WeaponId | 'dawnblade'
export const WARDROBE: Record<SetId, Outfit> = { ...OUTFITS, royal: ROYAL }, ARMORY: Record<ArmId, Weapon> = { ...WEAPONS, dawnblade: { ...DAWNBLADE, rare: true } }
/** ค่าพลังรายชิ้นของแต่ละชุด */
const SETS: Record<SetId, Record<Piece, Bonus>> = {
  wanderer: { helm: { def: .02 }, armor: { def: .05, st: 5 }, cape: { st: 5 } },
  shadow: { helm: { def: .02, atk: .05 }, armor: { def: .05, atk: .08 }, cape: { st: 20, cool: .04 } },
  holy: { helm: { def: .04, hp: 10 }, armor: { def: .12, hp: 20 }, cape: { heal: 12, hp: 5 } },
  ember: { helm: { def: .03, mag: .06 }, armor: { def: .08, mag: .1 }, cape: { find: .2 } },
  mist: { helm: { atk: .04, find: .05 }, armor: { def: .09, st: 15 }, cape: { cool: .06, st: 10 } },
  slime: { helm: { def: .02, hp: 8 }, armor: { def: .06, hp: 18 }, cape: { st: 12, heal: 5 } },
  tide: { helm: { def: .03, atk: .04 }, armor: { def: .1, hp: 12, atk: .06 }, cape: { cool: .08, st: 8 } },
  royal: { helm: { def: .06, hp: 20 }, armor: { def: .16, hp: 40 }, cape: { st: 20, cool: .06 } },
}
/** ตีบวกได้สูงสุด และค่าที่เพิ่มต่อหนึ่งขั้นของแต่ละช่อง */
export const PLUS_MAX = 3, PLUS: Record<Slot, Bonus> = { weapon: { atk: .12, mag: .12 }, helm: { def: .01, hp: 4 }, armor: { def: .02, hp: 6 }, cape: { st: 5, hp: 4 }, charm: {} }
/** ผลเมื่อสวมหมวก เกราะ ผ้าคลุมครบชุด · v = [ค่าปกติ, ค่าเมื่อถืออาวุธคู่ชุด] ตัวผลอยู่ใน player.ts */
export interface SetFx { name: string; arm: ArmId; v: [number, number]; text: (v: number) => string; bonus?: (v: number) => Bonus }
export const SET_FX: Record<SetId, SetFx> = {
  wanderer: { name: 'เถ้าไม่มอด', arm: 'swordShield', v: [25, 45], text: v => `เลือดเหลือไม่ถึงหนึ่งในสาม พลังโจมตี +${v}` },
  shadow: { name: 'เงาสังหาร', arm: 'greatsword', v: [60, 100], text: v => `กลิ้งแล้วฟันครั้งแรก พลังโจมตี +${v}` },
  holy: { name: 'แสงคุ้มครอง', arm: 'swordShield', v: [25, 15], text: v => `แสงกันดาเมจให้ 1 ครั้ง ทุก ${v} วิ` },
  ember: { name: 'ไฟลาม', arm: 'emberStaff', v: [45, 80], text: v => `โจมตีโดนครบ 5 ครั้ง ไฟระเบิดรอบเป้า ดาเมจ ${v}` },
  mist: { name: 'ร่างหมอก', arm: 'moonScythe', v: [30, 50], text: v => `กลิ้งแล้วทิ้งร่างหมอกที่ระเบิด ดาเมจ ${v}` },
  slime: { name: 'เมือกสะท้อน', arm: 'slimeHammer', v: [50, 90], text: v => `โดนตีแล้วเมือกระเบิดรอบตัว ดาเมจ ${v} เดินบนเมือกไม่ช้า` },
  tide: { name: 'คลื่นไร้เงา', arm: 'harpoon', v: [35, 60], text: v => `ใช้สกิลแล้วคลื่นซัดรอบตัว ดาเมจ ${v}` },
  royal: { name: 'องครักษ์รุ่งอรุณ', arm: 'dawnblade', v: [20, 35], text: v => `พลังโจมตีและพลังโจมตีเวทย์ +${v}`, bonus: v => ({ atk: v / 100, mag: v / 100 }) },
}
/** เครื่องราง: สวมได้หนึ่งชิ้น เปิดให้ใช้เมื่อถึงเมืองท่า (save.charms) */
export type CharmId = 'dew' | 'fang' | 'eye' | 'bell' | 'heart' | 'feather'
export const CHARMS: Record<CharmId, { name: string; accent: number; bonus: Bonus }> = {
  dew: { name: 'หยดน้ำค้างป่า', accent: 0x7af0c0, bonus: { regen: .3 } }, fang: { name: 'เขี้ยวปีศาจ', accent: 0xff6a5a, bonus: { atk: .12 } }, eye: { name: 'ตาหมอก', accent: 0x9ab4ff, bonus: { dodge: .08 } },
  bell: { name: 'กระดิ่งวิญญาณ', accent: 0xffd36a, bonus: { soul: .3 } }, heart: { name: 'หัวใจถ่าน', accent: 0xff8a3a, bonus: { mend: 1 } }, feather: { name: 'ขนนกรุ่งอรุณ', accent: 0xfff0c0, bonus: { last: 1 } },
}
export interface Item { id: string; slot: Slot; name: string; accent: number; set?: SetId; weapon?: Weapon; bonus: Bonus }
export const ITEMS: Record<string, Item> = {}
for (const w of Object.values(ARMORY)) ITEMS[w.id] = { id: w.id, slot: 'weapon', name: w.name, accent: w.id === 'swordShield' ? 0xffa860 : w.id === 'slimeWhip' ? 0xff7ac8 : w.id === 'moonScythe' ? 0x8ad4ff : w.id === 'slimeHammer' ? 0x8ae85a : w.id === 'harpoon' ? 0x5ae0d0 : w.id === 'emberStaff' ? 0xff9a4a : w.id === 'dawnblade' ? 0xffc65a : 0xb8c8e8, weapon: w, bonus: {} }
for (const o of Object.values(WARDROBE)) for (const s of SLOTS) if (s.key !== 'weapon' && s.key !== 'charm') ITEMS[`${o.id}.${s.key}`] = { id: `${o.id}.${s.key}`, slot: s.key, name: s.name + o.name, accent: o.accent, set: o.id, bonus: SETS[o.id][s.key] }
for (const [k, c] of Object.entries(CHARMS)) ITEMS[`charm.${k}`] = { id: `charm.${k}`, slot: 'charm', name: c.name, accent: c.accent, bonus: c.bonus }
/** ของแต่ละอันในกระเป๋ามีรหัสของตัวเอง: 'mist.helm' อันแรก 'mist.helm#2' อันที่สอง ตีบวกแยกกัน */
export const kindOf = (id: string) => id.split('#')[0], itemOf = (id: string) => ITEMS[kindOf(id)]

export const BAG = 24
type Worn = Record<Slot, string | null>
/** ที่อยู่ของชิ้นหนึ่ง: ช่องสวมใส่หรือช่องกระเป๋า */
export type Place = { slot: Slot } | { cell: number }
export class Inventory {
  worn: Worn = { weapon: 'swordShield', helm: null, armor: 'wanderer.armor', cape: null, charm: null }; bag: (string | null)[] = Array(BAG).fill(null)
  onChange: () => void = () => {}
  /** ขวดยาที่ซื้อเพิ่มจากร้าน */ flask = 0
  /** own = รหัสของทุกอันที่มี, plus = ขั้นตีบวกรายอัน, charms = เปิดช่องเครื่องรางแล้ว */
  constructor(readonly own: Set<string>, readonly plus: Record<string, number> = {}, public charms = false) {}
  /** มีของชนิดนี้อย่างน้อยหนึ่งอัน */
  has(kind: string) { return [...this.own].some(id => kindOf(id) === kind) }
  /** ได้ของเพิ่มหนึ่งอัน คืนรหัสของอันนั้น */
  add(kind: string) { let id = kind; for (let n = 2; this.own.has(id); n++) id = `${kind}#${n}`; this.own.add(id); delete this.plus[id]; this.sync(); return id }
  /** เอาของในกระเป๋าออกหนึ่งอัน (ของที่สวมอยู่เอาออกไม่ได้) */
  drop(id: string) { if (!this.bag.includes(id)) return false; this.own.delete(id); delete this.plus[id]; this.sync(); return true }
  get slots() { return SLOTS.filter(s => s.key !== 'charm' || this.charms) }
  /** ชุดนี้สวมอยู่กี่ชิ้น */
  worns(set: SetId) { return (['helm', 'armor', 'cape'] as const).filter(k => this.worn[k] && itemOf(this.worn[k]!).set === set).length }
  /** ผลครบชุดที่ทำงานอยู่ · lv 1 = ถืออาวุธคู่ชุดด้วย */
  get perk(): { id: SetId; lv: 0 | 1 } | null { const id = this.worn.armor && itemOf(this.worn.armor).set; return id && this.worns(id) === 3 ? { id, lv: kindOf(this.worn.weapon!) === SET_FX[id].arm ? 1 : 0 } : null }
  /** ค่าของชิ้นนี้รวมที่ตีบวกแล้ว (n = ดูล่วงหน้าที่ขั้นอื่น) */
  bonusOf(id: string, n = this.plus[id] ?? 0): Bonus { const b: Bonus = { ...itemOf(id).bonus }; for (const [k, v] of Object.entries(PLUS[itemOf(id).slot])) if (n) b[k as keyof Bonus] = (b[k as keyof Bonus] ?? 0) + v * n; return b }
  nameOf(id: string) { return itemOf(id).name + (this.plus[id] ? ` +${this.plus[id]}` : '') }
  /** ใส่ของตามเซฟ แล้วเอาของที่มีแต่ไม่ได้สวมลงกระเป๋า */
  load(worn?: Partial<Worn>, bag?: (string | null)[]) {
    for (const s of SLOTS) { const id = worn?.[s.key]; if (id === null ? s.bare : id !== undefined && this.own.has(id) && itemOf(id)?.slot === s.key) this.worn[s.key] = id as string | null }
    this.bag = Array.from({ length: BAG }, (_, i) => bag?.[i] ?? null); this.sync()
  }
  sync() {
    const have = [...this.own].filter(id => itemOf(id) && (this.charms || itemOf(id).slot !== 'charm')), seen = new Set(Object.values(this.worn).filter(Boolean) as string[])
    this.bag = this.bag.map(id => { if (!id || !have.includes(id) || seen.has(id)) return null; seen.add(id); return id })
    for (const id of have) if (!seen.has(id)) this.stow(id)
    while (this.bag.length > BAG && !this.bag[this.bag.length - 1]) this.bag.pop() // ช่องที่งอกเกินมาตอนของล้น
  }
  private stow(id: string) { const i = this.bag.indexOf(null); if (i >= 0) this.bag[i] = id; else this.bag.push(id) }
  at(p: Place) { return 'slot' in p ? this.worn[p.slot] : this.bag[p.cell] ?? null }
  /** ลากจากที่หนึ่งไปอีกที่ คืน false ถ้าวางไม่ได้ */
  move(from: Place, to: Place): boolean {
    const id = this.at(from), other = this.at(to); if (!id) return false; const it = itemOf(id)
    if ('slot' in to) { if (!('cell' in from) || it.slot !== to.slot) return false; this.worn[to.slot] = id; this.bag[from.cell] = other }
    else if ('cell' in from) { if (from.cell === to.cell) return false; this.bag[to.cell] = id; this.bag[from.cell] = other; this.onChange(); return true }
    else if (other && itemOf(other).slot === from.slot) { this.worn[from.slot] = other; this.bag[to.cell] = id }
    else { if (!SLOTS.find(s => s.key === from.slot)!.bare) return false; this.worn[from.slot] = null; if (other) this.stow(id); else this.bag[to.cell] = id }
    this.onChange(); return true
  }
  /** สวมจากกระเป๋า หรือถอดเก็บ ด้วยการดับเบิลคลิก */
  quick(p: Place) { const id = this.at(p); if (!id) return false; return 'cell' in p ? this.move(p, { slot: itemOf(id).slot }) : this.move(p, { cell: Math.max(0, this.bag.indexOf(null)) }) }
  wearAll(set: SetId, weapon: ArmId) { this.worn = { weapon, helm: `${set}.helm`, armor: `${set}.armor`, cape: `${set}.cape`, charm: null }; this.sync(); this.onChange() }
  /** ค่ารวมจากของที่สวมอยู่ */
  bonus(): Bonus {
    const b: Bonus = { flask: this.flask }, add = (x: Bonus) => { for (const [k, v] of Object.entries(x)) b[k as keyof Bonus] = (b[k as keyof Bonus] ?? 0) + v }, p = this.perk
    for (const id of Object.values(this.worn)) if (id) add(this.bonusOf(id)); const f = p && SET_FX[p.id]; if (f?.bonus) add(f.bonus(f.v[p!.lv])); return b
  }
  get weapon() { return ARMORY[kindOf(this.worn.weapon!) as ArmId] }
  look(s: Piece) { const id = this.worn[s]; return id ? WARDROBE[itemOf(id).set!] : null }
}
