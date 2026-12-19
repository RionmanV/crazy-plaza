import {titles} from '../../server/shared/titles.mjs'
import {renderName} from './Title'
import {ownedCars,specOf,vehicleName,type OwnedCarId} from '../../server/shared/cars.mjs'
import {block,blocked,blockedNames,onBlockChange,unblock} from './Blocklist'
import type {PhoneAction,PhoneView,PhoneFriend,DuckOrder,HomeView} from '../net/Network'
import {listPhotos,deletePhoto,downloadPhoto,type Photo} from './PhotoAlbum'

// 광장 휴대폰: 사진 찍기, 갤러리, 친구 추가, 친구, 파티, 내 차 (호출 100G), AI 오리
// (데려간 오리와 1대1 대화, 파티에 넣기).
// Friends, gold and parties go through the server (server/game/phone.mjs); photos stay in this
// browser (PhotoAlbum.ts).
const apps=[
 {id:'call',name:'전화',icon:'📞'},
 {id:'camera',name:'카메라',icon:'📷'},
 {id:'gallery',name:'갤러리',icon:'🖼️'},
 {id:'friends',name:'친구',icon:'💬'},
 {id:'add',name:'친구 추가',icon:'➕'},
 {id:'titles',name:'칭호',icon:'🏅'},
 {id:'blocks',name:'차단 목록',icon:'🚫'},
 {id:'party',name:'파티',icon:'🎉'},
 {id:'cars',name:'내 차',icon:'🚗'},
 {id:'home',name:'내 집',icon:'🏠'},
 {id:'duck',name:'AI 오리',icon:'🦆'},
] as const
type AppId=typeof apps[number]['id']
type Nearby={id:string;name:string;x:number;z:number;npc?:string;guest?:boolean}
export type PhoneHost={
 owned:()=>OwnedCarId[]
 send:(action:PhoneAction)=>void
 view:()=>PhoneView|null
 gold:()=>string|null
 me:()=>{id:string;x:number;z:number}|null
 players:()=>readonly Nearby[]
 startCamera:()=>void
 talk:(uid:string,name:string)=>void
 orderDuck:(order:DuckOrder)=>void
 onOpen:()=>void
 // 내 집: the home you own (from the server's frame) and who else may go in (account ids).
 home:()=>HomeView|null
 setGuests:(uids:string[])=>void
 sellHome:()=>void
 // 전화: one ring of the ringtone (played every couple of seconds while a call rings here).
 ring:()=>void
 dial:()=>void
}
const carPrice=100
const won=(n:number|string)=>Number(n).toLocaleString('ko-KR')+'G'
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,className='',text='')=>{
 const node=document.createElement(tag);if(className)node.className=className;if(text)node.textContent=text;return node
}

export class Phone{
 private readonly root=el('section')
 private readonly screen=el('div','phone-screen')
 private readonly clock=el('span','phone-time')
 private readonly toast=el('div','phone-toast')
 private readonly badge=el('span','phone-badge')
 private app:AppId|undefined
 private carEdit?:{id:OwnedCarId;driver:Set<string>;passenger:Set<string>;driverEveryone:boolean;passengerEveryone:boolean}
 private seen=''
 private noticeSeq=0
 private photos:Photo[]=[]
 private urls:string[]=[]
 private viewing:Photo|null=null
 private toastTimer=0
 private checkedAt=0
 // 전화: the card in the corner of the screen (shown even with the phone put away): a call coming
 // in (받기 / 거절), one going out (끊기), or a short note (부재중 전화, 통화 시작).
 private readonly callCard=el('aside','phone-call')
 private callKey=''
 private ringAt=0
 private dialAt=-Infinity
 private talkSeq=-1
 private callNoteTimer=0

 constructor(private readonly trigger:HTMLButtonElement,private readonly host:PhoneHost){
  this.root.id='plaza-phone';this.root.hidden=true;this.root.setAttribute('aria-label','광장 휴대폰')
  const status=el('div','phone-status')
  const right=el('span','phone-signal');right.innerHTML='<i></i><i></i><i></i><b></b>'
  status.append(this.clock,right)
  const bar=el('nav','phone-nav');bar.setAttribute('aria-label','휴대폰 탐색')
  const back=this.button('뒤로 가기','phone-back','‹')
  const home=this.button('홈','phone-home','')
  const close=this.button('휴대폰 닫기','phone-close','×')
  back.onclick=()=>{if(this.carEdit){this.carEdit=undefined;this.render(true)}else if(this.viewing){this.viewing=null;this.render(false)}else if(this.app==='add')this.openApp('friends');else if(this.app)this.home();else this.close()}
  onBlockChange(()=>{if(this.open&&this.app==='blocks')this.render(false)})
  home.onclick=()=>this.home();close.onclick=()=>this.close()
  bar.append(back,home,close)
  this.toast.setAttribute('role','status')
  this.root.append(status,this.screen,this.toast,bar);document.body.append(this.root)
  this.badge.hidden=true;trigger.append(this.badge)
  this.callCard.hidden=true;this.callCard.setAttribute('role','alert');document.body.append(this.callCard)
  trigger.onclick=()=>this.toggle()
  const buttonKey=(event:KeyboardEvent)=>{
   // Enter belongs to chat even if a phone button still has focus.
   if(event.target instanceof HTMLButtonElement&&(event.code==='Space'||event.key==='Enter'))event.preventDefault()
   // Typing a nickname or an amount must not move the duck or open other windows.
   if(event.target instanceof HTMLInputElement&&event.code!=='Escape')event.stopPropagation()
  }
  trigger.addEventListener('keydown',buttonKey);this.root.addEventListener('keydown',buttonKey)
 }

