import * as T from 'three'
import {box,cylinder,blob,textured,flat,rect,circle,material,mesh} from '../core/shapes'
import {sign} from '../core/textures'
import {trampolinePark,stage,carousel,crossroads,skatePark,maze,flowerClock,waterGarden,lakes,gateway,ledges} from '../../server/shared/terrain.mjs'
import {mazeWalls,carouselBody,clockPost,gardenPool,stageWall} from '../../server/shared/world.mjs'

// The plazas added north and south of the old map, and the gateway to the city.
export class Plazas{
 private time=0
 private readonly spinner=new T.Group()
 private readonly hands:T.Group[]=[]
 private readonly jets:T.Mesh[]=[]
 private readonly horses:T.Mesh[]=[]
 constructor(s:T.Group,scene:T.Scene){
  for(const place of [trampolinePark,carousel,crossroads,flowerClock,gateway])flat(s,'pavers',circle(place.x,place.z,place.r,56),.02)
  for(const place of [trampolinePark,carousel,flowerClock,gateway])this.rim(s,place.x,place.z,place.r)
  this.trampolines(s)
  this.stage(s)
  this.carousel(s,scene)
  this.signpost(s)
  this.skatePark(s)
  this.maze(s)
  this.clock(s,scene)
  this.waterGarden(s,scene)
  this.lakes(s,scene)
 }
 // A ring of edging stones around a round plaza.
 private rim(s:T.Group,x:number,z:number,r:number){
  const n=Math.round(r*2.2)
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,stone=box(s,0xcbb594,x+Math.cos(a)*r,.05,z+Math.sin(a)*r,.5,.1,r*Math.PI*2/n-.06);stone.rotation.y=-a;stone.castShadow=false}
 }
 // Balloons and a striped fence ring around the trampolines (the pads are drawn with the other pads).
 private trampolines(s:T.Group){
  const {x,z,r}=trampolinePark
  const colors=[0xe8584a,0xf2c14e,0x4aa3df,0x6cc070,0xb36fd0]
  for(let i=0;i<10;i++){
   const a=(i+.5)/10*Math.PI*2,bx=x+Math.cos(a)*(r-3.5),bz=z+Math.sin(a)*(r-3.5)
   if(Math.abs(Math.sin(a))<.25&&Math.cos(a)<0)continue
   cylinder(s,0xe8e3d6,bx,1.2,bz,.02,.02,2.4,4)
   blob(s,colors[i%5],bx,2.7,bz,.42,.52,.42)
  }
  const board=new T.Mesh(new T.PlaneGeometry(5,1),sign('통통 공원','#d2603f','#fff4dc',512,100))
  board.position.set(x+r-2,2.2,z+r-6);board.rotation.y=Math.PI/4;s.add(board)
  for(const k of [-1,1])cylinder(s,0x7a5a48,x+r-2+k*1.7*Math.SQRT1_2,1.1,z+r-6-k*1.7*Math.SQRT1_2,.07,.08,2.2,6)
 }
 // The open-air stage: wooden boards, steps on both sides, a backdrop with lights, paving.
 private stage(s:T.Group){
  flat(s,'pavers',rect(stage.x,stage.z,stage.w,stage.d),.02,0xf1e2c6)
  for(const l of ledges.filter(l=>l.kind==='stage'))textured(s,'wood',l.x,l.top/2,l.z,l.w*2,l.top,l.d*2,{color:0xe6c59a})
  const back=stageWall
  box(s,0x6b4f73,back.x,2.6,back.z,back.w*2,5.2,back.d*2)
  box(s,0x3a2f40,back.x,5.4,back.z+.6,back.w*2+.6,.3,1.6)
  for(let i=0;i<7;i++)blob(s,[0xffe6a3,0xff9ad0,0x9ad8ff][i%3],back.x-back.w+1.4+i*(back.w*2-2.8)/6,5.15,back.z+1.1,.22,.22,.22)
  for(const k of [-1,1]){box(s,0x5a6066,back.x+k*(back.w+.3),2.7,back.z+.4,.25,5.4,.25);box(s,0x2e3236,back.x+k*(back.w-1),1.6,back.z+1.3,.9,1.4,.8)}
  const title=new T.Mesh(new T.PlaneGeometry(8,1.2),sign('노을 무대','#3a2f40','#ffd9a8'))
  title.position.set(back.x,4.2,back.z+.37);s.add(title)
 }
 // A carousel: a round platform that turns under a striped roof, horses bobbing up and down.
 private carousel(s:T.Group,scene:T.Scene){
  const {x,z}=carousel,r=carouselBody.r
  cylinder(s,0xd8c39f,x,.15,z,r,r+.2,.3,32)
  cylinder(s,0xc9a24f,x,2.2,z,.35,.35,4.4,12)
  this.spinner.position.set(x,0,z);scene.add(this.spinner)
  cylinder(this.spinner,0xf3e6c8,0,.36,0,r-.2,r-.2,.12,32)
  const roof=mesh(this.spinner,new T.ConeGeometry(r+.5,1.8,16),0xd9534f,0,5.1,0)
  roof.castShadow=true
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;box(this.spinner,i%2?0xffffff:0xd9534f,Math.cos(a)*(r+.3),4.05,Math.sin(a)*(r+.3),.3,.5,(r+.3)*Math.PI*2/16).rotation.y=-a}
  for(let i=0;i<8;i++){
   const a=i/8*Math.PI*2,hx=Math.cos(a)*(r-1.3),hz=Math.sin(a)*(r-1.3)
   cylinder(this.spinner,0xe6c25a,hx,2.3,hz,.05,.05,3.6,6)
   const horse=blob(this.spinner,[0xffffff,0xf2c6a0,0xa9d1e8,0xf0b0c8][i%4],hx,1.4,hz,.32,.36,.75);horse.rotation.y=-a;this.horses.push(horse)
  }
 }
 // A signpost at the northern crossroads.
 private signpost(s:T.Group){
  const {x,z}=crossroads
  cylinder(s,0x7a5a48,x,1.4,z,.1,.12,2.8,6)
  const arms:[string,number][]=[['스케이트장',Math.PI],['초록 미로',0],['꽃시계 광장',Math.PI/2]]
  arms.forEach(([text,a],i)=>{
   const face=sign(text,'#f1e4c6','#5b4632',256,48),edge=material(0xd9c8a4)
   const board=new T.Mesh(new T.BoxGeometry(2.2,.4,.06),[edge,edge,edge,edge,face,face])
   board.position.set(x+Math.cos(a)*1.1,2.4-i*.45,z+Math.sin(a)*1.1);board.rotation.y=-a;s.add(board)
  })
 }
 // Concrete deck, quarter pipes, a fun box, kickers and a rail; graffiti colours.
 private skatePark(s:T.Group){
  flat(s,'concrete',rect(skatePark.x,skatePark.z,skatePark.w,skatePark.d),.02,0xe4e1da)
  for(const l of ledges.filter(l=>l.kind==='skate')){
   textured(s,'concrete',l.x,l.top/2,l.z,l.w*2,l.top,l.d*2,{color:0xd3d0c8})
   box(s,0x6b7176,l.x,l.top+.02,l.z,l.w*2+.06,.05,l.d*2+.06).castShadow=false
  }
  for(const [x,c] of [[-84.5,0xe2553f],[-55.5,0x3d8fd1]] as const)for(let k=0;k<3;k++)box(s,[c,0xf2c84b,0x6cc070][k],x+(x<-70?-1.4:1.4),.6+k*.3,skatePark.z-3+k*2.6,.04,.5,1.8)
  for(const k of [-1,1])box(s,0x8a9196,skatePark.x+k*7,.35,skatePark.z+5,.08,.08,5)
  for(const k of [-1,1])for(const t of [-2.4,2.4])box(s,0x6b7176,skatePark.x+k*7,.18,skatePark.z+5+t,.06,.36,.06)
  // Low chain-link fence on the long sides.
  for(const side of [-1,1]){
   const fz=skatePark.z+side*(skatePark.d+.3)
   for(let i=0;i<=10;i++)if(i<4||i>6)cylinder(s,0x80868b,skatePark.x-skatePark.w+i*skatePark.w/5,.6,fz,.04,.04,1.2,5)
   for(const [a,b] of [[-skatePark.w,-skatePark.w*.4],[skatePark.w*.4,skatePark.w]])box(s,0xa6adb2,skatePark.x+(a+b)/2,1.15,fz,b-a,.05,.05)
  }
 }
 // Hedges as tall as a duck can't jump, with flowers at the entrance and exit.
 private maze(s:T.Group){
  flat(s,'dirt',rect(maze.x,maze.z,maze.half+.6,maze.half+.6),.015,0xe2d2b0)
  for(const w of mazeWalls){
   box(s,0x4f8344,w.x,.8,w.z,w.w*2,1.6,w.d*2)
   box(s,0x5f9450,w.x,1.62,w.z,w.w*2+.1,.12,w.d*2+.1)
  }
  for(const side of [-1,1])for(const k of [-1,1]){
   const fx=maze.x+side*(maze.half+.8),fz=maze.z+k*2.6
   blob(s,0x5f9450,fx,.35,fz,.5,.35,.5);blob(s,[0xf4979d,0xffd06e][side>0?0:1],fx,.65,fz,.3,.15,.3)
  }
  cylinder(s,0xe6dccb,maze.x,.4,maze.z,.6,.7,.8,10);blob(s,0xe9c35a,maze.x,1.1,maze.z,.35,.45,.35)
 }
 // A giant clock face made of flower beds; the hands turn with the real time.
 private clock(s:T.Group,scene:T.Scene){
  const {x,z}=flowerClock,r=flowerClock.r-4
  cylinder(s,0x7fae5e,x,.06,z,r,r,.1,48).castShadow=false
  cylinder(s,0xd9c8a4,x,.08,z,r+.6,r+.6,.06,48).castShadow=false
  cylinder(s,0x7fae5e,x,.12,z,r-.2,r-.2,.06,48).castShadow=false
  const colors=[0xf4979d,0xffd06e,0xdac0ea,0xffffff,0xe8584a]
  for(let i=0;i<12;i++){
   const a=i/12*Math.PI*2,mx=x+Math.sin(a)*(r-1.2),mz=z-Math.cos(a)*(r-1.2)
   for(let k=0;k<(i%3?3:6);k++)blob(s,colors[(i+k)%5],mx+Math.cos(k*2.1)*.35,.28,mz+Math.sin(k*2.1)*.35,.22,.14,.22).castShadow=false
  }
  cylinder(s,0xe6dccb,x,.5,z,clockPost.r,clockPost.r+.1,1,12)
  for(const [length,width,color] of [[r*.55,.4,0x3d3a36],[r*.85,.26,0x3d3a36],[r*.9,.08,0xd9534f]] as const){
   const hand=new T.Group();hand.position.set(x,1.05,z);scene.add(hand);this.hands.push(hand)
   box(hand,color,0,0,-length/2,width,.08,length)
  }
 }
 // A long pool with a stone rim, lily pads and jets that rise and fall.
 private waterGarden(s:T.Group,scene:T.Scene){
  const {x,z,w,d}=waterGarden,pool=gardenPool
  flat(s,'pavers',rect(x,z,w,d),.02,0xe9e2d0)
  textured(s,'stone',x,.25,z,pool.w*2+.8,.5,pool.d*2+.8,{color:0xe4dccb})
  const water=box(scene,0x6fb8c9,x,.46,z,pool.w*2,.04,pool.d*2);water.castShadow=false
  for(let i=0;i<10;i++)blob(s,0x6e9d4f,x-pool.w+1.4+i*2.7,.5,z+(i%2?1.6:-1.4),.45,.03,.4).castShadow=false
  for(let i=0;i<5;i++){
   const jet=blob(scene,new T.MeshStandardMaterial({color:0xe6f7fb,transparent:true,opacity:.75}),x-pool.w+2.8+i*(pool.w*2-5.6)/4,1.2,z,.18,.8,.18)
   jet.castShadow=false;this.jets.push(jet)
  }
  for(const k of [-1,1])for(let i=0;i<6;i++){blob(s,0x5f9450,x-w+2+i*(w*2-4)/5,.4,z+k*(d-.6),.7,.4,.5)}
 }
 // Sandy shores, reeds, lily pads and a small jetty on each lake.
 private lakes(s:T.Group,scene:T.Scene){
  for(const [i,l] of lakes.entries()){
   cylinder(s,0xd8c79e,l.x,.02,l.z,l.r+2.4,l.r+2.8,.04,48).castShadow=false
   const water=cylinder(scene,0x5fa9bf,l.x,.06,l.z,l.r,l.r,.04,48);water.castShadow=false
   cylinder(scene,0x7fc0cf,l.x,.075,l.z,l.r*.7,l.r*.7,.02,40).castShadow=false
   for(let k=0;k<40;k++){
    const a=k*.61+i,rr=l.r+.3
    if(Math.sin(a*2.3)>.3)continue
    for(let j=0;j<3;j++)box(s,j?0x7fa86a:0x6c9658,l.x+Math.cos(a)*rr+j*.12,.45+j*.1,l.z+Math.sin(a)*rr,.05,.9+j*.2,.05)
   }
   for(let k=0;k<14;k++){const a=k*2.4,rr=l.r*(.3+(k%5)*.12);blob(s,0x78a955,l.x+Math.cos(a)*rr,.1,l.z+Math.sin(a)*rr,.5,.02,.42).castShadow=false}
   // The jetty reaches out over the water from the near (+z) shore; it is for looking, not walking.
   const jz=l.z+l.r-2
   textured(s,'wood',l.x+6,.3,jz,1.6,.12,5,{color:0xe0c49c})
   for(const k of [-1,1])for(const t of [-2,2])cylinder(s,0x6e5444,l.x+6+k*.7,.15,jz+t,.08,.08,.6,6)
  }
 }
 update(dt:number,x:number,z:number){
  this.time+=dt
  if(Math.hypot(x-carousel.x,z-carousel.z)<80){
   this.spinner.rotation.y+=dt*.55
   this.horses.forEach((h,i)=>{h.position.y=1.4+Math.sin(this.time*2.2+i*1.3)*.3})
  }
  const now=new Date(),minutes=now.getMinutes()+now.getSeconds()/60,hours=now.getHours()%12+minutes/60
  const angles=[hours/12,minutes/60,now.getSeconds()/60]
  this.hands.forEach((hand,i)=>{hand.rotation.y=-angles[i]*Math.PI*2})
  this.jets.forEach((jet,i)=>{const t=(Math.sin(this.time*1.8+i*.9)+1)/2;jet.scale.y=.4+t*1.4;jet.position.y=.5+jet.scale.y})
 }
}
