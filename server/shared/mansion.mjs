import {parkingFloor,basement as apartmentBase} from './residential.mjs'
import {cabinPanel} from './lift-cabin.mjs'
import {storedMapLayout} from './map-layout.mjs'
import {furnitureSeats} from './furniture.mjs'

// Where the map editor put it (shared/map-layout.json); its drive and road move along with it.
export const mansionHome={x:203,z:-104}
const placed=storedMapLayout.homes.mansion??mansionHome
export const mansionMoved=placed.x!==mansionHome.x||placed.z!==mansionHome.z
// Its road from the south and the drive down to the garage, for the mansion standing at 'at'
// (shared/terrain.mjs connects a moved one's road to the nearest road).
export function mansionPaths(at){
 const shift=([x,z])=>[+(x+at.x-203).toFixed(2),+(z+at.z+104).toFixed(2)]
 return {road:[[203,-40],[203,-55],[203,-70],[203,-82],[203,-90]].map(shift),
  drive:[[203,-66],[207,-66],[211.7,-67.4],[214.5,-71],[214.5,-75.9]].map(shift)}
}
export const mansion={x:placed.x,z:placed.z,w:17,d:13,upper:4.2,roof:8.4,basement:-4.2}
const facade=mansion.z+mansion.d
export const mansionRamp={x:mansion.x+11.5,w:5,foot:facade-8,mouth:facade+15}
export const {road:mansionRoad,drive:mansionDrive}=mansionPaths(placed)
export const mansionLevels=[mansion.basement,0,mansion.upper]
const at=(x,z)=>({x:mansion.x+x,z:mansion.z+z})
export const mansionBays=[-8,8].flatMap(z=>[-11.8,-5.8,.2].map(x=>({...at(x,z),y:mansion.basement,yaw:z<0?0:Math.PI,w:2.8,d:3.5})))
export const mansionLift={...at(12,-8),w:1.6,d:1.45}
export const mansionStairs={left:1.3,right:4.8,start:5.8,end:-2.7,count:14}
export const mansionBedroomWall=-5.05
export const mansionBedroomOpenings=[[-11.2,-8.55]]
const liftHallStart=6.2
export const mansionBookcase={x:7.21,z:9.6,half:.74}
export const mansionLiftPanel={x:mansionLift.x+cabinPanel.x,z:mansionLift.z+cabinPanel.z}
// Local wall bounds. Both bathrooms have an accessible pocket door on their south side.
export const mansionBaths=[
 {left:-17,right:-8.8,back:-13,front:-3.5,doorX:-12.8,y:0},
 {left:-17,right:-10.9,back:3.4,front:9.2,doorX:-12.9,y:mansion.upper},
]
export const mansionDoors=[
 ...mansionLevels.map(y=>({...at(12,-6.6),bottom:y,top:y+3.5,half:1.45,lift:true})),
 ...mansionBaths.map(bath=>({...at(bath.doorX,bath.front),bottom:bath.y,top:bath.y+2.8,half:1,lift:false})),
 {...at(mansionBookcase.x,mansionBookcase.z),bottom:mansion.upper,top:mansion.upper+2.45,half:mansionBookcase.half,lift:false,secret:true},
].map(door=>({...door,yaw:0,thick:.1}))
export const mansionBookcaseDoor=mansionDoors.length-1
export const mansionDesk={...at(-13,0),y:mansion.basement}
export const mansionFixtures=[
 {...at(-9.63,-7.5),y:0,yaw:-Math.PI/2,kind:'sink',label:'세면대 물 틀기'},
 {...at(-15.45,-11.65),y:0,kind:'shower',label:'샤워기 켜기'},
 {...at(9.15,6.51),y:0,yaw:Math.PI,kind:'kitchen',label:'주방 수도 틀기'},
 {...at(-12.4,4.3),y:mansion.upper,kind:'sink',label:'세면대 물 틀기'},
 {...at(-15.48,4.8),y:mansion.upper,kind:'shower',label:'샤워기 켜기'},
 {...at(-8.7,2.4),y:0,kind:'fire',label:'벽난로 켜기'},
 {...at(8.8,11.64),y:mansion.upper,kind:'musicBox',label:'별빛 오르골 켜기'},
 {...at(-13.35,8.72),y:0,yaw:Math.PI/2,kind:'readingLamp',label:'거실 무드등 켜기'},
 {...at(16.16,-1.8),y:mansion.upper,yaw:-Math.PI/2,kind:'aquarium',label:'수족관 조명 켜기'},
 {...at(11.56,10.85),y:mansion.upper,yaw:Math.PI/2,kind:'television',label:'라운지 TV 켜기'},
]
export const mansionMusic=mansionFixtures.findIndex(f=>f.kind==='musicBox')
const offsetFixture=(f,d)=>({x:f.x+d*Math.sin(f.yaw??0),z:f.z+d*Math.cos(f.yaw??0)})
const furnishing=(kind,x,z,y,w,d,yaw,seats=0)=>({...at(x,z),kind,y,w,d,yaw,seats})
const upper=mansion.upper
export const mansionFurniture=[
 furnishing('sofa',-8.7,8.7,0,2.25,.82,Math.PI,3),
 furnishing('sofa',-12.7,5.45,0,1.55,.78,Math.PI/2,2),
 furnishing('sofa',16.03,10.13,upper,1.86,.8,-Math.PI/2,3),
 furnishing('bed',-9,-11.03,upper,1.85,1.66,0,2),
 furnishing('bed',6.95,-11.14,upper,1.16,1.55,0,1),
 furnishing('coffeeTable',-8.7,5.35,0,1.43,.67,0),
 furnishing('table',10.15,1.35,0,1.85,.86,0),
 ...[-.15,2.85].flatMap(z=>[9.17,11.13].map(x=>furnishing('chair',x,z,0,.39,.38,z<1?0:Math.PI,1))),
 furnishing('counter',11.25,7.1,0,3.4,1.04,Math.PI),
 furnishing('fridge',15.8,7.1,0,.79,.72,-Math.PI/2),
 furnishing('wardrobe',-14.45,-12.05,upper,1.17,.74,0),
 furnishing('wardrobe',2.10,-12.05,upper,1.29,.74,0),
 ...[-11.46,-6.54,8.77].map(x=>furnishing('nightstand',x,-12.35,upper,.35,.36,0)),
]
export const mansionSeats=furnitureSeats(mansionFurniture)
// Positions for each estate, translated from the original architectural plan.
export const estates=[...(storedMapLayout.removed?.includes('homes:mansion')?[]:[{...mansion,id:'mansion'}]),...storedMapLayout.additions.filter(a=>a.kind==='mansion').map(a=>({...a,id:'mansion'+a.number}))].map((p,index)=>{
 const dx=p.x-mansion.x,dz=p.z-mansion.z
 const offset=q=>p.id!=='mansion'?{...q,x:q.x+dx,z:q.z+dz}:q
 return {id:p.id,x:p.x,z:p.z,index,dx,dz,offset,lift:offset(mansionLift),desk:offset(mansionDesk),bays:mansionBays.map(offset)}
})
export const estateAt=(x,z,grow=0)=>estates.find(e=>Math.abs(x-e.x)<mansion.w+grow&&Math.abs(z-e.z)<mansion.d+grow)
export const nearGarageDesk=p=>inMansionGarage(p)&&estates.some(e=>Math.hypot(p.x-e.desk.x,p.z-e.desk.z)<2.3)
export const insideMansion=(x,z,grow=0)=>Math.abs(x-mansion.x)<mansion.w+grow&&Math.abs(z-mansion.z)<mansion.d+grow
// 마당과 B1은 같은 좌표를 쓴다. 경사로를 거친 차만 아래층에 남는다.
export function carGround(car,x=car.x,z=car.z){
 const y=parkingFloor(x,z)
 if(y===apartmentBase&&!car.b1){
  const before=parkingFloor(car.x,car.z)
  if(before===apartmentBase||!before)return 0
 }
 return y||garageGround(x,z)
}
export function garageGround(x,z){
 const garage=parkingFloor(x,z)
 if(garage<0)return garage
 for(const e of estates){
  if(Math.abs(x-e.x)>18||z<e.z-14||z>e.z+29)continue
  const y=localGarageGround(x-e.dx,z-e.dz)
  if(y)return y
 }
 return 0
}
function localGarageGround(x,z){
 if(Math.abs(x-mansionRamp.x)<=mansionRamp.w+.001&&z>=mansionRamp.foot&&z<=mansionRamp.mouth){
  const t=(mansionRamp.mouth-z)/(mansionRamp.mouth-mansionRamp.foot),ease=.09
  const grade=t<ease?t*t/(2*ease):t>1-ease?1-ease-(1-t)**2/(2*ease):t-ease/2
  return mansion.basement*grade/(1-ease)
 }
 if(insideMansion(x,z,.001))return mansion.basement
 return 0
}
export const inMansionGarage=p=>!!estateAt(p.x,p.z)&&Math.abs((p.y??0)-mansion.basement)<.8
export const mansionClearance=(x,z,grow=0)=>estates.some(e=>insideMansion(x-e.dx,z-e.dz,grow+2)||Math.abs(x-e.dx-mansionRamp.x)<mansionRamp.w+grow+2&&z-e.dz>=mansionRamp.foot-grow&&z-e.dz<=mansionRamp.mouth+grow)
// ShapeGeometry's second coordinate is negative world Z.
export const mansionGroundHole=[
 [-17,-13],[17,-13],[17,13],[16.5,13],[16.5,mansionRamp.mouth-mansion.z],[6.5,mansionRamp.mouth-mansion.z],[6.5,13],[-17,13]
].map(([x,z])=>[mansion.x+x,-mansion.z-z])

