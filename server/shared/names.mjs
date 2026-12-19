// Names players can type in chat commands (/give, /summon, /skill), shared by server and client.
// The first name of each list is the id used in code; the rest are aliases (Korean first).
export const weaponNames = {
 boomerang:['부메랑','boomerang'],
 pickaxe:['곡괭이','pickaxe'],
 pan:['프라이팬','pan'],
 brush:['붓펜','brush'],
 rod:['낚싯대','rod','낚시대'],
 uzi:['uzi','우지'],glock:['glock','글록','글락'],
 rifle:['rifle','소총','총'],
 ak47:['ak47','ak-47','AK-47','AK47','에이케이','기관총'],
 bow:['bow','활','활과화살'],
 roller:['roller','페인트롤러'],
 repulsor:['repulsor','리펄서','리벌서'],
 fist: ['fist', '주먹', 'fists', '맨주먹'],
 hammer: ['hammer', '망치', '나무망치'],
 toy_hammer: ['toy_hammer','toyhammer','뿅망치'],
 baton: ['baton', '경찰봉', '곤봉'],
 baseball_bat:['baseball_bat','야구방망이','야구 방망이','방망이'],
 katana: ['katana', '칼', '카타나']
}
export const vehicleNames = {
 car: ['car', '자동차', '차'],
 bike: ['bike', '오토바이', '바이크', 'motorbike'],
 bicycle: ['bicycle','자전거'],
 scooter: ['scooter','킥보드'],
 retona: ['retona', '레토나', '지프', 'jeep', '4인승'],
 cybertruck: ['cybertruck', '사이버트럭', '트럭', 'truck'],
 bus: ['bus', '버스'],
 camper:['camper','캠핑카']
}
export const skillAliases = {
 carry:['들기','carry'],toss:['던지기','toss'],kick:['발차기','kick'],
 swap:['자리바꾸기','swap'],
 giant:['거대화','giant'],
 spring:['회복의샘','spring'],
 haste:['haste','질주','이속증가'],
 lightning: ['lightning', '라이트닝', '번개'],
 wave: ['wave', '파도'],
 firework: ['firework', '폭죽', '불꽃놀이', '불꽃'],
 iceAge: ['iceage', 'ice', '아이스에이지', '아이스', '얼음', '빙결'],
 blink: ['blink', 'flash', '점멸', '순간이동', '플래시']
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
