import * as T from 'three'
import {mine,dealer,ridge,ores,smith,veins} from '../../server/shared/mining.mjs'
import {pickaxeModel} from '../weapons/Pickaxe'
import {editableRoads} from '../../server/shared/terrain.mjs'
import {Player} from '../character/Player'

export function buildMine(scene:T.Scene){
 const site=new T.Group(),cube=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(1),gem=new T.OctahedronGeometry(1)
 const palette=new Map<number,T.MeshStandardMaterial>()
 function part(g:T.Object3D,geo:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h:number,d:number){
  if(!palette.has(color))palette.set(color,new T.MeshStandardMaterial({color,flatShading:true}))
  const m=new T.Mesh(geo,palette.get(color))
  m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;g.add(m);return m
 }
 const wood=0x744427,oak=0xc18b50,iron=0x36404a
 site.position.set(mine.x,0,mine.z);scene.add(site)
 function sign(x:number,y:number,z:number,name:string,angle=0){
  const c=document.createElement('canvas');c.width=512;c.height=128
  const ctx=c.getContext('2d')!
  ctx.fillStyle='#433128';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#cf9956';ctx.lineWidth=6;ctx.strokeRect(7,7,498,114)
  ctx.textAlign='center';ctx.fillStyle='#fff1b2';ctx.font='900 76px sans-serif';ctx.fillText(name,256,91)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const board=new T.Mesh(new T.PlaneGeometry(4,1),new T.MeshBasicMaterial({map}))
  board.position.set(x,y,z);board.rotation.y=angle;site.add(board)
 }
 for(const [i,b] of ridge.entries()){
  const x=b.x-mine.x,z=b.z-mine.z
  part(site,stone,[0x786b62,0x93816b,0x645e5c][i%3],x,0,z,b.r*1.18,b.top*1.08,b.r*1.18).rotation.y=i
  part(site,stone,0x958370,x*.82,.1,z*.82,b.r*.7,b.top*.52,b.r*.76)
 }
 // Low terraced stone yard, rail sleepers and a timbered adit.
 for(const [i,r] of [21,17,12].entries()){
  const pad=part(site,new T.CylinderGeometry(r,r,.08,17),[0x998675,0xb69b7c,0xc9ae8b][i],1,-.02+i*.012,2,1,1,.88)
  pad.rotation.y=i*.41;pad.castShadow=false
 }
 part(site,cube,0x211e21,0,2,-11.6,5.4,4.4,1.6)
 for(let i=0;i<10;i++)part(site,cube,wood,0,.08,-11+i*.66,3,.11,.26)
 for(const s of [-1,1]){
  part(site,cube,iron,s,.18,-8, .12,.15,6.7)
  part(site,cube,wood,s*2.6,2.2,-10.6,.55,4.6,.65)
  part(site,cube,oak,s*2.14,3.54,-10.18,.26,1.9,.28).rotation.z=-s*.78
  part(site,cube,iron,s*2.6,1,-10.6,.62,.32,.73)
  part(site,cube,0xffcf56,s*2.6,2.65,-10.12,.36,.54,.36)
 }
 part(site,cube,oak,0,4.5,-10.6,6.6,.6,.78)
 sign(0,4.68,-10.1,'돌빛 광산')
 const road=editableRoads.find(r=>r.key==='mine-approach')
 if(road){
  const [[x,z],[u,v]]=road.points,a=Math.atan2(u-x,v-z),dx=Math.sin(a),dz=Math.cos(a)
  const fx=x-mine.x+dx*14+dz*5.4,fz=z-mine.z+dz*14-dx*5.4
  part(site,cube,wood,fx,1.32,fz,.28,2.64,.28)
  sign(fx-dx*.16,2.42,fz-dz*.16,'돌빛 광산',a+Math.PI)
  sign(fx+dx*.16,2.42,fz+dz*.16,'돌빛 광산',a)
 }
 const cart=new T.Group();site.add(cart);cart.position.set(0,0,-7.6)
 part(cart,cube,iron,0,.88,0,2.25,1.1,2.5)
 for(const s of [-1,1])for(const t of [-1,1])part(cart,new T.CylinderGeometry(.36,.36,.2,10),0x24282c,s*1.08,.49,t*.78,1,1,1).rotation.z=1.57
 for(let i=0;i<8;i++)part(cart,stone,i%3?0x626573:ores.gold.color,Math.sin(i*7)*.65,1.43,Math.cos(i*7)*.77,.52,.53,.54)
 const rocks=veins.map(v=>{
 const rock=new T.Group(),depleted=new T.Group()
 const base=new T.Group();base.position.set(v.x-mine.x,0,v.z-mine.z);base.scale.setScalar(v.r/mine.r)
 site.add(base);base.add(rock,depleted);depleted.visible=false
 for(let i=0;i<13;i++){
  const a=i*2.4,r=i<8?3:1.25
  part(depleted,stone,i%2?0x797170:0x635e64,Math.sin(a)*r,.2,Math.cos(a)*r,1.25,.65+i%3*.25,1.25)
 }
 part(rock,stone,0x555663,0,.38,0,4.4,4.8,4.4)
 for(let i=0;i<9;i++){
  const a=i*Math.PI*2/9,x=Math.sin(a),z=Math.cos(a)
  part(rock,stone,i%2?0x666779:0x767380,x*2.76,.2,z*2.76,1.7,2.25+i%3*.45,1.7).rotation.y=a
  for(let j=-1;j<=1;j++){
   const crystal=part(rock,gem,[ores.gold.color,ores.copper.color,ores.diamond.color][i%3],x*3.46+z*j*.48,2.55-.3*Math.abs(j),z*3.46-x*j*.48,.52,j?1:1.6,.5)
   crystal.rotation.order='YXZ';crystal.rotation.set(.59,a,j*.38)
  }
 }
 return {rock,depleted}
 })
 for(let i=0;i<48;i++){
  const a=i*2.4,r=6.8+i%10
  part(site,stone,i%2?0x908070:0xa7907b,r*Math.cos(a),.035,r*Math.sin(a),.14+.09*(i%4),.13,.26)
 }
 function stand(x:number,z:number,title:string,cloth:number){
 const stall=new T.Group();site.add(stall);stall.position.set(x-mine.x,0,z-mine.z)
 for(const s of [-1,1])part(stall,cube,wood,s*2.28,1.65,0,.21,3.3,.24)
 part(stall,cube,wood,0,.52,1,4.9,1,.7)
 part(stall,cube,oak,0,1.07,1,5.1,.16,.91)
 for(let i=-4;i<=4;i++){
  const color=i%2?0xf9dc92:cloth
  part(stall,cube,color,i*.59,3.22,-.96,.59,.18,2.3).rotation.x=.18
  part(stall,cube,color,i*.59,2.88,.2,.59,.34,.12)
 }
 sign(stall.position.x,3.34,stall.position.z+.35,title)
 return stall
 }
 const shop=stand(smith.x,smith.z,'곡괭이 500G',0xaa492c)
 for(const s of [-1,1]){
  const tool=pickaxeModel();tool.position.set(s*1.48,1.34,1);tool.rotation.set(0,Math.PI/2,-.45*s);shop.add(tool)
 }
 const seller=new Player({animal:'duck',color:3});seller.root.position.set(smith.x,.34,smith.z+.36);scene.add(seller.root)
 const stall=stand(dealer.x,dealer.z,'광물 매입',0x28756e)
 for(const [i,o] of Object.values(ores).entries())part(stall,gem,o.color,(i-2.5)*.71,1.36,1,.23,.32,.23)
 const duck=new Player({animal:'duck',color:1});duck.setClothing({hat:'straw'})
 duck.root.position.set(dealer.x,.34,dealer.z+.36);scene.add(duck.root)
 function update(distance:number,dt:number,actors:readonly {miningLeft?:number;rock?:number}[],state:readonly number[]=[]){
  site.visible=distance<170
  seller.root.visible=duck.root.visible=distance<90
  if(duck.root.visible){
   duck.animate(dt,false);seller.animate(dt,false)
   rocks.forEach(({rock,depleted},i)=>{
    depleted.visible=state[i]<0
    rock.visible=!depleted.visible
    rock.scale.y=actors.some(p=>p.rock===i&&p.miningLeft)?1-.012*Math.sin(performance.now()*.022):1
   })
  }
 }
 return {duck,seller,update}
}
