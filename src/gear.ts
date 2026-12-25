// ของสวมใส่: อาวุธ หมวก เกราะ ผ้าคลุม ค่าพลังของแต่ละชิ้น และกระเป๋า
import { OUTFITS, ROYAL, type Outfit, type OutfitId } from './outfit.ts'
import { DAWNBLADE, WEAPONS, type Weapon, type WeaponId } from './weapons.ts'

export type Slot = 'weapon' | 'helm' | 'armor' | 'cape'
export type Piece = Exclude<Slot, 'weapon'>
export const SLOTS: { key: Slot; name: string; /** ถอดเปล่าได้ */ bare: boolean }[] = [{ key: 'weapon', name: 'อาวุธ', bare: false }, { key: 'helm', name: 'หมวก', bare: true }, { key: 'armor', name: 'เกราะ', bare: false }, { key: 'cape', name: 'ผ้าคลุม', bare: true }]
/** ค่าที่ของให้ · def atk skill cool find เป็นสัดส่วน (.05 = 5 แต้มบนหน้าจอ) */
export interface Bonus { def?: number; hp?: number; st?: number; atk?: number; skill?: number; cool?: number; heal?: number; find?: number; /** ขวดยาที่ซื้อเพิ่ม */ flask?: number }
const pts = (v: number) => `+${Math.round(v * 100)}`, num = (v: number) => `+${v}`
export const BONUS: { key: keyof Bonus; name: string; fmt: (v: number) => string }[] = [
  { key: 'def', name: 'ป้องกัน', fmt: pts }, { key: 'hp', name: 'เลือด', fmt: num }, { key: 'st', name: 'สตามินา', fmt: num }, { key: 'atk', name: 'พลังโจมตี', fmt: pts },
  { key: 'skill', name: 'พลังสกิล', fmt: pts }, { key: 'cool', name: 'ความไวสกิล', fmt: pts }, { key: 'heal', name: 'ยาฟื้น', fmt: num }, { key: 'find', name: 'โบนัส EXP', fmt: pts },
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
  ember: { helm: { def: .03, skill: .06 }, armor: { def: .08, skill: .1 }, cape: { find: .2 } },
  mist: { helm: { atk: .04, find: .05 }, armor: { def: .09, st: 15 }, cape: { cool: .06, st: 10 } },
  royal: { helm: { def: .06, hp: 20 }, armor: { def: .16, hp: 40 }, cape: { st: 20, cool: .06 } },
}
/** ตีบวกได้สูงสุด และค่าที่เพิ่มต่อหนึ่งขั้นของแต่ละช่อง */
export const PLUS_MAX = 3, PLUS: Record<Slot, Bonus> = { weapon: { atk: .12, skill: .12 }, helm: { def: .01, hp: 4 }, armor: { def: .02, hp: 6 }, cape: { st: 5, hp: 4 } }
export interface Item { id: string; slot: Slot; name: string; accent: number; set?: SetId; weapon?: Weapon; bonus: Bonus }
export const ITEMS: Record<string, Item> = {}
for (const w of Object.values(ARMORY)) ITEMS[w.id] = { id: w.id, slot: 'weapon', name: w.name, accent: w.id === 'swordShield' ? 0xffa860 : w.id === 'slimeWhip' ? 0xff7ac8 : w.id === 'moonScythe' ? 0x8ad4ff : w.id === 'dawnblade' ? 0xffc65a : 0xb8c8e8, weapon: w, bonus: {} }
for (const o of Object.values(WARDROBE)) for (const s of SLOTS) if (s.key !== 'weapon') ITEMS[`${o.id}.${s.key}`] = { id: `${o.id}.${s.key}`, slot: s.key, name: s.name + o.name, accent: o.accent, set: o.id, bonus: SETS[o.id][s.key] }