 get open(){return !this.root.hidden}
 toggle(){if(this.open)this.close();else this.show()}
 get typing(){return document.activeElement instanceof HTMLInputElement&&this.root.contains(document.activeElement)}
 private show(){
  this.host.onOpen()
  this.root.hidden=false;this.trigger.setAttribute('aria-expanded','true')
  this.tickClock();this.home()
 }
 close(restoreFocus=true){
  if(!this.open)return
  this.root.hidden=true;this.trigger.setAttribute('aria-expanded','false');this.viewing=null;this.carEdit=undefined
  this.freeUrls()
  if(restoreFocus)this.trigger.focus()
  else if(this.root.contains(document.activeElement)||document.activeElement===this.trigger)(document.activeElement as HTMLElement).blur()
 }
 openApp(app:AppId){if(!this.open)this.show();if(app!=='cars')this.carEdit=undefined;this.app=app;this.render(true)}
 refresh(){if(this.open&&this.app==='cars')this.render(false)}
 // Every frame: the badge (requests, invitations), notices, and the open app when its data changed.
 update(now:number){
  if(now-this.checkedAt<200)return
  this.checkedAt=now
  const view=this.host.view()
  const waiting=Number(!!view?.bell)+(view?.invites.length??0)+(view?.friends?.filter(f=>f.state==='incoming').length??0)
  this.badge.hidden=waiting===0;this.badge.textContent=String(waiting)
  if(view?.notice&&view.notice.seq!==this.noticeSeq){
   this.noticeSeq=view.notice.seq
   if(this.open)this.say(view.notice.text,view.notice.ok)
   else if(/^[📞📵]/u.test(view.notice.text))this.callNote(view.notice.text)
  }
  this.showCall(view,now)
  if(!this.open)return
  this.tickClock()
  if(!this.app||this.app==='camera'||this.app==='gallery')return
  const key=this.app+this.dataKey(view)
  if(key===this.seen)return
  // Do not pull the box out from under someone typing a nickname or an amount.
  if(this.root.contains(document.activeElement)&&document.activeElement instanceof HTMLInputElement)return
  this.render(false)
 }

