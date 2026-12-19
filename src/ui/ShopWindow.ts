import {goods,shops,shopKinds} from '../../server/shared/shops.mjs'
import {machines,machineNames,type GachaMachine,type GachaSide} from '../../server/shared/gacha.mjs'
import {dealerItems,type DealerEntry} from '../../server/shared/dealer.mjs'
import {shopTitles,shopKeepers,goodName,type ShopGood,type ShopId} from '../../server/shared/shopgoods.mjs'
import {halls,nearKeeper,listingRealty,realtyId,type Hall,homeKinds,homeKindOf,homeLabel} from '../../server/shared/realty.mjs'
import {apparel} from '../../server/shared/apparel.mjs'
import {ownedCars,vehicleName,type OwnedCarId} from '../../server/shared/cars.mjs'

import {skills} from '../../server/shared/skills.mjs'
import {weaponProgress} from '../../server/shared/weapons.mjs'
type Owned={fist?:{copies:number};gear:ReadonlySet<string>;skills:ReadonlySet<string>}
type HomeRow={home:string;price:number;forSale:boolean;ownerName:string|null}
const wear=apparel as Record<string,{slot:string}|undefined>
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const node=document.createElement(tag);node.textContent=text;return node}

export type ShopTrade={id:number;ok:boolean;text:string;machine?:GachaSide;reload?:boolean;capsule?:boolean}

