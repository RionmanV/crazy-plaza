import {sampleCurve,distanceToSegment} from './curve.mjs'

// 크레이지 베이: the water park in the north-east corner of the meadow, laid out from the owner's
// sketch (프레젠테이션1.pptx). A castle wall (성벽) runs round it: long straight stretches joined by
// tight round corners. Inside, a lazy river (유수풀) loops round the whole park, with a second arm
// that leaves the main loop past the giant cave (거대 동굴). In the middle the wave pool (파도풀):
// a wide beach-shaped lagoon with two islands and a straight wave channel (직사각형) whose end wall
// sends the waves out. The old diving pool and tower (다이빙대) stand north of it, the giant slide
// (거대 슬라이드) south-east, and on the east side the indoor hall (실내동): the river runs through
// it, a hot spring (온천) on the ground floor and the food court (식당가) with tube rental upstairs.
// The ∩-shaped arch gate (입구) is in the south-west wall. North is -z.
// The park was drawn at full size and then pulled together to half the ground (0.7 each way) round
// the middle of the indoor hall's east wall, which stays where it is (so the hall and everything in it
// is unchanged). at(x, z): a spot of the drawing in the park as built. Rides, pools and buildings keep
// their size and shape and only move (moved(...): how far a group drawn round x, z moves); the river,
// the lagoon, the giant slide's course and the castle wall shrink with the ground.
const shrink=.7,pivot=[820,-575.5]
const at=(x,z)=>[+(pivot[0]+(x-pivot[0])*shrink).toFixed(2),+(pivot[1]+(z-pivot[1])*shrink).toFixed(2)]
const moved=(x,z)=>{const [a,b]=at(x,z);return [+(a-x).toFixed(2),+(b-z).toFixed(2)]}
const shift=([dx,dz],x,z)=>({x:+(x+dx).toFixed(2),z:+(z+dz).toFixed(2)})
const fortMove=moved(552,-405)
// The big rides keep their full size too and only move: the lagoon with the rapids north of it (and
// what stands on its beaches) as one piece, and the giant slide as another. The river is drawn anew
// round them.
const lagoonMove=[68,0],slideMove=[27,-84]
const by=([dx,dz],[x,y,z])=>[+(x+dx).toFixed(2),y,+(z+dz).toFixed(2)]
export const waterpark={...shift(moved(578,-540),578,-540),r:+(228*shrink).toFixed(1),label:'크레이지 베이'}

// ---- Castle wall -------------------------------------------------------------------------------
// Corners [x, z, round]: straight runs between them, a circular bend of radius `round` at each.
const wallCorners=[[345,-432,26],[342,-792,30],[560,-823,46],[817,-690,34],[822,-262,58],[600,-256,40]].map(([x,z,r],i)=>[...(i===3?[x,z]:at(x,z)),r*shrink])
function rounded(corners,step=2){
 const out=[]
 for(let i=0;i<corners.length;i++){
  const [px,pz,r]=corners[i],[ax,az]=corners[(i+corners.length-1)%corners.length],[bx,bz]=corners[(i+1)%corners.length]
  let ux=ax-px,uz=az-pz,vx=bx-px,vz=bz-pz
  const ul=Math.hypot(ux,uz),vl=Math.hypot(vx,vz);ux/=ul;uz/=ul;vx/=vl;vz/=vl
  const half=Math.acos(Math.max(-1,Math.min(1,ux*vx+uz*vz)))/2,tangent=r/Math.tan(half)
  let bx2=ux+vx,bz2=uz+vz;const bl=Math.hypot(bx2,bz2);bx2/=bl;bz2/=bl
  const cx=px+bx2*r/Math.sin(half),cz=pz+bz2*r/Math.sin(half)
  const from=Math.atan2(pz+uz*tangent-cz,px+ux*tangent-cx),to=Math.atan2(pz+vz*tangent-cz,px+vx*tangent-cx)
  let sweep=to-from;while(sweep>Math.PI)sweep-=Math.PI*2;while(sweep<-Math.PI)sweep+=Math.PI*2
  const count=Math.max(2,Math.ceil(Math.abs(sweep)*r/step))
  for(let k=0;k<=count;k++){const a=from+sweep*k/count;out.push([+(cx+Math.cos(a)*r).toFixed(2),+(cz+Math.sin(a)*r).toFixed(2)])}
 }
 // Straight runs get points every `step` too (the gate opening is cut out by points).
 const dense=[]
 out.forEach((p,i)=>{
  const q=out[(i+1)%out.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]),count=Math.max(1,Math.ceil(len/step))
  for(let k=0;k<count;k++)dense.push([+(p[0]+(q[0]-p[0])*k/count).toFixed(2),+(p[1]+(q[1]-p[1])*k/count).toFixed(2)])
 })
 return dense
}
export const wallOutline=rounded(wallCorners)
export const wallHeight=4.4,wallThick=1.7
// The gate: on the south-west run of the wall, facing out (yaw turns local +z to the outside).
const gateAt=.737,[g0x,g0z]=wallCorners[5],[g1x,g1z]=wallCorners[0]
export const parkGate=(()=>{
 const x=g0x+(g1x-g0x)*gateAt,z=g0z+(g1z-g0z)*gateAt,len=Math.hypot(g1x-g0x,g1z-g0z)
 const ax=(g1x-g0x)/len,az=(g1z-g0z)/len
 // Outward normal: away from the park's middle.
 let nx=az,nz=-ax
 if((x-waterpark.x)*nx+(z-waterpark.z)*nz<0){nx=-nx;nz=-nz}
 return {x:+x.toFixed(2),z:+z.toFixed(2),ax,az,nx,nz,yaw:Math.atan2(nx,nz),half:9,span:7,pillar:2,rise:6,top:15.5}
})()
// Where the road ends, just outside the arch.
export const parkEntrance={x:+(parkGate.x+parkGate.nx*14).toFixed(1),z:+(parkGate.z+parkGate.nz*14).toFixed(1)}
// The indoor hall (실내동): the castle wall stops at it, its east face closes the gap.
export const hall={x0:695,x1:820,z0:-640,z1:-511,top:9.5,floor:4.5,thick:.4}
const inHallBox=(x,z,grow=0)=>x>hall.x0-grow&&x<hall.x1+grow&&z>hall.z0-grow&&z<hall.z1+grow
// The wall's straight pieces: sample the outline, drop the gate opening and the stretch the hall
// takes, then merge samples running the same way into one long box each.
export const wallRuns=[]
{
 let run=[]
 const flush=()=>{if(run.length>1)wallRuns.push(run);run=[]}
 const n=wallOutline.length
 // Start right after the gate, so no run wraps round the end of the list.
 let start=0,best=Infinity
 wallOutline.forEach(([x,z],i)=>{const d=Math.hypot(x-parkGate.x,z-parkGate.z);if(d<best){best=d;start=i}})
 for(let k=0;k<=n;k++){
  const [x,z]=wallOutline[(start+k)%n]
  const open=Math.hypot(x-parkGate.x,z-parkGate.z)<parkGate.half+parkGate.pillar*.5||inHallBox(x,z,.5)
  if(open)flush();else run.push([x,z])
 }
 flush()
}
export const wallSolids=wallRuns.flatMap(points=>{
 const boxes=[]
 let a=points[0]
 for(let i=1;i<points.length;i++){
  const b=points[i],next=points[i+1]
  const dir=Math.atan2(b[1]-a[1],b[0]-a[0])
  const bend=next?Math.abs(Math.atan2(Math.sin(Math.atan2(next[1]-b[1],next[0]-b[0])-dir),Math.cos(Math.atan2(next[1]-b[1],next[0]-b[0])-dir))):1
  if(next&&bend<.02)continue
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len
  boxes.push({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,w:len/2+wallThick*.35,d:wallThick/2,yaw:Math.atan2(-uz,ux),top:wallHeight,ax:a[0],az:a[1],bx:b[0],bz:b[1]})
  a=b
 }
 return boxes
})
// Is (x,z) inside the castle wall (the outline, closed through the gate and the hall)?
export function insidePark(x,z){
 let inside=false
 for(let i=0,j=wallOutline.length-1;i<wallOutline.length;j=i++){
  const [xi,zi]=wallOutline[i],[xj,zj]=wallOutline[j]
  if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside
 }
 return inside
}
// The ground the park covers (trees, benches and lamps stay off it).
export const parkDeck=(()=>{
 const xs=wallOutline.map(p=>p[0]),zs=wallOutline.map(p=>p[1])
 const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
 return {x:(x0+x1)/2,z:(z0+z1)/2,w:(x1-x0)/2+3,d:(z1-z0)/2+3}
})()

