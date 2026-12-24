// อาวุธและสกิล: สกิล Q E R ผูกกับอาวุธที่สวมอยู่ เปลี่ยนอาวุธ = เปลี่ยนท่าฟันและชุดสกิล
export type SkillKey = 'q' | 'e' | 'r'
export type SkillIcon = 'volley' | 'rift' | 'judge' | 'guard' | 'bash' | 'slam' | 'spin' | 'heavy' | 'thrust' | 'swordShield' | 'greatsword'
export interface Skill { name: string; cd: number; /** d = คิดดาเมจตามสเตตัส */ text: string | ((d: (n: number) => number) => string); icon: SkillIcon }
/** ท่าฟัน: ช่วงดาบโดน (hits เป็นสัดส่วนของคลิป วัดจากความเร็วปลายดาบจริง) จบท่าที่ end */
export interface Swing { clip: string; hits: [number, number][]; end: number; pitch: number; dmg: number; reach?: number; arc?: number; /** ความเร็วเฉพาะท่า */ rate?: number; /** คลื่นดาบ: มุมเอียง หรือ 'ground' = คลื่นไถพื้น */ wave?: number | 'ground' }
export type WeaponId = 'swordShield' | 'greatsword'
export interface Weapon {
  id: WeaponId | 'dawnblade'; name: string; text: string; icon: SkillIcon
  /** ชิ้นส่วนในโมเดลอัศวินที่โชว์ (ที่เหลือซ่อน) */
  show: string[]
  combo: Swing[]; speed: number; reach: number; stAttack: number; idle: string
  skills: Record<SkillKey, Skill>
  /** พลังองครักษ์: สัดส่วนดาเมจที่โดนจริง (ตีเบา ๆ ไม่ชะงัก) เลือดที่ได้คืนต่อหนึ่งตัวที่ล้ม และตัวคูณความเร็ววิ่ง */
  ward?: number; leech?: number; run?: number
}
/** ชิ้นส่วนอาวุธทั้งหมดในโมเดล */
export const WEAPON_MESHES = ['1H_Sword', '2H_Sword', '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', 'Dawnblade', 'Burntblade']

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

/** ค่าตัวเลขของดาบรุ่งอรุณ */
export const DAWN = {
  waveDmg: 100, waveSpeed: 27, waveRange: 13,
  darts: 14, dartDmg: 190, dartR: 2, dartRange: 17, dartSpeed: 34,
  dashDmg: 160, dashSpeed: 44, dashTime: .27, dashWind: .07, dashRange: 11, riftDmg: 240, riftR: 2.5,
  judgeDmg: 1100, judgeR: 8.5, judgeRange: 11, judgeWind: .16, judgeTime: 1.35, judgeHeight: 7,
}
/** อาวุธเทพในบทเปิดเรื่อง (ไม่อยู่ในหน้าต่างอุปกรณ์ หายไปพร้อมอัศวินคนเดิม) */
export const DAWNBLADE: Weapon = {
  id: 'dawnblade', name: 'ดาบรุ่งอรุณ', text: 'ดาบแสงขององครักษ์ ทุกดาบปล่อยคลื่นแสง', icon: 'judge', show: ['Dawnblade'], speed: 1, reach: 3.2, stAttack: 4, idle: '2H_Melee_Idle', ward: .35, leech: 1.5, run: 1.25,
  combo: [
    { clip: 'X_Cut1', hits: [[.2, .52]], end: .74, pitch: .95, dmg: 130, arc: 2, wave: .16 },
    { clip: 'X_Cut2', hits: [[.18, .5]], end: .74, pitch: 1.1, dmg: 130, arc: 2, wave: -.16 },
    { clip: 'X_Heavy', hits: [[.4, .56]], end: .78, pitch: .7, dmg: 220, arc: 2.2, rate: 1.75, wave: 'ground' },
  ],
  skills: {
    q: { name: 'พันดาบแสง', cd: 5, icon: 'volley', text: `เรียกดาบแสง ${DAWN.darts} เล่ม พุ่งหาศัตรูคนละตัว เล่มละ ${DAWN.dartDmg}` },
    e: { name: 'ฉีกรุ่งอรุณ', cd: 3, icon: 'rift', text: `พุ่งทะลุทุกตัว ดาเมจ ${DAWN.dashDmg} ทิ้งรอยแสงที่ระเบิดตามหลังอีก ${DAWN.riftDmg}` },
    r: { name: 'ดาบพิพากษา', cd: 11, icon: 'judge', text: `กระโดดขึ้นฟ้า เรียกดาบยักษ์ปักลงพื้น ดาเมจ ${DAWN.judgeDmg} รัศมี ${DAWN.judgeR}` },
  },
}

