import * as T from 'three'
import {box,cylinder,blob,oval,textured,flat,rect,circle,material,mesh} from '../core/shapes'
import {merge} from './merge'
import {carouselAngle,horseLift,horseRing,horseCount,horseGripZ} from '../../server/shared/plaza-interactions.mjs'
import {sign} from '../core/textures'
import {trampolinePark,stage,carousel,crossroads,maze,flowerClock,waterGarden,lakes,lakeDocks,river,ledges,onPath} from '../../server/shared/terrain.mjs'
// The direction (angle round a lake) the river comes in from, where the bank opens.
const riverMouth=(l:{x:number;z:number;r:number})=>{
 let best=river.points[0],far=Infinity
 for(const p of river.points){const d=Math.abs(Math.hypot(p[0]-l.x,p[1]-l.z)-l.r);if(d<far){far=d;best=p}}
 return Math.atan2(best[1]-l.z,best[0]-l.x)
}
import {mazeWalls,carouselBody,clockPost,gardenPool,stageWall,bankHeight,riverLevel} from '../../server/shared/world.mjs'

// The plazas added north and south of the old map, and the gateway to the city.
export class Plazas{
 private time=0
 private readonly spinner=new T.Group()
 private readonly hands:T.Group[]=[]
 private readonly jets:T.Mesh[]=[]
 private readonly horses:T.Object3D[]=[]
 // The carousel's roof (and the bulbs under it) fades away while you are underneath it.
 private readonly roof=new T.Group()
 private roofFade=1
 constructor(s:T.Group,scene:T.Scene){
  for(const place of [trampolinePark,carousel,crossroads])flat(s,'pavers',circle(place.x,place.z,place.r,56),.02)
  for(const place of [trampolinePark,carousel])this.rim(s,place.x,place.z,place.r)
  this.trampolines(s)
  this.stage(s)
  this.carousel(s,scene)
  this.signpost(s)
  this.maze(s)
  this.clock(s,scene)
  this.waterGarden(s,scene)
  this.lakes(s,scene)
 }
 // A ring of edging stones around a round plaza.
 private rim(s:T.Group,x:number,z:number,r:number,gapAtRoad=false){
  const n=Math.round(r*2.2)
  for(let i=0;i<n;i++){
   const a=i/n*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r
   if(gapAtRoad&&onPath(px,pz))continue
   const stone=box(s,0xcbb594,px,.05,pz,.5,.1,r*Math.PI*2/n-.06)
   stone.rotation.y=-a;stone.castShadow=false
  }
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
  this.spinner.add(this.roof)
  const roof=mesh(this.roof,new T.ConeGeometry(r+.5,1.8,16),0xd9534f,0,5.1,0)
  roof.castShadow=true
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;box(this.roof,i%2?0xffffff:0xd9534f,Math.cos(a)*(r+.3),4.05,Math.sin(a)*(r+.3),.3,.5,(r+.3)*Math.PI*2/16).rotation.y=-a}
  // Inside: a mirrored centre column, the underside of the roof with a ring of bulbs.
  cylinder(this.spinner,0xf6e3a8,0,2.3,0,.62,.62,3.7,16)
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;box(this.spinner,i%2?0xc4e3f0:0xe9f5fa,Math.cos(a)*.63,2.3,Math.sin(a)*.63,.04,3.2,.3).rotation.y=-a}
  cylinder(this.roof,0xfaf1dc,0,4.18,0,r+.4,r+.4,.06,32).castShadow=false
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2;oval(this.roof,0xfff3b0,Math.cos(a)*(r-.1),4.05,Math.sin(a)*(r-.1),.07,.07,.07).castShadow=false}
  // Eight horses on brass poles, each facing the way it goes round.
  // Its own copies of the materials, so fading it leaves the rest of the map alone.
  this.roof.traverse(o=>{if(o instanceof T.Mesh){const m=(o.material as T.Material).clone();m.transparent=true;o.material=m}})
  for(let i=0;i<horseCount;i++){
   const a=i/horseCount*Math.PI*2,hx=Math.cos(a)*horseRing,hz=Math.sin(a)*horseRing
   const px=hx+Math.sin(a)*horseGripZ,pz=hz-Math.cos(a)*horseGripZ
   cylinder(this.spinner,0xe6c25a,px,2.3,pz,.045,.045,3.7,8)
   for(const y of [.5,4.05])cylinder(this.spinner,0xc9a24f,px,y,pz,.08,.08,.12,8)
   const horse=Plazas.horse(i);horse.position.set(hx,1.62,hz);horse.rotation.y=Math.PI-a
   this.spinner.add(horse);this.horses.push(horse)
  }
 }
 // A carousel horse facing +z, its origin on top of the saddle (where a rider sits), mid-gallop.
 private static horse(i:number){
  const g=new T.Group()
  const coat=[0xfbf7ef,0xe9c9a0,0xb9d9ec,0xf3c0d2][i%4],mane=[0xe0a93b,0x8c5a34,0xf4f0e6,0xb35a8a][i%4]
  const saddle=[0xc8423b,0x3d6fb3,0x4f9a5b,0x7b4fa6][i%4],gold=0xe6c25a,hoof=0x3a3036
  oval(g,coat,0,-.3,0,.25,.27,.62)                                       // body
  oval(g,coat,0,-.1,.5,.17,.3,.2).rotation.x=-.55                          // chest and neck
  const head=oval(g,coat,0,.3,.78,.12,.13,.27);head.rotation.x=.55          // head
  oval(g,coat,0,.17,.98,.1,.09,.11)                                        // muzzle
  for(const side of [-1,1]){
   const ear=cylinder(g,coat,side*.06,.47,.68,.0,.04,.13,5);ear.rotation.x=-.3
   oval(g,0x2b2530,side*.1,.33,.8,.025,.03,.03)                             // eyes
  }
  const ridge=box(g,mane,0,.15,.44,.07,.5,.12);ridge.rotation.x=-.75         // mane
  box(g,mane,0,.4,.69,.06,.08,.12)
  const tail=oval(g,mane,0,-.3,-.68,.07,.26,.08);tail.rotation.x=.85
  // Legs: front pair reaching forward, hind pair pushing back (a gallop pose), gold hooves.
  for(const [z,swing] of [[.38,-.75],[-.4,.55]] as const)for(const side of [-1,1]){
   const leg=new T.Group();leg.position.set(side*.13,-.42,z);leg.rotation.x=swing+(side>0?.12:-.12);g.add(leg)
   cylinder(leg,coat,0,-.24,0,.055,.045,.5,6)
   cylinder(leg,hoof,0,-.5,0,.05,.055,.07,6)
  }
  // Saddle, cloth and bridle.
  cylinder(g,saddle,0,-.04,0,.2,.22,.07,14).scale.z=1.35
  box(g,saddle,0,-.13,0,.52,.03,.5)
  for(const side of [-1,1])box(g,gold,side*.265,-.2,0,.02,.14,.5)
  box(g,gold,0,.25,.82,.25,.025,.03).rotation.x=.55
  oval(g,gold,0,.02,.1,.05,.05,.05)                                        // saddle horn
  // One mesh or two per horse instead of thirty.
  const merged=merge(g,1e4)
  merged.matrixAutoUpdate=true
  return merged
 }
 // A signpost at the northern crossroads.
 private signpost(s:T.Group){
  const {x,z}=crossroads
  cylinder(s,0x7a5a48,x,1.4,z,.1,.12,2.8,6)
  const arms:[string,number][]=[['초록 미로',0],['꽃시계 광장',Math.PI/2]]
  arms.forEach(([text,a],i)=>{
   const face=sign(text,'#f1e4c6','#5b4632',256,48),edge=material(0xd9c8a4)
   const board=new T.Mesh(new T.BoxGeometry(2.2,.4,.06),[edge,edge,edge,edge,face,face])
   board.position.set(x+Math.cos(a)*1.1,2.4-i*.45,z+Math.sin(a)*1.1);board.rotation.y=-a;s.add(board)
  })
 }
 // Hedges as tall as a duck can't jump, with flowers at the entrance and exit.
 private maze(s:T.Group){
  flat(s,'dirt',rect(maze.x,maze.z,maze.half+.6,maze.half+.6),.015,0xe2d2b0)
  for(const w of mazeWalls){
   box(s,0x4f8344,w.x,(maze.height-.12)/2,w.z,w.w*2,maze.height-.12,w.d*2)
   box(s,0x5f9450,w.x,maze.height-.06,w.z,w.w*2+.1,.12,w.d*2+.1)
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
  flat(s,'pavers',circle(x,z,flowerClock.r,56),.052)
  this.rim(s,x,z,flowerClock.r,true)
  const edging=cylinder(s,0xd9c8a4,x,.114,z,r+.50,r+.60,.14,64)
  const dial=cylinder(s,0x7fae5e,x,.189,z,r-.20,r-.20,.06,64)
  edging.castShadow=dial.castShadow=false
  const colors=[0xf4979d,0xffd06e,0xdac0ea,0xffffff,0xe8584a]
  for(let i=0;i<12;i++){
   const a=i/12*Math.PI*2,mx=x+Math.sin(a)*(r-1.2),mz=z-Math.cos(a)*(r-1.2)
   for(let k=0;k<(i%3?3:6);k++)blob(s,colors[(i+k)%5],mx+Math.cos(k*2.1)*.35,.28,mz+Math.sin(k*2.1)*.35,.22,.14,.22).castShadow=false
  }
  cylinder(s,0xe6dccb,x,.5,z,clockPost.r,clockPost.r+.1,1,12)
  const hands=[[r*.55,.4,0x3d3a36],[r*.85,.26,0x3d3a36],[r*.9,.08,0xd9534f]] as const
  for(const [i,[length,width,color]] of hands.entries()){
   const hand=new T.Group();hand.position.set(x,1.065+i*.104,z);scene.add(hand);this.hands.push(hand)
   box(hand,color,0,0,-length/2,width,.068,length).receiveShadow=false
  }
  cylinder(s,0xc5a16b,x,1.14,z,.24,.29,.31,28).receiveShadow=false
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
  // The lakes themselves (water and sloped banks) are drawn by Waterways; here: reeds standing in
  // the shallows at the foot of the bank, lily pads on the water, and the boat dock.
  for(const [i,l] of lakes.entries()){
   const reedy=i===1
   for(let k=0;k<(reedy?70:40);k++){
    const a=k*(reedy?.37:.61)+i,rr=l.r-.2+(k%3)*.25
    if(!reedy&&Math.sin(a*2.3)>.3||Math.abs(Math.atan2(Math.sin(a-riverMouth(l)),Math.cos(a-riverMouth(l))))<.45)continue
    const foot=bankHeight(l.x+Math.cos(a)*rr,l.z+Math.sin(a)*rr)||riverLevel
    for(let j=0;j<3;j++)box(s,j?0x7fa86a:0x6c9658,l.x+Math.cos(a)*rr+j*.12,foot+.45+j*.1,l.z+Math.sin(a)*rr,.05,.9+j*.2,.05)
    if(reedy&&k%2)oval(s,0x8a5a32,l.x+Math.cos(a)*rr+.1,foot+1.25,l.z+Math.sin(a)*rr,.06,.16,.06)
   }
   for(let k=0;k<14;k++){const a=k*2.4,rr=l.r*(.3+(k%5)*.12);blob(s,0x78a955,l.x+Math.cos(a)*rr,riverLevel+.03,l.z+Math.sin(a)*rr,.5,.02,.42).castShadow=false}
   // The boat dock: a plank deck on posts from the foot of the bank out over the water, with a
   // few steps down the bank to it and a bollard at each corner of its end.
   const dock=lakeDocks[i],top=riverLevel+.3
   textured(s,'wood',dock.x,top-.06,dock.z,dock.w*2,.12,dock.d*2,{color:0xd9b98d})
   for(const k of [-1,1])for(const t of [-1,-.33,.33,1])cylinder(s,0x6e5444,dock.x+k*(dock.w-.08),top-.7,dock.z+t*(dock.d-.15),.08,.08,1.4,6)
   for(const k of [-1,1]){cylinder(s,0x5b4535,dock.x+k*(dock.w-.12),top+.18,dock.z-dock.d+.2,.11,.13,.36,8);cylinder(s,0xe8e0d0,dock.x+k*(dock.w-.12),top+.37,dock.z-dock.d+.2,.12,.12,.04,8)}
   const land=dock.z+dock.d
   for(let n=0;n<5;n++){const z=land+.25+n*.5,y=bankHeight(dock.x,z+.25);textured(s,'wood',dock.x,(top+(y-top)*.5)+n*.0,z,dock.w*1.7,.1,.5,{color:0xcfae80}).position.y=Math.max(top,y-.05)}
  }
 }
 update(dt:number,x:number,z:number,sees:(x:number,z:number,r:number)=>boolean=(px,pz,r)=>Math.hypot(x-px,z-pz)<r){
  this.time+=dt
  if(sees(carousel.x,carousel.z,80)){
   // Same angle and bobbing as the server's horse seats, so riders stay in the saddle.
   const angle=carouselAngle()
   const under=Math.hypot(x-carousel.x,z-carousel.z)<carouselBody.r+.6
   const fade=T.MathUtils.damp(this.roofFade,under?.12:1,8,dt)
   if(Math.abs(fade-this.roofFade)>.001||fade===1&&this.roofFade!==1){
    this.roofFade=Math.abs(fade-1)<.002?1:fade
    this.roof.traverse(o=>{if(o instanceof T.Mesh){const m=o.material as T.Material;m.opacity=this.roofFade;m.depthWrite=this.roofFade>.5;o.castShadow=this.roofFade>.5}})
   }
   this.spinner.rotation.y=angle
   this.horses.forEach((h,i)=>{h.position.y=1.62+horseLift(i,angle)})
  }
  const now=new Date(),minutes=now.getMinutes()+now.getSeconds()/60,hours=now.getHours()%12+minutes/60
  const angles=[hours/12,minutes/60,now.getSeconds()/60]
  this.hands.forEach((hand,i)=>{hand.rotation.y=-angles[i]*Math.PI*2})
  this.jets.forEach((jet,i)=>{const t=(Math.sin(this.time*1.8+i*.9)+1)/2;jet.scale.y=.4+t*1.4;jet.position.y=.5+jet.scale.y})
 }
}