// ---- Lazy river (유수풀) ---------------------------------------------------------------------
// The main loop: a smooth closed curve through these points (the current runs in this order:
// east along the south, up the east side through the hall, west along the north through the
// cave, down the west side). The cave arm leaves it in the north and rejoins it in the west.
// (drawn for the pulled-together park: through the hall where it always ran, then round the north of
// the rapids, down the west side past the lagoon and along the south under the giant slide)
const mainBends=[
 [701,-374.8],[755.6,-390.4],[766.1,-438.6],[797.6,-486.3],[800,-500],[764,-556],[752,-640],[748,-690],
 [690,-716],[630,-722],[587,-722],[540.7,-700],[530.9,-629],[511.3,-559],[525.3,-505.8],[588.3,-461],[617,-398],
]
// The arm keeps its old line beside the rapids (it moves with them).
const caveArm=[mainBends[9],...[[545,-712],[512,-678],[478,-657]].map(([x,z])=>[x+lagoonMove[0],z+lagoonMove[1]]),mainBends[12]]
export const riverHalf=4.6
const resolution=1.2
const loop=(()=>{
 const count=(a,b)=>Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/resolution)
 const skip=count(mainBends.at(-1),mainBends[0])
 const total=mainBends.reduce((sum,point,i)=>sum+count(point,mainBends[(i+1)%mainBends.length]),0)
 return sampleCurve([mainBends.at(-1),...mainBends,mainBends[0],mainBends[1]],resolution).slice(skip,skip+total+1)
})()
const arm=sampleCurve(caveArm,resolution)
const cells=new Map(),cellSize=12
const cellKey=(x,z)=>Math.floor(x/cellSize)+4096*Math.floor(z/cellSize)
function channelOf(points,arm=false){
 const segments=[];let length=0
 for(let i=0;i<points.length-1;i++){
  const [x,z]=points[i],[nx,nz]=points[i+1],dx=nx-x,dz=nz-z,size=Math.hypot(dx,dz)
  if(size<1e-6)continue
  const segment={x,z,dx,dz,size,from:length,arm}
  length+=size;segments.push(segment)
  const reach=riverHalf+2
  for(let gx=Math.floor((Math.min(x,nx)-reach)/cellSize);gx<=Math.floor((Math.max(x,nx)+reach)/cellSize);gx++)
   for(let gz=Math.floor((Math.min(z,nz)-reach)/cellSize);gz<=Math.floor((Math.max(z,nz)+reach)/cellSize);gz++){
    const key=gx+4096*gz,list=cells.get(key)??[]
    list.push(segment);cells.set(key,list)
   }
 }
 return {points,segments,length,half:riverHalf}
}
const mainChannel=channelOf(loop),armChannel=channelOf(arm,true)
export const lazyRiver={points:loop,half:riverHalf,length:mainChannel.length}
export const caveRiver={points:arm,half:riverHalf,length:armChannel.length}
function along({segments,length},distance,side=0,closed=true){
 const at=closed?(distance%length+length)%length:Math.max(0,Math.min(length-1e-6,distance))
 let lo=0,hi=segments.length-1
 while(lo<hi){
  const middle=(lo+hi+1)>>1
  if(segments[middle].from<=at)lo=middle;else hi=middle-1
 }
 const {x,z,dx,dz,size,from}=segments[lo],t=(at-from)/size
 return {x:x+dx*t-dz/size*side,z:z+dz*t+dx/size*side,yaw:Math.atan2(dx,dz)}
}
export const lazyAt=(distance,side=0)=>along(mainChannel,distance,side)
export const caveAt=(distance,side=0)=>along(armChannel,distance,side,false)
// The water at (x,z): the nearest channel. Where the arm leaves the main loop, a swimmer stays in
// the main current until it is well inside the arm (it only takes over once it is the clearly
// nearer channel), so passing the fork does not pull you off the loop.
function riverAt(x,z){
 const nearby=cells.get(cellKey(x,z))
 if(!nearby)return null
 let best=Infinity,hit=null,nearest=Infinity
 for(const segment of nearby){
  const {x:sx,z:sz,dx,dz,size}=segment
  const t=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(size*size)))
  const toX=sx+dx*t-x,toZ=sz+dz*t-z,distance=Math.sqrt(toX*toX+toZ*toZ)
  if(distance>riverHalf)continue
  nearest=Math.min(nearest,distance)
  const score=distance+(segment.arm?2.2:0)
  if(score<best){best=score;hit={distance,toX,toZ,dx:dx/size,dz:dz/size}}
 }
 if(hit)hit.nearest=nearest
 return hit
}
// The nearest point of the main loop (for placing bridges, tubes and the cave across it).
function nearestOnLoop(x,z,channel=mainChannel){
 let best=Infinity,hit=0
 for(const s of channel.segments){
  const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)/(s.size*s.size)))
  const d=Math.hypot(s.x+s.dx*t-x,s.z+s.dz*t-z)
  if(d<best){best=d;hit=s.from+t*s.size}
 }
 return hit
}
// The giant cave (거대 동굴): rock over the main loop on this stretch of it.
export const parkCave=(()=>{
 const from=nearestOnLoop(...at(415,-742)),to=nearestOnLoop(...at(500,-777))
 return {from:Math.min(from,to),to:Math.max(from,to),height:6.2,inner:riverHalf+1.6,outer:riverHalf+5.5}
})()

