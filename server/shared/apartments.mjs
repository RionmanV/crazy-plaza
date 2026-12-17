// 아파트A: a five-storey block of flats placed in the map editor (additions of kind 'apartmentA',
// up to maxApartments). A plain rectangle, 32 m by 20 m. One big glass entrance in the middle of the
// front opens onto a hall running straight back; at its end the lift (the shared cabin of
// lift-cabin.mjs, like the 대저택's) and beside it the stairs, inside the building, which also climb to
// the roof. On every floor the hall leads to the two flats' front doors, one on each side.
// Each flat: 현관, 거실 (front, the big window), 부엌·식탁 (open to the 거실), 화장실 (a mirror over
// the 세면대), and an L-shaped 방 with its wardrobe in the corner behind the 화장실.
// Local coordinates: x across the front, z towards the front (+z), from the middle of the block;
// it always faces +z (the lift cabin only works that way).
import {blocks,basement,garages} from './residential.mjs'
import {furnitureSeats} from './furniture.mjs'

export const apartmentSize={w:16,d:10,floor:3.8,floors:5,hall:4}
const {w:W,d:D,floor:H,floors:F,hall:C}=apartmentSize
export const apartmentLevels=Array.from({length:F},(_,k)=>k*H)
export const apartmentRoof=F*H
export const apartmentFloorNames=['지하 1층 · 주차장',...apartmentLevels.map((_,k)=>`${k+1}층`)]
export const levelsFor=a=>Array.from({length:a.floors},(_,k)=>k*H)
export const liftLevels=a=>[basement,...levelsFor(a)]
export const floorNamesFor=a=>['지하 1층 · 주차장',...levelsFor(a).map((_,k)=>(k+1)+'층')]
const t=.16,slab=.26
// The hall (x -C..C) ends at stairFront: the lift on its west half, the stairwell (x 0..C) on its east.
const stairFront=-D+5.6
export const apartmentPlan={west:-W,east:W,front:D,back:-D,hall:C,stairFront,stairX:0,liftX:-C/2,liftZ:stairFront-1.4,
 shaft:{left:-C/2-1.65,right:-C/2+1.65,back:stairFront-2.9},landing:stairFront-3.8,entrance:1.3}
const P=apartmentPlan
// Areas of a floor: 0 the west flat, 1 the hall (with the lift and the stairs), 2 the east flat.
export const apartmentArea=x=>x<-C?0:x>C?2:1
// Each flat in its own frame: u from the hall outwards (0..12), v from the front wall backwards (0..20).
export const flatSize={u:W-C,v:2*D}
export const apartmentRooms={
 living:{u:[0,12],v:[0,7],name:'거실'},
 foyer:{u:[0,3.6],v:[7,13],name:'현관'},
 kitchen:{u:[3.6,12],v:[7,13],name:'부엌'},
 bedroom:{u:[0,7.6],v:[13,20],name:'방'},
 bath:{u:[7.6,12],v:[13,17.6],name:'화장실'},
 bedNook:{u:[7.6,12],v:[17.6,20],name:'방'},
}
// along: the wall the door sits in runs along 'u' (at depth v) or along 'v' (at u).
export const flatDoorsLocal={
 entry:{u:0,v:10,half:1,along:'v'},
 bedroom:{u:1.8,v:13,half:.8,along:'u'},
 bath:{u:10.2,v:13,half:.75,along:'u'},
}
// B형은 평면이 1.5배지만 문은 사람 크기에 맞춘다. 벽과 문이 같은 로컬 반폭을 사용한다.
export function openingHalf(room,suite){
 const half=room==='entrance'?apartmentPlan.entrance:flatDoorsLocal[room].half
 return suite?(room==='entrance'?1.44:half)/1.5:half
}
// Windows on a flat's outside walls: front (v 0), side (u 12) and back (v 20); at: along that wall,
// y: middle height above the floor. Five a flat, each well apart from the next.
export const flatWindows=[
 {wall:'front',at:7,y:1.3,w:3,h:2,room:'living',balcony:true},
 {wall:'side',at:3.5,y:1.55,w:1.6,h:1.4,room:'living'},
 {wall:'side',at:10,y:1.8,w:1.4,h:.9,room:'kitchen'},
 {wall:'side',at:15.3,y:2.15,w:.7,h:.55,room:'bath'},
 {wall:'back',at:4.4,y:1.55,w:2,h:1.4,room:'bedroom'},
]
// The two flats of a floor: west (u runs to -x) and east (u runs to +x).
const flatSides=[{x0:-C,dir:-1},{x0:C,dir:1}]
export const flatToLocal=(flat,u,v)=>({x:flatSides[flat].x0+flatSides[flat].dir*u,z:D-v})
// Facing in a flat's frame: 'u' towards the outer end, '-u' towards the hall, 'v' to the back, '-v' to the front.
export function flatYaw(flat,facing){
 const dir=flatSides[flat].dir
 return {u:dir*Math.PI/2,'-u':-dir*Math.PI/2,v:Math.PI,'-v':0}[facing]
}
export const flatNumber=(floor,flat)=>`${floor+1}0${flat+1}호`

