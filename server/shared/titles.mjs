// The server sends progress only to the owner. A secret entry is omitted until earned.
export const titles=[
 {name:'뉴비',key:'newbie',goal:1,hint:'광장 첫걸음',color:'#73efbd',ink:'#087556',icon:'M12 20v-7Q3 14 3 5Q12 5 12 13Q12 3 21 3Q21 12 12 13M6 20h12'},
 {name:'Beta Tester',key:'beta',goal:1,hint:'베타 기간에 참여',hidden:true,color:'#ffcf69',ink:'#975006',icon:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'},
 {name:'분쇄기',key:'crusher',goal:2000,hint:'하루에 2,000회 채굴',color:'#82daff',ink:'#196bb6',icon:'M4 4q12-4 16 12L4 4ZM13 11 4 21l-2-2 9-10'},
 {name:'불사조',key:'deaths',goal:777,hint:'누적 777회 사망',color:'#ff957b',ink:'#c4402c',icon:'M12 22C1 20 5 10 7 8q0 5 3 5Q8 8 14 2c0 6 7 8 5 15q-1 4-7 5Zm0 0q-4-3 1-7 3 4-1 7Z'},
 {name:'K-PASS',key:'rides',goal:100,hint:'버스 100회 이용 · 이후 4G',color:'#aaaaff',ink:'#5146c1',icon:'M5 18V6Q5 3 12 3T19 6v12H5ZM5 12h14M8 15h1m6 0h1M7 18v3m10-3v3'},
 {name:'건물주',key:'owner',goal:1,hint:'주택 또는 아파트 소유',color:'#f7a9df',ink:'#ac367c',icon:'M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7'},
 {name:'단련',key:'dojo',goal:4,hint:'맨손 3성 · 들기 · 던지기 · 발차기',color:'#ffc085',ink:'#af5111',icon:'M3 8v8m3-11v14m12-14v14m3-11v8M6 12h12'}
]
export function canWear(title,state={}){
 if(title==='')return true
 const item=titles.find(t=>t.name===title)
 return !!item&&(item.key==='newbie'||Number(state[item.key]??0)>=item.goal)
}