// ---- Wave pool (파도풀) ------------------------------------------------------------------------
// The wave channel: a straight walled box (half wide, `length` long) whose end wall pushes the
// waves out along (ux, uz); the waves grow along it and die away past its mouth in the lagoon.
const tailEnd=[587+lagoonMove[0],-625+lagoonMove[1]],tailDir=(()=>{const x=-17.2,z=28.1,l=Math.hypot(x,z);return [x/l,z/l]})()
const tail={x:tailEnd[0],z:tailEnd[1],ux:tailDir[0],uz:tailDir[1],nx:tailDir[1],nz:-tailDir[0],half:16.5,length:48}
const tailCorner=(s,t)=>[+(tail.x+tail.ux*s+tail.nx*t).toFixed(1),+(tail.z+tail.uz*s+tail.nz*t).toFixed(1)]
// Corner cutting (Chaikin), three times: a few points become a smooth shore. An open run keeps its
// two ends where they are.
const chaikin=(points,closed)=>{
 let p=points
 for(let k=0;k<3;k++){
  const out=closed?[]:[p[0]],n=closed?p.length:p.length-1
  for(let i=0;i<n;i++){
   const a=p[i],b=p[(i+1)%p.length]
   out.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])
  }
  if(!closed)out.push(p.at(-1))
  p=out
 }
 return p.map(([x,z])=>[+x.toFixed(2),+z.toFixed(2)])
}
// The beach's shore runs from one corner of the channel's mouth round to the other.
const lagoon=[
 tailCorner(tail.length,-tail.half),tailCorner(0,-tail.half),tailCorner(0,tail.half),
 ...chaikin([
  tailCorner(tail.length,tail.half),
  ...[[579.2,-562.6],[589,-552],[590,-540],[591,-522],[584,-504],[572,-495],[556,-492],[540,-487],[524,-485],[510,-489],[499,-503],
  [495,-520],[484,-530],[474,-539],[472,-546],[481,-549],[490,-556],[490,-564],[481,-569],[471,-570],[468,-578],[473,-587],
  [486,-591.5],[502,-590.5],[517,-591.5],[530,-592],[539.5,-587.8]].map(([x,z])=>[x+lagoonMove[0],z+lagoonMove[1]]),
  tailCorner(tail.length,-tail.half),
 ],false).slice(0,-1),
]
const islands=[
 chaikin([[502,-512],[510,-505],[521,-504],[528,-509],[526,-517],[515,-521],[505,-519]].map(([x,z])=>[x+lagoonMove[0],z+lagoonMove[1]]),true),
 chaikin([[547,-552],[553,-545],[561,-546],[564,-553],[559,-562],[551,-562]].map(([x,z])=>[x+lagoonMove[0],z+lagoonMove[1]]),true),
]
export const wavePool={...tail,outline:lagoon,islands,cx:533+lagoonMove[0],cz:-540+lagoonMove[1]}
// The walled part (the rectangle): tall walls along both its sides, as far as its mouth.
export const waveWalls=[-1,1].map(side=>{
 const t=side*(tail.half+.7),x=tail.x+tail.ux*tail.length/2+tail.nx*t,z=tail.z+tail.uz*tail.length/2+tail.nz*t
 return {x:+x.toFixed(2),z:+z.toFixed(2),w:tail.length/2,d:.7,yaw:Math.atan2(-tail.uz,tail.ux),top:4.2}
})
// The wave wall (파도 벽) the waves come out of, at the channel's end, and its two towers: solid too.
export const waveFacade=(()=>{
 const at=(s,t)=>({x:+(tail.x+tail.ux*s+tail.nx*t).toFixed(2),z:+(tail.z+tail.uz*s+tail.nz*t).toFixed(2)})
 return [
  {...at(-2.6,0),w:tail.half+3,d:2.2,yaw:Math.atan2(-tail.nz,tail.nx),top:10.6},
  ...[-1,1].map(side=>({...at(-2.6,side*(tail.half+4.2)),r:2.4,top:16.4})),
 ]
})()
// Depth: steep walls in the wave channel, a long gentle beach everywhere else, in a 0.5 m grid.
export const parkMaxDepth=3,parkWallSlope=1.65,beachSlope=.5
// The wave channel gets deeper and deeper towards the wave wall: 2.4 m at its mouth, 4.2 m at the wall.
export const waveMouthDepth=2.4,waveWallDepth=4.2
const poolGrid=(()=>{
 const xs=lagoon.map(p=>p[0]),zs=lagoon.map(p=>p[1])
 const x0=Math.floor(Math.min(...xs))-1,z0=Math.floor(Math.min(...zs))-1,step=.5
 const cols=Math.ceil((Math.max(...xs)+1-x0)/step),rows=Math.ceil((Math.max(...zs)+1-z0)/step)
 const depth=new Float32Array(cols*rows),rings=[lagoon,...islands]
 const edges=rings.flatMap(r=>r.map((p,i)=>[p,r[(i+1)%r.length]]))
 const inside=(x,z)=>{
  let c=false
  for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++){
   const [xi,zi]=r[i],[xj,zj]=r[j]
   if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)c=!c
  }
  return c
 }
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const x=x0+(col+.5)*step,z=z0+(row+.5)*step
  if(!inside(x,z))continue
  let edge=Infinity
  for(const [a,b] of edges){const d=distanceToSegment(x,z,a,b);if(d<edge)edge=d}
  const s=(x-tail.x)*tail.ux+(z-tail.z)*tail.uz,t=(x-tail.x)*tail.nx+(z-tail.z)*tail.nz
  const channel=s>=0&&s<=tail.length&&Math.abs(t)<=tail.half
  // Deepest at the wave wall, shallower towards the mouth and out over the lagoon.
  const floor=s<=tail.length?waveWallDepth-(waveWallDepth-waveMouthDepth)*Math.max(0,s)/tail.length:Math.max(1.4,waveMouthDepth-.9*(s-tail.length)/40)
  depth[row*cols+col]=Math.min(floor,edge*(channel?parkWallSlope:beachSlope))
 }
 return {x0,z0,step,cols,rows,depth}
})()
// Blended between the four nearest samples, so the floor and the shore are smooth slopes.
function poolDepth(x,z){
 const g=poolGrid,fx=(x-g.x0)/g.step-.5,fz=(z-g.z0)/g.step-.5,col=Math.floor(fx),row=Math.floor(fz)
 if(col<-1||row<-1||col>=g.cols||row>=g.rows)return 0
 const at=(c,r)=>c<0||r<0||c>=g.cols||r>=g.rows?0:g.depth[r*g.cols+c],u=fx-col,v=fz-row
 return (at(col,row)*(1-u)+at(col+1,row)*u)*(1-v)+(at(col,row+1)*(1-u)+at(col+1,row+1)*u)*v
}

// ---- Diving pool and tower (다이빙대, moved here unchanged) ---------------------------------------
// Pulled in, the old spot is under the hall: the pool (a little smaller) is now east of the lagoon.
export const divingPool={x:679,z:-580,w:8,d:12}
// 다이빙대: a solid tower just behind the diving pool's back wall, a ladder up the tower's back,
// and a narrow board reaching out over the deep water. A dive starts only from the last stretch
// of the board, and it drops almost straight down.
export const diveTower={x:divingPool.x,z:divingPool.z-divingPool.d-1.6,w:1.5,d:1.1,top:10.2}
export const diveDeck={x:divingPool.x,z:divingPool.z-divingPool.d+3.8,w:.72,d:4.3,top:diveTower.top,bottom:diveTower.top-.24}
export const diveSteps=[diveTower]
// Standing against a ladder (pressed to its tower) lifts a duck up it; at the top it can walk onto
// the tower. Walking away from the ladder drops it off. `dir`: which side of the face you climb on
// (-1: north of it, the dive tower's back; 1: south of it, the slide tower's front).
export const diveLadder={x:diveTower.x,w:.62,face:diveTower.z-diveTower.d,reach:.8,top:diveTower.top,dir:-1}
export const climbSpeed=6
// The ladder in reach of (x, y, z), or null.
export function onLadder({x,y,z}){
 for(const l of ladders){
  const out=(z-l.face)*l.dir
  if(Math.abs(x-l.x)<=l.w&&out>=0&&out<=l.reach&&y<l.top-.001)return l
 }
 return null
}
export const diveSpeed=3,diveLaunch=5.5
const diveEdge=.8
const boundary=({x,z,w,d},px,pz)=>Math.min(w-Math.abs(px-x),d-Math.abs(pz-z))
// Forward drift while diving: a quick step clear of the board, then nearly straight down.
export function diveDrift(z){return z<diveDeck.z+diveDeck.d+.45?diveSpeed:.6}
export function onDiveDeck({x,y,z}){return Math.abs(y-diveDeck.top)<.10&&boundary(diveDeck,x,z)>.02&&z>=diveDeck.z+diveDeck.d-diveEdge}
export function onDiveBoard({x,y,z}){return Math.abs(y-diveDeck.top)<.10&&boundary(diveDeck,x,z)>.02}

// ---- Bridges over the river (빨간 표시) ---------------------------------------------------------
// Arched footbridges: a deck high enough for tubes to pass under, four steps up at each end.
// Each is a box turned across the river (local x along the water, local z across it).
const bridgeSpots=[[466,-430,mainChannel],[746,-421,mainChannel],[372,-550,mainChannel],[460,-651,armChannel],[528,-689,armChannel],[768,-575,mainChannel]].map(([x,z,c])=>[...(c===mainChannel&&x===768?[x,z]:at(x,z)),c])
const turn=(b,lx,lz)=>[b.x+lx*Math.cos(b.yaw)+lz*Math.sin(b.yaw),b.z-lx*Math.sin(b.yaw)+lz*Math.cos(b.yaw)]
export const parkBridges=bridgeSpots.map(([x,z,channel])=>{
 const at=along(channel,nearestOnLoop(x,z,channel),0,channel===mainChannel)
 const ux=Math.sin(at.yaw),uz=Math.cos(at.yaw)
 return {x:+at.x.toFixed(2),z:+at.z.toFixed(2),yaw:Math.atan2(-uz,ux),w:2.45,d:6.4,top:1.78,bottom:1.52,bridge:true}
})
export const parkBridge=parkBridges[0]
// The handrails on both sides of each deck stop you (as high as they are drawn: 1.07 m over the deck).
export const parkBridgeRails=parkBridges.flatMap(b=>[-1,1].map(side=>{
 const [x,z]=turn(b,side*(b.w-.09),0)
 return {x:+x.toFixed(2),z:+z.toFixed(2),yaw:b.yaw,w:.08,d:b.d,bottom:b.top,top:+(b.top+1.07).toFixed(2)}
}))
export const parkBridgeSteps=parkBridges.flatMap(b=>[-1,1].flatMap(side=>Array.from({length:4},(_,i)=>{
 const [x,z]=turn(b,0,side*(b.d+(i+.5)*.82))
 return {x:+x.toFixed(2),z:+z.toFixed(2),yaw:b.yaw,w:b.w,d:.412,top:+((4-i)*.41).toFixed(2)}
})))

