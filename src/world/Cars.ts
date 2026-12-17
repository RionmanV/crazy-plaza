import {duckScale} from '../../server/shared/world.mjs'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {waterDepth} from '../../server/shared/world.mjs'
import {carSpawns,vehicles,isAquatic,aquaticY,busInside,camperInside,camperLightSwitch,camperRestSeat,camperBedSeat,hasCabin,cabinFloor,busDoorOutside,busStandFrom,velocityOf,type RideMotion} from '../../server/shared/cars.mjs'
import {carGround} from '../../server/shared/mansion.mjs'
import {onBridge} from '../../server/shared/terrain.mjs'
import {buildAvatar,coatMaterial,poseDrivingArm,type WearMounts} from '../character/AvatarModel'
import {animateFashion} from '../character/FashionModels'
import {buildPedalVehicle,pedalLegs,posePedalVehicle,type PedalRig} from './PedalVehicles'
import {createWearMounts,setWearMeshes} from '../character/ApparelModel'
import {characters,normalizeAppearance} from '../../server/shared/characters.mjs'
import type {PlayerSnapshot} from '../net/Network'
import {BotModel} from '../character/NpcModels'
import {Player} from '../character/Player'
import {box as detailBox,cylinder as detailCylinder,textured} from '../core/shapes'
import {sign} from '../core/textures'
// The bus's window band and roof see-through while we are aboard and it stands still.
// Measured once from the model at rest: each wheel's spot under the body and its tread width.
// The roof sign's lettering (one canvas for every taxi).
let taxiText:T.CanvasTexture|null=null
const taxiRoofY=2.02
function taxiLabel(){
 if(taxiText)return taxiText
 const c=document.createElement('canvas');c.width=256;c.height=64
 const g=c.getContext('2d')!;g.fillStyle='#2b2b28';g.font='900 46px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('TAXI 택시',128,34)
 taxiText=new T.CanvasTexture(c);taxiText.colorSpace=T.SRGBColorSpace;return taxiText
}
function paintLineSigns(signs:LineSigns,line:number,color='#2f7de1'){
 const front=signs.front.getContext('2d')!,side=signs.side.getContext('2d')!
 front.fillStyle='#16191c';front.fillRect(0,0,256,40)
 front.fillStyle='#ffb648';front.font='bold 26px sans-serif';front.textAlign='center';front.textBaseline='middle'
 front.fillText(line?`${line}번  노선 버스`:'광장 순환',128,21)
 side.clearRect(0,0,512,48)
 if(line){
  side.fillStyle=color;side.fillRect(0,0,512,48)
  side.fillStyle='#ffffff';side.font='900 36px sans-serif';side.textAlign='center';side.textBaseline='middle'
  side.fillText(`${line}번 버스`,256,26)
 }
 for(const t of signs.textures)t.needsUpdate=true
 signs.shown=line
}
function tireSpots(model:{root:T.Object3D;wheels:T.Object3D[]}){
 const {root}=model,position=root.position.clone(),yaw=root.rotation.y
 root.position.set(0,0,0);root.rotation.y=0;root.updateMatrixWorld(true)
 const box=new T.Box3(),spots=model.wheels.map(wheel=>{
  box.setFromObject(wheel)
  return {x:(box.min.x+box.max.x)/2,z:(box.min.z+box.max.z)/2,width:Math.max(.08,box.max.x-box.min.x)}
 })
 root.position.copy(position);root.rotation.y=yaw;root.updateMatrixWorld(true)
 return spots
}
type CabinShell={materials:{m:T.Material;base:number;clear:boolean}[];casters:T.Mesh[];opacity:number;speed:number;lastX:number;lastZ:number}
type CamperPose={avatar:Player;id:string;seated:boolean;left:number}
// Each driver's steering wheel from the driver's seat, in the driver's own units (the rider's size):
// [up, ahead, tilt]. Low and well out in front of the chest, so the face stays clear of the rim.
const wheelSeats:{[kind:string]:readonly [number,number,number]}={
 car:[.65,.655,-.2],taxi:[.59,.66,-.2],retona:[.64,.66,-.2],cybertruck:[.63,.68,-.35],camper:[.63,.74,-.7],bus:[.63,.73,-.8],
}
const gripAt=new T.Vector3()
// Round rims slide under the paws a little as they turn. The rectangular
// yoke needs the paws fixed to its side bars instead.
function holdWheel(model:Model,rider:T.Group,arms:readonly [T.Group,T.Group]){
 const {grip,steering}=model
 if(!grip)return
 steering.updateWorldMatrix(true,false);rider.updateWorldMatrix(true,false)
 const slide=model.kind==='cybertruck'?0:-steering.rotation.z*.45
 const c=Math.cos(slide),s=Math.sin(slide)
 for(let i=0;i<2;i++){
  const side=i?-1:1,x=side*grip[0],y=grip[1]
  gripAt.set(c*x-s*y,s*x+c*y,0)
  steering.localToWorld(gripAt);rider.worldToLocal(gripAt)
  poseDrivingArm(arms[i],side,gripAt)
 }
}
type Model={kind:string;grip?:readonly [number,number];root:T.Group;body:T.Group;wheels:T.Group[];wheelRadius:number;front:T.Group[];riders:T.Group[];looks:string[];steering:T.Object3D
 turn:number;crashes:number;jolt:number;joltSide:number;lean:number;pedal?:PedalRig;beam?:T.Group;leaves?:T.Group[];open?:number;shell?:CabinShell;camperDoor?:T.Group;cabinLamps?:T.Mesh[];lineSigns?:LineSigns}
