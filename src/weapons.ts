// อาวุธและสกิล: สกิล Q E R ผูกกับอาวุธที่สวมอยู่ เปลี่ยนอาวุธ = เปลี่ยนท่าฟันและชุดสกิล
export type SkillKey = 'q' | 'e' | 'r'
export type SkillIcon = 'volley' | 'rift' | 'judge' | 'guard' | 'bash' | 'slam' | 'spin' | 'heavy' | 'thrust' | 'swordShield' | 'greatsword' | 'whip' | 'grab' | 'coil' | 'tri' | 'scythe' | 'crescent' | 'moon' | 'reap' | 'hammer' | 'slap' | 'ripple' | 'ball' | 'harpoon' | 'chain' | 'flurry' | 'whirlpool' | 'staff' | 'fireball' | 'nova' | 'meteor'
export interface Skill { name: string; cd: number; text: string; icon: SkillIcon; /** มานาที่ใช้ (สายเวทย์) */ mp?: number; /** เวลาร่าย (วิ) */ chant?: number }
/** ความเสียหายในคำอธิบายสกิล: % ของพลังโจมตี หรือพลังโจมตีเวทย์ */
const A = (n: number) => `${n}% ของพลังโจมตี`, M = (n: number) => `${n}% ของพลังโจมตีเวทย์`
/** ท่าฟัน: ช่วงดาบโดน (hits เป็นสัดส่วนของคลิป วัดจากความเร็วปลายดาบจริง) จบท่าที่ end */
export interface Swing { clip: string; hits: [number, number][]; end: number; pitch: number; dmg: number; reach?: number; arc?: number; /** ความเร็วเฉพาะท่า */ rate?: number; /** คลื่นดาบ: มุมเอียง หรือ 'ground' = คลื่นไถพื้น */ wave?: number | 'ground'; /** ยิงกระสุนเวทย์แทนการฟาด */ bolt?: boolean }
export type WeaponId = 'swordShield' | 'greatsword' | 'slimeWhip' | 'moonScythe' | 'slimeHammer' | 'harpoon' | 'emberStaff'
export interface Weapon {
  id: WeaponId | 'dawnblade'; name: string; text: string; icon: SkillIcon
  /** ชิ้นส่วนในโมเดลอัศวินที่โชว์ (ที่เหลือซ่อน) */
  show: string[]
  combo: Swing[]; speed: number; reach: number; stAttack: number; idle: string
  skills: Record<SkillKey, Skill>
  /** พลังองครักษ์: สัดส่วนดาเมจที่โดนจริง (ตีเบา ๆ ไม่ชะงัก) เลือดที่ได้คืนต่อหนึ่งตัวที่ล้ม และตัวคูณความเร็ววิ่ง */
  ward?: number; leech?: number; run?: number
  /** สายเวทย์: ดาเมจคิดจากพลังโจมตีเวทย์ สกิลใช้มานา */
  magic?: boolean
  /** ต้องได้มาก่อนถึงจะมีในกระเป๋า */
  rare?: boolean
}
/** ชิ้นส่วนอาวุธทั้งหมดในโมเดล */
export const WEAPON_MESHES = ['1H_Sword', '2H_Sword', '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', 'Dawnblade', 'Burntblade', 'SlimeWhip', 'MoonScythe', 'SlimeHammer', 'Harpoon', 'EmberStaff']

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

