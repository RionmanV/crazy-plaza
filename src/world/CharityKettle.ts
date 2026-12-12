import * as T from 'three'
import {kettle} from '../../server/shared/charity.mjs'

// 구세군 자선냄비 (shared/charity.mjs): a red pot hanging from a black tripod, with a small sign
// on the front. E next to it shows my gifts and everyone's.
export class CharityKettle{
 readonly root=new T.Group()
 constructor(scene:T.Scene){
  this.root.position.set(kettle.x,0,kettle.z)
  this.root.userData.showOnMap=true
  const iron=new T.MeshStandardMaterial({color:0x222125,roughness:.45,metalness:.6})
  const red=new T.MeshStandardMaterial({color:0xc81e2a,roughness:.42,metalness:.25})
  const gold=new T.MeshStandardMaterial({color:0xe5b84d,roughness:.3,metalness:.8})
  const add=(geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;this.root.add(m);return m}
  // Three legs leaning in to a cap at the top.
  const top=kettle.top+.05,spread=.42,leg=Math.hypot(top,spread)
  for(let i=0;i<3;i++){
   const a=i/3*Math.PI*2+Math.PI/6,x=Math.sin(a)*spread,z=Math.cos(a)*spread
   const m=add(new T.CylinderGeometry(.018,.022,leg,6),iron,x/2,top/2,z/2)
   m.lookAt(this.root.position.x,top+this.root.position.y,this.root.position.z)
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-x,top,-z).normalize())
  }
  add(new T.SphereGeometry(.04,10,8),iron,0,top,0)
  add(new T.CylinderGeometry(.006,.006,.3,4),iron,0,top-.15,0)
  // The pot: a round red kettle with a rim, a lid with a slot, and a handle.
  const pot=new T.LatheGeometry([[.0,-.2],[.16,-.2],[.23,-.12],[.25,0],[.23,.11],[.2,.14]].map(([r,y])=>new T.Vector2(r,y)),28)
  const potY=top-.48
  add(pot,red,0,potY,0)
  add(new T.TorusGeometry(.205,.018,8,28),gold,0,potY+.14,0).rotation.x=Math.PI/2
  add(new T.CylinderGeometry(.2,.2,.02,28),red,0,potY+.145,0)
  add(new T.BoxGeometry(.12,.025,.025),iron,0,potY+.16,0)
  const handle=add(new T.TorusGeometry(.2,.012,6,24,Math.PI),iron,0,potY+.14,0);handle.scale.y=.85
  // The sign on the front.
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96
  const g=canvas.getContext('2d')!
  g.fillStyle='#fff7e8';g.fillRect(0,0,256,96);g.strokeStyle='#c81e2a';g.lineWidth=8;g.strokeRect(4,4,248,88)
  g.fillStyle='#c81e2a';g.font='bold 44px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('자선냄비',128,50)
  const sign=new T.Mesh(new T.PlaneGeometry(.3,.11),new T.MeshStandardMaterial({map:new T.CanvasTexture(canvas),roughness:.8}))
  sign.position.set(0,potY,.252);this.root.add(sign)
  scene.add(this.root)
 }
}
