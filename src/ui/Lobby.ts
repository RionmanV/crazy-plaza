import {authConfig, currentUser, login, logout, type User, chooseNickname, guestAccount} from '../net/auth'
import {characters,type Appearance} from '../../server/shared/characters.mjs'
import {mountCharacterPicker,savedAppearance,saveAppearance} from './CharacterPicker'
export function mountLobby(setPlaying: (active: boolean, appearance: Appearance) => void) {
 const panel = document.querySelector<HTMLElement>('#panel')!
 const status = document.querySelector<HTMLElement>('#status')!
 const overlay = document.querySelector<HTMLElement>('#overlay')!
 let user: User | null = null
 let appearance=savedAppearance()
 let closePicker:(()=>void)|undefined
 function play(active: boolean) {
  setPlaying(active,appearance); overlay.hidden = active
  const portrait=document.querySelector<HTMLElement>('.portrait')
  if(portrait)portrait.textContent=characters[appearance.animal].icon
  document.querySelector('aside')!.hidden = !active
  document.querySelector('footer')!.hidden = !active
  document.querySelector<HTMLElement>('#side-buttons')!.hidden = !active
 }
 function reset() {closePicker?.();closePicker=undefined;panel.replaceChildren(); status.textContent = ''; play(false)}
 function note(text: string) {const p = document.createElement('p'); p.textContent = text; panel.append(p)}
 function button(label: string, action: () => void | Promise<void>, primary = false) {
  const b = document.createElement('button')
  b.textContent = label; b.classList.toggle('primary', primary)
  b.onclick = async () => {
   b.disabled = true; status.textContent = ''
   try {await action()} catch(e) {status.textContent = e instanceof Error ? e.message : '다시 시도해 주세요.'}
   finally {b.disabled = false}
  }
  panel.append(b); return b
 }
 function enter(name: string) {document.querySelector('#hud-name')!.textContent = name; play(true)}
 let guest: {name: string; gold: string} | null = null
 function soon(title: string) {reset(); note(title + ' 준비 중'); button('로비로 돌아가기', lobby)}
 // The same three menus for Google and guest accounts: 캐릭터 · 상점 · 뽑기.
 function menu(name: string, gold: string, enterPlaza: () => void | Promise<void>) {
  note(name + '님 · ' + Number(gold).toLocaleString() + ' 골드')
  button('광장 입장', enterPlaza, true)
  button('캐릭터 · '+characters[appearance.animal].name,chooseCharacter)
  button('상점', () => soon('상점'))
  button('뽑기', () => soon('뽑기'))
 }
 function chooseCharacter(){
  reset()
  closePicker=mountCharacterPicker(panel,appearance,selected=>{
   appearance=selected;saveAppearance(appearance);lobby()
  },lobby)
 }
 function lobby() {
  reset()
  if (user) {
   if (!user.nickname) {
    note(user.name+'님, 광장에서 사용할 닉네임을 정해 주세요.')
    const input=document.createElement('input');input.maxLength=12;input.placeholder='한글·영문·숫자·밑줄 2~12자';input.setAttribute('aria-label','닉네임');panel.append(input)
    button('닉네임 확정',async()=>{const chosen=input.value.trim();if(!/^[가-힣A-Za-z0-9_]{2,12}$/.test(chosen))throw new Error('닉네임은 2~12자로 입력해 주세요.');await chooseNickname(chosen);await load()},true)
    button('로그아웃',async()=>{await logout();user=null;await load()})
    return
   }
   menu(user.nickname, String(user.gold), async () => {
    user = (await currentUser()).user
    if (!user) {await load(); return}
    enter(user.nickname || user.name)
   })
   if(user.role==='SUPER_ADMIN')button('관리자 메뉴',()=>soon('관리자 기능'))
   button('로그아웃', async () => {await logout(); user = null; await load()})
  } else if (guest) {
   const name = guest.name
   menu(name, guest.gold, () => enter(name))
   button('처음 화면으로', () => {guest = null; lobby()})
  } else {
   button('캐릭터 · '+characters[appearance.animal].name,chooseCharacter)
   button('Google로 로그인', login, true)
   button('게스트로 입장', async () => {
    guest = await guestAccount()
    // No guest record (server busy or offline): play right away as a temporary guest.
    if (guest) lobby(); else enter('게스트')
   }, true).classList.add('guest')
  }
 }
 async function load() {
  try {
   user = (await currentUser()).user; lobby()
   if (!user && !(await authConfig()).configured && !closePicker) note('Google 로그인 준비 중 · 게스트로 먼저 놀아보세요!')
  } catch {user = null; lobby(); note('로그인 서버 준비 중 · 게스트 플레이를 이용할 수 있어요.')}
 }
 document.querySelector<HTMLButtonElement>('#back')!.onclick = () => {void load()}
 const error = new URL(location.href).searchParams.get('login_error')
 if (error) history.replaceState(null, '', location.pathname)
 void load().then(() => {if (error) status.textContent = 'Google 로그인을 완료하지 못했어요. 다시 시도해 주세요.'})
}

