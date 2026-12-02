// Small synthesized sound effects. Audio is optional: every method is a no-op until
// the first pointer press unlocks the AudioContext.
export class ImpactAudio {
 private context?:AudioContext
 private noise?:AudioBuffer
 unlock(){
  try {
   if(!this.context)this.context=new AudioContext()
   if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
  }catch{ /* Audio is optional on unsupported browsers. */ }
 }
 private get ctx(){const c=this.context;return c&&c.state==='running'?c:undefined}
 private tone(type:OscillatorType,from:number,to:number,decay:number,peak:number,cutoff:number,delay=0){
  const ctx=this.ctx;if(!ctx)return
  const start=ctx.currentTime+delay
  const tone=ctx.createOscillator(),volume=ctx.createGain(),filter=ctx.createBiquadFilter()
  tone.type=type
  tone.frequency.setValueAtTime(from,start)
  tone.frequency.exponentialRampToValueAtTime(to,start+decay)
  filter.type='lowpass';filter.frequency.value=cutoff
  volume.gain.setValueAtTime(.001,start)
  volume.gain.exponentialRampToValueAtTime(peak,start+.008)
  volume.gain.exponentialRampToValueAtTime(.001,start+decay)
  tone.connect(filter).connect(volume).connect(ctx.destination)
  tone.onended=()=>{tone.disconnect();filter.disconnect();volume.disconnect()}
  tone.start(start);tone.stop(start+decay+.01)
 }
 // 0.6 s of white noise, made once and shared by every noisy sound.
 private noiseFor(ctx:AudioContext){
  if(!this.noise){
   this.noise=ctx.createBuffer(1,ctx.sampleRate*.6,ctx.sampleRate)
   const data=this.noise.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  }
  return this.noise
 }
 // Filtered noise sweeping down: the "whoosh" of a swing or a roll.
 private whoosh(from:number,to:number,length:number,peak:number,delay=0){
  const ctx=this.ctx;if(!ctx)return
  const start=ctx.currentTime+delay
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=ctx.createGain()
  source.buffer=this.noiseFor(ctx)
  filter.type='bandpass';filter.Q.value=1.4
  filter.frequency.setValueAtTime(from,start)
  filter.frequency.exponentialRampToValueAtTime(to,start+length)
  volume.gain.setValueAtTime(.001,start)
  volume.gain.exponentialRampToValueAtTime(peak,start+length*.35)
  volume.gain.exponentialRampToValueAtTime(.001,start+length)
  source.connect(filter).connect(volume).connect(ctx.destination)
  source.onended=()=>{source.disconnect();filter.disconnect();volume.disconnect()}
  source.start(start);source.stop(start+length+.02)
 }
 // Katana: a thin high whoosh with a ring of steel; hit 2 is the stab flurry, four quick hisses and a long one.
 slash(hit:number,stabGap=.075){
  if(hit===2){
   for(let i=0;i<4;i++)this.whoosh(3800,1800,.07,.13,i*stabGap)
   this.whoosh(4200,900,.2,.24,4*stabGap);this.tone('sine',2600,2100,.18,.035,6000,4*stabGap)
   return
  }
  this.whoosh(5200,1100,.17,.26);this.tone('sine',2900,2300,.22,.04,7000,.02)
 }
 play(hit:boolean){
  if(hit)this.tone('triangle',158,49,.15,.22,1200)
  else this.tone('sine',325,118,.075,.05,750)
 }
 // Heavy two-tone "hoong" for the hammer, a light flick for jabs.
 swing(hammer:boolean){
  if(hammer){this.whoosh(900,180,.34,.32);this.tone('sine',140,70,.3,.06,500,.04)}
  else this.play(false)
 }
 // Squeaky toy: a quick rising chirp then a falling one.
 squeak(){
  this.tone('square',620,1500,.07,.07,3200)
  this.tone('square',1350,520,.12,.06,3000,.07)
  this.tone('triangle',150,60,.14,.14,900)
 }
 // Filtered noise burst with a fixed filter: the crack and crackle of thunder.
 private burst(type:BiquadFilterType,frequency:number,length:number,peak:number,delay=0){
  const ctx=this.ctx;if(!ctx)return
  const start=ctx.currentTime+delay
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=ctx.createGain()
  source.buffer=this.noiseFor(ctx);source.playbackRate.value=.7+Math.random()*.5
  filter.type=type;filter.frequency.value=frequency
  volume.gain.setValueAtTime(.001,start)
  volume.gain.exponentialRampToValueAtTime(peak,start+.006)
  volume.gain.exponentialRampToValueAtTime(.001,start+length)
  source.connect(filter).connect(volume).connect(ctx.destination)
  source.onended=()=>{source.disconnect();filter.disconnect();volume.disconnect()}
  source.start(start);source.stop(start+Math.min(length+.02,.58))
 }
 // "콰가강": a sharp crack, a stutter of crackles, then a deep boom and rumble.
 // near: 1 right under the bolt, falling toward 0 far away.
 thunder(near=1){
  const v=Math.max(.15,Math.min(1,near))
  this.burst('highpass',1800,.12,.55*v)
  for(const [delay,peak] of [[.05,.4],[.11,.33],[.17,.22]])this.burst('bandpass',1200+Math.random()*900,.07,peak*v,delay)
  this.tone('sine',95,32,1.1,.42*v,400,.02)
  this.tone('triangle',60,28,.9,.2*v,300,.08)
  this.burst('lowpass',260,.55,.35*v,.04)
 }
 roll(){this.whoosh(1400,350,.3,.16)}
 hop(){this.tone('sine',260,520,.12,.05,1400)}
 boing(){
  this.tone('triangle',180,540,.16,.115,1600)
  this.tone('sine',540,245,.24,.09,1300,.12)
 }
}
