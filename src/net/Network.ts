import type {FlightMode} from '../../server/shared/flight.mjs'
import type {Apparel} from '../../server/shared/apparel.mjs'
import type {CoinThrow} from '../../server/shared/plaza-interactions.mjs'
import type {Paint,Hook} from '../../server/shared/equipment.mjs'
import type {WeaponName,Stars} from '../../server/shared/weapons.mjs'
import type {Appearance} from '../../server/shared/characters.mjs'
import type {PropSnapshot} from '../../server/shared/props.mjs'
export type CarSnapshot={id:number;kind?:string;x:number;z:number;yaw:number;speed?:number;vx?:number;vz?:number;spin?:number;horn?:boolean;crashes?:number;crash?:number}
export interface PlayerCommand {
 x:number; z:number; yaw:number; run:boolean; dodge:boolean; attack:boolean; jump:boolean; interact:boolean
 weapon:WeaponName; sequence:number; interactId?:number; useYaw?:number; vehicleSeat?:number; horn?:boolean; hornTap?:boolean
 clothing?:Apparel
 appearance?:Appearance
 rolling?:boolean;tool?:string;toolUse?:boolean;flightUp?:boolean;flightDown?:boolean
 // Driving: gas +1 W / -1 S, steer +1 D / -1 A.
 gas?:number; steer?:number
 // Skill cast (one-shot): skill id and ground target.
 cast?:string; tx?:number; tz?:number
 // A chat line (one per request) and the newest chat message id already shown.
 chat?:string; seen?:number; chatRequest?:number
}
// by: the speaker's player id (for the speech bubble); system: a reply to a command.
export type ChatMessage={id:number;from:string;by?:string;text:string;system:boolean;expiresAt:number}
export interface PlayerSnapshot {
 clothing?:Apparel
 rolling?:boolean;hookLeft?:number;flying?:boolean;flightMode?:FlightMode|null;flightBoost?:number
 swept?:boolean
 maxHp?:number
 sitting?:number
 seat?:number
 car?:number
 appearance?:Appearance
 id:string; name:string; x:number; z:number; y:number; yaw:number; hp:number; moving:boolean; running:boolean
 dodging:boolean; dodges:number; dodgeYaw:number; jumps:number; bounces?:number; warped?:number; vy?:number; ack:number; weapon:WeaponName; combo:number
 attack:number; hit:number; hitWeapon:WeaponName; landed:number; cooldown:number; respawn:number
 casts:number; castSkill:string; castX:number; castZ:number; castFromX?:number; castFromZ?:number
 // Bumped when an admin gives this player something (reload the bag).
 grants?:number
}
type Command=Omit<PlayerCommand,'sequence'|'cast'|'tx'|'tz'|'chat'|'seen'|'interactId'|'chatRequest'|'appearance'|'clothing'>
type Cast={cast:string;tx:number;tz:number}
// One-shot presses: kept until a poll actually delivers them, even across rate limits.
const presses=['dodge','attack','jump','interact','toolUse','hornTap'] as const
const idle=():Command=>({x:0,z:0,yaw:0,run:false,dodge:false,attack:false,jump:false,interact:false,weapon:'fist'})

export class PlazaNetwork {
 private token=''
 private appearance?:Appearance
 private sentAppearance?:Appearance
 private clothing?:Apparel
 private sentClothing?:Apparel
 private sequence=0
 private interaction=0
 private pendingInteraction:number|undefined
 private pendingUseYaw:number|undefined
 private pendingSeat:number|undefined
 private nextPoll=0
 private busy=false
 private generation=0
 private lastCommand=idle()
 // A skill cast waiting to be delivered (survives rate limits like the presses do).
 private pendingCast?:Cast
 // Chat lines waiting to go out, one per request and spaced to the server's rate limit.
 private chatQueue:{id:number;text:string}[]=[]
 private chatRequest=0
 private chatAt=0
 private chatSeen=0
 // Called with chat messages not shown yet.
 onChat?:(messages:ChatMessage[])=>void
 onChatReset?:()=>void
 active=false
 id=''
 players:PlayerSnapshot[]=[]
 coins:CoinThrow[]=[]
 gold:string|null=null
 cars:CarSnapshot[]=[]
 // Door states; doors.knocked lists knocked-over props, which stop blocking.
 doors:number[]&{knocked?:Set<number>}=[]
 props:PropSnapshot[]=[]
 paint:Paint[]=[]
 hooks:Hook[]=[]
 // Bumped on every fresh snapshot so the game can reconcile exactly once per response.
 version=0
 state:'joining'|'online'|'retry'='joining'
 // Called with each command's sequence number as it is sent (for client-side prediction).
 onSend?:(sequence:number)=>void
 // Called once per join with the weapon saved on the account, before the first input goes out.
 onJoin?:(weapon:WeaponName,stars?:Stars,name?:string)=>void

