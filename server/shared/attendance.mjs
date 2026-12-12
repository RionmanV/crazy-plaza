// 출석 보상 (출석봇 in 크레이지 센터): one claim a day, seven days in a row, then it starts over.
// The day runs from 09:00 to 09:00 Korean time (UTC+9), which is midnight to midnight UTC: an
// attendance day is the UTC date. Missing a day starts the run again from day 1.
// The database keeps the real record (plaza.claim_attendance); these mirror its rules.
export const attendanceRewards = [200, 300, 300, 300, 400, 400, 500]
const dayMs = 86_400_000
export const attendanceDay = ms => Math.floor(ms / dayMs)
// When the current attendance day ends (ms): the next 09:00 in Korea.
export const attendanceEnds = ms => (attendanceDay(ms) + 1) * dayMs
// From the stored record ({streak, lastDay} or null): days already ticked in this run (0-7) and
// whether today's is taken.
export function attendanceState(record, today) {
 if (record && record.lastDay === today) return {done: record.streak, claimed: true}
 if (record && record.lastDay === today - 1 && record.streak < 7) return {done: record.streak, claimed: false}
 return {done: 0, claimed: false}
}
