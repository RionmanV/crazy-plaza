import type {DuckOrder,PlayerSnapshot} from '../net/Network'

// The AI 오리 window (E next to one), like the 비서봇's. Free: take it along (admins only for
// now). Yours: 따라와 / 기다려 and 돌려보내기, how to talk to it, and how much of this hour's AI
// budget is used. Someone else's: only whose it is. The server decides everything.
export class DuckMenu {
 private readonly panel=document.querySelector<HTMLElement>('#duck-menu')!
 private readonly status=this.panel.querySelector<HTMLElement>('.assistant-status')!
 private readonly actions=this.panel.querySelector<HTMLElement>('.assistant-actions')!
 private duck='';private key='';private releasing=false
 constructor(private readonly send:(order:DuckOrder)=>void){
  this.panel.querySelector('.panel-close')!.addEventListener('click',()=>this.close())
 }
 get open(){return !this.panel.hidden}
 get who(){return this.open?this.duck:''}
 show(id:string){this.duck=id;this.releasing=false;this.key='';this.panel.hidden=false}
 close(){this.panel.hidden=true;this.duck=''}
 update(duck:PlayerSnapshot|undefined){
  if(!this.open)return
  const a=duck?.aiduck
  if(!duck||!a){this.close();return}
  const key=JSON.stringify([a,duck.name,this.releasing])
  if(key===this.key)return
  this.key=key
  this.actions.replaceChildren()
  const button=(text:string,onClick:()=>void,on=false,disabled=false)=>{
   const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;if(on)b.classList.add('on');b.onclick=onClick;this.actions.append(b);return b
  }
  const order=(o:DuckOrder['order'])=>{this.send({no:a.no,order:o});this.releasing=false;this.key=''}
  if(!a.owner){
   this.status.textContent='귀여운 로봇 AI 오리예요. 데려가면 졸졸 따라다니고, 채팅으로 시키는 일을 해요.\n"오리야 …"로 말을 걸어요 (예: 오리야 따라와, 오리야 춤춰, 오리야 이름은 꽥돌이야).'
   button('데려가기',()=>order('take'),false,!a.canTake)
   if(!a.canTake){const note=document.createElement('small');note.textContent='지금은 관리자만 데려갈 수 있어요.';this.actions.append(note)}
   return
  }
  if(!a.mine){this.status.textContent=`${a.owner}님과 다니는 ${duck.name}예요.`;return}
  const doing=a.order==='stay'?'기다리는 중':a.order==='follow'?'따라오는 중':'시킨 일 하는 중'
  this.status.textContent=`내 ${duck.name} · ${doing}${a.thinking?' · 생각 중…':''}\n"오리야 …" 또는 "${duck.name} …"로 시키면 돼요. 대답하고 25초 동안은 이름 없이 이어서 말해도 알아들어요.\n이번 1시간 AI 사용량 ${Math.round(a.used*100)}%${a.used>=1?' · 충전 중 (따라다니기만 해요)':''}`
  button('따라와',()=>order('follow'),a.order==='follow')
  button('기다려',()=>order('stay'),a.order==='stay')
  button(this.releasing?'정말 돌려보낼까요?':'돌려보내기',()=>{if(this.releasing)order('release');else{this.releasing=true;this.key=''}},this.releasing)
 }
}
