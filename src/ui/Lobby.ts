import type {Apparel} from '../../server/shared/apparel.mjs'
import {currentUser,login,logout,chooseNickname,claimFirstLoginReward,type User} from '../net/auth'
import type {Appearance} from '../../server/shared/characters.mjs'
import {mountCharacterPicker,savedAppearance,saveAppearance} from './CharacterPicker'

export function mountPlazaUI(onEnter:(appearance:Appearance)=>void,onAppearance:(appearance:Appearance)=>void,onPicker:(open:boolean)=>void,getClothing:()=>Apparel){
 const dialog=document.querySelector<HTMLDialogElement>('#character-dialog')!
 const panel=dialog.querySelector<HTMLElement>('#character-panel')!
 const change=document.querySelector<HTMLButtonElement>('#change-character')!
 const settings=document.querySelector<HTMLDialogElement>('#settings-dialog')!
 const settingsButton=document.querySelector<HTMLButtonElement>('#settings-button')!
 const portrait=document.querySelector<HTMLImageElement>('.portrait')!
 let appearance=savedAppearance()
 let disposePreview:(()=>void)|undefined
 const updatePortrait=()=>{portrait.src=`/portraits/${appearance.animal}-${appearance.color}.webp`}
 change.onclick=()=>{
  if(dialog.open)return
  settings.close()
  disposePreview=mountCharacterPicker(panel,appearance,selected=>{
   appearance=selected;saveAppearance(selected);updatePortrait();onAppearance(selected);dialog.close()
  },()=>dialog.close(),getClothing())
  dialog.showModal();onPicker(true)
 }
 dialog.addEventListener('close',()=>{
  disposePreview?.();disposePreview=undefined;panel.replaceChildren()
  onPicker(false);settingsButton.focus()
 })
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
 for(const selector of ['aside','footer','#side-buttons'])document.querySelector<HTMLElement>(selector)!.hidden=false
 updatePortrait()
 onEnter(appearance)
 void currentUser().then(async ({user})=>{
  mountAccountControls(user)
  if(!user)return
  if(user.firstLoginReward)await showFirstLoginReward(user.firstLoginReward,onPicker)
  if(!user.nickname)askNickname()
 },()=>mountAccountControls(null))
}

function showFirstLoginReward(amount:number,onPicker:(open:boolean)=>void){
 const dialog=document.querySelector<HTMLDialogElement>('#first-login-reward')!
 const claim=dialog.querySelector<HTMLButtonElement>('.reward-claim')!
 const later=dialog.querySelector<HTMLButtonElement>('.reward-later')!
 const message=dialog.querySelector<HTMLElement>('.reward-message')!
 dialog.querySelector('.reward-amount')!.textContent=amount.toLocaleString('ko-KR')+'G'
 later.onclick=()=>dialog.close()
 dialog.addEventListener('cancel',event=>{if(later.disabled)event.preventDefault()})
 claim.onclick=async()=>{
  claim.disabled=true;later.disabled=true;message.textContent=''
  try{
   const {claimed}=await claimFirstLoginReward()
   message.textContent=claimed?amount.toLocaleString('ko-KR')+'G를 받았어요.':'이미 수령한 보상이에요.'
   claim.hidden=true
   later.textContent='닫기'
   later.disabled=false
   later.focus()
  }catch{
   message.textContent='보상을 받지 못했어요. 잠시 후 다시 눌러 주세요.'
   claim.disabled=false;later.disabled=false
  }
 }
 return new Promise<void>(resolve=>{
  dialog.addEventListener('close',()=>{onPicker(false);resolve()},{once:true})
  dialog.showModal();onPicker(true)
 })
}

