import * as T from 'three'
import {box,cylinder} from '../core/shapes'
import {sign} from '../core/textures'
import {bag,ring,hallCounter,hallPoint,type Hall} from '../../server/shared/realty.mjs'

const red=0xb53732,navy=0x26374d,blue=0x2e64a1,gold=0xe4b65e,cream=0xffedcb
function plaque(g:T.Group,title:string,x:number,y:number,z:number,w:number,h:number){
 box(g,0x643727,x,y,z,w+.16,h+.16,.11)
 const text=new T.Mesh(new T.PlaneGeometry(w,h),sign(title,'#252e40','#ffe0a1',768,144))
 text.position.set(x,y,z+.06);g.add(text)
}
export class Dojo{
 private pivot=new T.Group()
 private vx=0
 private vz=0
 private x:number
 private z:number
 constructor(g:T.Group,live:T.Group,private hall:Hall){
  const {w,d}=hall
  // 긴 마룻결과 짙은 나무 걸레받이
  for(let j=0;j<28;j++){
   const color=[0xd29c64,0xe4b77c,0xdbaa70,0xe0af76][j%4]
   box(g,color,0,.077,(j-13.5)*.48,2*w-.5,.014,.473).castShadow=false
  }
  for(const side of [-1,1]){
   box(g,0x723e29,side*(w-.3),.46,0,.11,.78,d*2-.5)
   box(g,0x723e29,side*(w-.3),2.03,-d+.34,.31,3.8,.31)
   box(g,navy,side*2.34,1.39,d+.06,.23,2.78,.3)
   for(const i of [-1,1])box(g,gold,side*2.34,1.39+i*1.2,d+.06,.25,.09,.32)
   const rx=side*5
   plaque(g,side<0?'스파링  ·  링 안에서만 대련':'자유 수련  ·  샌드백',rx,2.98,-d+.34,4.55,.78)
   // 수련용 목검과 단별 띠 전시
   for(let i=0;i<5;i++){
    const z=-d+.4,y=1.08+.3*i
    box(g,side<0?0x8a5035:[cream,gold,blue,red,navy][i],rx,y,z,3.22,.14,.13)
    if(side<0)box(g,navy,rx-1.21,y,z+.02,.77,.17,.16)
   }
   for(const a of [-1,1])box(g,0x5d3a25,rx+a*.92,1.68,-d+.49,.09,1.84,.08)
  }
  plaque(g,'정 심   ·   수 련',0,3.16,-d+.35,3.5,.72)
  const c=hallCounter(hall)
  box(g,gold,c.x,c.top-.12,c.z+.4,2*c.w-.1,.055,.05)
  plaque(g,'무술 수련',c.x,.46,c.z+.45,1.86,.38)
  for(let i=0;i<3;i++)box(g,[red,navy,cream][i],c.x+.44,c.top+.11+i*.095,c.z,.72,.09,.54)
  const {x,z,half:r}=ring
  for(const [i,c] of [navy,cream,0x497993].entries()){
   const size=2*r-i*.2
   box(g,c,x,.097+i*.012,z,size,.018,size).castShadow=false
  }
  for(const [i,c] of [cream,0x497993,cream].entries()){
   const radius=[1.32,1.22,.55][i]
   cylinder(g,c,x,.14+i*.01,z,radius,radius,.012,48).castShadow=false
  }
  for(const a of [-1,1]){
   const color=a===1?red:blue
   box(g,color,x+a*2,.14,z,.83,.02,.83).rotation.y=Math.PI/4
   for(const b of [-1,1]){
    const px=x+a*r,pz=z+b*r
    cylinder(g,navy,px,.78,pz,.105,.14,1.48,12)
    box(g,color,px,1,pz,.34,1.12,.34)
    box(g,cream,px,1.4,pz,.35,.09,.35)
   }
   for(let i=0;i<3;i++){
    const y=.5+i*.42,c=[blue,cream,red][i]
    // 입구 쪽과 양옆은 가운데를 열어 둔다.
    for(const b of [-1,1])box(g,c,x+a*r,y,z+b*(r+1)/2,.047,.047,r-1)
    if(a<0)box(g,c,x,y,z-r,r*2,.047,.047)
    else for(const b of [-1,1])box(g,c,x+b*(r+1.24)/2,y,z+r,r-1.24,.047,.047)
   }
  }
  const [wx,wz]=hallPoint(hall,bag.x,bag.z)
  this.x=wx;this.z=wz
  // 땅에 고정한 스프링식 샌드백. 받침은 고정하고 몸통만 기울인다.
  for(const [i,radius] of [1.96,1.84,1.77,.77,.65].entries())
   cylinder(g,[navy,gold,0x535668,navy,0x181e29][i],bag.x,.1+i*.024,bag.z,radius,radius,i<3?.02:.09,40)
  this.pivot.position.set(bag.x,.23,bag.z);live.add(this.pivot)
  for(let i=0;i<4;i++)cylinder(this.pivot,0x888991,0,.04+i*.069,0,.17,.17,.054,12)
  cylinder(this.pivot,red,0,1.13,0,bag.r,bag.r,1.68,24)
  for(const s of [-1,1]){
   cylinder(this.pivot,navy,0,1.13+s*.77,0,.49,.49,.16,24)
   cylinder(this.pivot,gold,0,1.13+s*.65,0,.49,.49,.041,24)
   for(const [j,radius] of [.215,.16,.087].entries()){
    const mark=cylinder(this.pivot,[cream,red,cream][j],0,1.15,s*(.476+j*.014),radius,radius,.026,24)
    mark.rotation.x=Math.PI/2
   }
  }
 }
 hit(x:number,z:number,tx:number,tz:number){
  if(Math.hypot(tx-this.x,tz-this.z)>.1)return
  const angle=Math.atan2(tx-x,tz-z)-this.hall.yaw
  this.vx=6*Math.cos(angle);this.vz=-6*Math.sin(angle)
 }
 update(dt:number){
  const r=this.pivot.rotation
  if(Math.abs(this.vx)+Math.abs(this.vz)+Math.abs(r.x)+Math.abs(r.z)<.001){r.x=r.z=0;return}
  for(let left=Math.min(dt,.1);left>0;left-=.012){
   const t=Math.min(left,.012)
   this.vx-=(170*r.x+6*this.vx)*t;this.vz-=(170*r.z+6*this.vz)*t
   r.x+=this.vx*t;r.z+=this.vz*t
  }
 }
}
