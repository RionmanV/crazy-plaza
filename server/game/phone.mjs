import {dailyDigs} from '../shared/mining.mjs'
import {canWear} from '../shared/titles.mjs'
// 휴대폰 (src/ui/Phone.ts): friends, gold to a friend, parties and the paid 내 차 호출.
// Friends and gold are kept by the store (DB 043); parties live only while the server runs.
// The client sends one action at a time ({do:'friend', name} …) and sees the result in its frame
// (view): its friends (who is online), its party, invitations, and a short notice.
import {squareTips,mobileTips} from '../shared/tips.mjs'
const tipsBot='square-tips'
const tipsFriend={uid:tipsBot,name:'꿀팁봇',state:'friend',online:true,id:null,bot:true}
export const carCallPrice=100
export const partyMax=6
// 전화: a call rings this long before it counts as missed.
export const callRing=20000

// duckOf: the AI 오리 a player has taken along (aiduck.mjs), or null. It can be put in its owner's
// party (no invitation to answer) and leaves it with them.
export function createPhone({clock=Date.now,players,reply,setGold,spending,store,callCar,carSeats,setCarSeats,duckOf=()=>null,now=()=>Date.now()}){
 const friendLists=new Map(),loading=new Set()
 const isFriend=(owner,uid)=>!!friendLists.get(owner)?.some(f=>f.uid===uid&&f.state==='friend')
 const savingSeats=new Set()
 const parties=new Map(),invites=new Map()
 let partySerial=0
 const byId=id=>{for(const p of players.values())if(p.id===id&&!p.npc)return p;return null}
 const byUid=uid=>{for(const p of players.values())if(p.uid===uid&&!p.npc)return p;return null}
 // A party member: a player, or an AI 오리 while its owner is in the same party.
 const memberById=(id,party)=>{
  for(const p of players.values()){
   if(p.id!==id)continue
   if(!p.npc)return p
   if(p.npc==='aiduck'&&p.ownerUid&&party&&[...party.members].some(m=>{const o=byId(m);return o&&o.uid===p.ownerUid}))return p
  }
  return null
 }
 const notify=(player,text,ok=true)=>{player.phoneNotice={text,ok,seq:(player.phoneNotice?.seq??0)+1}}
 // 전화 (friends on the plaza): player.call = {id, role: 'out' (calling) | 'in' (ringing), peer
 // (the other duck's id), uid and name (the other's account), until}. Answered, both get
 // player.phoneTalk = {uid, name, seq}: their screens open the 1:1 talk with each other.
 let callSerial=0
 const peerOf=player=>{const c=player.call;if(!c)return null;const p=byId(c.peer);return p&&p.call?.id===c.id?p:null}
 function endCall(player,mine,theirs,ok=false){
  const other=peerOf(player);player.call=null
  if(mine)notify(player,mine,ok)
  if(other){other.call=null;if(theirs)notify(other,theirs,ok)}
 }
 // Said on the phone and in chat (the phone is closed once the car is called).
 const tell=(player,text,ok)=>{notify(player,text,ok);reply(player,text)}
 const member=player=>player.uid&&!player.guest&&store
 function load(uid){
  if(!store||!uid||loading.has(uid))return
  loading.add(uid)
  Promise.resolve().then(()=>store.friends(uid)).then(list=>friendLists.set(uid,list),()=>{}).finally(()=>loading.delete(uid))
 }
 // A spend of gold for one account at a time (the same guard as the fountain and the shop).
 function spend(player,work){
  if(spending.has(player.uid))return notify(player,'처리 중이에요. 잠시 후 다시 해 보세요.',false)
  spending.add(player.uid)
  Promise.resolve().then(work).catch(()=>notify(player,'지금은 할 수 없어요. 잠시 후 다시 해 보세요.',false)).finally(()=>spending.delete(player.uid))
 }
 function partyOf(player){
  const party=parties.get(player.party)
  if(!party||!party.members.has(player.id)){player.party=undefined;return null}
  return party
 }
 function leaveParty(player,text='파티에서 나왔어요.'){
  const party=partyOf(player);if(!party)return
  party.members.delete(player.id);player.party=undefined
  // Their AI 오리 goes with them.
  const duck=!player.npc&&duckOf(player.uid)
  if(duck&&party.members.has(duck.id)){party.members.delete(duck.id);duck.party=undefined}
  if(party.leader===player.id)party.leader=[...party.members].find(byId)
  const left=[...party.members].map(byId).filter(Boolean)
  if(left.length<1||!party.leader)parties.delete(party.id)
  for(const p of left)notify(p,player.name+' 님이 파티에서 나갔어요.')
  if(text)notify(player,text)
 }
 const actions={
  async title(p,{title}){
   if(!p.uid||!store?.wearTitle||p.savingTitle||!canWear(title,p.honors))return
   p.savingTitle=true
   try{
    if(await store.wearTitle(p.uid,title)){
     p.title=title
     notify(p,title?'['+title+'] 칭호를 달았어요.':'칭호를 해제했어요.')
    }else notify(p,'아직 사용할 수 없는 칭호예요.',false)
   }catch{notify(p,'칭호를 저장하지 못했어요.',false)}
   finally{p.savingTitle=false}
  },
  // Friends (accounts only: a guest has no friends to keep).
  friend(player,{name}){
   if(!member(player))return notify(player,'친구는 구글 계정으로 입장해야 쓸 수 있어요.',false)
   const wanted=String(name??'').trim()
   if(!/^[가-힣A-Za-z0-9_]{2,12}$/.test(wanted))return notify(player,'닉네임을 정확히 적어 주세요. (2~12자)',false)
   if(wanted===tipsFriend.name&&store.setTipsFriend){
    Promise.resolve().then(()=>store.setTipsFriend(player.uid,true)).then(()=>{
     player.tipsFriend=true;notify(player,'꿀팁봇과 친구가 됐어요!')
    },()=>notify(player,'친구 등록을 저장하지 못했어요.',false))
    return
   }
   Promise.resolve().then(()=>store.requestFriend(player.uid,wanted)).then(r=>{
    const text={sent:r.name+' 님에게 친구 요청을 보냈어요.',accepted:r.name+' 님과 친구가 됐어요!',already:'이미 친구이거나 요청을 보냈어요.',
     self:'나 자신은 친구로 추가할 수 없어요.',none:'그런 닉네임의 회원이 없어요.',guest:'친구는 구글 계정으로 입장해야 쓸 수 있어요.',full:'친구는 100명까지예요.'}[r.status]
    notify(player,text??'친구를 추가하지 못했어요.',r.status==='sent'||r.status==='accepted')
    load(player.uid)
    if(r.uid){load(r.uid);const other=byUid(r.uid);if(other&&r.status==='sent')notify(other,player.name+' 님이 친구 요청을 보냈어요.')
     if(other&&r.status==='accepted')notify(other,player.name+' 님과 친구가 됐어요!')}
   },()=>notify(player,'친구를 추가하지 못했어요. 잠시 후 다시 해 보세요.',false))
  },
  answer(player,{uid,accept}){
   if(!member(player)||typeof uid!=='string')return
   Promise.resolve().then(()=>store.answerFriend(player.uid,uid,accept===true)).then(ok=>{
    const name=friendLists.get(player.uid)?.find(f=>f.uid===uid)?.name??'상대'
    if(ok)notify(player,accept?name+' 님과 친구가 됐어요!':'친구 요청을 거절했어요.')
    load(player.uid);load(uid)
    const other=byUid(uid);if(ok&&accept&&other)notify(other,player.name+' 님이 친구 요청을 받았어요!')
   },()=>notify(player,'처리하지 못했어요.',false))
  },
  unfriend(player,{uid}){
   if(!member(player)||typeof uid!=='string')return
   if(uid===tipsBot&&store.setTipsFriend){
    Promise.resolve().then(()=>store.setTipsFriend(player.uid,false)).then(()=>{
     player.tipsFriend=false;notify(player,'꿀팁봇을 친구 목록에서 지웠어요.')
    },()=>notify(player,'처리하지 못했어요.',false))
    return
   }
   Promise.resolve().then(()=>store.removeFriend(player.uid,uid)).then(()=>{notify(player,'친구 목록에서 지웠어요.');load(player.uid);load(uid)},()=>notify(player,'처리하지 못했어요.',false))
  },
  carSeats(player,{car,driver,passenger}){
   if(!member(player)||!setCarSeats)return
   const valid=ids=>Array.isArray(ids)&&ids.length<=100&&ids.every(uid=>typeof uid==='string'&&isFriend(player.uid,uid))
   if(driver!==null&&!valid(driver)||passenger!==null&&!valid(passenger))return notify(player,'좌석에 허용할 친구 목록을 다시 선택해 주세요.',false)
   if(savingSeats.has(player.uid))return notify(player,'좌석 설정을 저장하고 있어요.',false)
   savingSeats.add(player.uid)
   Promise.resolve().then(()=>setCarSeats(player,car,{driver:driver&&[...new Set(driver)],passenger:passenger&&[...new Set(passenger)]}))
    .then(ok=>notify(player,ok?'탑승 설정을 저장했어요.':'보유한 차만 설정할 수 있어요.',ok),()=>notify(player,'탑승 설정을 저장하지 못했어요.',false))
    .finally(()=>savingSeats.delete(player.uid))
  },
  // 전화: ring an online friend (their screen shows the call and plays a ringtone).
  call(player,{uid,mobile}){
   if(!member(player)||typeof uid!=='string')return
   if(player.call)return notify(player,'이미 통화 중이에요.',false)
   if(uid===tipsBot&&player.tipsFriend){
    player.call={id:++callSerial,role:'out',uid,mobile:mobile===true,name:tipsFriend.name,until:now()+950}
    return
   }
   const other=byUid(uid)
   if(!friendLists.get(player.uid)?.some(f=>f.uid===uid&&f.state==='friend'))return notify(player,'친구에게만 전화할 수 있어요.',false)
   if(!other)return notify(player,'지금 접속하지 않은 친구예요.',false)
   if(other.call)return notify(player,other.name+' 님은 지금 통화 중이에요.',false)
   const id=++callSerial,until=now()+callRing
   player.call={id,role:'out',peer:other.id,uid,name:other.name,until}
   other.call={id,role:'in',peer:player.id,uid:player.uid,name:player.name,until}
  },
  pickUp(player,{accept}){
   const c=player.call,other=peerOf(player)
   if(!c||c.role!=='in')return
   if(!other){player.call=null;return}
   if(accept!==true)return endCall(player,'','📵 '+player.name+' 님이 전화를 받지 않았어요.',false)
   player.call=null;other.call=null
   for(const [p,q] of [[player,other],[other,player]]){p.phoneTalk={uid:q.uid,name:q.name,seq:(p.phoneTalk?.seq??0)+1};notify(p,'📞 '+q.name+' 님과 통화를 시작했어요.')}
  },
  hangUp(player){
   if(player.call?.role==='out')endCall(player,'전화를 끊었어요.','📞 '+player.name+' 님의 부재중 전화가 있어요.',true)
  },
  // Parties: up to six ducks; the one who made it invites, anyone can leave.
  party(player){
   if(partyOf(player))return notify(player,'이미 파티에 있어요.',false)
   const id=++partySerial;parties.set(id,{id,leader:player.id,members:new Set([player.id])});player.party=id
   notify(player,'파티를 만들었어요. 친구나 근처 사람을 초대해 보세요.')
  },
  invite(player,{id}){
   const party=partyOf(player)??(actions.party(player),partyOf(player))
   const other=byId(id)
   if(!party||!other||other===player)return notify(player,'초대할 사람을 찾지 못했어요.',false)
   if(party.members.size>=partyMax)return notify(player,'파티는 '+partyMax+'명까지예요.',false)
   if(partyOf(other)===party)return notify(player,other.name+' 님은 이미 파티에 있어요.',false)
   const list=invites.get(other.id)??[]
   if(!list.some(i=>i.party===party.id))list.push({party:party.id,from:player.name})
   invites.set(other.id,list.slice(-5))
   notify(player,other.name+' 님을 파티에 초대했어요.');notify(other,player.name+' 님이 파티에 초대했어요.')
  },
  join(player,{party:id}){
   const list=invites.get(player.id)??[],invite=list.find(i=>i.party===id)
   invites.set(player.id,list.filter(i=>i!==invite))
   const party=parties.get(id)
   if(!invite||!party)return notify(player,'이미 사라진 파티예요.',false)
   if(party.members.size>=partyMax)return notify(player,'파티가 가득 찼어요.',false)
   if(partyOf(player))leaveParty(player,'')
   party.members.add(player.id);player.party=id
   for(const m of party.members){const p=byId(m);if(p&&p!==player)notify(p,player.name+' 님이 파티에 들어왔어요.')}
   notify(player,'파티에 들어왔어요.')
  },
  decline(player,{party:id}){invites.set(player.id,(invites.get(player.id)??[]).filter(i=>i.party!==id))},
  leave(player){leaveParty(player)},
  // AI 오리: put your own duck in your party (making one if you have none), or take it out.
  duck(player,{join}){
   const duck=duckOf(player.uid)
   if(!duck)return notify(player,'같이 다니는 AI 오리가 없어요.',false)
   if(join===false){
    const party=partyOf(player)
    if(!party||!party.members.has(duck.id))return
    party.members.delete(duck.id);duck.party=undefined
    for(const m of party.members){const p=byId(m);if(p)notify(p,duck.name+'(이)가 파티에서 나갔어요.')}
    return
   }
   const party=partyOf(player)??(actions.party(player),partyOf(player))
   if(!party)return
   if(party.members.has(duck.id))return notify(player,duck.name+'(은)는 이미 파티에 있어요.',false)
   if(party.members.size>=partyMax)return notify(player,'파티는 '+partyMax+'명까지예요.',false)
   party.members.add(duck.id);duck.party=party.id
   for(const m of party.members){const p=byId(m);if(p)notify(p,duck.name+'(이)가 파티에 들어왔어요. 꽥!')}
  },
  kick(player,{id}){
   const party=partyOf(player),other=memberById(id,party)
   if(!party||party.leader!==player.id||!other||partyOf(other)!==party||other===player)return
   leaveParty(other,'파티에서 내보내졌어요.')
  },
  // 내 차 호출: costs carCallPrice; given back when the car could not come (no room, not owned).
  callCar(player,{car}){
   if(typeof car!=='string')return
   if(!player.gear.has(car))return tell(player,'가지고 있는 차가 아니에요.',false)
   if(player.respawnAt||player.car>=0||player.bus>=0||player.sitting>=0)return tell(player,'걸어 다닐 때만 차를 부를 수 있어요.',false)
   if(!store||!player.uid){callCar(player,car);return}
   spend(player,()=>store.spendGold(player.uid,carCallPrice).then(gold=>{
    if(gold==null)return tell(player,'차를 부르려면 '+carCallPrice+'G가 필요해요.',false)
    setGold(player.uid,gold)
    if(callCar(player,car))return notify(player,'차를 불렀어요. ('+carCallPrice+'G)')
    return Promise.resolve(store.giveGold?.(player.uid,carCallPrice,"차량 호출 환불")).then(back=>{if(back!=null)setGold(player.uid,back);tell(player,'차를 부르지 못해 '+carCallPrice+'G를 돌려드렸어요.',false)})
   }))
  },
 }
 return {
  act(player,action,time){
   if(!action||typeof action!=='object'||typeof action.do!=='string'||!Object.hasOwn(actions,action.do))return
   if((player.phoneReady??0)>time)return
   player.phoneReady=time+250
   actions[action.do](player,action)
  },
  // What the phone shows (sent in the player's frame). Friends only for members, while the phone is open.
  view(player){
   const party=partyOf(player)
   // Ducks that left the server drop out; a party whose leader left gets a new one.
   if(party){
    for(const id of party.members)if(!memberById(id,party)){party.members.delete(id);const p=[...players.values()].find(p=>p.id===id);if(p)p.party=undefined}
    if(!party.members.has(party.leader)||!byId(party.leader))party.leader=[...party.members].find(byId)
   }
   // A call nobody answered: missed (the one called is told who it was).
   if(player.call){
    const other=peerOf(player)
    if(player.call.uid===tipsBot){
     if(now()>=player.call.until){
      const tips=player.call.mobile?mobileTips:squareTips
      player.call=null
      const index=(player.lastTip??Math.floor(Math.random()*tips.length))+1
      player.lastTip=index%tips.length
      tell(player,'꿀팁봇 · '+tips[player.lastTip],true)
     }
    }else if(!other)player.call=null
    else if(now()>player.call.until){
     const [caller,callee]=player.call.role==='out'?[player,other]:[other,player]
     endCall(caller,'📵 '+callee.name+' 님이 전화를 받지 않았어요.','📞 '+caller.name+' 님의 부재중 전화가 있어요.',false)
    }
   }
   const view={
    title:player.title??'',progress:{...player.honors,crusher:player.honors?.crusher||dailyDigs(player.miner,clock())},
    notice:player.phoneNotice??null,
    call:player.call?{id:player.call.id,role:player.call.role,uid:player.call.uid,name:player.call.name}:null,
    talk:player.phoneTalk??null,
    invites:(invites.get(player.id)??[]).filter(i=>parties.has(i.party)),
    party:party?{leader:party.leader,members:[...party.members].map(id=>memberById(id,party)).filter(Boolean).map(p=>({id:p.id,name:p.name,x:Math.round(p.x),z:Math.round(p.z),hp:p.hp,max:p.maxHp,...(p.npc?{duck:true}:{})}))}:null,
    friends:null,member:!!member(player),
    ...(player.phoneOpen&&member(player)&&carSeats?{carSeats:carSeats(player)}:{}),
    duck:null,
   }
   const duck=!player.npc&&duckOf(player.uid)
   if(duck)view.duck={id:duck.id,no:duck.home,name:duck.name,x:Math.round(duck.x),z:Math.round(duck.z),hp:duck.hp,max:duck.maxHp,
    party:!!party&&party.members.has(duck.id),order:duck.plan?.kind==='stay'?'stay':'follow',thinking:!!duck.asking}
   if(member(player)){
    if(!friendLists.has(player.uid))load(player.uid)
    if(player.phoneOpen||!friendLists.has(player.uid)){
     view.friends=(friendLists.get(player.uid)??[]).map(f=>{const p=f.state==='friend'?byUid(f.uid):null;return {...f,online:!!p,id:p?.id??null}})
     if(player.tipsFriend)view.friends.push(tipsFriend)
    }else view.friends=(friendLists.get(player.uid)??[]).filter(f=>f.state==='incoming').map(f=>({...f,online:false,id:null}))
   }
   return view
  },
  refresh(uid){if(uid)load(uid)},
  isFriend,
  // 파티 채팅: the ids of everyone in the player's party (null without one).
  partyIds(player){const party=partyOf(player);return party?[...party.members].filter(id=>memberById(id,party)):null},
  // 친구 대화: the friend (by account id) if they are friends and on the plaza now.
  friendOnline(player,uid){
   if(!member(player)||uid===player.uid)return null
   if(!friendLists.get(player.uid)?.some(f=>f.uid===uid&&f.state==='friend'))return null
   return byUid(uid)
  },
  leave(player){
   leaveParty(player,'');invites.delete(player.id)
   if(player.call)endCall(player,'',player.call.role==='out'?'📞 '+player.name+' 님의 부재중 전화가 있어요.':'📵 '+player.name+' 님이 전화를 받지 않았어요.',false)
  },
 }
}