// Both collision walls and the renderer use these positions for the same window openings.
export function apartmentWindows(floor,suite=false){
 const items=[0,1].flatMap(flat=>flatWindows.map(w=>{
  const side=flat?1:-1
  if(w.wall==='side')return {...w,x:side*(W-t),z:D-w.at,axis:'z',out:side,face:side>0?'east':'west'}
  const out=w.wall==='front'?1:-1
  return {...w,x:flatToLocal(flat,suite&&w.wall==='front'?6.1:w.at,0).x,z:out*(D-t),axis:'x',out,face:w.wall}
 }))
 const hall=(x,z,y,w,h,out)=>({x,z,y,w,h,axis:'x',out,face:out>0?'front':'back',hall:true})
 if(floor>0)items.push(hall(0,D-t,1.6,2.4,1.6,1))
 items.push(hall(P.stairX+C/2,-D+t,H/2+.95,1.2,1,-1))
 return items
}

export const apartmentSpots=blocks
// 승강기 차체와 출입문은 두 형 모두 같은 실제 크기다.
export const apartmentLifts=blocks.map(a=>({x:a.x+P.liftX*a.scale,z:a.z+stairFront*a.scale-1.4,cabinEntry:.98}))
export const insideApartment=(a,x,z,grow=0)=>Math.abs(x-a.x)<(a.w??W)+grow&&Math.abs(z-a.z)<(a.d??D)+grow
export const apartmentAt=(x,z,grow=0)=>apartmentSpots.findIndex(a=>insideApartment(a,x,z,grow))
// The floor a duck is on (0..4), 5 on the roof.
export const apartmentFloor=(y,floors=F)=>Math.max(0,Math.min(floors,Math.floor((y+.4)/H)))