// ---- Indoor hall (실내동) ----------------------------------------------------------------------
// Glass walls with doors and the two openings the river flows through; upstairs (a mezzanine
// over the north-west corner) the food court and the tube rental, reached by a straight stair.
const riverCross=(zLine)=>{
 let best=null
 for(const s of mainChannel.segments){
  if((s.z-zLine)*(s.z+s.dz-zLine)>0)continue
  const t=(zLine-s.z)/(s.dz||1e-9),x=s.x+s.dx*t
  if(x>hall.x0&&x<hall.x1)best=x
 }
 return best
}
const gap=riverHalf+1.4
export const hallOpenings={south:[[riverCross(hall.z1),gap],[730,3]],north:[[riverCross(hall.z0),gap]],west:[[-560,3.2]],east:[]}
export const mezzanine={x0:hall.x0+hall.thick,x1:745,z0:hall.z0+hall.thick,z1:-592,top:hall.floor,bottom:hall.floor-.3}
export const hallStair={x:701.5,half:2.4,z0:-577,run:1,rise:.3,count:15}
export const hallSolids=(()=>{
 const t=hall.thick/2,list=[],{x0,x1,z0,z1,top}=hall
 // A wall along x at z (or along z at x) from a to b, with openings [middle, half] left out.
 const along=(fixed,horizontal,a,b,openings)=>{
  const cuts=openings.map(([m,h])=>[m-h,m+h]).sort((p,q)=>p[0]-q[0])
  let from=a
  for(const [c0,c1] of [...cuts,[b,b]]){
   const to=Math.min(c0,b)
   if(to-from>.05){
    const m=(from+to)/2,h=(to-from)/2
    list.push(horizontal?{x:m,z:fixed,w:h,d:t,top,wall:true}:{x:fixed,z:m,w:t,d:h,top,wall:true})
   }
   from=Math.max(from,c1)
  }
 }
 along(z1-t,true,x0,x1,hallOpenings.south)
 along(z0+t,true,x0,x1,hallOpenings.north)
 along(x0+t,false,z0+hall.thick,z1-hall.thick,hallOpenings.west)
 along(x1-t,false,z0+hall.thick,z1-hall.thick,[])
 // Over each opening the wall goes on above head height (the river and the doors pass below).
 for(const [m,h] of hallOpenings.south)list.push({x:m,z:z1-t,w:h,d:t,bottom:3.4,top})
 for(const [m,h] of hallOpenings.north)list.push({x:m,z:z0+t,w:h,d:t,bottom:3.4,top})
 for(const [m,h] of hallOpenings.west)list.push({x:x0+t,z:m,w:t,d:h,bottom:3.4,top})
 // The mezzanine floor, its railing (open where the stair arrives) and the stair itself.
 const m=mezzanine,s=hallStair
 list.push({x:(m.x0+m.x1)/2,z:(m.z0+m.z1)/2,w:(m.x1-m.x0)/2,d:(m.z1-m.z0)/2,bottom:m.bottom,top:m.top,floor:true})
 list.push({x:(s.x+s.half+m.x1)/2,z:m.z1-.06,w:(m.x1-s.x-s.half)/2,d:.06,bottom:m.top,top:m.top+1.05,rail:true})
 list.push({x:m.x1-.06,z:(m.z0+m.z1)/2,w:.06,d:(m.z1-m.z0)/2,bottom:m.top,top:m.top+1.05,rail:true})
 for(let i=1;i<=s.count;i++)list.push({x:s.x,z:s.z0-(i-.5)*s.run,w:s.half,d:s.run/2,top:i*s.rise,step:true})
 return list
})()
export const inHall=(x,z)=>inHallBox(x,z)
// Round white columns: under the gutters of the three glass vaults of the roof (where the floor is
// dry and clear) and along the front edge of the mezzanine.
export const hallColumns=[],hallPlanters=[]
// Two indoor pools on the open east side of the ground floor, like the indoor zone of a real water
// park: a bade pool (바데풀, waist deep, massage jets along its back) and a shallow kids' pool (키즈풀)
// with a mushroom fountain. Rows of sunbeds lie between them.
export const hallPools=[{name:'바데풀',x:795,z:-615,w:10,d:7,depth:1.15},{name:'키즈풀',x:795,z:-560,w:9,d:6.5,depth:.5}]
{
 const riverGap=(x,z)=>Math.min(...mainChannel.segments.map(g=>{const t=Math.max(0,Math.min(1,((x-g.x)*g.dx+(z-g.z)*g.dz)/(g.size*g.size)));return Math.hypot(g.x+g.dx*t-x,g.z+g.dz*t-z)}))
 const bay=(hall.x1-hall.x0)/3,clear=(x,z)=>riverGap(x,z)>riverHalf+2.2&&Math.hypot(x-727,z+549)>13&&!(Math.abs(x-hallStair.x)<4&&z<hallStair.z0+2&&z>hallStair.z0-hallStair.count*hallStair.run-2)
 for(const x of [hall.x0+bay,hall.x0+2*bay])for(let z=hall.z0+12.9;z<hall.z1-6;z+=12.9){
  const px=+x.toFixed(2),pz=+z.toFixed(2)
  if(clear(px,pz)&&!(px<mezzanine.x1+1&&pz<mezzanine.z1+1))hallColumns.push({x:px,z:pz,r:.45,top:hall.top})
 }
 for(const [x,z] of [[mezzanine.x1-.5,mezzanine.z1-.5],[mezzanine.x1-.5,-616],[722,mezzanine.z1-.5]])hallColumns.push({x,z,r:.4,top:hall.floor-.31})
 // Palms in round planters dotted over the ground floor (like the indoor zone of a real water park),
 // clear of the water, the columns, the doors and the stair.
 for(const [x,z] of [[703,-521],[703,-541],[716,-521],[748,-521],[760,-598],[762,-618],[792,-632],[808,-632],[808,-606],[808,-580],[806,-548],[790,-540],[752,-578]]){
  const free=clear(x,z)&&hallPools.every(p=>Math.abs(x-p.x)>p.w+3||Math.abs(z-p.z)>p.d+3)&&!(x>796&&z>-602&&z<-572)&&!(x<mezzanine.x1+2&&z<mezzanine.z1+2)&&hallColumns.every(c=>Math.hypot(c.x-x,c.z-z)>4)&&Math.abs(x-730)>5&&!(x<702&&Math.abs(z+560)<6)&&Math.hypot(x-768,z+575)>10
  if(free)hallPlanters.push({x,z,r:1.25,top:.75})
 }
}
// The hot spring (온천) on the hall's ground floor: a warm round pool that heals (terrain springs).
export const parkSpring={x:727,z:-549,r:10.5}
// 노천 회복 온천: an open-air one on the lagoon's west beach (it heals the same way).
export const parkOutdoorSpring={...shift(lagoonMove,484,-514),r:6}
// The food court: two counters along the north wall upstairs. E at a counter: the cook hands you
// that food (free); it is held and eaten like a cup of cocoa (left click, a bite at a time).
// The snack bar sits left of the entrance, clear of the river and the tube stands.
// Both counters face south. Keep their interaction points and patio relative to the kitchen.
const raftMove=lagoonMove
export const outdoorRestaurant={x:509,z:-490,w:13,d:3.4,top:3.2}
const snackAt=(dx,dz)=>({x:outdoorRestaurant.x+dx,z:outdoorRestaurant.z+dz})
export const churrosCart=shift(raftMove,621,-646)
export const foodStalls=[
 {food:'burger',name:'버거 오리',x:712,z:-633.2,w:4.2,d:.8,top:hall.floor+1.05,reach:2.4,floor:hall.floor},
 {food:'chicken',name:'치킨 오리',x:731,z:-633.2,w:4.2,d:.8,top:hall.floor+1.05,reach:2.4,floor:hall.floor},
 {food:'burger',name:'스낵 오리',...snackAt(-6,4.2),w:4,d:.8,top:1.05,reach:2.4,floor:0,outdoor:true},
 {food:'chicken',name:'통닭 오리',...snackAt(6,4.2),w:4,d:.8,top:1.05,reach:2.4,floor:0,outdoor:true},
 {food:'churros',name:'츄러스 오리',x:churrosCart.x,z:churrosCart.z,w:1.5,d:.7,top:1.05,reach:2.2,floor:0,cart:true},
]
export const foodNames={cocoa:'코코아',burger:'햄버거',chicken:'치킨',churros:'츄러스'}
// Bites before it is gone, and the health each bite gives back.
export const foodBites={burger:3,chicken:4,churros:3},foodHeal=15
export function stallNear({x,y=0,z}){
 return foodStalls.findIndex(s=>Math.abs(y-s.floor)<1.2&&Math.abs(x-s.x)<s.w+.4&&z>s.z+s.d-.2&&z<s.z+s.d+s.reach)
}
// Tables and chairs of the food court (chairs are seats, see plaza-interactions.mjs).
export const foodTables=[]
for(const x of [706,717,728,739])for(const z of [-622,-611,-600])foodTables.push({x,z,r:1.05,top:hall.floor+.78,floor:hall.floor})
// Stagger the second row along the diagonal wall. Keep the seat order stable.
for(const dx of [-6,3,12])for(const row of [0,1])foodTables.push({...snackAt(dx+row*4.5,12+row*6.5),r:1.05,top:.78,floor:0,outdoor:true})
export const foodChairs=foodTables.flatMap(t=>[[-1.65,0,Math.PI/2],[1.65,0,-Math.PI/2]].map(([dx,dz,yaw])=>({x:t.x+dx,z:t.z+dz,yaw,y:t.floor+.5,floor:t.floor})))
// The tube rental (튜브 대여점) on the ground floor, in the north-west corner under the food court:
// a counter with the attendant behind it, and in front of it the tubes, dolphin tubes and
// two-seat rubber rafts (고무보트) to carry off (E) to the water and ride (F).
export const tubeShop={x:705,z:-635.2,w:3.4,d:.45,top:1.05}
export const tubeRental={
 tubes:[699,701.6,704.2,706.8,709.4,712].map(x=>[x,-631]),
 dolphins:[700,704,708].map(x=>[x,-626.5]),
 rafts:[[716,-631],[720,-631],[718.5,-625.5]],
}

