import * as T from 'three'
import {carSpawns} from '../../server/shared/cars.mjs'
import {buildAvatar} from '../character/AvatarModel'
import {normalizeAppearance} from '../../server/shared/characters.mjs'
import type {PlayerSnapshot} from '../net/Network'
type Model={root:T.Group;wheels:T.Group[];front:T.Group[];riders:T.Group[];looks:string[];steering:T.Mesh;turn:number}
export class Cars{
 private models:Model[]=[]
 constructor(scene:T.Scene){
  for(const [i,p] of carSpawns.entries()){
   const root=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[]
   const paint=new T.MeshStandardMaterial({color:[0xdc6650,0x438eaa,0xeeb94e][i],metalness:.35,roughness:.3})
   const trim=new T.MeshStandardMaterial({color:0x28333c,roughness:.65})
   const chrome=new T.MeshStandardMaterial({color:0xc2cbd0,metalness:.85,roughness:.2})
   const leather=new T.MeshStandardMaterial({color:0x724b35,roughness:.9})
   const glass=new T.MeshStandardMaterial({color:0xb8e1e9,transparent:true,opacity:.15,depthWrite:false,roughness:.1,side:T.DoubleSide})
   const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=root)=>{
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;parent.add(mesh);return mesh
   }
   const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=root)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
   box(2.24,.25,3.7,0,.45,0,trim)
   box(2.2,.45,1.18,0,.77,1.23);box(2.2,.42,.72,0,.75,-1.47)
   box(2.16,.08,1.15,0,1.03,1.23);box(2.16,.08,.7,0,1,-1.47)
   box(1.95,.09,1.85,0,.55,-.1,trim)
   for(const side of [-1,1]){
    box(.13,.54,1.9,side*1.04,.84,-.12)
    box(.05,.08,1.88,side*1.12,1.1,-.12,chrome)
    box(.04,.035,.32,side*1.13,1.01,-.5,chrome)
    box(.03,.4,.025,side*1.12,.82,-.88,trim)
    for(const z of [-.96,.72])box(.09,.83,.09,side*1.02,1.49,z)
    box(.035,.65,1.55,side*1.04,1.5,-.12,glass)
    box(.12,.09,.3,side*1.2,1.22,.54,trim)
    box(.12,.22,.35,side*1.32,1.31,.55)
    box(.025,.16,.25,side*1.39,1.31,.55,chrome)
    // The car faces +z, so the driver's left is +x: seat 0 (driver) on the left, 1 on the right.
    const seat=side>0?0:1
    box(.8,.16,.85,side*.53,.72,-.18,leather)
    const back=box(.8,.72,.16,side*.53,1.08,-.64,leather);back.rotation.x=-.12
    box(.42,.24,.16,side*.53,1.52,-.71,leather)
    for(const x of [-.22,0,.22])box(.018,.5,.012,side*.53+x,1.1,-.54,trim)
    const rider=new T.Group();rider.position.set(side*.53,.67,-.05);rider.scale.setScalar(.61);root.add(rider);riders[seat]=rider
    for(const z of [-1.13,1.13]){
     const pivot=new T.Group();pivot.position.set(side*1.12,.43,z);root.add(pivot)
     const roll=new T.Group();pivot.add(roll);wheels.push(roll);if(z>0)front.push(pivot)
     const tire=add(new T.CylinderGeometry(.43,.43,.28,24),trim,0,0,0,roll);tire.rotation.z=Math.PI/2
     const hub=add(new T.CylinderGeometry(.27,.27,.3,24),chrome,0,0,0,roll);hub.rotation.z=Math.PI/2
     for(let j=0;j<5;j++){const spoke=box(.32,.035,.44,0,0,0,trim,roll);spoke.rotation.x=j*Math.PI/5}
     for(let j=0;j<16;j++){const a=j*Math.PI/8;const tread=box(.3,.035,.045,0,Math.cos(a)*.423,Math.sin(a)*.423,trim,roll);tread.rotation.x=a}
    }
   }
   // Window openings remain transparent; the roof has a large panoramic glass panel.
   box(2.14,.09,.15,0,1.94,.75);box(2.14,.09,.15,0,1.94,-1)
   for(const x of [-1.02,1.02])box(.12,.09,1.75,x,1.94,-.12)
   box(1.92,.025,1.58,0,1.94,-.12,glass)
   const windshield=box(1.94,.76,.025,0,1.51,.77,glass);windshield.rotation.x=-.12
   box(1.94,.72,.025,0,1.5,-1,glass)
   box(1.95,.21,.28,0,1.06,.56,trim)
   box(.34,.16,.02,.53,1.2,.39,new T.MeshStandardMaterial({color:0x8cd7ba,emissive:0x254f40}))
   box(.23,.16,.025,-.15,1.17,.405,chrome)
   box(.14,.17,.2,0,.84,-.05,trim)
   add(new T.SphereGeometry(.065,12,8),chrome,0,.98,-.05)
   const steering=add(new T.TorusGeometry(.22,.035,8,24),trim,.53,1.2,.27);steering.rotation.x=-.45
   for(const z of [-1.91,1.91])box(2.25,.14,.15,0,.52,z,chrome)
   for(const side of [-1,1]){
    box(.46,.22,.04,side*.73,.85,1.84,new T.MeshStandardMaterial({color:0xffefc4,emissive:0x655631}))
    box(.43,.18,.04,side*.76,.85,-1.84,new T.MeshStandardMaterial({color:0xc93532,emissive:0x50100d}))
   }
   for(let j=-3;j<=3;j++)box(.04,.18,.025,j*.1,.7,1.85,trim)
   box(.5,.13,.025,0,.62,-1.995,chrome)
   root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root);this.models.push({root,wheels,front,riders,looks:['',''],steering,turn:0})
  }
 }
 update(cars:readonly {id:number;x:number;z:number;yaw:number}[],dt:number,local:number,position:T.Vector3,heading:number,players:readonly PlayerSnapshot[]){
  for(const c of cars){
   const model=this.models[c.id];if(!model)continue
   const {root}=model,own=c.id===local,target=own?position:new T.Vector3(c.x,0,c.z)
   const old=root.position.clone(),yaw=own?heading:c.yaw
   if(root.position.distanceTo(target)>8)root.position.copy(target);else root.position.lerp(target,own?1:1-Math.exp(-14*dt))
   root.position.y=0
   const angle=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
   root.rotation.y+=angle*(own?1:1-Math.exp(-14*dt))
   const turned=angle*(own?1:1-Math.exp(-14*dt))
   // Signed distance: negative while backing up, so the wheels roll the right way.
   const distance=(root.position.x-old.x)*Math.sin(root.rotation.y)+(root.position.z-old.z)*Math.cos(root.rotation.y)
   for(const wheel of model.wheels)wheel.rotation.x+=distance/.43
   // Front wheels follow the curve the car drives along (heading change per distance).
   if(Math.abs(distance)>.002)model.turn=T.MathUtils.clamp(turned/distance*2.3,-.45,.45)
   else model.turn=T.MathUtils.damp(model.turn,0,3,dt)
   for(const pivot of model.front)pivot.rotation.y=T.MathUtils.damp(pivot.rotation.y,model.turn,12,dt)
   model.steering.rotation.z=-model.front[0].rotation.y*2
   for(let seat=0;seat<2;seat++){
    const occupant=players.find(p=>p.car===c.id&&p.seat===seat&&p.hp>0),rider=model.riders[seat]
    rider.visible=!!occupant
    if(!occupant)continue
    const appearance=normalizeAppearance(occupant.appearance),key=JSON.stringify(appearance)
    if(model.looks[seat]!==key){
     rider.clear();const body=new T.Group(),face=new T.Group(),arms:[T.Group,T.Group]=[new T.Group(),new T.Group()]
     rider.add(body);buildAvatar(body,face,arms,appearance)
     arms.forEach(arm=>arm.rotation.x=-.7);model.looks[seat]=key
    }
   }
  }
 }
}
