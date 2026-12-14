import {katanaFlurry,windupFor} from '../../server/shared/weapons.mjs'
import blinkSound from '../assets/blink.mp3'

// Small synthesized sound effects. Audio is optional: every method is a no-op until
// the first pointer press unlocks the AudioContext.
export class ImpactAudio {
 private context?:AudioContext
 private noise?:AudioBuffer
 private blinkBuffer?:Promise<AudioBuffer|undefined>
 private hornVoice?:{sources:OscillatorNode[];gain:GainNode;real:boolean}
 private jetRushVoice?:{tone:OscillatorNode;shimmer:OscillatorNode;gain:GainNode;volume:number}
 private baseballVoice?:{tone:OscillatorNode;gain:GainNode}
 private pianoWave?:PeriodicWave
 private readonly pianoVoices=new Map<number,{strings:OscillatorNode[];envelope:GainNode;volume:GainNode;loudness:number}>()
 unlock(){
  try {
   if(!this.context)this.context=new AudioContext()
   if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
   void this.loadBlink(this.context)
  }catch{ /* Audio is optional on unsupported browsers. */ }
 }
 // The car horn. real: the Retona's truck-like horn (two buzzy reeds a third apart, brighter
 // and louder) instead of the toy car's soft beep. Switching kind restarts the voice.
 horn(loudness:number,real=false){
  const ctx=this.ctx;if(!ctx)return
  if(this.hornVoice&&this.hornVoice.real!==real&&loudness>.001)this.horn(0)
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
   gain.gain.value=0;filter.frequency.value=real?2600:1150;gain.connect(filter).connect(ctx.destination)
   // A real horn: sawtooth reeds slightly out of tune with each other, so they beat and buzz.
   const tones:[number,OscillatorType][]=real?[[415,'sawtooth'],[419,'square'],[523,'sawtooth'],[527,'square']]:[[367,'triangle'],[489,'triangle']]
   const sources=tones.map(([frequency,type])=>{const source=ctx.createOscillator();source.type=type;source.frequency.value=frequency;source.connect(gain);source.start();return source})
   sources[0].addEventListener('ended',()=>filter.disconnect(),{once:true})
   if(real){filter.Q.value=2.2}
   this.hornVoice={sources,gain,real}
  }
  this.hornVoice.gain.gain.setTargetAtTime(loudness*(this.hornVoice.real?.075:.12),ctx.currentTime,.025)
 }
 private get ctx(){const c=this.context;return c&&c.state==='running'?c:undefined}
 piano(notes?:ReadonlyMap<number,number>){
  const ctx=this.ctx;if(!ctx)return
  const now=ctx.currentTime
  for(const [note,voice] of this.pianoVoices){
   if(notes?.has(note))continue
   this.pianoVoices.delete(note)
   voice.envelope.gain.cancelScheduledValues(now)
   voice.envelope.gain.setTargetAtTime(0,now,.06)
   for(const string of voice.strings)string.stop(now+.36)
  }
  if(!notes?.size)return
  this.pianoWave??=ctx.createPeriodicWave(new Float32Array(6),new Float32Array([0,.84,.36,.15,.08,.04]))
  for(const [note,loudness] of notes){
   const old=this.pianoVoices.get(note)
   if(old){
    if(Math.abs(old.loudness-loudness)>.025){old.volume.gain.setTargetAtTime(loudness,now,.06);old.loudness=loudness}
    continue
   }
   const frequency=440*2**((note-69)/12),envelope=ctx.createGain(),volume=ctx.createGain()
   envelope.gain.value=0;volume.gain.value=loudness
   envelope.gain.setTargetAtTime(.092,now,.007)
   envelope.gain.setTargetAtTime(.010,now+.048,.26)
   envelope.connect(volume).connect(ctx.destination)
   const strings=[-.8,1.1].map(cents=>{
    const string=ctx.createOscillator()
    string.setPeriodicWave(this.pianoWave!);string.frequency.value=frequency;string.detune.value=cents
    string.connect(envelope);string.onended=()=>string.disconnect();string.start()
    return string
   })
   strings[0].addEventListener('ended',()=>{envelope.disconnect();volume.disconnect()},{once:true})
   this.pianoVoices.set(note,{strings,envelope,volume,loudness})
  }
 }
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
 repulsor(beam=false){
  this.tone('triangle',beam?180:720,beam?470:170,beam?.28:.24,beam?.065:.11,2800)
  this.whoosh(2600,beam?1150:740,beam?.28:.20,.10)
 }
 jetIgnition(boost=false){
  this.whoosh(boost?2600:1600,boost?490:570,boost?.6:.24,boost?.21:.08)
  this.tone('triangle',boost?240:145,boost?92:78,boost?.48:.19,boost?.10:.045,1100)
 }
 jetRoll(enter:boolean,near=1){
  if(near<=.01)return
  this.whoosh(enter?560:2300,enter?3100:820,.23,.15*near)
  this.tone('triangle',enter?190:550,enter?540:225,.20,.10*near,2400)
  this.tone('sine',enter?440:740,enter?940:380,.14,.065*near,3600,.065)
 }
 jetContact(near=1){
  if(near<=.01)return
  this.whoosh(3800,610,.13,.16*near)
  this.tone('triangle',205,74,.12,.13*near,2200)
 }
 // 파도풀 시작: a ship's horn, 뿌우우우~ — two low reeds a fifth apart that swell in, hold for about
 // a second with a slow waver and fade, through a dark filter so it sounds big and far.
 waveWarning(near:number){
  const ctx=this.ctx
  if(!ctx||near<=.01)return
  const start=ctx.currentTime,hold=1.05,end=start+hold+.45
  const volume=ctx.createGain(),filter=ctx.createBiquadFilter(),wobble=ctx.createOscillator(),depth=ctx.createGain()
  filter.type='lowpass';filter.frequency.value=520;filter.Q.value=.9
  volume.gain.setValueAtTime(.0001,start)
  volume.gain.exponentialRampToValueAtTime(.2*near,start+.16)
  volume.gain.setValueAtTime(.2*near,start+hold)
  volume.gain.exponentialRampToValueAtTime(.0001,end)
  wobble.frequency.value=4.6;depth.gain.value=1.4;wobble.connect(depth)
  const reeds=[[92,'sawtooth',1],[92.6,'sawtooth',.8],[138,'triangle',.55]] as const
  const sources=reeds.map(([pitch,type,level])=>{
   const reed=ctx.createOscillator(),mix=ctx.createGain()
   reed.type=type;reed.frequency.setValueAtTime(pitch*.94,start);reed.frequency.exponentialRampToValueAtTime(pitch,start+.22)
   depth.connect(reed.frequency);mix.gain.value=level
   reed.connect(mix).connect(filter);reed.start(start);reed.stop(end+.02)
   return reed
  })
  filter.connect(volume).connect(ctx.destination)
  wobble.start(start);wobble.stop(end+.02)
  sources[0].onended=()=>{for(const node of [...sources,wobble,depth,filter,volume])node.disconnect()}
 }
 poolWave(near:number){
  if(near<=.05)return
  this.whoosh(760,240,1.02,.085*near)
  this.whoosh(2500,540,1.25,.12*near,.16)
 }
 // 야추 다이스: dice rattling in the cup and clacking onto the table.
 diceRoll(){
  for(let i=0;i<7;i++)this.tone('triangle',900+((i*373)%500),620,.05,.05,5200,i*.045+(i>4?.12:0))
  this.tone('triangle',300,180,.09,.06,2400,.36)
 }
 // 할리갈리 bell: a bright "띵!" (a wrong ring sounds the same, with a low buzz after it).
 tableBell(ok=true){
  this.tone('sine',2480,2470,.9,.16,9000);this.tone('sine',3720,3700,.5,.06,9000);this.tone('triangle',1240,1238,.6,.05,6000)
  if(!ok)this.tone('sawtooth',150,120,.35,.05,900,.12)
 }
 // 전화 벨소리: one ring of a phone (two quick trills of a bright two-note warble).
 ring(){
  for(let i=0;i<8;i++){const t=i*.075+(i>3?.32:0);this.tone('sine',i%2?1180:1480,i%2?1175:1475,.07,.1,7000,t);this.tone('triangle',i%2?2360:2960,i%2?2350:2950,.05,.025,9000,t)}
 }
 dial(){
  this.tone('sine',440,440,.72,.085,1900)
  this.tone('sine',480,480,.72,.055,1900)
 }
 // 구세군's little hand bell: a soft "딸랑", quiet even right next to him.
 handBell(loudness:number){
  if(loudness<=.02)return
  this.tone('sine',1960,1950,.45,.035*loudness,8000);this.tone('sine',2940,2930,.28,.014*loudness,9000)
 }
 clap(near=1){
  if(near<=.01)return
  this.burst('highpass',1650,.037,.19*near)
  this.burst('bandpass',785,.055,.09*near,.006)
 }
 jetRush(loudness:number){
  const ctx=this.context
  if(!ctx)return
  const time=ctx.currentTime
  if(loudness<=.01){
   const voice=this.jetRushVoice
   if(!voice)return
   this.jetRushVoice=undefined
   voice.gain.gain.setTargetAtTime(0,time,.042)
   voice.tone.frequency.exponentialRampToValueAtTime(215,time+.17)
   voice.shimmer.frequency.exponentialRampToValueAtTime(433,time+.17)
   voice.tone.stop(time+.21);voice.shimmer.stop(time+.21)
   return
  }
  if(ctx.state!=='running')return
  if(!this.jetRushVoice){
   const tone=ctx.createOscillator(),shimmer=ctx.createOscillator()
   const overtone=ctx.createGain(),gain=ctx.createGain()
   tone.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5),Float32Array.of(0,1,.24,.075,.03)))
   tone.frequency.setValueAtTime(245,time)
   tone.frequency.exponentialRampToValueAtTime(630,time+.20)
   shimmer.frequency.setValueAtTime(495,time)
   shimmer.frequency.exponentialRampToValueAtTime(1274,time+.20)
   overtone.gain.value=.16
   gain.gain.value=0
   tone.connect(gain);shimmer.connect(overtone).connect(gain);gain.connect(ctx.destination)
   tone.onended=()=>{tone.disconnect();shimmer.disconnect();overtone.disconnect();gain.disconnect()}
   tone.start();shimmer.start()
   this.jetRushVoice={tone,shimmer,gain,volume:0}
  }
  const voice=this.jetRushVoice
  if(Math.abs(voice.volume-loudness)>.012){
   voice.volume=loudness
   voice.gain.gain.setTargetAtTime(.075*loudness,time,.056)
  }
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
 slash(hit:number){
  if(hit===2){
   for(const beat of katanaFlurry.slice(0,-1))this.whoosh(3800,1800,.063,.11,beat.at/1000)
   const finish=katanaFlurry.at(-1)!.at/1000
   this.whoosh(4200,900,.17,.19,finish);this.tone('sine',2600,2100,.16,.034,6000,finish)
   return
  }
  const contact=windupFor('katana',hit)/1000
  this.whoosh(5200,1100,.13,.19,contact);this.tone('sine',2900,2300,.16,.03,7000,contact+.015)
 }
 bladeImpact(stab:boolean,near:number){
  if(near<=.01)return
  this.whoosh(stab?4100:5100,stab?1150:1600,.082,.12*near)
  this.burst('bandpass',stab?960:1470,.044,.10*near)
  this.tone('triangle',340,123,.06,.08*near,2500)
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
 baseballCharge(progress:number){
  const ctx=this.ctx;if(!ctx)return
  const now=ctx.currentTime
  if(progress<=.055){
   if(!this.baseballVoice)return
   const {tone,gain}=this.baseballVoice;this.baseballVoice=undefined
   gain.gain.setTargetAtTime(0,now,.025)
   tone.onended=()=>{tone.disconnect();gain.disconnect()};tone.stop(now+.12)
   return
  }
  if(!this.baseballVoice){
   const tone=ctx.createOscillator(),gain=ctx.createGain()
   tone.type='triangle';tone.frequency.value=120;gain.gain.value=0
   tone.connect(gain).connect(ctx.destination);tone.start();this.baseballVoice={tone,gain}
  }
  this.baseballVoice.tone.frequency.setTargetAtTime(100+progress*385,now,.045)
  this.baseballVoice.gain.gain.setTargetAtTime(.026+.043*progress,now,.055)
 }
 baseballSwing(charged:boolean,near=1){
  if(near>.001)this.whoosh(charged?2300:1250,charged?320:470,charged?.29:.19,(charged?.29:.17)*near)
 }
 baseballImpact(near=1){
  this.burst('bandpass',1380,.055,.27*near)
  this.tone('triangle',204,85,.13,.23*near,2100)
 }
 hammerImpact(weapon:'hammer'|'toy_hammer'){
  if(weapon==='toy_hammer'){
   this.tone('triangle',720,1610,.068,.16,3700)
   this.tone('square',1620,405,.16,.115,3400,.044)
   this.tone('sine',940,240,.18,.12,3200,.047)
   this.burst('bandpass',1900,.035,.075)
  }else{
   this.burst('highpass',2050,.052,.39)
   this.burst('bandpass',860,.075,.18)
   this.tone('triangle',225,88,.105,.31,1400)
  }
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
 // 욘두 화살 sent off: a short two-note whistle, then the arrow's whoosh.
 arrowWhistle(near=1){
  const v=Math.max(.15,Math.min(1,near))
  this.tone('sine',1250,1900,.16,.07*v,5000)
  this.tone('sine',1900,1500,.22,.06*v,5000,.17)
  this.whoosh(1800,3600,.45,.09*v,.2)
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
 // 활: "팅!" — the string snapping forward, a low wooden thrum and the arrow whistling off.
 bowLoose(near=1){
  if(near<=0)return
  this.tone('triangle',420,170,.16,.28*near,2600)
  this.tone('sine',110,80,.22,.18*near,700)
  this.whoosh(3800,1600,.22,.05*near)
 }
 // 포탈건: a bright rising "퓨웅" (blue a little lower than orange), and the portal opening with a
 // soft hum where it lands.
 portalShot(orange:boolean,near=1){
  if(near<=0)return
  const base=orange?1.18:1
  this.tone('sine',520*base,2100*base,.18,.12*near,6000)
  this.tone('triangle',260*base,90,.22,.08*near,1800)
  this.whoosh(2600,900,.25,.05*near,.02)
 }
 portalOpen(near=1){
  if(near<=0)return
  this.tone('sine',180,240,.45,.08*near,900,.05)
  this.tone('sine',360,480,.35,.04*near,1500,.05)
 }
 // The shot found nowhere to open: a falling fizz.
 portalFizzle(near=1){
  if(near<=0)return
  this.tone('sawtooth',700,150,.25,.05*near,1500)
  this.burst('highpass',2500,.2,.06*near)
 }
 // Going through: a deep "우웅" with air rushing past.
 portalPass(near=1){
  if(near<=0)return
  this.tone('sine',90,260,.35,.22*near,1200)
  this.whoosh(600,3200,.4,.12*near)
 }
 // 바나나 껍질: a squeaky slide up and a bump on the ground.
 slip(near=1){
  if(near<=0)return
  this.tone('square',520,1500,.22,.05*near,2600)
  this.tone('sine',140,60,.25,.25*near,500,.32)
  this.burst('lowpass',400,.15,.15*near,.32)
 }
 // 되감기 시계: a run of fast backwards ticks over a rewinding sweep.
 rewind(near=1){
  if(near<=0)return
  for(let i=0;i<7;i++)this.burst('highpass',3800+i*250,.02,.12*near,i*.05)
  this.tone('sine',1600,300,.45,.07*near,4000)
  this.whoosh(4200,700,.45,.07*near)
 }
 // 분신 인형 popping: "펑!" and a crackle of paper.
 decoyPop(near=1){
  if(near<=0)return
  this.burst('bandpass',1200,.08,.45*near)
  this.tone('sine',200,60,.22,.3*near,800)
  for(let i=0;i<8;i++)this.burst('highpass',3000+Math.random()*3000,.02,.07*near,.05+i*.035)
 }
 decoyPuff(near=1){
  if(near<=0)return
  this.whoosh(1400,500,.25,.08*near)
 }
 // 자석 장갑 let go: a heavy "쿵" and a rush outward.
 magnetBlast(near=1){
  if(near<=0)return
  this.tone('sine',110,40,.4,.38*near,700)
  this.burst('lowpass',600,.25,.3*near)
  this.whoosh(500,2600,.4,.12*near,.03)
 }
 magnetOn(near=1){
  if(near<=0)return
  this.tone('sawtooth',70,110,.5,.05*near,400)
  this.tone('sine',220,330,.4,.05*near,1200)
 }
 // Drawing the string: a soft creak.
 bowDraw(near=1){
  if(near<=0)return
  this.burst('bandpass',900,.18,.05*near)
  this.tone('sawtooth',95,120,.2,.025*near,500)
 }
 rifle(near=1){
  if(near<=0)return
  this.burst('highpass',1600,.07,.38*near)
  this.tone('triangle',155,48,.13,.22*near,1300)
  this.burst('bandpass',2100,.07,.08*near,.048)
 }
 // 아이스 에이지 "빡!": a hard crack, a deep frozen thump and glassy shards tinkling away.
 iceAge(near=1){
  const v=Math.max(.15,Math.min(1,near))
  this.burst('highpass',2200,.07,.55*v)
  this.tone('sine',120,38,.42,.45*v,500)
  this.whoosh(5200,900,.55,.12*v)
  for(let i=0;i<9;i++)this.tone('sine',2400+Math.random()*2600,2000+Math.random()*1800,.18+Math.random()*.2,(.07-i*.005)*v,9000,.06+i*.05)
 }
 private loadBlink(ctx:AudioContext){
  return this.blinkBuffer??=fetch(blinkSound).then(response=>{
   if(!response.ok)throw new Error('Blink sound unavailable')
   return response.arrayBuffer()
  }).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>undefined)
 }
 blink(near=1){
  const ctx=this.ctx;if(!ctx)return
  void this.loadBlink(ctx).then(buffer=>{
   if(!buffer||ctx.state!=='running')return
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   source.buffer=buffer
   gain.gain.value=.82*Math.max(0,Math.min(1,near))
   source.connect(gain).connect(ctx.destination)
   source.onended=()=>{source.disconnect();gain.disconnect()}
   source.start()
  })
 }
 roll(){this.whoosh(1400,350,.3,.16)}
 hop(){this.tone('sine',260,520,.12,.05,1400)}
 boing(){
  this.tone('triangle',180,540,.16,.115,1600)
  this.tone('sine',540,245,.24,.09,1300,.12)
 }
}
