export const attendanceRewards:number[]
export function attendanceDay(ms:number):number
export function attendanceEnds(ms:number):number
export function attendanceState(record:{streak:number;lastDay:number}|null|undefined,today:number):{done:number;claimed:boolean}
