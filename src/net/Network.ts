import type {TaxiView} from '../../server/shared/taxi.mjs'
import type {ShopTrade} from '../ui/ShopWindow'
import {homeBarrier} from '../../server/shared/homes.mjs'
export type HomeView={locked:string[];mine?:{id:string;label:string;guests:{id:string;name:string|null}[];refund?:number;parking?:number}}
import type {TalkLine} from '../ui/TalkDialog'
import type {PhonePose} from '../character/Player'
import type {RepulsorBolt,RepulsorBeam,RepulsorImpact} from '../../server/shared/repulsor.mjs'
import type {RifleShot} from '../weapons/RifleFx'
import type {BowDart} from '../weapons/BowFx'
import type {BladeImpact} from '../weapons/BladeImpactFx'
import type {FlightMode} from '../../server/shared/flight.mjs'
import type {Apparel} from '../../server/shared/apparel.mjs'
import type {CoinThrow} from '../../server/shared/plaza-interactions.mjs'
import type {Paint,Hook} from '../../server/shared/equipment.mjs'
import type {Arrow} from '../../server/shared/arrow.mjs'
import type {WeaponName,Stars} from '../../server/shared/weapons.mjs'
import type {Appearance} from '../../server/shared/characters.mjs'
import type {PropSnapshot} from '../../server/shared/props.mjs'
import type {RideMotion} from '../../server/shared/cars.mjs'
import type {ChiefVisit} from '../../server/shared/chief-gift.mjs'
import {createMirror,applyFrame,type Frame,type FarMark} from '../../server/shared/netsync.mjs'
export type CarSnapshot={b1?:boolean;id:number;kind?:string;display?:boolean;x:number;z:number;yaw:number;speed?:number;vx?:number;vz?:number;spin?:number;horn?:boolean;highBeam?:boolean;cabinLight?:boolean;crashes?:number;crash?:number;heldBy?:string|null
 // 내 차: the owner's duck id and name (public cars: null). auto: where it drives itself to (자율 주행).
 owner?:string|null;ownerName?:string|null;parkedAt?:unknown;frontSeats?:[boolean,boolean];course?:number;auto?:{goal:[number,number];route:[number,number][];at?:number}|null;taxi?:TaxiView
 // 버스 노선 (shared/buses.mjs): its line number and the stop it waits at (null on the way).
 line?:number;lineColor?:string;busStop?:{number:number;name:string}|null}&RideMotion
export interface PlayerCommand {
 x:number; z:number; yaw:number; run:boolean; dodge:boolean; attack:boolean; jump:boolean; interact:boolean
 weapon:WeaponName; sequence:number; jumpId?:number; interactId?:number; useYaw?:number; board?:boolean; vehicleSeat?:number; horn?:boolean; hornTap?:boolean; highBeam?:boolean; roast?:boolean; eat?:boolean; cocoa?:boolean; donate?:boolean; boardFlip?:boolean; boardRing?:boolean; boardStart?:boolean; boardAct?:string; dialogNext?:number
 clothing?:Apparel
 appearance?:Appearance
 beamHeld?:boolean;beamRelease?:boolean;rayAim?:[number,number,number];rayPitch?:boolean
 rolling?:boolean;tool?:string;toolUse?:boolean;toolHeld?:boolean;toolAim?:[number,number,number];arrowTarget?:string;arrowSteer?:[number,number,number];flightUp?:boolean;flightDown?:boolean
 // Driving: gas +1 W / -1 S, steer +1 D / -1 A.
 gas?:number; steer?:number
 // 워터 놀이터: Space held at a water cannon fires it.
 fire?:boolean
 // Skill cast (one-shot): skill id and ground target.
 cast?:string; tx?:number; tz?:number
 // 네트워크: the last frame applied (HTTP polling; -1 asks for everything), and 망원경 looking far off.
 got?:number; farView?:boolean
 // A chat line (one per request) and the newest chat message id already shown.
 chat?:string; seen?:number; chatRequest?:number
 // Who the line is for: 'party' (the party's chat) or a friend's account id (a talk with them).
 chatTo?:string
 // Buy one shop item (by goods id) at the counter you stand at.
 buy?:string
 // 정글 잡화상: how many of each hide to sell.
 sellHides?:{tiger:number;leopard:number;bear:number}
 // 감정표현 (one-shot): which one to play.
 emote?:string
 // 내 차 to call out (gear id), a spot to drive to (null: stop) and an order for a 비서봇.
 phone?:PhoneAction;phoneOpen?:boolean;phonePose?:PhonePose;questDrop?:number;clerkQuest?:string;callCar?:string;parkCar?:{car:string;spot:number};homeGuests?:string[];sellHome?:boolean;autoDrive?:[number,number]|null;assistant?:AssistantOrder;aiduck?:DuckOrder;mansion?:MansionAction
}
// AI 오리 창 (src/ui/DuckMenu.ts): take a free one, tell yours to follow or wait, send it home.
export type DuckOrder={no:number;order:'take'|'follow'|'stay'|'release'}
export type AssistantOrder={id:string;order:'hire'|'follow'|'stay'|'guard'|'unguard'|'fire'|'fetch'|'wheel'|'nowheel';car?:string}
export type AssistantView={desk:number;owner:string|null;mine:boolean;left?:number|null;order:'follow'|'stay';guard:boolean;wheel:boolean;price:number}
// by: the speaker's player id (for the speech bubble); system: a reply to a command.
// bubbleOnly: someone else's private NPC line — shown as a speech bubble, kept out of the chat box.
// A 마시멜로 or 코코아 cup lying where someone dropped it (age: ms since).
export type QuestEntry={id:number;title:string;goal:string;giver:string;reward:number;rewardItem?:string;done:boolean;repeat?:boolean;x:number;z:number}
export type BoardCard={fruit:'banana'|'strawberry'|'lime'|'plum';count:number}
export type BoardView=HalliView|YachtView
export type YachtView={table:number;name:string;game:'yacht';phase:'waiting'|'playing'|'over';seated:number;host:{id:string;name:string;me:boolean}|null;canStart:boolean
 round:number;rounds:number;dice:number[];held:boolean[];rolls:number;rollsLeft:number;rollSeq:number;turnLeft:number
 players:{slot:number;id:string;name:string;scores:Partial<Record<string,number|null>>;upper:number;bonus:number;total:number;out:boolean;left:boolean;turn:boolean;me:boolean}[]
 last:{seq:number;name:string;cat:string;points:number;me:boolean}|null;winner:{id:string;name:string;total:number;tie:boolean}|null}
