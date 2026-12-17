import * as T from 'three'
import {fixturePaint} from './InteriorLighting'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {estates,mansion,mansionRamp,mansionParts,mansionDoors,mansionBaths,mansionLift,mansionLiftPanel,mansionFurniture,mansionBays,mansionFixtures,mansionDesk,mansionStairs,mansionBedroomWall,mansionBedroomOpenings,mansionBookcase,mansionBookcaseDoor,insideMansion,garageGround} from '../../server/shared/mansion.mjs'
import {addGhost,fadeOccludingWall} from './Ghost'
import {box,cylinder,oval,textured,mesh} from '../core/shapes'
import {sign} from '../core/textures'
import {diningChair,modernBed,modernSofa} from './Furniture'
import {addMover} from './cull'
import {firstMansionDoor} from '../../server/shared/world.mjs'
import type {MansionState} from '../net/Network'

const stone=0xe1d5bf,graphite=0x263338,oak=0x956446,brass=0xcfae6c
const glass=new T.MeshStandardMaterial({color:0x88b8b8,roughness:.19,transparent:true,opacity:.49,depthWrite:false})
const chrome=new T.MeshStandardMaterial({color:0xbfd9da,metalness:.58,roughness:.24})
const warm=new T.MeshStandardMaterial({color:0xffefd2,emissive:0xffcc82,emissiveIntensity:.75})
// The bathroom mirrors' middle (a little low: in the U view a duck sees itself in it).
const mirrorY=1.66
const waterPaint=new T.MeshBasicMaterial({color:0x7ce8ff,transparent:true,opacity:.72,depthWrite:false})
const firePaint=new T.MeshBasicMaterial({color:0xff9246,transparent:true,opacity:.86,depthWrite:false})
const fireCore=new T.MeshBasicMaterial({color:0xffcf73,transparent:true,opacity:.88,depthWrite:false})
const tankGlass=new T.MeshStandardMaterial({color:0x6bbdbe,roughness:.25,transparent:true,opacity:.23,depthWrite:false})
const tankLight=new T.MeshBasicMaterial({color:0x91e7de})
const tvSky=new T.MeshBasicMaterial({color:0x53658b})
const tvSea=new T.MeshBasicMaterial({color:0x3f777b})
const tvSun=new T.MeshBasicMaterial({color:0xffba87})

// One piece of the 대저택's furniture (also used by the 솔바람 저택, Villas.ts): x, z in room units.
export function furnish(room:T.Object3D,item:{kind:string;y:number;w:number;d:number;yaw:number;seats:number},x:number,z:number){
 const furniture=new T.Group()
 furniture.userData.ghostInner=true;room.add(furniture);room=furniture
 if(item.kind==='sofa')modernSofa(room,x,item.y,z,item.yaw,item.w,item.d,item.seats,item.y>0?0xb2b9a6:undefined)
 else if(item.kind==='bed')modernBed(room,x,item.y,z,item.yaw,item.w,item.d,item.seats)
 else if(item.kind==='chair')diningChair(room,x,item.y,z,item.yaw)
 else if(item.kind==='table'||item.kind==='coffeeTable'){
  const coffee=item.kind==='coffeeTable',legs=coffee?.51:.84,h=item.y+legs
  box(room,coffee?0xad7752:0x71523d,x,h-.06,z,item.w*2,.12,item.d*2)
  for(const a of [-1,1])for(const b of [-1,1])box(room,graphite,x+a*(item.w-.23),item.y+(legs-.12)/2,z+b*(item.d-.13),.12,legs-.12,.14)
  if(coffee){
   const alongX=item.w>=item.d,spread=Math.max(item.w,item.d)*.47
   const bookX=x-(alongX?spread:0),bookZ=z-(alongX?0:spread)
   const cupX=x+(alongX?spread:0),cupZ=z+(alongX?0:spread)
   box(room,0x386c68,bookX,h+.028,bookZ,.49,.056,.34).rotation.y=.17
   box(room,0xe6d7b8,bookX+.03,h+.077,bookZ-.015,.37,.042,.28).rotation.y=-.09
   cylinder(room,0xe9d4b1,cupX,h+.014,cupZ,.18,.16,.028,20)
   cylinder(room,0xab6053,cupX,h+.101,cupZ,.107,.079,.146,20)
   cylinder(room,0x603e34,cupX,h+.173,cupZ,.083,.083,.008,20)
  }else{
   box(room,0xa98568,x,h+.009,z,1.32,.018,.41)
   for(const side of [-1,1])for(const end of [-1,1]){
    const px=x+side*item.w*.45,pz=z+end*(item.d-.2)
    cylinder(room,0xf4efe4,px,h+.012,pz,.15,.12,.02,18)
    cylinder(room,0xcfe3ea,px+side*.2,h+.06,pz-end*.06,.04,.035,.11,10)
   }
   cylinder(room,0xe7decb,x,h+.135,z,.12,.19,.25,18)
   for(let i=0;i<5;i++)oval(room,i%2?0x637f59:0x829778,x+Math.cos(i*2.4)*.16,h+.33+i*.035,z+Math.sin(i*2.4)*.15,.085,.17,.085)
  }
 }else if(item.kind==='wardrobe'){
  box(room,0x76503c,x,item.y+1.11,z,item.w*2,2.22,item.d*2)
  for(const side of [-1,1]){
   box(room,oak,x+side*item.w/2,item.y+1.16,z+item.d+.022,item.w-.07,2.01,.052)
   box(room,brass,x+side*.12,item.y+1.1,z+item.d+.073,.05,.36,.075)
  }
 }else if(item.kind==='nightstand'){
  box(room,oak,x,item.y+.31,z,item.w*2,.54,item.d*2)
  box(room,brass,x,item.y+.43,z+item.d+.024,.19,.04,.047)
  cylinder(room,fixturePaint(brass),x,item.y+.73,z,.045,.065,.30,12)
  cylinder(room,fixturePaint(0xffefd2,true),x,item.y+.95,z,.15,.245,.27,18)
 }else{
  const unit=new T.Group();unit.position.set(x,item.y,z);unit.rotation.y=item.yaw;room.add(unit)
  if(item.kind==='fridge'){
   const seam=1.49,doorWidth=item.w*2-.05,doorZ=item.d-.045
   box(unit,graphite,0,1.18,-.035,item.w*2,2.36,item.d*2-.07)
   box(unit,chrome,0,(seam-.022)/2,doorZ,doorWidth,seam-.022,.09)
   box(unit,chrome,0,(seam+.022+2.36)/2,doorZ,doorWidth,2.36-seam-.022,.09)
   for(const height of [1.8,.98])box(unit,graphite,item.w-.17,height,item.d+.027,.07,.36,.057)
  }else{
   box(unit,0x465952,0,.49,0,item.w*2,.97,item.d*2)
   box(unit,0xe6ded1,0,1.02,0,item.w*2+.15,.12,item.d*2+.13)
   for(let d=-item.w+.7;d<item.w-.3;d+=.9){
    box(unit,0x54675d,d,.48,item.d-.008,.79,.73,.048)
    box(unit,brass,d,.76,item.d+.025,.32,.045,.05)
   }
  }
 }
}

