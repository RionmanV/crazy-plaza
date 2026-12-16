// 광장 동기화 형식 (서버 server/game/room.mjs의 frame, 클라이언트 src/net/Network.ts가 같이 씀).
//
// 서버는 사람마다 "보낸 것"을 기억해 두고, 다음 프레임에는
//  - 주변(sightRadius) 안의 사람·NPC·차만,
//  - 지난번과 달라진 칸만 보냅니다.
// 처음 접속, 재접속, 어긋났을 때(got이 다름)는 full 프레임으로 전부 다시 보냅니다.
//
// 프레임 모양: {t:'f', s:번호, full?:1, players?:{u:[...], r:[id...]}, cars?:{u:[...], r:[id...]},
//  far?:{u:[[id,x,z,npc]...], r:[id...]} (지도용: 1 m 이상 움직인 사람만), n?:[사람 수, 차 수], $d?:[지울 칸], 그 밖의 칸: 바뀐 값}
// u의 항목은 새로 보이면 전체, 이미 있으면 바뀐 칸만(+ $d: 사라진 칸 이름)입니다.

// 들어오는 거리 / 나가는 거리 (m). 시야(최대 220 m)보다 넓고, 경계에서 깜빡이지 않게 둘을 벌려 둡니다.
export const sightRadius={enter:280,exit:320}
// 망원경을 보는 동안 (카메라가 680 m까지 봄).
export const scopeRadius={enter:720,exit:760}
// 가까운 것은 매번, 먼 것은 몇 번에 한 번만 (m).
const nearRange=100,midRange=200
// 시간을 맞추는 칸: 클라이언트가 받은 시각부터 스스로 흘려 보내므로 1초에 한 번이면 충분합니다.
export const slowKeys=new Set(['day','winterMs','parkMs','spin'])
const slowEvery=1000
const checkEvery=5000
// 사람이 많이 모이면(이보다 많이 보이면) 가까운 crowdNear명만 매번, 다음 crowdMid명까지는 두 번에 한 번, 나머지는 세 번에 한 번.
const crowd=30,crowdNear=24,crowdMid=60

// 내 화면에만 쓰는 칸 (HUD의 남은 시간, 예측 보정용 ack…): 다른 사람의 항목에서는 뺍니다.
export const selfOnly=['ack','cooldown','hookLeft','toolLeft','arrowLeft','jetLeft','repulsorLeft','repulsorTotal','rifleLeft','failedCast','failedSeq','compactReload','haste','akRounds','akReload','baseballLeft','grants','respawn','bowShots','bambooCharge','hides']
// 프레임에 싣는 모양: 소수는 셋째 자리까지(1 mm, 1/1000 초), 남의 항목은 selfOnly 없이.
// castFromX/Z는 기술을 쓴 적이 없으면 비웁니다 (페이지는 x, z로 대신 씀).
export function slimEntry(entry,self=false){
 const out={}
 for(const key in entry){
  let value=entry[key]
  if(value===undefined||!self&&selfOnly.includes(key))continue
  if(typeof value==='number'&&!Number.isInteger(value)&&Number.isFinite(value))value=Math.round(value*1000)/1000
  out[key]=value
 }
 return out
}

export function createSync(){
 return {seq:0,count:0,players:new Map(),cars:new Map(),top:new Map(),far:new Map(),slowAt:-Infinity,checkAt:-Infinity}
}