// Every solid piece of one block, in local units. level: the storey it belongs to; area: the flat or
// hall it is inside (-1: the building's frame, seen from everywhere); near: an outside wall between
// the camera and the inside (front and east), hidden on your own storey when you are in.
function shell(F){
 const suite=F===8,entrance=openingHalf('entrance',suite)
 const parts=[]
 const block=(kind,x1,x2,z1,z2,bottom,top,level,area=-1,near=false)=>parts.push({x:(x1+x2)/2,z:(z1+z2)/2,w:(x2-x1)/2,d:(z2-z1)/2,bottom,top,kind,level,area,...(near?{near:true}:{})})
 // A wall along x (at z) or along z (at x), with doorways: gaps [[from,to,doorTop]...] get a header.
 const wall=(along,at,from,to,bottom,top,level,kind,area=-1,near=false,gaps=[])=>{
  const piece=(a,b,lo,hi,part=kind)=>along==='x'?block(part,a,b,at-t,at+t,lo,hi,level,area,near):block(part,at-t,at+t,a,b,lo,hi,level,area,near)
  let start=from
  for(const [a,b,head,sill] of [...gaps].sort((p,q)=>p[0]-q[0])){
   if(a>start)piece(start,a,bottom,top)
   if(sill!==undefined){
    if(sill>bottom)piece(a,b,bottom,sill)
    piece(a,b,sill,head,'window')
   }
   if(head<top)piece(a,b,head,top)
   start=b
  }
  if(start<to)piece(start,to,bottom,top)
 }
 // A wall inside a flat, along u at depth v or along v at u (gaps in that wall's own units).
 const flatWall=(flat,along,at,from,to,bottom,top,level,gaps=[])=>{
  const span=(a,b,toX)=>{const p=toX(a),q=toX(b);return [Math.min(p,q),Math.max(p,q)]}
  // End at the inside face of the shell, not on its outer surface.
  if(along==='u'){
   from=Math.max(t,from);to=Math.min(W-C-2*t,to)
   const x=u=>flatToLocal(flat,u,at).x,[a,b]=span(from,to,x)
   wall('x',D-at,a,b,bottom,top,level,'partition',flat*2,false,gaps.map(([g1,g2,head])=>[...span(g1,g2,x),head]))
  }else{
   from=Math.max(2*t,from);to=Math.min(2*D-2*t,to)
   const z=v=>D-v,[a,b]=span(from,to,z)
   wall('z',flatToLocal(flat,at,0).x,a,b,bottom,top,level,'partition',flat*2,false,gaps.map(([g1,g2,head])=>[...span(g1,g2,z),head]))
  }
 }
 const {shaft}=P,ceilingGap=H-slab
 for(let k=0;k<=F;k++){
  const L=k*H
  // Floors above the ground, with holes for the lift shaft (the roof covers it) and the stairwell.
  if(k>0){
   const kind=k===F?'roof':'slab'
   block(kind,-W,W,stairFront,D,L-slab,L,k)
   block(kind,-W,-C,-D,stairFront,L-slab,L,k)
   block(kind,C,W,-D,stairFront,L-slab,L,k)
   if(k<F){
    block(kind,-C,shaft.left,-D,stairFront,L-slab,L,k)
    block(kind,shaft.left,shaft.right,-D,shaft.back,L-slab,L,k)
    block(kind,shaft.right,P.stairX,-D,stairFront,L-slab,L,k)
   }else block(kind,-C,P.stairX,-D,stairFront,L-slab,L,k)
  }
  if(k===F)break
  const top=L+ceilingGap
  // The outside walls: back and west always seen, front and east hidden on your storey inside.
  const windows=apartmentWindows(k,suite)
  const openings=face=>windows.filter(w=>w.face===face).map(w=>{
   const at=w[w.axis]
   return [at-w.w/2,at+w.w/2,L+w.y+w.h/2,L+w.y-w.h/2]
  })
  wall('x',-D+t,-W,W,L,top,k,'shell',-1,false,openings('back'))
  wall('z',-W+t,-D+2*t,D-2*t,L,top,k,'shell',-1,false,openings('west'))
  wall('z',W-t,-D+2*t,D-2*t,L,top,k,'shell',-1,true,openings('east'))
  const front=openings('front')
  if(k===0)front.push([-entrance,entrance,L+2.8])
  wall('x',D-t,-W,W,L,top,k,'shell',-1,true,front)
  // The hall's two walls, each with its flat's front door.
  for(const flat of [0,1]){
   const d=flatDoorsLocal.entry,z=D-d.v,half=openingHalf('entry',suite)
   wall('z',flatSides[flat].x0,-D+2*t,D-2*t,L,top,k,'hallWall',-1,false,[[z-half,z+half,L+2.6]])
  }
  // The lift shaft (full storey height) with its landing doorway onto the hall.
  wall('x',stairFront,shaft.left-.11,shaft.right+.11,L,L+H,k,'lift',1,false,[[P.liftX-1.45,P.liftX+1.45,L+3.5]])
  wall('x',shaft.back,shaft.left-.11,shaft.right+.11,L,L+H,k,'lift',1)
  for(const x of [shaft.left,shaft.right])wall('z',x,shaft.back,stairFront,L,L+H,k,'lift',1)
  // Inside each flat.
  for(const flat of [0,1]){
   const door=room=>{
    const d=flatDoorsLocal[room],center=d.along==='u'?d.u:d.v,half=openingHalf(room,suite)
    return [center-half,center+half,L+2.4]
   }
   if(F===8){
    // B형은 바깥 창가에 서재, 안쪽에 신발장과 가림벽. 아일랜드 양옆은 개방한다.
    flatWall(flat,'v',8,0,6,L,top,k,[[2.1,4.2,L+2.65]])
    flatWall(flat,'u',6,8,12,L,top,k)
    flatWall(flat,'u',8,0,2.85,L,top,k)
    flatWall(flat,'v',3,10.8,13,L,top,k)
    flatWall(flat,'v',7.6,17.6,20,L,top,k,[[18.1,19.55,L+2.45]])
   }else{
   flatWall(flat,'u',7,0,3.6,L,top,k,[[.9,2.7,L+2.4]])         // 거실 | 현관 (an opening)
   flatWall(flat,'u',7,3.6,12,L,top,k,[[4.4,11.2,L+2.7]])      // 거실 | 부엌: open under a beam
   flatWall(flat,'v',3.6,7,13,L,top,k)                         // 현관 | 부엌
   }
   flatWall(flat,'u',13,0,7.6,L,top,k,[door('bedroom')])         // 현관·부엌 | 방
   flatWall(flat,'u',13,7.6,12,L,top,k,[door('bath')])           // 부엌 | 화장실
   flatWall(flat,'v',7.6,13,17.6,L,top,k)                      // 방 | 화장실
   flatWall(flat,'u',17.6,7.6,12,L,top,k)                      // 화장실 | 방 (its corner)
  }
  // The stairwell, between the lift and the east flat: its west wall, the wall between the two
  // flights, the half-way landing at the back, the steps (up towards the back, then forward again).
  wall('z',P.stairX+t,-D+2*t,stairFront,L,L+H,k,'stairShell',1)
  block('stairWall',P.stairX+1.9,P.stairX+2.1,P.landing,stairFront,L,L+H,k,1)
  block('landing',P.stairX+2*t,C-t,-D+2*t,P.landing,L+H/2-slab,L+H/2,k,1)
  const count=7,run=(stairFront-P.landing)/count,rise=H/2/count
  for(let i=0;i<count;i++){
   const up=L+(i+1)*rise,down=L+H/2+(i+1)*rise
   block('step',P.stairX+2*t,P.stairX+1.9,stairFront-(i+1)*run,stairFront-i*run,Math.max(L-.05,up-.32),up,k,1)
   block('step',P.stairX+2.1,C-t,P.landing+i*run,P.landing+(i+1)*run,Math.max(L+H/2-.05,down-.32),down,k,1)
  }
  // The ground floor's hall: letterboxes by the door.
  if(k===0)block('mailbox',-C+t,-C+.5,5.4,8.4,.75,2.05,0,1)
 }
 // The entrance canopy and its two posts.
 block('canopy',-3.1,3.1,D,D+2.3,3.05,3.3,0,-1,true)
 for(const x of [-2.8,2.8])block('post',x-.12,x+.12,D+1.95,D+2.19,0,3.05,0,-1,true)
 // The roof: a parapet, the lift's machine room, the stair hut with its doorway to the front.
 const R=F*H,hut=2.8,hutFront=stairFront+2.4
 wall('x',-D+t,-W,W,R,R+1.1,F,'parapet')
 wall('x',D-t,-W,W,R,R+1.1,F,'parapet')
 wall('z',-W+t,-D,D,R,R+1.1,F,'parapet')
 wall('z',W-t,-D,D,R,R+1.1,F,'parapet')
 block('machine',shaft.left-.3,shaft.right+.3,shaft.back-.3,stairFront+.2,R,R+2.3,F)
 wall('z',P.stairX+t,-D+2*t,hutFront,R,R+hut,F,'hut')
 wall('z',C-t,-D+2*t,hutFront,R,R+hut,F,'hut')
 wall('x',-D+t,P.stairX,C,R,R+hut,F,'hut')
 wall('x',hutFront,P.stairX,C,R,R+hut,F,'hut',-1,false,[[P.stairX+.6,C-.5,R+2.3]])
 block('hutRoof',P.stairX-.1,C+.1,-D,hutFront+.25,R+hut,R+hut+.22,F)
 block('rail',P.stairX+2*t,P.stairX+1.9,stairFront,stairFront+.08,R,R+1.05,F)
 return parts
}
export const apartmentPartsLocal=shell(5)
const largeShell=shell(8)
export const partsFor=a=>a.kind==='apartmentB'?largeShell:apartmentPartsLocal
export const apartmentParts=blocks.map(a=>{
 const s=a.scale,parts=partsFor(a)
 const shell=parts.filter(p=>p.kind!=='lift').map(p=>({...p,x:a.x+p.x*s,z:a.z+p.z*s,w:p.w*s,d:p.d*s}))
 const shaft=parts.filter(p=>p.kind==='lift')
 const base=shaft.filter(p=>p.level===0).map(p=>({...p,bottom:basement+p.bottom,top:0,level:-1}))
 return shell.concat([...shaft,...base].map(p=>({...p,x:a.x+p.x+P.liftX*(s-1),z:a.z+p.z+stairFront*(s-1)})))
})