 private showCall(view:PhoneView|null,now:number){
  const call=view?.call??null
  // Answered: the 1:1 talk with that friend opens (on both screens).
  const talk=view?.talk
  if(talk&&this.talkSeq<0)this.talkSeq=talk.seq
  else if(talk&&talk.seq!==this.talkSeq){this.talkSeq=talk.seq;this.close(false);this.host.talk(talk.uid,talk.name)}
  if(call?.role==='in'&&now-this.ringAt>2400){this.ringAt=now;this.host.ring();navigator.vibrate?.([300,150,300])}
  if(call?.role==='out'&&now-this.dialAt>2600){this.dialAt=now;this.host.dial()}
  const key=call?call.role+call.id:''
  if(key===this.callKey)return
  this.callKey=key
  if(!call){if(!this.callNoteTimer)this.callCard.hidden=true;return}
  clearTimeout(this.callNoteTimer);this.callNoteTimer=0
  const who=el('div','phone-call-who'),acts=el('div','phone-call-acts')
  who.append(el('span','phone-call-icon','📞'),el('b','',call.name+' 님'),el('small','',call.role==='in'?'전화가 왔어요':'전화 거는 중…'))
  if(call.role==='in')acts.append(this.action('받기','phone-call-yes',()=>this.host.send({do:'pickUp',accept:true})),this.action('거절','phone-call-no',()=>this.host.send({do:'pickUp',accept:false})))
  else acts.append(this.action('끊기','phone-call-no',()=>this.host.send({do:'hangUp'})))
  this.callCard.className='phone-call'+(call.role==='in'?' phone-call-ringing':'')
  this.callCard.replaceChildren(who,acts);this.callCard.hidden=false
 }
 // A call's outcome while the phone is put away (부재중 전화, 받지 않았어요): a few seconds on the card.
 private callNote(text:string){
  this.callCard.className='phone-call phone-call-note';this.callCard.replaceChildren(el('div','phone-call-who',text));this.callCard.hidden=false
  clearTimeout(this.callNoteTimer)
  this.callNoteTimer=window.setTimeout(()=>{this.callNoteTimer=0;if(!this.callKey)this.callCard.hidden=true},4500)
 }
 private tickClock(){
  this.clock.textContent=new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date())
 }
 private say(text:string,ok=true){
  this.toast.textContent=text;this.toast.classList.toggle('phone-toast-bad',!ok);this.toast.classList.add('phone-toast-on')
  clearTimeout(this.toastTimer);this.toastTimer=window.setTimeout(()=>this.toast.classList.remove('phone-toast-on'),2600)
 }
 private home(){
  const was=this.app
  this.app=undefined;this.viewing=null;this.carEdit=undefined;this.render(!was)
  if(was)this.screen.querySelector<HTMLButtonElement>(`[data-launch=${was}]`)?.focus()
 }
 private button(label:string,className:string,text=''){
  const button=el('button',className,text);button.type='button'
  button.setAttribute('aria-label',label);return button
 }
 private action(text:string,className:string,run:()=>void){
  const button=el('button','phone-btn '+className,text);button.type='button';button.onclick=run;return button
 }
 private icon(app:typeof apps[number]){
  const chip=el('span','phone-icon');chip.dataset.app=app.id;chip.setAttribute('aria-hidden','true')
  chip.append(el('span',app.id==='call'?'phone-icon-glyph phone-white-handset':'phone-icon-glyph',app.icon))
  return chip
 }
 private section(title:string,...rows:Node[]){
  const box=el('div','phone-card');if(title)box.append(el('h3','',title));box.append(...rows);return box
 }
 private empty(text:string){return el('p','phone-empty',text)}
 private nearby(){
  const me=this.host.me();if(!me)return []
  return this.host.players().filter(p=>!p.npc&&p.id!==me.id&&p.name).map(p=>({...p,far:Math.hypot(p.x-me.x,p.z-me.z)}))
   .sort((a,b)=>a.far-b.far).slice(0,8)
 }

 private render(focus:boolean){
  const app=apps.find(a=>a.id===this.app),view=this.host.view()
  this.root.classList.toggle('phone-at-home',!app)
  const title=el('h2','',app?.name??'');title.tabIndex=-1
  const body=el('div',app?'phone-app-view':'phone-home-view')
  if(app){body.dataset.app=app.id;this.screen.dataset.app=app.id}else delete this.screen.dataset.app
  if(!app)this.homeScreen(body,view)
  else if(app.id==='camera')this.cameraApp(body)
  else if(app.id==='gallery')this.galleryApp(body)
  else if(app.id==='call')this.callApp(body,view)
  else if(app.id==='friends')this.friendsApp(body,view)
  else if(app.id==='add')this.addApp(body,view)
  else if(app.id==='titles')this.titleApp(body,view)
  else if(app.id==='blocks')this.blockApp(body)
  else if(app.id==='party')this.partyApp(body,view)
  else if(app.id==='duck')this.duckApp(body,view)
  else if(app.id==='home')this.homeApp(body,view)
  else this.carsApp(body,view)
  if(app){
   const head=el('header','phone-app-head');head.append(this.icon(app),title)
   if(app.id==='friends')head.append(this.action('＋ 친구 추가','phone-btn-main phone-add',()=>this.openApp('add')))
   this.screen.replaceChildren(head,body)
  }else this.screen.replaceChildren(body)
  this.seen=(this.app??'')+this.dataKey(view)
  // The home screen takes no focus (a ring on 카메라, and keys meant for the duck going to it).
  if(focus){this.screen.scrollTop=0;if(app)title.focus()}
 }

 // What the open app shows; it is drawn again when this changes.
 private titleApp(body:HTMLElement,view:PhoneView|null){
  const active=view?.title??'',progress=view?.progress??{}
  const value=(t:typeof titles[number])=>t.key==='newbie'?1:Math.min(t.goal,progress[t.key]??0)
  const visible=titles.filter(t=>!t.hidden||value(t)>=t.goal)
  const unlocked=visible.filter(t=>value(t)>=t.goal)
  const me=this.host.me(),nickname=this.host.players().find(p=>p.id===me?.id)?.name??'나'
  const hero=el('div','honor-hero'),preview=el('div','honor-preview')
  renderName(preview,nickname,active)
  const top=el('div','honor-top','내 이름표')
  if(active)top.append(this.action('해제','honor-off',()=>this.host.send({do:'title',title:''})))
  hero.append(top,preview)
  const head=el('div','honor-heading','칭호 컬렉션')
  head.append(el('small','',unlocked.length+' / '+visible.length))
  body.append(hero,head)
  for(const t of visible){
   const current=value(t),locked=current<t.goal,selected=t.name===active
   const row=this.action('','honor-row',()=>this.host.send({do:'title',title:t.name}))
   row.style.setProperty('--ink',t.ink)
   row.disabled=locked||selected
   row.setAttribute('aria-pressed',String(selected))
   const mark=el('span','honor-mark')
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI!,'path')
   svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
   path.setAttribute('d',t.icon);svg.append(path);mark.append(svg)
   const info=el('span','honor-info'),line=el('span','honor-line')
   const status=selected?'장착 중':!locked?'장착':t.goal===1?'미획득':current.toLocaleString('ko-KR')+' / '+t.goal.toLocaleString('ko-KR')
   line.append(el('strong','','['+t.name+']'),el('small','',status))
   info.append(line,el('span','honor-hint',t.hint))
   if(locked&&t.goal>1){
    const track=el('span','honor-track'),bar=el('span')
    bar.style.width=current/t.goal*100+'%';track.append(bar);info.append(track)
   }
   row.append(mark,info);body.append(row)
  }
 }
 private dataKey(view:PhoneView|null){
  if(this.app==='titles')return JSON.stringify([view?.title,view?.progress])
  const duck=view?.duck
  return JSON.stringify([view?.bell,view?.hasBell,view?.friends,view?.party?.members.map(m=>[m.id,m.name]),view?.party?.leader,view?.invites,this.host.gold(),this.app==='party'?this.nearby().map(p=>p.id):0,
   this.app==='duck'&&duck?[duck.name,duck.party,duck.order,duck.thinking,Math.round(duck.hp)]:0,this.app==='home'?this.host.home()?.mine??null:0])
 }
 private homeScreen(body:HTMLElement,view:PhoneView|null){
  const now=new Date()
  const widget=el('div','phone-widget')
  widget.append(el('strong','phone-widget-time',new Intl.DateTimeFormat('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false}).format(now)),
   el('span','phone-widget-date',new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(now)))
  const gold=this.host.gold()
  if(gold!==null)widget.append(el('span','phone-widget-gold','💰 '+won(gold)))
  const launchers=apps.filter(app=>app.id!=='add').map(app=>{
   const button=this.button(app.name,'phone-app');button.dataset.launch=app.id
   button.append(this.icon(app),el('span','',app.name))
   const count=app.id==='friends'?Number(!!view?.bell)+(view?.friends?.filter(f=>f.state==='incoming').length??0):app.id==='party'?view?.invites.length??0:0
   if(count){const dot=el('span','phone-app-badge',String(count));button.append(dot)}
   button.onclick=()=>{this.app=app.id;this.render(true)}
   return button
  })
  body.append(widget)
  // Computers: one page of 4 × 3 places, the free ones shown as empty slots. Phones and tablets
  // have no room for that: pages of apps with no empty places, swiped sideways (no scrolling down).
  if(!matchMedia('(pointer:coarse)').matches){
   const grid=el('div','phone-launchers')
   grid.append(...launchers)
   for(let i=launchers.length;i<Math.max(12,Math.ceil(launchers.length/4)*4);i++)grid.append(el('span','phone-slot'))
   body.append(grid)
   return
  }
  const per=matchMedia('(max-height:470px)').matches?6:9
  const pages=el('div','phone-pages'),dots=el('div','phone-dots')
  for(let i=0;i<launchers.length;i+=per){
   const page=el('div','phone-launchers phone-page');page.append(...launchers.slice(i,i+per));pages.append(page)
   dots.append(el('i'))
  }
  const mark=()=>{const at=Math.round(pages.scrollLeft/Math.max(1,pages.clientWidth));dots.querySelectorAll('i').forEach((d,i)=>d.classList.toggle('on',i===at))}
  pages.onscroll=mark;mark()
  dots.hidden=pages.childElementCount<2
  body.append(pages,dots)
 }

 // 카메라: closes the phone and shows the camera controls over the game (main.ts).
 private cameraApp(body:HTMLElement){
  const lens=this.button('카메라 켜기','phone-lens')
  lens.title='카메라 켜기'
  lens.onclick=()=>{this.close(false);this.host.startCamera()}
  body.append(lens,
   el('p','phone-lead','화면의 버튼과 글자를 모두 숨기고, 가장 좋은 그래픽으로 지금 장면을 찍어요.'),
   this.section('촬영 중 조작',...['PC는 WASD, 폰은 화면을 끌어 카메라를 옮겨요','＋ − 버튼, 마우스 휠, 두 손가락으로 확대해요','U 키로 3D 시점에서도 찍을 수 있어요','찍은 사진은 갤러리에 저장돼요'].map(t=>el('p','phone-tip',t))))
 }

 private freeUrls(){for(const url of this.urls)URL.revokeObjectURL(url);this.urls=[]}
 private url(photo:Photo){const url=URL.createObjectURL(photo.blob);this.urls.push(url);return url}
 private galleryApp(body:HTMLElement){
  this.freeUrls()
  if(this.viewing){
   const photo=this.viewing
   const img=el('img','phone-photo-big');img.src=this.url(photo);img.alt='찍은 사진'
   const when=el('p','phone-photo-when',new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeStyle:'short'}).format(photo.at))
   const row=el('div','phone-row')
   row.append(this.action('⬇ 내려받기','phone-btn-main',()=>downloadPhoto(photo)),
    this.action('🗑 지우기','phone-btn-danger',()=>{void deletePhoto(photo.id).then(()=>{this.viewing=null;this.say('사진을 지웠어요.');void this.loadPhotos()})}))
   body.append(img,when,row,this.action('‹ 목록으로','phone-btn-soft',()=>{this.viewing=null;this.render(false)}))
   return
  }
  if(!this.photos.length){
   body.append(this.empty('아직 찍은 사진이 없어요.'),this.action('📷 사진 찍으러 가기','phone-btn-main',()=>{this.app='camera';this.render(true)}))
  }else{
   body.append(el('p','phone-lead',`사진 ${this.photos.length}장 · 이 기기에만 저장돼요`))
   const grid=el('div','phone-photos')
   for(const photo of this.photos){
    const cell=this.button('사진 보기','phone-thumb');const img=el('img');img.src=this.url(photo);img.alt='';cell.append(img)
    cell.onclick=()=>{this.viewing=photo;this.render(false)}
    grid.append(cell)
   }
   body.append(grid)
  }
  void this.loadPhotos(body)
 }
 private async loadPhotos(shown?:HTMLElement){
  try{
   const list=await listPhotos()
   const changed=list.length!==this.photos.length||list.some((p,i)=>p.id!==this.photos[i]?.id)
   this.photos=list
   if(this.app==='gallery'&&!this.viewing&&(changed||!shown)&&this.open)this.render(false)
  }catch{if(shown)shown.append(this.empty('이 브라우저에서는 사진을 저장할 수 없어요.'))}
 }

 private memberOnly(body:HTMLElement,view:PhoneView|null){
  if(view&&!view.member){body.append(el('div','phone-lock','🔒'),el('p','phone-lead','구글 계정으로 입장하면 이용할 수 있어요.'));return true}
  if(!view?.friends){body.append(this.empty('불러오는 중이에요…'));return true}
  return false
 }
 private person(f:{name:string},sub:string,online?:boolean,avatar=f.name.slice(0,1)){
  const who=el('div','phone-person')
  const face=el('span','phone-face',avatar);if(online)face.classList.add('phone-online')
  const text=el('div','phone-who');text.append(el('strong','',f.name))
  if(sub)text.append(el('small',online?'phone-status-online':'',sub))
  who.append(face,text);return who
 }
 private dialButton(label:string,run:()=>void){
  const call=this.action('','phone-btn-icon phone-dial',()=>{this.dialAt=performance.now();this.host.dial();run()})
  const icon=el('span','phone-white-handset','📞');icon.setAttribute('aria-hidden','true')
  call.append(icon);call.title=label;call.setAttribute('aria-label',label)
  return call
 }
 private blockApp(body:HTMLElement){
  const names=blockedNames()
  body.append(el('p','phone-lead','이 기기에서 차단한 사람의 채팅과 말풍선을 숨겨요.'))
  const form=el('form','phone-search'),input=el('input')
  input.placeholder='차단할 닉네임';input.maxLength=24;input.autocomplete='off'
  input.setAttribute('aria-label',input.placeholder)
  const submit=el('button','phone-btn phone-btn-danger','차단');submit.type='submit'
  form.append(input,submit)
  form.onsubmit=event=>{
   event.preventDefault()
   const name=input.value.trim()
   if(!name||this.host.players().some(p=>p.id===this.host.me()?.id&&p.name===name)){
    this.say('차단할 상대의 닉네임을 입력해 주세요.',false);return
   }
   if(blocked(name)){this.say('이미 차단한 사람이에요.',false);return}
   block(name)
  }
  body.append(form)
  body.append(this.section(`차단한 사람 ${names.length}명`,...(names.length?names.map(name=>{
   const row=el('div','phone-item')
   const off=this.action('차단 해제','phone-btn-soft',()=>unblock(name))
   off.setAttribute('aria-label',name+' 님 차단 해제')
   row.append(this.person({name},''),off)
   return row
  }):[this.empty('차단한 사람이 없어요.')])))
 }
 private friendsApp(body:HTMLElement,view:PhoneView|null){
  if(this.memberOnly(body,view))return
  const friends=view!.friends!
  const incoming=friends.filter(f=>f.state==='incoming'),outgoing=friends.filter(f=>f.state==='outgoing')
  const mine=friends.filter(f=>f.state==='friend').sort((a,b)=>Number(b.online)-Number(a.online)||a.name.localeCompare(b.name,'ko'))
  const bell=view?.bell
  if(bell){
   const acts=el('div','phone-acts')
   const answer=(accept:boolean)=>{this.host.send({do:'answerBell',id:bell.id,accept});this.close(false)}
   acts.append(this.action('이동 수락','phone-btn-main',()=>answer(true)),this.action('거절','phone-btn-soft',()=>answer(false)))
   body.append(this.section('🔔 '+bell.name+' 님 옆으로 이동할까요?',acts))
  }
  if(view?.hasBell){
   const online=mine.filter(f=>f.online&&!f.bot)
   body.append(this.section('🔔 오리 소환벨',...(online.length?online.map(f=>this.action(f.name+' 님 초대','phone-btn-main',()=>{
    this.host.send({do:'ring',uid:f.uid});this.close(false)
   })):[this.empty('접속 중인 친구가 없어요.')])))
  }
  if(incoming.length)body.append(this.section('받은 친구 요청',...incoming.map(f=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   acts.append(this.action('수락','phone-btn-main',()=>this.host.send({do:'answer',uid:f.uid,accept:true})),this.action('거절','phone-btn-soft',()=>this.host.send({do:'answer',uid:f.uid,accept:false})))
   row.append(this.person(f,'친구가 되고 싶대요'),acts);return row
  })))
  const online=mine.filter(f=>f.online).length
  body.append(this.section(`내 친구 ${mine.length}명 · 접속 ${online}명`,...(mine.length?mine.map(f=>this.friendRow(f,view!)):[this.empty('아직 친구가 없어요. 친구 추가에서 닉네임으로 찾아보세요.')])))
  if(outgoing.length)body.append(this.section('보낸 요청',...outgoing.map(f=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   acts.append(this.action('취소','phone-btn-soft',()=>this.host.send({do:'unfriend',uid:f.uid})))
   row.append(this.person(f,'수락을 기다리는 중'),acts);return row
  })))
 }
 // 전화: the taxi company first, then friends who are on to ring (the 친구 app keeps its 📞 too).
 private callApp(body:HTMLElement,view:PhoneView|null){
  const taxi=el('div','phone-item'),actions=el('div','phone-acts')
  actions.append(this.dialButton('크레이지 택시 부르기',()=>{this.host.send({do:'callTaxi'});this.close(false)}))
  taxi.append(this.person({name:'크레이지 택시'},'',undefined,'🚕'),actions)
  body.append(this.section('',taxi))
  const on=(view?.friends??[]).filter(f=>f.state==='friend'&&f.online)
  body.append(this.section('친구',...(on.length?on.map(f=>{
   const row=el('div','phone-item'),a=el('div','phone-acts')
   a.append(this.dialButton(f.name+' 님에게 전화 걸기',()=>this.host.send({do:'call',uid:f.uid})))
   row.append(this.person(f,'접속 중',true),a);return row
  }):[this.empty(view?.member?'지금 접속한 친구가 없어요.':'친구에게 전화하려면 계정으로 입장해야 해요.')])))
 }
 private friendRow(f:PhoneFriend,view:PhoneView){
  const row=el('div','phone-item phone-friend')
  const top=el('div','phone-item-top'),acts=el('div','phone-acts')
  const inParty=!!view.party?.members.some(m=>m.id===f.id)
  if(f.online){
   acts.append(this.dialButton(f.name+' 님에게 전화 걸기',()=>this.host.send({do:'call',uid:f.uid})))
   const talk=this.action('💬','phone-btn-icon',()=>{this.close(false);this.host.talk(f.uid,f.name)})
   talk.title='대화하기';talk.setAttribute('aria-label',f.name+' 님과 대화하기');if(!f.bot)acts.append(talk)
  }
  const more=el('details','phone-more');more.append(el('summary','','더보기'))
  if(f.online&&f.id&&!inParty){
   const invite=this.action('파티 초대','phone-btn-soft',()=>this.host.send({do:'invite',id:f.id!}))
   more.append(invite)
  }
  const remove=this.action('× 친구 삭제','phone-unfriend',()=>{if(confirm(f.name+' 님을 친구 목록에서 지울까요?'))this.host.send({do:'unfriend',uid:f.uid})})
  remove.setAttribute('aria-label',f.name+' 님 친구 삭제');more.append(remove)
  top.append(this.person(f,f.online?(inParty?'파티 중 · 접속 중':'접속 중'):'오프라인',f.online),acts)
  row.append(top,more)
  return row
 }
 private addApp(body:HTMLElement,view:PhoneView|null){
  if(view&&!view.member){this.memberOnly(body,view);return}
  const form=el('form','phone-search')
  const input=el('input');input.placeholder='친구 닉네임';input.maxLength=12;input.autocomplete='off';input.spellcheck=false
  const go=el('button','phone-btn phone-btn-main','요청');go.type='submit'
  const candidate=this.action('꿀팁봇 · 친구 추가','phone-btn-soft',()=>form.requestSubmit())
  candidate.hidden=true
  input.oninput=()=>{candidate.hidden=input.value.trim()!=='꿀팁봇'}
  form.append(input,go)
  form.onsubmit=event=>{
   event.preventDefault()
   const name=input.value.trim()
   if(!/^[가-힣A-Za-z0-9_]{2,12}$/.test(name)){this.say('닉네임은 2~12자 한글·영문·숫자예요.',false);return}
   this.host.send({do:'friend',name});input.value='';candidate.hidden=true
  }
  body.append(el('p','phone-lead','닉네임을 정확히 적으면 친구 요청을 보내요. 상대가 수락하면 친구가 돼요.'),form,candidate)
  const friends=new Set(view?.friends?.map(f=>f.name)??[])
  const near=this.nearby().filter(p=>!friends.has(p.name))
  body.append(this.section('근처에 있는 사람',...(near.length?near.map(p=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   if(!p.guest)acts.append(this.action('친구 요청','phone-btn-main',()=>this.host.send({do:'friend',name:p.name})))
   row.append(this.person(p,Math.round(p.far)+'m 거리'+(p.guest?' · 요청 불가':''),true),acts);return row
  }):[this.empty('근처에 다른 사람이 없어요.')])))
 }
 private partyApp(body:HTMLElement,view:PhoneView|null){
  if(!view){body.append(this.empty('서버에 연결되면 쓸 수 있어요.'));return}
  if(view.invites.length)body.append(this.section('파티 초대',...view.invites.map(i=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   acts.append(this.action('참가','phone-btn-main',()=>this.host.send({do:'join',party:i.party})),this.action('거절','phone-btn-soft',()=>this.host.send({do:'decline',party:i.party})))
   row.append(this.person({name:i.from},i.from+' 님의 파티'),acts);return row
  })))
  const me=this.host.me()
  if(!view.party){
   body.append(el('div','phone-hero','🎉'),el('p','phone-lead','파티를 만들면 서로의 위치와 체력을 볼 수 있어요. 최대 6명까지 함께해요.'),
    this.action('파티 만들기','phone-btn-main',()=>this.host.send({do:'party'})))
  }else{
   const leader=view.party.leader===me?.id
   body.append(this.section(`파티원 ${view.party.members.length}/6`,...view.party.members.map(m=>{
    const row=el('div','phone-item');const acts=el('div','phone-acts')
    const far=me?Math.round(Math.hypot(m.x-me.x,m.z-me.z)):0
    const sub=(m.id===view.party!.leader?'👑 파티장 · ':'')+(m.id===me?.id?'나':far+'m 거리')
    const who=this.person(m,(m.duck?'🦆 AI 오리 · ':'')+sub,true)
    if(m.duck){const face=who.querySelector('.phone-face')!;face.textContent='🦆';face.classList.add('phone-duck')}
    const hp=el('span','phone-hp');hp.style.setProperty('--hp',String(Math.max(0,Math.min(1,m.hp/(m.max||100)))));who.querySelector('.phone-who')!.append(hp)
    if(leader&&m.id!==me?.id)acts.append(this.action('내보내기','phone-btn-soft',()=>this.host.send({do:'kick',id:m.id})))
    row.append(who,acts);return row
   })))
   const members=new Set(view.party.members.map(m=>m.id))
   const friends=(view.friends??[]).filter(f=>f.state==='friend'&&f.online&&f.id&&!members.has(f.id))
   const near=this.nearby().filter(p=>!members.has(p.id)&&!friends.some(f=>f.id===p.id))
   const candidates=[...friends.map(f=>({id:f.id!,name:f.name,sub:'친구 · 접속 중'})),...near.slice(0,5).map(p=>({id:p.id,name:p.name,sub:Math.round(p.far)+'m 거리'}))]
   const duck=view.duck&&!view.duck.party?view.duck:null
   if(view.party.members.length<6)body.append(this.section('초대하기',...(duck?[(()=>{
    const row=el('div','phone-item');const acts=el('div','phone-acts')
    acts.append(this.action('초대','phone-btn-main',()=>this.host.send({do:'duck',join:true})))
    const who=this.person(duck,'내 AI 오리'),face=who.querySelector('.phone-face')!;face.textContent='🦆';face.classList.add('phone-duck')
    row.append(who,acts);return row
   })()]:[]),...(candidates.length?candidates.map(c=>{
    const row=el('div','phone-item');const acts=el('div','phone-acts')
    acts.append(this.action('초대','phone-btn-main',()=>this.host.send({do:'invite',id:c.id})))
    row.append(this.person(c,c.sub),acts);return row
   }):duck?[]:[this.empty('초대할 수 있는 사람이 없어요.')])))
   body.append(this.action('파티 나가기','phone-btn-danger',()=>this.host.send({do:'leave'})))
  }
 }
 // AI 오리: the duck you took along from the 봇 SHOP. 대화 opens a 1대1 talk (only you see it,
 // and it always listens); it can join your party and be told to follow or wait.
 private duckApp(body:HTMLElement,view:PhoneView|null){
  const duck=view?.duck
  if(!duck){
   body.append(el('div','phone-hero','🦆'),el('p','phone-lead','봇 SHOP(강변 다리 동쪽)의 AI 오리 앞에서 E를 눌러 데려오면, 여기서 1대1로 대화하고 파티에 넣을 수 있어요.'))
   return
  }
  const me=this.host.me(),far=me?Math.round(Math.hypot(duck.x-me.x,duck.z-me.z)):0
  const who=el('div','phone-person');who.append(el('span','phone-face phone-duck','🦆'))
  const text=el('div','phone-who')
  text.append(el('strong','',duck.name),el('small','',(duck.thinking?'💭 생각 중 · ':'')+(duck.order==='stay'?'기다리는 중':'따라오는 중')+' · '+far+'m 거리'))
  const hp=el('span','phone-hp');hp.style.setProperty('--hp',String(Math.max(0,Math.min(1,duck.hp/(duck.max||100)))));text.append(hp)
  who.append(text)
  const card=el('div','phone-duck-card');card.append(who)
  const talk=this.action('💬 1대1 대화','phone-btn-main',()=>{this.close(false);this.host.talk('aiduck',duck.name)})
  const party=duck.party
   ?this.action('파티에서 빼기','phone-btn-soft',()=>this.host.send({do:'duck',join:false}))
   :this.action('🎉 파티에 초대','phone-btn-main',()=>this.host.send({do:'duck',join:true}))
  const order=this.action(duck.order==='stay'?'따라와':'여기서 기다려','phone-btn-soft',()=>this.host.orderDuck({no:duck.no,order:duck.order==='stay'?'follow':'stay'}))
  const row=el('div','phone-row');row.append(party,order)
  body.append(card,talk,row,
   el('p','phone-lead',duck.party?'파티에 있어요. 파티 채팅에서 이름을 부르면 대답해요.':'파티에 넣으면 파티 목록에서 위치와 체력을 볼 수 있어요.'),
   this.action('돌려보내기','phone-btn-danger',()=>{if(confirm(duck.name+'(을)를 봇 SHOP으로 돌려보낼까요?'))this.host.orderDuck({no:duck.no,order:'release'})}))
 }
 // 내 집: the house (or 대저택) bought at the 부동산, and who besides you may go in. Friends are
 // added from the friends list; at most 30.
 private homeApp(body:HTMLElement,view:PhoneView|null){
  if(this.memberOnly(body,view))return
  const mine=this.host.home()?.mine
  if(!mine){
   body.append(el('div','phone-lock','🏠'),el('p','phone-lead','아직 가진 집이 없어요. 광장 서쪽 길 끝의 부동산에서 노을 마을 집, 솔바람 저택, 대저택을 살 수 있어요. 집은 한 사람당 한 채예요.'))
   return
  }
  const guests=mine.guests,ids=guests.map(g=>g.id)
  const ticket=el('div','phone-ticket')
  const garage=mine.id.startsWith('mansion'),parking=mine.parking??(garage?6:1)
  ticket.append(el('strong','',mine.label),el('span','',(garage?'지하 차고 ':'주차칸 ')+parking+'칸 · 주인과 허락한 사람만 들어가요. 집 침대에서 자면 그곳에서 일어나요.'))
  body.append(ticket)
  const save=(next:string[])=>{this.host.setGuests(next);this.say('출입 명단을 저장하는 중이에요…',true)}
  body.append(this.section(`출입 허락 ${guests.length}/30명`,...(guests.length?guests.map(g=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   acts.append(this.action('빼기','phone-btn-soft',()=>save(ids.filter(id=>id!==g.id))))
   row.append(this.person({name:g.name??'알 수 없음'},'들어갈 수 있어요'),acts);return row
  }):[this.empty('아직 아무도 없어요. 아래 친구 목록에서 허락해 보세요.')])))
  const friends=(view!.friends??[]).filter(f=>f.state==='friend'&&!ids.includes(f.uid))
  body.append(this.section('친구에게 허락하기',...(friends.length?friends.map(f=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   const add=this.action('허락','phone-btn-main',()=>{if(ids.length>=30){this.say('출입 허락은 30명까지예요.',false);return}save([...ids,f.uid])})
   acts.append(add);row.append(this.person(f,f.online?'접속 중':'오프라인',f.online),acts);return row
  }):[this.empty('허락할 친구가 없어요. 친구 추가에서 먼저 친구를 맺어 보세요.')])))
  // 집 팔기: 80% of what was paid comes back. (A home left alone for two weeks is sold by itself.)
  const refund=mine.refund!=null?won(mine.refund):'산 값의 80%'
  body.append(this.section('집 팔기',el('p','phone-lead',`팔면 ${refund}를 돌려받아요 (산 값의 80%). 2주 넘게 접속하지 않으면 자동으로 팔려요.`),
   this.action(`${refund} 받고 팔기`,'phone-btn-danger',()=>{if(confirm(mine.label+'을(를) 팔까요? 되돌릴 수 없어요.')){this.host.sellHome();this.say('집을 파는 중이에요…',true)}})))
 }
 private carsApp(body:HTMLElement,view:PhoneView|null){
  if(this.carEdit){this.carSeatsApp(body,view,this.carEdit);return}
  const owned=this.host.owned(),gold=this.host.gold()
  const ticket=el('div','phone-ticket')
  ticket.append(el('strong','','차량 호출 서비스'),el('span','',`한 번에 ${won(carPrice)} · 내 골드 ${gold===null?'-':won(gold)}`))
  body.append(ticket)
  if(!owned.length){body.append(this.empty('보유한 차가 없어요. 상점이나 이벤트에서 차를 얻으면 여기서 부를 수 있어요.'));return}
  body.append(this.section('내 차고',...owned.map(id=>{
   const row=el('div','phone-item');const acts=el('div','phone-acts')
   acts.append(this.action('부르기','phone-btn-main',()=>{
    if(gold!==null&&Number(gold)<carPrice){this.say(`차를 부르려면 ${won(carPrice)}가 필요해요.`,false);return}
    this.host.send({do:'callCar',car:id});this.close(false)
   }))
   if(view?.member)acts.append(this.action('탑승 설정','phone-btn-soft',()=>{
    const access=view.carSeats?.[id]
    this.carEdit={id,driver:new Set(access?.driver??[]),passenger:new Set(access?.passenger??[]),
     driverEveryone:access?.driver===null,passengerEveryone:access?.passenger==null}
    this.render(true)
   }))
   const who=el('div','phone-person');who.append(el('span','phone-face phone-car','🚘'))
   const text=el('div','phone-who');text.append(el('strong','',vehicleName(ownedCars[id])));who.append(text)
   row.append(who,acts);return row
  })))
 }
 private carSeatsApp(body:HTMLElement,view:PhoneView|null,edit:NonNullable<Phone['carEdit']>){
  const friends=view?.friends?.filter(f=>f.state==='friend')??[]
  const hasPassenger=specOf({kind:ownedCars[edit.id]}).seatsAt.length>1
  const field=(title:string,selected:Set<string>,mode:'driverEveryone'|'passengerEveryone')=>{
   const group=el('fieldset','phone-seat-access')
   group.append(el('legend','',title))
   const modes=el('div','phone-seat-modes')
   const rows=el('div','phone-seat-friends')
   const choices=[true,false].map(everyone=>this.action(everyone?'아무나':'친구 선택','phone-btn-soft',()=>{
    edit[mode]=everyone;paintMode()
   }))
   const paintMode=()=>{
    choices.forEach((choice,i)=>choice.setAttribute('aria-pressed',String(edit[mode]===(i===0))))
    rows.hidden=edit[mode]
   }
   modes.append(...choices);paintMode()
   for(const friend of friends){
    const row=el('label','phone-seat-friend'),check=el('input')
    check.type='checkbox';check.checked=selected.has(friend.uid)
    check.onchange=()=>{if(check.checked)selected.add(friend.uid);else selected.delete(friend.uid)}
    row.append(check,el('span','',friend.name));rows.append(row)
   }
   if(!friends.length)rows.append(this.empty('등록된 친구가 없어요.'))
   group.append(modes,rows)
   return group
  }
  const driver=field('운전석',edit.driver,'driverEveryone')
  const passenger=field('조수석',edit.passenger,'passengerEveryone')
  const save=this.action('저장','phone-btn-main',()=>{
   const allowed=(selected:Set<string>)=>friends.filter(f=>selected.has(f.uid)).map(f=>f.uid)
   this.host.send({do:'carSeats',car:edit.id,driver:edit.driverEveryone?null:allowed(edit.driver),passenger:hasPassenger&&!edit.passengerEveryone?allowed(edit.passenger):null})
  })
  body.append(this.section(vehicleName(ownedCars[edit.id]),el('p','phone-lead','주인은 항상 두 좌석을 이용할 수 있어요.'),
   driver,...hasPassenger?[passenger]:[],save))
 }
}