/** ค่าตัวเลขของแส้ราชาสไลม์ */
export const WHIP = {
  grabRange: 10, grabDmg: 26, grabWind: .24, grabSpeed: 24,
  coil: { clip: 'X_WhipSpin', hits: [[.2, .38], [.42, .6], [.64, .84]], end: .93, pitch: 1.2, dmg: 28, reach: 4.4, arc: Math.PI } as Swing,
  triDmg: 48, triR: 2.3, triRange: 8, triAt: [.36, .78, 1.2], triTime: 1.62,
}
/** ค่าตัวเลขของเคียวจันทร์เสี้ยว */
export const MOON = {
  flyDmg: 45, flyRange: 9, flyAt: .24,
  spin: { clip: 'X_Spin', hits: [[.21, .43], [.45, .69]], end: .88, pitch: .9, dmg: 38, reach: 3.8, arc: Math.PI } as Swing, pullRange: 7,
  shades: 5, shadeAt: .42, shadeGap: .13, shadeDmg: 26, shadeR: 2.1, reapRange: 10, reapDmg: 60, reapR: 4.4,
}
/** ค่าตัวเลขของค้อนวุ้น */
export const HAMMER = {
  slapDmg: 55, slapR: 2.9, slapAt: .3, slapForce: 15,
  rippleDmg: 36, rippleR: 1.7, rippleStep: 1.8, rippleAt: [.44, .58, .72, .86],
  ballAt: .62, ballR: 1.35, ballSpeed: 15, ballRange: 13, ballDmg: 55, popDmg: 115, popR: 4.6,
}
/** ค่าตัวเลขของฉมวกเรือดำ */
export const SPEAR = {
  hookDmg: 58, hookRange: 12, hookAt: .22,
  stabDmg: 24, stabAt: [.12, .25, .38, .51, .7], stabLast: 60, stabR: 1.35,
  poolDmg: 22, poolTicks: 6, poolR: 4, poolRange: 9, poolAt: .5, burstDmg: 85,
}
/** ค่าตัวเลขของไม้เท้าถ่านดารา */
export const STAFF = {
  boltSpeed: 24, boltRange: 14, boltR: .9,
  fireDmg: 110, fireR: 2.6, fireSpeed: 18, fireRange: 15,
  novaDmg: 80, novaR: 4.2,
  meteors: 8, meteorDmg: 45, meteorR: 2, meteorSpread: 3.6, meteorRange: 13, lastDmg: 120, lastR: 4,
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
    q: { name: 'พันดาบแสง', cd: 5, icon: 'volley', text: `เรียกดาบแสง ${DAWN.darts} เล่ม พุ่งหาศัตรูคนละตัว สร้างความเสียหายเล่มละ ${A(DAWN.dartDmg)}` },
    e: { name: 'ฉีกรุ่งอรุณ', cd: 3, icon: 'rift', text: `พุ่งทะลุทุกตัว สร้างความเสียหาย ${A(DAWN.dashDmg)} ทิ้งรอยแสงที่ระเบิดตามหลังอีก ${DAWN.riftDmg}%` },
    r: { name: 'ดาบพิพากษา', cd: 11, icon: 'judge', text: `กระโดดขึ้นฟ้า เรียกดาบยักษ์ปักลงพื้น สร้างความเสียหาย ${A(DAWN.judgeDmg)} รัศมี ${DAWN.judgeR}` },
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
      e: { name: 'พุ่งกระแทกโล่', cd: 8, icon: 'bash', text: `พุ่งไปข้างหน้า สร้างความเสียหาย ${A(SWORD_SHIELD.bashDmg)} ทำให้บอสเสียท่าที่กำลังง้าง (ยกเว้นตอนลอยหรือคลุ้มคลั่ง) ระหว่างพุ่งไม่โดนดาเมจ` },
      r: { name: 'กระโดดฟาดพื้น', cd: 20, icon: 'slam', text: `กระโดดไปหาเป้าแล้วฟาดลงพื้น สร้างความเสียหาย ${A(SWORD_SHIELD.slamDmg)} รอบตัว ร่างแยกในวงแตกหมด ลอยอยู่ไม่โดนดาเมจ` },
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
      q: { name: 'หมุนดาบ', cd: 6, icon: 'spin', text: `หมุนตัวฟันรอบทิศ 2 รอบ สร้างความเสียหายรอบละ ${A(GREATSWORD.spin.dmg)} โดนทุกตัวที่อยู่รอบ ๆ` },
      e: { name: 'ฟันหนักชาร์จ', cd: 7, icon: 'heavy', text: `กดค้างเพื่อง้าง ยิ่งนานยิ่งแรง สร้างความเสียหาย ${GREATSWORD.heavyMin}–${A(GREATSWORD.heavyTop)} (เต็มที่ ${GREATSWORD.heavyMax} วิ) ปล่อยเพื่อฟาด` },
      r: { name: 'แทงพุ่ง', cd: 14, icon: 'thrust', text: `พุ่งแทงทะลุเป็นแนวยาว สร้างความเสียหาย ${A(GREATSWORD.thrustDmg)} ทุกตัวที่ผ่าน ระหว่างพุ่งไม่โดนดาเมจ` },
    },
  },
  slimeWhip: {
    id: 'slimeWhip', name: 'แส้ราชาสไลม์', text: 'แส้วุ้นสีรุ้งของราชาสไลม์ ฟาดไกลที่สุด กวาดได้ทั้งแถว', icon: 'whip', rare: true,
    show: ['SlimeWhip'], speed: 1.12, reach: 4.7, stAttack: 15, idle: 'Idle',
    combo: [
      { clip: 'X_Whip1', hits: [[.26, .55]], end: .76, pitch: 1.35, dmg: 26, arc: 1.75 },
      { clip: 'X_Whip2', hits: [[.26, .55]], end: .76, pitch: 1.5, dmg: 26, arc: 1.75 },
      { clip: 'X_WhipCrack', hits: [[.4, .56]], end: .78, pitch: 1.1, dmg: 46, reach: 5.3, arc: .6 },
    ],
    skills: {
      q: { name: 'รัดกระชาก', cd: 7, icon: 'grab', text: `รัดเป้าที่ไกลไม่เกิน ${WHIP.grabRange} สร้างความเสียหาย ${A(WHIP.grabDmg)} ตัวเล็กโดนดึงมาหา ตัวใหญ่ดึงเราเข้าไป ระหว่างนั้นไม่โดนดาเมจ` },
      e: { name: 'วงแส้เมือก', cd: 8, icon: 'coil', text: `ควงแส้รอบตัว 3 รอบ สร้างความเสียหายรอบละ ${A(WHIP.coil.dmg)} กว้างที่สุดในทุกอาวุธ` },
      r: { name: 'สามธาตุสะบั้น', cd: 18, icon: 'tri', text: `ฟาดระเบิดไฟ น้ำแข็ง สายฟ้า ต่อกัน สร้างความเสียหายครั้งละ ${A(WHIP.triDmg)} ใส่เป้าในระยะ ${WHIP.triRange}` },
    },
  },
  moonScythe: {
    id: 'moonScythe', name: 'เคียวจันทร์เสี้ยว', text: 'เคียวด้ามยาวจากหมู่บ้านสายหมอก กวาดกว้าง เกี่ยวศัตรูเข้ามารวมกัน', icon: 'scythe', rare: true,
    show: ['MoonScythe'], speed: 1, reach: 3.3, stAttack: 19, idle: '2H_Melee_Idle',
    combo: [
      { clip: 'X_Cut1', hits: [[.2, .52]], end: .74, pitch: .9, dmg: 36, arc: 1.9 },
      { clip: 'X_Cut2', hits: [[.18, .5]], end: .74, pitch: 1.05, dmg: 36, arc: 1.9 },
      { clip: 'X_Heavy', hits: [[.4, .56]], end: .78, pitch: .7, dmg: 62, arc: 1.9, rate: 1.35 },
    ],
    skills: {
      q: { name: 'เคียวเหิน', cd: 6, icon: 'crescent', text: `ขว้างคมจันทร์ออกไปแล้ววนกลับ โดนได้ทั้งขาไปและขากลับ สร้างความเสียหายครั้งละ ${A(MOON.flyDmg)}` },
      e: { name: 'วงจันทรา', cd: 9, icon: 'moon', text: `เกี่ยวตัวเล็กรอบตัวเข้ามา แล้วหมุนฟัน 2 รอบ สร้างความเสียหายรอบละ ${A(MOON.spin.dmg)}` },
      r: { name: 'เงาจันทร์เก็บเกี่ยว', cd: 18, icon: 'reap', text: `เรียกเงาจันทร์ ${MOON.shades} ร่าง พุ่งเกี่ยวตัดศัตรูในระยะ ${MOON.reapRange} จากคนละทิศ สร้างความเสียหายร่างละ ${A(MOON.shadeDmg)} แล้วเกี่ยวพร้อมกันเป็นวงอีก ${MOON.reapDmg}%` },
    },
  },
  slimeHammer: {
    id: 'slimeHammer', name: 'ค้อนวุ้น', text: 'ค้อนหัววุ้นของสไลม์ในป่า หนักและเด้ง ตบศัตรูกระเด็นเป็นกลุ่ม', icon: 'hammer', rare: true,
    show: ['SlimeHammer'], speed: 1.1, reach: 2.7, stAttack: 21, idle: '2H_Melee_Idle',
    combo: [
      { clip: 'X_Cut1', hits: [[.2, .52]], end: .74, pitch: .75, dmg: 40, arc: 1.8 },
      { clip: 'X_Cut2', hits: [[.18, .5]], end: .74, pitch: .85, dmg: 40, arc: 1.8 },
      { clip: 'X_Heavy', hits: [[.4, .56]], end: .78, pitch: .6, dmg: 72, arc: 1.5, rate: 1.3 },
    ],
    skills: {
      q: { name: 'ตบกระดอน', cd: 6, icon: 'slap', text: `เหวี่ยงค้อนตบด้านหน้า สร้างความเสียหาย ${A(HAMMER.slapDmg)} ตัวเล็กกระเด็นไปไกล` },
      e: { name: 'พื้นกระเพื่อม', cd: 9, icon: 'ripple', text: `ทุบพื้นให้คลื่นวุ้นวิ่งไปข้างหน้า ${HAMMER.rippleAt.length} ลูก สร้างความเสียหายลูกละ ${A(HAMMER.rippleDmg)}` },
      r: { name: 'ลูกวุ้นยักษ์', cd: 18, icon: 'ball', text: `ตีลูกวุ้นยักษ์กลิ้งไปข้างหน้า ชนตัวเล็กติดไปด้วย สร้างความเสียหาย ${A(HAMMER.ballDmg)} เจอตัวใหญ่หรือสุดทางแล้วแตกอีก ${HAMMER.popDmg}%` },
    },
  },
  harpoon: {
    id: 'harpoon', name: 'ฉมวกเรือดำ', text: 'ฉมวกยาวของลูกเรือไร้เงา แทงไกลและเร็ว ปลายผูกโซ่ไว้ขว้างเกี่ยว', icon: 'harpoon', rare: true,
    show: ['Harpoon'], speed: 1.15, reach: 3.7, stAttack: 15, idle: '2H_Melee_Idle',
    combo: [
      { clip: 'X_Thrust', hits: [[.17, .42]], end: .5, pitch: 1.3, dmg: 34, arc: .75, rate: 1.7 },
      { clip: 'X_Cut2', hits: [[.18, .5]], end: .74, pitch: 1.2, dmg: 32, arc: 1.7 },
      { clip: 'X_Thrust', hits: [[.17, .46]], end: .62, pitch: .9, dmg: 58, reach: 4.5, arc: .65, rate: 1.4 },
    ],
    skills: {
      q: { name: 'ฉมวกโซ่', cd: 6, icon: 'chain', text: `ขว้างฉมวกทะลุเป็นแนวไกล ${SPEAR.hookRange} สร้างความเสียหาย ${A(SPEAR.hookDmg)} ขากลับลากตัวเล็กมาหา` },
      e: { name: 'แทงรัว', cd: 8, icon: 'flurry', text: `แทงต่อกัน ${SPEAR.stabAt.length} ครั้ง สร้างความเสียหายครั้งละ ${A(SPEAR.stabDmg)} ครั้งสุดท้าย ${SPEAR.stabLast}%` },
      r: { name: 'น้ำวนเรือดำ', cd: 18, icon: 'whirlpool', text: `เรียกน้ำวนใส่เป้าในระยะ ${SPEAR.poolRange} ดูดตัวเล็กเข้ากลางวง สร้างความเสียหายครั้งละ ${A(SPEAR.poolDmg)} ${SPEAR.poolTicks} ครั้ง แล้วระเบิดอีก ${SPEAR.burstDmg}%` },
    },
  },
  emberStaff: {
    id: 'emberStaff', name: 'ไม้เท้าถ่านดารา', text: 'ไม้เท้าคดงอที่กอดเศษดาวยังไม่มอด ยิงเวทย์จากระยะไกล', icon: 'staff', rare: true, magic: true,
    show: ['EmberStaff'], speed: 1.5, reach: STAFF.boltRange, stAttack: 9, idle: '2H_Melee_Idle',
    combo: [
      { clip: 'X_Bolt1', hits: [[.3, .36]], end: .62, pitch: 1.5, dmg: 32, bolt: true },
      { clip: 'X_Bolt2', hits: [[.3, .36]], end: .62, pitch: 1.65, dmg: 32, bolt: true },
      { clip: 'X_Bolt3', hits: [[.33, .4]], end: .66, pitch: 1.2, dmg: 52, bolt: true, rate: 1.3 },
    ],
    skills: {
      q: { name: 'ลูกไฟ', cd: 3, mp: 22, chant: .6, icon: 'fireball', text: `ยิงลูกไฟที่ระเบิดเป็นวง สร้างความเสียหาย ${M(STAFF.fireDmg)}` },
      e: { name: 'วงน้ำแข็ง', cd: 8, mp: 28, icon: 'nova', text: `น้ำแข็งแตกรอบตัวทันที สร้างความเสียหาย ${M(STAFF.novaDmg)} ตัวเล็กกระเด็นออกไป` },
      r: { name: 'ฝนดาวตก', cd: 20, mp: 55, chant: 1.5, icon: 'meteor', text: `เรียกดาวตก ${STAFF.meteors} ลูกใส่เป้า สร้างความเสียหายลูกละ ${M(STAFF.meteorDmg)} แล้วดาวใหญ่ปิดท้ายอีก ${STAFF.lastDmg}%` },
    },
  },
}

