import * as T from 'three'
import {busStops,busLines} from '../../server/shared/buses.mjs'

// 버스 정류장 (shared/buses.mjs): a glass shelter with a bench facing the road, and a sign on a
// pole with the stop's number, its name and the lines that call there.
export class BusStops{
 constructor(scene:T.Scene){
  const frame=new T.MeshStandardMaterial({color:0x2f3a44,roughness:.5,metalness:.55})
  const roof=new T.MeshStandardMaterial({color:0x3d6fa8,roughness:.45,metalness:.2})
  const glass=new T.MeshStandardMaterial({color:0xbfe2ee,transparent:true,opacity:.28,roughness:.08,depthWrite:false,side:T.DoubleSide})
  const wood=new T.MeshStandardMaterial({color:0xa9774a,roughness:.75})
  for(const stop of busStops){
   const root=new T.Group();root.position.set(stop.x,0,stop.z);root.rotation.y=stop.yaw
   const add=(geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{
    const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=paint!==glass;m.receiveShadow=true;root.add(m);return m
   }
   const box=(w:number,h:number,d:number,x:number,y:number,z:number,paint:T.Material)=>add(new T.BoxGeometry(w,h,d),paint,x,y,z)
   // Four posts, a roof sloping to the back, glass at the back and ends.
   for(const x of [-1.15,1.15])for(const z of [-.5,.5])box(.08,2.35,.08,x,1.175,z,frame)
   const top=box(2.6,.08,1.35,0,2.4,0,roof);top.rotation.x=-.06
   box(2.3,1.7,.03,0,1.25,-.5,glass)
   for(const x of [-1.15,1.15])box(.03,1.7,.95,x,1.25,0,glass)
   // The bench along the back.
   box(2,.07,.42,0,.46,-.28,wood);box(.06,.44,.36,-.85,.22,-.28,frame);box(.06,.44,.36,.85,.22,-.28,frame)
   // The sign on its pole at the road end.
   box(.07,2.7,.07,1.55,1.35,.55,frame)
   const lines=busLines.filter(l=>l.stops.includes(stop.number))
   const canvas=document.createElement('canvas');canvas.width=256;canvas.height=200
   const g=canvas.getContext('2d')!
   g.fillStyle='#1f4f8a';g.fillRect(0,0,256,200)
   g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle'
   g.font='900 34px sans-serif';g.fillText(`🚌 ${stop.number}번 정류장`,128,38)
   g.font='bold 30px sans-serif';g.fillText(stop.name,128,92)
   lines.forEach((l,i)=>{
    const w=92,x=128-(lines.length*w+(lines.length-1)*10)/2+i*(w+10)
    g.fillStyle=l.color;g.fillRect(x,128,w,48);g.fillStyle='#ffffff';g.font='900 28px sans-serif';g.fillText(`${l.number}번`,x+w/2,153)
   })
   const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
   for(const side of [1,-1]){
    const sign=new T.Mesh(new T.PlaneGeometry(.78,.61),new T.MeshStandardMaterial({map:texture,roughness:.7}))
    sign.position.set(1.55,2.35,.55+side*.04);if(side<0)sign.rotation.y=Math.PI;root.add(sign)
   }
   root.userData.showOnMap=true
   scene.add(root)
  }
 }
}
