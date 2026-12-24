// อาวุธและสกิล: สกิล Q E R ผูกกับอาวุธที่สวมอยู่ เปลี่ยนอาวุธ = เปลี่ยนท่าฟันและชุดสกิล
export type SkillKey = 'q' | 'e' | 'r'
export type SkillIcon = 'guard' | 'bash' | 'slam' | 'spin' | 'heavy' | 'thrust' | 'swordShield' | 'greatsword'
export interface Skill { name: string; cd: number; text: string; icon: SkillIcon }
/** ท่าฟัน: ช่วงดาบโดน (hits เป็นสัดส่วนของคลิป วัดจากความเร็วปลายดาบจริง) จบท่าที่ end */
export interface Swing { clip: string; hits: [number, number][]; end: number; pitch: number; dmg: number; reach?: number; arc?: number }
export interface Weapon {
  id: 'swordShield' | 'greatsword'; name: string; text: string; icon: SkillIcon
  /** ชิ้นส่วนในโมเดลอัศวินที่โชว์ (ที่เหลือซ่อน) */
  show: string[]
  combo: Swing[]; speed: number; reach: number; stAttack: number; idle: string
  skills: Record<SkillKey, Skill>
}
/** ชิ้นส่วนอาวุธทั้งหมดในโมเดล */
export const WEAPON_MESHES = ['1H_Sword', '2H_Sword', '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield']

/** ค่าตัวเลขของสกิลดาบโล่ */
export const SWORD_SHIELD = {
  guardTime: 2,
  bashDmg: 40, bashSpeed: 14, bashTime: .28, bashRange: 6,
  slamDmg: 90, slamR: 3.5, slamRange: 9, slamWind: .2, slamTime: .95, slamHeight: 4.2, bashWind: .1,
}
/** ค่าตัวเลขของสกิลดาบสองมือ */
export const GREATSWORD = {
  spin: { clip: 'X_Spin', hits: [[.21, .43], [.45, .69]], end: .88, pitch: .8, dmg: 30, reach: 3, arc: Math.PI } as Swing,
  heavy: { clip: 'X_Heavy', hits: [[.42, .55]], end: .88, pitch: .7, dmg: 50, reach: 2.9 } as Swing,
  heavyHold: .32, heavyMax: 1.5, heavyMin: 50, heavyTop: 120,
  thrustDmg: 80, thrustSpeed: 22, thrustTime: .32, thrustWind: .15, thrustRange: 8,
}