// A line bus's number: the destination sign up front and a sign on each side (repainted when the line changes).
type LineSigns={front:HTMLCanvasElement;side:HTMLCanvasElement;textures:T.CanvasTexture[];shown:number}
type CarState={id:number;kind?:string;x:number;z:number;yaw:number;speed?:number;vx?:number;vz?:number;crashes?:number;crash?:number;highBeam?:boolean;cabinLight?:boolean;heldBy?:string|null;line?:number;lineColor?:string;busStop?:{number:number;name:string}|null}&RideMotion
export class Cars{
 private models:Model[]=[]
 private readonly camperGlow=new T.PointLight(0xffd2a1,15,4.6,1.8)
 private readonly camperPoses=new WeakMap<T.Group,CamperPose>()
 private readonly camperRising=new Set<string>()
 private readonly riderArms=new WeakMap<T.Group,readonly [T.Group,T.Group]>()
 private readonly riderWear=new WeakMap<T.Group,WearMounts>()
 isCamperRising(id:string){return this.camperRising.has(id)}
 // 상향등: soft additive light cones from each headlight and a pool of light on the road ahead,
 // fading to nothing at the far end (vertex colours: black adds nothing).
 private readonly cone=(()=>{
  const g=new T.CylinderGeometry(2.2,.14,15,18,6,true),p=g.attributes.position,colors:number[]=[]
  for(let i=0;i<p.count;i++){const f=(p.getY(i)+7.5)/15,k=Math.pow(1-f,1.6)*.55;colors.push(k,k*.95,k*.78)}
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.translate(0,7.5,0);g.rotateX(Math.PI/2);return g
 })()
 private readonly pool=(()=>{
  const g=new T.CircleGeometry(1,28),p=g.attributes.position,colors:number[]=[]
  for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i)),k=Math.max(0,1-r)**1.3*.5;colors.push(k,k*.95,k*.75)}
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.rotateX(-Math.PI/2);return g
 })()
 private readonly glow=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.14,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false})
 private beams(model:Model,on:boolean){
  if(!on&&!model.beam)return
  if(!model.beam){
   const lamps:{[k:string]:[number[],number,number]}={car:[[-.73,.73],.85,1.88],taxi:[[-.7,.7],.86,2.3],retona:[[-.88,.88],1.12,2.26],cybertruck:[[-.9,.9],.99,2.98],bike:[[0],.92,.95],bus:[[-1.1,1.1],.85,4.66],camper:[[-1.05,1.05],.85,4.18]}
   const [xs,y,z]=lamps[model.kind]??lamps.car,beam=new T.Group()
   for(const x of xs){const c=new T.Mesh(this.cone,this.glow);c.position.set(x,y,z);c.rotation.x=.07;c.renderOrder=5;beam.add(c)}
   const pool=new T.Mesh(this.pool,this.glow);pool.position.set(0,.06,z+8);pool.scale.set(xs.length>1?3.4:2.4,1,7);pool.renderOrder=5;beam.add(pool)
   model.body.add(beam);model.beam=beam
  }
  model.beam.visible=on
 }
 // onCrash: a vehicle hit something hard (power ~ closing speed; own: the one we drive).
 constructor(private scene:T.Scene,private onCrash:(x:number,z:number,power:number,own:boolean)=>void=()=>{}){
  this.camperGlow.visible=false;scene.add(this.camperGlow)
  for(const [i,p] of carSpawns.entries())this.models[i]=this.make(p.kind,p,i)
 }
 // Vehicles beyond the spawned ones (an admin's /summon) are built when they first show up,
 // and rebuilt if a reused slot changes between car and bike.
 private make(kind:string,p:{x:number;z:number;yaw:number},i:number):Model{
  const model=this.build(kind,p,i)
  const seat=wheelSeats[model.kind],driver=model.riders[0]
  if(seat&&driver){
   const [up,ahead,tilt]=seat,s=driver.scale.x
   model.steering.position.set(driver.position.x,driver.position.y+up*s,driver.position.z+ahead*s);model.steering.rotation.x=tilt
   const rim=model.steering instanceof T.Mesh&&model.steering.geometry instanceof T.TorusGeometry?model.steering.geometry.parameters.radius:.19
   model.grip=model.kind==='cybertruck'?[.19,.02]:[rim*Math.cos(.32),rim*Math.sin(.32)]
  }
  // Front tyres roll in the rear ones' ruts, so one line per side: the rearmost wheel's.
  if(model.wheels.length){
   const lines=new Map<number,{x:number;z:number;width:number}>()
   for(const spot of tireSpots(model)){const key=Math.round(spot.x*10),seen=lines.get(key);if(!seen||spot.z<seen.z)lines.set(key,spot)}
   this.tires.set(model,[...lines.values()])
  }
  return model
 }
 // Where each tyre touches the ground (x: right of centre, z: ahead) and how wide it is.
 private tires=new WeakMap<Model,{x:number;z:number;width:number}[]>()
 tireSpots(car:number){const model=this.models[car];return model?this.tires.get(model):undefined}
 private build(kind:string,p:{x:number;z:number;yaw:number},i:number):Model{
  if(kind==='boat'||kind==='tube'||kind==='dolphin'||kind==='raft')return this.aquatic(kind,p,i)
  if(kind==='bicycle'||kind==='scooter'){
   const pedal=buildPedalVehicle(this.scene,kind,p)
   return {...pedal,pedal,looks:[''],turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
  }
  return kind==='camper'?this.camper(p):kind==='bus'?this.bus(this.scene,p):kind==='bike'?this.bike(this.scene,p):kind==='retona'?this.retona(this.scene,p):kind==='cybertruck'?this.cybertruck(this.scene,p):kind==='taxi'?this.taxi(this.scene,p):this.car(this.scene,p,i)
 }
 private aquatic(kind:'boat'|'tube'|'dolphin'|'raft',p:{x:number;z:number;yaw:number},i:number):Model{
  const root=new T.Group(),body=new T.Group(),steering=new T.Group(),front=new T.Group()
  root.add(body);body.add(steering,front)
  const model=(geometry:T.BufferGeometry,color:number,x=0,y=0,z=0)=>{
   const part=new T.Mesh(geometry,coatMaterial(color));part.position.set(x,y,z);part.castShadow=true;part.receiveShadow=true
   body.add(part);return part
  }
  if(kind==='tube'){
   const paint=[0xe88b63,0x50b7b5,0xe8bc60,0x738fd1][i%4]
   for(let j=0;j<8;j++){
    const lobe=model(new T.TorusGeometry(.53,.155,12,12,Math.PI/4+.007),j%2?0xffefd5:paint,0,.12,0)
    lobe.rotation.set(-Math.PI/2,0,j*Math.PI/4)
   }
   for(const x of [-.55,.55])model(new T.CapsuleGeometry(.043,.19,4,8),0x34575d,x,.255,.03).rotation.x=Math.PI/2
  }else if(kind==='raft'){
   // 2인용 고무보트: a fat inflated ring stretched long, a soft floor, a rope round the top
   // and a handle either side for each rider.
   const paint=[0xf2a33a,0xe8604f,0x4fa3d8][i%3]
   const ring=model(new T.TorusGeometry(.6,.22,12,28),paint,0,.2,0);ring.rotation.x=-Math.PI/2;ring.scale.set(1,1.75,1)
   const floor=model(new T.CircleGeometry(.62,24),0x3d4a56,0,.04,0);floor.rotation.x=-Math.PI/2;floor.scale.set(1,1.7,1)
   for(let j=0;j<10;j++){
    const a=j/10*Math.PI*2
    model(new T.SphereGeometry(.045,8,6),0xfff3dc,Math.cos(a)*.82,.43,Math.sin(a)*.82*1.6)
   }
   for(const z of [.45,-.5])for(const x of [-.66,.66])model(new T.CapsuleGeometry(.04,.16,4,8),0x2c3a44,x,.44,z).rotation.x=Math.PI/2
  }else if(kind==='dolphin'){
   const blue=0x50a9db,pale=0xc5ebf6,fin=0x357eac
   const sphere=new T.SphereGeometry(1,22,16)
   const oval=(color:number,x:number,y:number,z:number,w:number,h:number,l:number)=>{
    const mesh=model(sphere,color,x,y,z);mesh.scale.set(w,h,l);return mesh
   }
   oval(blue,0,.13,-.06,.55,.32,1.05)
   oval(pale,0,.02,.1,.44,.25,.88)
   oval(blue,0,.29,.65,.45,.35,.58)
   oval(blue,0,.19,1.06,.29,.145,.43)
   oval(pale,0,.115,1.08,.24,.074,.35)
   oval(blue,0,.09,-.92,.29,.18,.49)
   const dorsal=new T.Shape()
   dorsal.moveTo(-.20,0);dorsal.quadraticCurveTo(-.14,.21,-.38,.41);dorsal.quadraticCurveTo(.03,.43,.22,0);dorsal.closePath()
   const sail=model(new T.ExtrudeGeometry(dorsal,{depth:.09,bevelThickness:.035,bevelSize:.04,bevelSegments:3,steps:1}),fin,.045,.37,.25)
   sail.rotation.y=-Math.PI/2
   for(const side of [-1,1]){
    oval(fin,side*.49,.075,.19,.35,.083,.15).rotation.y=side*.52
    oval(fin,side*.235,.095,-1.30,.34,.078,.19).rotation.y=side*.37
    oval(0x184459,side*.397,.335,.79,.052,.071,.077)
    oval(0xffffff,side*.433,.36,.813,.025,.027,.028)
    model(new T.CapsuleGeometry(.047,.15,5,10),0x367495,side*.26,.42,.02).rotation.x=Math.PI/2
   }
  }else{
   const outline=(w:number,l:number)=>new T.Shape([[-w,-l*.84],[w,-l*.84],[w,l*.37],[w*.52,l*.87],[0,l],[-w*.52,l*.87],[-w,l*.37]].map(([x,z])=>new T.Vector2(x,-z)))
   const hull=model(new T.ExtrudeGeometry(outline(.79,1.53),{depth:.21,bevelEnabled:true,bevelThickness:.09,bevelSize:.10,bevelSegments:2}),0x4a90ad,0,-.15,0)
   hull.rotation.x=-Math.PI/2
   // The deck floats just above the hull's top (on it exactly, the two flicker).
   model(new T.ShapeGeometry(outline(.73,1.44)).rotateX(-Math.PI/2),0xffe7b0,0,.165,0)
   for(const x of [-.73,.73])model(new T.CapsuleGeometry(.088,1.78,5,10),0xf4ecd1,x,.245,-.15).rotation.x=Math.PI/2
   for(const mark of [-.68,.52])model(new T.BoxGeometry(1.25,.15,.38),0x9b7552,0,.245,mark)
   model(new T.BoxGeometry(.44,.25,.26),0x384a55,0,.13,-1.37)
  }
  // Tubes are ridden at the duck's own size (as it walks), not shrunk like a car's driver.
  // 돌고래 튜브: the rider sits astride its back, leaning forward and hugging it round the neck.
  const riders=vehicles[kind].seatsAt.map(([x,z])=>{
   const group=new T.Group();group.scale.setScalar(kind==='boat'?.64:duckScale);body.add(group)
   if(kind==='dolphin'){group.position.set(x,.3,z-.12);group.rotation.x=.5}
   else group.position.set(x,kind==='boat'?.29:kind==='raft'?.1:.04,z)
   return group
  })
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;this.scene.add(root)
  return {kind,root,body,wheels:[],wheelRadius:1,front:[front],riders,looks:[],steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }
 // taxi: painted yellow, with a lit 'TAXI' sign on the roof and a checker band down each side.
 private car(scene:T.Scene,p:{x:number;z:number;yaw:number},i:number,taxi=false):Model{
  {
   const root=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[]
   const paint=new T.MeshStandardMaterial({color:taxi?0xf5c518:[0xdc6650,0x438eaa,0xeeb94e,0x5fae6b,0xe58fb6,0xf2f2ee][i%6],metalness:.35,roughness:.3})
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
   box(.26,.11,.02,.13,1.14,.402,new T.MeshStandardMaterial({color:0x8cd7ba,emissive:0x254f40}))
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
   if(taxi){
    const sign=box(.9,.26,.36,0,2.12,-.12,new T.MeshStandardMaterial({color:0xfff6c8,emissive:0xf5c518,emissiveIntensity:.7}))
    box(.94,.05,.4,0,1.99,-.12,trim)
    const label=new T.Mesh(new T.PlaneGeometry(.78,.2),new T.MeshBasicMaterial({map:taxiLabel(),transparent:true}))
    for(const side of [-1,1]){const l=label.clone();l.position.set(0,0,side*.185);l.rotation.y=side>0?0:Math.PI;sign.add(l)}
    for(const side of [-1,1])for(let j=0;j<8;j++)box(.02,.07,.16,side*1.135,.68,-.92+j*.24,j%2?trim:new T.MeshStandardMaterial({color:0xf8f5ea}))
   }
   root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root);return {kind:taxi?'taxi':'car',root,body,wheels,wheelRadius:.43,front,riders,looks:['',''],steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
  }
 }
 // Retona: a big four-seat off-roader. Open top with a roll bar, chunky tyres under wide
 // fender flares, round lamps behind a bull bar and a spare wheel on the tailgate.
 // 택시: a four-door sedan (a long bonnet and boot, a cabin with six windows) in taxi yellow, a lit
 // 'TAXI 택시' sign on the roof and a checker band along the doors. Four seats: the robot driver at
 // the front left, the passenger beside him and two at the back (shared/cars.mjs vehicles.taxi).
 private taxi(scene:T.Scene,p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[]
  root.add(body)
  const paint=new T.MeshStandardMaterial({color:0xf2ae17,metalness:.3,roughness:.33})
  const trim=new T.MeshStandardMaterial({color:0x26292c,roughness:.65})
  const chrome=new T.MeshStandardMaterial({color:0xc2cbd0,metalness:.85,roughness:.2})
  const seatSkin=new T.MeshStandardMaterial({color:0x3b3f44,roughness:.85})
  const white=new T.MeshStandardMaterial({color:0xf8f5ea,roughness:.5})
  const glass=new T.MeshStandardMaterial({color:0x9fc9d6,transparent:true,opacity:.22,depthWrite:false,roughness:.1,side:T.DoubleSide})
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
   const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  // Underside, the body's lower half (bonnet to boot), the bonnet and boot lids.
  box(2.1,.22,4.3,0,.42,0,trim)
  const panel=(w:number,h:number,d:number,y:number,z:number,r:number)=>add(new RoundedBoxGeometry(w,h,d,1,r),paint,0,y,z)
  panel(2.2,.5,1.12,.78,1.69,.115);panel(2.2,.5,.72,.78,-1.89,.105)
  for(const side of [-1,1])box(.15,.48,2.72,side*1.02,.78,-.17)
  panel(2.12,.08,1.3,1.06,1.55,.038);panel(2.12,.08,.95,1.06,-1.75,.038)
  // The cabin: floor, pillars, roof; glass all round.
  box(1.96,.06,2.5,0,.56,-.2,trim)
  // Share sill and roof edges so the glazing and pillars meet even in side view.
  const sill=1.035,top=taxiRoofY,mid=(sill+top)/2,rise=top-sill
  const pane=new T.BufferGeometry()
  pane.setAttribute('position',new T.Float32BufferAttribute([
   0,sill,-1.64, 0,sill,1.15, 0,top,.78, 0,top,-1.32
  ],3))
  pane.setIndex([0,1,2,0,2,3]);pane.computeVertexNormals()
  for(const [bottom,upper] of [[1.15,.78],[-1.64,-1.32]]){
   const length=Math.hypot(rise,upper-bottom),angle=Math.atan2(upper-bottom,rise),z=(bottom+upper)/2
   box(2.04,length,.024,0,mid,z,glass).rotation.x=angle
   for(const side of [-1,1])box(.1,length+.04,.105,side*1.02,mid,z).rotation.x=angle
  }
  for(const side of [-1,1]){
   add(pane,glass,side*1.025,0,0)
   box(.095,rise,.092,side*1.025,mid,-.32,trim)
   box(.068,.048,2.82,side*1.045,sill,-.245,chrome)
   box(.08,.055,2.14,side*1.02,top-.035,-.27,trim)
   // Door seams, handles and a checker band down each side.
   box(.02,.46,.02,side*1.105,.78,-.32,trim);box(.02,.46,.02,side*1.105,.78,.95,trim);box(.02,.46,.02,side*1.105,.78,-1.42,trim)
   for(const z of [.55,-.75])box(.03,.04,.18,side*1.115,.92,z,chrome)
   box(.03,.055,2.53,side*1.108,.53,-.22,trim)
   for(let j=0;j<12;j++){box(.02,.07,.2,side*1.112,.7,-1.3+j*.22,j%2?trim:white);box(.02,.07,.2,side*1.112,.63,-1.3+j*.22,j%2?white:trim)}
   const mirror=box(.15,.11,.24,side*1.18,1.18,.9,trim);mirror.rotation.y=side*.17
   box(.14,.074,.021,side*1.18,1.18,.775,chrome)
  }
  panel(2.16,.105,2.23,top+.035,-.27,.052)
  // Seats: two rows of two, a steering wheel and a meter on the dash.
  const rows=[[.25,0],[-.85,2]] as const
  for(const [z,first] of rows)for(const side of [1,-1]){
   const x=side*.5
   box(.78,.14,.7,x,.7,z-.1,seatSkin)
   const back=box(.78,.66,.14,x,1.04,z-.5,seatSkin);back.rotation.x=-.12
   box(.36,.2,.12,x,1.44,z-.56,seatSkin)
   const rider=new T.Group();rider.position.set(x,.65,z);rider.scale.setScalar(.565);body.add(rider);riders[first+(side>0?0:1)]=rider
  }
  box(1.9,.2,.3,0,1.0,.86,trim)
  const steering=add(new T.TorusGeometry(.2,.03,8,22),trim,.5,1.16,.62);steering.rotation.x=-.5
  box(.22,.1,.12,-.1,1.15,.78,new T.MeshStandardMaterial({color:0x101010,emissive:0xff3a20,emissiveIntensity:.8}))
  // Wheels.
  for(const side of [-1,1])for(const z of [-1.45,1.45]){
   const pivot=new T.Group();pivot.position.set(side*1.05,.42,z);body.add(pivot)
   const roll=new T.Group();pivot.add(roll);wheels.push(roll);if(z>0)front.push(pivot)
   const tire=add(new T.CylinderGeometry(.42,.42,.26,22),trim,0,0,0,roll);tire.rotation.z=Math.PI/2
   const hub=add(new T.CylinderGeometry(.25,.25,.28,18),chrome,0,0,0,roll);hub.rotation.z=Math.PI/2
   for(let j=0;j<5;j++){const spoke=box(.3,.035,.4,0,0,0,trim,roll);spoke.rotation.x=j*Math.PI/5}
   box(.12,.1,1.0,side*1.12,.98,z,paint)
  }
  // Lamps, grille, bumpers, number plates.
  for(const side of [-1,1]){
   box(.52,.19,.035,side*.72,.86,2.258,trim)
   box(.43,.144,.042,side*.73,.875,2.278,new T.MeshStandardMaterial({color:0xffefc4,emissive:0x655631}))
   box(.37,.025,.012,side*.73,.94,2.303,white)
   box(.42,.14,.04,side*.74,.88,-2.26,new T.MeshStandardMaterial({color:0xc93532,emissive:0x50100d}))
  }
  box(.88,.19,.036,0,.84,2.26,trim)
  for(const y of [.78,.84,.9])box(.81,.014,.012,0,y,2.282,chrome)
  for(const side of [-1,1]){
   box(.088,.15,.045,side*.976,.86,2.25,new T.MeshStandardMaterial({color:0xff9218}))
   box(.44,.034,.049,side*.7,.96,2.252,chrome)
   box(.15,.05,.045,side*.66,.86,-2.265,white)
  }
  for(const z of [-2.28,2.28]){box(2.22,.19,.12,0,.49,z,trim);box(2.08,.041,.045,0,.555,z+Math.sign(z)*.07,chrome)}
  const plate=new T.Mesh(new T.PlaneGeometry(.39,.105),sign('크레이지  204','#ede9dc','#24272a',256,64))
  plate.position.set(0,.64,2.283);body.add(plate)
  for(const side of [-1,1])box(.5,.12,.026,0,.65,side*2.26,white)
  // Roof sign.
  const roofSign=box(.9,.26,.36,0,top+.21,-.25,new T.MeshStandardMaterial({color:0xfff6c8,emissive:0xf5c518,emissiveIntensity:.7}))
  box(.94,.05,.4,0,top+.08,-.25,trim)
  const label=new T.Mesh(new T.PlaneGeometry(.78,.2),new T.MeshBasicMaterial({map:taxiLabel(),transparent:true}))
  for(const side of [-1,1]){const l=label.clone();l.position.set(0,0,side*.185);l.rotation.y=side>0?0:Math.PI;roofSign.add(l)}
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root)
  return {kind:'taxi',root,body,wheels,wheelRadius:.42,front,riders,looks:['','','',''],steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }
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
  box(2.16,.22,.3,0,1.45,.88,trim)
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
 // 사이버트럭 (a parody, no badges): one wedge of bare brushed steel — a straight nose line up to the
 // peak over the front seats and a straight sail down to the tail — a light bar across the whole
 // nose and the tail, big dark glass, angular black arches and flat aero wheel covers.
 private cybertruck(scene:T.Scene,p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[];root.add(body)
  const steel=new T.MeshStandardMaterial({color:0xc9cdd1,metalness:.3,roughness:.42,flatShading:true})
  const edge=new T.MeshStandardMaterial({color:0x9a9fa4,metalness:.35,roughness:.4})
  const black=new T.MeshStandardMaterial({color:0x1d1f21,roughness:.85})
  const tyre=new T.MeshStandardMaterial({color:0x151617,roughness:.95})
  const cover=new T.MeshStandardMaterial({color:0x3a3d40,metalness:.5,roughness:.45})
  const seatSkin=new T.MeshStandardMaterial({color:0xe8e6e1,roughness:.8})
  const glass=new T.MeshStandardMaterial({color:0x2a3036,transparent:true,opacity:.32,depthWrite:false,roughness:.08,metalness:.2,side:T.DoubleSide})
  const lightBar=new T.MeshStandardMaterial({color:0xffffff,emissive:0xe9f3ff,emissiveIntensity:1.3})
  const tailBar=new T.MeshStandardMaterial({color:0xff3b30,emissive:0xd0120a,emissiveIntensity:1.1})
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
   const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=steel,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  // A side profile [[z, y], …] pushed out to `width` across the car.
  const slab=(points:[number,number][],width:number,m:T.Material,x=0)=>{
   const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(z,y)))
   const g=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false});g.translate(0,0,-width/2);g.rotateY(-Math.PI/2)
   return add(g,m,x,0,0)
  }
  const peak:[number,number]=[.15,2.02],nose:[number,number]=[2.98,1.02],tail:[number,number]=[-2.98,1.34]
  const roofAt=(z:number)=>z>peak[0]?peak[1]+(nose[1]-peak[1])*(z-peak[0])/(nose[0]-peak[0]):peak[1]+(tail[1]-peak[1])*(z-peak[0])/(tail[0]-peak[0])
  // Steel hull up to the belt, the long sloping hood in front of the glass.
  slab([[-2.98,.5],[2.98,.5],[2.98,.84],nose,[1.45,roofAt(1.45)],[1.45,1.32],[-1.25,1.32],[-1.25,roofAt(-1.25)],tail,[-2.98,.5]],2.62,steel)
  // The cabin glass: one big triangle-ish window band, a touch narrower than the hull.
  // (Kept a few centimetres off the steel everywhere: touching faces flicker against each other.)
  slab([[1.41,1.36],[1.41,roofAt(1.41)-.02],[peak[0],peak[1]-.03],[-1.21,roofAt(-1.21)-.02],[-1.21,1.36]],2.36,glass)
  // Pillars and the roof ridge in steel, so the wedge reads as one piece.
  for(const side of [-1,1]){
   const along=(a:[number,number],b:[number,number])=>{
    const len=Math.hypot(a[0]-b[0],a[1]-b[1]),m=box(.08,.07,len,side*1.21,(a[1]+b[1])/2,(a[0]+b[0])/2,edge)
    m.rotation.x=-Math.atan2(b[1]-a[1],b[0]-a[0])+(b[0]<a[0]?Math.PI:0);return m
   }
   along([1.45,roofAt(1.45)],peak);along(peak,[-1.25,roofAt(-1.25)])
   box(.08,roofAt(-1.25)-1.32,.1,side*1.21,(roofAt(-1.25)+1.32)/2,-1.25,edge)
   box(.08,.62,.08,side*1.21,1.64,.02,edge)
   // Angular black wheel arches (trapezoids) and the sill.
   for(const z of [-1.88,1.88]){
    // Its inner face sits a little off the hull's side (the same plane flickers).
    slab([[z-.82,.47],[z+.82,.47],[z+.6,1.12],[z-.6,1.12]],.1,black,side*1.37)
   }
   box(.06,.16,2.06,side*1.36,.56,0,black)
  }
  // Light bars right across the nose and the tail; a dark lower bumper.
  box(2.5,.045,.04,0,.97,3.015,lightBar)
  box(2.5,.05,.04,0,1.28,-3.015,tailBar)
  box(2.5,.26,.1,0,.6,3.04,black);box(2.5,.26,.1,0,.6,-3.04,black)
  // Inside: seats, a flat dash with one big screen, a yoke.
  box(2.3,.14,.5,0,1.28,1.15,black)
  const screen=box(.5,.3,.03,0,1.45,1.0,new T.MeshStandardMaterial({color:0x0f1316,emissive:0x1c3a52,emissiveIntensity:.8}));screen.rotation.x=-.35
  const steering=new T.Group();steering.position.set(.6,1.52,.95);steering.rotation.x=-.55;body.add(steering)
  box(.42,.05,.05,0,.1,0,black,steering);box(.05,.2,.05,-.19,0,0,black,steering);box(.05,.2,.05,.19,0,0,black,steering);box(.3,.05,.05,0,-.08,0,black,steering)
  for(const [x,z] of vehicles.cybertruck.seatsAt){
   box(.74,.15,.66,x,1.0,z-.1,seatSkin)
   const back=box(.74,.6,.12,x,1.3,z-.47,seatSkin);back.rotation.x=-.1
  }
  // Wheels: chunky tyres with flat grey aero covers.
  for(const side of [-1,1])for(const z of [-1.88,1.88]){
   const pivot=new T.Group();pivot.position.set(side*1.16,.5,z);body.add(pivot)
   const roll=new T.Group();pivot.add(roll);wheels.push(roll);if(z>0)front.push(pivot)
   const tire=add(new T.CylinderGeometry(.5,.5,.4,24),tyre,0,0,0,roll);tire.rotation.z=Math.PI/2
   const disc=add(new T.CylinderGeometry(.36,.36,.42,12),cover,0,0,0,roll);disc.rotation.z=Math.PI/2
   for(let j=0;j<6;j++){const a=j*Math.PI/3,spoke=box(.46,.05,.3,0,Math.cos(a)*.2,Math.sin(a)*.2,black,roll);spoke.rotation.x=a}
  }
  vehicles.cybertruck.seatsAt.forEach(([x,z],seat)=>{
   const rider=new T.Group();rider.position.set(x,.95,z);rider.scale.setScalar(.61);body.add(rider);riders[seat]=rider
  })
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root)
  return {kind:'cybertruck',root,body,wheels,wheelRadius:.5,front,riders,looks:['','','',''],steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }
 // City bus: wide, long and tall. Lower body, floor, seats, dashboard and wheels sit on the body;
 // the window band, roof and folding door are an "upper" group that is hidden while we stand
 // inside, like a house roof, so the aisle and the seats show from above.
 private camper(p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),upper=new T.Group()
  const wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[]
  root.add(body);body.add(upper)
  const cream=0xf2e8d7,green=0x315e54,trim=0x263431,chrome=0xaab8bd,oak=0x946144
  const fabric=0xa77348,linen=0xfcf2dc,glass=new T.MeshStandardMaterial({color:0x8db5ba,transparent:true,opacity:.42,roughness:.16,depthWrite:false,side:T.DoubleSide})
  const glowing=new T.MeshStandardMaterial({color:0xffebc6,emissive:0xffb76d,emissiveIntensity:1.35})
  const floor=camperInside.floor,door=camperInside.doorAlong
  const box=(color:number|T.Material,x:number,y:number,z:number,w:number,h:number,d:number,parent:T.Object3D=body)=>detailBox(parent,color,x,y,z,w,h,d)
  const pane=(x:number,y:number,z:number,w:number,h:number,d:number,parent:T.Object3D=upper)=>{
   box(glass,x,y,z,w,h,d,parent).castShadow=false
  }
  box(trim,0,.40,0,3.09,.40,8.11)
  textured(body,'wood',0,floor-.03,0,2.99,.06,8.10,{color:0xe4b380})
  for(const side of [-1,1]){
   const spans=side>0?[[-4.1,4.08]]:[[-4.1,door-.57],[door+.57,4.08]]
   for(const [a,b] of spans){
    box(green,side*1.53,.80,(a+b)/2,.10,1.03,b-a)
    box(cream,side*1.585,1.14,(a+b)/2,.018,.09,b-a)
   }
   for(const [a,b] of spans){
    box(cream,side*1.53,2.68,(a+b)/2,.12,.42,b-a,upper)
    pane(side*1.53,1.92,(a+b)/2,.045,1.12,b-a-.12)
   }
   for(const z of [-4.08,-2.34,-.12,2.05,4.06,...(side<0?[door-.59,door+.59]:[])]){
    if(side<0&&Math.abs(z-door)<.56)continue
    box(cream,side*1.53,1.92,z,.13,1.22,.14,upper)
   }
   for(const z of [-2.47,2.62]){
    const pivot=new T.Group(),roll=new T.Group()
    pivot.position.set(side*1.38,.51,z);body.add(pivot);pivot.add(roll)
    wheels.push(roll);if(z>0)front.push(pivot)
    detailCylinder(roll,trim,0,0,0,.51,.51,.38,24).rotation.z=Math.PI/2
    detailCylinder(roll,chrome,0,0,0,.29,.29,.408,18).rotation.z=Math.PI/2
    for(let i=0;i<6;i++)box(0x435656,side*.213,Math.cos(i*Math.PI/3)*.18,Math.sin(i*Math.PI/3)*.18,.028,.078,.078,roll)
    box(0x1f2929,side*1.58,1.00,z,.055,.16,1.15)
   }
   box(glowing,side*1.05,.85,4.135,.55,.19,.055)
   box(0xb6322d,side*1.31,.96,-4.15,.21,.38,.05)
   box(trim,side*1.70,1.68,3.56,.38,.075,.085,upper)
   box(chrome,side*1.87,1.69,3.54,.13,.35,.20,upper)
  }
  box(green,0,.91,4.08,3.07,.88,.13)
  box(green,0,.91,-4.10,3.07,.88,.12)
  for(const z of [-4.16,4.15])box(trim,0,.43,z,3.19,.21,.19)
  box(trim,0,.83,4.16,1.19,.32,.04)
  for(const y of [.74,.84,.94])box(chrome,0,y,4.188,1.03,.025,.018)
  pane(0,1.91,4.085,2.89,1.11,.05)
  pane(0,1.94,-4.10,2.87,1.04,.05)
  for(const z of [-4.09,4.09])box(cream,0,2.6,z,3.09,.4,.12,upper)
  box(cream,0,2.90,0,3.16,.15,8.32,upper)
  box(0x27495a,.39,3.008,-.76,1.19,.048,2.72,upper)
  for(let i=0;i<8;i++)box(chrome,.39,3.033,-1.99+i*.34,1.12,.008,.012,upper)
  box(0xc7d0cd,-.55,3.015,1.42,.73,.10,.73,upper)
  const camperDoor=new T.Group();camperDoor.position.set(-1.54,0,door+.56);body.add(camperDoor)
  const doorWindow=new T.Group();camperDoor.add(doorWindow)
  box(green,0,1.01,-.54,.09,.76,1.06,camperDoor)
  pane(0,1.85,-.54,.05,.90,1.02,doorWindow)
  for(const z of [-.04,-1.05])box(cream,0,1.86,z,.11,.98,.09,doorWindow)
  box(cream,0,2.38,-.54,.10,.13,1.11,doorWindow)
  box(chrome,-.058,1.22,-.86,.03,.06,.17,camperDoor)
  box(trim,-1.56,.39,door,.46,.13,1.04)
  box(trim,0,1.08,3.69,2.87,.57,.45)
  box(0x83d0b6,.83,1.375,3.62,.44,.025,.20)
  const steering=new T.Mesh(new T.TorusGeometry(.23,.038,10,22),new T.MeshStandardMaterial({color:trim}))
  steering.position.set(.83,1.49,3.29);steering.rotation.x=-.94;body.add(steering)
  vehicles.camper.seatsAt.forEach(([x,z],i)=>{
   const bed=camperBedSeat({kind:'camper'},i)
   if(i<2){
    box(fabric,x,1.02,z,.80,.15,.62)
    box(fabric,x,1.35,z-.32,.80,.76,.14)
    box(linen,x,1.70,z-.32,.42,.20,.15)
   }else if(bed){
    box(oak,x,.88,z-.04,1.34,.41,1.65)
    box(linen,x,1.11,z-.04,1.28,.15,1.60)
    box(x>0?0x749688:0x7d90a5,x,1.21,z+.23,1.22,.07,.91)
    box(linen,x,1.23,z-.57,.86,.18,.39)
    box(chrome,x,.89,z+.81,.32,.04,.03)
   }else box(0x6b9c88,1.04,.99,z,.81,.16,.90)
   const rider=new T.Group();rider.scale.setScalar(.61)
   rider.position.set(x,bed?1.31:1.01,z)
   if(bed)rider.rotation.x=-Math.PI/2
   else if(i>=2)rider.rotation.y=-Math.PI/2
   rider.visible=false;body.add(rider);riders.push(rider)
  })
  box(oak,1.03,.77,-.48,.84,.20,2.82)
  box(0x5c8976,1.40,1.18,-.48,.15,.46,2.82)
  for(const z of [-1.76,.80])box(linen,1.03,1.13,z,.67,.24,.20)
  textured(body,'wood',-1.15,1.09,-.54,.68,.10,2.05,{color:0xb77e50})
  box(chrome,-1.37,.86,-.54,.10,.42,1.65)
  box(0x455956,-1.25,1.15,-.39,.23,.03,.32)
  box(0xd5c078,-1.20,1.17,-.96,.23,.03,.29).rotation.y=.25
  box(trim,-1.47,1.48,camperLightSwitch.along,.08,.21,.15)
  box(glowing,-1.417,1.48,camperLightSwitch.along,.026,.10,.075)
  const lightStrip=glowing.clone()
  const cabinLamps=[box(lightStrip,0,2.74,-.65,.16,.045,3.34,upper),box(lightStrip,1.445,1.39,-.51,.066,.092,2.71)]
  const shell=this.buildCabinShell(p,upper,doorWindow)
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;this.scene.add(root)
  return {kind:'camper',root,body,shell,camperDoor,cabinLamps,wheels,front,riders,wheelRadius:.51,looks:riders.map(()=>''),steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }

 private bus(scene:T.Scene,p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),upper=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[],riders:T.Group[]=[]
  root.add(body);body.add(upper)
  const paint=new T.MeshStandardMaterial({color:0x3f9e62,metalness:.25,roughness:.45})
  const white=new T.MeshStandardMaterial({color:0xf3f1e8,metalness:.15,roughness:.5})
  const trim=new T.MeshStandardMaterial({color:0x262d33,roughness:.7})
  const chrome=new T.MeshStandardMaterial({color:0xc6ced3,metalness:.85,roughness:.2})
  const floor=new T.MeshStandardMaterial({color:0x6f7a86,roughness:.9})
  const stripe=new T.MeshStandardMaterial({color:0xf2c14e,roughness:.6})
  const cushion=new T.MeshStandardMaterial({color:0x3b66b3,roughness:.85})
  const driverSeat=new T.MeshStandardMaterial({color:0x40464d,roughness:.85})
  const glass=new T.MeshStandardMaterial({color:0xa9d9e6,transparent:true,opacity:.24,depthWrite:false,roughness:.1,side:T.DoubleSide})
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
   const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==glass;mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  // A side wall piece from along a to b, between heights y0 and y1.
  const wall=(x:number,a:number,b:number,y0:number,y1:number,m:T.Material,parent:T.Object3D,thick=.1)=>box(thick,y1-y0,b-a,x,(y0+y1)/2,(a+b)/2,m,parent)
  const {floor:level}=busInside,door=[2.55,3.55]
  // Chassis, floor with a yellow aisle line, lower walls (the door gap on the right, −x).
  box(2.9,.32,9,0,.42,0,trim)
  box(2.84,.06,8.96,0,level-.03,0,floor)
  box(.42,.012,8.3,0,level+.003,-.15,stripe)
  wall(1.45,-4.6,4.6,.28,1.5,paint,body)
  wall(-1.45,-4.6,door[0],.28,1.5,paint,body);wall(-1.45,door[1],4.6,.28,1.5,paint,body)
  box(3,1.22,.1,0,.89,4.55);box(3,1.22,.1,0,.89,-4.55)
  for(const side of [-1,1]){
   if(side>0)wall(1.51,-4.5,4.5,1.16,1.28,white,body,.03)
   else{wall(-1.51,-4.5,door[0],1.16,1.28,white,body,.03);wall(-1.51,door[1],4.5,1.16,1.28,white,body,.03)}
  }
  box(.5,.22,.95,-1.22,.4,3.05,trim)
  // Bumpers, lamps, a destination sign up front.
  box(3.06,.3,.18,0,.4,4.67,trim);box(3.06,.3,.18,0,.4,-4.67,trim)
  for(const side of [-1,1]){
   box(.46,.2,.04,side*1.1,.85,4.61,new T.MeshStandardMaterial({color:0xffefc4,emissive:0x655631}))
   box(.2,.5,.04,side*1.3,1.05,-4.61,new T.MeshStandardMaterial({color:0xc93532,emissive:0x50100d}))
  }
  for(let j=-4;j<=4;j++)box(.05,.32,.03,j*.14,.82,4.61,trim)
  // Wheels under dark arches: one axle near the front, one behind the middle.
  for(const side of [-1,1])for(const z of [1.95,-2.85]){
   box(.08,.62,1.35,side*1.5,.74,z,trim)
   box(.46,.56,1.3,side*1.2,level+.22,z,floor)
   const pivot=new T.Group();pivot.position.set(side*1.3,.55,z);body.add(pivot)
   const roll=new T.Group();pivot.add(roll);wheels.push(roll);if(z>0)front.push(pivot)
   const tire=add(new T.CylinderGeometry(.55,.55,.38,24),trim,0,0,0,roll);tire.rotation.z=Math.PI/2
   const hub=add(new T.CylinderGeometry(.3,.3,.4,16),chrome,0,0,0,roll);hub.rotation.z=Math.PI/2
   for(let j=0;j<6;j++){const bolt=box(.42,.05,.08,0,0,0,trim,roll);bolt.rotation.x=j*Math.PI/6}
  }
  // Driver's cab: dashboard, a flat steering wheel, a low panel behind the seat.
  box(2.7,.6,.35,0,level+.3,4.32,trim)
  box(.5,.14,.02,.88,level+.52,4.14,new T.MeshStandardMaterial({color:0x8cd7ba,emissive:0x254f40}))
  const column=add(new T.CylinderGeometry(.04,.05,.6,8),trim,.88,level+.45,4.05);column.rotation.x=-.6
  const steering=add(new T.TorusGeometry(.25,.035,8,24),trim,.88,level+.82,3.9);steering.rotation.x=-1.05
  box(.86,.85,.06,.88,level+.43,2.93,trim)
  // Seats facing forward (driver first), poles at the aisle corner of each passenger seat.
  vehicles.bus.seatsAt.forEach(([x,z],seat)=>{
   const m=seat===0?driverSeat:cushion
   box(.78,.14,.62,x,level+.38,z-.08,m)
   const back=box(.78,.72,.12,x,level+.78,z-.42,m);back.rotation.x=-.1
   box(.12,.32,.12,x,level+.16,z-.08,trim)
   if(seat>0){
    box(.66,.05,.05,x,level+1.18,z-.46,chrome)
    add(new T.CylinderGeometry(.03,.03,1.35,8),chrome,x>0?.52:-.52,level+.68,z+.3)
   }
   const rider=new T.Group();rider.position.set(x,level+.32,z+.02);rider.scale.setScalar(.61);body.add(rider);riders[seat]=rider
  })
  // Upper: window band, pillars, roof with an air-con box, the sign, ceiling rails.
  const top=1.5,roof=2.62
  wall(1.47,-4.5,4.5,top,roof,glass,upper,.03)
  wall(-1.47,-4.5,door[0],top,roof,glass,upper,.03);wall(-1.47,door[1],4.5,top,roof,glass,upper,.03)
  for(const side of [-1,1]){
   for(const z of [-4.5,-3,-1.5,0,1.5,door[0],door[1],4.5])box(.1,roof-top,.12,side*1.45,(top+roof)/2,z,paint,upper)
   wall(side*1.45,-4.6,4.6,roof,2.9,white,upper)
   box(.04,.04,8,side*.55,2.55,-.2,chrome,upper)
  }
  const windshield=box(2.8,1.15,.03,0,2.05,4.57,glass,upper);windshield.rotation.x=-.04
  box(2.7,.85,.03,0,2.1,-4.57,glass,upper)
  box(3,.3,.1,0,2.77,4.55,white,upper);box(3,.3,.1,0,2.77,-4.55,white,upper)
  for(const side of [-1,1])box(.12,1.12,.12,side*1.44,2.06,4.53,paint,upper)
  box(3.04,.12,9.24,0,2.96,0,white,upper)
  box(1.6,.24,2.2,0,3.14,-.6,new T.MeshStandardMaterial({color:0xd5d9dc,roughness:.6}),upper)
  const lineSigns:LineSigns={front:document.createElement('canvas'),side:document.createElement('canvas'),textures:[],shown:-1}
  {
   lineSigns.front.width=256;lineSigns.front.height=40;lineSigns.side.width=512;lineSigns.side.height=48
   const frontText=new T.CanvasTexture(lineSigns.front),sideText=new T.CanvasTexture(lineSigns.side)
   frontText.colorSpace=sideText.colorSpace=T.SRGBColorSpace;lineSigns.textures.push(frontText,sideText)
   const sign=new T.Mesh(new T.PlaneGeometry(1.9,.26),new T.MeshBasicMaterial({map:frontText}))
   sign.position.set(0,2.77,4.61);upper.add(sign)
   // 'N번 버스' on the white band above the windows, both sides (blank on the bus nobody runs).
   for(const side of [-1,1]){
    const plate=new T.Mesh(new T.PlaneGeometry(3.4,.26),new T.MeshBasicMaterial({map:sideText,transparent:true}))
    plate.position.set(side*1.515,2.76,.2);plate.rotation.y=side*Math.PI/2;upper.add(plate)
   }
   paintLineSigns(lineSigns,0)
  }
  // Folding door: two glass leaves hinged at the ends of the opening, swinging outward.
  const leaves:T.Group[]=[]
  for(const [hinge,dir] of [[door[1],-1],[door[0],1]] as const){
   const pivot=new T.Group();pivot.position.set(-1.47,(level+top+.9)/2+.05,hinge);upper.add(pivot)
   const h=top+.9-level
   box(.05,h,.48,0,0,dir*.25,trim,pivot)
   box(.03,h-.3,.38,-.01,.05,dir*.25,glass,pivot)
   leaves.push(pivot)
  }
  const shell=this.buildCabinShell(p,upper)
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root)
  return {kind:'bus',root,body,wheels,wheelRadius:.55,front,riders,looks:riders.map(()=>''),steering,turn:0,crashes:-1,jolt:0,joltSide:1,lean:0,leaves,open:0,shell,lineSigns}
 }
 private buildCabinShell(p:{x:number;z:number},...parts:T.Group[]):CabinShell{
  // Keep the roof and window materials separate from the opaque lower body.
  const copies=new Map<T.Material,T.Material>(),casters:T.Mesh[]=[]
  for(const part of parts)part.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   if(o.castShadow)casters.push(o)
   const base=o.material as T.Material
   if(!copies.has(base))copies.set(base,base.clone())
   o.material=copies.get(base)!
  })
  return {materials:[...copies.values()].map(m=>({m,base:m.opacity,clear:m.transparent})),casters,opacity:1,speed:0,lastX:p.x,lastZ:p.z}
 }
 // A one-seat sport bike: midnight paint with orange racing accents, a pointed fairing with twin
 // LED eyes and a smoked windscreen, gold upside-down forks, disc brakes, a swingarm, a sharp tail
 // with an LED strip and a side exhaust. The fork group (bars, fork, front wheel) turns with the steering.
 private bike(scene:T.Scene,p:{x:number;z:number;yaw:number}):Model{
  const root=new T.Group(),body=new T.Group(),wheels:T.Group[]=[],front:T.Group[]=[];root.add(body)
  const paint=new T.MeshStandardMaterial({color:0x1b2342,metalness:.6,roughness:.22})
  const accent=new T.MeshStandardMaterial({color:0xff7a1a,metalness:.3,roughness:.3,emissive:0x5a1e00})
  const pearl=new T.MeshStandardMaterial({color:0xeef1f6,metalness:.4,roughness:.25})
  const rubber=new T.MeshStandardMaterial({color:0x17191c,roughness:.85})
  const dark=new T.MeshStandardMaterial({color:0x2a2e35,metalness:.7,roughness:.4})
  const chrome=new T.MeshStandardMaterial({color:0xd3dade,metalness:.95,roughness:.15})
  const gold=new T.MeshStandardMaterial({color:0xd9a630,metalness:.9,roughness:.25})
  const leather=new T.MeshStandardMaterial({color:0x121316,roughness:.7})
  const led=new T.MeshStandardMaterial({color:0xdaf6ff,emissive:0x9fe8ff,emissiveIntensity:1.4})
  const tail=new T.MeshStandardMaterial({color:0xff2a2a,emissive:0xff1010,emissiveIntensity:1.2})
  const smoke=new T.MeshStandardMaterial({color:0x2c3f55,transparent:true,opacity:.45,metalness:.2,roughness:.05,depthWrite:false,side:T.DoubleSide})
  const add=(geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number,parent:T.Object3D=body)=>{
   const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=material!==smoke;mesh.receiveShadow=true;parent.add(mesh);return mesh
  }
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=paint,parent:T.Object3D=body)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent)
  // A rod between two points (frame tubes, fork legs, swingarm, exhaust).
  const rod=(r:number,a:T.Vector3,b:T.Vector3,m:T.Material,parent:T.Object3D=body,r2=r)=>{
   const d=b.clone().sub(a),mesh=add(new T.CylinderGeometry(r2,r,d.length(),12),m,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,parent)
   mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return mesh
  }
  const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
  // Fat tire, orange-lipped alloy rim with five spokes, a drilled brake disc on the left.
  const wheel=(parent:T.Object3D,z:number,wide:number)=>{
   const holder=new T.Group();holder.position.set(0,.37,z);parent.add(holder)
   const roll=new T.Group();holder.add(roll);wheels.push(roll)
   const tire=add(new T.TorusGeometry(.29,.085,12,28),rubber,0,0,0,roll);tire.rotation.y=Math.PI/2;tire.scale.z=wide
   const rim=add(new T.TorusGeometry(.215,.018,8,28),accent,0,0,0,roll);rim.rotation.y=Math.PI/2
   const hub=add(new T.CylinderGeometry(.06,.06,.14*wide,12),dark,0,0,0,roll);hub.rotation.z=Math.PI/2
   for(let j=0;j<5;j++){const spoke=box(.025,.2,.035,0,0,0,dark,roll);spoke.rotation.x=j*Math.PI*2/5;spoke.translateY(.11)}
   const disc=add(new T.CylinderGeometry(.15,.15,.012,24),chrome,-.075*wide,0,0,roll);disc.rotation.z=Math.PI/2
   add(new T.BoxGeometry(.04,.09,.12),gold,-.1*wide,.08,-.08,holder)   // caliper (stays put while the wheel turns)
  }
  wheel(body,-.62,1.25)
  // Rear swingarm from the pivot behind the engine to the axle, with the chain guard.
  for(const side of [-1,1])rod(.028,v(side*.11,.5,-.12),v(side*.11,.37,-.62),dark)
  box(.03,.05,.42,.13,.42,-.38,dark)
  // Front: gold upside-down forks, triple clamp, clip-on bars with mirrors — all turning.
  const fork=new T.Group();fork.position.set(0,0,.62);body.add(fork);front.push(fork)
  wheel(fork,0,1)
  for(const side of [-1,1]){
   rod(.026,v(side*.1,.37,0),v(side*.1,.72,-.14),gold,fork,.032)
   rod(.034,v(side*.1,.72,-.14),v(side*.1,.98,-.25),dark,fork)
   const bar=rod(.018,v(side*.08,.98,-.27),v(side*.3,.95,-.32),dark,fork)
   bar.castShadow=true
   rod(.024,v(side*.24,.952,-.31),v(side*.33,.946,-.33),leather,fork)
   rod(.008,v(side*.2,1.0,-.2),v(side*.26,1.12,-.16),dark,fork)
   box(.09,.05,.025,side*.27,1.14,-.155,dark,fork)
  }
  box(.26,.035,.12,0,.98,-.25,dark,fork)
  const fender=add(new T.CylinderGeometry(.33,.33,.14,16,1,true,-.4,1.6),paint,0,.37,0,fork);fender.rotation.z=Math.PI/2
  // Frame and engine.
  for(const side of [-1,1]){
   rod(.035,v(side*.13,.95,.38),v(side*.14,.6,-.12),chrome)
   rod(.025,v(side*.11,.86,-.2),v(side*.08,.95,-.62),dark)
  }
  box(.32,.3,.4,0,.46,.08,dark)
  for(const y of [.4,.46,.52])box(.34,.012,.36,0,y,.08,chrome)
  box(.24,.12,.2,0,.68,.15,dark)
  // Fairing: a pointed nose with twin LED eyes, a smoked windscreen and side panels with stripes.
  const nose=add(new T.ConeGeometry(.24,.5,4),paint,0,.86,.6);nose.rotation.set(Math.PI/2,Math.PI/4,0);nose.scale.set(1,1,.62)
  box(.44,.34,.36,0,.84,.36)
  for(const side of [-1,1]){
   const eye=box(.1,.035,.08,side*.085,.88,.7,led);eye.rotation.y=-side*.35
   const panel=box(.035,.34,.66,side*.21,.66,.2);panel.rotation.x=.1
   const stripe=box(.038,.05,.6,side*.215,.73,.2,accent);stripe.rotation.x=.1
   box(.038,.025,.5,side*.215,.66,.18,pearl).rotation.x=.1
  }
  const screen=box(.36,.03,.34,0,1.03,.43,smoke);screen.rotation.x=-.75
  // Tank with a pearl centre stripe, slim seat, and a sharp tail with an LED strip.
  const tank=box(.42,.22,.46,0,.9,.06);tank.rotation.x=-.14
  box(.1,.225,.465,0,.905,.06,pearl).rotation.x=-.14
  box(.3,.08,.42,0,.86,-.3,leather)
  const tailCowl=box(.28,.14,.42,0,.9,-.6);tailCowl.rotation.x=.32
  const tailTip=add(new T.ConeGeometry(.12,.3,4),paint,0,.98,-.86);tailTip.rotation.set(-Math.PI/2+.32,Math.PI/4,0);tailTip.scale.set(1,1,.55)
  for(const side of [-1,1])box(.03,.03,.36,side*.145,.92,-.6,accent).rotation.x=.32
  box(.2,.03,.03,0,.95,-.81,tail)
  box(.16,.12,.02,0,.74,-.82,pearl).rotation.x=-.4   // plate hanger
  // Titanium side exhaust (burnt blue tip).
  rod(.035,v(.12,.36,.1),v(.18,.38,-.2),chrome)
  rod(.06,v(.18,.42,-.2),v(.2,.6,-.66),chrome,body,.055)
  rod(.062,v(.2,.6,-.66),v(.205,.62,-.72),new T.MeshStandardMaterial({color:0x4a5da8,metalness:.9,roughness:.25}))
  // Rider sits on the saddle tucked over the tank, hands on the clip-ons.
  const rider=new T.Group();rider.position.set(0,.62,-.4);rider.rotation.x=.6;rider.scale.setScalar(.61);body.add(rider)
  root.position.set(p.x,0,p.z);root.rotation.y=p.yaw;scene.add(root)
  return {kind:'bike',root,body,wheels,wheelRadius:.38,front,riders:[rider],looks:[''],steering:new T.Object3D(),turn:0,crashes:-1,jolt:0,joltSide:1,lean:0}
 }
 // Where a spot inside a bus (side, along in its own frame) is in the world right now, on the floor.
 busPoint(car:number,side:number,along:number,out:T.Vector3){
  const model=this.models[car]
  if(!model||!hasCabin(model))return false
  const {root}=model,s=Math.sin(root.rotation.y),c=Math.cos(root.rotation.y)
  out.set(root.position.x+side*c+along*s,root.position.y+cabinFloor(model),root.position.z-side*s+along*c)
  return true
 }
 rootPosition(car:number,out:T.Vector3){
  const model=this.models[car]
  if(!model?.root.parent)return false
  out.copy(model.root.position);return true
 }
 labelPosition(car:number,seat:number,position:T.Vector3){
  const model=this.models[car],rider=model?.riders[seat]
  if(!rider)return false
  if(camperBedSeat(model,seat)){
   position.copy(rider.position);position.y+=.87;model.body.localToWorld(position)
  }else{position.set(0,2.3,0);rider.localToWorld(position)}
  return true
 }
 // view: where the picture is seen from and how far it reaches (the top view around the duck, the 3D
 // view and the 전망대 telescope much further); vehicles past it are left out of the scene.
 update(cars:readonly CarState[],dt:number,local:number,position:T.Vector3,heading:number,players:readonly PlayerSnapshot[],localRide:RideMotion,insideCabin=-1,view:{x:number;z:number;reach:number}={x:position.x,z:position.z,reach:85},snapshotAge=0){
  this.camperGlow.visible=false
  this.camperRising.clear()
  // Vehicles the server no longer lists (removed with /rv, or out of sight: 네트워크 개편) disappear.
  // One that comes back starts its crash count afresh, so crashes far away do not bang on arrival.
  const listed=new Set(cars.map(c=>c.id))
  for(const [id,model] of this.models.entries())if(model){const shown=listed.has(id);if(!shown&&model.root.visible)model.crashes=-1;model.root.visible=shown}
  for(const c of cars){
   if(c.id<0||c.id>63)continue
   let model=this.models[c.id]
   if(!model||model.kind!==(c.kind??'car')){
    if(model)this.scene.remove(model.root)
    model=this.models[c.id]=this.make(c.kind??'car',c,c.id)
   }
   const {root}=model,own=c.id===local,carrier=c.heldBy?players.find(p=>p.id===c.heldBy):undefined
   const target=own?position:carrier?new T.Vector3(carrier.x+Math.sin(carrier.yaw)*.77,carrier.y+.48,carrier.z+Math.cos(carrier.yaw)*.77):new T.Vector3(c.x,isAquatic(c)?aquaticY(c):0,c.z)
   if(c.kind==='taxi'&&!own){
    const velocity=velocityOf(c),lead=Math.min(.12,snapshotAge)
    target.x+=velocity.x*lead;target.z+=velocity.z*lead
   }
   const old=root.position.clone(),yaw=own?heading:c.yaw
   if(root.position.distanceTo(target)>8)root.position.copy(target);else root.position.lerp(target,own?1:1-Math.exp(-14*dt))
   // A vehicle driven into deep water sinks up to its windows.
   const clock=performance.now()*.004
   const wet=waterDepth(root.position.x,root.position.z)
   if(!carrier&&!isAquatic(c))root.position.y=onBridge(root.position.x,root.position.z)?.086:carGround(c,root.position.x,root.position.z)-Math.min(1.1,wet*.6)
   const angle=Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y))
   root.rotation.y+=angle*(own?1:1-Math.exp(-14*dt))
   const turned=angle*(own?1:1-Math.exp(-14*dt))
   // Far off screen: taken out of the scene so three.js does not walk its ~160 parts every frame.
   const far=!own&&Math.hypot(root.position.x-view.x,root.position.z-view.z)>view.reach
   if(far){if(root.parent)this.scene.remove(root);if(c.crashes!==undefined)model.crashes=c.crashes;continue}
   if(!root.parent)this.scene.add(root)
   // Signed distance: negative while backing up, so the wheels roll the right way.
   const distance=(root.position.x-old.x)*Math.sin(root.rotation.y)+(root.position.z-old.z)*Math.cos(root.rotation.y)
   const travelSpeed=Math.abs(distance)/Math.max(dt,.001)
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
   this.beams(model,!!c.highBeam)
   const aboard=c.id===insideCabin
   if(model.kind==='camper'&&model.camperDoor&&model.cabinLamps){
    for(const mesh of model.cabinLamps){
     const lamp=mesh.material as T.MeshStandardMaterial
     lamp.emissiveIntensity=c.cabinLight===false?0:1.35
     lamp.color.setHex(c.cabinLight===false?0x726b61:0xffebc6)
    }
    if(aboard&&c.cabinLight!==false){
     this.camperGlow.visible=true
     root.localToWorld(this.camperGlow.position.set(0,2.42,-.63))
    }
    const door=busDoorOutside({kind:'camper',x:root.position.x,z:root.position.z,yaw:root.rotation.y})
    const wanted=Math.abs(distance)/Math.max(dt,.001)<1.2&&players.some(p=>p.hp>0&&(p.car??-1)<0&&Math.hypot(p.x-door.x,p.z-door.z)<1.8)
    model.open=T.MathUtils.damp(model.open??0,wanted?1:0,9,dt)
    model.camperDoor.rotation.y=model.open*1.5
   }
   // The same cutaway for both cabins. From outside only the windows remain transparent.
   const shell=model.shell
   if(shell){
    const moved=Math.hypot(root.position.x-shell.lastX,root.position.z-shell.lastZ)/Math.max(dt,1e-3)
    shell.lastX=root.position.x;shell.lastZ=root.position.z
    shell.speed=T.MathUtils.damp(shell.speed,Math.min(moved,30),12,dt)
    const goal=aboard?.3+.7*T.MathUtils.smoothstep(shell.speed,.4,3.5):1
    const next=Math.abs(goal-shell.opacity)<.01?goal:T.MathUtils.damp(shell.opacity,goal,goal>shell.opacity?9:5,dt)
    if(next!==shell.opacity){
     shell.opacity=next
     const solid=next>=.999
     for(const {m,base,clear} of shell.materials){
      const see=clear||!solid
      if(m.transparent!==see){m.transparent=see;m.depthWrite=!see;m.needsUpdate=true}
      m.opacity=base*next
     }
     for(const mesh of shell.casters)mesh.castShadow=solid
    }
   }
   if(model.lineSigns&&model.lineSigns.shown!==(c.line??0))paintLineSigns(model.lineSigns,c.line??0,c.lineColor)
   if(model.leaves){
    const s=Math.sin(root.rotation.y),k=Math.cos(root.rotation.y)
    const dx=root.position.x-1.6*k+3.05*s,dz=root.position.z+1.6*s+3.05*k
    const near=(x:number,z:number,y=0)=>y<1.5&&Math.hypot(x-dx,z-dz)<2.3
    const wanted=!!c.busStop&&Math.abs(c.speed??0)<1||near(position.x,position.z,position.y-root.position.y)||players.some(p=>p.hp>0&&(p.car??-1)<0&&near(p.x,p.z,(p.y??0)-root.position.y))
    model.open=T.MathUtils.damp(model.open??0,wanted?1:0,7,dt)
    model.leaves[0].rotation.y=model.open*1.35;model.leaves[1].rotation.y=-model.open*1.35
   }
   // One lurch and back, not a rattle.
   const shake=Math.sin(model.jolt*Math.PI)*model.jolt
   const fx=Math.sin(root.rotation.y)*1.2,fz=Math.cos(root.rotation.y)*1.2
   const slope=!carrier&&!isAquatic(c)&&carGround(c,root.position.x,root.position.z)<0
    ?Math.atan2(carGround(c,root.position.x-fx,root.position.z-fz)-carGround(c,root.position.x+fx,root.position.z+fz),2.4):0
   model.body.rotation.x=carrier?-.83:isAquatic(c)&&wet>.25?Math.sin(clock+c.id)*.024:shake*.09+slope
   model.body.position.y=Math.abs(shake)*.06+(isAquatic(c)&&wet>.25&&!carrier?Math.sin(clock+c.id)*.035:0)
   // A bike leans into its turns.
   if(model.kind!=='bike'&&!model.pedal)model.body.rotation.z=shake*.05*model.joltSide
   else{
    const speed=Math.abs(distance)/Math.max(dt,.001)
    model.lean=T.MathUtils.damp(model.lean,T.MathUtils.clamp(-model.turn*speed*.09,-.5,.5),8,dt)
    model.body.rotation.z=model.lean+shake*.1*model.joltSide
   }
   for(let seat=0;seat<model.riders.length;seat++){
    const occupant=players.find(p=>p.car===c.id&&p.seat===seat&&p.hp>0),rider=model.riders[seat]
    if(camperRestSeat(model,seat)&&occupant?.npc!=='assistant'){
     this.animateCamperRest(c.id,model,seat,occupant,players,dt,travelSpeed)
     rider.visible=false
     continue
    }
    rider.visible=!!occupant
    if(!occupant)continue
    const appearance=normalizeAppearance(occupant.appearance),key=occupant.npc==='assistant'?'assistant':JSON.stringify([appearance,occupant.clothing])
    // A 비서봇 rides as itself (the robot at about 4/5 of its size on foot, under the roof), not as a duck.
    if(model.looks[seat]!==key&&key==='assistant'){
     this.riderWear.delete(rider)
     rider.clear();const bot=new BotModel({color:0xb6a4f2,kind:'assistant'});bot.root.scale.setScalar(1.35);bot.root.position.y=-.42;rider.add(bot.root)
     model.looks[seat]=key
    }
    if(model.looks[seat]!==key){
     rider.clear();const body=new T.Group(),face=new T.Group(),arms:[T.Group,T.Group]=[new T.Group(),new T.Group()]
     const wear=createWearMounts()
     const feet=buildAvatar(body,face,arms,appearance,wear);setWearMeshes(wear,occupant.clothing)
     if(model.kind==='taxi'){
      // Measure with clothing in rider-local coordinates so taller hats stay below the roof.
      const bounds=new T.Box3().setFromObject(body)
      rider.scale.setScalar(Math.min(.565,(taxiRoofY-rider.position.y-.09)/bounds.max.y))
     }
     rider.add(body)
     this.riderWear.set(rider,wear)
     this.riderArms.set(rider,arms)
     if(model.pedal)model.pedal.avatar={feet,arms,wear,legs:pedalLegs(rider,coatMaterial(characters[appearance.animal].colors[appearance.color].fur))}
     arms.forEach(arm=>arm.rotation.x=model.kind==='bike'?-1.25:seat<2?-.7:-.25)
     if(model.kind==='dolphin')arms.forEach((arm,i)=>{arm.rotation.x=-1.05;arm.rotation.z=(i?1:-1)*.45})
     model.looks[seat]=key
    }
    const wear=this.riderWear.get(rider)
    if(wear)animateFashion(wear,dt,travelSpeed)
    const arms=seat===0&&key!=='assistant'?this.riderArms.get(rider):undefined
    if(arms)holdWheel(model,rider,arms)
   }
   if(model.pedal)posePedalVehicle(model.pedal,own?localRide:c,dt)
  }
 }

 private animateCamperRest(car:number,model:Model,seat:number,occupant:PlayerSnapshot|undefined,players:readonly PlayerSnapshot[],dt:number,travelSpeed:number){
  const mount=model.riders[seat],bed=camperBedSeat(model,seat)
  let pose=this.camperPoses.get(mount)
  if(occupant){
   if(!pose||pose.id!==occupant.id){
    pose?.avatar.root.removeFromParent()
    const avatar=new Player(occupant.appearance)
    avatar.root.scale.setScalar(.61)
    model.body.add(avatar.root)
    pose={avatar,id:occupant.id,seated:false,left:0}
    this.camperPoses.set(mount,pose)
   }
   const {avatar}=pose
   const start=busStandFrom(seat,model),yaw=bed?0:-Math.PI/2
   avatar.root.position.set(mount.position.x,bed?1.19:.99,mount.position.z)
   avatar.root.rotation.y=yaw
   if(!pose.seated)avatar.hopFrom(occupant.busSide??start.side,cabinFloor(model),occupant.busAlong??start.along,yaw,false)
   avatar.setAppearance(occupant.appearance);avatar.setClothing(occupant.clothing);avatar.setSeated(true,bed)
   pose.seated=true;pose.left=0
   avatar.root.visible=true
   avatar.animate(dt,false,false,false,travelSpeed)
   return
  }
  if(!pose)return
  const standing=players.find(p=>p.id===pose.id&&p.hp>0&&p.bus===car&&(p.car??-1)<0)
  const {avatar}=pose
  if(standing&&pose.seated){
   const yaw=avatar.root.rotation.y
   avatar.root.position.set(standing.busSide??0,cabinFloor(model),standing.busAlong??0)
   avatar.hopFrom(mount.position.x,bed?1.19:.99,mount.position.z,yaw,true)
   avatar.setSeated(false,bed)
   pose.seated=false;pose.left=.38
  }
  pose.left-=dt
  avatar.root.visible=!!standing&&pose.left>0
  if(avatar.root.visible&&standing){
   this.camperRising.add(standing.id)
   avatar.root.position.set(standing.busSide??0,cabinFloor(model),standing.busAlong??0)
   avatar.animate(dt,false,false,false,travelSpeed)
  }
 }
}