// ---- Cabanas (카바나) -------------------------------------------------------------------------------
// Rentable pavilions in a row between the cave and the river arm south of it: a raised wooden floor
// under a peaked roof, two day beds inside to lie on (E).
// (in the clearing west of the cave arm, south of the cave)
// Two rows of three, clear of the cave's rock walls (a single row ran its first ones into them).
export const cabanas=[0,1,2,3,4,5].map(i=>({x:+(559+i%3*7.2).toFixed(1),z:-694+Math.floor(i/3)*8,w:2.7,d:2.4,floor:.32,roof:3.4}))
export const cabanaBeds=cabanas.flatMap(c=>[-1,1].map(side=>({x:c.x+side*1.25,z:c.z+.1,y:c.floor+.5,yaw:0})))

// ---- Water playground (워터 놀이터) -----------------------------------------------------------------
// Between the wave pool and the slide: a splash pad (ankle-deep) with a climbing frame in the middle
// that carries the big tipping bucket (물바가지), and water cannons on posts round the pad. The bucket
// fills for `bucketCycle` ms and tips over for the last part of it (the same clock on every screen).
// (and a little further south than that, clear of the hall's south door)
const playMove=moved(697,-462).map((v,i)=>i?v+8:v)
export const playPool={name:'워터 놀이터',...shift(playMove,697,-462),w:14,d:11,depth:.28}
// The bucket hangs from an arm off a single tall pillar (기둥), right over the middle of the pad,
// and tips its water straight down: anyone under it (bucketSplash) is knocked outwards.
export const playPillar={...shift(playMove,693.2,-463),r:.5,top:10.2}
export const playBucket={...shift(playMove,697,-463),y:8.4,r:1.6}
export const bucketSplash={x:playBucket.x,z:playBucket.z,r:3.2}
export const bucketCycle=24000,bucketDump=2600
export function bucketPhase(now){return now%bucketCycle}
// While the water is coming down (the same window the screens draw the fall in).
export function bucketPouring(now){const t=(bucketPhase(now)-(bucketCycle-bucketDump))/bucketDump;return t>.15&&t<.8}
// Water cannons (물총) on posts round the pad. Sit at one (E): A/D swing it round, W/S raise and
// lower the nozzle (higher shoots farther), hold Space to fire. The stream shoves whoever it hits
// back along it.
export const waterCannons=[
 ...[[-12,-8.5],[12,-8.5],[-12,8.5],[12,8.5],[0,-10],[0,10]].map(([dx,dz])=>({x:playPool.x+dx,z:playPool.z+dz,y:0,yaw:Math.atan2(-dx,-dz)})),
 // On the fortress's decks (모험섬 풀), set back so the stool behind each is on the deck.
 {...shift(fortMove,546.6,-401.5),y:1.6,yaw:-Math.PI/2},{...shift(fortMove,561,-404.9),y:3.2,yaw:0},
]
export const cannonTurn=1.7,cannonArc=1.25,cannonRange=9,cannonPush=5.5,cannonLift=1.2
// How far the stream reaches with the nozzle at lift (-1 lowest … 0 level … 1 highest).
export const cannonReach=(lift=0)=>cannonRange*(1+.45*lift)
// The stool behind a cannon pointing at yaw.
export function cannonSeat(w,yaw){return {x:w.x-Math.sin(yaw)*1.05,z:w.z-Math.cos(yaw)*1.05}}
export function cannonHits(w,yaw,p,lift=0){
 const ux=Math.sin(yaw),uz=Math.cos(yaw),dx=p.x-w.x,dz=p.z-w.z
 const along=dx*ux+dz*uz,side=Math.abs(dx*uz-dz*ux)
 return along>.9&&along<cannonReach(lift)&&side<1+along*.06&&(p.y??0)<(w.y??0)+3&&(p.y??0)>(w.y??0)-5
}

// ---- Giant slide (거대 슬라이드) --------------------------------------------------------------
// A tall, slim square tower climbed by a ladder up its south face (the camera's side, so the
// climber is always in view). From the top the open tube runs out east over the lazy river, swings
// back south over it again, along it to the west and round into a splash pool. Space at the top
// starts the ride: the rider is carried along the tube (the same path on the server and every
// screen) and drops into the splash pool at the bottom.
export const slideTower={...shift(slideMove,655,-370),core:3,top:44}
export const slideLadder={x:slideTower.x,w:.62,face:slideTower.z+slideTower.core,reach:.8,top:slideTower.top,dir:1}
const ladders=[diveLadder,slideLadder]
export const slideCore={x:slideTower.x,z:slideTower.z,w:slideTower.core,d:slideTower.core,top:slideTower.top}
export const splashPool={...shift(slideMove,641,-327),w:8,d:5.5}
// The tube's course (x, z); its height falls evenly along it from the top to the splash pool.
const slideCourse=[
 [655,-370],[655,-376],[660,-383],[667,-384],[673,-385],[678,-385],[684,-390],[690,-395],[698,-395],[704,-389],[709,-382],[716,-378],
 [723,-379],[730,-384],[736,-389],[742,-391],[749,-388],[753,-380],[756,-373],[759,-371],[763,-369],[771,-366],[778,-361],[778,-353],
 [774,-348],[768,-343],[761,-341],[757,-337],[756,-330],[754,-321],[749,-315],[742,-314],[735,-315],[728,-317],[722,-317],[718,-313],
 [715,-306],[712,-300],[708,-294],[702,-292],[696,-294],[689,-297],[683,-299],[678,-298],[673,-293],[667,-286],[660,-281],[653,-284],
 [648,-290],[643,-296],[640,-300],[634,-302],[628,-300],[621,-297],[613,-295],[607,-299],[602,-306],[601,-315],[597,-320],[591,-321],
 [584,-326],[580,-333],[581,-342],[590,-345],[598,-346],[601,-348],[605,-350],[610,-356],[617,-359],[623,-355],[626,-350],[630,-346],
 [636,-334],[641,-327],
].map(([x,z])=>[x+slideMove[0],z+slideMove[1]])
const slideBends=(()=>{
 const run=[0];for(let i=1;i<slideCourse.length;i++)run.push(run[i-1]+Math.hypot(slideCourse[i][0]-slideCourse[i-1][0],slideCourse[i][1]-slideCourse[i-1][1]))
 const total=run.at(-1),top=slideTower.top+.25,bottom=.45
 // Level for the first couple of metres (the start), then an even fall.
 return slideCourse.map(([x,z],i)=>[x,i===0?top:Math.max(bottom,top-.1-(top-.1-bottom)*Math.max(0,run[i]-run[1])/(total-run[1])),z])
})()
export const slidePath=(()=>{
 const points=sampleCurve(slideBends,.6)
 let length=0
 const at=points.map((p,i)=>{if(i)length+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1],p[2]-points[i-1][2]);return length})
 return {points,at,length}
})()
export const slideSpeed=24,slideStart={x:slideBends[0][0],z:slideBends[0][2],y:slideTower.top,reach:1.3}
// Where the rider is `distance` metres down the tube (y is the feet), and which way it faces.
export function slideAt(distance){
 const {points,at,length}=slidePath,d=Math.max(0,Math.min(length,distance))
 let lo=0,hi=at.length-1
 while(lo<hi){const m=(lo+hi+1)>>1;if(at[m]<=d)lo=m;else hi=m-1}
 const a=points[lo],b=points[Math.min(points.length-1,lo+1)],span=(at[lo+1]??at[lo])-at[lo],t=span?(d-at[lo])/span:0
 return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,z:a[2]+(b[2]-a[2])*t,yaw:Math.atan2(b[0]-a[0],b[2]-a[2])}
}