export const BAG = 18
type Worn = Record<Slot, string | null>
/** ที่อยู่ของชิ้นหนึ่ง: ช่องสวมใส่หรือช่องกระเป๋า */
export type Place = { slot: Slot } | { cell: number }
export class Inventory {
  worn: Worn = { weapon: 'swordShield', helm: null, armor: 'wanderer.armor', cape: null }; bag: (string | null)[] = Array(BAG).fill(null)
  onChange: () => void = () => {}
  /** ขวดยาที่ซื้อเพิ่มจากร้าน */ flask = 0
  /** owned = ชุดที่มีครบ, arms = อาวุธหายากที่ได้มาแล้ว, pieces = ชิ้นที่ซื้อแยก, plus = ขั้นตีบวก */
  constructor(private owned: Set<SetId>, private arms: Set<ArmId>, private pieces = new Set<string>(), readonly plus: Record<string, number> = {}) {}
  has(id: string) { const i = ITEMS[id]; return i.set ? this.owned.has(i.set) || this.pieces.has(id) : !i.weapon!.rare || this.arms.has(id as ArmId) }
  /** ค่าของชิ้นนี้รวมที่ตีบวกแล้ว (n = ดูล่วงหน้าที่ขั้นอื่น) */
  bonusOf(id: string, n = this.plus[id] ?? 0): Bonus { const b: Bonus = { ...ITEMS[id].bonus }; for (const [k, v] of Object.entries(PLUS[ITEMS[id].slot])) if (n) b[k as keyof Bonus] = (b[k as keyof Bonus] ?? 0) + v * n; return b }
  nameOf(id: string) { return ITEMS[id].name + (this.plus[id] ? ` +${this.plus[id]}` : '') }
  /** ใส่ของตามเซฟ แล้วเอาของที่มีแต่ไม่ได้สวมลงกระเป๋า */
  load(worn?: Partial<Worn>, bag?: (string | null)[]) {
    for (const s of SLOTS) { const id = worn?.[s.key]; if (id === null ? s.bare : id !== undefined && ITEMS[id]?.slot === s.key) this.worn[s.key] = id as string | null }
    this.bag = Array.from({ length: BAG }, (_, i) => bag?.[i] ?? null); this.sync()
  }
  sync() {
    const have = Object.values(ITEMS).filter(i => this.has(i.id)).map(i => i.id), seen = new Set(Object.values(this.worn).filter(Boolean) as string[])
    this.bag = this.bag.map(id => { if (!id || !have.includes(id) || seen.has(id)) return null; seen.add(id); return id })
    for (const id of have) if (!seen.has(id)) this.stow(id)
  }
  private stow(id: string) { const i = this.bag.indexOf(null); if (i >= 0) this.bag[i] = id; else this.bag.push(id) }
  at(p: Place) { return 'slot' in p ? this.worn[p.slot] : this.bag[p.cell] ?? null }
  /** ลากจากที่หนึ่งไปอีกที่ คืน false ถ้าวางไม่ได้ */
  move(from: Place, to: Place): boolean {
    const id = this.at(from), other = this.at(to); if (!id) return false; const it = ITEMS[id]
    if ('slot' in to) { if (!('cell' in from) || it.slot !== to.slot) return false; this.worn[to.slot] = id; this.bag[from.cell] = other }
    else if ('cell' in from) { if (from.cell === to.cell) return false; this.bag[to.cell] = id; this.bag[from.cell] = other; this.onChange(); return true }
    else if (other && ITEMS[other].slot === from.slot) { this.worn[from.slot] = other; this.bag[to.cell] = id }
    else { if (!SLOTS.find(s => s.key === from.slot)!.bare) return false; this.worn[from.slot] = null; if (other) this.stow(id); else this.bag[to.cell] = id }
    this.onChange(); return true
  }
  /** สวมจากกระเป๋า หรือถอดเก็บ ด้วยการดับเบิลคลิก */
  quick(p: Place) { const id = this.at(p); if (!id) return false; return 'cell' in p ? this.move(p, { slot: ITEMS[id].slot }) : this.move(p, { cell: Math.max(0, this.bag.indexOf(null)) }) }
  wearAll(set: SetId, weapon: ArmId) { this.worn = { weapon, helm: `${set}.helm`, armor: `${set}.armor`, cape: `${set}.cape` }; this.sync(); this.onChange() }
  /** ค่ารวมจากของที่สวมอยู่ */
  bonus(): Bonus { const b: Bonus = { flask: this.flask }; for (const id of Object.values(this.worn)) if (id) for (const [k, v] of Object.entries(this.bonusOf(id))) b[k as keyof Bonus] = (b[k as keyof Bonus] ?? 0) + v; return b }
  get weapon() { return ARMORY[this.worn.weapon as ArmId] }
  look(s: Piece) { const id = this.worn[s]; return id ? WARDROBE[ITEMS[id].set!] : null }
}