// The trade window that opens when you press E at a shop counter: the merchant's line, the goods
// with their prices and a buy button each. The server decides whether a purchase went through
// (see PlazaNetwork.trade); the window shows its answer.
export class ShopWindow{
 private root=document.createElement('section')
 private title=document.createElement('h2')
 private line=document.createElement('p')
 private list=document.createElement('ul')
 private status=document.createElement('p')
 private lastTrade=-1
 private revision=0
 private pending=false
 private rollButton?:HTMLButtonElement
 private capsule=document.createElement('span')
 machine=-1
 shop=-1
 // 자동차 가게: the window shows 딜러봇's cars instead of a shop's goods.
 dealer=false
 // 오리 상점 (mart) / 옷가게 / 스킬 가게 / 부동산 / a parking space: what the window shows now.
 listed:ShopId|'realty'|'parking'|null=null
 private trying:string|null=null
 // onTry: 옷가게's 입어 보기 (an apparel id on your own duck; null takes it off again).
 // onPark: a car taken out at your own parking space.
 // onShowHome: a 부동산 row clicked (not its button): where that home is, on the map.
 constructor(private onBuy:(good:string)=>void,private onTry:(id:string|null)=>void=()=>{},private onPark:(id:string)=>void=()=>{},private onShowHome:(home:string)=>void=()=>{}){
  this.root.id='shop-window';this.root.hidden=true;this.root.setAttribute('aria-label','상점')
  const close=document.createElement('button');close.type='button';close.className='shop-close';close.textContent='닫기';close.onclick=()=>this.close()
  const head=document.createElement('header');head.append(this.title,close)
  this.line.className='shop-line';this.status.className='shop-status';this.status.setAttribute('role','status')
  this.capsule.className='capsule-flash';this.capsule.hidden=true;this.capsule.setAttribute('aria-hidden','true')
  this.capsule.onanimationend=()=>{this.capsule.hidden=true}
  this.root.append(head,this.line,this.list,this.status,this.capsule)
  document.querySelector('#plaza-hud')!.append(this.root)
 }
 get open(){return !this.root.hidden}
 // 딜러봇: the cars for sale (the admin program's list) with a buy button each. A car bought is
 // the account's own (내 차), called out from the phone.
 showDealer(gold:string|null,trade:{id:number}|null,owned:ReadonlySet<string>){
  this.listed=null;this.revision++
  this.shop=-1;this.machine=-1;this.dealer=true;this.lastTrade=trade?.id??-1;this.pending=false;this.rollButton=undefined
  this.root.classList.remove('capsule-shop')
  this.title.textContent='자동차 가게'
  this.status.textContent=gold===null?'골드를 쓰려면 계정으로 입장해야 해요.':'';this.status.dataset.ok=''
  this.root.hidden=false
  void this.loadDealer(owned)
 }
 private async loadDealer(owned:ReadonlySet<string>){
  const revision=++this.revision
  this.line.textContent='딜러봇: 차 목록을 가져올게요…';this.list.replaceChildren()
  try{
   const response=await fetch('/api/dealer')
   if(!response.ok)throw Error('Dealer unavailable')
   const {goods:list}=await response.json() as {goods:DealerEntry[]}
   if(!this.open||this.revision!==revision)return
   this.line.textContent=list.length?'딜러봇: 어서 오세요! 전시된 차는 타 볼 수 있어요. 마음에 드는 차를 고르세요.':'딜러봇: 지금은 파는 차가 없어요. 다음에 또 오세요!'
   this.list.replaceChildren(...list.map(({item,price})=>{
    const entry=document.createElement('li'),name=document.createElement('b'),cost=document.createElement('span'),buy=document.createElement('button')
    name.textContent=dealerItems[item]??item;cost.textContent=price.toLocaleString('ko-KR')+' G'
    buy.type='button';buy.textContent=owned.has(item)?'보유 중':'구매';buy.disabled=owned.has(item)
    buy.onclick=()=>{this.status.textContent='거래 중…';this.status.dataset.ok='';this.onBuy('car:'+item)}
    entry.append(name,cost,buy);return entry
   }))
  }catch{
   if(this.revision!==revision)return
   this.line.textContent='차 목록을 불러오지 못했어요.'
  }
 }
 private reset(title:string,gold:string|null,trade:{id:number}|null){
  this.revision++;this.shop=-1;this.machine=-1;this.dealer=false;this.lastTrade=trade?.id??-1;this.pending=false;this.rollButton=undefined
  this.root.classList.remove('capsule-shop');this.root.classList.toggle('wide-shop',this.listed==='dojo'||this.listed==='apparel'||this.listed==='realty')
  this.title.textContent=title
  this.status.textContent=gold===null?'골드를 쓰려면 계정으로 입장해야 해요.':'';this.status.dataset.ok=''
  this.list.replaceChildren();this.root.hidden=false
 }
 // What the admin program lists for a shop, with a buy button each. At the 옷가게 every piece can
 // be tried on first: the fitting room uses a separate copy of the current avatar.
 refreshDojo(owned:Owned){if(this.open&&this.listed==='dojo'){this.revision++;void this.loadListed('dojo',owned)}}
 showListed(shop:ShopId,gold:string|null,trade:{id:number}|null,owned:Owned){
  this.listed=shop;this.reset(shopTitles[shop],gold,trade)
  void this.loadListed(shop,owned)
 }
 private async loadListed(shop:ShopId,owned:Owned){
  const revision=this.revision,keeper=shopKeepers[shop]
  this.line.textContent=keeper+': 잠깐만요, 물건을 꺼내 올게요…'
  try{
   const response=await fetch('/api/shops')
   if(!response.ok)throw Error('Shops unavailable')
   const {goods}=await response.json() as {goods:ShopGood[]}
   if(!this.open||this.revision!==revision)return
   const list=goods.filter(g=>g.shop===shop)
   this.line.textContent=!list.length?keeper+': 아직 들여온 물건이 없어요. 다음에 또 오세요!':
    shop==='smith'?'곡괭이를 장착하고 바위 옆에서 E를 누르세요. 같은 곡괭이를 사면 경험치가 올라요.':
    shop==='dojo'?'곰 사범 · 주먹은 수련마다 경험치 +1. 기술은 K에서 장착하고 링 안에서만 대련하세요.':
    shop==='apparel'?keeper+': 어서 오세요! 마음에 드는 옷은 입어 보고 사세요.':shop==='skills'?keeper+': 어서 오게. 배우고 싶은 마법을 골라 보게나.':keeper+': 어서 오세요! 무엇을 드릴까요?'
   this.list.replaceChildren(...list.map(({kind,item,price})=>{
    const entry=el('li'),name=el('b',goodName(kind,item)),cost=el('span',price.toLocaleString('ko-KR')+' G'),buy=el('button')
    const training=shop==='dojo'&&item==='fist',progress=weaponProgress(owned.fist?.copies??1)
    if(training)name.textContent='주먹 수련 · '+progress.stars+'성'+(progress.needed?' ('+progress.xp+'/'+progress.needed+')':'')
    if(shop==='dojo'&&kind==='skill'){
     const rule=skills[item as keyof typeof skills]
     name.textContent=rule.name+' · '+rule.cooldown/1000+'초 쿨타임'
     name.title=rule.detail
    }
    const have=training&&!progress.needed||kind==='gear'&&owned.gear.has(item)||kind==='skill'&&owned.skills.has(item)
    buy.type='button';buy.textContent=training?(have?'수련 완료':'수련'):have?'보유 중':'구매';buy.disabled=have
    buy.onclick=()=>{this.status.textContent='거래 중…';this.status.dataset.ok='';this.onBuy(`shop:${shop}:${kind}:${item}`)}
    if((shop==='apparel'||shop==='dojo')&&wear[item]){
     entry.classList.add('with-try')
     const tryOn=el('button',this.trying===item?'벗기':'입어 보기');tryOn.type='button';tryOn.className='try-on'
     tryOn.onclick=()=>{
      this.trying=this.trying===item?null:item;this.onTry(this.trying)
      this.list.querySelectorAll<HTMLButtonElement>('.try-on').forEach(other=>{other.textContent='입어 보기'})
      tryOn.textContent=this.trying?'벗기':'입어 보기'
      this.status.textContent=this.trying?`${goodName(kind,item)}을(를) 입어 봤어요. 미리보기에서 돌려 보세요.`:'미리보기를 닫았어요.';this.status.dataset.ok=''
     }
     entry.append(name,cost,tryOn,buy)
    }else entry.append(name,cost,buy)
    return entry
   }))
  }catch{
   if(this.revision!==revision)return
   this.line.textContent='물건 목록을 불러오지 못했어요.'
  }
 }
 // 부동산: 노을 마을 1~10번지 (a house and its parking space) and the 대저택, one per account.
 private realty='realty'
 atRealty(x:number,z:number,y:number){return halls.some(h=>h.kind==='realty'&&realtyId(h)===this.realty&&nearKeeper(h,x,z,y))}
 showRealty(gold:string|null,trade:{id:number}|null,mine:string|null,hall:Hall){
  this.realty=realtyId(hall)
  this.listed='realty';this.reset(hall.label,gold,trade)
  this.line.textContent='부동산 오리: 매물 장부를 펼쳐 볼게요…'
  void this.loadRealty(mine)
 }
 // While the 부동산 is open the list keeps up: a home bought (by anyone) leaves it, and once you
 // own one the other buttons go grey at once (main.ts calls this every frame).
 private realtyMine:string|null=null
 private realtyAt=0
 private realtyLoading=false
 keepRealty(mine:string|null,now:number){
  if(this.listed!=='realty'||!this.open||this.realtyLoading)return
  if(mine!==this.realtyMine||now-this.realtyAt>2500)void this.loadRealty(mine)
 }
 private async loadRealty(mine:string|null){
  const revision=this.revision
  this.realtyMine=mine;this.realtyAt=performance.now();this.realtyLoading=true
  try{
   const response=await fetch('/api/homes')
   if(!response.ok)throw Error('Homes unavailable')
   const {homes:all}=await response.json() as {homes:HomeRow[]}
   if(!this.open||this.revision!==revision)return
   // Sold homes are off the list (for everyone, the buyer too).
   const homes=all.filter(h=>!h.ownerName&&homeKindOf(h.home)&&listingRealty(h.home)===this.realty)
   this.line.textContent=mine?`부동산 오리: ${homeLabel(mine)} 주인님, 어서 오세요! 집은 한 사람당 한 채예요.`:
    '부동산 오리: 어서 오세요! 집을 누르면 지도에서 어디인지 보여 드려요.'
   this.list.replaceChildren(...homes.map(({home,price,forSale})=>{
    const entry=el('li'),name=el('b',homeLabel(home)),cost=el('span',price.toLocaleString('ko-KR')+' G'),buy=el('button')
    const kind=homeKinds[homeKindOf(home)??'house']
    const tag=el('small',kind.name);tag.className='home-kind';tag.style.color=kind.color;name.prepend(tag)
    entry.classList.add('home-row');entry.title='지도에서 보기';entry.onclick=e=>{if(!(e.target as HTMLElement).closest('button'))this.onShowHome(home)}
    buy.type='button'
    buy.textContent=!forSale?'판매 중지':mine?'집 있음':'구매'
    buy.disabled=!forSale||!!mine||this.pending
    buy.onclick=()=>{
     this.status.textContent='계약 중…';this.status.dataset.ok='';this.pending=true
     this.list.querySelectorAll<HTMLButtonElement>('button').forEach(b=>{b.disabled=true})
     this.onBuy('home:'+home)
    }
    entry.append(name,cost,buy);return entry
   }))
   if(!homes.length)this.line.textContent='부동산 오리: 지금은 남은 매물이 없어요. 다음에 또 오세요!'
  }catch{
   if(this.revision!==revision)return
   this.line.textContent='매물 목록을 불러오지 못했어요.'
  }finally{if(this.revision===revision)this.realtyLoading=false}
 }
 // Your own house's parking space: the cars you own, one taken out into the space.
 showParking(label:string,gear:ReadonlySet<string>){
  this.listed='parking';this.reset(label+' 주차칸',null,null);this.status.textContent=''
  const cars=(Object.keys(ownedCars) as OwnedCarId[]).filter(id=>gear.has(id))
  this.line.textContent=cars.length?'주차칸에 꺼낼 차를 고르세요. (무료)':'아직 가진 차가 없어요. 자동차 가게에서 살 수 있어요.'
  this.list.replaceChildren(...cars.map(id=>{
   const entry=el('li'),name=el('b',vehicleName(ownedCars[id])),out=el('button','꺼내기')
   out.type='button';out.onclick=()=>{this.onPark(id);this.close()}
   entry.append(name,el('span'),out);return entry
  }))
 }
 show(index:number,gold:string|null,trade:{id:number}|null,machine=-1){
  this.listed=null
  const shop=shops[index],kind=shopKinds[shop.kind]
  this.shop=index;this.machine=machine;this.dealer=false;this.lastTrade=trade?.id??-1;this.pending=false;this.rollButton=undefined
  this.root.classList.toggle('capsule-shop',shop.kind==='gacha')
  this.status.textContent='';this.status.dataset.ok=''
  this.title.textContent=kind.name
  this.root.hidden=false
  if(shop.kind==='gacha'){void this.loadCapsules();return}
  this.line.textContent=`${kind.merchant}: 어서 오세요! 무엇을 드릴까요?`
  this.list.replaceChildren(...shop.goods.map(id=>{
   const good=goods[id],item=document.createElement('li'),name=document.createElement('b'),price=document.createElement('span'),buy=document.createElement('button')
   name.textContent=good.name;price.textContent=good.price.toLocaleString('ko-KR')+' G'
   buy.type='button';buy.textContent='구매';buy.onclick=()=>{this.status.textContent='거래 중…';this.status.dataset.ok='';this.onBuy(id)}
   item.append(name,price,buy);return item
  }))
  this.status.textContent=gold===null&&shop.goods.length?'골드를 쓰려면 계정으로 입장해야 해요.':'';this.status.dataset.ok=''
 }
 private async loadCapsules(){
  const revision=++this.revision,side=machines[this.machine]
  this.title.textContent=side?machineNames[side]:'뽑기 오리의 경품 안내'
  this.line.textContent='경품을 불러오는 중…';this.list.replaceChildren()
  try{
   const response=await fetch('/api/gacha')
   if(!response.ok)throw Error('Gacha unavailable')
   const state=await response.json() as {machines:GachaMachine[]}
   if(!this.open||this.revision!==revision)return
   this.line.textContent=side?'경품 한 개를 뽑아요. 중복 장비·스킬과 지급 제한 경품은 이용료가 돌아와요.':'기계마다 가격과 경품이 달라요. 양쪽 기계 앞에서 직접 돌릴 수 있어요.'
   for(const machine of state.machines){
    if(side&&machine.machine!==side)continue
    const card=document.createElement('li');card.className='capsule-machine'
    const title=document.createElement('b');title.textContent=side?'1회 이용 금액':machineNames[machine.machine]
    const price=document.createElement('span');price.textContent=machine.price.toLocaleString('ko-KR')+' G'
    card.append(title,price)
    const prizes=document.createElement('div');prizes.className='capsule-prizes'
    const total=machine.prizes.reduce((sum,p)=>sum+p.weight,0)
    if(!total)prizes.textContent='등록된 경품이 없어요.'
    for(const p of machine.prizes){
     const row=document.createElement('div'),label=document.createElement('span'),odds=document.createElement('small')
     label.textContent=p.kind==='gold'?p.amount.toLocaleString('ko-KR')+' G':p.name+(p.kind==='weapon'?` ×${p.amount}`:'')
     odds.textContent=(100*p.weight/total).toLocaleString('ko-KR',{maximumSignificantDigits:4})+'%'
     row.append(label,odds);prizes.append(row)
    }
    card.append(prizes)
    if(side&&total){
     const button=document.createElement('button');button.type='button';button.textContent='캡슐 뽑기'
     button.onclick=()=>{
      if(this.pending)return
      this.pending=true;button.disabled=true
      this.status.textContent='뽑는 중…';this.status.dataset.ok=''
      this.onBuy(`gacha:${side}:${machine.revision}:${crypto.randomUUID()}`)
     }
     this.rollButton=button;card.append(button)
    }
    this.list.append(card)
   }
  }catch{
   if(this.revision!==revision)return
   this.line.textContent='경품 목록을 불러오지 못했어요.'
   const retry=document.createElement('button');retry.type='button';retry.textContent='다시 불러오기';retry.onclick=()=>void this.loadCapsules()
   const entry=document.createElement('li');entry.append(retry);this.list.append(entry)
  }
 }
 close(){if(this.trying){this.trying=null;this.onTry(null)};this.listed=null;this.revision++;this.root.hidden=true;this.shop=-1;this.machine=-1;this.dealer=false;this.pending=false;this.rollButton=undefined;this.capsule.hidden=true}
 // Each frame: show the server's answer to a purchase.
 update(trade:ShopTrade|null){
  if(!this.open||!trade||trade.id===this.lastTrade)return
  if(trade.machine&&trade.machine!==machines[this.machine])return
  this.lastTrade=trade.id;this.status.textContent=trade.text;this.status.dataset.ok=String(trade.ok)
  this.pending=false;this.realtyAt=0
  if(this.rollButton)this.rollButton.disabled=false
  if(trade.capsule){
   this.capsule.dataset.side=trade.machine
   this.capsule.hidden=false
   this.capsule.getAnimations().forEach(animation=>{animation.currentTime=0;animation.play()})
  }
  if(trade.reload&&this.machine>=0)void this.loadCapsules()
 }
}