 setClothing(clothing:Apparel){this.clothing=clothing}
 setAppearance(appearance:Appearance){this.appearance=appearance}
 start(appearance?:Appearance) {this.close();if(appearance)this.appearance=appearance;this.active=true;this.nextPoll=0;this.state='joining'}
 close() {
  if(this.token)void this.post('leave',this.token,undefined,true).catch(()=>{})
  this.sentAppearance=undefined;this.sentClothing=undefined;this.active=false;this.generation++;this.token='';this.id='';this.players=[];this.cars=[];this.coins=[];this.gold=null;this.paint=[];this.hooks=[];this.busy=false
  this.lastCommand=idle();this.pendingCast=undefined;this.pendingInteraction=undefined;this.pendingUseYaw=undefined;this.pendingSeat=undefined;this.chatQueue=[];this.chatSeen=0;this.onChatReset?.()
 }
 say(text:string){
  const line=text.trim().slice(0,120)
  if(!this.active||!line||this.chatQueue.length>=4)return false
  this.chatQueue.push({id:++this.chatRequest,text:line})
  return true
 }
 cast(skill:string,tx:number,tz:number){if(this.active)this.pendingCast={cast:skill,tx:+tx.toFixed(2),tz:+tz.toFixed(2)}}
 update(now:number,command:Command) {
  if(!this.active)return
  if(command.interact&&this.pendingInteraction===undefined){
   this.pendingInteraction=++this.interaction;this.pendingUseYaw=command.useYaw
  }
  if(command.vehicleSeat!==undefined)this.pendingSeat=command.vehicleSeat
  const merged={...command}
  for(const key of presses)merged[key]=Boolean(this.lastCommand[key]||command[key])
  this.lastCommand=merged
  if(this.busy||now<this.nextPoll)return
  this.busy=true
  this.nextPoll=now+50
  void this.exchange(this.generation)
 }
 private post(route:string,token:string,body?:PlayerCommand|{appearance?:Appearance;clothing?:Apparel;autoGuest:true},keepalive=false) {
  return fetch('/api/plaza/'+route,{method:'POST',credentials:'same-origin',keepalive,
   signal:keepalive?undefined:AbortSignal.timeout(2500),
   headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined})
 }
 private requeue(generation:number,command:PlayerCommand){
  if(generation!==this.generation)return
  for(const key of presses)this.lastCommand[key]||=command[key]===true
  if(command.interactId!==undefined&&this.pendingInteraction===undefined){this.pendingInteraction=command.interactId;this.pendingUseYaw=command.useYaw}
  if(this.pendingSeat===undefined)this.pendingSeat=command.vehicleSeat
  if(command.cast&&!this.pendingCast)this.pendingCast={cast:command.cast,tx:command.tx!,tz:command.tz!}
  if(command.chat&&command.chatRequest!==undefined){this.chatQueue.unshift({id:command.chatRequest,text:command.chat});this.chatAt=0}
 }
 private async exchange(generation:number) {
  try {
   if(!this.token) {
    const appearance=this.appearance,clothing=this.clothing
    const res=await this.post('join','',{appearance,clothing,autoGuest:true})
    if(!res.ok)throw Error('Join unavailable')
    const entry=await res.json() as {token:string;id:string;weapon?:WeaponName;name?:string;stars?:Stars;chatCursor?:number}
    if(generation!==this.generation){void this.post('leave',entry.token,undefined,true).catch(()=>{});return}
    this.token=entry.token;this.id=entry.id;this.sequence=0;this.sentAppearance=appearance;this.sentClothing=clothing
    this.chatSeen=entry.chatCursor??0;this.onChatReset?.()
    if(entry.weapon){this.lastCommand.weapon=entry.weapon;this.onJoin?.(entry.weapon,entry.stars,entry.name)}
   }
   // Round floats: shorter bodies, well under the server's 1 KB limit.
   const c=this.lastCommand
   const command:PlayerCommand={...c,x:+c.x.toFixed(3),z:+c.z.toFixed(3),yaw:+c.yaw.toFixed(3),sequence:this.sequence++,...this.pendingCast,seen:this.chatSeen,interactId:this.pendingInteraction,useYaw:this.pendingUseYaw,vehicleSeat:this.pendingSeat}
   this.pendingInteraction=undefined;this.pendingUseYaw=undefined;this.pendingSeat=undefined
   this.pendingCast=undefined
   if(this.appearance!==this.sentAppearance)command.appearance=this.appearance
   if(this.clothing!==this.sentClothing)command.clothing=this.clothing
   const time=performance.now()
   if(this.chatQueue.length&&time>=this.chatAt){const line=this.chatQueue.shift()!;command.chat=line.text;command.chatRequest=line.id;this.chatAt=time+650}
   for(const key of presses)this.lastCommand[key]=false
   this.onSend?.(command.sequence)
   let res:Response
   try{res=await this.post('input',this.token,command)}
   catch(error){this.requeue(generation,command);throw error}
   if(generation!==this.generation)return
   if(res.status===429){this.requeue(generation,command);return}
   if(res.status===401){this.token='';this.onChatReset?.();throw Error('Session expired')}
   if(!res.ok)throw Error('Connection unavailable')
   const snapshot=await res.json() as {players:PlayerSnapshot[];doors?:number[];cars?:CarSnapshot[];props?:PropSnapshot[];gold?:string|null;coins?:CoinThrow[];paint?:Paint[];hooks?:Hook[];chat?:(Omit<ChatMessage,'expiresAt'>&{remaining:number})[]}
   if(generation!==this.generation)return
   if(command.appearance)this.sentAppearance=command.appearance
   if(command.clothing)this.sentClothing=command.clothing
   const fresh=(snapshot.chat??[]).filter(m=>m.id>this.chatSeen)
   if(fresh.length){
    this.chatSeen=fresh[fresh.length-1].id
    const received=performance.now()
    this.onChat?.(fresh.map(({remaining,...line})=>({...line,expiresAt:time+remaining})).filter(line=>line.expiresAt>received))
   }
   this.gold=snapshot.gold??null;this.coins=snapshot.coins??[];this.paint=snapshot.paint??[];this.hooks=snapshot.hooks??[];this.cars=snapshot.cars??[];this.players=snapshot.players;this.props=snapshot.props??[];this.doors=Object.assign(snapshot.doors??[],{knocked:new Set(this.props.map(p=>p[0]))});this.version++;this.state='online'
  } catch {
   if(generation!==this.generation)return
   this.players=[];this.state='retry';this.nextPoll=performance.now()+1250
  } finally {if(generation===this.generation)this.busy=false}
 }
}