// 객체 칸은 내용으로 비교합니다 (서버가 매번 새로 만드는 작은 객체들).
const same=(a,b)=>a===b||(a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'&&JSON.stringify(a)===JSON.stringify(b))

// last → next에서 바뀐 칸만. 같으면 null.
export function diffEntry(last,next){
 let out=null,gone=null
 for(const key in next){
  const value=next[key]
  if(value===undefined||same(last[key],value))continue
  ;(out??={})[key]=value
 }
 for(const key in last)if(last[key]!==undefined&&next[key]===undefined)(gone??=[]).push(key)
 if(gone)(out??={}).$d=gone
 return out
}

// 받은 항목을 이전 값에 덧씌웁니다 (클라이언트와 시험이 같이 씀).
export function patchEntry(old,change){
 const next=old?{...old,...change}:{...change}
 if(change.$d)for(const key of change.$d)delete next[key]
 delete next.$d
 return next
}

// 같은 변경(이전 공용 항목 → 새 공용 항목)은 한 번만 계산해, 그걸 받는 모든 사람에게 씁니다.
// cache는 서버가 틱마다 새로 만듭니다 (오래 들고 있으면 옛 항목들이 줄줄이 메모리에 남음).
function changeFor(cache,id,last,entry){
 const cached=cache?.get(entry)
 if(cached&&cached.from===last)return cached.out
 const change=diffEntry(last,entry),out=change&&{id,...change}
 cache?.set(entry,{from:last,out})
 return out
}

const spread=id=>{const n=typeof id==='number'?id:Number(id);return Number.isFinite(n)?Math.abs(n|0):id.length}

// 한 종류(사람 또는 차)의 바뀐 것과 사라진 것.
// all: id → 항목(공용, 틱마다 한 번 만들고 안 바뀌면 같은 객체), mine: id → 이 사람에게 맞춘 항목,
// keep: 거리와 상관없이 보낼 id.
function collect(sent,all,{x,z,radius,keep,mine,count,full,cache}){
 const u=[],seen=new Set(),changed=[]
 const enter=radius.enter*radius.enter,exit=radius.exit*radius.exit
 const near=nearRange*nearRange,mid=midRange*midRange
 for(const [id,shared] of all){
  const last=sent.get(id)
  const d2=(shared.x-x)**2+(shared.z-z)**2
  const forced=keep?.has(id)
  if(!forced&&d2>(last?exit:enter))continue
  seen.add(id)
  const entry=mine?.get(id)??shared
  if(last===entry)continue
  if(!last){u.push(entry);sent.set(id,entry);continue}
  changed.push({id,entry,last,d2,forced})
 }
 // A crowd: the nearest every time, the rest less often (the page glides them between updates).
 const ranked=seen.size>crowd
 if(ranked)changed.sort((a,b)=>a.d2-b.d2)
 changed.forEach(({id,entry,last,d2,forced},rank)=>{
  if(!full&&!forced){
   const step=Math.max(d2<near?1:d2<mid?2:3,!ranked||rank<crowdNear?1:rank<crowdMid?2:3)
   if(step>1&&(count+spread(id))%step)return
  }
  const out=changeFor(cache,id,last,entry)
  sent.set(id,entry)
  if(out)u.push(out)
 })
 const r=[]
 for(const id of sent.keys())if(!seen.has(id)){r.push(id);sent.delete(id)}
 return u.length||r.length?{...(u.length?{u}:{}),...(r.length?{r}:{})}:null
}

// 한 사람에게 보낼 프레임.
// view: {time, x, z, scope, self, players, cars, minePlayers, mineCars, keepPlayers, keepCars, top, topJson, far}
//  self: 내 항목 (매번 새로), players/cars: 공용 항목 Map, top: 칸 이름 → 값, topJson: 공용 칸의 미리 만든 JSON.
export function encodeFrame(sync,view,full=false){
 if(full){sync.players.clear();sync.cars.clear();sync.top.clear();sync.far.clear();sync.slowAt=sync.checkAt=-Infinity}
 const {time}=view
 sync.count++
 const out={t:'f',s:++sync.seq}
 if(full)out.full=1
 const radius=view.scope?scopeRadius:sightRadius
 const players=new Map(view.players)
 if(view.self)players.set(view.self.id,view.self)
 const keepPlayers=new Set(view.keepPlayers??[])
 if(view.self)keepPlayers.add(view.self.id)
 const common={x:view.x,z:view.z,radius,count:sync.count,full,cache:view.cache}
 const p=collect(sync.players,players,{...common,keep:keepPlayers,mine:view.minePlayers})
 if(p)out.players=p
 const c=collect(sync.cars,view.cars,{...common,keep:view.keepCars,mine:view.mineCars})
 if(c)out.cars=c
 const slow=full||time-sync.slowAt>=slowEvery
 if(slow)sync.slowAt=time
 let gone=null
 for(const key in view.top){
  if(slowKeys.has(key)&&!slow)continue
  const value=view.top[key]
  const json=view.topJson?.[key]??(value===undefined?undefined:JSON.stringify(value))
  const last=sync.top.get(key)
  if(json===last)continue
  if(json===undefined){sync.top.delete(key);(gone??=[]).push(key);continue}
  sync.top.set(key,json);out[key]=value
 }
 if(gone)out.$d=gone
 // 지도용: 주변 밖의 사람·NPC는 위치만, 1초에 한 번.
 if(view.far){
  // 지도용: 주변 밖의 사람·NPC 위치(1 m 단위)를 매번, 움직인 사람만.
  const u=[],shown=new Set()
  for(const mark of view.far){
   const id=mark[0]
   if(sync.players.has(id))continue
   shown.add(id)
   const last=sync.far.get(id)
   if(last&&last[1]===mark[1]&&last[2]===mark[2]&&last[3]===mark[3])continue
   sync.far.set(id,mark);u.push(mark)
  }
  const r=[]
  for(const id of sync.far.keys())if(!shown.has(id)){r.push(id);sync.far.delete(id)}
  if(u.length||r.length)out.far={...(u.length?{u}:{}),...(r.length?{r}:{})}
 }
 // 가끔 개수를 알려 주어, 클라이언트가 어긋났으면 전체를 다시 달라고 할 수 있게 합니다.
 if(full||time-sync.checkAt>=checkEvery){sync.checkAt=time;out.n=[sync.players.size,sync.cars.size]}
 return out
}

// 클라이언트 쪽 상태: 프레임을 차례로 덧씌웁니다. 어긋나면 false (전체를 다시 받아야 함).
export function createMirror(){return {seq:0,players:new Map(),cars:new Map(),top:{},far:new Map()}}
const frameKeys=new Set(['t','s','full','players','cars','far','n','$d'])
export function applyFrame(mirror,frame){
 if(frame.full){mirror.players.clear();mirror.cars.clear();mirror.top={};mirror.far.clear()}
 else if(frame.s!==mirror.seq+1)return false
 mirror.seq=frame.s
 for(const [kind,map] of [['players',mirror.players],['cars',mirror.cars]]){
  const change=frame[kind]
  if(!change)continue
  for(const entry of change.u??[]){
   const old=map.get(entry.id)
   map.set(entry.id,old?patchEntry(old,entry):entry)
  }
  for(const id of change.r??[])map.delete(id)
 }
 for(const key in frame)if(!frameKeys.has(key))mirror.top[key]=frame[key]
 if(frame.$d)for(const key of frame.$d)delete mirror.top[key]
 if(frame.far){for(const mark of frame.far.u??[])mirror.far.set(mark[0],mark);for(const id of frame.far.r??[])mirror.far.delete(id)}
 if(frame.n&&(frame.n[0]!==mirror.players.size||frame.n[1]!==mirror.cars.size))return false
 return true
}