// Furniture of one flat, in its own frame (u, v, facing); the same in every flat. Tables, the
// wardrobe and nightstands are drawn square to the block (w across x), so they face '-v'.
const piece=(kind,u,v,w,d,facing='-v',seats=0)=>({kind,u,v,w,d,facing,seats})
export const flatFurnitureLocal=[
 // 현관
 piece('shoeRack',3.18,8.3,.8,.24,'-u'),
 piece('plant',.6,12.4,.35,.35),
 // 거실
 piece('television',.65,3.5,1.42,.49,'u'),
 piece('rug',3.4,3.5,2.4,1.9),
 piece('coffeeTable',3.4,3.5,.6,1.2),
 piece('sofa',6,3.5,1.86,.8,'-u',3),
 piece('plant',11.1,.85,.35,.35),
 // 부엌·식탁
 piece('fridge',4.45,12.39,.62,.45),
 piece('counter',6.6,12.39,1.4,.45),
 piece('table',8.4,9.6,1.2,.75),
 ...[7.7,9.1].flatMap(u=>[piece('chair',u,8.55,.39,.38,'v',1),piece('chair',u,10.65,.39,.38,'-v',1)]),
 // 방
 piece('bed',5.75,16.2,1.85,1.66,'u',2),
 piece('nightstand',3.55,13.75,.35,.36),
 // 화장실
 piece('bathtub',9.9,16.85,1.3,.55),
 piece('sink',8.3,14.6,.92,.45,'u'),
 piece('toilet',11.3,14.6,.3,.38,'-u'),
 // 방, in its corner
 piece('wardrobe',10.2,19.3,1.3,.38),
]
// Plants in the hall by the entrance, on every floor (local x, z).
const suiteFurniture=[
 ...flatFurnitureLocal.filter(f=>f.v>=13||['television','sofa','coffeeTable','rug','fridge','counter'].includes(f.kind)),
 piece('shoeRack',1.4,8.4,.98,.26),piece('plant',2.6,11.6,.35,.35),
 piece('table',10,1.7,1.35,.65),piece('chair',10,2.52,.39,.38,'-v',1),
 piece('wardrobe',10.48,5.5,1.4,.38),piece('plant',11.36,.7,.35,.35),
 piece('counter',6.1,9.35,1.4,.45),piece('counter',8.55,12.39,1.4,.45),
 ...[5.6,6.6].map(u=>piece('chair',u,8.61,.39,.38,'v',1)),
 piece('table',9.84,8.46,1.2,.75),
 ...[9.38,10.3].flatMap(u=>[piece('chair',u,7.73,.39,.38,'v',1),piece('chair',u,9.19,.39,.38,'-v',1)]),
 piece('plant',11.45,11.78,.35,.35)
]
export const hallFurnitureLocal=[{kind:'plant',x:-3.3,z:9.2,w:.35,d:.35},{kind:'plant',x:3.3,z:9.2,w:.35,d:.35}]
export const furnitureTop={bed:.63,sofa:.61,chair:.56,wardrobe:2.25,nightstand:.58,counter:1.08,table:.84,coffeeTable:.51,fridge:2.36,
 shoeRack:.9,plant:1.1,bathtub:.62,sink:1.1,toilet:.5,television:2,rug:0}