const parts=[]
const block=(kind,x1,x2,z1,z2,bottom,top,level,drive=false)=>{
 parts.push({...at((x1+x2)/2,(z1+z2)/2),w:(x2-x1)/2,d:(z2-z1)/2,bottom,top,kind,level,...(drive?{bridge:true}:{})})
}
const wallX=(z,x1,x2,bottom,top,level,kind='wall')=>block(kind,x1,x2,z-.16,z+.16,bottom,top,level)
const wallZ=(x,z1,z2,bottom,top,level,kind='wall')=>block(kind,x-.16,x+.16,z1,z2,bottom,top,level)
const b=mansion.basement,u=mansion.upper
block('garageFloor',-17,17,-13,13,b-.25,b,-1,true)
block('slab',-17,4.8,-13,13,-.28,0,0,true)
for(const [floor,level] of [[0,0],[u,1]]){
 for(const [x1,x2,z1,z2] of [[4.8,10.35,-13,13],[13.65,17,-13,13],[10.35,13.65,-13,-9.45],[10.35,13.65,-6.6,13]])
  block('slab',x1,x2,z1,z2,floor-.26,floor,level,true)
}
const {left,right,start,end,count}=mansionStairs
for(const [x1,x2,z1,z2] of [[-17,left,-13,13],[left,right,-13,end],[left,right,start,13]])
 block('slab',x1,x2,z1,z2,u-.26,u,1,true)
