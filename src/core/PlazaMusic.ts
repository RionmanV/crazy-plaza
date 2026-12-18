type Track={id:string;title:string;url:string;artist?:string}
type Now={id:string;title:string;offset:number;seconds:number}

// 광장 배경음악: the server decides what plays (a looping playlist on one clock), so everyone
// hears the same song at the same spot. This only follows it: it loads the song the server names,
// seeks to where the server says it is, and checks back every 15 s and whenever a song ends.
// The BGM button only mutes it for this player.
export class PlazaMusic{
 private readonly audio=new Audio()
 private playlist:Track[]=[]
 private current=''
 private now:Now|null=null
 private nowAt=0
 private active=false
 private muted=localStorage.getItem('plaza-bgm-muted')==='1'
 private timer=0

 constructor(private readonly button:HTMLButtonElement){
  const slider=document.querySelector<HTMLInputElement>('#music-volume')!
  const percent=document.querySelector<HTMLOutputElement>('#music-percent')!
  const saved=Number(localStorage.getItem('plaza-bgm-volume')??19)
  slider.value=String(Number.isFinite(saved)?saved:19)
  const applyVolume=()=>{
   this.audio.volume=slider.valueAsNumber/100
   percent.value=slider.value+'%'
   slider.setAttribute('aria-valuetext',percent.value)
  }
  applyVolume()
  slider.addEventListener('input',()=>{
   applyVolume()
   try{localStorage.setItem('plaza-bgm-volume',slider.value)}catch{/* Keep the live setting. */}
  })
  this.audio.preload='auto'
  this.audio.addEventListener('ended',()=>void this.refresh())
  this.audio.addEventListener('loadedmetadata',()=>this.seek(true))
  button.addEventListener('click',()=>{
   this.muted=!this.muted
   try{localStorage.setItem('plaza-bgm-muted',this.muted?'1':'0')}catch{/* The setting still applies for this visit. */}
   this.play()
  })
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void this.refresh();this.play()})
  window.addEventListener('pointerup',event=>{if(event.target!==button&&this.audio.paused)this.play()})
  window.addEventListener('keydown',event=>{if(event.target!==button&&this.audio.paused)this.play()})
  this.updateButton()
 }

 start(){
  if(this.active)return
  this.active=true
  void this.refresh()
 }

 // Where the shared song should be right now, in seconds.
 private expected(){return this.now?this.now.offset+(performance.now()-this.nowAt)/1000:0}

 private async refresh(){
  clearTimeout(this.timer)
  try{
   const response=await fetch('/api/music',{cache:'no-store'})
   if(response.ok){
    const {playlist,now}=await response.json() as {playlist:Track[];now:Now|null}
    this.playlist=playlist;this.now=now;this.nowAt=performance.now()
    this.follow()
   }
  }catch{/* Keep playing what we have while reconnecting. */}
  // Check again in 15 s, or right when the current song should end.
  const left=this.now?(this.now.seconds-this.expected())*1000+300:15_000
  this.timer=window.setTimeout(()=>void this.refresh(),Math.max(1000,Math.min(15_000,left)))
 }

 private follow(){
  const track=this.now&&this.playlist.find(track=>track.id===this.now!.id)
  if(!track){
   this.current=''
   this.audio.removeAttribute('src');this.audio.load();this.updateButton()
   return
  }
  if(track.id!==this.current){this.current=track.id;this.audio.src=track.url}
  else this.seek(false)
  this.play()
 }

 // Jump to the shared spot when a song starts, or when this player has drifted more than 2.5 s.
 private seek(fresh:boolean){
  if(!this.now||this.now.id!==this.current||!Number.isFinite(this.audio.duration))return
  const target=Math.min(this.expected(),Math.max(0,this.audio.duration-.25))
  if(fresh||Math.abs(this.audio.currentTime-target)>2.5)this.audio.currentTime=target
 }

 private play(){
  if(!this.active||this.muted||document.hidden||!this.current){
   this.audio.pause();this.updateButton();return
  }
  this.seek(false)
  void this.audio.play().then(()=>this.updateButton()).catch(()=>this.updateButton())
 }

 private updateButton(){
  this.button.textContent=this.muted?'꺼짐':'켜짐'
  this.button.setAttribute('aria-pressed',String(!this.muted))
  const track=this.playlist.find(track=>track.id===this.current)
  this.button.title=(this.muted?'BGM 켜기':'BGM 끄기')+(track?' · 지금: '+track.title:'')
 }
}
