import type {SkillName} from '../../server/shared/skills.mjs'

// Icons for skills (the rules and names live in server/shared/skills.mjs).
export const skillIcons:Record<SkillName,string>={
 lightning:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="9" fill="#3d4f7c" stroke="#5a4428" stroke-width="2.2"/><path d="M9 14a7 6 0 0 1 9-5 8 7 0 0 1 14 3 5 5 0 0 1-2 9H11a5 5 0 0 1-2-7z" fill="#dfe7f5"/><path d="M21 18l-5 9h5l-3 9 9-12h-5l3-6z" fill="#ffe14d" stroke="#5a4428" stroke-width="1.6" stroke-linejoin="round"/></svg>',
 wave:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="9" fill="#2f7fb0" stroke="#5a4428" stroke-width="2.2"/><path d="M6 31c3-11 9-18 18-18 6 0 9 4 8 8-1 3-5 4-7 2 2 0 3-2 2-4-1-1-4-1-6 1-4 4-4 9-3 11z" fill="#bfeaff" stroke="#5a4428" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 33c4-2 7 2 11 0s7 2 11 0 6 1 8 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="12" r="1.6" fill="#fff"/><circle cx="34" cy="16" r="1.2" fill="#fff"/></svg>'
}
