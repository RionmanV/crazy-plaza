import {fixturePaint} from './InteriorLighting'
import * as T from 'three'
import {observatory,observatoryLevels,observatoryRing,observatoryScopes} from '../../server/shared/observatory.mjs'
import {buildCabin,buildLanding,animateLift,type LiftCabin} from './LiftCabin'
import type {MansionElevator} from '../net/Network'
import {registerBuilding} from './Ghost'
import {box,cylinder,mesh,material} from '../core/shapes'
import {sign} from '../core/textures'
import {addMover} from './cull'

const limestone=0xddd8cc,bronze=0x988065,ink=0x24383f,slate=0x3e5a61,oak=0xa67b56
const glass=new T.MeshStandardMaterial({color:0x79b5c4,roughness:.28,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
const warm=new T.MeshBasicMaterial({color:0xffe2ae})
const cool=new T.MeshBasicMaterial({color:0xbce8ee})
const signal=new T.MeshBasicMaterial({color:0xff6150})
const landingNames=['로비','유리 전망층','야외 전망대']
const ringSegments=64

export class Observatory{
 private readonly root=new T.Group()
 private readonly lobbyRoof=new T.Group()
 private readonly shaft=new T.Group()
 private readonly gallery=new T.Group()
 private readonly terrace=new T.Group()
 private readonly cabin=new T.Group()
 private readonly beacon:T.Mesh
 private readonly lift:LiftCabin

 constructor(scene:T.Scene){
  const {x,z,lobby,gallery,terrace,deck,roof,mast}=observatory
  this.root.position.set(x,0,z)
  this.root.add(this.lobbyRoof,this.shaft,this.gallery,this.terrace,this.cabin)
  scene.add(this.root)
  registerBuilding([this.root],{x,z,w:gallery,d:gallery,yaw:0,top:mast,floors:[0,deck,roof],round:true,floorAt:y=>y+.18,
   inside:(px,y,pz)=>Math.hypot(px-x,pz-z)<(y>=deck-.18?gallery:lobby)})
  addMover(this.root,mast+2)

  cylinder(this.root,0xc9bba4,0,.025,0,lobby+.90,lobby+.90,.055,ringSegments)
  cylinder(this.root,0xb7a58d,0,.061,0,lobby+.44,lobby+.44,.029,ringSegments)
  box(this.root,0xd8c8ad,0,.055,7.26,3.65,.07,2.92).castShadow=false
  this.windows(this.root,lobby,0,4.92,true)
  cylinder(this.lobbyRoof,ink,0,5.11,0,lobby+.35,lobby+.35,.38,ringSegments)
  cylinder(this.lobbyRoof,limestone,0,5.40,0,4.0,lobby+.34,.20,ringSegments)
  const entranceZ=observatoryRing(lobby)[0].z
  box(this.root,ink,0,3.98,entranceZ+.30,4.30,.28,1.28)
  box(this.root,warm,0,3.83,entranceZ+.48,3.85,.03,.10).castShadow=false
  this.placard(this.root,'바람 전망대',0,4.43,entranceZ+.11,3.55,.66)
  for(const side of [-1,1]){
   cylinder(this.root,slate,side*3.55,.48,4.10,.40,.51,.96,24)
   for(let i=0;i<5;i++){
    const leaf=box(this.root,i%2?0x6c8c70:0x8a9a73,side*3.55+Math.sin(i*2.4)*.22,1.12+i*.075,4.1+Math.cos(i*2.4)*.24,.42,.06,.20)
    leaf.rotation.set(.24+i*.11,i*2.4,.26)
   }
  }

  // A gently tapering concrete shaft carries a separate, floating glass gallery.
  const stem=new T.CylinderGeometry(2.66,4.00,deck-11.5,64,1,true)
  mesh(this.shaft,stem,limestone,0,(deck-.6+10.9)/2,0).receiveShadow=false
  cylinder(this.shaft,slate,0,8.06,0,4.0,4.12,5.70,ringSegments).receiveShadow=false
  cylinder(this.shaft,bronze,0,10.78,0,4.02,4.03,.14,ringSegments).receiveShadow=false
  const ribStart=11.55,ribEnd=36.2,ribY=(ribStart+ribEnd)/2,taper=1.34/(deck-11.5)
  const ribRadius=4-(ribY-10.9)*taper+.064
  for(const a of [Math.PI/4,3*Math.PI/4,5*Math.PI/4,7*Math.PI/4]){
   const rib=box(this.shaft,bronze,Math.sin(a)*ribRadius,ribY,Math.cos(a)*ribRadius,.10,(ribEnd-ribStart)*Math.hypot(1,taper),.081)
   rib.rotation.y=a;rib.rotateX(-Math.atan(taper));rib.castShadow=rib.receiveShadow=false
  }

  cylinder(this.gallery,ink,0,deck-2.6,0,8.75,2.85,3.12,ringSegments).receiveShadow=false
  cylinder(this.gallery,slate,0,deck-.82,0,gallery+.10,8.75,.46,ringSegments).receiveShadow=false
  cylinder(this.gallery,limestone,0,deck-.28,0,gallery+.12,gallery+.12,.56,ringSegments).receiveShadow=false
  cylinder(this.gallery,0xb6a697,0,deck+.018,0,gallery-.18,gallery-.18,.035,ringSegments)
  this.floorRing(this.gallery,6.16,.055,deck,bronze)
  this.floorRing(this.gallery,8.97,.045,deck,bronze)
  this.lightBand(this.gallery,gallery+.134,deck-.17,.032,cool)
  this.windows(this.gallery,gallery,deck,roof-.48)
  cylinder(this.gallery,ink,0,roof-.48,0,gallery+.08,gallery+.08,.22,ringSegments).receiveShadow=false
  this.lightBand(this.gallery,gallery+.094,roof-.47,.036,warm)
  const ceilingGlow=new T.RingGeometry(8.04,8.105,ringSegments).rotateX(Math.PI/2)
  mesh(this.gallery,ceilingGlow,fixturePaint(0xffe2ae,true),0,roof-.605,0).castShadow=false
  cylinder(this.terrace,limestone,0,roof-.24,0,gallery+.24,gallery+.24,.48,ringSegments).receiveShadow=false
  cylinder(this.terrace,0x9ca4a1,0,roof+.025,0,terrace-.14,terrace-.14,.048,ringSegments)
  this.floorRing(this.terrace,7.54,.067,roof,0xdbd4bb)
  this.floorRing(this.terrace,8.44,.045,roof,0xdbd4bb)
  this.windows(this.terrace,terrace,roof,roof+1.96,false,true)

  cylinder(this.terrace,ink,0,roof+4.0,0,1.84,2.08,.82,48).receiveShadow=false
  cylinder(this.terrace,limestone,0,roof+5.15,0,1.15,1.76,1.48,48).receiveShadow=false
  cylinder(this.terrace,slate,0,roof+11.52,0,.76,1.14,11.25,32).receiveShadow=false
  cylinder(this.terrace,limestone,0,roof+17.70,0,.65,.76,1.10,32).receiveShadow=false
  cylinder(this.terrace,ink,0,roof+20.56,0,.20,.49,4.61,24).receiveShadow=false
  this.lightBand(this.terrace,1.85,roof+4.15,.055,cool)
  this.lightBand(this.terrace,.75,roof+17.52,.07,warm)
  this.beacon=cylinder(this.terrace,signal,0,mast-.16,0,.135,.18,.32,20)
  this.beacon.castShadow=false

  for(const scope of observatoryScopes){
   const group=new T.Group();group.position.set(scope.x,scope.y,scope.z);group.rotation.y=scope.yaw
   const floor=scope.y===deck?this.gallery:this.terrace
   floor.add(group)
   cylinder(group,ink,0,.055,0,.33,.33,.11,20)
   cylinder(group,bronze,0,.64,0,.09,.12,1.12,18)
   const viewer=new T.Group();viewer.position.set(0,1.30,0);viewer.rotation.x=.19;group.add(viewer)
   box(viewer,ink,0,0,.06,.63,.25,.44)
   const info=new T.Group();info.position.set(0,.91,-.078);info.rotation.y=Math.PI;group.add(info)
   this.placard(info,scope.label,0,0,.03,.72,.17)
   for(const lens of [-.18,.18]){
    cylinder(viewer,slate,lens,0,.25,.12,.12,.25,24).rotation.x=Math.PI/2
    cylinder(viewer,0x83bac0,lens,0,.383,.088,.088,.015,20).rotation.x=Math.PI/2
   }
  }

  const landings=observatoryLevels.map((y,floor)=>{
   const landing=floor===0?this.root:floor===1?this.gallery:this.terrace
   for(const side of [-1,1]){
    box(landing,ink,side*2.21,y+1.75,1.53,1.52,3.5,.17)
    box(landing,bronze,side*1.50,y+1.6,1.63,.085,3.2,.065)
    box(landing,slate,side*1.65,y+1.75,-.055,.23,3.5,2.89)
   }
   box(landing,slate,0,y+1.75,-1.5,3.08,3.5,.26)
   return buildLanding(landing,y,landingNames[floor],{z:1.4,depth:.34,labelZ:1.582,labelW:1.7,width:320})
  })

  this.lift={...buildCabin(this.cabin,observatoryLevels.length),landings}
 }

 private floorRing(parent:T.Group,r:number,width:number,y:number,paint:number){
  const geometry=new T.RingGeometry(r,r+width,ringSegments).rotateX(-Math.PI/2)
  const ring=mesh(parent,geometry,paint,0,y+.062,0)
  ring.castShadow=false
 }

 private windows(parent:T.Group,r:number,bottom:number,top:number,entry=false,rail=false){
  for(const [i,panel] of observatoryRing(r).entries()){
   if(entry&&i===0)continue
   const {x,z,yaw,length}=panel
   const bay=new T.Group();bay.position.set(x,bottom,z);bay.rotation.y=yaw;parent.add(bay)
   const h=top-bottom,sill=rail?.18:.46,head=rail?.09:.21
   const pane=box(bay,glass,0,(h+sill-head)/2,0,length-.095,h-sill-head,.047)
   pane.castShadow=pane.receiveShadow=false
   const base=box(bay,ink,0,sill/2,0,length-.002,sill,.17)
   const cap=box(bay,rail?bronze:ink,0,h-head/2,0,length-.002,head,.16)
   const post=box(bay,rail?bronze:ink,-length/2,h/2,0,.095,h,.15)
   base.receiveShadow=cap.receiveShadow=post.receiveShadow=false
  }
 }

 private lightBand(parent:T.Group,r:number,y:number,height:number,paint:T.Material){
  const geometry=new T.CylinderGeometry(r,r,height,ringSegments,1,true)
  const band=mesh(parent,geometry,paint,0,y,0)
  band.receiveShadow=band.castShadow=false
 }

 private placard(parent:T.Group,label:string,x:number,y:number,z:number,w:number,h:number){
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),sign(label,'#24383f','#ffefd1',320,72))
  plate.position.set(x,y,z);parent.add(plate)
 }

 update(x:number,y:number,z:number,cab:MansionElevator|undefined,riding:boolean,now:number,dt:number,showCutaway:boolean){
  const {lobby,gallery,deck,roof}=observatory
  const distance=Math.hypot(x-observatory.x,z-observatory.z)
  const inLobby=distance<lobby&&y<4.55,inGallery=distance<gallery&&y>=deck-.18&&y<roof-.26
  this.lobbyRoof.visible=!showCutaway||!inLobby&&!riding
  this.shaft.visible=this.lobbyRoof.visible
  this.gallery.visible=!showCutaway||!inLobby&&(!riding||y>=deck-.4)
  this.terrace.visible=!showCutaway||!inLobby&&!inGallery&&(!riding||y>=roof-.2)
  this.lift.ceiling.visible=!showCutaway||!riding
  this.beacon.material=now%2800<340?signal:warm
  if(!cab)return
  animateLift(this.lift,cab,dt)
 }
}