export const apartmentFurniture=apartmentSpots.flatMap((a,apartment)=>levelsFor(a).flatMap((y,floor)=>[
 ...[0,1].flatMap(flat=>(a.scale>1?suiteFurniture:flatFurnitureLocal).map(f=>{
  const at=flatToLocal(flat,f.u,f.v)
  return {...f,x:a.x+at.x*a.scale,z:a.z+at.z*a.scale,y,yaw:flatYaw(flat,f.facing),apartment,floor,flat,area:flat*2}
 })),
 ...(a.scale>1&&floor===0?[piece('sofa',3.04,6,1.86,.8,'-u',3),piece('coffeeTable',1.88,6,.45,.94)].map(f=>({...f,x:a.x+f.u*a.scale,z:a.z+f.v*a.scale,y,yaw:-Math.PI/2,apartment,floor,flat:-1,area:1})):[]),
 ...hallFurnitureLocal.map(f=>({...f,u:0,v:0,facing:'-v',seats:0,x:a.x+f.x*a.scale,z:a.z+f.z*a.scale,y,yaw:0,apartment,floor,flat:-1,area:1})),
]))
export const apartmentSeats=furnitureSeats(apartmentFurniture)
export const apartmentTelevisions=apartmentFurniture.filter(f=>f.kind==='television')

