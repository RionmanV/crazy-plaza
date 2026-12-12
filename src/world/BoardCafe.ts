import * as T from 'three'
import {box,cylinder,material,seeGroup,seeThrough} from '../core/shapes'
import {sign} from '../core/textures'
import {boardCafe as cafe,cafeTables,chairSpots,tableRadius,tableTop,gameNames} from '../../server/shared/boardgames.mjs'

// 야외 보드게임 카페 (shared/boardgames.mjs): a round wooden deck with a low rail, string-light
// poles, round tables with striped parasols and chairs round them, and a big sign at the front.
// Tables with a game carry it on top (할리갈리: a brass bell and card piles; 야추 다이스: a dice
// tray, cup and dice) and a name plate.
const wood=0xb98a5a,darkWood=0x7d5534,plank=0xd2a877,cloth=[0xe0574f,0x3f8f74,0xf0b54a,0x4a78b8,0xd77aa6,0x7a5bb0]
export class BoardCafe{
 constructor(s:T.Group){
  const {x:cx,z:cz,r}=cafe
  // The deck: planks laid in rings, a darker edge, and a low rail with gaps for the ways in.
  // The floor pieces never cast shadows (a flat deck shading itself flickers), and each layer
  // sits clearly above the one below it so no two surfaces share a height.
  const floor=(m:T.Mesh)=>{m.castShadow=false;m.receiveShadow=true;m.userData.floor=true;return m}
  floor(cylinder(s,darkWood,cx,.02,cz,r+.25,r+.25,.04,64))
  floor(cylinder(s,plank,cx,.045,cz,r,r,.05,64))
  for(let i=1;i<8;i++){const ring=floor(new T.Mesh(new T.RingGeometry(r*i/8-.03,r*i/8+.03,64),material(0xb48a5c)));ring.rotation.x=-Math.PI/2;ring.position.set(cx,.085,cz);s.add(ring)}
  const posts=40
  for(let i=0;i<posts;i++){
   const a=i/posts*Math.PI*2
   // Four openings: north, south, east, west.
   if([0,10,20,30].some(k=>Math.abs(i-k)<=1||Math.abs(i-k-posts)<=1))continue
   const px=cx+Math.sin(a)*r,pz=cz+Math.cos(a)*r
   box(s,darkWood,px,.35,pz,.12,.7,.12)
   const b=(i+1)/posts*Math.PI*2,nx=cx+Math.sin(b)*r,nz=cz+Math.cos(b)*r
   if(![0,10,20,30].some(k=>Math.abs(i+1-k)<=1||Math.abs(i+1-k-posts)<=1)){
    const rail=box(s,wood,(px+nx)/2,.66,(pz+nz)/2,Math.hypot(nx-px,nz-pz)+.05,.07,.09);rail.rotation.y=Math.atan2(nz-pz,nx-px)*-1
   }
  }
  // String lights on poles round the edge.
  const bulbs:T.Vector3[]=[]
  for(let i=0;i<8;i++){
   const a=i/8*Math.PI*2+Math.PI/8,px=cx+Math.sin(a)*(r-.6),pz=cz+Math.cos(a)*(r-.6)
   cylinder(s,0x3b3b40,px,1.6,pz,.06,.08,3.2,8)
   bulbs.push(new T.Vector3(px,3.1,pz))
  }
  const glow=new T.MeshStandardMaterial({color:0xffe6a0,emissive:0xffc860,emissiveIntensity:.8})
  const wire=new T.MeshStandardMaterial({color:0x2c2c30})
  for(let i=0;i<bulbs.length;i++){
   const a=bulbs[i],b=bulbs[(i+1)%bulbs.length]
   for(let k=0;k<=10;k++){
    const t=k/10,sag=Math.sin(t*Math.PI)*.45,p=new T.Vector3().lerpVectors(a,b,t);p.y-=sag
    const m=new T.Mesh(new T.SphereGeometry(k%2?.05:.07,8,6),k%2?wire:glow);m.position.copy(p);s.add(m)
   }
  }
  // Tables.
  cafeTables.forEach((t,i)=>{
   cylinder(s,0xf6efe2,t.x,tableTop-.03,t.z,tableRadius,tableRadius,.06,28)
   cylinder(s,darkWood,t.x,tableTop-.07,t.z,tableRadius+.03,tableRadius+.03,.03,28)
   cylinder(s,0x4b4b50,t.x,tableTop/2,t.z,.06,.06,tableTop,10)
   cylinder(s,0x4b4b50,t.x,.03,t.z,.4,.45,.05,16)
   // Parasol: pole and a striped canopy that turns see-through over a duck sitting under it.
   cylinder(s,0xdddddd,t.x,1.6,t.z,.035,.035,1.7,8)
   const canopy=new T.Group();canopy.position.set(t.x,2.45,t.z);seeGroup(s).add(canopy)
   for(let k=0;k<8;k++){
    const g=new T.ConeGeometry(1.75,.55,1,1,false,k/8*Math.PI*2,Math.PI*2/8)
    const m=new T.Mesh(g,material(k%2?0xfbf6ea:cloth[i%cloth.length],true));m.castShadow=true;canopy.add(m)
   }
   for(const c of chairSpots(t)){
    const back=-1,ux=Math.sin(c.yaw),uz=Math.cos(c.yaw)
    const seat=box(s,wood,c.x,.46,c.z,.48,.06,.46);seat.rotation.y=c.yaw
    for(const [lx,lz] of [[-.19,-.18],[.19,-.18],[-.19,.18],[.19,.18]]){
     box(s,darkWood,c.x+lx*uz+lz*ux,.22,c.z-lx*ux+lz*uz,.05,.44,.05)
    }
    const rest=box(s,wood,c.x+ux*back*.22,.78,c.z+uz*back*.22,.48,.5,.05);rest.rotation.y=c.yaw
   }
   if(t.game==='halligalli'){
    // The brass bell in the middle and the card piles.
    const brass=new T.MeshStandardMaterial({color:0xe3b44a,roughness:.25,metalness:.85})
    cylinder(s,0x5a3a20,t.x,tableTop+.02,t.z,.13,.15,.04,20)
    const dome=new T.Mesh(new T.SphereGeometry(.12,20,10,0,Math.PI*2,0,Math.PI/2),brass);dome.position.set(t.x,tableTop+.04,t.z);dome.castShadow=true;s.add(dome)
    cylinder(s,brass,t.x,tableTop+.18,t.z,.02,.02,.04,8)
    for(const c of chairSpots(t)){
     const k=.55,px=t.x+(c.x-t.x)*k,pz=t.z+(c.z-t.z)*k
     const pile=box(s,0x2f6fb0,px,tableTop+.03,pz,.16,.05,.22);pile.rotation.y=c.yaw
    }
   }
   if(t.game==='yacht'){
    // A felt dice tray, a leather cup and five white dice; a score pad at every chair.
    cylinder(s,0x1f5a3a,t.x,tableTop+.015,t.z,.36,.36,.03,28)
    cylinder(s,0x7a3b1e,t.x+.22,tableTop+.11,t.z-.12,.085,.07,.2,16)
    const spots=[[-.12,.06],[.0,-.1],[.1,.1],[-.2,-.12],[.18,-.02]]
    spots.forEach(([dx,dz],k)=>{const d=box(s,0xfbfbf4,t.x+dx,tableTop+.06,t.z+dz,.07,.07,.07);d.rotation.y=k*.7})
    for(const c of chairSpots(t)){
     const k=.6,px=t.x+(c.x-t.x)*k,pz=t.z+(c.z-t.z)*k
     const pad=box(s,0xfffbe8,px,tableTop+.012,pz,.17,.01,.23);pad.rotation.y=c.yaw
    }
   }
   // The game's name on a big board standing on the parasol roof, leaning back toward the
   // camera (which looks in from the south); it fades with the canopy over a duck below.
   if(t.game){
    const look=seeThrough(sign(gameNames[t.game],'#2f6040','#fff8e6',512,144))
    cylinder(canopy,material(0xdddddd,true),0,.42,0,.035,.035,.35,8)
    for(const back of [0,1]){
     const board=new T.Mesh(new T.PlaneGeometry(2.6,.74),look)
     board.position.set(0,.92,back?-.03:.03);board.rotation.set(back?.35:-.35,back?Math.PI:0,0);canopy.add(board)
    }
    box(canopy,material(darkWood,true),0,.92,0,2.72,.84,.04).rotation.x=-.35
   }
  })
  // The big sign at the south entrance (the camera looks in from the south).
  const sx=cx,sz=cz+r+.6
  for(const side of [-1,1])cylinder(s,darkWood,sx+side*2.3,1.6,sz,.12,.14,3.2,8)
  box(s,darkWood,sx,3.05,sz,5.1,1.05,.14)
  for(const back of [0,1]){
   const board=new T.Mesh(new T.PlaneGeometry(4.8,.85),sign('🎲 보드게임 카페','#3f7a4f','#fff6dc',640,112))
   board.position.set(sx,3.05,sz+(back?-.08:.08));board.rotation.y=back?Math.PI:0;s.add(board)
  }
 }
}