/** ไอคอนสกิลและอาวุธแบบ SVG */
export const SKILL_SVG: Record<SkillIcon, string> = {
  staff: '<svg viewBox="0 0 32 32"><path d="M6 29 18 14" stroke="currentColor" stroke-width="3.200" stroke-linecap="round"/><path d="M18 14c-4-6 0-12 6-11s7 9 1 11" stroke="currentColor" stroke-width="2.800" fill="none" stroke-linecap="round"/><path d="M22.500 5.500l2 3-2 3-2-3z" fill="currentColor"/></svg>',
  fireball: '<svg viewBox="0 0 32 32"><path d="M12 29c-6 0-9-5-8-10 1-4 5-6 6-10 3 2 4 4 4 6 2-2 3-6 7-9 0 5 5 7 4 14-1 6-6 9-13 9z" fill="currentColor"/><path d="M25 3l4-1M27 9l4-1" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" opacity=".7"/></svg>',
  nova: '<svg viewBox="0 0 32 32"><path d="M16 3v26M4.700 9.500l22.600 13M27.300 9.500l-22.600 13" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/><path d="M12 5l4 4 4-4M12 27l4-4 4 4" stroke="currentColor" stroke-width="2.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  meteor: '<svg viewBox="0 0 32 32"><circle cx="10" cy="22" r="7" fill="currentColor"/><path d="M15 14 28 2M18 19 30 9M11 12 18 4" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>',
  harpoon: '<svg viewBox="0 0 32 32"><path d="M4 28 22 10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M29 3 26 14l-3-3-3 5-1-7 5-1z" fill="currentColor"/></svg>',
  chain: '<svg viewBox="0 0 32 32"><path d="M31 9 22 5v8z" fill="currentColor"/><path d="M22 9h-4" stroke="currentColor" stroke-width="2.600"/><rect x="11" y="9" width="8" height="5" rx="2.500" stroke="currentColor" stroke-width="2" fill="none"/><rect x="6" y="14" width="8" height="5" rx="2.500" stroke="currentColor" stroke-width="2" fill="none"/><rect x="1" y="20" width="8" height="5" rx="2.500" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
  flurry: '<svg viewBox="0 0 32 32"><path d="M3 7h16M3 16h20M3 25h16" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/><path d="M19 3l7 4-7 4zM23 12l7 4-7 4zM19 21l7 4-7 4z" fill="currentColor"/></svg>',
  whirlpool: '<svg viewBox="0 0 32 32"><path d="M16 17c0-2 3-2 3 0s-4 4-7 2-2-8 3-9 11 3 10 9-8 9-14 7-8-9-6-14S15 3 21 4" stroke="currentColor" stroke-width="2.600" fill="none" stroke-linecap="round"/></svg>',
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
  whip: '<svg viewBox="0 0 32 32"><path d="M5 28l7-8" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/><path d="M12 20C20 12 6 6 14 4c9-2 15 5 12 11-3 5-10 3-8-1 1-2 4-2 5 0" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>',
  grab: '<svg viewBox="0 0 32 32"><path d="M3 24c6-10 9 2 15-6" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="23" cy="12" r="4.500" fill="currentColor"/><ellipse cx="23" cy="12" rx="8" ry="3.600" stroke="currentColor" stroke-width="2.2" fill="none" transform="rotate(-24 23 12)"/><path d="M12 28H4v-8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/></svg>',
  coil: '<svg viewBox="0 0 32 32"><path d="M16 16c0-3 5-3 5 1s-7 6-10 2 0-12 7-12 11 7 8 13-12 8-18 4" stroke="currentColor" stroke-width="2.700" fill="none" stroke-linecap="round"/><circle cx="8" cy="24" r="2.400" fill="currentColor"/></svg>',
  tri: '<svg viewBox="0 0 32 32"><path d="M8 27c-5-3-3-8 0-11 0 3 5 4 4 8-.5 2-2 3-4 3z" fill="currentColor"/><path d="M16 2v11M11.500 4.500l9 6M20.500 4.500l-9 6" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"/><path d="M26 15l-5 7h4l-2 7 6-9h-4z" fill="currentColor"/></svg>',
  scythe: '<svg viewBox="0 0 32 32"><path d="M22 6 9 30" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M27 8C20 0 8 1 2 11c7-5 14-5 21 1z" fill="currentColor"/></svg>',
  crescent: '<svg viewBox="0 0 32 32"><path d="M23 4a12 12 0 1 0 5 17A11 11 0 0 1 23 4z" fill="currentColor"/><path d="M25 9l5 1M27 14h4" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" opacity=".7"/></svg>',
  moon: '<svg viewBox="0 0 32 32"><path d="M19 9a8 8 0 1 0 4 11 7 7 0 0 1-4-11z" fill="currentColor"/><path d="M4 11A13 13 0 0 1 20 3.500M28 21a13 13 0 0 1-16 7.500" stroke="currentColor" stroke-width="2.600" fill="none" stroke-linecap="round"/></svg>',
  reap: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="5" fill="currentColor"/><path d="M4 6c7-3 14-1 17 4M28 26c-7 3-14 1-17-4M5 25c-3-7-1-13 4-16M27 7c3 7 1 13-4 16" stroke="currentColor" stroke-width="2.800" fill="none" stroke-linecap="round"/></svg>',
  hammer: '<svg viewBox="0 0 32 32"><path d="M17 15 5 28" stroke="currentColor" stroke-width="3.400" stroke-linecap="round"/><path d="M13 7c4-6 12-5 15 1s0 12-5 13-7-3-9-6-3-5-1-8z" fill="currentColor"/></svg>',
  slap: '<svg viewBox="0 0 32 32"><circle cx="11" cy="17" r="8" fill="currentColor"/><path d="M22 8l6-4M23 16h7M22 24l6 4" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>',
  ripple: '<svg viewBox="0 0 32 32"><path d="M3 26q3-9 6 0M10 26q4-15 8 0M19 26q5-23 10 0z" stroke="currentColor" stroke-width="2.600" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ball: '<svg viewBox="0 0 32 32"><circle cx="20" cy="15" r="10.500" fill="currentColor"/><path d="M15 11q3-4 7-3" stroke="#000" stroke-opacity=".35" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M2 9h5M1 16h6M3 23h6M6 29h24" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg>',
  greatsword: '<svg viewBox="0 0 32 32"><path d="M26 2 11 21" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/><path d="M6 17l9 9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M9 24l-5 5" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
}