// ---- Water rides (물놀이 기구) ----------------------------------------------------------------------
// Every slide is worked out once, here, as a table of where the rider is 30 times a second from
// setting off (x, y = the feet, z, the way it faces and how far it is pitched nose-up). The server
// and every screen move riders from the same table and the time since they started, so a ride
// looks the same everywhere: the giant slide at a steady speed, the others under gravity.
export const rideStep=1/30
const trackOf=(bends,step=.5)=>{
 const points=sampleCurve(bends,step)
 let length=0
 const at=points.map((p,i)=>{if(i)length+=Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1],p[2]-points[i-1][2]);return length})
 return {points,at,length}
}
// plane: a track in one upright plane (the aqua loop) faces that way all along and pitches right
// round, so the rider goes over the top upside down.
function trackPoint(track,distance,plane){
 const {points,at,length}=track,d=Math.max(0,Math.min(length,distance))
 let lo=0,hi=at.length-1
 while(lo<hi){const m=(lo+hi+1)>>1;if(at[m]<=d)lo=m;else hi=m-1}
 const i=Math.min(lo,points.length-2),a=points[i],b=points[i+1],span=at[i+1]-at[i],t=span?(d-at[i])/span:0
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
 const yaw=plane??Math.atan2(dx,dz)
 const pitch=plane===undefined?Math.atan2(dy,Math.hypot(dx,dz)):Math.atan2(dy,dx*Math.sin(plane)+dz*Math.cos(plane))
 return [a[0]+dx*t,a[1]+dy*t,a[2]+dz*t,yaw,pitch]
}
// speed: a steady speed (or speed(distance)); otherwise gravity and friction. swing: the rider runs
// back and forth (the boomerango's wall) until it comes to rest at the bottom.
function simulate(track,{speed,plane,v0=2.5,mu=.05,drag=.0015,swing=false,maxT=60,wobble}={}){
 const frames=[]
 let u=0,v=v0
 for(let t=0;t<maxT;t+=rideStep){
  const f=trackPoint(track,u,plane)
  if(wobble){const w=wobble(u,t);f[1]+=w[0];f[3]+=w[1]}
  frames.push(f)
  if(!swing&&u>=track.length)break
  if(speed!==undefined){u+=(typeof speed==='function'?speed(u):speed)*rideStep;continue}
  const before=trackPoint(track,u-.25,plane),after=trackPoint(track,u+.25,plane)
  const slope=Math.max(-1,Math.min(1,(after[1]-before[1])/.5))
  // A swing loses more and more each time over (the raft scrapes the wall), so it settles soon.
  const rub=swing?mu*(1+t/4):mu
  v+=(-9.8*slope-drag*v*Math.abs(v)-rub*9.8*Math.sqrt(1-slope*slope)*Math.sign(v))*rideStep
  if(!swing)v=Math.max(v,1.5)
  u+=v*rideStep
  if(swing){
   if(u>=track.length){u=track.length;v=-Math.abs(v)*.4}
   if(u<=0){u=0;v=Math.abs(v)*.4}
   if(t>4&&Math.abs(v)<.45&&Math.abs(slope)<.12)break
  }else u=Math.min(u,track.length)
 }
 return frames
}
// Then on in a straight line to (x, y, z): out of the boomerango into its pool.
function glide(frames,[x,y,z],speed){
 const [x0,y0,z0]=frames.at(-1),length=Math.hypot(x-x0,y-y0,z-z0),steps=Math.max(1,Math.ceil(length/speed/rideStep))
 const yaw=Math.atan2(x-x0,z-z0),pitch=Math.atan2(y-y0,Math.hypot(x-x0,z-z0))
 for(let i=1;i<=steps;i++){const t=i/steps;frames.push([x0+(x-x0)*t,y0+(y-y0)*t,z0+(z-z0)*t,yaw,pitch])}
 return frames
}
// lift/radius: the trough's middle above the rider's feet, and its size; tube: a closed pipe.
const waterRide=(name,track,frames,extra)=>({name,track,frames,duration:(frames.length-1)*rideStep,
 start:{x:track.points[0][0],z:track.points[0][2],y:extra.top,reach:1.3},lift:.95,radius:1.05,...extra})

// 타워 슬라이드: a second, shorter tower in the west, climbed by a ladder on its front, with two rides
// off the top. 부메랑 월 drops down a steep chute and up a huge curved wall, swings back and forth
// until it settles, then floats out into its pool; 스핀 루프 drops straight down through a trapdoor
// and round a full upside-down loop.
const towerMove=moved(369,-655)
export const rideTower={...shift(towerMove,369,-640),core:4,top:20}
export const rideTowerLadder={x:rideTower.x,w:.62,face:rideTower.z+rideTower.core,reach:.8,top:rideTower.top,dir:1}
ladders.push(rideTowerLadder)
export const rideTowerCore={x:rideTower.x,z:rideTower.z,w:rideTower.core,d:rideTower.core,top:rideTower.top}
export const boomPool={name:'부메랑 월 풀',...shift(towerMove,384,-670),w:4.5,d:4,depth:1.2}
export const loopPool={name:'스핀 루프 풀',...shift(towerMove,363,-680.5),w:3.5,d:3.5,depth:1.2}
const towerAt=([x,y,z])=>[+(x+towerMove[0]).toFixed(2),y,+(z+towerMove[1]).toFixed(2)]
const boomTrack=trackOf([[372,20.15,-641.4],[372,20.05,-643.6],[372,17.5,-648.5],[372,9.5,-657.5],[372,2.6,-665],
 [372,1,-670],[372,1.3,-675],[372,4.5,-679.5],[372,10,-683.5],[372,16,-686.5],[372,19.2,-687.7]].map(towerAt))