block('roof',-17.65,17.65,-13.6,13.6,8.05,mansion.roof,2,true)

wallX(-13,-17,17,b,-.28,-1);wallZ(-17,-13,13,b,-.28,-1);wallZ(17,-13,13,b,-.28,-1)
wallX(13,-17,6.5,b,-.28,-1);wallX(13,16.5,17,b,-.28,-1)
// Retaining walls follow the driveway grade, leaving the mouth flush with the road.
for(let z=mansionRamp.foot-mansion.z;z<mansionRamp.mouth-mansion.z;z++){
 const end=z+1,ground=garageGround(mansionRamp.x,mansion.z+end)
 const top=z<13?ground+.17:Math.max(.24,ground+.43)
 for(const x of [6.5,16.5])wallZ(x,z,end,b,top,-1,'retaining')
}
for(const [floor,level] of [[0,0],[u,1]]){
 const top=level===0?u-.25:8.05
 if(level===0)wallZ(-17,-12.84,12.84,floor,top,level,'shell')
 else{
  wallZ(-17,-12.84,-4.05,floor,top,level,'shell')
  wallZ(-17,-4.05,2.95,floor,top,level,'shell')
  wallZ(-17,2.95,9.55,floor,top,level,'privacy')
  wallZ(-17,9.55,12.84,floor,top,level,'shell')
 }
 wallZ(17,-12.84,12.84,floor,top,level,'shell')
 wallX(-13,-17,17,floor,top,level,'shell')
 if(level===0){wallX(13,-17,-2.15,floor,top,level,'front');wallX(13,2.15,17,floor,top,level,'front')}
 else wallX(13,-17,17,floor,top,level,'front')
}
for(const {left,right,back,front,doorX,y} of mansionBaths){
 const level=y===0?0:1,top=level===0?u-.26:8.05
 const innerBack=y===0?back+.32:back
 wallX(innerBack,left+.16,right+.16,y,top,level,'bathWall')
 wallZ(left+.32,innerBack+.16,front-.16,y,top,level,'bathWall')
 wallZ(right,innerBack+.16,front-.16,y,top,level,'bathWall')
 wallX(front,left,doorX-1,y,top,level,'bathWall')
 wallX(front,doorX+1,right,y,top,level,'bathWall')
 wallX(front,doorX-1,doorX+1,y+2.8,top,level,'bathWall')
}
const [[westA,westB]]=mansionBedroomOpenings,wall=mansionBedroomWall
for(const [a,z] of [[-16.84,westA],[westB,liftHallStart]])wallX(wall,a,z,u,8.05,1,'partition')
for(const [a,z] of mansionBedroomOpenings)wallX(wall,a,z,u+2.85,8.05,1,'partition')
wallZ(.2,-12.84,wall-.16,u,8.05,1,'partition')
const tread=(start-end)/count
for(let step=0;step<count;step++){
 const z=start-step*tread,top=(step+1)*u/count
 block('step',left+.18,right-.18,z-tread,z,Math.max(-.05,top-.32),top,0,true)
}
// Upstairs railing protects both sides of the opening while leaving the north landing clear.
for(const x of [left-.025,right+.025])wallZ(x,end+.03,start-.03,u,u+.91,1,'stairGuard')
wallX(start,left,right,u,u+.91,1,'stairGuard')
const shelf=mansionBookcase
wallX(shelf.z,5.01,shelf.x-shelf.half,u,8.05,1,'studyWall')
wallX(shelf.z,shelf.x+shelf.half,10.87,u,8.05,1,'studyWall')
wallX(shelf.z,shelf.x-shelf.half,shelf.x+shelf.half,u+2.45,8.05,1,'studyWall')
for(const x of [5.01,10.87])wallZ(x,shelf.z+.16,12.84,u,8.05,1,'studyWall')
for(const [floor,level] of [[b,-1],[0,0],[u,1]]){
 wallZ(10.35,-9.45,-6.6,floor,floor+3.5,level,'lift')
 wallZ(13.65,-9.45,-6.6,floor,floor+3.5,level,'lift')
 wallX(-9.45,10.35,13.65,floor,floor+3.5,level,'lift')
 for(const x of [10.45,13.55])wallX(-6.6,x-.1,x+.1,floor,floor+3.5,level,'lift')
}
export const mansionParts=parts
export const mansionSolids=[...parts,
 ...mansionBaths.map(bath=>({...at(bath.left+1.45,bath.front-1.52),w:.47,d:.72,bottom:bath.y,top:bath.y+1.08})),
 ...mansionFixtures.filter(f=>f.kind==='sink').map(f=>({...offsetFixture(f,-.145),w:.94,d:.525,yaw:f.yaw,bottom:f.y,top:f.y+1.12})),
 ...mansionFixtures.filter(f=>f.kind==='fire').map(f=>({x:f.x,z:f.z,w:1.49,d:.62,bottom:f.y,top:f.y+1.18})),
 ...mansionFixtures.filter(f=>f.kind==='readingLamp').map(f=>({x:f.x,z:f.z,r:.28,bottom:f.y,top:f.y+1.95})),
 ...mansionFixtures.filter(f=>f.kind==='shower').flatMap(f=>[
  {x:f.x-.99,z:f.z,w:.04,d:1.06,bottom:f.y,top:f.y+2.21},
  {x:f.x+1.05,z:f.z-.31,w:.035,d:.75,bottom:f.y,top:f.y+2.21}
 ]),
 ...mansionFixtures.filter(f=>f.kind==='musicBox').map(f=>({x:f.x,z:f.z,r:.46,bottom:f.y,top:f.y+1.16})),
 ...mansionFixtures.filter(f=>f.kind==='aquarium'||f.kind==='television').map(f=>({x:f.x,z:f.z,w:f.kind==='aquarium'?1.28:1.42,d:f.kind==='aquarium'?.62:.49,yaw:f.yaw,bottom:f.y,top:f.y+(f.kind==='aquarium'?1.98:.72)})),
 ...mansionFurniture.flatMap(f=>{
 const top={bed:.63,sofa:.61,chair:.56,wardrobe:2.25,nightstand:.58,counter:1.08,table:.84,coffeeTable:.51,fridge:2.36}[f.kind]
 return [{x:f.x,z:f.z,w:f.w,d:f.d,yaw:f.yaw,bottom:f.y,top:f.y+top}]
})]
export function mansionInteractionPoints(player){
 const e=estateAt(player.x,player.z,3)
 if(!e)return []
 return localInteractions({...player,x:player.x-e.dx,z:player.z-e.dz}).map(p=>({...e.offset(p),
  id:p.id+e.index*(p.kind==='mansionLift'?10:p.kind==='mansionFixture'?mansionFixtures.length:1)}))
}
function localInteractions(player){
 const points=[]
 for(const [id,y] of mansionLevels.entries())if(Math.abs(player.y-y)<.65)
  points.push({...mansionLift,z:mansionLift.z+2.15,y,kind:'mansionLift',id,reach:1.9})
 points.push({...mansionDesk,kind:'mansionGarage',id:0,reach:1.8})
 mansionFixtures.forEach((p,id)=>{
  const approach={sink:.67,fire:.7,kitchen:1.1,readingLamp:.6,musicBox:-.94,aquarium:1.05,television:.95}[p.kind]??0
  points.push({...offsetFixture(p,approach),y:p.y,kind:'mansionFixture',id,reach:1.85})
 })
 return points.filter(p=>Math.abs(p.y-player.y)<.65&&Math.hypot(p.x-player.x,p.z-player.z)<p.reach)
}
export const mansionLiftExit=level=>({x:mansionLift.x,z:mansionLift.z+2.15,y:mansionLevels[level]})