export type HalliView={table:number;name:string;game:'halligalli';phase:'waiting'|'playing'|'over';flipIn:number;turnLeft:number;late:boolean;seated:number;host:{id:string;name:string;me:boolean}|null;canStart:boolean
 players:{slot:number;id:string;name:string;closed:number;open:number;top:BoardCard|null;flipping:boolean;out:boolean;left:boolean;turn:boolean;me:boolean}[]
 bell:{seq:number;id:string;name:string;ok:boolean;fruit:string|null;me:boolean;follow?:string[]}|null;winner:{id:string;name:string;cards:number}|null}
export type Drop={id:number;kind:'cocoa'|'marshmallow';treat?:'burger'|'chicken'|'churros';x:number;y:number;z:number;yaw:number;toss?:number;lift?:number;roast:number;full:boolean;age:number}
// 장난감 도구 (server/game/gadgets.mjs).
export type ToyPortal={id:number;owner:string;color:'blue'|'orange';x:number;y:number;z:number;nx:number;nz:number;floor:boolean;paired:boolean}
export type ToyBanana={id:number;x:number;y:number;z:number;yaw:number}
export type ToyEvent={id:number;kind:'rewind'|'decoy'|'pop'|'poof'|'blast'|'slip'|'shot'|'fizzle'|'pass';who?:string;x?:number;y?:number;z?:number;color?:'blue'|'orange';from?:[number,number,number];to?:[number,number,number];path?:[number,number,number][]}
export type RewindTarget={x:number;y:number;z:number;age:number}
export type MansionAction={floor:number}|{car:string;bay:number}
export type MansionElevator={floor:number;target:number|null;phase:'idle'|'opening'|'open'|'closing'|'moving';y:number;opening:number;queue:number[]}
export type LiftSite='mansion'|`mansion${number}`|'observatory'|`apartment${number}`
export type MansionState={estateLifts?:MansionElevator[];water:boolean[];villaWater?:boolean[];bays:boolean[];elevator?:MansionElevator;observatoryElevator?:MansionElevator;apartmentElevators?:MansionElevator[];apartmentTv?:boolean[];lift:MansionElevator|null;liftSite?:LiftSite|null}
export type Toys={portals:ToyPortal[];bananas:ToyBanana[];magnets:{who:string;t:number}[];events:ToyEvent[];rewindPreview?:RewindTarget}
// channel: 'party' (파티 채팅) or 'friend' (a talk with one friend: peer is their account id, peerName their name).
export type ChatMessage={title?:string;id:number;from:string;by?:string;text:string;system:boolean;expiresAt:number;bubbleOnly?:boolean;npc?:boolean;channel?:'party'|'friend';peer?:string;peerName?:string}
export type TrickEffect={id:number;kind:'bag'|'boomerang'|'brush'|'ink'|'rod'|'miss'|'spring'|'swap';x:number;y:number;z:number;tx:number;tz:number;left:number}
export interface PlayerSnapshot {
 title?:string;dailyDigs?:number;veinState?:number[];rock?:number
 giant?:boolean;umbrella?:boolean;heldBy?:string;carrying?:string;failedCast?:'swap'|'spring'|'carry'|'kick'|'toss';failedSeq?:number
 guest?:boolean
 phonePose?:PhonePose
 ridePush?:number
 clothing?:Apparel
 rolling?:boolean;hookLeft?:number;arrowLeft?:number;toolLeft?:number;slipped?:number;flying?:boolean;diving?:boolean;sliding?:number;ride?:number;surfing?:boolean;flightMode?:FlightMode|null;flightBoost?:number;bambooCharge?:number;hides?:number;miningLeft?:number;miningDuration?:number;mined?:import('../../server/shared/mining.mjs').Ore;oreBag?:import('../../server/shared/mining.mjs').OreBag;hideBag?:{tiger:number;leopard:number;bear:number};wildlife?:'tiger'|'leopard'|'bear';lootable?:boolean
 swept?:boolean
 fireFlash?:number;beaming?:boolean;repulsorLeft?:number;repulsorTotal?:number;rifleLeft?:number;sidearm?:'uzi'|'glock';compactReload?:number;haste?:number;akRounds?:number;akReload?:number;bowDraw?:number;bowShots?:number
 climbing?:boolean;wideRoller?:boolean;baseballDraw?:number;baseballLeft?:number
 maxHp?:number
 sitting?:number
 sittingCannon?:number
 seatWarp?:boolean
 seat?:number
 car?:number
 // Standing inside a bus: which one, and where in its own frame (side + = left, along + = front).
 bus?:number
 busSide?:number
 busAlong?:number
 appearance?:Appearance
 id:string; name:string; x:number; z:number; y:number; yaw:number; hp:number; moving:boolean; running:boolean
 dodging:boolean; dodges:number; dodgeYaw:number; jumps:number; bounces?:number; warped?:number; swingJump?:boolean; swingCarry?:number; swingCarryX?:number; vy?:number; ack:number; weapon:WeaponName; combo:number
 attack:number; hit:number; hitWeapon:WeaponName|'kick'|'jetBall'|'fall'; landed:number; cooldown:number; respawn:number; shieldLeft?:number; jetBall?:boolean; jetLeft?:number
 // Ducks the server plays itself: 'dummy' (허수아비: dealt = damage taken lately, bonks = torso hits)
 // or 'citizen' (시민봇: angry while chasing someone with its baton).
 npc?:'dummy'|'citizen'|'grandma'|'bell'|'custom'|'assistant'|'aiduck'; assistant?:AssistantView; aiduck?:{no:number;owner:string;mine:boolean;thinking:boolean;canTake:boolean;order:'follow'|'stay'|'busy';used:number}; robot?:'robot'|'attendance'|'chief'|'tips'|null; npcId?:number; monster?:'slime'|'golem'; talk?:boolean; attitude?:'gentle'|'neutral'|'hostile'; invincible?:boolean; size?:number; pose?:'stand'|'crouchCry'; dealt?:number; bonks?:number; bonkX?:number; bonkZ?:number; angry?:boolean
 casts:number; castSkill:string; castX:number; castZ:number; castFromX?:number; castFromZ?:number; frozen?:number; stealth?:number
 // Bumped when an admin gives this player something (reload the bag).
 grants?:number
 // The last 감정표현 and a count bumped each time one starts.
 emote?:string;emotes?:number
 // 마시멜로 held (roast 0 raw … 1 burnt; null: none), toasting it now, and a count bumped each
 // time one is eaten (ate: how roasted that one was).
 snack?:number|null;roasting?:boolean;eats?:number;ate?:number
 // 코코아 cup in hand: sips left (0: none), and a count bumped on each sip.
 cocoa?:number;treat?:'cocoa'|'burger'|'chicken'|'churros';sips?:number
}
type Command=Omit<PlayerCommand,'sequence'|'arrowTarget'|'arrowSteer'|'cast'|'tx'|'tz'|'chat'|'seen'|'interactId'|'chatRequest'|'appearance'|'clothing'|'buy'|'emote'>
type T3=[number,number,number]
type Cast={cast:string;tx:number;tz:number}
// One-shot presses: kept until a poll actually delivers them, even across rate limits.
const presses=['dodge','attack','toolUse','hornTap','beamRelease','eat'] as const
const idle=():Command=>({x:0,z:0,yaw:0,run:false,dodge:false,attack:false,jump:false,interact:false,weapon:'fist'})

