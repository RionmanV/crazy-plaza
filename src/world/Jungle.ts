import * as T from 'three'
import {box,cylinder,blob,textured,flat,rect,circle,material,mesh,leaf,lowBall,seeGroup} from '../core/shapes'
import {sign} from '../core/textures'
import {temple,templeStair,templeTop,templePlaza,shrinePillars,columns,cliff,pool,treeHouse,treeLedges,deckRails,
 ruins,ruinWalls,jungleCamp,campTents,jungleClear,giantTrees,jungleArea,jungleDepth,lagoon} from '../../server/shared/jungle.mjs'
import {isNearRoad,onBridge,riverFlow} from '../../server/shared/terrain.mjs'
import {random} from '../../server/shared/random.mjs'
import {waterDepth} from '../../server/shared/world.mjs'
import {jungleWaterBounds,jungleWaterOutlines} from './Waterways'
import {stampField,type Stamp} from './stamps'

const J=jungleArea,reach=J.r+40
const canopy=[0x3f7a45,0x4c8a4a,0x357040,0x5a9450,0x2f6638]
const stone=new T.IcosahedronGeometry(1,0),up=new T.Vector3(0,1,0)
// The jungle: ground, giant trees, undergrowth, the temple, the waterfall, the tree house,
// the ruins and the explorers' camp. Moving water lives in the scene.
export class Jungle{
 private time=0
 private readonly falls:T.Mesh[]=[]
 private readonly foam:T.Mesh[]=[]
 private readonly torchFlames:T.Mesh[]=[]
 constructor(s:T.Group,scene:T.Scene){
  this.ground(s)
  giantTrees.forEach(([x,z,r,h],i)=>this.giant(s,x,z,r,h,i))
  this.undergrowth(scene)
  this.temple(s,scene)
  this.waterfall(s,scene)
  this.treeHouse(s)
  this.ruins(s)
  this.camp(s)
 }
 // Darker, mossy ground with patches of leaf litter.
 private ground(s:T.Group){
  // One round ground sheet whose colour fades from jungle moss into the meadow's grass across
  // the wobbling edge, with a little noise so the fade is patchy rather than a clean gradient.
  const sheet=new T.CircleGeometry(reach,160,0,Math.PI*2)
  {
   // Rings of vertices instead of a fan: a fine polar grid.
   const rings=90,segs=200,pos:number[]=[],idx:number[]=[]
   for(let i=0;i<=rings;i++)for(let k=0;k<segs;k++){const r=reach*i/rings,a=k/segs*Math.PI*2;pos.push(J.x+Math.cos(a)*r,0,J.z+Math.sin(a)*r)}
   for(let i=0;i<rings;i++)for(let k=0;k<segs;k++){const a=i*segs+k,b=i*segs+(k+1)%segs,c=a+segs,d=b+segs;idx.push(a,c,b,b,c,d)}
   sheet.setAttribute('position',new T.Float32BufferAttribute(pos,3));sheet.setIndex(idx);sheet.deleteAttribute('uv');sheet.deleteAttribute('normal');sheet.computeVertexNormals()
  }
  const pos=sheet.attributes.position,colors=new Float32Array(pos.count*3),uv=new Float32Array(pos.count*2)
  const {x0,x1,z0,z1}=jungleWaterBounds
  const moss=new T.Color(0x6f9750),grass=new T.Color(0xb4cb82),c=new T.Color()
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i)
   const wobble=Math.sin(x*.31+z*.17)*1.6+Math.sin(x*.13-z*.29)*2.2
   const t=T.MathUtils.smoothstep(wobble-jungleDepth(x,z),-3,16)
   c.copy(moss).lerp(grass,t).toArray(colors,i*3)
   uv[i*2]=(x-x0)/(x1-x0);uv[i*2+1]=(z1-z)/(z1-z0)
  }
  sheet.setAttribute('color',new T.BufferAttribute(colors,3))
  sheet.setAttribute('uv',new T.BufferAttribute(uv,2))
  // The moss layer uses the same cutout as the underlying grass, so it cannot cover the beds.
  const mask=document.createElement('canvas');mask.width=512;mask.height=1024
  const paint=mask.getContext('2d')!;paint.fillStyle='#fff';paint.fillRect(0,0,mask.width,mask.height)
  paint.fillStyle='#000'
  for(const loop of jungleWaterOutlines()){
   paint.beginPath()
   loop.forEach((p,i)=>{
    const x=(p.x-x0)/(x1-x0)*mask.width,y=(-p.y-z0)/(z1-z0)*mask.height
    if(i)paint.lineTo(x,y);else paint.moveTo(x,y)
   })
   paint.closePath();paint.fill()
  }
  const alphaMap=new T.CanvasTexture(mask)
  const ground=new T.Mesh(sheet,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,alphaMap,alphaTest:.5}))
  ground.position.y=-.007;ground.receiveShadow=true;s.add(ground)
  const rand=random(31)
  for(let i=0;i<260;i++){
   const a=rand()*Math.PI*2,d=Math.sqrt(rand())*J.r,x=J.x+Math.cos(a)*d,z=J.z+Math.sin(a)*d,r=3+rand()*7
   if(jungleDepth(x,z)<8||waterDepth(x,z)>0||waterDepth(x+r,z)>0||waterDepth(x-r,z)>0||waterDepth(x,z+r)>0||waterDepth(x,z-r)>0)continue
   const patch=mesh(s,new T.CircleGeometry(r,9).rotateX(-Math.PI/2),[0x648a46,0x7a9a52,0x5c8040,0x86a05a][i%4],x,.003+i*.00001,z)
   patch.castShadow=false
  }
 }
 // A giant tree: buttress roots, a tall trunk, a wide layered canopy, a few hanging vines.
 private giant(root:T.Group,x:number,z:number,r:number,h:number,i:number){
  const s=seeGroup(root)
  const rand=random(i*7+3),see=true
  cylinder(s,material(0x7a6248,see),x,h*.4,z,r*.55,r*.85,h*.8,9)
  for(let k=0;k<4;k++){
   const a=k*Math.PI/2+i,root=box(s,material(0x6e5840,see),x+Math.cos(a)*r*.9,.6,z+Math.sin(a)*r*.9,r*1.3,1.2,.35)
   root.rotation.y=-a;root.rotation.z=.25
  }
  for(let k=0;k<4;k++){
   const a=rand()*Math.PI*2,d=k?r*1.6+rand()*2.2:0,y=h*.78+k*.9+rand()*1.2,size=k?3+rand()*1.6:4.2+r
   const c=blob(s,material(canopy[(i+k)%canopy.length],see),x+Math.cos(a)*d,y,z+Math.sin(a)*d,size*1.25,size*.55,size*1.2)
   c.rotation.y=rand()*3
  }
  for(let k=0;k<3;k++){
   const a=rand()*Math.PI*2,vx=x+Math.cos(a)*(r+2.5),vz=z+Math.sin(a)*(r+2.5),len=3+rand()*4
   box(s,material(0x4f7d3c,see),vx,h*.72-len/2,vz,.08,len,.08)
  }
 }
 // Ferns, big leaves, flowers, mossy rocks and fallen logs on free ground: a few kinds of each,
 // stamped where they grow (stamps.ts). The random numbers are drawn in the same order as when
 // each plant was built on its own, so every plant still grows in the same spot.
 private undergrowth(scene:T.Scene){
  const rand=random(911),stamps:Stamp[]=[]
  const at=new T.Vector3(),turn=new T.Quaternion(),size3=new T.Vector3()
  const place=(x:number,y:number,z:number,yaw:number,sx:number,sy=sx,sz=sx)=>
   new T.Matrix4().compose(at.set(x,y,z),turn.setFromAxisAngle(up,yaw),size3.set(sx,sy,sz))
  for(let i=0;i<5600;i++){
   const x=J.x-reach+rand()*reach*2,z=J.z-reach+rand()*reach*2,kind=rand()
   // Past the edge the plants thin out into the meadow, keeping off its paths and the river.
   const out=-jungleDepth(x,z)
   if(out>24||onBridge(x,z,.9))continue
   if(out>-4){if(rand()>.9-(out+4)/24||isNearRoad(x,z,.6)||riverFlow(x,z))continue}
   else if(!jungleClear(x,z,.4))continue
   if(giantTrees.some(([tx,tz,r])=>Math.abs(tx-x)<r+.8&&Math.abs(tz-z)<r+.8))continue
   if(kind<.5){
    // A fern: leaves fanned out around the middle, sized as a whole.
    const yaw=rand()*6,size=.7+rand()*.6,color=[0x4f8a45,0x5f9a4f,0x467d3e][i%3]
    stamps.push({key:'fern:'+color,matrix:place(x,0,z,-yaw,size),build:g=>{
     for(let k=0;k<5;k++){
      const a=k*Math.PI*2/5,l=mesh(g,leaf,color,Math.cos(a)*.55,.32,Math.sin(a)*.55)
      l.scale.set(.7,.05,.2);l.rotation.set(0,-a,.45);l.castShadow=false
     }
    }})
   }else if(kind<.7){
    // Elephant-ear leaves on stalks: six ways of standing (from the first draw), turned.
    const draws=Array.from({length:6},()=>rand()),look=Math.floor(draws[1]*6)
    stamps.push({key:'ears:'+look,matrix:place(x,0,z,-draws[0],1),build:g=>{
     const r=random(500+look)
     for(let k=0;k<3;k++){
      const a=k*2.1+r()*.8,stalk=.5+r()*.6
      box(g,0x5b8a44,Math.cos(a)*.2,stalk/2,Math.sin(a)*.2,.05,stalk,.05)
      const l=mesh(g,leaf,0x5e9a4a,Math.cos(a)*.45,stalk,Math.sin(a)*.45);l.scale.set(.6,.04,.4);l.rotation.set(.3,-a,0);l.castShadow=false
     }
    }})
   }else if(kind<.84){
    // A clump of tropical flowers, turned.
    const color=[0xe2533f,0xf08a3c,0xe94f86,0xf2c84b][i%4]
    stamps.push({key:'bloom:'+color,matrix:place(x,0,z,-i,1),build:g=>{
     for(let k=0;k<3;k++){const a=k*2.1;box(g,0x4f8a45,Math.cos(a)*.2,.22,Math.sin(a)*.2,.04,.44,.04);blob(g,color,Math.cos(a)*.2,.46,Math.sin(a)*.2,.12,.08,.12).castShadow=false}
    }})
   }else if(kind<.95){
    // A mossy rock, sized as a whole.
    const r=.3+rand()*.6,yaw=rand()*6
    stamps.push({key:'mossrock',matrix:place(x,0,z,yaw,r),build:g=>{
     mesh(g,stone,0x8b8a7b,0,.35,0).scale.set(1.2,.7,1)
     mesh(g,stone,0x6a9548,0,.6,0).scale.set(.9,.25,.8)
    }})
   }else{
    // A fallen log (three lengths) with moss on top.
    const length=2.4+Math.round(rand()*2)*.75,yaw=rand()*6
    stamps.push({key:'log:'+length,matrix:place(x,0,z,yaw,1),build:g=>{
     cylinder(g,0x6e5640,0,.28,0,.28,.3,length,8).rotation.set(0,0,Math.PI/2)
     blob(g,0x6a9548,0,.5,0,.5,.15,.4)
    }})
   }
  }
  stampField(scene,stamps,120)
 }
 // The stepped temple: stone tiers, a stair up the east face with torches, a shrine on top,
 // and a paved plaza with broken columns.
 private temple(s:T.Group,scene:T.Scene){
  const {x,z}=temple
  flat(s,'stone',rect(templePlaza.x,templePlaza.z,templePlaza.w,templePlaza.d),.012,0xe6e0cc)
  for(let k=0;k<temple.tiers;k++){
   const half=temple.half-temple.shrink*k,top=temple.rise*(k+1)
   textured(s,'stone',x,top-temple.rise/2,z,half*2,temple.rise,half*2,{color:k%2?0xe8e2cc:0xd6cfb6})
   // A trim round each tier's edge, just below its top so the two faces do not fight.
   box(s,0xbdb59c,x,top-.045,z,half*2+.12,.08,half*2+.12)
  }
  for(let i=1;i<=templeStair.steps;i++){
   const sx=templeStair.from-(i-.5)*templeStair.run,top=templeStair.rise*i
   // Drawn a hair lower than they stand: every third step is level with a tier's top.
   textured(s,"stone",sx,(top-.012)/2,z,templeStair.run,top-.012,templeStair.half*2,{color:0xf0ead6})
  }
  // Stair cheeks with a carved head at the bottom on each side.
  for(const side of [-1,1]){
   const len=templeStair.from-(x+temple.half-temple.shrink*(temple.tiers-1)),mid=templeStair.from-len/2
   const cheek=box(s,0xc9c0a4,mid,templeTop/2+.2,z+side*(templeStair.half+.25),len+.4,.5,.5);cheek.rotation.z=Math.atan2(templeTop,len)
   box(s,0xb9ae8f,templeStair.from+.3,.6,z+side*(templeStair.half+.25),.9,1.2,.9)
   blob(s,0x9e9578,templeStair.from+.3,1.4,z+side*(templeStair.half+.25),.45,.4,.45)
  }
  // The shrine: four pillars, a heavy roof and an idol.
  const top=templeTop
  for(const [px,pz] of shrinePillars)textured(s,'stone',px,top+1.6,pz,.8,3.2,.8,{color:0xece5cf})
  textured(s,'stone',x,top+3.45,z,6.8,.5,6.8,{color:0xd8d0b8})
  textured(s,'stone',x,top+3.95,z,5,.5,5,{color:0xccc4aa})
  box(s,0xb9ae8f,x,top+4.5,z,3,.6,3)
  box(s,0x8d8570,x,top+.3,z,1.4,.6,1.4)
  blob(s,0xe9c35a,x,top+1.1,z,.45,.6,.4)
  // Moss and vines on the old stone.
  const rand=random(5)
  for(let i=0;i<40;i++){
   const k=Math.floor(rand()*temple.tiers),half=temple.half-temple.shrink*k,a=rand()*4|0,t=(rand()-.5)*2*half
   const px=x+(a===0?half:a===1?-half:t),pz=z+(a===2?half:a===3?-half:t)
   if(a===0&&Math.abs(pz-z)<templeStair.half+.6)continue
   blob(s,0x5f8f45,px,temple.rise*(k+1)-.1,pz,.6+rand()*.6,.18,.5+rand()*.5)
  }
  for(const [cx,cz,ch] of columns){
   textured(s,'stone',cx,ch/2,cz,1.1,ch,1.1,{color:0xe0d9c2})
   box(s,0xcfc7ae,cx,ch+.08,cz,1.4,.16,1.4)
  }
  // Torches at the foot of the stair.
  for(const side of [-1,1]){
   const tx=templeStair.from+1.2,tz=z+side*(templeStair.half+1.4)
   cylinder(s,0x6b5440,tx,.9,tz,.08,.1,1.8,6);cylinder(s,0x4a3c30,tx,1.85,tz,.2,.12,.25,8)
   const flame=blob(scene,new T.MeshBasicMaterial({color:0xffb347}),tx,2.15,tz,.16,.3,.16);flame.castShadow=false;this.torchFlames.push(flame)
  }
  const board=new T.Mesh(new T.PlaneGeometry(4.6,.9),sign('해돋이 신전','#5b4a33','#ffe9b8',512,100))
  board.position.set(templePlaza.x+templePlaza.w-1,1.7,templePlaza.z+templePlaza.d-.6);board.rotation.y=Math.PI/4;s.add(board)
  cylinder(s,0x6b5440,templePlaza.x+templePlaza.w-1,.6,templePlaza.z+templePlaza.d-.6,.08,.1,1.2,6)
 }
 // The cliff, the falling water, its plunge pool and the stream winding away.
 private waterfall(s:T.Group,scene:T.Scene){
  const rand=random(77),{x,z,w,d,h}=cliff
  for(let i=0;i<46;i++){
   const bx=x+(rand()-.3)*w*1.6,bz=z+(rand()-.5)*d*2,size=4+rand()*6
   const rock=mesh(s,stone,[0x8a877a,0x7d7a6e,0x96927f][i%3],Math.min(bx,x+w-size*.4),h*(.3+rand()*.5),bz)
   rock.scale.set(size,h*(.45+rand()*.4),size*1.1);rock.rotation.y=rand()*6
  }
  for(let i=0;i<18;i++){const bz=z+(rand()-.5)*d*2;blob(s,0x5d8c44,x+w-1+rand()*2,h*(.5+rand()*.5),bz,2,1,2.4)}
  // Waterways supplies the connected beds of the plunge pool, stream and lagoon.
  for(let i=0;i<26;i++){const a=i*.83,r=lagoon.r+.4+(i%3)*.5;box(s,0x6f8f4a,lagoon.x+Math.cos(a)*r,.6,lagoon.z+Math.sin(a)*r,.06,1.2,.06)}
  // Water sheets falling from the cliff edge into the pool.
  for(let k=0;k<3;k++){
   const sheet=box(scene,new T.MeshStandardMaterial({color:0xd8f1f4,transparent:true,opacity:.72,roughness:.2}),x+w+.4+k*.25,h/2,pool.z-2+k*2,.3,h,2.4)
   sheet.castShadow=false;this.falls.push(sheet)
  }
  for(let k=0;k<5;k++){const f=blob(scene,0xf4fbfc,x+w+2.6+k*.6,.45,pool.z-2+k,1+k*.2,.25,1.2);f.castShadow=false;this.foam.push(f)}
  const sign2=new T.Mesh(new T.PlaneGeometry(4.6,.9),sign('무지개 폭포','#33525e','#e8fbff',512,100))
  sign2.position.set(pool.x+15,1.6,pool.z+12);sign2.rotation.y=Math.PI/4;s.add(sign2)
  cylinder(s,0x6b5440,pool.x+15,.6,pool.z+12,.08,.1,1.2,6)
 }
 // The tree house: a huge trunk, planks spiralling up, the deck with a railing and a hut.
 private treeHouse(root:T.Group){
  const s=seeGroup(root)
  const {x,z,trunk,deck}=treeHouse,see=true
  cylinder(s,material(0x7a6248,see),x,9,z,trunk*.8,trunk,18,10)
  for(let k=0;k<5;k++){const a=k*1.3,c=blob(s,material(canopy[k%5],see),x+Math.cos(a)*4,17+k*.7,z+Math.sin(a)*4,6,2.6,6);c.rotation.y=a}
  for(const l of treeLedges){
   const y=l.bottom??0
   textured(s,'wood',l.x,(l.top+y)/2,l.z,l.w*2,l.top-y,l.d*2,{see,color:l.deck?0xe8cfa8:0xffffff})
   if(!l.deck&&l.bottom!==undefined){
    // A rope from each plank up into the branches.
    box(s,material(0xcbb48a,see),l.x,l.top+3,l.z,.05,6,.05)
   }
  }
  for(const r of deckRails){
   box(s,material(0x8a6a4c,see),r.x,r.top,r.z,r.w*2+.1,.1,r.d*2+.1)
   const n=Math.round(Math.max(r.w,r.d)*2/1.2)
   for(let i=0;i<=n;i++){const t=-1+2*i/n;box(s,material(0x8a6a4c,see),r.x+(r.w>r.d?t*r.w:0),r.bottom+.5,r.z+(r.w>r.d?0:t*r.d),.08,1,.08)}
  }
  // The hut wraps the trunk above the deck.
  textured(s,'wood',x,deck+1.3,z,4.8,2.6,4.8,{see,color:0xd9b98d})
  box(s,material(0x4d3b2c,see),x,deck+.95,z+2.42,1.1,1.9,.06)
  const roof=new T.Shape([new T.Vector2(-3,0),new T.Vector2(3,0),new T.Vector2(0,2)])
  mesh(s,new T.ExtrudeGeometry(roof,{depth:5.6,bevelEnabled:false}),material(0x9a6a3e,see),x,deck+2.6,z-2.8)
 }
 private ruins(s:T.Group){
  flat(s,'stone',circle(ruins.x,ruins.z,ruins.r-2,24),.01,0xc9c3ad)
  for(const w of ruinWalls){
   textured(s,'stone',w.x,w.top/2,w.z,w.w*2,w.top,w.d*2,{color:0xd9d2bb})
   blob(s,0x5f8f45,w.x,w.top,w.z,w.w*.8,.15,w.d*1.2)
  }
  const rand=random(9)
  for(let i=0;i<6;i++){
   const a=rand()*6,r=4+rand()*8,col=cylinder(s,0xd5cdb4,ruins.x+Math.cos(a)*r,.5,ruins.z+Math.sin(a)*r,.5,.5,2.6+rand()*2,10)
   col.rotation.set(0,a,Math.PI/2)
  }
 }
 private camp(s:T.Group){
  const {x,z}=jungleCamp
  flat(s,'dirt',circle(x,z,jungleCamp.r,28),.012,0xd6c3a0)
  for(const [tx,tz,color] of campTents){
   const canvas=new T.Shape([new T.Vector2(-2.35,0),new T.Vector2(0,2.75),new T.Vector2(2.35,0)])
   mesh(s,new T.ExtrudeGeometry(canvas,{depth:3.6,bevelEnabled:false}),color,tx,0,tz-1.8)
   box(s,0x5a4537,tx,1.1,tz+1.82,1.2,2,.04)
  }
  for(const [bx,bz] of [[x+7,z-4],[x+8,z-2.6],[x-8,z+3]])textured(s,'wood',bx,.4,bz,.8,.8,.8,{color:0xd8b88a})
  for(const [lx,lz] of [[x+9,z+6],[x-9,z-6]]){cylinder(s,0x6b5440,lx,1.2,lz,.07,.09,2.4,6);blob(s,0xffd27a,lx,2.45,lz,.18,.22,.18)}
 }
 update(dt:number,x:number,z:number,sees:(x:number,z:number,r:number)=>boolean=(px,pz,r)=>Math.hypot(x-px,z-pz)<r){
  this.time+=dt
  const near=sees(pool.x,pool.z,60)
  this.falls.forEach((f,k)=>{f.visible=near;f.scale.x=1+Math.sin(this.time*9+k)*.15})
  this.foam.forEach((f,k)=>{f.visible=near;const t=(this.time*.8+k*.2)%1;f.scale.set(1+t*1.2,.25,1.2+t)})
  this.torchFlames.forEach((f,k)=>{f.scale.y=.85+Math.sin(this.time*12+k*3)*.18;f.scale.x=1+Math.sin(this.time*9+k)*.08})
 }
}
