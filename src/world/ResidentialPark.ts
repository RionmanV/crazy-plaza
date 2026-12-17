import {suiteSill} from '../core/BuildingCut'
import {registerBuilding} from './Ghost'
import * as T from 'three'
import {box,cylinder,oval,blob,disposeScratch} from '../core/shapes'
import {sign} from '../core/textures'
import {merge} from './merge'
import {blocks,courts,stepping,basement,garages,park,parkTrees,parkingFloor,rampPoint,rampHalf,rampLength,type Garage,type BlockSpot} from '../../server/shared/residential.mjs'
import {sectors,apartmentLifts,apartmentParts,openingHalf} from '../../server/shared/apartments.mjs'

const cream=0xfff4dc,slate=0x344556,gold=0xe5ac56,teal=0x22615e,wood=0x976041
function baked(scene:T.Scene,g:T.Group){
 g.updateMatrixWorld(true)
 const result=merge(g,48)
 scene.add(result);disposeScratch(g)
 return result
}
function plaque(g:T.Object3D,text:string,x:number,y:number,z:number,w:number,h:number,bg='#265454',yaw=0){
 const p=new T.Mesh(new T.PlaneGeometry(w,h),sign(text,bg,'#fff6dc',512,128))
 p.position.set(x,y,z);p.rotation.y=yaw;g.add(p)
 return p
}
// 멀리서는 실내와 거울을 만들지 않고 창틀과 발코니, 동 번호만 보인다.
function exterior(scene:T.Scene,a:BlockSpot){
 const g=new T.Group(),{x,z,w,d,scale:s}=a
 g.position.set(x,0,z)
 const h=a.floors*3.8,b=s>1,accent=b?teal:0x536c86
 const label=a.number?a.number+'동':a.kind.slice(-1)+'동'
 box(g,b?0xf1e0c9:0xeeeae1,0,h/2,0,w*2,h,d*2)
 box(g,0xa39b8d,0,h+.1,0,w*2+.35,.27,d*2+.35)
 box(g,0xd0cabc,0,h+1.32,-d*.58,8*s,2.6,5*s)
 for(const side of [-1,1]){
  box(g,accent,side*(w-.6),h/2,0,1.36,h+.4,d*2+.14)
  box(g,accent,0,h/2,side*(d+.05),4.6*s,h,.17)
  plaque(g,label,side*(w+.11),h-2.9,-d*.61,3.7*s,1.7,'#374b54',side*Math.PI/2)
  for(let k=0;k<a.floors;k++){
   const y=k*3.8
   box(g,0xd0cabc,0,y+.11,side*(d+.12),w*2,.22,.22)
   for(const u of [-1,1]){
    const cx=u*(side>0?11:8.4)*s
    box(g,cream,cx,y+1.42,side*(d+.11),3.38*s,2.24,.22)
    box(g,0x608392,cx,y+1.42,side*(d+.25),3*s,1.94,.12)
    box(g,cream,cx,y+1.42,side*(d+.35),.09,2,.1)
    if(side>0){
     box(g,cream,cx,y+.27,d+.52,4*s,.18,1.2)
     box(g,accent,cx,y+1,d+1.06,4*s,.09,.09)
     for(let p=-3;p<=3;p++)box(g,accent,cx+p*.62*s,y+.65,d+1.06,.05,.7,.05)
    }
   }
   for(const dz of [-.53,0,.65]){
    box(g,0x567888,side*(w+.1),y+1.65,d*dz,.12,1.48,1.8*s)
    box(g,cream,side*(w+.2),y+.89,d*dz,.18,.13,2*s)
   }
   if(k>0||side<0)box(g,0x91bbc0,0,y+1.7,side*(d+.19),2.45*s,1.54,.13)
  }
 }
 box(g,slate,0,1.5,d+.16,2*openingHalf('entrance',b)*s,3,.15)
 box(g,accent,0,3.1,d+1.2,6.2*s,.3,2.7)
 plaque(g,'별빛마을 '+label,0,3.25,d+2.61,5.4*s,.8)
 plaque(g,label,0,h-1.85,d+.32,4*s,1.88)
 const proxy=baked(scene,g)
 registerBuilding([proxy],{x,z,w,d,yaw:0,top:h+2.62,sill:b?suiteSill:undefined,floors:[0,h]})
 return proxy
}
function garage(scene:T.Scene,g:Garage){
 const area=new T.Group(),deck=new T.Group(),entry=new T.Group()
 const {x,z,w,d,side}=g
 const accent=side<0?0x337c82:0xb27341
 box(deck,0xb4cb82,x,-.045,z,w*2,.06,d*2)
 // 아래에서만 보이는 천장. 내려다보는 카메라는 지붕을 통과한다.
 const ceiling=new T.Mesh(new T.PlaneGeometry(w*2,d*2),new T.MeshStandardMaterial({color:0x616b72}))
 ceiling.rotation.x=Math.PI/2;ceiling.position.set(x,-.24,z);area.add(ceiling)
 box(area,0x93999b,x,basement-.085,z,w*2,.17,d*2)
 // 주차열 사이의 통로는 경사로와 일직선이다.
 for(const s of [-1,1]){
  if(s<0||side){
   box(area,0xe2dfd6,x,-2.2,z+s*(d-.1),w*2,4,.2)
   box(area,accent,x,-2.9,z+s*(d-.23),w*2,.68,.1)
  }
  if(side!==s)box(area,0xd5d4ce,x+s*w,-2.15,z,.28,4,d*2)
  for(let i=-w+2;i<w-2;i+=3.5){
   if(blocks.some(a=>Math.abs(a.z-z)<d&&Math.abs(x+i-a.x)<6.2)||(!side&&s>0&&i>w-13))continue
   box(area,cream,x+i,basement+.018,z+s*(d-3.8),.102,.026,6)
   box(area,cream,x+i+1.75,basement+.018,z+s*(d-.85),3.5,.026,.1)
   box(area,gold,x+i+1.75,basement+.065,z+s*(d-1.48),1.77,.12,.22)
  }
  if(side)for(const offset of [9,16]){
   for(let i=-w+10;i<w-12;i+=3.5){
    if(sectors.some(sec=>sec.bays.some(b=>Math.abs(b.x-x-i)<4&&Math.abs(b.z-z-s*offset)<4)))continue
    if(blocks.some(a=>Math.abs(a.z-z)<d&&Math.abs(x+i-a.x)<8))continue
    box(area,cream,x+i,basement+.018,z+s*offset,.09,.026,6)
    box(area,accent,x+i+1.75,basement+.02,z+s*12.5,3.5,.03,.38)
   }
  }
  for(let i=-w+7;i<w-3;i+=8)box(area,cream,x+i,basement+.019,z+s*3.6,4,.029,.11)
 }
 for(const sec of sectors){
  if(!side||Math.abs(sec.z-z)>d)continue
  const {x:cx,z:cz}=sec
  box(area,slate,cx,basement+.79,cz,1.25,1.58,.45)
  box(area,0xc5eee4,cx,basement+1.16,cz+.24,1.08,.58,.04)
  plaque(area,'E · 내 차 호출',cx,basement+1.17,cz+.28,1.08,.41)
  plaque(area,sec.number+'동',cx,basement+2.09,cz+.16,1.9,.58)
  for(const [index,b] of sec.bays.entries()){
   const dir=Math.sign(b.z-z)
   box(area,0x536266,b.x,basement+.017,b.z,4.48,.03,6.8)
   for(const edge of [-1,1])box(area,cream,b.x+edge*2.18,basement+.04,b.z,.1,.02,6.8)
   box(area,gold,b.x,basement+.09,b.z+dir*2.68,2.28,.18,.19)
   const p=plaque(area,sec.number+' · '+(index+1),b.x,basement+.07,b.z-dir*2.6,3.5,.84)
   p.rotation.x=-Math.PI/2
  }
 }
 blocks.forEach((a,i)=>{
  if(Math.abs(a.z-z)>d||Math.abs(a.x-x)>w)return
  const lift=apartmentLifts[i]
  for(const part of apartmentParts[i])if(part.level===-1)
   box(area,part.w>1?accent:0xb4c1bd,part.x,(part.top+part.bottom)/2,part.z,part.w*2,part.top-part.bottom,part.d*2)
  if(side){
   const reach=lift.z+4-z
   box(area,accent,lift.x,basement+.009,z+reach/2,1.9,.014,Math.abs(reach))
   for(const dir of [-1,1])plaque(area,a.number+'동',lift.x,-1.13,z+Math.sign(reach)*5.3,3,.78,'#265454',dir*Math.PI/2)
  }
  const label=(a.number??a.kind.slice(-1))+'동'
  box(area,accent,lift.x,basement+.02,lift.z+3,4,.035,2.9)
  plaque(area,label+' · B1',lift.x-3.6,basement+1.8,lift.z+1.65,3.8,1.12)
  box(area,accent,lift.x-3.6,basement+1.5,lift.z+1.53,4,3,.14)
 })
 if(side){
  // 벽을 따라 유도등과 섹터별 표지판을 둔다.
  for(const dir of [-1,1]){
   for(let j=-w+6;j<w;j+=10){
    box(area,slate,x+j,-.85,z+dir*(d-.32),4.5,.31,.16)
    box(area,cream,x+j,-.85,z+dir*(d-.45),4.31,.17,.12)
   }
   for(const sec of sectors.filter(s=>Math.abs(s.z-z)<d))
    plaque(area,sec.number+'동   ·   B1',sec.x,-1.94,z+dir*(d-.42),6,1.2,'#224c52',dir>0?Math.PI:0)
  }
 }
 const mouth=rampPoint(g,rampLength)
 const length=Math.hypot(rampLength,basement),pitch=Math.atan2(-basement,rampLength)
 function slope(c:number,v:number,width:number,offset:number){
  const p=rampPoint(g,rampLength/2,v)
  const mesh=box(entry,c,p.x,basement/2+offset,p.z,side?length:width,.065,side?width:length)
  if(side)mesh.rotation.z=pitch*side
  else mesh.rotation.x=-pitch
 }
 slope(0x535c65,0,rampHalf*2,-.035);slope(gold,0,.11,.01)
 for(const s of [-1,1]){
  const p=rampPoint(g,rampLength/2,s*rampHalf),post=rampPoint(g,rampLength,s*rampHalf)
  box(entry,0xadb3b5,p.x,-1.9,p.z,side?rampLength:.28,4.82,side?.28:rampLength)
  box(entry,slate,post.x,1.66,post.z,.32,3.33,.32)
  slope(cream,s*(rampHalf-.38),.14,.01)
  const end=rampPoint(g,0,s*((side?d:s>0?6:2*w-6)+rampHalf)/2)
  const span=(side?d:s>0?6:2*w-6)-rampHalf
  box(area,accent,end.x,-2.18,end.z,side?.25:span,4,side?span:.25)
 }
 box(entry,slate,mouth.x,3.32,mouth.z,side?.44:9.5,.94,side?9.5:.44)
 for(const s of [-1,1]){
  const p=rampPoint(g,rampLength+s*.235)
  plaque(entry,'P   B1   '+g.label+'동',p.x,3.32,p.z,7.6,.82,'#215560',side?s*side*Math.PI/2:s<0?Math.PI:0)
 }
 baked(scene,entry)
 return {deck:baked(scene,deck),area:baked(scene,area),g}
}
function boulevard(scene:T.Scene){
 const g=new T.Group();g.position.set(park.x,0,park.z)
 const path=0xe1c9a1
 box(g,0x93bd72,0,.018,0,90,.044,66)
 box(g,path,0,.06,0,90,.05,5.6)
 box(g,path,0,.06,0,5.6,.05,66)
 for(const s of [-1,1]){
  box(g,0xded6c7,84*s,.02,0,47,.08,62)
  box(g,0xb3bdac,84*s,.066,1,44,.02,6)
  for(const t of [-1,1]){
   for(let j=-4;j<=4;j++){
    box(g,cream,j*.83,.128,t*39,.43,.025,7.7)
    box(g,cream,s*51,.128,j*.83,7.7,.025,.43)
   }
   for(const dx of [47,56,109,124,152]){
    const x=s*dx,z=t*31
    cylinder(g,slate,x,2.08,z,.065,.101,4.16,10)
    cylinder(g,cream,x,4.15,z,.33,.22,.54,8)
    cylinder(g,teal,x,4.54,z,.05,.43,.3,8)
   }
   for(let i=0;i<7;i++){
    const x=s*(13+i*2),z=t*(13-i*.7)
    blob(g,0x437b4f,x,.47,z,1.58,.71,1.35)
    for(let j=0;j<4;j++)blob(g,j%2?0xf28e7d:0xffdb81,x+Math.sin(j*2)*.7,1.02,z+Math.cos(j*2)*.5,.29,.26,.29)
   }
  }
 }
 baked(scene,g)
 const gardens=new T.Group();gardens.position.set(park.x,0,park.z)
 function pathLine(x:number,z:number,u:number,v:number,w=4,c=0xd9c4a0,top=.054){
  const line=box(gardens,c,(x+u)/2,top/2,(z+v)/2,w,top,Math.hypot(u-x,v-z))
  line.rotation.y=Math.atan2(u-x,v-z)
 }
 for(const [a,b] of [[-82,105],[92,109],[137,84]])pathLine(-b,a,b,a)
 pathLine(0,-100,0,-44,6,0xd9c4a0,.062);pathLine(0,44,0,138,6)
 for(const side of [-1,1]){
  pathLine(side*104,-82,side*82,-46)
  pathLine(side*108,92,side*83,137)
  // 외곽 가로수 밑 작은 관목 군락과 산책로
  for(const t of [-1,1]){
   if(side>0&&t<0)pathLine(-123,-134,123,-134,2.4,0xcab891)
   for(let j=0;j<19;j++){
    const x=side*(8+j*6.4),z=t*(144+Math.sin(j*.56)*2)
    for(let k=0;k<3;k++)blob(gardens,[0x86ac56,0x72984e,0x9bbc69][k],x+Math.sin(j+k)*2,.61,z+k,2.4,.9,1.8)
   }
  }
  pathLine(side*23,-81,side*23,-73,3)
  pathLine(side*23,91,side*23,77,3)
  for(const [x,z] of [[21,66],[21,-62]]){
   const cx=x*side
   pathLine(0,z,cx,z,3)
   cylinder(gardens,0xd9c4a0,cx,.005,z,11.5,11.5,.022,40)
   const play=courts.some(([u,v])=>Math.abs(u-cx)<3&&Math.abs(v-z)<3)
   if(!play)cylinder(gardens,0x86b661,cx,.06,z,10,10,.04,40)
   if(!play){
    for(let i=0;i<12;i++){
     const ang=i*Math.PI/6
     blob(gardens,i%2?0xf6a595:0xf6d96e,cx+Math.sin(ang)*6,.6,z+Math.cos(ang)*6,1.65,.78,1.65)
    }
    cylinder(gardens,0x467957,cx,.5,z,4,5,1,24)
    for(let j=0;j<3;j++)blob(gardens,0x4d9569,cx,1.2+j*1.35,z,3-j*.6,1.67,3-j*.6)
   }
  }
 }
 for(const [cx,cz] of courts){
  for(const [i,p] of stepping.entries()){
   cylinder(gardens,[0xe8805b,0x5477ac,0xeda835][i%3],cx+p.x,p.top/2,cz+p.z,p.r,p.r,p.top,16)
   cylinder(gardens,cream,cx+p.x,p.top,cz+p.z,p.r*.8,p.r*.8,.025,16)
  }
 }
 for(const a of blocks.filter(a=>a.number)){
  const x=a.x-park.x,start=a.z-park.z+a.d
  const stop=start<-80?-82:start<0?-44:start<90?92:137
  const edge=start+4.4*a.scale
  if(stop>edge)pathLine(x,edge,x,stop,5.6,0xd2ccc1,.073)
  for(const side of [-1,1])for(let i=0;i<6;i++)blob(gardens,0x568552,x+side*(5+i*1.7),.61,start+2.3,1.14,.73,1.1)
 }
 for(const [i,[x,z]] of parkTrees.entries()){
  cylinder(gardens,wood,x,1.55,z,.22,.39,3.1,10)
  for(let k=0;k<4;k++)blob(gardens,[0x397251,0x669655,0x719f52,0x87af58][k],x+Math.sin(k*2),3.5+k*.59,z+Math.cos(k*2),2.5,2.25+i%2*.59,2.44)
 }
 const statue=new T.Group();statue.position.copy(g.position)
 for(const [radius,y,c] of [[10,.09,path],[8,.109,0xc99a73],[7.55,.13,0xf5dfbb],[4.4,.16,0xb3c6c6],[3.22,.34,slate],[2.94,.52,0x6dc3ce],[1.7,.68,cream],[1.46,1.1,slate]]){
  cylinder(statue,c,0,y,0,radius,radius,y>1?.86:.14,48)
 }
 // 별을 바라보는 황동 오리
 const bronze=new T.MeshStandardMaterial({color:0xf5b652,roughness:.35,metalness:.36})
 oval(statue,bronze,0,2.36,0,1.23,.96,1.42)
 oval(statue,bronze,0,3.52,.58,1.02,1,.98)
 oval(statue,0xd1732a,0,3.47,1.45,.65,.19,.5)
 for(const s of [-1,1]){
  oval(statue,slate,s*.39,3.79,1.44,.1,.14,.08)
  oval(statue,bronze,s*1.13,2.6,0,.32,.77,.94).rotation.z=-s*.65
 }
 const shape=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,r=i%2?.34:.76
  if(i)shape.lineTo(Math.sin(a)*r,Math.cos(a)*r);else shape.moveTo(0,r)
 }
 shape.closePath()
 const star=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.19,bevelSize:.06,bevelThickness:.05,bevelSegments:2}),bronze)
 star.position.set(0,5.17,.57);statue.add(star)
 plaque(statue,'별빛마을',0,1.08,1.51,1.68,.51)
 baked(scene,statue)
 return baked(scene,gardens)
}
export class ResidentialPark{
 readonly fronts:T.Group[]
 private gardens:T.Group
 private floors:ReturnType<typeof garage>[]
 constructor(scene:T.Scene){
  this.fronts=blocks.map(a=>exterior(scene,a))
  this.floors=garages.map(g=>garage(scene,g))
  this.gardens=boulevard(scene)
 }
 update(x:number,y:number,z:number){
  const below=y<-.22&&parkingFloor(x,z)<0
  this.gardens.visible=!below
  for(const {deck,area,g} of this.floors){
   const inside=below&&Math.abs(x-g.x)<g.w+25&&Math.abs(z-g.z)<g.d+25
   deck.visible=!inside
   area.visible=inside||Math.hypot(x-g.x,z-g.z)<g.w+40
  }
 }
}