export const WEAPONS: Record<Weapon['id'], Weapon> = {
  swordShield: {
    id: 'swordShield', name: 'ดาบและโล่', text: 'ดาบมือเดียวคู่โล่กลม เร็ว ฟันต่อได้สามจังหวะ', icon: 'swordShield',
    show: ['1H_Sword', 'Round_Shield'], speed: 1.5, reach: 2.1, stAttack: 16, idle: 'Idle',
    combo: [
      { clip: '1H_Melee_Attack_Slice_Diagonal', hits: [[.3, .5]], end: .62, pitch: 1, dmg: 30 },
      { clip: '1H_Melee_Attack_Slice_Horizontal', hits: [[.15, .36]], end: .52, pitch: 1.15, dmg: 30 },
      { clip: '1H_Melee_Attack_Chop', hits: [[.44, .6]], end: .72, pitch: .85, dmg: 46 },
    ],
    skills: {
      q: { name: 'ยกโล่', cd: 5, icon: 'guard', text: `กันดาเมจได้ 1 ครั้งภายใน ${SWORD_SHIELD.guardTime} วิ` },
      e: { name: 'พุ่งกระแทกโล่', cd: 8, icon: 'bash', text: `พุ่งไปข้างหน้า ดาเมจ ${SWORD_SHIELD.bashDmg} ทำให้บอสเสียท่าที่กำลังง้าง (ยกเว้นตอนลอยหรือคลุ้มคลั่ง) ระหว่างพุ่งไม่โดนดาเมจ` },
      r: { name: 'กระโดดฟาดพื้น', cd: 20, icon: 'slam', text: `กระโดดไปหาเป้าแล้วฟาดลงพื้น ดาเมจ ${SWORD_SHIELD.slamDmg} รอบตัว ร่างแยกในวงแตกหมด ลอยอยู่ไม่โดนดาเมจ` },
    },
  },
  greatsword: {
    id: 'greatsword', name: 'ดาบสองมือ', text: 'ดาบใหญ่ถือสองมือ ช้าแต่แรง ระยะไกลกว่า ฟันต่อได้สองจังหวะ', icon: 'greatsword',
    show: ['2H_Sword'], speed: 1.2, reach: 2.7, stAttack: 24, idle: '2H_Melee_Idle',
    combo: [
      { clip: '2H_Melee_Attack_Slice', hits: [[.3, .42]], end: .62, pitch: .8, dmg: 45 },
      { clip: '2H_Melee_Attack_Chop', hits: [[.4, .53]], end: .64, pitch: .7, dmg: 70 },
    ],
    skills: {
      q: { name: 'หมุนดาบ', cd: 6, icon: 'spin', text: `หมุนตัวฟันรอบทิศ 2 รอบ รอบละ ${GREATSWORD.spin.dmg} โดนทุกตัวที่อยู่รอบ ๆ` },
      e: { name: 'ฟันหนักชาร์จ', cd: 7, icon: 'heavy', text: `กดค้างเพื่อง้าง ยิ่งนานยิ่งแรง ${GREATSWORD.heavyMin}–${GREATSWORD.heavyTop} (เต็มที่ ${GREATSWORD.heavyMax} วิ) ปล่อยเพื่อฟาด` },
      r: { name: 'แทงพุ่ง', cd: 14, icon: 'thrust', text: `พุ่งแทงทะลุเป็นแนวยาว ดาเมจ ${GREATSWORD.thrustDmg} ทุกตัวที่ผ่าน ระหว่างพุ่งไม่โดนดาเมจ` },
    },
  },
}

/** ไอคอนสกิลและอาวุธแบบ SVG */
export const SKILL_SVG: Record<SkillIcon, string> = {
  guard: '<svg viewBox="0 0 32 32"><path d="M16 3 27 7v8c0 7-5 12-11 14C10 27 5 22 5 15V7z" fill="currentColor" opacity=".9"/><path d="M16 7v18" stroke="#000" stroke-opacity=".35" stroke-width="2"/></svg>',
  bash: '<svg viewBox="0 0 32 32"><path d="M19 4 29 8v7c0 6-4 10-10 12-6-2-10-6-10-12V8z" fill="currentColor"/><path d="M2 11h6M1 16h7M2 21h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  slam: '<svg viewBox="0 0 32 32"><path d="M16 2v17" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M11 8h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M16 23 13 19h6z" fill="currentColor"/><path d="M4 27q6-4 12 0t12 0M7 22l-3-3M25 22l3-3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  spin: '<svg viewBox="0 0 32 32"><path d="M16 5a11 11 0 1 1-10.4 7.4" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="m3 8 3 5 5-2" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 9v14M12 13h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  heavy: '<svg viewBox="0 0 32 32"><path d="M22 3 10 21" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M6 17l8 8M9 25l-4 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 14l3 1M22 19l3 3M26 9l3-1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  thrust: '<svg viewBox="0 0 32 32"><path d="M4 16h20" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M24 12l6 4-6 4z" fill="currentColor"/><path d="M9 11v10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M2 9h4M2 23h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>',
  swordShield: '<svg viewBox="0 0 32 32"><path d="M8 3v16M4 8h8M8 19v4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M21 9 29 12v6c0 5-3 8-8 10-5-2-8-5-8-10v-6z" fill="currentColor"/></svg>',
  greatsword: '<svg viewBox="0 0 32 32"><path d="M26 2 11 21" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/><path d="M6 17l9 9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M9 24l-5 5" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
}
