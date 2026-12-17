import * as T from 'three'
import {storedMapLayout} from '../../server/shared/map-layout.mjs'
import {hash,liveMeadowPatches,pineAt,treeSeed} from './Meadow'
import {estates} from '../../server/shared/mansion.mjs'
import {Mansion} from './Mansion'
import {box,oval,cylinder,mesh,blob,xray} from '../core/shapes'
import {merge} from './merge'
import {addMover,showAllCells} from './cull'
import {bench,campBench,lamp} from './Furniture'
import {City} from './City'
import {Buildings,updateCutaway} from './Buildings'
import {botShop} from '../../server/shared/botshop.mjs'
import {dealerShop} from '../../server/shared/dealer.mjs'
import {buildBuilding,protectView,addGhost,fadeOccludingWall,updateGhosts} from './Ghost'
import {Shops} from './Shops'
import {Jungle} from './Jungle'
import {Swamps} from './Swamps'
import {Plazas} from './Plazas'
import {playOffsets} from '../../server/shared/terrain.mjs'
import {Playground} from './Playground'
import {StepPiano} from './StepPiano'
import {buildDungeonYard} from './DungeonYard'
import {Fountain} from './Fountain'
import {Landscape,terrainGround} from './Landscape'
import {Waterways} from './Waterways'
import {WaterPark} from './WaterPark'
import {Observatory} from './Observatory'
import {cutawayActorView} from './CutawayActors'
import {waterpark,type ParkWave} from '../../server/shared/waterpark.mjs'
import {Campfire} from './Campfire'
import {ChristmasTree} from './ChristmasTree'
import {CharityKettle} from './CharityKettle'
import {BusStops} from './BusStops'
import {BoardCafe} from './BoardCafe'
import {BotShop} from './BotShop'
import {DealerShop,NapCarpet} from './DealerShop'
import {EntranceHint} from './EntranceHint'
import {Halls} from './Halls'
import {Villas} from './Villas'
import {Apartments} from './Apartments'
import {WinterScene,snowCoat,withCover} from './WinterScene'
import {InteriorLighting,shopCutBase,fixturePaint,showFixtures} from './InteriorLighting'
import {Props} from './Props'
import {stampField,type Stamp} from './stamps'
import type {PropSnapshot} from '../../server/shared/props.mjs'
import {campfires} from '../../server/shared/plaza-interactions.mjs'
import {halfSize,trees,baseMapTrees,firstJungleTree,props,house,houses,houseRoofStyles,pond,arena,market,stalls,bumpers,moveAcross,houseAt,waterDepth,waterSurface,groundAt,fountainSite} from '../../server/shared/world.mjs'

const H=halfSize
const roofColors=[0xb96550,0x6f8fa8,0x8f9e5b,0xc98a4b]
const wallColor=0xe9cb9d
const cone=new T.ConeGeometry(1,1,7),yAxis=new T.Vector3(0,1,0)
const rock=new T.IcosahedronGeometry(1,0)

export class World {
 private entranceHint=new EntranceHint()
 mansion?:Mansion
 observatory!:Observatory
 private fountainWater=new T.Group()
 private fountain!:Fountain
 private insideHouse=-1
 private landscape!:Landscape
 private waterways!:Waterways
 private waterpark!:WaterPark
 private fires:Campfire[]=[]
 private readonly fireLight=new T.PointLight(0xffa354,0,19,2)
 private props!:Props
 private viewerX=0
 private viewerY=0
 private viewerZ=0
 private actorFloorView:ReturnType<typeof cutawayActorView>
 private city!:City