// A fixture that switches on with E (water, fire, lamp, TV…): its fittings, and its effect group
// (hidden until switched on) returned. origin: the building's corner the room is drawn from.
export function buildFixture(room:T.Object3D,f:{kind:string;x:number;y:number;z:number;yaw?:number},origin:{x:number;z:number},
 out:{aquariumFish:T.Group[];mirrors:{glass:Reflector;x:number;y:number;z:number}[]}){
 const g=new T.Group(),fx=new T.Group()
 g.userData.ghostInner=true
 g.position.set(f.x-origin.x,f.y,f.z-origin.z);room.add(g);g.add(fx);fx.visible=false
 g.rotation.y=f.yaw??0
  if(f.kind==='musicBox'){
   cylinder(g,0x3e4149,0,.49,0,.38,.59,.94,16)
   cylinder(g,brass,0,.98,0,.57,.57,.11,24)
   cylinder(g,0x264050,0,1.08,0,.38,.45,.16,20)
   const ornament=new T.Mesh(new T.IcosahedronGeometry(.21,1),warm)
   ornament.position.y=1.61;fx.add(ornament)
   for(let i=0;i<9;i++){
    const star=new T.Mesh(new T.OctahedronGeometry(i%3?.047:.075),i%2?warm:waterPaint)
    fx.add(star)
   }
  }else if(f.kind==='fire'){
   box(g,0x6b5546,0,.08,0,2.98,.16,1.24)
   box(g,graphite,0,.59,-.39,2.75,1,.41)
   for(const side of [-1,1])box(g,0xb29275,side*1.27,.59,.07,.27,1,.96)
   box(g,0xd6c5ac,0,1.10,0,2.94,.16,1.15)
   for(let i=0;i<6;i++){
    const log=cylinder(g,0x6d4c3a,(i-2.5)*.29,.25+(i%2)*.12,.13,.075,.092,.57,10)
    log.rotation.set(Math.PI/2,0,(i%3-1)*.49)
   }
   for(let i=0;i<9;i++){
    const flame=oval(fx,i%2?firePaint:fireCore,(i-4)*.20,.43+(i%3)*.08,.19+(i%2)*.14,.14,.29,.13)
    flame.castShadow=false
   }
  }else if(f.kind==='readingLamp'){
   cylinder(g,fixturePaint(graphite),0,.054,0,.28,.28,.108,24)
   cylinder(g,fixturePaint(brass),0,.91,0,.038,.045,1.72,16)
   cylinder(g,fixturePaint(0xb99470),0,1.75,0,.19,.30,.34,24)
   cylinder(fx,fixturePaint(0xffefd2,true),0,1.745,0,.194,.304,.348,24).castShadow=false
   const bulb=new T.PointLight(0xffc884,18,9,2)
   bulb.position.set(0,1.55,0);fx.add(bulb)
  }else if(f.kind==='aquarium'){
   box(g,0x55473d,0,.40,0,2.56,.80,1.24)
   for(const side of [-1,1]){
    box(g,oak,side*.63,.44,.626,1.19,.61,.044)
    box(g,brass,side*.17,.49,.66,.16,.036,.047)
   }
   box(g,graphite,0,.82,0,2.57,.10,1.25)
   for(const side of [-1,1]){
    box(g,graphite,0,1.91,side*.58,2.55,.11,.09)
    box(g,graphite,side*1.23,1.91,0,.09,.11,1.08)
    box(g,tankGlass,0,1.37,side*.58,2.48,1.04,.035).castShadow=false
    box(g,tankGlass,side*1.23,1.37,0,.035,1.04,1.19).castShadow=false
   }
   box(g,tankGlass,0,1.77,0,2.43,.018,1.12).castShadow=false
   box(g,0xcaac78,0,.89,0,2.44,.07,1.14)
   for(const [x,z] of [[-.9,-.26],[-.57,.31],[.83,-.13]]){
    oval(g,0x68726d,x,.95,z,.17,.105,.14)
    for(let j=0;j<3;j++)oval(g,j%2?0x76a575:0x448a71,x+(j-1)*.05,1.10+j*.095,z,.055,.19,.045).rotation.z=(j-1)*.41
   }
   for(const color of [0xe78448,0xefbb60,0xb2d2e1]){
    const fish=new T.Group();g.add(fish);out.aquariumFish.push(fish)
    oval(fish,color,0,0,0,.128,.065,.042)
    oval(fish,color,-.128,0,0,.063,.078,.019)
    oval(fish,graphite,.07,.021,.032,.014,.014,.014)
   }
   box(fx,tankLight,0,1.852,.51,2.39,.028,.075).castShadow=false
   const light=new T.PointLight(0x73ded5,10,3.6,2)
   light.position.set(0,1.55,.31);fx.add(light)
  }else if(f.kind==='television'){
   box(g,oak,0,.35,0,2.84,.70,.98)
   box(g,0x6d5140,0,.43,.499,2.64,.33,.048)
   for(const x of [-.62,.62])box(g,brass,x,.45,.536,.24,.04,.045)
   for(const x of [-.70,.70])box(g,graphite,x,.745,-.04,.27,.10,.34)
   box(g,graphite,0,1.38,-.12,2.61,1.22,.18)
   box(g,0x172533,0,1.38,-.023,2.49,1.10,.025)
   box(fx,tvSky,0,1.38,-.005,2.46,1.075,.018).castShadow=false
   box(fx,tvSea,0,1.11,.010,2.46,.535,.013).castShadow=false
   oval(fx,tvSun,-.58,1.61,.009,.18,.18,.018).castShadow=false
   for(let i=0;i<3;i++)box(fx,tankLight,-.65+i*.47,1.01+i*.10,.023,.27,.014,.012).castShadow=false
  }else if(f.kind==='shower'){
   box(g,stone,0,.042,0,2.24,.09,2.28)
   box(g,glass,-.99,1.11,0,.08,2.2,2.12).castShadow=false
   box(g,glass,1.05,1.11,-.31,.07,2.2,1.5).castShadow=false
   box(g,0x617b7d,0,1.20,-1.04,2.1,2.4,.12)
   for(const h of [.56,1.72])box(g,chrome,0,h,-.945,.14,.13,.19)
   cylinder(g,chrome,0,1.24,-.86,.055,.055,1.99,16)
   box(g,chrome,0,.94,-.83,.46,.095,.15)
   cylinder(g,chrome,.22,.97,-.82,.072,.072,.13,12)
   cylinder(g,0x667779,0,.096,.22,.13,.13,.025,16)
   cylinder(g,chrome,0,2.17,-.36,.29,.31,.075,20)
   box(g,chrome,0,2.23,-.64,.06,.06,.6)
   for(let i=0;i<26;i++)box(fx,waterPaint,Math.sin(i*2.4)*.31,.6,Math.cos(i*2.4)*.29-.36,.018,.18,.018)
  }else{
   const sink=f.kind==='sink'
   if(sink){
    box(g,oak,0,.5,-.24,1.84,1,.86)
    box(g,chrome,0,mirrorY,-.57,1.59,1.1,.08)
    box(g,0x97b8be,0,mirrorY,-.51,1.48,1.03,.04)
    const glass=new Reflector(new T.PlaneGeometry(1.44,.99),{textureWidth:512,textureHeight:352,color:0xb8c4c6,clipBias:.003})
    glass.position.set(0,mirrorY,-.487);glass.visible=false;g.add(glass)
    const [mx,mz]=[f.x-Math.sin(f.yaw??0)*.49,f.z-Math.cos(f.yaw??0)*.49]
    out.mirrors.push({glass,x:mx,y:f.y,z:mz})
    box(g,fixturePaint(0xffefd2,true),0,mirrorY+.62,-.48,1.32,.065,.10)
    for(const handle of [-.42,.42])box(g,chrome,handle,.77,.205,.31,.04,.044)
   }
   box(g,0xf9f2e8,0,1.01,0,1.48,.18,.76);box(g,0x546b6d,0,1.109,.03,1.14,.022,.48)
   box(g,chrome,0,1.278,-.22,.081,.31,.08);box(g,chrome,0,1.424,-.09,.073,.072,.31)
   for(let i=0;i<6;i++)box(fx,waterPaint,Math.sin(i)*.055,1.15,.017+Math.cos(i)*.034,.027,.09,.025)
  }
 return fx
}