// 휴대폰: what the phone asks the server to do, and what the server says back in each frame.
export type PhoneAction={do:'title';title:string}|{do:'ring';uid:string}|{do:'answerBell';id:number;accept:boolean}|{do:'friend';name:string}|{do:'answer';uid:string;accept:boolean}|{do:'unfriend';uid:string}
 |{do:'party'|'leave'}|{do:'invite'|'kick';id:string}|{do:'join'|'decline';party:number}|{do:'callCar';car:string}|{do:'duck';join:boolean}
 |{do:'call';uid:string;mobile?:boolean}|{do:'pickUp';accept:boolean}|{do:'hangUp'}|{do:'callTaxi'}|{do:'payTaxi'}
 |{do:'carSeats';car:string;driver:string[]|null;passenger:string[]|null}
// The AI 오리 you have taken along (no: its spot in the shop, for its orders).
export type PhoneDuck={id:string;no:number;name:string;x:number;z:number;hp:number;max:number;party:boolean;order:'follow'|'stay';thinking:boolean}
export type PhoneFriend={uid:string;name:string;state:'friend'|'incoming'|'outgoing';online:boolean;id:string|null;bot?:boolean}
export type PhoneView={title?:string;progress?:Record<string,number>;bell?:{id:number;name:string};hasBell?:boolean;notice:{text:string;ok:boolean;seq:number}|null;invites:{party:number;from:string}[];member:boolean;
 carSeats?:Record<string,{driver:string[]|null;passenger:string[]|null}>;
 party:{leader:string;members:{id:string;name:string;x:number;z:number;hp:number;max:number;duck?:boolean}[]}|null;friends:PhoneFriend[]|null;duck?:PhoneDuck|null
 // 전화: a call ringing (in: to me, out: from me), and the friend whose call was answered (talk).
 call?:{id:number;role:'in'|'out';uid:string;name:string}|null;talk?:{uid:string;name:string;seq:number}|null}
