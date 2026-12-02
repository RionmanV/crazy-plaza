// Names players can type in chat commands (/give, /summon, /skill), shared by server and client.
// The first name of each list is the id used in code; the rest are aliases (Korean first).
export const weaponNames = {
 fist: ['fist', '주먹', 'fists', '맨주먹'],
 hammer: ['hammer', '뿅망치', '망치'],
 katana: ['katana', '카타나', '칼']
}
export const vehicleNames = {
 car: ['car', '자동차', '차'],
 bike: ['bike', '오토바이', '바이크', 'motorbike'],
 retona: ['retona', '레토나', '지프', 'jeep', '4인승']
}
export const skillAliases = {
 lightning: ['lightning', '라이트닝', '번개'],
 wave: ['wave', '파도'],
 firework: ['firework', '폭죽', '불꽃놀이', '불꽃']
}
// The id for a typed name (case and spaces ignored), or null.
export function resolveName(table, word) {
 const key = String(word ?? '').replace(/\s/g, '').toLowerCase()
 for (const [id, names] of Object.entries(table)) if (names.some(n => n.toLowerCase() === key)) return id
 return null
}
// Split a command line into words; "double quotes" keep spaces ("게스트 3").
export function commandWords(text) {
 return [...String(text).matchAll(/"([^"]*)"|(\S+)/g)].map(m => m[1] ?? m[2])
}