// A switched-on fixture's effect moving (flames, water, the TV's waves, the music box's stars).
export function animateFixture(kind:string,effect:T.Object3D,now:number){
 if(kind==='television'){
  for(let n=3;n<6;n++)effect.children[n].position.x=-.65+(n-3)*.47+Math.sin(now*.0016+n)*.19
  return
 }
 if(kind==='musicBox'){
  effect.rotation.y=now*.00065
  effect.children.forEach((star,k)=>{
   star.rotation.z=now*.002+k
   if(!k)return
   const a=k*2.4;star.position.set(Math.cos(a)*(.53+k*.12),1.38+(k%4)*.37+Math.sin(now*.002+k)*.13,Math.sin(a)*(.44+k*.054))
  })
  return
 }
 effect.children.forEach((drop,k)=>{
  const phase=(now*.0018+k*.139)%1
  if(kind==='fire'){drop.scale.y=.16+.12*Math.sin(phase*6.283)**2;return}
  const shower=kind==='shower'
  drop.position.y=shower?2.0-phase*1.83:1.39-phase*.27
 })
}

export class Mansion{
 private readonly root=new T.Group()
 private readonly levels=[new T.Group(),new T.Group(),new T.Group(),new T.Group()]
 private readonly fronts=[new T.Group(),new T.Group(),new T.Group()]
 private readonly upperEastGlazing=new T.Group()
 private readonly lamps:T.PointLight[]=[]
 private readonly effects:T.Group[]=[]
 readonly aquariumFish:T.Group[]=[]
 private readonly landings:{leaves:T.Mesh[];lamps:T.Mesh[]}[]=[]
 private readonly bathDoors:T.Group[]=[]
 private readonly cabin=new T.Group()
 private readonly cabinRoof=new T.Group()
 private readonly cabinDoors:T.Mesh[]
 private readonly cabinIndicators:T.Mesh[]=[]
 private readonly cabinDoorPaint=chrome.clone()
 private readonly cabinNearWalls:T.Mesh[]=[]
 private readonly slidingShelf=new T.Group()
 private readonly studyCutaway=new T.Group()
 // The bathroom mirrors: real reflections, drawn only in the U (3D) view when you stand near one
 // (each one re-draws the scene, so they stay off otherwise).
 readonly mirrors:{glass:Reflector;x:number;y:number;z:number}[]=[]
 private readonly copies:Mansion[]=[]
 constructor(scene:T.Scene,private site=estates[0]){
  const root=this.root;root.position.set(site.x,0,site.z);root.add(...this.levels)
  this.fronts.forEach((group,index)=>this.levels[index].add(group))
  this.levels[2].add(this.studyCutaway,this.upperEastGlazing)
  scene.add(root);addMover(root,47)
  addGhost([root],{x:site.x,z:site.z,w:mansion.w,d:mansion.d,yaw:0,top:mansion.roof+1})
  for(const p of mansionParts){
   const x=p.x-mansion.x,z=p.z-mansion.z,h=p.top-p.bottom,y=(p.bottom+p.top)/2
   const group=p.kind==='front'?this.fronts[p.level+1]:this.levels[p.level+1]
   if(p.kind==='shell'||p.kind==='front'){
    const across=p.w>p.d,span=2*Math.max(p.w,p.d),segments=Math.max(1,Math.round(span/3.15)),step=span/segments
    const glazing=p.kind==='shell'&&p.level===1&&!across&&x>0?this.upperEastGlazing:group
    const wall=(along:number,at:number,width:number,height:number,paint:number|T.Material,depth:number,parent=glazing)=>{
     const panel=box(parent,paint,x+(across?along:0),at,z+(across?0:along),across?width:depth,height,across?depth:width)
     panel.receiveShadow=false
     if(paint===glass)panel.castShadow=false
    }
    wall(0,p.bottom+.28,span,.56,stone,.32,group);wall(0,p.top-.34,span,.68,stone,.32)
    const windowHeight=h-1.24,windowY=p.bottom+.56+windowHeight/2
    // Fit each pane between the stone bands. The mullions sit proud of the glass.
    for(let i=0;i<segments;i++){
     const edge=i*step-span/2
     const paneStart=edge+(i===0?.104:.052),paneEnd=edge+step-(i===segments-1?.104:.052)
     wall((paneStart+paneEnd)/2,windowY,paneEnd-paneStart,windowHeight,glass,.075)
     wall(edge+(i===0?.052:0),windowY,.104,windowHeight,graphite,.203)
     if(i===segments-1)wall(edge+step-.052,windowY,.104,windowHeight,graphite,.203)
    }
   }else if(p.kind==='privacy'){
    box(group,stone,x,y,z,p.w*2,h,p.d*2)
    box(group,graphite,x-.18,p.top-.3,z,.09,.16,p.d*2)
   }else if(p.kind==='bathWall'){
    textured(group,'tile',x,y,z,p.w*2,h,p.d*2,{color:p.level?0xd4e7de:0xdde1ea}).receiveShadow=false
   }else if(p.kind==='partition'&&p.level===1){
    box(group,0xe8dfd1,x,y,z,p.w*2,h,p.d*2).receiveShadow=false
    if(p.bottom===mansion.upper){
     const across=p.w>p.d
     box(group,oak,x,p.bottom+.075,z,p.w*2+(across?-.014:.043),.15,p.d*2+(across?.043:-.014))
    }
   }else if(p.kind==='stairGuard'){
    const across=p.w>p.d,span=2*Math.max(p.w,p.d)
    const rail=(at:number,width:number,paint:number|T.Material,height:number)=>{
     const panel=box(group,paint,x,at,z,across?span:width,height,across?width:span)
     if(paint===glass)panel.castShadow=panel.receiveShadow=false
    }
    rail(y,.07,glass,h-.14)
    rail(p.top-.035,.13,oak,.07)
    rail(p.bottom+.052,.09,graphite,.105)
    for(const along of [-span/2+.07,0,span/2-.07]){
     box(group,graphite,x+(across?along:0),y,z+(across?0:along),.09,h,.09)
    }
   }else if(p.kind==='studyWall'){
    const cut=Math.max(p.bottom,mansion.upper+.93)
    if(p.bottom<cut)box(group,0x776c62,x,(p.bottom+cut)/2,z,p.w*2,cut-p.bottom,p.d*2).receiveShadow=false
    box(this.studyCutaway,0x776c62,x,(cut+p.top)/2,z,p.w*2,p.top-cut,p.d*2).receiveShadow=false
   }else if(p.kind==='lift'){
    if(p.d>p.w&&x>12){
     box(group,0x3e4545,x,p.bottom+.42,z,p.w*2,.84,p.d*2)
     this.cabinNearWalls.push(box(group,0x3e4545,x,p.bottom+(.84+h)/2,z,p.w*2,h-.84,p.d*2))
    }else box(group,0x3e4545,x,y,z,p.w*2,h,p.d*2)
   }else if(p.kind==='slab'){
    textured(group,'wood',x,y,z,p.w*2,h,p.d*2,{color:0xe4c29b})
   }else{
    const paint=p.kind==='roof'?graphite:p.kind==='garageFloor'?0x50585b:p.kind==='retaining'?0x7d817a:p.kind==='step'?oak:stone
    box(group,paint,x,y,z,p.w*2,h,p.d*2)
   }
  }
  // Limestone fascia and the floating entry canopy.
  for(const y of [4.11,8.18])for(const z of [-13.27,13.27])box(this.levels[y<5?1:3],stone,0,y,z,34.85,.28,.19)
  const rooftop=this.levels[3]
  for(const side of [-1,1]){
   box(rooftop,0x404a49,side*17.15,8.59,0,.24,.38,26.8)
   box(rooftop,0x404a49,0,8.59,side*13.18,34.4,.38,.26)
  }
  box(rooftop,0x718784,-5,8.43,-2,9,.12,5)
  for(let i=0;i<5;i++)box(rooftop,0x2b414a,-8.6+i*1.8,8.51,-2,1.72,.11,4.9)
  const entry=this.levels[1]
  box(entry,graphite,0,3.5,14.32,7.7,.27,3.5)
  box(entry,warm,0,3.34,14.38,6.8,.042,.14)
  for(const x of [-3.31,3.31]){
   box(entry,graphite,x,1.67,15.2,.16,3.34,.18)
   box(entry,0x7c8074,x*1.68,.38,14.6,1.6,.76,1.32)
   oval(entry,0x3d6851,x*1.68,.99,14.6,.58,.69,.56)
  }
  for(const x of [-12.5,-9,-5.5,6.8,10.5,14.2])for(let i=0;i<8;i++)box(this.fronts[2],oak,x+(i-3.5)*.26,6.06,13.32,.105,3.52,.18)
  for(const z of [14.3,15.05,15.8,16.55])box(entry,0xbcb4a4,0,-.035,z,4.8,.07,.72)
  for(const [x,z] of [[-14,15.7],[-10.2,15.7],[5,14.9],[-15.85,10.65],[15.85,-11.7]]){
   const room=z>12?entry:this.levels[1]
   cylinder(room,0x68675d,x,.32,z,.59,.68,.64,16)
   for(let i=0;i<6;i++)oval(room,i%2?0x426956:0x5d8262,x+Math.cos(i*2.4)*.34,.91+i*.13,z+Math.sin(i*2.4)*.34,.31,.43,.32)
  }
  this.buildStairs(entry)
  this.buildGarage()
  for(const item of mansionFurniture)furnish(this.levels[item.y>0?2:1],item,item.x-mansion.x,item.z-mansion.z)
    for(const [x,y,z,w,d] of [[-9.15,0,6.18,8.55,7.35],[-9,mansion.upper,-9.57,5.18,5.64],[6.95,mansion.upper,-9.72,3.95,5.25],[13.73,mansion.upper,9.79,4.72,4.92],[0,0,10.9,3.8,2.75]]){
   const room=this.levels[y>0?2:1]
   box(room,0x796558,x,y+.018,z,w,.036,d)
   box(room,0xcdb18e,x,y+.04,z,w-.25,.022,d-.25)
   for(const side of [-1,1])box(room,0x405d60,x+side*(w/2-.28),y+.054,z,.08,.023,d-.2)
  }
  box(entry,oak,-10.15,2.24,-3.26,2.65,1.12,.16)
  box(entry,0xf2dcc0,-10.15,2.24,-3.16,2.48,.95,.05)
  for(const [x,y,w,h,color] of [[-10.73,2.15,.47,.36,0x7c8c76],[-10.16,2.38,.31,.38,0xc38269],[-9.69,2.17,.44,.41,0xd6a26e]]){
   oval(entry,color,x,y,-3.115,w,h,.032)
  }
  this.buildLibrary()
  for(const y of [0,mansion.upper])for(const x of [-12,11]){
   if(y===0&&x===-12)continue
   textured(this.levels[y>0?2:1],'wood',x,y+1.41,-12.67,2.95,1.13,.12,{color:0x735746})
   box(this.levels[y>0?2:1],0x547873,x,y+1.41,-12.58,2.64,.88,.08)
   box(this.levels[y>0?2:1],brass,x-.49,y+1.59,-12.522,1.12,.2,.025)
  }
  this.buildBaths()
  for(const opening of mansionBedroomOpenings){
   const [left,right]=opening,room=this.levels[2],y=mansion.upper
   for(const x of [left,right])box(room,oak,x,y+1.39,mansionBedroomWall,.13,2.78,.374)
   box(room,oak,(left+right)/2,y+2.82,mansionBedroomWall,right-left+.13,.13,.405)
  }
  this.buildLandings()
  box(entry,0x262d30,13.3,1.097,7.04,1.48,.035,.82)
  for(const x of [12.98,13.62])for(const z of [6.84,7.24])cylinder(entry,0x9f9c91,x,1.12,z,.115,.115,.025,16)
  mansionFixtures.forEach(f=>this.makeFixture(f))
  for(const y of [mansion.basement,0,mansion.upper]){
   const lamp=new T.PointLight(y<0?0xc1e3ff:0xffe0b0,0,22,1.8)
   lamp.position.set(0,y+3.2,1);root.add(lamp);this.lamps.push(lamp)
  }
  root.add(this.cabin);this.cabinDoors=this.buildCabin()
  if(!site.index)for(const other of estates.slice(1))this.copies.push(new Mansion(scene,other))
 }