// Use the actual settling point for the side outlet as well as the rider.
const swings=simulate(boomTrack,{swing:true,mu:.035,drag:.002})
const boomExit=[swings.at(-1).slice(0,3),towerAt([384,0,-670])]
const loopCentre={y:5.7,z:-661,r:4.5}
const loopTrack=trackOf([
 [366,20.15,-641.4],[366,19.95,-643.4],[366,15,-644.6],[366,8,-646.5],[366,3,-650],[366,1.3,-655],[366,1.2,-658.5],
 ...Array.from({length:15},(_,i)=>{const a=.4+i*(Math.PI*2-.8)/14;return [366-3*a/(Math.PI*2),loopCentre.y-loopCentre.r*Math.cos(a),loopCentre.z-loopCentre.r*Math.sin(a)]}),
 [363,1.2,-664.5],[363,1,-670],[363,.7,-675],[363,.4,-678.6],
].map(([x,y,z],i)=>towerAt([x,i<2?y:y-.5,z])),.35)
// 모험섬 풀 + 물대포 성: a shallow pool north of the lagoon with a play castle in it: a low deck and a
// high one joined by steps, two little slides off the top into the pool, water cannons on the decks.
export const adventurePool={name:'모험섬 풀',...shift(fortMove,552,-405),w:15,d:12,depth:.55}
export const fortressDecks=[{...shift(fortMove,549,-404),w:3.5,d:3.5,top:1.6},{...shift(fortMove,560,-407.5),w:3.5,d:3.5,top:3.2}]
export const fortressSteps=[
 ...[0,1,2,3].map(i=>({...shift(fortMove,547,-397.2-i*.8),w:.7,d:.4,top:(i+1)*.4})),
 ...[0,1,2,3].map(i=>({...shift(fortMove,553+i*.8,-405.5),w:.4,d:.8,top:1.6+(i+1)*.4})),
]
const fortressSlides=[
 [[562.6,3.35,-407],[564.4,3.15,-407],[567.4,2.4,-405.6],[568.4,1.5,-401],[566,.85,-396.8],[562,.3,-395.4]],
 [[558,3.35,-410.4],[558,3.15,-412.4],[556,2.2,-416],[550,1.4,-417.6],[544,.8,-415.6],[540.4,.3,-411]],
].map(bends=>bends.map(([x,y,z])=>[+(x+fortMove[0]).toFixed(2),y,+(z+fortMove[1]).toFixed(2)]))
export const waterRides=[
 waterRide('거대 슬라이드',slidePath,simulate(slidePath,{speed:slideSpeed}),{top:slideTower.top}),
 waterRide('부메랑 월',boomTrack,glide(swings,boomExit[1],5),{top:rideTower.top,lift:1.8,radius:1.9,boomerang:true,exit:boomExit}),
 waterRide('스핀 루프',loopTrack,simulate(loopTrack,{plane:Math.PI,mu:.035}),{top:rideTower.top,lift:.5,radius:1,tube:true,plane:Math.PI}),
 ...fortressSlides.map((bends,i)=>{const track=trackOf(bends,.3);return waterRide('물대포 성 미끄럼틀 '+(i+1),track,simulate(track,{mu:.06,v0:2}),{top:fortressDecks[1].top,lift:.55,radius:.6,small:true})}),
]
export function rideAt(id,time){
 const f=waterRides[id].frames,i=Math.max(0,Math.min(f.length-1,time/rideStep)),lo=Math.min(f.length-1,Math.floor(i)),hi=Math.min(f.length-1,lo+1),k=i-lo,a=f[lo],b=f[hi]
 const turn=(p,q)=>p+Math.atan2(Math.sin(q-p),Math.cos(q-p))*k
 return {x:a[0]+(b[0]-a[0])*k,y:a[1]+(b[1]-a[1])*k,z:a[2]+(b[2]-a[2])*k,yaw:turn(a[3],b[3]),pitch:turn(a[4],b[4])}
}
// Which ride's start (x, y, z) stands at, or -1.
export function rideStartAt({x,y=0,z}){return waterRides.findIndex(r=>Math.abs(y-r.start.y)<.15&&Math.hypot(x-r.start.x,z-r.start.z)<r.start.reach)}
export function onSlideStart(p){return rideStartAt(p)>=0}

// 크레이지 리버 (급류 래프팅): paddle a raft or tube into the foot of the conveyor in the station pool and
// it is hauled up to the top, then shoots down a long, twisting rapids channel and back into the pool.
// The whole run is a table like the slides' (raftAt), followed by the boat itself (cars.mjs).
export const raftPool={name:'크레이지 리버',...shift(raftMove,598,-648),w:9,d:6,depth:1.1}
export const raftLift={x:603+raftMove[0],z0:-651.5+raftMove[1],z1:-694+raftMove[1],top:12}
export const raftStart={x:raftLift.x,z:raftLift.z0,reach:2.2}
const raftBends=[[603,0,-651.5],[603,.2,-653.5],[603,raftLift.top,-694],[603,raftLift.top+.1,-697],[600,raftLift.top,-700.5],
// Gentle runs broken by three drops (the boat shoots down them), so it feels like white water.
 [594,11.8,-702.5],[586,11.5,-703],[578,11.2,-702.2],[570,8.6,-699.5],[562,8.3,-696],[548,8,-692],[540,7.7,-688.5],[534,5.2,-681],
 [530,4.9,-676],[533,4.6,-666],[543,4.3,-660],[551,4.1,-660.5],[559,1.9,-665],[565,1.7,-670],[576,1.5,-678],[588,1.3,-680],
 [594,1,-674],[593,.6,-664],[592,.2,-656],[593,0,-649.5]].map(p=>by(raftMove,p))
export const raftTrack=trackOf(raftBends,.5)
const liftLength=trackOf(raftBends.slice(0,4),.5).length
// Down the channel the boat goes faster the steeper it is (racing down the drops), bobs and slews.
const raftGrade=u=>(trackPoint(raftTrack,u-.6)[1]-trackPoint(raftTrack,u+.6)[1])/1.2
export const raftFrames=simulate(raftTrack,{speed:u=>u<liftLength?4.5:Math.max(6.5,Math.min(16,7.5+45*raftGrade(u))),
 wobble:(u,t)=>u>liftLength+4&&u<raftTrack.length-3?[.14*Math.sin(t*8.5)+.06*Math.sin(t*13),.42*Math.sin(t*1.6)+.12*Math.sin(t*5.3)]:[0,0]})
export const raftDuration=(raftFrames.length-1)*rideStep
export const raftLiftEnd=liftLength
export function raftAt(time){
 const f=raftFrames,i=Math.max(0,Math.min(f.length-1,time/rideStep)),lo=Math.min(f.length-1,Math.floor(i)),hi=Math.min(f.length-1,lo+1),k=i-lo,a=f[lo],b=f[hi]
 return {x:a[0]+(b[0]-a[0])*k,y:a[1]+(b[1]-a[1])*k,z:a[2]+(b[2]-a[2])*k,yaw:a[3]+Math.atan2(Math.sin(b[3]-a[3]),Math.cos(b[3]-a[3]))*k}
}

// ---- Sunbeds, tubes ----------------------------------------------------------------------------
// Sunbeds (선베드) in two rows on the beach south-east of the lagoon: lie down on them (E).
export const sunbeds=[]
{
 const row=(x0,z0,x1,z1,count)=>{
  const yaw=Math.atan2(x1-x0,z1-z0)+Math.PI/2
  for(let i=0;i<count;i++){const t=(i+.5)/count;sunbeds.push({x:+(x0+(x1-x0)*t).toFixed(2),z:+(z0+(z1-z0)*t).toFixed(2),yaw:+yaw.toFixed(3)})}
 }
 row(584+lagoonMove[0],-478,648+lagoonMove[0],-507,16)
 // Indoors, round the hot spring.
 for(const a of [Math.PI,Math.PI*.78,Math.PI*1.22,Math.PI*.5]){
  const x=727+Math.cos(a)*13.6,z=-549+Math.sin(a)*13.6
  sunbeds.push({x:+x.toFixed(2),z:+z.toFixed(2),yaw:+(Math.atan2(727-x,-549-z)+Math.PI/2).toFixed(3)})
 }
 // …and in two rows between the bade pool and the kids' pool.
 for(const x of [801,811])row(x,-599,x,-574,5)
}
export const sunbedSize={w:.48,d:1.05,top:.42}
// Tubes wait in rows on the river banks all round the park (곳곳에 튜브), and one dolphin by the lagoon.
export const tubeStations=[]
for(const [d,side,count] of [[70,1,4],[360,-1,3],[620,1,3],[1010,-1,3],[1150,1,3]].map(([d,side,count])=>[d*shrink,side,count])){
 for(let i=0;i<count;i++){const p=lazyAt(d+i*3,side*(riverHalf+2.4));tubeStations.push([+p.x.toFixed(2),+p.z.toFixed(2)])}
}
export const dolphinStation=[532+lagoonMove[0],-478+lagoonMove[1]]

