import type {WeaponName,Stars} from '../../server/shared/weapons.mjs'
import type {Appearance} from '../../server/shared/characters.mjs'
import type {PropSnapshot} from '../../server/shared/props.mjs'
export type CarSnapshot={id:number;kind?:string;x:number;z:number;yaw:number;speed?:number;vx?:number;vz?:number;spin?:number;crashes?:number;crash?:number}
export interface PlayerCommand {
 x:number; z:number; yaw:number; run:boolean; dodge:boolean; attack:boolean; jump:boolean; interact:boolean
 weapon:WeaponName; sequence:number
 // Driving: gas +1 W / -1 S, steer +1 D / -1 A.
 gas?:number; steer?:number
 // Skill cast (one-shot): skill id and ground target.
 cast?:string; tx?:number; tz?:number
 // A chat line (one per request) and the newest chat message id already shown.
 chat?:string; seen?:number
}
// by: the speaker's player id (for the speech bubble); system: a reply to a command.
export type ChatMessage={id:number;from:string;by?:string;text:string;system:boolean}
export interface PlayerSnapshot {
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
type Command=Omit<PlayerCommand,'sequence'|'cast'|'tx'|'tz'|'chat'|'seen'>
type Cast={cast:string;tx:number;tz:number}
// One-shot presses: kept until a poll actually delivers them, even across rate limits.
const presses=['dodge','attack','jump','interact'] as const
const idle=():Command=>({x:0,z:0,yaw:0,run:false,dodge:false,attack:false,jump:false,interact:false,weapon:'fist'})

export class PlazaNetwork {
 private token=''
 private appearance?:Appearance
 private sequence=0
 private nextPoll=0
 private busy=false
 private generation=0
 private lastCommand=idle()
 // A skill cast waiting to be delivered (survives rate limits like the presses do).
 private pendingCast?:Cast
 // Chat lines waiting to go out, one per request and spaced to the server's rate limit.
 private chatQueue:string[]=[]
 private chatAt=0
 private chatSeen=0
 // Called with chat messages not shown yet.
 onChat?:(messages:ChatMessage[])=>void
 active=false
 id=''
 players:PlayerSnapshot[]=[]
 cars:CarSnapshot[]=[]
 // Door states; doors.knocked lists knocked-over props, which stop blocking.
 doors:number[]&{knocked?:Set<number>}=[]
 props:PropSnapshot[]=[]
 // Bumped on every fresh snapshot so the game can reconcile exactly once per response.
 version=0
 state:'joining'|'online'|'retry'='joining'
 // Called with each command's sequence number as it is sent (for client-side prediction).
 onSend?:(sequence:number)=>void
 // Called once per join with the weapon saved on the account, before the first input goes out.
 onJoin?:(weapon:WeaponName,stars?:Stars)=>void

 start(appearance?:Appearance) {this.close();if(appearance)this.appearance=appearance;this.active=true;this.nextPoll=0;this.state='joining'}
 close() {
  if(this.token)void this.post('leave',this.token,undefined,true).catch(()=>{})
  this.active=false;this.generation++;this.token='';this.id='';this.players=[];this.cars=[];this.busy=false
  this.lastCommand=idle();this.pendingCast=undefined;this.chatQueue=[];this.chatSeen=0
 }
 say(text:string){
  const line=text.trim().slice(0,120)
  if(this.active&&line&&this.chatQueue.length<4)this.chatQueue.push(line)
 }
 cast(skill:string,tx:number,tz:number){if(this.active)this.pendingCast={cast:skill,tx:+tx.toFixed(2),tz:+tz.toFixed(2)}}
 update(now:number,command:Command) {
  if(!this.active)return
  const merged={...command}
  for(const key of presses)merged[key]=this.lastCommand[key]||command[key]
  this.lastCommand=merged
  if(this.busy||now<this.nextPoll)return
  this.busy=true
  this.nextPoll=now+50
  void this.exchange(this.generation)
 }
 private post(route:string,token:string,body?:PlayerCommand|{appearance:Appearance},keepalive=false) {
  return fetch('/api/plaza/'+route,{method:'POST',credentials:'same-origin',keepalive,
   signal:keepalive?undefined:AbortSignal.timeout(2500),
   headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined})
 }
 private requeue(generation:number,command:PlayerCommand){
  if(generation!==this.generation)return
  for(const key of presses)this.lastCommand[key]||=command[key]
  if(command.cast&&!this.pendingCast)this.pendingCast={cast:command.cast,tx:command.tx!,tz:command.tz!}
  if(command.chat){this.chatQueue.unshift(command.chat);this.chatAt=0}
 }
 private async exchange(generation:number) {
  try {
   if(!this.token) {
    const res=await this.post('join','',this.appearance?{appearance:this.appearance}:undefined)
    if(!res.ok)throw Error('Join unavailable')
    const entry=await res.json() as {token:string;id:string;weapon?:WeaponName;stars?:Stars}
    if(generation!==this.generation){void this.post('leave',entry.token,undefined,true).catch(()=>{});return}
    this.token=entry.token;this.id=entry.id;this.sequence=0
    if(entry.weapon){this.lastCommand.weapon=entry.weapon;this.onJoin?.(entry.weapon,entry.stars)}
   }
   // Round floats: shorter bodies, well under the server's 1 KB limit.
   const c=this.lastCommand
   const command:PlayerCommand={...c,x:+c.x.toFixed(3),z:+c.z.toFixed(3),yaw:+c.yaw.toFixed(3),sequence:this.sequence++,...this.pendingCast,seen:this.chatSeen}
   this.pendingCast=undefined
   const time=performance.now()
   if(this.chatQueue.length&&time>=this.chatAt){command.chat=this.chatQueue.shift();this.chatAt=time+650}
   for(const key of presses)this.lastCommand[key]=false
   this.onSend?.(command.sequence)
   let res:Response
   try{res=await this.post('input',this.token,command)}
   catch(error){this.requeue(generation,command);throw error}
   if(generation!==this.generation)return
   if(res.status===429){this.requeue(generation,command);return}
   if(res.status===401){this.token='';throw Error('Session expired')}
   if(!res.ok)throw Error('Connection unavailable')
   const snapshot=await res.json() as {players:PlayerSnapshot[];doors?:number[];cars?:CarSnapshot[];props?:PropSnapshot[];chat?:ChatMessage[]}
   if(generation!==this.generation)return
   const fresh=(snapshot.chat??[]).filter(m=>m.id>this.chatSeen)
   if(fresh.length){this.chatSeen=Math.max(...fresh.map(m=>m.id));this.onChat?.(fresh)}
   this.cars=snapshot.cars??[];this.players=snapshot.players;this.props=snapshot.props??[];this.doors=Object.assign(snapshot.doors??[],{knocked:new Set(this.props.map(p=>p[0]))});this.version++;this.state='online'
  } catch {
   if(generation!==this.generation)return
   this.players=[];this.state='retry';this.nextPoll=performance.now()+1250
  } finally {if(generation===this.generation)this.busy=false}
 }
}