 private buildStairs(entry:T.Group){
  const {left,right,start,end,count}=mansionStairs
  const run=start-end,rise=mansion.upper
  for(const x of [left+.16,right-.16]){
   for(let i=0;i<count;i++){
    const z=start-(i+.5)*run/count,y=(i+1)*rise/count
    box(entry,graphite,x,y+.39,z,.075,.78,.075)
   }
   const rail=box(entry,oak,x,rise/2+.88,(start+end)/2,.12,.105,Math.hypot(run,rise))
   rail.rotation.x=Math.atan2(rise,run)
  }
 }

 private buildLibrary(){
  const room=this.levels[2],{x,z}=mansionBookcase
  const y=mansion.upper
  room.add(this.slidingShelf)
  for(const [i,slot] of [x-1.46,x,x+1.46,x+2.92].entries()){
   const movable=i===1
   const shelf=movable?this.slidingShelf:new T.Group()
   shelf.position.set(slot,y,z-.18)
   if(!movable)this.studyCutaway.add(shelf)
   box(shelf,oak,0,1.19,.06,1.43,2.38,.43)
   for(let row=0;row<4;row++){
    box(shelf,0x775944,0,.24+row*.55,-.208,1.40,.09,.45)
    for(let b=0;b<5;b++)box(shelf,[0x7d4241,0x568481,0xc2a368][(row+b+i)%3],-.5+b*.22,.43+row*.55,-.247,.112,.26+.08*((b+row)%2),.27)
   }
   if(movable)box(shelf,brass,.44,1.13,-.397,.04,.19,.032)
  }
  const rug=box(room,0x3e474c,7.78,y+.018,11.62,4.68,.035,2.13)
  rug.receiveShadow=false
  for(const sx of [5.52,10.04])box(room,0x9c7e55,sx,y+.039,11.62,.044,.009,2.01)
  box(room,0x525352,7.94,y+.37,12.79,5.54,.74,.15)
  box(room,oak,7.94,y+.76,12.77,5.53,.088,.20)
  cylinder(room,fixturePaint(graphite),10.31,y+.055,12.38,.27,.27,.11,16)
  cylinder(room,fixturePaint(brass),10.31,y+.82,12.38,.038,.038,1.57,12)
  cylinder(room,fixturePaint(0xffefd2,true),10.31,y+1.65,12.38,.20,.32,.23,18)
 }

