import * as T from 'three'
import {box,cylinder,blob,textured,flat,rect,circle,material,mesh,leaf,lowBall} from '../core/shapes'
import {sign} from '../core/textures'
import {temple,templeStair,templeTop,templePlaza,shrinePillars,columns,cliff,pool,stream,treeHouse,treeLedges,deckRails,
 ruins,ruinWalls,jungleCamp,campTents,jungleClear,giantTrees,jungleEdge} from '../../server/shared/jungle.mjs'
import {halfSize} from '../../server/shared/world.mjs'
import {random} from '../../server/shared/random.mjs'

const H=halfSize
const canopy=[0x3f7a45,0x4c8a4a,0x357040,0x5a9450,0x2f6638]
const stone=new T.IcosahedronGeometry(1,0)
// The jungle: ground, giant trees, undergrowth, the temple, the waterfall, the tree house,
// the ruins and the explorers' camp. Moving parts (water, fire) live in the scene.
export class Jungle{
 private time=0
 private readonly falls:T.Mesh[]=[]
 private readonly foam:T.Mesh[]=[]
 private readonly flames:T.Mesh[]=[]
 constructor(s:T.Group,scene:T.Scene){
  this.ground(s)
  giantTrees.forEach(([x,z,r,h],i)=>this.giant(s,x,z,r,h,i))
  this.undergrowth(s)
  this.temple(s,scene)
  this.waterfall(s,scene)
  this.treeHouse(s)
  this.ruins(s)
  this.camp(s,scene)
 }
 // Darker, mossy ground with patches of leaf litter.
 private ground(s:T.Group){
  const w=jungleEdge+H
  box(s,0x6f9750,(jungleEdge-H)/2,-.205,0,w,.4,H*2).castShadow=false
  const rand=random(31)
  for(let i=0;i<260;i++){
   const x=-H+rand()*w,z=-H+rand()*H*2,r=3+rand()*7
   const patch=mesh(s,new T.CircleGeometry(r,9).rotateX(-Math.PI/2),[0x648a46,0x7a9a52,0x5c8040,0x86a05a][i%4],x,.003+i*.00001,z)
   patch.castShadow=false
  }
 }
 // A giant tree: buttress roots, a tall trunk, a wide layered canopy, a few hanging vines.
 private giant(s:T.Group,x:number,z:number,r:number,h:number,i:number){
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
 // Ferns, big leaves, flowers, mossy rocks and fallen logs on free ground.
 private undergrowth(s:T.Group){
  const rand=random(911),w=jungleEdge+H
  for(let i=0;i<5200;i++){
   const x=-H+2+rand()*(w-4),z=-H+2+rand()*(H*2-4),kind=rand()
   if(!jungleClear(x,z,.4))continue
   if(giantTrees.some(([tx,tz,r])=>Math.abs(tx-x)<r+.8&&Math.abs(tz-z)<r+.8))continue
   if(kind<.5){
    // A fern: leaves fanned out around the middle.
    const n=5,yaw=rand()*6,size=.7+rand()*.6,color=[0x4f8a45,0x5f9a4f,0x467d3e][i%3]
    for(let k=0;k<n;k++){
     const a=yaw+k*Math.PI*2/n,l=mesh(s,leaf,color,x+Math.cos(a)*size*.55,.32*size,z+Math.sin(a)*size*.55)
     l.scale.set(size*.7,.05,.2*size);l.rotation.set(0,-a,.45);l.castShadow=false
    }
   }else if(kind<.7){
    // Elephant-ear leaves on stalks.
    for(let k=0;k<3;k++){
     const a=rand()*6,stalk=.5+rand()*.6
     box(s,0x5b8a44,x+Math.cos(a)*.2,stalk/2,z+Math.sin(a)*.2,.05,stalk,.05)
     const l=mesh(s,leaf,0x5e9a4a,x+Math.cos(a)*.45,stalk,z+Math.sin(a)*.45);l.scale.set(.6,.04,.4);l.rotation.set(.3,-a,0);l.castShadow=false
    }
   }else if(kind<.84){
    // A clump of tropical flowers.
    const color=[0xe2533f,0xf08a3c,0xe94f86,0xf2c84b][i%4]
    for(let k=0;k<3;k++){const a=k*2.1+i;box(s,0x4f8a45,x+Math.cos(a)*.2,.22,z+Math.sin(a)*.2,.04,.44,.04);blob(s,color,x+Math.cos(a)*.2,.46,z+Math.sin(a)*.2,.12,.08,.12).castShadow=false}
   }else if(kind<.95){
    const r=.3+rand()*.6,rock=mesh(s,stone,0x8b8a7b,x,r*.35,z);rock.scale.set(r*1.2,r*.7,r);rock.rotation.y=rand()*6
    const moss=mesh(s,stone,0x6a9548,x,r*.6,z);moss.scale.set(r*.9,r*.25,r*.8);moss.rotation.y=rock.rotation.y
   }else{
    const log=cylinder(s,0x6e5640,x,.28,z,.28,.3,2.4+rand()*1.5,8);log.rotation.set(0,rand()*6,Math.PI/2)
    blob(s,0x6a9548,x,.5,z,.5,.15,.4)
   }
  }
 }
 // The stepped temple: stone tiers, a stair up the east face with torches, a shrine on top,
 // and a paved plaza with broken columns.
 private temple(s:T.Group,scene:T.Scene){
  const {x,z}=temple
  flat(s,'stone',rect(templePlaza.x,templePlaza.z,templePlaza.w,templePlaza.d),.012,0xe6e0cc)
  for(let k=0;k<temple.tiers;k++){
   const half=temple.half-temple.shrink*k,top=temple.rise*(k+1)
   textured(s,'stone',x,top-temple.rise/2,z,half*2,temple.rise,half*2,{color:k%2?0xe8e2cc:0xd6cfb6})
   box(s,0xbdb59c,x,top-.04,z,half*2+.12,.08,half*2+.12)
  }
  for(let i=1;i<=templeStair.steps;i++){
   const sx=templeStair.from-(i-.5)*templeStair.run,top=templeStair.rise*i
   textured(s,'stone',sx,top/2,z,templeStair.run,top,templeStair.half*2,{color:0xf0ead6})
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
   const flame=blob(scene,new T.MeshBasicMaterial({color:0xffb347}),tx,2.15,tz,.16,.3,.16);flame.castShadow=false;this.flames.push(flame)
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
  // The pool: a stone rim, deep water, white foam where the water lands.
  cylinder(s,0x9a968a,pool.x,.18,pool.z,pool.r+.8,pool.r+1.1,.36,40)
  const deep=cylinder(scene,0x3f93a6,pool.x,.39,pool.z,pool.r,pool.r,.04,40);deep.castShadow=false
  // Water sheets falling from the cliff edge into the pool.
  for(let k=0;k<3;k++){
   const sheet=box(scene,new T.MeshStandardMaterial({color:0xd8f1f4,transparent:true,opacity:.72,roughness:.2}),x+w+.4+k*.25,h/2,pool.z-2+k*2,.3,h,2.4)
   sheet.castShadow=false;this.falls.push(sheet)
  }
  for(let k=0;k<5;k++){const f=blob(scene,0xf4fbfc,x+w+2.6+k*.6,.45,pool.z-2+k,1+k*.2,.25,1.2);f.castShadow=false;this.foam.push(f)}
  // The stream: a gravel bed with water over it.
  this.river(s,stream.points,stream.width+1.6,0xa59a80,.008)
  this.river(scene,stream.points,stream.width,0x56a6b4,.03)
  const sign2=new T.Mesh(new T.PlaneGeometry(4.6,.9),sign('무지개 폭포','#33525e','#e8fbff',512,100))
  sign2.position.set(pool.x+15,1.6,pool.z+12);sign2.rotation.y=Math.PI/4;s.add(sign2)
  cylinder(s,0x6b5440,pool.x+15,.6,pool.z+12,.08,.1,1.2,6)
 }
 private river(p:T.Object3D,points:number[][],width:number,color:number,y:number){
  const positions:number[]=[],indices:number[]=[]
  points.forEach(([px,pz],i)=>{
   const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1
   const sx=(b[1]-a[1])/l*width/2,sz=(a[0]-b[0])/l*width/2
   positions.push(px+sx,y,pz+sz,px-sx,y,pz-sz)
   if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j)}
  })
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals()
  mesh(p,g,color,0,0,0).castShadow=false
 }
 // The tree house: a huge trunk, planks spiralling up, the deck with a railing and a hut.
 private treeHouse(s:T.Group){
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
 private camp(s:T.Group,scene:T.Scene){
  const {x,z}=jungleCamp
  flat(s,'dirt',circle(x,z,jungleCamp.r,28),.012,0xd6c3a0)
  for(const [tx,tz,color] of campTents){
   const canvas=new T.Shape([new T.Vector2(-2.35,0),new T.Vector2(0,2.75),new T.Vector2(2.35,0)])
   mesh(s,new T.ExtrudeGeometry(canvas,{depth:3.6,bevelEnabled:false}),color,tx,0,tz-1.8)
   box(s,0x5a4537,tx,1.1,tz+1.82,1.2,2,.04)
  }
  for(let i=0;i<8;i++){const a=i*Math.PI/4;blob(s,0x9a9384,x+Math.cos(a)*1.15,.2,z+Math.sin(a)*1.15,.32,.22,.3)}
  for(const k of [-1,1])box(s,0x6e5444,x+k*.15,.12,z,.25,.22,1.2).rotation.y=k*.6
  const fire=blob(scene,new T.MeshBasicMaterial({color:0xffa04a}),x,.5,z,.35,.55,.35);fire.castShadow=false;this.flames.push(fire)
  for(let i=0;i<3;i++){const a=i*2.1+.5;const log=cylinder(s,0x7a5a42,x+Math.cos(a)*3.2,.3,z+Math.sin(a)*3.2,.3,.3,1.8,8);log.rotation.set(0,-a,Math.PI/2)}
  for(const [bx,bz] of [[x+7,z-4],[x+8,z-2.6],[x-8,z+3]])textured(s,'wood',bx,.4,bz,.8,.8,.8,{color:0xd8b88a})
  for(const [lx,lz] of [[x+9,z+6],[x-9,z-6]]){cylinder(s,0x6b5440,lx,1.2,lz,.07,.09,2.4,6);blob(s,0xffd27a,lx,2.45,lz,.18,.22,.18)}
 }
 update(dt:number,x:number,z:number){
  this.time+=dt
  const near=Math.hypot(x-pool.x,z-pool.z)<60
  this.falls.forEach((f,k)=>{f.visible=near;f.scale.x=1+Math.sin(this.time*9+k)*.15})
  this.foam.forEach((f,k)=>{f.visible=near;const t=(this.time*.8+k*.2)%1;f.scale.set(1+t*1.2,.25,1.2+t)})
  this.flames.forEach((f,k)=>{f.scale.y=.85+Math.sin(this.time*12+k*3)*.18;f.scale.x=1+Math.sin(this.time*9+k)*.08})
 }
}