 private plazas!:Plazas
 private playground!:Playground[]
 piano!:StepPiano
 winter!:WinterScene
 private christmas!:ChristmasTree
 private mapObjects:T.Object3D[]=[]
 // Per house: the cut-away part (upper walls, roof) and the hinged door.
 private cutaways:T.Object3D[][]=[]
 private doors:T.Group[]=[]
 private buildings!:Buildings
 private shops!:Shops
 // 잠수 카펫: blankets over whoever lies on it.
 napCarpet!:NapCarpet
 halls!:Halls
 private dealerShop!:DealerShop
 villas!:Villas
 apartments!:Apartments
 private interiorLights!:InteriorLighting
 private doorAngles:number[]=houses.map(()=>0)
 constructor(private scene:T.Scene){}
 // Builds the whole map, one district at a time. Working it all out takes a couple of seconds, so
 // between districts `step` gets the share done so far and can let the browser draw the loading
 // screen (Loading.ts) before the next one.
 async build(step:(done:number,label:string)=>Promise<void>=async()=>{},omitRoads=false){
  const scene=this.scene
  const sceneStart=scene.children.length
  const s=new T.Group()
  await step(0,'땅을 고르는 중…')
  terrainGround(s)
  this.waterways=new Waterways(scene)
  await step(.08,'숲과 언덕을 만드는 중…')
  this.landscape=new Landscape(s,scene,omitRoads)
  await step(.2,'워터파크를 채우는 중…')
  this.waterpark=new WaterPark(s,scene)
  await step(.32,'광장과 집을 짓는 중…')
  // The central plaza meets the winding paths.
  const {x:fx,z:fz}=fountainSite
  cylinder(s,0xd4b792,fx,.015,fz,5.6,5.6,.08,40)
  cylinder(s,0xf0dbb6,fx,.07,fz,5.35,5.35,.045,40)
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2;box(s,0xe2c79a,fx+Math.cos(a)*4.6,.1,fz+Math.sin(a)*4.6,.5,.03,.5).rotation.y=-a}
  this.fountain=new Fountain(s,this.fountainWater,fx,fz)
  scene.add(this.fountainWater)
  houses.forEach(([x,z],i)=>this.house(s,i,x,z))
  this.districts(s)
  this.fence(s)
  await step(.4,'도시와 정글을 만드는 중…')
  this.city=new City(s,scene)
  new Jungle(s)
  new Swamps(s)
  this.fires=campfires.map(({x,z})=>new Campfire(s,scene,x,z))
  scene.add(this.fireLight)
  this.plazas=new Plazas(s,scene)
  this.playground=playOffsets.map((_,i)=>new Playground(s,scene,i))
  this.piano=new StepPiano(s,scene)
  buildDungeonYard(s)
  await step(.52,'빌딩을 올리는 중…')
  this.buildings=new Buildings(scene)
  await step(.66,'저택과 가게를 꾸미는 중…')
  this.mansion=estates.length?new Mansion(scene):undefined
  this.observatory=new Observatory(scene)
  this.shops=new Shops(scene)
  new BoardCafe(s)
  buildBuilding(scene,{...botShop,yaw:0,top:botShop.height+.3},parts=>new BotShop(parts,scene))
  this.dealerShop=buildBuilding(scene,{...dealerShop,yaw:0,top:dealerShop.height+.3},parts=>new DealerShop(parts,scene))
  this.napCarpet=new NapCarpet(s,scene)
  this.halls=new Halls(s,scene)
  this.villas=new Villas(scene)
  this.apartments=new Apartments(scene)
  await step(.72,'풍경을 한데 묶는 중…')
  const terrain=merge(s,60,true)
  scene.add(terrain)
  await step(.82,'풀과 돌을 뿌리는 중…')
  stampField(scene,this.scatter(),120)
  this.christmas=new ChristmasTree(scene)
  new CharityKettle(scene)
  new BusStops(scene)
  await step(.9,'눈을 덮는 중…')
  this.mapObjects=scene.children.slice(sceneStart).filter(object=>!(object instanceof T.Light)&&object!==this.fountainWater)
  for(const object of this.mapObjects)if(object!==this.christmas.root)snowCoat(object)
  for(const object of this.mapObjects)if(!object.userData.ghostActor)protectView(object)
  this.winter=new WinterScene(scene)
  this.interiorLights=new InteriorLighting(scene)
  scene.add(this.entranceHint.mesh)
  await step(1,'맵 완성')
 }
 // The atlas is a true orthographic render of the fixed scenery, with +z down on the map. Areas
 // (the map editor's close-ups of single buildings) are drawn the same way, square, 'size' pixels;
 // one with a box (its ground in its own frame, front towards +z) also gets an icon: just what stands
 // in that box, seen from the front left above on a clear background.
 async renderMap(renderer:T.WebGLRenderer,maxResolution=2688,areas:readonly {x:number;z:number;half:number;size:number;box?:{x0:number;x1:number;z0:number;z1:number;yaw:number;ground?:boolean}}[]=[]){
  const resolution=Math.min(maxResolution,renderer.capabilities.maxTextureSize)
  const atlas=new T.Scene();atlas.background=new T.Color(0x81965d)
  atlas.add(new T.HemisphereLight(0xffefda,0x9bb0a5,2.1))
  const sun=new T.DirectionalLight(0xffefd8,1.22);sun.position.set(-180,370,-190);atlas.add(sun)
  showAllCells()
  for(const object of this.mapObjects){
   if(object.userData.skipMap||!object.visible&&!object.userData.showOnMap)continue
   const copy=object.clone();copy.visible=true;atlas.add(copy)
  }
  const geometry=new T.IcosahedronGeometry(1,0),paint=new T.MeshStandardMaterial({color:0x71965b,roughness:1})
  const grove=new T.InstancedMesh(geometry,paint,trees.length),marker=new T.Object3D()
  trees.forEach(([x,z],i)=>{
   const pine=i<firstJungleTree&&pineAt(baseMapTrees[i][0],baseMapTrees[i][1])
   marker.position.set(x,pine?3.15:2.8,z);marker.scale.set(pine?1.69:1.53,pine?1.84:1.65,1.44)
   marker.rotation.y=baseMapTrees[i][0];marker.updateMatrix();grove.setMatrixAt(i,marker.matrix)
  })
  atlas.add(grove);snowCoat(grove)
  const mapCamera=new T.OrthographicCamera(-H,H,H,-H,1,650)
  mapCamera.position.set(0,420,0);mapCamera.up.set(0,0,-1);mapCamera.lookAt(0,0,0)
  // The map is zoomed and rotated after capture, so a single-sample edge can become a staircase.
  // Keep the multisample buffer temporary and limit it on larger captures.
  const samples=areas.length?0:Math.min(renderer.capabilities.maxSamples,resolution<=1536?4:2)
  const target=new T.WebGLRenderTarget(resolution,resolution,{colorSpace:T.SRGBColorSpace,samples})
  // Its shaders (drawn into a picture, with its own lights) are made in the background first, so the
  // drawing itself does not stop the game while they compile.
  {const old=renderer.getRenderTarget();renderer.setRenderTarget(target)
   let ready:Promise<unknown>;try{ready=renderer.compileAsync(atlas,mapCamera)}finally{renderer.setRenderTarget(old)}
   await ready.catch(()=>{})}
  // Load the two map images one at a time so the game can render while the GPU readback is pending.
  const shoot=async(amount:number,resolution=target.width,picture=target,camera:T.Camera=mapCamera)=>{
   const pixels=new Uint8Array(resolution*resolution*4),stride=resolution*4
   const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.enabled,viewer=xray.player.value.clone(),angle=xray.toCamera.value.clone()
   try{
    xray.player.value.set(0,-1000,0);xray.toCamera.value.set(0,1,0)
    renderer.shadowMap.enabled=false;renderer.setRenderTarget(picture)
    withCover(amount,()=>renderer.render(atlas,camera))
   }finally{
    xray.player.value.copy(viewer);xray.toCamera.value.copy(angle)
    renderer.setRenderTarget(old);renderer.shadowMap.enabled=shadow
   }
   await renderer.readRenderTargetPixelsAsync(picture,0,0,resolution,resolution,pixels)
   const canvas=document.createElement('canvas');canvas.width=canvas.height=resolution
   const ctx=canvas.getContext('2d')!,image=ctx.createImageData(resolution,resolution)
   for(let y=0;y<resolution;y++)image.data.set(pixels.subarray(y*stride,(y+1)*stride),(resolution-y-1)*stride)
   ctx.putImageData(image,0,0)
   return canvas
  }
  try{
   const plain=await shoot(0),snowy=await shoot(1),details:HTMLCanvasElement[]=[]
   for(const area of areas){
    const picture=new T.WebGLRenderTarget(area.size,area.size,{colorSpace:T.SRGBColorSpace})
    Object.assign(mapCamera,{left:-area.half,right:area.half,top:area.half,bottom:-area.half})
    mapCamera.position.set(area.x,420,area.z);mapCamera.lookAt(area.x,0,area.z);mapCamera.updateProjectionMatrix()
    try{details.push(await shoot(0,area.size,picture))}finally{picture.dispose()}
   }
   const icons:(HTMLCanvasElement|undefined)[]=[],iconCamera=new T.OrthographicCamera(-1,1,1,-1,1,2000),iconSize=512
   const background=atlas.background,clear=renderer.getClearAlpha(),clearColor=renderer.getClearColor(new T.Color())
   atlas.background=null;renderer.setClearColor(0,0)
   try{
    for(const area of areas){
     const box=area.box
     if(!box){icons.push(undefined);continue}
     const c=Math.cos(box.yaw),s=Math.sin(box.yaw),spot=(lx:number,lz:number)=>[area.x+lx*c+lz*s,area.z-lx*s+lz*c] as const
     // The ground is taken at the corners (the middle may be a roof or a platform).
     const ground=Math.min(...[[box.x0,box.z0],[box.x1,box.z0],[box.x0,box.z1],[box.x1,box.z1]].map(([lx,lz])=>groundAt(...spot(lx,lz))))
     const at=(lx:number,lz:number)=>{const [x,z]=spot(lx,lz);return new T.Vector3(x,ground,z)}
     const side=(normal:T.Vector3,point:T.Vector3)=>new T.Plane().setFromNormalAndCoplanarPoint(normal,point)
     const across=new T.Vector3(c,0,-s),along=new T.Vector3(s,0,c)
     // Only the box; above the ground (roads and grass cut away) unless its ground is part of it.
     renderer.clippingPlanes=[side(across,at(box.x0,0)),side(across.clone().negate(),at(box.x1,0)),side(along,at(0,box.z0)),side(along.clone().negate(),at(0,box.z1)),
      ...box.ground?[]:[new T.Plane(new T.Vector3(0,1,0),-(ground+.07))]]
     const middle=at((box.x0+box.x1)/2,(box.z0+box.z1)/2),reach=Math.hypot(box.x1-box.x0,box.z1-box.z0)/2+4
     middle.y+=reach*.25
     Object.assign(iconCamera,{left:-reach,right:reach,top:reach,bottom:-reach})
     iconCamera.position.copy(middle).add(at(-.75,1).sub(at(0,0)).setY(.95).normalize().multiplyScalar(900));iconCamera.lookAt(middle);iconCamera.updateProjectionMatrix()
     const picture=new T.WebGLRenderTarget(iconSize,iconSize,{colorSpace:T.SRGBColorSpace})
     try{icons.push(cropIcon(await shoot(0,iconSize,picture,iconCamera)))}finally{picture.dispose()}
    }
   }finally{renderer.clippingPlanes=[];atlas.background=background;renderer.setClearColor(clearColor,clear)}
   return {plain,snowy,details,icons}
  }finally{
   atlas.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()})
   target.dispose();geometry.dispose();paint.dispose()
  }
 }
 // Knockable trees and furniture: each kind built once and stamped where they stand (Props.ts).
 setupProps(onKnock:(id:number)=>void,onLand:(id:number)=>void){
  this.props=new Props(this.scene,(id,parent)=>this.prop(id,parent),onKnock,onLand,id=>this.stamp(id))
 }
 setProps(states:readonly PropSnapshot[],dt:number,now:number){this.props?.update(states,dt,now)}
 // Which kind prop `id` is (built at its own origin) and where it stands. Trees vary a little
 // (height, lean): those are rounded to a few steps so a handful of kinds covers them all.
 private stamp(id:number):Stamp{
  const prop=props[id],at=new T.Vector3(),turn=new T.Quaternion(),size=new T.Vector3(1,1,1)
  const place=(x:number,y:number,z:number,yaw=0,tall=1)=>{
   at.set(x,y,z);turn.setFromAxisAngle(yAxis,yaw);size.set(1,tall,1)
   return new T.Matrix4().compose(at,turn,size)
  }
  if(prop.kind==='bench'){
   const style=prop.style==='camp'?'camp':prop.style==='city'?'city':'park'
   return {key:'bench:'+style,matrix:place(prop.x,prop.base??0,prop.z,prop.yaw??0),
    build:g=>style==='camp'?campBench(g,0,0,0,0):bench(g,0,0,0,0,style==='city')}
  }
  if(prop.kind==='lamp'){
   const kind=prop.style==='plaza'||prop.style==='camp'?'street':prop.style as 'park'|'street'|'city'
   return {key:'lamp:'+kind,matrix:place(prop.x,prop.base??0,prop.z,prop.yaw??0),build:g=>lamp(g,0,0,0,0,kind)}
  }
  if(prop.kind==='tree'){
   const [x,z]=trees[id]
   const [originalX,originalZ]=baseMapTrees[id]
   if(id>=firstJungleTree){
    const seed=treeSeed(originalX,originalZ),h=hash(seed+.5)
    if(h<.35){
     // A palm: the lean in five steps, the height in three; turned as a whole (its fronds were
     // turned by id before, its lean always the same way: now both vary).
     const lean=Math.round((hash(seed+3)-.5)*.5/.125)*.125,top=4.2+Math.round(h/.35*2)*.525
     return {key:'palm:'+lean+':'+top,matrix:place(x,0,z,seed),build:g=>this.palm(g,0,0,lean,top,0)}
    }
    const top=3.84+Math.round((h-.35)/.65*2)*.78,dark=h>.7,vines=seed%3===0
    return {key:'broad:'+top+':'+dark+':'+vines,matrix:place(x,0,z),build:g=>this.broadTree(g,0,0,top,dark,vines)}
   }
   if(pineAt(originalX,originalZ))return {key:'pine',matrix:place(x,0,z,originalX),build:g=>this.pine(g,0,0,0)}
   // The crown's height is kept by stretching the whole tree a little.
   const green=originalX%2?0x86ae68:0x74a477,h=2.8+Math.abs(originalX%3)*.2
   return {key:'tree:'+green,matrix:place(x,0,z,originalX,h/3.1),build:g=>this.tree(g,0,0,green,3.1,0)}
  }
  const [hx,hz]=houses[prop.house]
  if(prop.kind==='bed')return {key:'bed:'+prop.house%4,matrix:place(hx,0,hz),build:g=>this.furniture(g,'bed',prop.house)}
  if(prop.kind==='dresser'||prop.kind==='table')return {key:prop.kind,matrix:place(hx,0,hz),build:g=>this.furniture(g,prop.kind)}
  return {key:'stool',matrix:place(prop.x,0,prop.z),build:g=>this.furniture(g,'stool')}
 }
 // One knockable prop standing in place (world coordinates), as it was before stamps.
 private prop(id:number,p:T.Object3D){
  const prop=props[id]
  if(prop.kind==='bench'&&prop.style==='camp'){campBench(p,prop.x,prop.base??0,prop.z,prop.yaw??0);return}
  if(prop.kind==='bench'){bench(p,prop.x,prop.base??0,prop.z,prop.yaw??0,prop.style==='city');return}
  if(prop.kind==='lamp'){lamp(p,prop.x,prop.base??0,prop.z,prop.yaw??0,prop.style==='plaza'||prop.style==='camp'?'street':prop.style);return}
  if(prop.kind==='tree'){
   const [x,z]=trees[id]
   const [originalX,originalZ]=baseMapTrees[id]
   if(id>=firstJungleTree){this.jungleTree(p,x,z,treeSeed(originalX,originalZ));snowCoat(p);return}
   if(pineAt(originalX,originalZ))this.pine(p,x,z,originalX)
   else this.tree(p,x,z,originalX%2?0x86ae68:0x74a477,2.8+Math.abs(originalX%3)*.2,originalX)
   snowCoat(p)
   return
  }
  const [hx,hz]=houses[prop.house],g=new T.Group();g.position.set(hx,0,hz);p.add(g)
  if(prop.kind==='stool'){g.position.set(prop.x,0,prop.z);this.furniture(g,'stool')}
  else this.furniture(g,prop.kind,prop.house)
 }
 // House furniture at the house's origin (a stool at its own).
 private furniture(g:T.Object3D,kind:string,house=0){
  if(kind==='bed'){
   box(g,0xa87051,1.75,.22,-1.3,1.44,.44,1.9)
   box(g,0xfff3dd,1.75,.5,-1.3,1.3,.16,1.76)
   box(g,[0x88bcbb,0xe0a34e,0xb98ec4,0x8fbf7a][house%4],1.75,.56,-.95,1.34,.1,1.1)
   oval(g,0xffffff,1.75,.66,-1.95,.42,.12,.24)
  }else if(kind==='dresser'){
   box(g,0xb67f50,-1.45,.45,-1.75,1.6,.9,.76)
   for(const y of [.3,.62])box(g,0x8d5b3e,-1.45,y,-1.36,1.4,.05,.03)
   cylinder(g,fixturePaint(0x6e5a48),-1.05,1.05,-1.8,.05,.09,.3,8)
   oval(g,fixturePaint(0xffe2a3,true),-1.05,1.27,-1.8,.2,.16,.2)
  }else if(kind==='table'){
   cylinder(g,0xb67f50,.1,.72,.35,.6,.6,.08,14)
   cylinder(g,0x8d5b3e,.1,.36,.35,.08,.12,.7,8)
  }else cylinder(g,0xc58e5e,0,.24,0,.24,.24,.48,10)
 }
 private tree(p:T.Object3D,x:number,z:number,green=x%2?0x86ae68:0x74a477,h=2.8+Math.abs(x%3)*.2,turn=x){
  cylinder(p,0x966b4a,x,1,z,.27,.42,2,8)
  const crown=mesh(p,new T.IcosahedronGeometry(1,1),green,x,h,z)
  crown.scale.set(1.53,1.82,1.45);crown.rotation.y=turn
 }
 // Jungle trees: a broad tree with layered leaves, or a leaning palm.
 private jungleTree(p:T.Object3D,x:number,z:number,id:number){
  const h=hash(id+.5)
  if(h<.35){this.palm(p,x,z,(hash(id+3)-.5)*.5,4.2+h*3,id);return}
  this.broadTree(p,x,z,3+h*2.4,h>.7,id%3===0)
 }
 private palm(p:T.Object3D,x:number,z:number,lean:number,top:number,turn:number){
  const tx=x+lean*top*.5,tz=z+lean*top*.3
  const trunk=cylinder(p,0x8b6c4c,(x+tx)/2,top/2,(z+tz)/2,.16,.26,top,7);trunk.rotation.z=-lean*.5;trunk.rotation.x=lean*.3
  for(let k=0;k<6;k++){
   const a=k/6*Math.PI*2+turn,f=box(p,k%2?0x4f9a48:0x5aa852,tx+Math.cos(a)*1.05,top-.15,tz+Math.sin(a)*1.05,2.2,.06,.5)
   f.rotation.y=-a;f.rotation.z=.35*(k%2?1:-1)
  }
  oval(p,0x7a5a3a,tx,top-.2,tz,.32,.28,.32)
 }
 private broadTree(p:T.Object3D,x:number,z:number,top:number,dark:boolean,vines:boolean){
  cylinder(p,0x6e5640,x,top/2,z,.26,.4,top,8)
  blob(p,dark?0x3f7d3c:0x4b8a41,x,top+.5,z,2.1,1.3,2)
  blob(p,0x5a9c4a,x+.6,top+1.2,z-.4,1.4,.9,1.4)
  if(vines)for(let k=0;k<3;k++)box(p,0x5f8a3e,x+Math.cos(k*2.1)*1.4,top-.8,z+Math.sin(k*2.1)*1.4,.05,1.8,.05)
 }
 private pine(p:T.Object3D,x:number,z:number,turn=x){
  cylinder(p,0x8a5f43,x,.7,z,.22,.32,1.4,7)
  ;[[2.1,1.5,1.9],[3.1,1.2,1.6],[3.95,.85,1.3]].forEach(([y,r,h],k)=>{
   const c=mesh(p,cone,k%2?0x5f9269:0x6d9f70,x,y,z);c.scale.set(r,h,r);c.rotation.y=turn+k
  })
 }
 private house(s:T.Object3D,index:number,x:number,z:number,roofStyle=houseRoofStyles[index]??index%4){
  const {w,d,doorX,doorHalf}=house
  const left=doorX-doorHalf,right=doorX+doorHalf
  const g=new T.Group();g.position.set(x,0,z);s.add(g)
  const floor=new T.Group(),base=new T.Group()
  floor.position.copy(g.position);base.position.copy(g.position)
  floor.userData.ghostInner=true;base.userData.ghostShell=true
  this.scene.add(floor,base);addMover(floor,5);addMover(base,5)
  box(floor,0xd8b98c,0,.03,0,w*2-.3,.06,d*2-.3)
  box(floor,0xd98b74,.1,.07,.35,2.3,.02,1.6)
  const segments:[number,number,number,number][]=[
   [0,-d+.1,w*2,.2],[-w+.1,0,.2,d*2],[w-.1,0,.2,d*2],
   [(-w+left)/2,d-.1,left+w,.2],[(right+w)/2,d-.1,w-right,.2]]
  const lower=segments.map(([sx,sz,sw,sd])=>box(base,wallColor,sx,.5,sz,sw,1,sd))
  box(base,0xc99a6b,0,.06,d-.1,w*2+.04,.12,.24)
  // Furniture (bed, dresser, table, stools) is drawn by prop(), so it can be knocked about.
  // Outside: stepping stones to the door, a mailbox, a flower box.
  for(let k=0;k<3;k++)cylinder(g,0xd9cbb2,doorX+(k%2?.15:-.1),.03,d+.8+k*.8,.38,.42,.06,9)
  cylinder(g,0x6e5a48,w-.3,.45,d+1.1,.06,.06,.9,6)
  box(g,0xd06b55,w-.3,.98,d+1.1,.32,.26,.5)
  box(g,0xa87051,1.3,.92,d+.12,1.5,.22,.26)
  for(let k=0;k<4;k++)oval(g,[0xf4979d,0xffd06e,0xf8e5b5,0xdac0ea][(k+index)%4],.8+k*.34,1.1,d+.12,.13,.1,.12)

  const cut=new T.Group();cut.userData.ghostShell=true;cut.position.copy(g.position);this.scene.add(cut);addMover(cut,6)
  const upper=segments.map(([sx,sz,sw,sd])=>{
   const wall=new T.Group();cut.add(wall);box(wall,wallColor,sx,2,sz,sw,2,sd);return wall
  })
  const lintel=box(cut,wallColor,doorX,2.55,d-.1,doorHalf*2,.9,.2)
  // Windows: front and the right side (the side the camera sees).
  box(upper[4],0xffefc7,1.3,1.72,d+.02,1.4,1.1,.12)
  box(upper[4],0x88bcbb,1.3,1.72,d+.06,1.18,.88,.08)
  box(upper[4],0xffefc7,1.3,1.72,d+.1,.08,.88,.04)
  box(upper[2],0xffefc7,w+.02,1.72,-.4,.12,1.1,1.6)
  box(upper[2],0x88bcbb,w+.06,1.72,-.4,.08,.88,1.38)
  const roofing=new T.Group();cut.add(roofing)
  const roof=new T.Shape();roof.moveTo(-w-.4,0);roof.lineTo(0,1.85);roof.lineTo(w+.4,0);roof.closePath()
  mesh(roofing,new T.ExtrudeGeometry(roof,{depth:d*2+.6,bevelEnabled:false}),roofColors[roofStyle],0,3,-d-.3)
  box(roofing,0xcb9476,w-1.1,4.1,-.7,.55,1.4,.6)
  box(roofing,0xa86a56,0,3.02,0,w*2+.1,.08,d*2+.1)
  const door=new T.Group();door.position.set(x+left,0,z+d-.1);this.scene.add(door);this.doors.push(door)
  box(door,0x678d83,doorHalf,1.05,0,doorHalf*2-.04,2.1,.12)
  box(door,0x5a7c73,doorHalf,1.55,.07,doorHalf*2-.4,.7,.03)
  oval(door,0xecc782,doorHalf*2-.25,1,.1,.07,.07,.07)
  door.userData.ghostShell=true
  this.cutaways.push([...lower,...upper,lintel,roofing])
  addGhost([floor,base,cut,door],{x,z,w:w+.4,d:d+.3,yaw:0,top:4.9,house:index})
 }
 private districts(s:T.Object3D){
  for(let i=0;i<13;i++){
   const a=i*2.399,r=2+(i%5)*1.04
   const x=pond.x+Math.cos(a)*r,z=pond.z+Math.sin(a)*r
   oval(s,0x78a955,x,.034,z,.48,.035,.39)
   if(i%3===0)oval(s,0xffb7af,x,.105,z,.16,.095,.16)
  }
  for(let i=0;i<34;i++){ // reeds on the bank
   const a=i*.37+hash(i)*.2,r=pond.r+.15
   if(Math.sin(a*1.7)>.35)continue
   const x=pond.x+Math.cos(a)*r,z=pond.z+Math.sin(a)*r
   for(let k=0;k<3;k++)box(s,k?0x7fa86a:0x6c9658,x+(k-1)*.12,.45+k*.1,z+(k%2)*.1,.05,.9+k*.2,.05)
  }
  cylinder(s,0xcb937d,arena.x,.03,arena.z,arena.r,arena.r,.08,44)
  cylinder(s,0xf0c4ae,arena.x,.08,arena.z,arena.r-.42,arena.r-.42,.065,44)
  for(const [x,z] of bumpers){
   cylinder(s,0x916459,x,.24,z,.75,.78,.44)
   oval(s,0xf2ae73,x,.61,z,.76,.54,.76)
   oval(s,0xffce9b,x,.98,z,.55,.15,.55)
  }
  for(let i=0;i<8;i++){ // pennant posts around the ring
   const a=i*Math.PI/4,x=arena.x+Math.cos(a)*(arena.r+.2),z=arena.z+Math.sin(a)*(arena.r+.2)
   cylinder(s,0x7a5a48,x,1,z,.06,.08,2,6)
   box(s,i%2?0xe0a34e:0xc97464,x+.25,1.75,z,.5,.32,.04)
  }
  cylinder(s,0xe6b083,market.x,.023,market.z,8.5,8.5,.056,36)
  for(const [index,[x,z]] of stalls.entries()){
   box(s,0xa57455,x,.58,z,3.6,1.14,1.85)
   box(s,0xf0c89a,x,1.16,z,3.8,.19,2.02)
   for(const side of [-1,1])box(s,0x875a45,x+side*1.58,1.93,z-.75,.14,1.6,.15)
   for(let stripe=0;stripe<8;stripe++)box(s,stripe%2?0xffe5b0:[0xc97464,0x7fa79c,0xe0a34e][index%3],x-1.575+stripe*.45,2.75,z,.455,.13,2.22).rotation.x=.15
   for(let fruit=0;fruit<5;fruit++)oval(s,fruit%2?0xe38471:0xfac46c,x-1.05+fruit*.46,1.35,z+.37,.2,.17,.2)
  }
  for(const [x,z,kind] of [[-35,-24.6,0],[-34.2,-24.2,1],[-29,-24.6,1],[-35,-39.4,0],[-28.8,-39.4,1],[-29.6,-39.6,0]]){
   if(kind)cylinder(s,0x9b6a45,x,.45,z,.38,.42,.9,12)
   else box(s,0xc49461,x,.35,z,.7,.7,.7)
  }
 }
 // Flowers, bushes and rocks on open grass, placed the same way on every client.
 // Flowers, bushes and rocks on the meadows: a few kinds, stamped (stamps.ts) where they stand.
 private scatter():Stamp[]{
  const stamps:Stamp[]=[],at3=new T.Vector3(),turn=new T.Quaternion(),size=new T.Vector3()
  const place=(x:number,y:number,z:number,yaw:number,sx:number,sy=sx,sz=sx)=>
   new T.Matrix4().compose(at3.set(x,y,z),turn.setFromAxisAngle(yAxis,yaw),size.set(sx,sy,sz))
  for(const {kind,i,x,z} of liveMeadowPatches()){
   if(kind==='flowers'){
    stamps.push({key:'flowers:'+i%4,matrix:place(x,0,z,-i,1),build:g=>{
     for(let k=0;k<3;k++){
      const a=k*2.3,bx=Math.cos(a)*.2,bz=Math.sin(a)*.2
      box(g,0x779a58,bx,.12,bz,.04,.23,.04)
      oval(g,[0xffc868,0xfff0d4,0xf4979d,0xdac0ea][(i+k)%4],bx,.24,bz,.095,.064,.09)
     }
    }})
   }else if(kind==='bush'){
    const size=.45+hash(i+77)*.35,dark=i%2===1,berries=i%4===0
    stamps.push({key:'bush:'+dark+':'+berries,matrix:place(x,0,z,0,size),build:g=>{
     oval(g,dark?0x6f9e5a:0x5f8f52,0,.7,0,1.2,1,1)
     oval(g,0x7fae64,.6,.55,.32,.8,.75,.8)
     if(berries)for(let k=0;k<3;k++)oval(g,0xd9534f,Math.cos(k*2),1.1,Math.sin(k*2)*.8,.11,.11,.11)
    }})
   }else{
    stamps.push({key:'rock:'+(i%3?1:0),matrix:place(x,.15,z,i,.35+hash(i)*.4,.22+hash(i+1)*.2,.3+hash(i+2)*.35),
     build:g=>mesh(g,rock,i%3?0xb3aea2:0x9d998e,0,0,0)})
   }
  }
  for(const p of storedMapLayout.additions)if(p.kind==='grass'){
   stamps.push({key:'grassTuft',matrix:place(p.x,0,p.z,p.yaw,1),build:g=>{
    for(let i=0;i<9;i++){
     const a=i*2.4,h=.24+.09*(i%3)
     const leaf=mesh(g,cone,i%2?0x679847:0x85b951,Math.cos(a)*.32,h*.5,Math.sin(a)*.32)
     leaf.scale.set(.16,h,.12);leaf.rotation.z=Math.cos(a)*-.45
    }
   }})
  }
  return stamps
 }
 // A wooden fence all round the edge of the world, with bushes along it.
 private fence(s:T.Object3D){
  const radius=H-.6,rails=512,step=Math.PI*2/rails
  const length=2*radius*Math.sin(step/2),middle=radius*Math.cos(step/2)
  for(let i=0;i<rails;i++){
   const angle=(i+.5)*step
   for(const y of [.35,.72])box(s,0xb3825a,Math.cos(angle)*middle,y,Math.sin(angle)*middle,.08,.09,length+.03).rotation.y=-angle
   for(let p=0;p<4;p++){
    const a=(i+p/4)*step
    box(s,0x9a6b48,Math.cos(a)*radius,.45,Math.sin(a)*radius,.2,.9,.2)
   }
   const a=(i+hash(i))*step
   blob(s,i%2?0x5f8f4c:0x6f9e58,Math.cos(a)*(radius-1.6),.7,Math.sin(a)*(radius-1.6),1.4,1+hash(i+1)*.5,1.4)
  }
 }
 // Swing doors toward their shared open/closed state.
 setDoors(open:ArrayLike<number>|undefined,dt:number){
  this.doors.forEach((door,i)=>{
   this.doorAngles[i]=T.MathUtils.damp(this.doorAngles[i],open?.[i]?-1.9:0,9,dt)
   door.rotation.y=this.doorAngles[i]
  })
  this.buildings.setDoors(open,dt)
 }
 private showCutaway=true
 hitBag(x:number,z:number,tx:number,tz:number){this.halls.hitBag(x,z,tx,tz)}
 setViewer(x:number,z:number,y:number,showCutaway:boolean,uView=false){
  showFixtures(uView)
  this.viewerX=x;this.viewerY=y;this.viewerZ=z
  this.showCutaway=showCutaway
  this.entranceHint.update(x,y,z,xray.toCamera.value,showCutaway&&!uView)
  this.halls.setViewer(x,y,z,showCutaway)
  this.dealerShop.setViewer(x,y,z,showCutaway)
  if(showCutaway)xray.player.value.set(x,y,z)
  else xray.player.value.set(0,-1000,0)
  const room=updateCutaway(x,y,z,xray.toCamera.value,showCutaway)
  this.actorFloorView=showCutaway?cutawayActorView(room,x,y,z):undefined
  this.buildings.setInterior(room<shopCutBase?room:0,y,x,z)
  this.interiorLights.setRoom(room,y,x,z)
  const inside=showCutaway&&y<house.wallTop-.5?houseAt(x,z):-1
  if(this.insideHouse!==inside){
   if(this.insideHouse>=0){
    for(const wall of this.cutaways[this.insideHouse])fadeOccludingWall(wall,false,x,y,z)
    fadeOccludingWall(this.doors[this.insideHouse],false,x,y,z)
   }
   this.insideHouse=inside
  }
  if(inside>=0){
   for(const wall of this.cutaways[inside])fadeOccludingWall(wall,true,x,y,z)
   fadeOccludingWall(this.doors[inside],true,x,y,z,true)
  }
  const ghostedHouse=updateGhosts(x,y,z,xray.toCamera.value,showCutaway)
  this.props?.hideHouseInterior(ghostedHouse)
 }
 // Where the picture is seen from and how far it reaches (main.ts: the top view around where it
 // looks, the 3D view and the 전망대 telescope much further). Things that are hidden or stop moving
 // when far (campfires, the playground, waterfalls…) count as near when this view reaches them.
 private sight={x:0,z:0,reach:0}
 setSight(x:number,z:number,reach:number){this.sight={x,z,reach}}
 private readonly sees=(x:number,z:number,r:number)=>
  Math.hypot(x-this.viewerX,z-this.viewerZ)<r||Math.hypot(x-this.sight.x,z-this.sight.z)<Math.max(r,this.sight.reach)
 actorFloorMarker(at:{x:number;y:number;z:number}){return this.actorFloorView?.(at)}
 private underwater=false
 private underFade=0
 update(dt:number,fires:readonly boolean[],camera:T.Camera,waveFront:ParkWave|null){
  const {viewerX:x,viewerY:y,viewerZ:z}=this
  // Under water: the surface turns clear so you can see yourself. Bobbing at the surface used to
  // flip it every few frames (blue, dark riverbed, blue…), so going under needs the head a little
  // deeper than coming back up, and the change fades in over a moment.
  const deep=waterDepth(x,z)>.65,head=y+.65,surface=waterSurface(x,z)
  this.underwater=deep&&y<-.65&&head<surface-(this.underwater?-.04:.14)
  this.underFade=T.MathUtils.damp(this.underFade,this.underwater?1:0,5,dt)
  const submerged=this.underFade
  this.fountain.update(dt)
  this.halls.update(dt)
  const sees=this.sees
  this.landscape.update(dt,this.viewerX,this.viewerZ,sees)
  this.waterways.update(dt,submerged)
  this.city.update(dt)

  this.plazas.update(dt,this.viewerX,this.viewerZ,sees)
  for(const yard of this.playground)yard.update(this.viewerX,this.viewerZ,sees)
  this.christmas.update(dt,this.viewerX,this.viewerZ,sees)
  this.shops.update(dt)
  this.waterpark.setSubmerged(submerged)
  this.waterpark.update(dt,waveFront,Math.hypot(this.viewerX-waterpark.x,this.viewerZ-waterpark.z)<waterpark.r+120,{x:this.viewerX,y:this.viewerY??0,z:this.viewerZ,cut:this.showCutaway})
  this.fireLight.intensity=0
  this.fires.forEach((fire,id)=>{
   const {x,z}=fire.position,distance=Math.hypot(x-this.viewerX,z-this.viewerZ)
   const glow=fire.update(dt,fires[id]===true,sees(x,z,60),camera)
   if(distance<36&&glow>.008){
    this.fireLight.position.set(x,1.9,z)
    this.fireLight.intensity=glow*35
   }
  })
 }
 bounceAt(x:number,z:number){this.landscape.bounceAt(x,z)}
 move(pos:T.Vector3,dx:number,dz:number,open?:ArrayLike<number>){
  moveAcross(pos,dx,dz,open)
 }
}

// An icon cut to what was drawn (its clear edges trimmed) and fitted into 160 by 128 pixels.
function cropIcon(canvas:HTMLCanvasElement){
 const size=canvas.width,data=canvas.getContext('2d')!.getImageData(0,0,size,size).data
 let x0=size,y0=size,x1=-1,y1=-1
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(data[(y*size+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<0)return undefined
 const icon=document.createElement('canvas');icon.width=160;icon.height=128
 const w=x1-x0+1,h=y1-y0+1,fit=Math.min(152/w,120/h)
 const ctx=icon.getContext('2d')!;ctx.imageSmoothingQuality='high'
 ctx.drawImage(canvas,x0,y0,w,h,(160-w*fit)/2,(128-h*fit)/2,w*fit,h*fit)
 return icon
}