 private buildLandings(){
  for(let i=0;i<3;i++){
   const door=mansionDoors[i],room=this.levels[i],x=door.x-mansion.x,z=door.z-mansion.z,y=door.bottom
   // Wall pockets conceal the sliding leaves as they retract beyond the opening.
   for(const side of [-1,1]){
    box(room,graphite,x+side*2.23,y+1.75,z+.085,1.55,3.5,.32)
    box(room,chrome,x+side*1.49,y+1.65,z+.29,.09,3.3,.15)
    box(room,oak,x+side*1.44,y+1.55,z-1.47,.09,3.1,2.42)
   }
   box(room,graphite,x,y+3.37,z+.1,3.02,.26,.38)
   const leaves=[-1,1].map(side=>box(room,chrome,x+side*.73,y+1.61,z-.08,1.45,3.22,.14))
   box(room,graphite,x+1.74,y+1.24,z+.28,.35,.6,.07)
   const lamps=[0,1,2].map(n=>box(room,chrome,x+(n-1)*.22,y+3.37,z+.31,.15,.08,.04))
   lamps.push(box(room,warm,x+1.74,y+1.24,z+.34,.13,.14,.05))
   if(i===2){
    const plaque=new T.Mesh(new T.PlaneGeometry(2.18,.34),sign('2F  라운지','#263338','#fff0c7',384,64))
    plaque.position.set(x,y+3.68,z+.30);room.add(plaque)
    box(room,0x84796a,x,y+.012,z+1.45,3.1,.024,2.27).castShadow=false
    for(const side of [-1,1])box(room,brass,x+side*1.46,y+.029,z+1.46,.041,.012,2.10).castShadow=false
   }
   this.landings.push({leaves,lamps})
  }
 }

