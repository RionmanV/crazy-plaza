import {hidePrices,hideNames} from '../../server/shared/jungle.mjs'

type Bag={tiger:number;leopard:number;bear:number}
const kinds=['tiger','leopard','bear'] as const
// 정글 잡화상: pick how many 호랑이 / 표범 가죽 to sell (− / + / 전부), see the total, 팔기.
export class HideShop{
 private readonly root=document.createElement('section')
 private readonly rows=new Map<keyof Bag,{have:HTMLElement;count:HTMLElement}>()
 private readonly total=document.createElement('p')
 private readonly sell=document.createElement('button')
 private bag:Bag={tiger:0,leopard:0,bear:0}
 private pick:Bag={tiger:0,leopard:0,bear:0}
 constructor(onSell:(want:Bag)=>void){
  this.root.id='hide-shop';this.root.className='ask-box';this.root.hidden=true;this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','정글 잡화상')
  const title=document.createElement('h2');title.textContent='🛖 정글 잡화상'
  const line=document.createElement('p');line.className='shop-line';line.textContent='가죽 가져왔나? 몇 장 팔 건지 골라 봐.'
  const list=document.createElement('div');list.className='hide-rows'
  for(const kind of kinds){
   const row=document.createElement('div');row.className='hide-row'
   const name=document.createElement('span');name.className='hide-name';name.textContent=`${hideNames[kind]} · ${hidePrices[kind]}G`
   const have=document.createElement('span');have.className='hide-have'
   const step=(d:number|'all')=>()=>{this.pick[kind]=d==='all'?this.bag[kind]:Math.max(0,Math.min(this.bag[kind],this.pick[kind]+d));this.render()}
   const button=(text:string,act:()=>void,label:string)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.onclick=act;return b}
   const count=document.createElement('output');count.className='hide-count'
   row.append(name,have,button('−',step(-1),hideNames[kind]+' 한 장 빼기'),count,button('+',step(1),hideNames[kind]+' 한 장 더'),button('전부',step('all'),hideNames[kind]+' 전부'))
   list.append(row);this.rows.set(kind,{have,count})
  }
  this.total.className='shop-line hide-total'
  const buttons=document.createElement('div');buttons.className='cocoa-buttons'
  this.sell.type='button';this.sell.className='cocoa-yes';this.sell.textContent='팔기'
  this.sell.onclick=()=>{if(this.pick.tiger+this.pick.leopard+this.pick.bear>0){onSell({...this.pick});this.pick={tiger:0,leopard:0,bear:0};this.render()}}
  const close=document.createElement('button');close.type='button';close.textContent='닫기';close.onclick=()=>this.close()
  buttons.append(this.sell,close)
  this.root.append(title,line,list,this.total,buttons)
  document.querySelector('#plaza-hud')!.append(this.root)
 }
 get open(){return !this.root.hidden}
 show(bag:Bag){this.pick={tiger:0,leopard:0,bear:0};this.root.hidden=false;this.setBag(bag)}
 close(){this.root.hidden=true}
 // What the bag holds now (after a sale the server sends the rest).
 setBag(bag:Bag){
  if(bag.bear===this.bag.bear&&bag.tiger===this.bag.tiger&&bag.leopard===this.bag.leopard&&this.rows.get('tiger')!.have.textContent)return
  this.bag={...bag}
  for(const kind of kinds)this.pick[kind]=Math.min(this.pick[kind],bag[kind])
  this.render()
 }
 private render(){
  for(const kind of kinds){const row=this.rows.get(kind)!;row.have.textContent=`보유 ${this.bag[kind]}장`;row.count.textContent=String(this.pick[kind])}
  const gold=kinds.reduce((sum,kind)=>sum+this.pick[kind]*hidePrices[kind],0)
  this.total.textContent=this.bag.tiger+this.bag.leopard+this.bag.bear?`합계 ${gold}G`:'가진 가죽이 없어요. 정글에서 호랑이, 표범, 곰을 잡아 오세요.'
  this.sell.disabled=gold===0
 }
}