export class PlazaNetwork {
 private token=''
 private appearance?:Appearance
 private sentAppearance?:Appearance
 private clothing?:Apparel
 private sentClothing?:Apparel
 private sequence=0
 private jumpCount=0
 private pendingJumps:number[]=[]
 private interaction=0
 private pendingInteraction?:{id:number;yaw?:number;board?:boolean}
 private pendingSeat:number|undefined
 private nextPoll=0
 private busy=false
 private generation=0
 private lastCommand=idle()
 // A skill cast waiting to be delivered (survives rate limits like the presses do).
 private pendingCast?:Cast
 private pendingBuy?:string
 private pendingHides?:{tiger:number;leopard:number;bear:number}
 private pendingEmote?:string
 // Who the 욘두 화살 was sent after ('' = called home), kept with its right-click.
 private pendingArrow?:string
 private pendingCall?:string
 // 휴대폰 (server/game/phone.mjs): actions wait their turn (one every 300 ms, as the server allows).
 private phoneQueue:PhoneAction[]=[];private phoneSent=0
 phone:PhoneView|null=null;phoneOpen=false
 private pendingAuto?:[number,number]|null
 private pendingOrder?:AssistantOrder
 private pendingDuck?:DuckOrder
 private pendingMansion?:MansionAction
 // 욘두 화살 steering: the point under the cursor while the right button is held. A quick click is
 // still sent once (then the arrow flies there and comes home).
 private steer?:[number,number,number]
 private steerHeld=false
 // Chat lines waiting to go out, one per request and spaced to the server's rate limit.
 private chatQueue:{id:number;text:string;to?:string}[]=[]
 private chatRequest=0
 private chatAt=0
 private chatSeen=0
 // Called with chat messages not shown yet.
 onChat?:(messages:ChatMessage[])=>void
 onChatReset?:()=>void
 active=false
 // 통신 (shared/netsync.mjs): WebSocket first; HTTP polling with the same frames if it cannot connect.
 transport:'socket'|'poll'='socket'
 private socket:WebSocket|null=null
 private socketReady=false
 private socketFails=0
 // While polling, the socket is tried again now and then (a server restart is not a network without WebSocket).
 private socketRetryAt=0
 private resyncing=false
 private mirror=createMirror()
 // 망원경: ask for ducks and cars farther off (main.ts sets it while scoping).
 farView=false
 // People out of sight, for the map: [id, x, z, npc].
 far:FarMark[]=[]
 // A line to show on screen (서버 업데이트, 새 버전), or null to hide it.
 onNotice?:(text:string|null)=>void
 private notice:string|null=null
 private reloading=false
 // For the debug view (?net): frames and bytes received, full frames, inputs sent.
 stats={frames:0,full:0,bytes:0,sent:0,since:performance.now()}
 id=''
 players:PlayerSnapshot[]=[]
 coins:CoinThrow[]=[]
 repulsors:{bolts:RepulsorBolt[];beams:RepulsorBeam[];impacts:RepulsorImpact[];shots?:RifleShot[];darts?:BowDart[]}={bolts:[],beams:[],impacts:[]}
 tricks:TrickEffect[]=[]
 bladeHits:BladeImpact[]=[]
 gold:string|null=null
 // A quest's ending talk showing on this screen (TalkDialog), or null.
 dialog:TalkLine|null=null
 quests:QuestEntry[]=[]
 // 자선냄비 (E at the pot): my gifts and everyone's; seq goes up each time it is opened.
 charity:{mine:number;total:number;seq:number}|null=null
 // 보드게임 카페: the game at the table you sit at (null when not sitting at one).
 board:BoardView|null=null
 cars:CarSnapshot[]=[]
 // Door states; doors.knocked lists knocked-over props, which stop blocking.
 doors:number[]&{knocked?:Set<number>}=[]
 fires:boolean[]=[]
 props:PropSnapshot[]=[]
 paint:Paint[]=[]
 drops:Drop[]=[]
 // "Yes" to the grandma's cocoa, waiting to go out with the next command.
 private pendingCocoa=false
 // "Yes" to the 구세군's 100G ask.
 private pendingDonate=false
 private pendingFlip=false
 private pendingRing=false
 private pendingStart=false
 private pendingAct:string[]=[]
 // Time of day (0..1, 0 midnight) from the server, and when it arrived (performance.now()).
 day=.5
 dayAt=0
 // The carousel's angle in the last snapshot, and when it came (it turns on between them).
 spin=0
 rides={courts:[] as import('../../server/shared/playground-motion.mjs').PlaygroundPose[],swings:[0,0],swingRates:[0,0],tilt:0,tiltRate:0,turn:0,spinRate:0,cannons:[] as [number,number,number?][]}
 ridesAt=0
 spinAt=0
 parkMs=0
 winterMs=0
 winterAt=0
 parkAt=0
 // The newest answer to a purchase (id grows with each answer).
 trade:ShopTrade|null=null
 // 잠수 카펫: today's earned gold out of the day's most, while lying there with an account.
 nap:{gold:number;max:number}|null=null
 // 부동산: the homes closed to you (kept out of them) and the one you own, with its guests.
 home:HomeView|null=null
 private homeKey=''
 private barrier:((x:number,z:number,y?:number)=>boolean)|null=null
 hooks:Hook[]=[]
 toys:Toys={portals:[],bananas:[],magnets:[],events:[]}
 arrows:Arrow[]=[]
 // Bumped on every fresh snapshot so the game can reconcile exactly once per response.
 version=0
 snapshotAt=0
 playerCount:number|null=null
 mansion:MansionState={water:[],bays:[],lift:null}
 // replaced: this account signed in somewhere else; this screen stops until the page is reloaded.
 state:'joining'|'online'|'retry'|'locked'|'replaced'='joining'
 locked=false
 // Called with each command's sequence number as it is sent (for client-side prediction).
 onSend?:(sequence:number)=>void
 // Called once per join with the weapon saved on the account, before the first input goes out.
 onJoin?:(weapon:WeaponName,stars?:Stars,name?:string)=>void

