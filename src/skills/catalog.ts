import type {SkillName} from '../../server/shared/skills.mjs'

// Icons for skills (the rules and names live in server/shared/skills.mjs).
export const skillIcons:Record<SkillName,string>={
 lightning:'<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="9" fill="#3d4f7c" stroke="#5a4428" stroke-width="2.2"/><path d="M9 14a7 6 0 0 1 9-5 8 7 0 0 1 14 3 5 5 0 0 1-2 9H11a5 5 0 0 1-2-7z" fill="#dfe7f5"/><path d="M21 18l-5 9h5l-3 9 9-12h-5l3-6z" fill="#ffe14d" stroke="#5a4428" stroke-width="1.6" stroke-linejoin="round"/></svg>'
}
