// Small synthesized sound effects. Audio is optional: every method is a no-op until
// the first pointer press unlocks the AudioContext.
export class ImpactAudio {
 private context?:AudioContext
 private noise?:AudioBuffer
 private hornVoice?:{sources:OscillatorNode[];gain:GainNode}
 unlock(){
  try {
   if(!this.context)this.context=new AudioContext()
   if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
  }catch{ /* Audio is optional on unsupported browsers. */ }
 }
 horn(loudness:number){
  const ctx=this.ctx;if(!ctx)return
  if(loudness<=.001){
   if(!this.hornVoice)return
   const {sources,gain}=this.hornVoice;this.hornVoice=undefined
   gain.gain.setTargetAtTime(0,ctx.currentTime,.018)
   for(const source of sources){source.onended=()=>source.disconnect();source.stop(ctx.currentTime+.09)}
   sources[0].addEventListener('ended',()=>gain.disconnect(),{once:true})
   return
  }
  if(!this.hornVoice){
   const gain=ctx.createGain(),filter=ctx.createBiquadFilter()
   gain.gain.value=0;filter.frequency.value=1150;gain.connect(filter).connect(ctx.destination)
   const sources=[367,489].map(frequency=>{const source=ctx.createOscillator();source.type='triangle';source.frequency.value=frequency;source.connect(gain);source.start();return source})
   sources[0].addEventListener('ended',()=>filter.disconnect(),{once:true})
   this.hornVoice={sources,gain}
  }
  this.hornVoice.gain.gain.setTargetAtTime(loudness*.12,ctx.currentTime,.025)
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
 jetIgnition(boost=false){
  this.whoosh(boost?2600:1600,boost?490:570,boost?.6:.24,boost?.21:.08)
  this.tone('triangle',boost?240:145,boost?92:78,boost?.48:.19,boost?.10:.045,1100)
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
  source.buffer=this.noiseFor(ctx);source.loop=true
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
 // "쾅": a car crash. power is the closing speed (about 3 gentle .. 25 head-on at full speed),
 // near 1 close by .. 0 far away. A deep body thump, crunching metal, glass for hard hits,
 // then the "스윽" of tyres skidding.
 crash(power:number,near=1){
  const v=Math.max(.12,Math.min(1,near))*Math.min(1,.35+power/22)
  this.tone('sine',120,38,.42,.5*v,500)
  this.burst('lowpass',700,.28,.45*v)
  this.tone('square',420,150,.16,.08*v,2200,.01)
  this.burst('bandpass',2400,.12,.2*v,.02)
  if(power>12){this.burst('highpass',5200,.16,.16*v,.05);this.burst('highpass',6800,.1,.1*v,.12)}
  this.whoosh(700,220,.5,.07*v,.12)
 }
 // "뻑/퍽": wood taking a heavy hit. tree: a sharp crack before the knock.
 thud(tree=false,near=1){
  const v=Math.max(.15,Math.min(1,near))
  if(tree)this.burst('highpass',2600,.09,.32*v)
  this.tone('triangle',230,62,.16,.3*v,1100)
  this.burst('bandpass',850,.1,.3*v,.005)
 }
 // A fallen tree or tipped-over furniture hitting the ground.
 land(heavy=false,near=1){
  const v=Math.max(.15,Math.min(1,near))
  this.tone('sine',heavy?80:140,heavy?34:60,heavy?.4:.18,(heavy?.42:.2)*v,400)
  this.burst('lowpass',heavy?380:700,heavy?.35:.14,(heavy?.3:.15)*v)
 }
 // "휘우우욱": water rising with a rushing swell, then a heavy rolling wash and a low boom.
 wave(near=1){
  const v=Math.max(.15,Math.min(1,near))
  this.whoosh(260,1500,.45,.22*v)
  this.whoosh(1700,240,1.2,.3*v,.38)
  this.whoosh(600,150,1.4,.18*v,.5)
  this.tone('sine',110,42,1.1,.2*v,320,.35)
 }
 // A rocket going up: a thin rising whistle with a hiss.
 launch(near=1,length=.65){
  const v=Math.max(.15,Math.min(1,near))
  this.tone('sine',700,2300,length,.05*v,4000)
  this.whoosh(2500,5200,length,.06*v)
 }
 // "팡!" then "타타닥": a sharp bang with a deep thump, and a shower of crackles fading out.
 firework(near=1){
  const v=Math.max(.15,Math.min(1,near))
  this.burst('highpass',1400,.1,.5*v)
  this.tone('sine',160,45,.35,.4*v,600)
  this.burst('lowpass',500,.3,.3*v,.01)
  for(let i=0;i<16;i++){
   const at=.16+i*.045+Math.random()*.05
   this.burst('highpass',3500+Math.random()*3000,.025+Math.random()*.02,(.18-i*.008)*v,at)
  }
 }
 roll(){this.whoosh(1400,350,.3,.16)}
 hop(){this.tone('sine',260,520,.12,.05,1400)}
 boing(){
  this.tone('triangle',180,540,.16,.115,1600)
  this.tone('sine',540,245,.24,.09,1300,.12)
 }
}