// Doors: for each block first its lift doors (floor by floor), then the entrance, then each
// flat's front, 방 and 화장실 doors.
export const apartmentDoors=apartmentSpots.flatMap((a,apartment)=>[
 ...liftLevels(a).map((y,floor)=>({x:apartmentLifts[apartment].x,z:a.z+stairFront*a.scale,bottom:y,top:y+3.5,half:1.45,yaw:0,thick:.1,lift:true,apartment,floor})),
 {x:a.x,z:a.z+(D-t)*a.scale,bottom:0,top:2.8,half:openingHalf('entrance',a.scale>1)*a.scale,yaw:0,thick:.12,apartment,floor:0,room:'entrance'},
 ...levelsFor(a).flatMap((y,floor)=>[0,1].flatMap(flat=>Object.entries(flatDoorsLocal).map(([room,d])=>{
  const at=flatToLocal(flat,d.u,d.v)
  return {x:a.x+at.x*a.scale,z:a.z+at.z*a.scale,bottom:y,top:y+(room==='entry'?2.6:2.4),half:openingHalf(room,a.scale>1)*a.scale,yaw:d.along==='v'?Math.PI/2:0,thick:.1,apartment,floor,flat,room}
 }))),
])
const solidOf=f=>f.kind==='plant'?{x:f.x,z:f.z,r:.32,bottom:f.y,top:f.y+furnitureTop.plant}:
 {x:f.x,z:f.z,w:f.w,d:f.d,yaw:f.yaw,bottom:f.y,top:f.y+furnitureTop[f.kind]}
export const apartmentSolids=[...apartmentParts.flat().map(({area,near,...p})=>p),...apartmentFurniture.filter(f=>f.kind!=='rug').map(solidOf)]
// The call button beside each lift door (E).
export const apartmentInteractionPoints=({x,z,y})=>apartmentLifts.flatMap((lift,apartment)=>liftLevels(blocks[apartment]).flatMap((floor,level)=>{
 const point={x:lift.x+1.05,z:lift.z+2.25,y:floor,kind:'apartmentLift',id:apartment*10+level,reach:2.5}
 return Math.abs(y-floor)<.65&&Math.hypot(x-point.x,z-point.z)<point.reach?[point]:[]
})).concat(apartmentTelevisions.flatMap((tv,id)=>{
 const reach=2.15,tx=tv.x+Math.sin(tv.yaw)*1.02,tz=tv.z+Math.cos(tv.yaw)*1.02
 if(Math.abs(y-tv.y)>=.65||Math.hypot(x-tx,z-tz)>=reach||apartmentAt(x,z)!==tv.apartment||
  (x-apartmentSpots[tv.apartment].x)*(tv.flat?1:-1)<C*blocks[tv.apartment].scale)return []
 return [{x:tx,z:tz,y:tv.y,kind:'apartmentTv',id,reach}]
}))
export const apartmentLiftSite=apartment=>'apartment'+apartment
export const apartmentOfSite=site=>{const n=/^apartment(\d+)$/.exec(site??'')?.[1];return n===undefined?-1:Number(n)}

// 동별 호출기와 6개 전용 구획. 번호는 엘리베이터에서 바라본 왼쪽부터.
export const sectors=blocks.flatMap((a,i)=>{
 if(!a.number)return []
 const g=garages[a.number<200?0:1],lift=apartmentLifts[i],s=Math.sign(a.z-g.z)
 const bays=Array.from({length:6},(_,k)=>({x:a.x+9+k*4.6,z:g.z+s*9,y:basement,yaw:s<0?0:Math.PI,b1:true}))
 return [{number:a.number,x:lift.x+3.5,z:lift.z+3,y:basement,bays}]
})
export const sectorAt=p=>Math.abs(p.y-basement)<.6?sectors.find(s=>Math.hypot(p.x-s.x,p.z-s.z)<2.3):undefined
export const flatId=(a,floor,flat)=>a?.number?'apt'+a.number+'-'+(floor+1)+'0'+(flat+1):null
export const apartmentHomes=blocks.filter(a=>a.number).flatMap(a=>levelsFor(a).flatMap((_,floor)=>[0,1].map(flat=>({
 id:flatId(a,floor,flat),label:a.number+'동 '+flatNumber(floor,flat),kind:a.kind,x:a.x,z:a.z,number:a.number
}))))