export const WEAPONS: Record<WeaponId, Weapon> = {
  swordShield: {
    id: 'swordShield', name: 'ดาบไหม้และโล่', text: 'ซากดาบรุ่งอรุณคู่โล่กลม เร็ว ฟันต่อได้สามจังหวะ', icon: 'swordShield',
    show: ['Burntblade', 'Round_Shield'], speed: 1.5, reach: 2.1, stAttack: 16, idle: 'Idle',
    combo: [
      { clip: '1H_Melee_Attack_Slice_Diagonal', hits: [[.3, .5]], end: .62, pitch: 1, dmg: 30 },
      { clip: '1H_Melee_Attack_Slice_Horizontal', hits: [[.15, .36]], end: .52, pitch: 1.15, dmg: 30 },
      { clip: '1H_Melee_Attack_Chop', hits: [[.44, .6]], end: .72, pitch: .85, dmg: 46 },
    ],
    skills: {
      q: { name: 'ยกโล่', cd: 5, icon: 'guard', text: `กันดาเมจได้ 1 ครั้งภายใน ${SWORD_SHIELD.guardTime} วิ` },
      e: { name: 'พุ่งกระแทกโล่', cd: 8, icon: 'bash', text: d => `พุ่งไปข้างหน้า ดาเมจ ${d(SWORD_SHIELD.bashDmg)} ทำให้บอสเสียท่าที่กำลังง้าง (ยกเว้นตอนลอยหรือคลุ้มคลั่ง) ระหว่างพุ่งไม่โดนดาเมจ` },
      r: { name: 'กระโดดฟาดพื้น', cd: 20, icon: 'slam', text: d => `กระโดดไปหาเป้าแล้วฟาดลงพื้น ดาเมจ ${d(SWORD_SHIELD.slamDmg)} รอบตัว ร่างแยกในวงแตกหมด ลอยอยู่ไม่โดนดาเมจ` },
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
      q: { name: 'หมุนดาบ', cd: 6, icon: 'spin', text: d => `หมุนตัวฟันรอบทิศ 2 รอบ รอบละ ${d(GREATSWORD.spin.dmg)} โดนทุกตัวที่อยู่รอบ ๆ` },
      e: { name: 'ฟันหนักชาร์จ', cd: 7, icon: 'heavy', text: d => `กดค้างเพื่อง้าง ยิ่งนานยิ่งแรง ${d(GREATSWORD.heavyMin)}–${d(GREATSWORD.heavyTop)} (เต็มที่ ${GREATSWORD.heavyMax} วิ) ปล่อยเพื่อฟาด` },
      r: { name: 'แทงพุ่ง', cd: 14, icon: 'thrust', text: d => `พุ่งแทงทะลุเป็นแนวยาว ดาเมจ ${d(GREATSWORD.thrustDmg)} ทุกตัวที่ผ่าน ระหว่างพุ่งไม่โดนดาเมจ` },
    },
  },
}

/** ไอคอนสกิลและอาวุธแบบ SVG */
export const SKILL_SVG: Record<SkillIcon, string> = {
  volley: '<svg viewBox="0 0 32 32"><path d="M16 1l2.4 5v11h-4.8V6zM6 7l2 4v9H4v-9zM26 7l2 4v9h-4v-9z" fill="currentColor"/><path d="M11.5 18h9M2.500 21h7M22.500 21h7M16 18v5M6 21v4M26 21v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 29h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".6"/></svg>',
  rift: '<svg viewBox="0 0 32 32"><path d="M3 29C10 20 20 10 30 3 24 13 14 23 3 29z" fill="currentColor"/><path d="M4 16l6-3M8 9l5-2M17 28l3-5M24 23l2-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".75"/></svg>',
  judge: '<svg viewBox="0 0 32 32"><path d="M13 9h6v11l-3 6-3-6z" fill="currentColor"/><path d="M8 9h16M16 9V2" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M3 27q6-4 13 1 7-5 13-1M5 20l2 2M27 20l-2 2" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  guard: '<svg viewBox="0 0 32 32"><path d="M16 3 27 7v8c0 7-5 12-11 14C10 27 5 22 5 15V7z" fill="currentColor" opacity=".9"/><path d="M16 7v18" stroke="#000" stroke-opacity=".35" stroke-width="2"/></svg>',
  bash: '<svg viewBox="0 0 32 32"><path d="M19 4 29 8v7c0 6-4 10-10 12-6-2-10-6-10-12V8z" fill="currentColor"/><path d="M2 11h6M1 16h7M2 21h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  slam: '<svg viewBox="0 0 32 32"><path d="M16 2v17" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M11 8h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M16 23 13 19h6z" fill="currentColor"/><path d="M4 27q6-4 12 0t12 0M7 22l-3-3M25 22l3-3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  spin: '<svg viewBox="0 0 32 32"><path d="M16 5a11 11 0 1 1-10.4 7.4" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="m3 8 3 5 5-2" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 9v14M12 13h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  heavy: '<svg viewBox="0 0 32 32"><path d="M22 3 10 21" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M6 17l8 8M9 25l-4 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 14l3 1M22 19l3 3M26 9l3-1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  thrust: '<svg viewBox="0 0 32 32"><path d="M4 16h20" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M24 12l6 4-6 4z" fill="currentColor"/><path d="M9 11v10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M2 9h4M2 23h4" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>',
  swordShield: '<svg viewBox="0 0 32 32"><path d="M8 3v16M4 8h8M8 19v4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M21 9 29 12v6c0 5-3 8-8 10-5-2-8-5-8-10v-6z" fill="currentColor"/></svg>',
  greatsword: '<svg viewBox="0 0 32 32"><path d="M26 2 11 21" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/><path d="M6 17l9 9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M9 24l-5 5" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
}