 private buildBaths(){
  mansionBaths.forEach((bath,i)=>{
   const {left,right,back,front,y,doorX}=bath,room=this.levels[i+1]
   textured(room,'tile',(left+right)/2,y+.027,(back+front)/2,right-left,.055,front-back,{color:i?0xaccec5:0xb7cdd7})
   for(const side of [-1,1])box(room,oak,doorX+side*1.02,y+1.4,front,.1,2.8,.44)
   box(room,oak,doorX,y+2.8,front,2.12,.12,.44)
   const leaf=new T.Group();leaf.position.set(doorX,y,front);room.add(leaf);this.bathDoors.push(leaf)
   textured(leaf,'wood',0,1.36,0,1.96,2.72,.11,{color:0xab8166})
   for(const side of [-1,1])box(leaf,chrome,-.74,1.18,side*.065,.09,.25,.027)
   const x=left+1.45,z=front-1.33
   cylinder(room,0xe1e9e5,x,y+.22,z,.29,.4,.4,20)
   oval(room,0xf6f7f0,x,y+.46,z,.47,.22,.62)
   oval(room,0x9baeb0,x,y+.635,z+.05,.31,.047,.40)
   box(room,0xecf1ed,x,y+.71,z-.52,.86,.82,.32)
   box(room,chrome,x+.17,y+1.13,z-.52,.14,.04,.085)
  })
 }