// Signed in with Google but no nickname yet (a new account): ask for one first.
// "나중에" closes it; it asks again next time until one is chosen.
function askNickname(){
 const dialog=document.createElement('dialog');dialog.id='nickname-dialog';dialog.setAttribute('aria-label','닉네임 정하기')
 const form=document.createElement('form'),title=document.createElement('h2'),line=document.createElement('p')
 const field=document.createElement('input'),message=document.createElement('p'),buttons=document.createElement('div')
 const save=document.createElement('button'),later=document.createElement('button')
 title.textContent='광장에서 쓸 닉네임을 정해 주세요'
 line.textContent='한글·영문·숫자·_ 2~12자. 다른 사람과 겹치면 안 돼요.'
 field.maxLength=12;field.minLength=2;field.required=true;field.pattern='[가-힣A-Za-z0-9_]{2,12}';field.placeholder='닉네임';field.setAttribute('aria-label','닉네임')
 field.autocomplete='off';field.spellcheck=false
 message.className='nickname-message';message.setAttribute('role','alert')
 buttons.className='nickname-buttons'
 save.type='submit';save.className='nickname-save';save.textContent='정하기'
 later.type='button';later.textContent='나중에'
 buttons.append(later,save);form.append(title,line,field,message,buttons);dialog.append(form)
 document.body.append(dialog)
 field.oninput=()=>{message.textContent=field.validity.patternMismatch?'한글·영문·숫자·_ 만 쓸 수 있어요.':''}
 later.onclick=()=>dialog.close()
 dialog.addEventListener('close',()=>dialog.remove())
 form.onsubmit=async e=>{
  e.preventDefault()
  const chosen=field.value.trim()
  if(!/^[가-힣A-Za-z0-9_]{2,12}$/.test(chosen)){message.textContent='한글·영문·숫자·_ 2~12자로 정해 주세요.';return}
  save.disabled=true;message.textContent=''
  try{
   await chooseNickname(chosen)
   document.querySelector('#hud-name')!.textContent=chosen
   // The same box in 설정 (made before a nickname was chosen) is no longer needed.
   document.querySelector('#account-options .nickname-form')?.remove()
   dialog.close()
  }catch(error){message.textContent=error instanceof Error?error.message:'닉네임을 저장하지 못했어요.'}
  finally{save.disabled=false}
 }
 dialog.showModal();field.focus()
}

function mountAccountControls(user:User|null){
 const loginButton=document.querySelector<HTMLButtonElement>('#account-button')!
 const action=document.querySelector<HTMLButtonElement>('#settings-account-button')!
 const panel=document.querySelector<HTMLElement>('#account-options .account-content')!
 const message=document.querySelector<HTMLElement>('#account-options .account-status')!
 const connect=async(action:HTMLButtonElement,onError:(text:string)=>void)=>{
  action.disabled=true
  message.textContent=''
  try{if(user){await logout();location.reload()}else await login()}
  catch(error){onError(error instanceof Error?error.message:'계정에 연결하지 못했어요.')}
  finally{action.disabled=false}
 }
 action.textContent=user?'Google 로그아웃':'Google 로그인'
 action.onclick=()=>void connect(action,text=>{message.textContent=text})
 action.hidden=false
 if(!user){
  loginButton.textContent='Google 로그인'
  loginButton.title='Google 계정으로 로그인해 골드와 가방을 저장해요'
  loginButton.onclick=()=>void connect(loginButton,text=>{loginButton.title=text;alert(text)})
  loginButton.hidden=false
 }
 if(user&&!user.nickname){
  const form=document.createElement('form'),field=document.createElement('input'),save=document.createElement('button')
  form.className='nickname-form'
  field.maxLength=12;field.minLength=2;field.required=true;field.placeholder='광장 닉네임';field.setAttribute('aria-label','광장 닉네임')
  save.type='submit';save.textContent='저장'
  form.append(field,save);panel.append(form)
  form.onsubmit=async e=>{
   e.preventDefault()
   try{await chooseNickname(field.value.trim());location.reload()}
   catch(error){message.textContent=error instanceof Error?error.message:'닉네임을 저장하지 못했어요.'}
  }
 }
}
