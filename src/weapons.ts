// อาวุธและสกิล: สกิล Q E R ผูกกับอาวุธที่สวมอยู่ เปลี่ยนอาวุธ = เปลี่ยนชุดสกิล
export type SkillKey = 'q' | 'e' | 'r'
export type SkillIcon = 'guard' | 'bash' | 'slam'
export interface Skill { name: string; cd: number; text: string; icon: SkillIcon }
export interface Weapon { id: string; name: string; text: string; skills: Record<SkillKey, Skill> }

/** ค่าตัวเลขของสกิลดาบโล่ */
export const SWORD_SHIELD = {
  guardTime: 2,
  bashDmg: 40, bashSpeed: 14, bashTime: .28, bashRange: 6,
  slamDmg: 90, slamR: 3.5, slamRange: 9, slamTime: .62, slamHeight: 3.2,
}

export const WEAPONS: Record<string, Weapon> = {
  swordShield: {
    id: 'swordShield', name: 'ดาบและโล่', text: 'ดาบมือเดียวคู่โล่กลม ฟันต่อได้สามจังหวะ',
    skills: {
      q: { name: 'ยกโล่', cd: 5, icon: 'guard', text: `กันดาเมจได้ 1 ครั้งภายใน ${SWORD_SHIELD.guardTime} วิ` },
      e: { name: 'พุ่งกระแทกโล่', cd: 8, icon: 'bash', text: `พุ่งไปข้างหน้า ดาเมจ ${SWORD_SHIELD.bashDmg} ทำให้บอสเสียท่าที่กำลังง้าง (ยกเว้นตอนลอยหรือคลุ้มคลั่ง) ระหว่างพุ่งไม่โดนดาเมจ` },
      r: { name: 'กระโดดฟาดพื้น', cd: 20, icon: 'slam', text: `กระโดดไปหาเป้าแล้วฟาดลงพื้น ดาเมจ ${SWORD_SHIELD.slamDmg} รอบตัว ร่างแยกในวงแตกหมด ลอยอยู่ไม่โดนดาเมจ` },
    },
  },
}

/** ไอคอนสกิลแบบ SVG */
export const SKILL_SVG: Record<SkillIcon, string> = {
  guard: '<svg viewBox="0 0 32 32"><path d="M16 3 27 7v8c0 7-5 12-11 14C10 27 5 22 5 15V7z" fill="currentColor" opacity=".9"/><path d="M16 7v18" stroke="#000" stroke-opacity=".35" stroke-width="2"/></svg>',
  bash: '<svg viewBox="0 0 32 32"><path d="M19 4 29 8v7c0 6-4 10-10 12-6-2-10-6-10-12V8z" fill="currentColor"/><path d="M2 11h6M1 16h7M2 21h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  slam: '<svg viewBox="0 0 32 32"><path d="M16 2v17" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M11 8h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M16 23 13 19h6z" fill="currentColor"/><path d="M4 27q6-4 12 0t12 0M7 22l-3-3M25 22l3-3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
}