 private buildGarage(){
  const garage=this.levels[0],y=mansion.basement
  for(const [i,bay] of mansionBays.entries()){
   const x=bay.x-mansion.x,z=bay.z-mansion.z
   box(garage,0x626e73,x,y+.015,z,bay.w*2,.03,bay.d*2)
   for(const side of [-1,1])box(garage,0xe8cd85,x+side*bay.w,y+.038,z,.095,.024,bay.d*2)
   box(garage,0xe8cd85,x,y+.038,z-Math.cos(bay.yaw)*(bay.d-.06),bay.w*2,.024,.1)
   const plaque=new T.Mesh(new T.PlaneGeometry(1.06,.75),sign(String(i+1),'#566873','#fff1bc',160,110))
   plaque.rotation.x=-Math.PI/2;plaque.position.set(x,y+.043,z+Math.cos(bay.yaw)*2.75);garage.add(plaque)
  }
  const deskX=mansionDesk.x-mansion.x
  box(garage,graphite,deskX-1,y+.61,0,1.52,1.22,.62)
  box(garage,chrome,deskX-1,y+1.3,0,1.56,.14,.66)
  const signBoard=new T.Mesh(new T.PlaneGeometry(2.2,.7),sign('차량 호출','#263f4a','#e5f6e8',320,100))
  signBoard.position.set(deskX-1,y+1.89,.34);garage.add(signBoard)
  const {x,w,foot,mouth}=mansionRamp,center=x-mansion.x
  const ribbon=(offset:number,half:number,raise:number,color:number)=>{
   const verts:number[]=[],indices:number[]=[]
   for(let z=foot;z<=mouth;z++){
    const h=garageGround(x,z)+raise,i=verts.length/3
    verts.push(offset-half,h,z-mansion.z,offset+half,h,z-mansion.z)
    if(i)indices.push(i-2,i,i-1,i-1,i,i+1)
   }
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));geometry.setIndex(indices);geometry.computeVertexNormals()
   mesh(garage,geometry,color,center,0,0)
  }
  ribbon(0,w,.005,0x747777)
  for(const side of [-1,1]){
   ribbon(side*(w-.52),.065,.019,0xe2b65b)
   for(let z=foot+1.5;z<mouth;z+=4)box(garage,warm,center+side*(w-.17),garageGround(x,z)+.12,z-mansion.z,.09,.14,.51)
  }
  for(const z of [foot+.9,mouth-.9]){
   const h=garageGround(x,z)
   box(garage,graphite,center,h+.017,z-mansion.z,w*2-.45,.03,.20)
   for(let offset=-w+.45;offset<w-.32;offset+=.26)
    box(garage,chrome,center+offset,h+.038,z-mansion.z,.065,.024,.18)
  }
 }

 private makeFixture(f:typeof mansionFixtures[number]){
  this.effects.push(buildFixture(this.levels[f.y>0?2:1],f,mansion,this))
 }

 // U view near a bathroom mirror: that mirror reflects (at most the nearest one).
 // (also the 솔바람 저택s' mirrors: more). y: each mirror's floor.
 setMirrors(on:boolean,x:number,y:number,z:number,more:readonly {glass:Reflector;x:number;y:number;z:number}[]=[]){
  const all=[...this.mirrors,...this.copies.flatMap(c=>c.mirrors.map(m=>({...m,x:m.x+c.site.dx,z:m.z+c.site.dz}))),...more]
  let best=-1,bestFar=6
  if(on)all.forEach((m,i)=>{const far=Math.hypot(m.x-x,m.z-z);if(Math.abs(m.y-y)<2&&far<bestFar){best=i;bestFar=far}})
  all.forEach((m,i)=>m.glass.visible=i===best)
 }
 setViewer(x:number,y:number,z:number,state:MansionState,doors:readonly number[],now:number,dt:number,showCutaway:boolean,night:number){
  for(const c of this.copies)c.setViewer(x,y,z,state,doors,now,dt,showCutaway,night)
  const {dx,dz,index,id}=this.site
  x-=dx;z-=dz
  const firstDoor=firstMansionDoor+index*mansionDoors.length
  const cab=state.estateLifts?.[index]??state.elevator
  if(cab){
   this.cabin.position.y=cab.phase==='moving'?T.MathUtils.damp(this.cabin.position.y,cab.y,18,dt):cab.y
   const opening=cab.opening
   this.cabinDoors.forEach((door,i)=>door.position.x=(i?1:-1)*(.72+1.43*opening))
   this.cabinIndicators.forEach((lamp,i)=>lamp.material=i===cab.floor||cab.queue.includes(i)||cab.target===i?warm:chrome)
  }
  const riding=state.lift&&(state.liftSite??'mansion')===id
  const cutCabin=showCutaway&&riding
  this.cabin.visible=!!riding||y<=this.cabin.position.y+3.26
  this.cabinRoof.visible=!cutCabin
  this.cabinNearWalls.forEach(wall=>{wall.visible=!cutCabin})
  this.cabinDoorPaint.opacity=cutCabin&&state.lift?.phase==='moving'?.4:1
  this.cabinDoorPaint.transparent=this.cabinDoorPaint.opacity<1
  this.cabinDoorPaint.depthWrite=!this.cabinDoorPaint.transparent
  this.landings.forEach(({leaves,lamps},floor)=>{
   const opening=cab?.floor===floor?cab.opening:0
   leaves.forEach((leaf,i)=>leaf.position.x=T.MathUtils.damp(leaf.position.x,12+(i?1:-1)*(.73+1.45*opening),18,dt))
   lamps.forEach((lamp,i)=>lamp.material=(i===3?(cab?.queue.includes(floor)||cab?.target===floor||cab?.floor===floor&&cab.phase!=='idle'):i===cab?.floor)?warm:chrome)
  })
  this.bathDoors.forEach((door,i)=>{
   door.position.x=T.MathUtils.damp(door.position.x,mansionBaths[i].doorX+(doors[firstDoor+3+i]?2:0),10,dt)
  })
  const shelfOpen=!!doors[firstDoor+mansionBookcaseDoor]
  this.slidingShelf.position.x=T.MathUtils.damp(this.slidingShelf.position.x,mansionBookcase.x-(shelfOpen?1.49:0),9,dt)
  this.slidingShelf.position.z=T.MathUtils.damp(this.slidingShelf.position.z,mansionBookcase.z+(shelfOpen?.37:-.18),14,dt)
  const inside=insideMansion(x,z)&&y<mansion.roof-.22,basement=inside&&garageGround(x,z)<0&&y<-.38
  const upstairs=inside&&y>=mansion.upper-.18
  fadeOccludingWall(this.studyCutaway,showCutaway&&upstairs,x+dx,y,z+dz)
  this.levels[1].visible=!showCutaway||!basement
  this.levels[2].visible=!showCutaway||!basement&&(!inside||upstairs)
  this.levels[3].visible=!showCutaway||!inside&&!basement
  for(const [index,front] of this.fronts.entries())fadeOccludingWall(front,showCutaway&&inside&&!basement&&index===(upstairs?2:1),x+dx,y,z+dz)
  fadeOccludingWall(this.upperEastGlazing,showCutaway&&upstairs,x+dx,y,z+dz)
  this.lamps.forEach((light,i)=>light.intensity=inside&&i===(basement?0:y>=mansion.upper-.18?2:1)?47*(basement?1:night):0)
  this.aquariumFish.forEach((fish,i)=>{
   const phase=now*.00081+i*2.1
   fish.position.set(Math.sin(phase)*.89,1.19+i*.142+Math.sin(phase*2)*.049,Math.cos(phase)*.29)
   fish.rotation.y=Math.atan2(Math.sin(phase)*.29,Math.cos(phase)*.89)
  })
  this.effects.forEach((effect,i)=>{
   effect.visible=!!state.water[index*mansionFixtures.length+i]
   const kind=mansionFixtures[i].kind
   if(kind==='readingLamp'){
    effect.visible&&=inside&&!basement&&!upstairs
    return
   }
   if(kind==='aquarium'){effect.visible&&=upstairs;return}
   if(effect.visible)animateFixture(kind,effect,now)
  })
 }

 private buildCabin(){
  const room=this.cabin,roof=this.cabinRoof
  const panelX=mansionLiftPanel.x-mansionLift.x,panelZ=mansionLiftPanel.z-mansionLift.z
  room.position.set(mansionLift.x-mansion.x,0,mansionLift.z-mansion.z)
  room.add(roof)
  textured(room,'tile',0,-.055,-.018,3.23,.11,2.84,{color:0xc1bfaa})
  textured(room,'wood',0,1.61,-1.33,3.06,3.2,.11,{color:0xc5a07c})
  textured(room,'wood',-1.51,1.61,-.04,.10,3.2,2.63,{color:0xe7be98})
  textured(room,'wood',1.51,.56,-.04,.10,1.11,2.63,{color:0xd1aa83})
  textured(roof,'wood',1.51,2.15,-.04,.10,2.09,2.63,{color:0xd1aa83})
  box(roof,stone,0,3.21,0,3.12,.11,2.69)
  box(roof,fixturePaint(0xffefd2,true),0,3.14,0,2.0,.055,.84)
  box(room,chrome,0,1.09,-1.23,2.66,.075,.10)
  box(room,graphite,panelX,1.48,panelZ,.43,.63,.12)
  for(const [i,label] of ['B1','1','2'].entries()){
   const y=1.29+i*.155
   this.cabinIndicators.push(box(room,chrome,panelX-.105,y,panelZ+.073,.12,.105,.026))
   const placard=new T.Mesh(new T.PlaneGeometry(.16,.10),sign(label,'#263338','#fff2ce',96,60))
   placard.position.set(panelX+.085,y,panelZ+.063);room.add(placard)
  }
  box(room,fixturePaint(0xffefd2,true),-1.41,2.83,-.08,.055,.10,2.15)
  return [-1,1].map(side=>box(room,this.cabinDoorPaint,side*.72,1.57,1.355,1.42,3.12,.07))
 }
}
