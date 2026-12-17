import * as T from 'three'
import {doors,firstMansionDoor} from '../../server/shared/world.mjs'
import {doorTop} from '../../server/shared/buildings.mjs'
import {villaDoors} from '../../server/shared/villas.mjs'
import {apartmentDoors} from '../../server/shared/apartments.mjs'
import {estates,mansion} from '../../server/shared/mansion.mjs'
import {observatory,observatoryRing} from '../../server/shared/observatory.mjs'
import {halls,hallPoint,hallDoorHalf,hallWall} from '../../server/shared/realty.mjs'
import {shops,shopPoint,shopDoorHalf,shopWall} from '../../server/shared/shops.mjs'
import {dealerShop,dealerFront} from '../../server/shared/dealer.mjs'

// 실외 출입구만 포함한다. 실내 방문, 비밀문, 엘리베이터는 밖에서 표시하지 않는다.
function entrance(x:number,z:number,half:number,height:number,yaw=0){
 return {x,z,half,height,yaw,nx:Math.sin(yaw),nz:Math.cos(yaw)}
}
const lobby=observatoryRing(observatory.lobby)[0]
const entrances=[
 ...doors.slice(0,firstMansionDoor).map(d=>entrance(d.x,d.z,d.half,d.building===undefined?2.1:doorTop,d.yaw)),
 ...villaDoors.filter(d=>d.bottom===0).map(d=>entrance(d.x,d.z,d.half,d.top,d.yaw)),
 ...apartmentDoors.filter(d=>d.room==='entrance').map(d=>entrance(d.x,d.z,d.half,d.top,d.yaw)),
 ...estates.map(e=>entrance(e.x,e.z+mansion.d,2.15,3.2)),
 entrance(observatory.x+lobby.x,observatory.z+lobby.z,lobby.length/2,3),
 ...halls.map(h=>entrance(...hallPoint(h,0,h.d-hallWall/2),hallDoorHalf,2.7,h.yaw)),
 ...shops.map(s=>entrance(...shopPoint(s,0,shopWall/2-(s.d??s.r!)),shopDoorHalf,2.45)),
 entrance(dealerShop.x,dealerFront,dealerShop.doorHalf,3.2)
]

// 문짝이 열려도 통과할 위치를 보여 주도록 문틀에 고정한다.
function doorway(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const ctx=canvas.getContext('2d')!
 const fill=ctx.createLinearGradient(0,0,0,256)
 fill.addColorStop(0,'rgba(255,244,183,.34)')
 fill.addColorStop(.55,'rgba(255,246,204,.12)')
 fill.addColorStop(1,'rgba(255,212,114,.48)')
 ctx.fillStyle=fill;ctx.fillRect(9,9,238,238)
 ctx.lineJoin='round'
 ctx.strokeStyle='rgba(71,48,29,.7)';ctx.lineWidth=15;ctx.strokeRect(9,9,238,238)
 ctx.strokeStyle='#fff3bd';ctx.lineWidth=8;ctx.strokeRect(9,9,238,238)
 ctx.fillStyle='#fff8db';ctx.fillRect(9,235,238,12)
 // 윗선이 캐릭터를 가리지 않도록 문턱 쪽으로 갈수록 진하게 표시한다.
 const fade=ctx.createLinearGradient(0,0,0,256)
 fade.addColorStop(0,'rgba(0,0,0,.24)')
 fade.addColorStop(.68,'black')
 ctx.globalCompositeOperation='destination-in'
 ctx.fillStyle=fade;ctx.fillRect(0,0,256,256)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false,
  side:T.DoubleSide,toneMapped:false,fog:false})
 material.forceSinglePass=true
 const mesh=new T.Mesh(new T.PlaneGeometry(),material)
 mesh.visible=false;mesh.renderOrder=902
 return mesh
}

export class EntranceHint{
 readonly mesh=doorway()
 update(x:number,y:number,z:number,camera:T.Vector3,enabled:boolean){
  const mesh=this.mesh
  mesh.visible=false
  if(!enabled||y<-.6||y>2.5)return
  const horizontal=Math.hypot(camera.x,camera.z)
  if(horizontal<.01)return
  let best=0
  for(const d of entrances){
   const dx=x-d.x,dz=z-d.z
   if(Math.abs(dx)>6+d.half||Math.abs(dz)>6+d.half)continue
   const facing=-(camera.x*d.nx+camera.z*d.nz)/horizontal
   const outside=dx*d.nx+dz*d.nz
   if(facing<=0||outside<-.15)continue
   const side=Math.max(0,Math.abs(dx*d.nz-dz*d.nx)-d.half)
   const distance=Math.hypot(side,outside)
   const strength=(1-T.MathUtils.smoothstep(distance,2,6))*T.MathUtils.smoothstep(facing,0,.35)
    *T.MathUtils.smoothstep(outside,-.15,.25)
   if(strength<=best)continue
   best=strength
   mesh.position.set(d.x,d.height/2,d.z)
   mesh.scale.set(2*d.half,d.height,1)
   mesh.rotation.y=d.yaw
  }
  mesh.visible=best>0
  mesh.material.opacity=.85*best
 }
}
