import type {Apparel} from '../../server/shared/apparel.mjs'
import {currentUser,login,logout,chooseNickname,type User} from '../net/auth'
import {characters,type Appearance} from '../../server/shared/characters.mjs'
import {mountCharacterPicker,savedAppearance,saveAppearance} from './CharacterPicker'

export function mountPlazaUI(onEnter:(appearance:Appearance)=>void,onAppearance:(appearance:Appearance)=>void,onPicker:(open:boolean)=>void,getClothing:()=>Apparel){
 const dialog=document.querySelector<HTMLDialogElement>('#character-dialog')!
 const panel=dialog.querySelector<HTMLElement>('#character-panel')!
 const change=document.querySelector<HTMLButtonElement>('#change-character')!
 const portrait=document.querySelector<HTMLElement>('.portrait')!
 let appearance=savedAppearance()
 let disposePreview:(()=>void)|undefined
 const updatePortrait=()=>{portrait.textContent=characters[appearance.animal].icon}
 change.onclick=()=>{
  if(dialog.open)return
  disposePreview=mountCharacterPicker(panel,appearance,selected=>{
   appearance=selected;saveAppearance(selected);updatePortrait();onAppearance(selected);dialog.close()
  },()=>dialog.close(),getClothing())
  dialog.showModal();onPicker(true)
 }
 dialog.addEventListener('close',()=>{
  disposePreview?.();disposePreview=undefined;panel.replaceChildren()
  onPicker(false);change.focus()
 })
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
 for(const selector of ['aside','footer','#side-buttons'])document.querySelector<HTMLElement>(selector)!.hidden=false
 updatePortrait()
 onEnter(appearance)
 mountAccountOptions()
}

function mountAccountOptions(){
 const details=document.querySelector<HTMLDetailsElement>('#account-options')!
 const panel=details.querySelector<HTMLElement>('.account-content')!
 const message=details.querySelector<HTMLElement>('.account-status')!
 const render=(user:User|null)=>{
  panel.replaceChildren()
  const action=document.createElement('button')
  action.type='button';action.textContent=user?'Google 로그아웃':'Google 로그인'
  action.onclick=async()=>{
   action.disabled=true
   try{if(user){await logout();location.reload()}else await login()}
   catch(error){message.textContent=error instanceof Error?error.message:'계정에 연결하지 못했어요.'}
   finally{action.disabled=false}
  }
  panel.append(action)
  if(!user||user.nickname)return
  const form=document.createElement('form'),field=document.createElement('input'),save=document.createElement('button')
  field.maxLength=12;field.minLength=2;field.required=true;field.placeholder='광장 닉네임';field.setAttribute('aria-label','광장 닉네임')
  save.type='submit';save.textContent='저장'
  form.append(field,save);panel.append(form)
  form.onsubmit=async e=>{
   e.preventDefault()
   try{await chooseNickname(field.value.trim());location.reload()}
   catch(error){message.textContent=error instanceof Error?error.message:'닉네임을 저장하지 못했어요.'}
  }
 }
 details.addEventListener('toggle',()=>{
  if(!details.open)return
  message.textContent=''
  void currentUser().then(({user})=>render(user),()=>{message.textContent='계정에 연결하지 못했어요.'})
 })
}