 setClothing(clothing:Apparel){this.clothing=clothing}
 setAppearance(appearance:Appearance){this.appearance=appearance}
 start(appearance?:Appearance) {if(this.state==='replaced')return;this.close();if(appearance)this.appearance=appearance;this.active=true;this.nextPoll=0;this.state='joining'}
 close() {
  this.pendingJumps=[]
  this.playerCount=null
  this.pendingMansion=undefined;this.pendingClerkQuest=undefined;this.mansion={water:[],bays:[],lift:null}
  if(this.token)void this.post('leave',this.token,undefined,true).catch(()=>{})
  this.dropSocket(true)
  this.mirror=createMirror();this.far=[];this.resyncing=false
  this.sentAppearance=undefined;this.sentClothing=undefined;this.active=false;this.generation++;this.token='';this.id='';this.dialog=null;this.quests=[];this.board=null;this.pendingAct=[];this.players=[];this.cars=[];this.coins=[];this.repulsors={bolts:[],beams:[],impacts:[]};this.gold=null;this.tricks=[];this.bladeHits=[];this.paint=[];this.drops=[];this.hooks=[];this.toys={portals:[],bananas:[],magnets:[],events:[]};this.busy=false
  this.locked=false;this.fires=[];this.lastCommand=idle();this.pendingCast=undefined;this.pendingBuy=undefined;this.pendingArrow=undefined;this.pendingCall=undefined;this.phoneQueue=[];this.phone=null;this.pendingAuto=undefined;this.pendingOrder=undefined;this.pendingDuck=undefined;this.steer=undefined;this.steerHeld=false;this.pendingInteraction=undefined;this.pendingSeat=undefined;this.chatQueue=[];this.chatSeen=0;this.onChatReset?.()
 }
 say(text:string,to?:string){
  const line=text.trim().slice(0,120)
  if(!this.active||this.state==='locked'||!line||this.chatQueue.length>=4)return false
  this.chatQueue.push({id:++this.chatRequest,text:line,...(to?{to}:{})})
  return true
 }
 buy(good:string){if(this.active)this.pendingBuy=good}
 sellHides(want:{tiger:number;leopard:number;bear:number}){if(this.active)this.pendingHides=want}
 emote(id:string){if(this.active)this.pendingEmote=id}
 takeCocoa(){if(this.active)this.pendingCocoa=true}
 donate(){if(this.active)this.pendingDonate=true}
 boardFlip(){if(this.active)this.pendingFlip=true}
 boardRing(){if(this.active)this.pendingRing=true}
 boardStart(){if(this.active)this.pendingStart=true}
 // 야추 다이스: 'roll', 'hold:<0-4>' or 'score:<box>' (one a poll, in order).
 boardAct(act:string){if(this.active&&this.pendingAct.length<8)this.pendingAct.push(act)}
 aimArrow(target:string){if(this.active)this.pendingArrow=target}
 callCar(id:string){if(this.active)this.pendingCall=id}
 // 노을 마을: a car out at your own parking space; 내 집 app: who else may go in.
 private pendingPark?:{car:string;spot:number}
 private pendingGuests?:string[]
 parkCar(car:string,spot:number){if(this.active)this.pendingPark={car,spot}}
 setHomeGuests(ids:string[]){if(this.active)this.pendingGuests=ids.slice(0,30)}
 private pendingSell=false
 sellHome(){if(this.active)this.pendingSell=true}
 // 퀘스트 창의 포기 (sent once with the next input).
 private pendingDrop?:number
 private pendingClerkQuest?:string
 dropQuest(id:number){if(this.active)this.pendingDrop=id}
 clerkQuest(id:string){if(this.active)this.pendingClerkQuest=id}
 phoneAction(action:PhoneAction){if(this.active&&this.phoneQueue.length<8)this.phoneQueue.push(action)}
 autoDrive(goal:[number,number]|null){if(this.active)this.pendingAuto=goal&&[+goal[0].toFixed(1),+goal[1].toFixed(1)]}
 orderAssistant(order:AssistantOrder){if(this.active)this.pendingOrder=order}
 orderDuck(order:DuckOrder){if(this.active)this.pendingDuck=order}
 mansionAction(action:MansionAction){if(this.active)this.pendingMansion=action}
 steerArrow(at:T3|null){
  if(!this.active)return
  if(at){this.steer=[+at[0].toFixed(2),+at[1].toFixed(2),+at[2].toFixed(2)];this.steerHeld=true}else this.steerHeld=false
 }
 cast(skill:string,tx:number,tz:number){if(this.active)this.pendingCast={cast:skill,tx:+tx.toFixed(2),tz:+tz.toFixed(2)}}
 update(now:number,command:Command) {
  if(!this.active)return
  if(command.jump&&this.pendingJumps.length<3)this.pendingJumps.push(++this.jumpCount)
  if(command.interact&&this.pendingInteraction===undefined){
   this.pendingInteraction={id:++this.interaction,yaw:command.useYaw,board:command.board}
  }
  if(command.vehicleSeat!==undefined)this.pendingSeat=command.vehicleSeat
  const merged={...command}
  for(const key of presses)merged[key]=Boolean(this.lastCommand[key]||command[key])
  // The 포탈건's aim goes with its click, even when the click is sent with a later frame.
  merged.toolAim=command.toolAim??this.lastCommand.toolAim
  if(merged.toolUse&&this.lastCommand.tool===command.tool&&!command.rayAim&&this.lastCommand.rayAim){
   merged.rayAim=this.lastCommand.rayAim
   merged.rayPitch=this.lastCommand.rayPitch
  }
  this.lastCommand=merged
  this.poll(now)
 }
 poll(now:number){
  if(!this.active||this.busy||now<this.nextPoll)return
  this.busy=true
  // A steady 20 a second on average (calls come from both the frame loop and a 50 ms timer), never closer than 30 ms.
  this.nextPoll=Math.max(now+30,this.nextPoll+50)
  void this.exchange(this.generation)
 }
 private post(route:string,token:string,body?:PlayerCommand|{appearance?:Appearance;clothing?:Apparel;autoGuest:true},keepalive=false) {
  return fetch('/api/plaza/'+route,{method:'POST',credentials:'same-origin',keepalive,
   signal:keepalive?undefined:AbortSignal.timeout(2500),
   headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined})
 }
 async visitChief():Promise<ChiefVisit>{
  const response=await this.post('chief',this.token)
  if(!response.ok)throw new Error(String(response.status))
  return await response.json() as ChiefVisit
 }
 private requeue(generation:number,command:PlayerCommand){
  if(generation!==this.generation)return
  for(const key of presses)this.lastCommand[key]||=command[key]===true
  this.lastCommand.toolAim??=command.toolAim
  if(command.jumpId!==undefined)this.pendingJumps.unshift(command.jumpId)
  if(command.interactId!==undefined&&this.pendingInteraction===undefined)
   this.pendingInteraction={id:command.interactId,yaw:command.useYaw,board:command.board}
  if(this.pendingSeat===undefined)this.pendingSeat=command.vehicleSeat
  if(command.buy&&!this.pendingBuy)this.pendingBuy=command.buy
  if(command.cocoa)this.pendingCocoa=true
  if(command.donate)this.pendingDonate=true
  if(command.boardFlip)this.pendingFlip=true
  if(command.boardRing)this.pendingRing=true
  if(command.boardStart)this.pendingStart=true
  if(command.boardAct)this.pendingAct.unshift(command.boardAct)
  if(command.emote&&!this.pendingEmote)this.pendingEmote=command.emote
  if(command.arrowTarget!==undefined&&this.pendingArrow===undefined)this.pendingArrow=command.arrowTarget
  if(command.callCar&&!this.pendingCall)this.pendingCall=command.callCar
  if(command.parkCar&&!this.pendingPark)this.pendingPark=command.parkCar
  if(command.homeGuests&&!this.pendingGuests)this.pendingGuests=command.homeGuests
  if(command.autoDrive!==undefined&&this.pendingAuto===undefined)this.pendingAuto=command.autoDrive
  if(command.assistant&&!this.pendingOrder)this.pendingOrder=command.assistant
  if(command.aiduck&&!this.pendingDuck)this.pendingDuck=command.aiduck
  if(command.mansion&&!this.pendingMansion)this.pendingMansion=command.mansion
  if(command.arrowSteer&&!this.steer)this.steer=command.arrowSteer
  if(command.cast&&!this.pendingCast)this.pendingCast={cast:command.cast,tx:command.tx!,tz:command.tz!}
  if(command.chat&&command.chatRequest!==undefined){this.chatQueue.unshift({id:command.chatRequest,text:command.chat,...(command.chatTo?{to:command.chatTo}:{})});this.chatAt=0}
 }
 private async exchange(generation:number) {
  try {
   if(!this.token) {
    const appearance=this.appearance,clothing=this.clothing
    const res=await this.post('join','',{appearance,clothing,autoGuest:true})
    if(res.status===423){
     if(generation!==this.generation)return
     this.locked=true;this.state='locked';this.players=[];this.chatQueue=[];this.nextPoll=performance.now()+1500
     return
    }
    if(!res.ok)throw Error('Join unavailable')
    const entry=await res.json() as {token:string;id:string;weapon?:WeaponName;name?:string;stars?:Stars;chatCursor?:number;locked?:boolean;build?:string|null}
    if(generation!==this.generation){void this.post('leave',entry.token,undefined,true).catch(()=>{});return}
    this.token=entry.token;this.id=entry.id;this.sequence=0;this.sentAppearance=appearance;this.sentClothing=clothing
    this.locked=entry.locked===true
    this.chatSeen=entry.chatCursor??0;this.onChatReset?.()
    this.mirror=createMirror();this.resyncing=false
    if(entry.weapon){this.lastCommand.weapon=entry.weapon;this.onJoin?.(entry.weapon,entry.stars,entry.name)}
    if(this.checkBuild(entry.build))return
   }
   if(this.transport==='socket'){
    // Until the socket is up nothing is taken out of the queues: presses wait for it.
    if(!this.socketReady){this.connect(generation);return}
    const socket=this.socket!
    // A slow line: wait rather than pile inputs up behind it.
    if(socket.bufferedAmount>4096)return
    const command=this.nextCommand()
    try{socket.send(JSON.stringify({t:'i',...command}))}
    catch(error){this.requeue(generation,command);throw error}
    this.stats.sent++
    if(command.appearance)this.sentAppearance=command.appearance
    if(command.clothing)this.sentClothing=command.clothing
    return
   }
   if(!this.socket&&performance.now()>=this.socketRetryAt){this.socketRetryAt=performance.now()+30000;this.connect(generation)}
   const command=this.nextCommand()
   command.got=this.resyncing?-1:this.mirror.seq
   let res:Response
   try{res=await this.post('input',this.token,command)}
   catch(error){this.requeue(generation,command);throw error}
   this.stats.sent++
   if(generation!==this.generation)return
   if(res.status===429){this.requeue(generation,command);return}
   if(res.status===401){this.expired();throw Error('Session expired')}
   if(res.status===409){this.replacedHere();return}
   if(!res.ok)throw Error('Connection unavailable')
   const text=await res.text()
   if(generation!==this.generation)return
   if(command.appearance)this.sentAppearance=command.appearance
   if(command.clothing)this.sentClothing=command.clothing
   this.stats.bytes+=text.length
   this.receive(JSON.parse(text) as Frame)
  } catch {
   if(generation!==this.generation)return
   // The world stays as it was (frozen) while we try again.
   this.state='retry';this.nextPoll=performance.now()+1250
  } finally {if(generation===this.generation)this.busy=false}
 }
 // The next input to send, with whatever one-shot actions are waiting.
 private nextCommand():PlayerCommand{
  // Round floats: shorter bodies, well under the server's 1 KB limit.
  const c=this.lastCommand
  const interaction=this.pendingInteraction
  const jumpId=this.pendingJumps.shift()
  const command:PlayerCommand={...c,x:+c.x.toFixed(3),z:+c.z.toFixed(3),yaw:+c.yaw.toFixed(3),sequence:this.sequence++,...this.pendingCast,seen:this.chatSeen,jump:jumpId!==undefined,jumpId,interact:!!interaction,interactId:interaction?.id,useYaw:interaction?.yaw,board:interaction?.board,vehicleSeat:this.pendingSeat}
  this.pendingInteraction=undefined;this.pendingSeat=undefined
  this.pendingCast=undefined
  if(this.pendingBuy){command.buy=this.pendingBuy;this.pendingBuy=undefined}
  if(this.pendingHides){command.sellHides=this.pendingHides;this.pendingHides=undefined}
  if(this.pendingCocoa){command.cocoa=true;this.pendingCocoa=false}
  if(this.pendingDonate){command.donate=true;this.pendingDonate=false}
  if(this.pendingFlip){command.boardFlip=true;this.pendingFlip=false}
  if(this.pendingRing){command.boardRing=true;this.pendingRing=false}
  if(this.pendingStart){command.boardStart=true;this.pendingStart=false}
  if(this.pendingAct.length)command.boardAct=this.pendingAct.shift()
  if(this.pendingEmote){command.emote=this.pendingEmote;this.pendingEmote=undefined}
  if(this.pendingArrow!==undefined){command.arrowTarget=this.pendingArrow;this.pendingArrow=undefined}
  if(this.pendingCall){command.callCar=this.pendingCall;this.pendingCall=undefined}
  if(this.pendingPark){command.parkCar=this.pendingPark;this.pendingPark=undefined}
  if(this.pendingGuests){command.homeGuests=this.pendingGuests;this.pendingGuests=undefined}
  if(this.pendingSell){command.sellHome=true;this.pendingSell=false}
  if(this.pendingDrop!==undefined){command.questDrop=this.pendingDrop;this.pendingDrop=undefined}
  if(this.pendingClerkQuest!==undefined){command.clerkQuest=this.pendingClerkQuest;this.pendingClerkQuest=undefined}
  if(this.phoneOpen)command.phoneOpen=true
  if(this.farView)command.farView=true
  if(this.phoneQueue.length&&performance.now()-this.phoneSent>300){command.phone=this.phoneQueue.shift();if(command.phone?.do==='call')command.phone.mobile=matchMedia('(pointer: coarse)').matches;this.phoneSent=performance.now()}
  if(this.pendingAuto!==undefined){command.autoDrive=this.pendingAuto;this.pendingAuto=undefined}
  if(this.pendingOrder){command.assistant=this.pendingOrder;this.pendingOrder=undefined}
  if(this.pendingDuck){command.aiduck=this.pendingDuck;this.pendingDuck=undefined}
  if(this.pendingMansion){command.mansion=this.pendingMansion;this.pendingMansion=undefined}
  if(this.steer){command.arrowSteer=this.steer;if(!this.steerHeld)this.steer=undefined}
  if(this.appearance!==this.sentAppearance)command.appearance=this.appearance
  if(this.clothing!==this.sentClothing)command.clothing=this.clothing
  const time=performance.now()
  if(this.chatQueue.length&&time>=this.chatAt){const line=this.chatQueue.shift()!;command.chat=line.text;command.chatRequest=line.id;if(line.to)command.chatTo=line.to;this.chatAt=time+650}
  for(const key of presses)this.lastCommand[key]=false
  this.lastCommand.toolAim=undefined
  this.onSend?.(command.sequence)
  return command
 }
 // Our place in the plaza is gone (left too long, or the server restarted): join again.
 private expired(){this.token='';this.onChatReset?.();this.dropSocket();this.nextPoll=0}
 private replacedHere(){this.token='';this.active=false;this.players=[];this.chatQueue=[];this.state='replaced';this.dropSocket()}
 private dropSocket(leave=false){
  const socket=this.socket
  this.socket=null;this.socketReady=false
  if(!socket)return
  try{if(leave&&socket.readyState===WebSocket.OPEN)socket.send('{"t":"leave"}');socket.close(1000)}catch{}
 }
 private connect(generation:number){
  if(this.socket)return
  const url=(location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/plaza/ws'
  let socket:WebSocket
  try{socket=new WebSocket(url)}catch{this.transport='poll';return}
  this.socket=socket
  let opened=false
  const giveUp=setTimeout(()=>{if(!opened)socket.close()},5000)
  socket.onopen=()=>{opened=true;clearTimeout(giveUp);socket.send(JSON.stringify({t:'auth',token:this.token}))}
  socket.onmessage=event=>{
   if(socket!==this.socket||generation!==this.generation||typeof event.data!=='string')return
   this.stats.bytes+=event.data.length
   let message:{t:string;build?:string|null;reason?:string}
   try{message=JSON.parse(event.data)}catch{return}
   if(message.t==='hello'){this.checkBuild(message.build);return}
   if(message.t==='f'){this.socketReady=true;this.socketFails=0;this.transport='socket';this.receive(message as Frame);return}
   if(message.t==='expired'){this.expired();return}
   if(message.t==='replaced'){this.replacedHere();return}
   if(message.t==='bye'&&message.reason==='restart')this.announce('서버를 업데이트하는 중이에요. 잠시 후 저절로 다시 연결돼요…')
  }
  socket.onclose=()=>{
   clearTimeout(giveUp)
   if(socket!==this.socket)return
   this.socket=null;this.socketReady=false
   if(generation!==this.generation||!this.active||this.transport==='poll')return
   // Never got through three times running (a proxy or network without WebSocket): poll instead.
   if(!opened&&++this.socketFails>=3){this.transport='poll';this.socketRetryAt=performance.now()+30000}
   if(this.state==='online')this.state='retry'
   this.nextPoll=performance.now()+Math.min(3000,250*2**Math.min(4,this.socketFails))
  }
 }
 // A new page build is out (배포): reload into it, once per build.
 private checkBuild(build:string|null|undefined){
  if(!build||__BUILD_ID__==='dev'||build===__BUILD_ID__||this.reloading)return false
  let again=false
  try{again=sessionStorage.getItem('plaza-reload')===build;sessionStorage.setItem('plaza-reload',build)}catch{}
  if(again){this.announce('새 버전이 나왔어요. 새로고침(F5) 해 주세요.');return false}
  this.reloading=true
  this.announce('새 버전으로 바뀌어요. 잠시 후 새로고침합니다…')
  setTimeout(()=>{this.close();location.reload()},1500)
  return true
 }
 private announce(text:string|null){this.notice=text;this.onNotice?.(text)}
 // Ask for everything again (the debug view's button, or when frames did not line up).
 resync(){
  if(this.resyncing)return
  this.resyncing=true
  if(this.socketReady)try{this.socket!.send('{"t":"resync"}')}catch{}
 }
 private receive(frame:Frame){
  this.stats.frames++
  if(frame.full){this.stats.full++;this.resyncing=false}
  else if(frame.s!==this.mirror.seq+1){this.resync();return}
  if(!applyFrame(this.mirror,frame))this.resync()
  const now=performance.now(),top=this.mirror.top as Snapshot
  this.snapshotAt=now
  this.playerCount=top.playerCount??null
  this.mansion=top.estate??{water:[],bays:[],lift:null}
  this.locked=top.locked===true;this.tricks=top.tricks??[];this.bladeHits=top.bladeHits??[]
  this.fires=top.fires??[]
  // Clocks only when they come (the page runs them on from there).
  const sent=frame as Snapshot
  if(sent.parkMs!==undefined){this.parkMs=sent.parkMs;this.parkAt=now}
  if(sent.winterMs!==undefined){this.winterMs=sent.winterMs;this.winterAt=now}
  if(sent.rides?.swings){this.rides=sent.rides;this.ridesAt=now}
  if(sent.day!==undefined){this.day=sent.day;this.dayAt=now}
  if(sent.spin!==undefined){this.spin=sent.spin;this.spinAt=now}
  const fresh=(sent.chat??[]).filter(m=>m.id>this.chatSeen)
  if(fresh.length){
   this.chatSeen=fresh[fresh.length-1].id
   this.onChat?.(fresh.map(({remaining,...line})=>({...line,expiresAt:now+remaining})).filter(line=>line.expiresAt>now))
  }
  this.repulsors=top.repulsors??{bolts:[],beams:[],impacts:[]};this.gold=top.gold??null;this.coins=top.coins??[];this.paint=top.paint??[];this.drops=top.drops??[];this.hooks=top.hooks??[];this.toys=top.toys??{portals:[],bananas:[],magnets:[],events:[]};this.arrows=top.arrows??[]
  this.cars=[...this.mirror.cars.values()] as unknown as CarSnapshot[];this.players=[...this.mirror.players.values()] as unknown as PlayerSnapshot[];this.props=top.props??[];this.far=frame.far||frame.full?[...this.mirror.far.values()]:this.far
  this.trade=top.trade??this.trade;this.nap=top.nap??null;this.home=top.home??null
  {const key=this.home?.locked.join(',')??'';if(key!==this.homeKey){this.homeKey=key;this.barrier=homeBarrier(new Set(this.home?.locked??[]))}}
  this.dialog=top.dialog??null;this.quests=top.quests??[];this.charity=top.charity??null;this.phone=top.phone??null;this.board=top.board??null
  this.doors=Object.assign([...(top.doors??[])],{knocked:new Set(this.props.map(p=>p[0])),barred:this.barrier});this.version++;this.state='online'
  if(this.notice&&!this.reloading)this.announce(null)
 }
}
// Everything a frame can carry besides the ducks and the cars (see server/game/room.mjs personalTop, sharedTop).
type Snapshot={tricks?:TrickEffect[];estate?:MansionState;playerCount?:number;winterMs?:number;parkMs?:number;locked?:boolean;day?:number;spin?:number;rides?:PlazaNetwork['rides'];trade?:ShopTrade;nap?:{gold:number;max:number};home?:HomeView;dialog?:TalkLine|null;quests?:QuestEntry[];charity?:PlazaNetwork['charity'];phone?:PhoneView|null;board?:BoardView|null;doors?:number[];fires?:boolean[];props?:PropSnapshot[];gold?:string|null;coins?:CoinThrow[];repulsors?:PlazaNetwork['repulsors'];paint?:Paint[];arrows?:Arrow[];hooks?:Hook[];toys?:Toys;bladeHits?:BladeImpact[];drops?:Drop[];chat?:(Omit<ChatMessage,'expiresAt'>&{remaining:number})[]}
