import * as T from 'three'
import {box,cylinder,blob,material,seeGroup} from '../core/shapes'
import {giantTrees,hideTrader,jungleClues} from '../../server/shared/jungle.mjs'
import {random} from '../../server/shared/random.mjs'

const canopy=[0x3f7a45,0x4c8a4a,0x357040,0x5a9450,0x2f6638]
export class Jungle{
 constructor(root:T.Group){
  giantTrees.forEach(([x,z,r,h],i)=>this.giant(root,x,z,r,h,i))
  for(const [i,{x,z,kind}] of jungleClues.entries()){
   const patch=new T.Group();patch.position.set(x,0,z);patch.rotation.y=i;root.add(patch)
   if(kind==='cairn'){
    blob(patch,0x7f8780,0,.12,0,.52,.2,.42)
    blob(patch,0x9d9d89,-.08,.35,.03,.32,.17,.26)
    blob(patch,0xb3ac91,.015,.54,-.01,.21,.13,.18)
    continue
   }
   if(kind==='fur'||kind==='scratch'){
    const log=cylinder(patch,0x795a39,0,.16,0,.19,.25,1.2,9);log.rotation.z=Math.PI/2
    for(let n=0;n<4;n++){
     const mark=box(patch,kind==='fur'?0xe8b255:0xcfaf7c,-.29+n*.17,.36,.035,.038,.025,kind==='fur'?.26:.21)
     mark.rotation.y=n*.15-.4
    }
    continue
   }
   blob(patch,0x9c805a,0,.014,0,.75,.028,1.3).castShadow=false
   for(let j=0;j<3;j++){
    const dx=(j%2===0?-.24:.24),dz=-.68+j*.54
    blob(patch,0x604938,dx,.048,dz-.08,.13,.013,.11).castShadow=false
    for(const offset of [-.12,-.04,.04,.12]){
     blob(patch,0x604938,dx+offset,.048,dz+.08+(Math.abs(offset)<.1?.06:0),.042,.011,.057).castShadow=false
    }
   }
  }
  if(!hideTrader)return
  const {x,z}=hideTrader
  const trade=new T.Group();trade.position.set(x,0,z);trade.rotation.y=Math.PI/2;root.add(trade)
  for(const xx of [-1.1,1.1]){
   box(trade,0x755236,xx,.65,-.5,.12,1.3,.14)
   box(trade,0x755236,xx,1.15,.35,.12,2.3,.14)
  }
  const awning=box(trade,0x729560,0,1.84,-.1,2.55,.1,1.3)
  awning.rotation.x=-.5
  box(trade,0x9f714a,0,.48,-.47,2,.18,.7)
  for(const [xx,c] of [[-.62,0xbf8a58],[.04,0xcda779],[.59,0x987152]] as const){
   box(trade,c,xx,.64,-.51,.49,.14,.43)
  }
  box(trade,0x4d3423,0,1.64,.46,2.02,.49,.09)
  const sign=document.createElement('canvas');sign.width=320;sign.height=72
  const ink=sign.getContext('2d')!
  ink.fillStyle='#2f5942';ink.fillRect(0,0,320,72)
  ink.strokeStyle='#d8b66f';ink.lineWidth=4;ink.strokeRect(4,4,312,64)
  ink.font='bold 37px system-ui';ink.textAlign='center';ink.textBaseline='middle'
  ink.fillStyle='#fff2cc';ink.fillText(hideTrader.name,160,37)
  const texture=new T.CanvasTexture(sign);texture.colorSpace=T.SRGBColorSpace
  const board=new T.Mesh(new T.PlaneGeometry(1.94,.43),new T.MeshBasicMaterial({map:texture}))
  board.position.set(0,1.64,.51);trade.add(board)
 }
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
}
