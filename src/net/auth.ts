export type User = { id: string; name: string; email: string; nickname: string | null; gold: string; role: 'USER' | 'SUPER_ADMIN'; firstLoginReward: number | null }
type Config = { configured: boolean; origin: string }
async function request<T>(path: string, init?: RequestInit): Promise<T> {
 const res = await fetch('/api/auth/' + path, { credentials: 'same-origin', ...init })
 if (!res.ok) throw new Error('로그인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
 return res.json() as Promise<T>
}
export const authConfig = () => request<Config>('config')
export const currentUser = () => request<{user: User | null}>('session')
export const claimFirstLoginReward = () => request<{claimed:boolean}>('first-login-reward',{method:'POST'})
export async function login() {
 const config = await authConfig()
 if (!config.configured) throw new Error('Google 로그인 설정 준비 중이에요.')
 location.assign(config.origin + '/api/auth/google')
}
export const logout = () => request<{ok: boolean}>('logout', {method: 'POST'})


// Opens (or resumes) this browser's guest account. Null when the server cannot save guests
// right now; the lobby then still lets you play as an unsaved guest.
export async function guestAccount():Promise<{name:string;gold:string}|null> {
 try {
  const res=await fetch('/api/guest',{method:'POST',credentials:'same-origin'})
  return res.ok?(await res.json() as {guest:{name:string;gold:string}}).guest:null
 } catch {return null}
}

export async function chooseNickname(nickname: string) {
 const res=await fetch('/api/profile/nickname',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({nickname})})
 if(!res.ok)throw new Error(res.status===409?'이미 사용 중이거나 설정된 닉네임이에요.':'닉네임을 저장하지 못했어요.')
}
export async function inventory():Promise<{characters:{name:string;equipped:boolean}[];weapons:{name:string;equipped:boolean}[]}> {
 const res=await fetch('/api/inventory',{credentials:'same-origin'})
 if(!res.ok)throw new Error('인벤토리를 불러오지 못했어요.')
 return res.json()
}
