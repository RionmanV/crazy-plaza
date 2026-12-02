import * as T from 'three'
import {carSpawns,vehicles} from '../../server/shared/cars.mjs'
import {buildAvatar} from '../character/AvatarModel'
import {createWearMounts,setWearMeshes} from '../character/ApparelModel'
import {normalizeAppearance} from '../../server/shared/characters.mjs'
import type {PlayerSnapshot} from '../net/Network'
type Model={kind:string;root:T.Group;body:T.Group;wheels:T.Group[];wheelRadius:number;front:T.Group[];riders:T.Group[];looks:string[];steering:T.Object3D
 turn:number;crashes:number;jolt:number;joltSide:number;lean:number}
type CarState={id:number;kind?:string;x:number;z:number;yaw:number;crashes?:number;crash?:number}
export class Cars{
 private models:Model[]=[]
 // onCrash: a vehicle hit something hard (power ~ closing speed; own: the one we drive).
 constructor(private scene:T.Scene,private onCrash:(x:number,z:number,power:number,own:boolean)=>void=()=>{}){
  for(const [i,p] of carSpawns.entries())this.models[i]=this.make(p.kind,p,i)
 }
 // Vehicles beyond the spawned ones (an admin's /summon) are built when they first show up,
 // and rebuilt if a reused slot changes between car and bike.
 private make(kind:string,p:{x:number;z:number;yaw:number},i:number):Model{return kind==='bike'?this.bike(this.scene,p):kind==='retona'?this.retona(this.scene,p):this.car(this.scene,p,i)}
 private car(scene:T.Scene,p:{x:number;z:number;yaw:number},i:number):Model{
  {
   const root=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[]
   const paint=new T.MeshStandardMaterial({color:[0xdc6650,0x438eaa,0xeeb94e,0x5fae6b,0xe58fb6,0xf2f2ee][i%6],metalness:.35,roughness:.3})
   const trim=new T.MeshStandardMaterial({color:0x28333c,roughness:.65})
   const chrome=new T.MeshStandardMaterial({color:0xc2cbd0,metalness:.85,roughness:.2})
   const leather=new T.MeshStandardMaterial({color:0x724b35,roughness:.9})
   const glass=new T.MeshStandardMaterial({color:0xb8e1e9,transparent:true,opacity:.15,depthWrite:false,roughness:.1,side:T.DoubleSide})
   // body: everything that jolts on a crash; the root only moves and turns.
   const body=new T.Group();root.add(body)
   const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
    const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;parent.add(mesh);return mesh
   }
   const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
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
    const rider=new T.Group();rider.position.set(side*.53,.67,-.05);rider.scale.setScalar(.61);body.add(rider);riders[seat]=rider
    for(const z of [-1.13,1.13]){
     const pivot=new T.Group();pivot.position.set(side*1.12,.43,z);body.add(pivot)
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
   root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root);return {kind:'car',root,body,wheels,wheelRadius:.43,front,riders,looks:['',''],steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
  }
 }
 // Retona: a big four-seat off-roader. Open top with a roll bar, chunky tyres under wide
 // fender flares, round lamps behind a bull bar and a spare wheel on the tailgate.
 private retona(scene:T.Scene,p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[];root.add(body)
  const paint=new T.MeshStandardMaterial({color:0x56663a,metalness:.25,roughness:.55})
  const trim=new T.MeshStandardMaterial({color:0x23282b,roughness:.75})
  const chrome=new T.MeshStandardMaterial({color:0xc2cbd0,metalness:.85,roughness:.2})
  const leather=new T.MeshStandardMaterial({color:0x5a3d2b,roughness:.9})
  const glass=new T.MeshStandardMaterial({color:0xb8e1e9,transparent:true,opacity:.18,depthWrite:false,roughness:.1,side:T.DoubleSide})
  const lamp=new T.MeshStandardMaterial({color:0xffefc4,emissive:0x8a7440})
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
   const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  // Chassis, hood, tub with floor and tailgate.
  box(2.36,.3,4.5,0,.66,0,trim)
  box(2.34,.56,1.5,0,1.08,1.45)
  box(2.2,.06,1.3,0,1.38,1.4,trim)
  box(2.2,.1,2.95,0,.86,-.72,trim)
  for(const side of [-1,1])box(.12,.62,2.95,side*1.13,1.12,-.72)
  box(2.34,.62,.12,0,1.12,-2.2)
  // Grille with slats, round headlights, bull bar.
  box(1.5,.46,.06,0,1.06,2.21,trim)
  for(let j=-3;j<=3;j++)box(.05,.38,.04,j*.2,1.06,2.25,chrome)
  for(const side of [-1,1]){
   const light=add(new T.CylinderGeometry(.17,.17,.08,16),lamp,side*.88,1.12,2.22);light.rotation.x=Math.PI/2
   box(.3,.14,.04,side*.9,1.0,-2.27,new T.MeshStandardMaterial({color:0xc93532,emissive:0x50100d}))
   box(.07,.5,.07,side*.75,.95,2.42,chrome)
  }
  box(1.9,.08,.08,0,.82,2.45,chrome);box(1.9,.08,.08,0,1.16,2.45,chrome)
  box(2.4,.16,.2,0,.62,2.3,trim);box(2.4,.16,.2,0,.62,-2.3,trim)
  // Windscreen (folding frame), dashboard, steering wheel.
  for(const side of [-1,1])box(.07,.75,.07,side*1.08,1.78,.72,trim)
  box(2.22,.07,.07,0,2.15,.72,trim)
  box(2.12,.66,.025,0,1.79,.72,glass)
  box(2.16,.26,.32,0,1.48,.58,trim)
  const steering=add(new T.TorusGeometry(.22,.035,8,24),trim,.6,1.62,.38);steering.rotation.x=-.5
  // Roll bar over the back seats, joined to the windscreen by side rails.
  for(const side of [-1,1]){
   box(.09,1.1,.09,side*1.08,1.9,-1.35,trim)
   const rail=box(.07,.07,2.1,side*1.08,2.3,-.32,trim);rail.rotation.x=.08
   box(.18,.06,1.6,side*1.34,.6,-.1,chrome)
  }
  box(2.25,.09,.09,0,2.45,-1.35,trim)
  // Seats: two in front, two behind (raised a little).
  for(const [x,z] of vehicles.retona.seatsAt){
   box(.8,.16,.72,x,1.02,z-.12,leather)
   const back=box(.8,.62,.14,x,1.33,z-.52,leather);back.rotation.x=-.12
  }
  // Spare wheel on the tailgate.
  const spare=add(new T.CylinderGeometry(.46,.46,.26,20),trim,0,1.25,-2.4);spare.rotation.x=Math.PI/2
  const spareHub=add(new T.CylinderGeometry(.24,.24,.28,16),chrome,0,1.25,-2.4);spareHub.rotation.x=Math.PI/2
  // Wheels under wide flares.
  for(const side of [-1,1])for(const z of [-1.5,1.45]){
   box(.34,.12,1.25,side*1.2,1.32,z,trim)
   const pivot=new T.Group();pivot.position.set(side*1.2,.52,z);body.add(pivot)
   const roll=new T.Group();pivot.add(roll);wheels.push(roll);if(z>0)front.push(pivot)
   const tire=add(new T.CylinderGeometry(.52,.52,.42,24),trim,0,0,0,roll);tire.rotation.z=Math.PI/2
   const hub=add(new T.CylinderGeometry(.26,.26,.44,16),chrome,0,0,0,roll);hub.rotation.z=Math.PI/2
   for(let j=0;j<18;j++){const a=j*Math.PI/9;const lug=box(.44,.07,.09,0,Math.cos(a)*.52,Math.sin(a)*.52,trim,roll);lug.rotation.x=a}
  }
  vehicles.retona.seatsAt.forEach(([x,z],seat)=>{
   const rider=new T.Group();rider.position.set(x,.97,z);rider.scale.setScalar(.61);body.add(rider);riders[seat]=rider
  })
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root)
  return {kind:'retona',root,body,wheels,wheelRadius:.52,front,riders,looks:['','','',''],steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }
 // A one-seat motorbike: two wheels, a fuel tank, a saddle and handlebars on the turning fork.
 private bike(scene:T.Scene,p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[];root.add(body)
  const paint=new T.MeshStandardMaterial({color:0x7a5fd0,metalness:.35,roughness:.3})
  const trim=new T.MeshStandardMaterial({color:0x28333c,roughness:.65})
  const chrome=new T.MeshStandardMaterial({color:0xc2cbd0,metalness:.85,roughness:.2})
  const leather=new T.MeshStandardMaterial({color:0x3b2a22,roughness:.9})
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
   const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  const wheel=(parent:T.Object3D,z:number)=>{
   const holder=new T.Group();holder.position.set(0,.37,z);parent.add(holder)
   const roll=new T.Group();holder.add(roll);wheels.push(roll)
   const tire=add(new T.TorusGeometry(.3,.085,10,24),trim,0,0,0,roll);tire.rotation.y=Math.PI/2
   const hub=add(new T.CylinderGeometry(.1,.1,.16,12),chrome,0,0,0,roll);hub.rotation.z=Math.PI/2
   for(let j=0;j<3;j++){const spoke=box(.03,.5,.03,0,0,0,chrome,roll);spoke.rotation.x=j*Math.PI/3}
  }
  wheel(body,-.62)
  // Front fork: turns with the steering.
  const fork=new T.Group();fork.position.set(0,0,.62);fork.rotation.x=0;body.add(fork);front.push(fork)
  wheel(fork,0)
  for(const side of [-1,1]){const leg=box(.05,.62,.05,side*.12,.66,-.06,chrome,fork);leg.rotation.x=-.25}
  box(.7,.05,.05,0,1.0,-.18,trim,fork)
  for(const side of [-1,1])box(.12,.07,.07,side*.36,1.0,-.18,leather,fork)
  box(.16,.14,.08,0,.86,.02,new T.MeshStandardMaterial({color:0xffefc4,emissive:0x655631}),fork)
  // Frame, engine, tank, saddle, exhaust, tail light.
  const frame=box(.12,.1,1.1,0,.6,0,trim);frame.rotation.x=-.12
  box(.3,.3,.42,0,.48,.04,chrome)
  const tank=box(.38,.24,.52,0,.86,.22);tank.rotation.x=-.18
  box(.34,.1,.62,0,.82,-.36,leather)
  box(.32,.16,.3,0,.74,-.66)
  box(.12,.06,.03,0,.76,-.82,new T.MeshStandardMaterial({color:0xc93532,emissive:0x50100d}))
  const pipe=add(new T.CylinderGeometry(.05,.06,.75,10),chrome,-.2,.38,-.42);pipe.rotation.x=Math.PI/2
  // Rider sits on the saddle bent forward over the tank, hands on the bars.
  const rider=new T.Group();rider.position.set(0,.6,-.42);rider.rotation.x=.55;rider.scale.setScalar(.61);body.add(rider)
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root)
  return {kind:'bike',root,body,wheels,wheelRadius:.38,front,riders:[rider],looks:[''],steering:new T.Object3D(),turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }
 labelPosition(car:number,seat:number,position:T.Vector3){
  const rider=this.models[car]?.riders[seat]
  if(!rider)return false
  position.set(0,2.3,0);rider.localToWorld(position)
  return true
 }
 update(cars:readonly CarState[],dt:number,local:number,position:T.Vector3,heading:number,players:readonly PlayerSnapshot[]){
  for(const c of cars){
   if(c.id<0||c.id>63)continue
   let model=this.models[c.id]
   if(!model||model.kind!==(c.kind??'car')){
    if(model)this.scene.remove(model.root)
    model=this.models[c.id]=this.make(c.kind??'car',c,c.id)
   }
   const {root}=model,own=c.id===local,target=own?position:new T.Vector3(c.x,0,c.z)
   const old=root.position.clone(),yaw=own?heading:c.yaw
   if(root.position.distanceTo(target)>8)root.position.copy(target);else root.position.lerp(target,own?1:1-Math.exp(-14*dt))
   root.position.y=0
   const angle=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
   root.rotation.y+=angle*(own?1:1-Math.exp(-14*dt))
   const turned=angle*(own?1:1-Math.exp(-14*dt))
   // Signed distance: negative while backing up, so the wheels roll the right way.
   const distance=(root.position.x-old.x)*Math.sin(root.rotation.y)+(root.position.z-old.z)*Math.cos(root.rotation.y)
   for(const wheel of model.wheels)wheel.rotation.x+=distance/model.wheelRadius
   // Front wheels follow the curve the car drives along (heading change per distance).
   if(Math.abs(distance)>.002)model.turn=T.MathUtils.clamp(turned/distance*2.3,-.45,.45)
   else model.turn=T.MathUtils.damp(model.turn,0,3,dt)
   for(const pivot of model.front)pivot.rotation.y=T.MathUtils.damp(pivot.rotation.y,model.turn,12,dt)
   model.steering.rotation.z=-model.front[0].rotation.y*2
   // Crash: the body lurches (nose dips, rocks sideways) and settles back quickly.
   if(c.crashes!==undefined&&c.crashes!==model.crashes){
    // The first count we see is only remembered, so joining late does not boing.
    // The first count we see is only remembered, so joining late makes no noise.
    if(model.crashes>=0){
     const power=c.crash??10
     model.jolt=Math.min(1,.25+power/20);model.joltSide=model.crashes%2?1:-1
     this.onCrash(c.x,c.z,power,own)
    }
    model.crashes=c.crashes
   }
   model.jolt=Math.max(0,model.jolt-dt*3.2)
   // One lurch and back, not a rattle.
   const shake=Math.sin(model.jolt*Math.PI)*model.jolt
   model.body.rotation.x=shake*.09
   model.body.position.y=Math.abs(shake)*.06
   // A bike leans into its turns.
   if(model.kind!=='bike')model.body.rotation.z=shake*.05*model.joltSide
   else{
    const speed=Math.abs(distance)/Math.max(dt,.001)
    model.lean=T.MathUtils.damp(model.lean,T.MathUtils.clamp(-model.turn*speed*.09,-.5,.5),8,dt)
    model.body.rotation.z=model.lean+shake*.1*model.joltSide
   }
   for(let seat=0;seat<model.riders.length;seat++){
    const occupant=players.find(p=>p.car===c.id&&p.seat===seat&&p.hp>0),rider=model.riders[seat]
    rider.visible=!!occupant
    if(!occupant)continue
    const appearance=normalizeAppearance(occupant.appearance),key=JSON.stringify([appearance,occupant.clothing])
    if(model.looks[seat]!==key){
     rider.clear();const body=new T.Group(),face=new T.Group(),arms:[T.Group,T.Group]=[new T.Group(),new T.Group()]
     const wear=createWearMounts()
     rider.add(body);buildAvatar(body,face,arms,appearance,wear);setWearMeshes(wear,occupant.clothing)
     arms.forEach(arm=>arm.rotation.x=model.kind==='bike'?-1.25:seat<2?-.7:-.25);model.looks[seat]=key
    }
   }
  }
 }
}