// ---- Depth and current ---------------------------------------------------------------------
// Shallow pools with flat bottoms and sloped sides: the splash pad, the adventure pool, the rides' pools.
let basins=null
const parkBasins=()=>basins??=[playPool,adventurePool,raftPool,boomPool,loopPool]
export function parkDepth(x,z){
 if(Math.abs(x-parkDeck.x)>parkDeck.w||Math.abs(z-parkDeck.z)>parkDeck.d)return 0
 const channel=riverAt(x,z)
 const pool=Math.max(boundary(divingPool,x,z),boundary(splashPool,x,z),channel?riverHalf-channel.nearest:0)
 const indoor=Math.max(0,...[...hallPools,...parkBasins()].map(p=>Math.min(p.depth,boundary(p,x,z)*parkWallSlope)))
 return Math.max(poolDepth(x,z),indoor,Math.min(parkMaxDepth,Math.max(0,pool)*parkWallSlope))
}
// How far (x, z) is inside the water's edge, in metres (negative on the deck): the river's banks,
// the lagoon's shore and the pools' sides are where this is 0. Screens draw the edges from it, so
// they come out as smooth lines and curves, not steps of a grid.
const lagoonRings=[lagoon,...islands],lagoonEdges=lagoonRings.flatMap(r=>r.map((p,i)=>[p,r[(i+1)%r.length]]))
const lagoonBox=(()=>{const xs=lagoon.map(p=>p[0]),zs=lagoon.map(p=>p[1]);return [Math.min(...xs)-3,Math.max(...xs)+3,Math.min(...zs)-3,Math.max(...zs)+3]})()
export function parkEdge(x,z){
 let edge=-3
 const nearby=cells.get(cellKey(x,z))
 if(nearby){
  let nearest=Infinity
  for(const {x:sx,z:sz,dx,dz,size} of nearby){
   const t=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(size*size)))
   const toX=sx+dx*t-x,toZ=sz+dz*t-z,d=toX*toX+toZ*toZ
   if(d<nearest)nearest=d
  }
  edge=Math.max(edge,riverHalf-Math.sqrt(nearest))
 }
 for(const p of [divingPool,splashPool,...hallPools,...parkBasins()])edge=Math.max(edge,boundary(p,x,z))
 const [bx0,bx1,bz0,bz1]=lagoonBox
 if(x>bx0&&x<bx1&&z>bz0&&z<bz1){
  let d=Infinity,inside=false
  for(const [a,b] of lagoonEdges){
   const e=distanceToSegment(x,z,a,b);if(e<d)d=e
   if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside
  }
  edge=Math.max(edge,inside?d:-d)
 }
 return edge
}
export function parkCurrent(x,z){
 const channel=riverAt(x,z)
 if(!channel)return null
 return {x:channel.dx*1.86+channel.toX*.32,z:channel.dz*1.86+channel.toZ*.32}
}
// The waves: every wavePeriod one starts at the channel's end wall and runs out along it.
export const wavePeriod=36000,waveSpeed=10,waveSpan=85
const waveEnd=.8,waveMaxHeight=4.45
const smooth=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t)}
// front: how far the wave has come from the end wall (along ux, uz).
export function parkWave(phase){
 const traveled=phase/1000*waveSpeed,progress=traveled/waveSpan
 if(progress>=waveEnd||progress<0)return null
 const scale=progress<.2?.5+.5*smooth(progress/.2):1-smooth((progress-.4)/(.8-.4))
 return {front:traveled,height:waveMaxHeight*scale,progress}
}
// Where (x,z) is along the channel (s, from the end wall) and across it (t).
export function waveFrame(x,z){return {s:(x-tail.x)*tail.ux+(z-tail.z)*tail.uz,t:(x-tail.x)*tail.nx+(z-tail.z)*tail.nz}}
export function wavePoint(s,t){return {x:tail.x+tail.ux*s+tail.nx*t,z:tail.z+tail.uz*s+tail.nz*t}}
// How far a point is from the wave (for its sound): from the channel, or from the crest itself.
export function waveDistance(x,y,z,wave){
 const {s,t}=waveFrame(x,z),side=Math.max(0,Math.abs(t)-tail.half)
 if(!wave)return Math.hypot(side,Math.max(0,-s,s-tail.length),y)
 return Math.hypot(side,s-wave.front,Math.max(0,y))
}
export function parkSurfStep(x,z,y,wave,riding,dt){
 const end=waveSpan*waveEnd,{s,t}=waveFrame(x,z)
 if(!wave||wave.height<.055||Math.abs(t)>tail.half||s<0||s>=end||poolDepth(x,z)<=0)return null
 const crest=wave.front+.55,distance=crest-s
 if(Math.abs(distance)>(riding?3.6:1.45)||!riding&&y>.45)return null
 const flow=waveSpeed+Math.max(-3,Math.min(4,distance*3.3))
 const lift=wave.height*.96+(1-Math.min(1,Math.abs(distance)/2))*.06
 const eased=y+(lift-y)*(1-Math.exp(-11*dt))
 const next=wavePoint(Math.min(end,s+flow*dt),t)
 return {x:next.x,z:next.z,y:Math.max(0,Math.min(wave.height,eased))}
}

// ---- Everything solid, for the obstacle list (world.mjs) -------------------------------------
// The arch gate's two pillars and the stone over the arch (the opening under it stays free).
export const gateSolids=(()=>{
 const g=parkGate,yaw=Math.atan2(-g.az,g.ax),list=[]
 for(const side of [-1,1]){
  const along=side*(g.span+g.pillar/2)
  list.push({x:g.x+g.ax*along,z:g.z+g.az*along,w:g.pillar/2,d:1.3,yaw,top:g.rise})
 }
 list.push({x:g.x,z:g.z,w:g.span+g.pillar,d:1.3,yaw,bottom:g.rise+g.span-.4,top:g.top})
 return list
})()
// Rock walls along both banks inside the cave and its roof over the water.
export const caveSolids=(()=>{
 const c=parkCave,list=[],step=4
 for(let d=c.from+step/2;d<c.to;d+=step){
  const at=lazyAt(d),ux=Math.sin(at.yaw),uz=Math.cos(at.yaw),yaw=Math.atan2(-uz,ux)
  for(const side of [-1,1]){
   const p=lazyAt(d,side*(c.inner+c.outer)/2)
   list.push({x:p.x,z:p.z,w:step/2+.3,d:(c.outer-c.inner)/2,yaw,top:c.height})
  }
  list.push({x:at.x,z:at.z,w:step/2+.3,d:c.inner,yaw,bottom:c.height-1.4,top:c.height})
 }
 return list
})()
export const parkSolids=[
 ...wallSolids.map(({x,z,w,d,yaw,top})=>({x,z,w,d,yaw,top})),
 ...gateSolids,
 ...hallSolids.map(({x,z,w,d,top,bottom})=>({x,z,w,d,top,...(bottom!==undefined?{bottom}:{})})),
 ...hallColumns.map(({x,z,r,top})=>({x,z,r,top})),
 ...hallPlanters.map(({x,z,r,top})=>({x,z,r,top})),
 ...caveSolids,
 slideCore,...waveWalls,...waveFacade,
 ...sunbeds.map(({x,z,yaw})=>({x,z,w:sunbedSize.w,d:sunbedSize.d,yaw,top:sunbedSize.top})),
 ...foodStalls.map(({x,z,w,d,top,floor})=>({x,z,w,d,top,bottom:floor})),
 {...tubeShop},
 ...foodTables.map(({x,z,r,top,floor})=>({x,z,r,top,bottom:floor})),
 // The snack bar's kitchen behind its counters, the churros cart's canopy posts.
 {x:outdoorRestaurant.x,z:outdoorRestaurant.z-1.4,w:outdoorRestaurant.w,d:2,top:outdoorRestaurant.top},
 ...cabanas.flatMap(c=>[{x:c.x,z:c.z,w:c.w,d:c.d,top:c.floor},...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>({x:c.x+a*(c.w-.15),z:c.z+b*(c.d-.15),r:.14,top:c.roof}))]),
 ...cabanaBeds.map(({x,z})=>({x,z,w:.5,d:1.05,top:.32+.42,bottom:.32})),
 {x:playPillar.x,z:playPillar.z,r:playPillar.r,top:playPillar.top},
 ...waterCannons.map(({x,z,y})=>({x,z,r:.3,top:y+1.4,...(y?{bottom:y}:{})})),
 rideTowerCore,
 ...fortressDecks.map(({x,z,w,d,top})=>({x,z,w,d,top,bottom:top-.3})),
 ...fortressDecks.flatMap(({x,z,w,d,top})=>[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>({x:x+a*(w-.2),z:z+b*(d-.2),r:.2,top}))),
 ...fortressSteps,
]
