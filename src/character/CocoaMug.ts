import * as T from 'three'

// 코코아 머그: a cream mug with a red band and a round handle, hot chocolate inside with two little
// marshmallows floating on it, and soft steam curls (only while it is in someone's hand).
// The mug's bottom sits at y=0; it is about 0.2 tall.
const cream=new T.MeshStandardMaterial({color:0xfff4e2,roughness:.55})
const band=new T.MeshStandardMaterial({color:0xd8423a,roughness:.6})
const cocoa=new T.MeshStandardMaterial({color:0x5a3220,roughness:.35})
const puff=new T.MeshStandardMaterial({color:0xfffaf3,roughness:.9})
const lining=new T.MeshStandardMaterial({color:0xf3e6d0,roughness:.6,side:T.BackSide})
const steamPaint=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35,depthWrite:false})
const body=new T.CylinderGeometry(.095,.085,.2,16,1,true).translate(0,.1,0)
const inner=new T.CylinderGeometry(.088,.08,.19,16,1,true).translate(0,.1,0)
const bottom=new T.CircleGeometry(.085,16).rotateX(Math.PI/2)
const stripe=new T.CylinderGeometry(.097,.094,.04,16,1,true)
const rim=new T.TorusGeometry(.091,.007,6,18).rotateX(Math.PI/2)
const handle=new T.TorusGeometry(.05,.016,8,14,Math.PI*1.25)
const surface=new T.CircleGeometry(.086,16).rotateX(-Math.PI/2)
const mini=new T.BoxGeometry(.04,.032,.04)
const wisp=new T.SphereGeometry(.035,8,6)

export type Mug={group:T.Group;liquid:T.Group;steam:T.Mesh[]}
export function buildMug(steam=true):Mug{
 const group=new T.Group()
 const shell=new T.Mesh(body,cream);shell.castShadow=true
 const inside=new T.Mesh(inner,lining)
 const base=new T.Mesh(bottom,cream);base.position.y=.002
 const ring=new T.Mesh(stripe,band);ring.position.y=.12
 const lip=new T.Mesh(rim,cream);lip.position.y=.2
 const grip=new T.Mesh(handle,cream);grip.position.set(.1,.1,0);grip.rotation.z=-Math.PI*.62;grip.castShadow=true
 group.add(shell,inside,base,ring,lip,grip)
 // The cocoa: a dark surface with two marshmallows bobbing on it (moved down as it is drunk).
 const liquid=new T.Group();liquid.position.y=.175;group.add(liquid)
 liquid.add(new T.Mesh(surface,cocoa))
 for(const [x,z,turn] of [[-.025,.02,.4],[.03,-.015,-.3]]){const m=new T.Mesh(mini,puff);m.position.set(x,.012,z);m.rotation.y=turn;liquid.add(m)}
 const curls:T.Mesh[]=[]
 if(steam)for(let i=0;i<4;i++){const s=new T.Mesh(wisp,steamPaint.clone());s.userData.phase=i/4;group.add(s);curls.push(s)}
 return {group,liquid,steam:curls}
}
// level: how full it looks, 2 full .. 1 half .. 0 empty (fractions while it drains). time in seconds (for the steam).
export function animateMug(mug:Mug,left:number,time:number,drinking=0){
 mug.liquid.visible=left>.03
 // Half a cup sits a little above the middle so it still shows over the near rim from the camera.
 mug.liquid.position.y=.1+Math.min(2,left)/2*.075
 for(const s of mug.steam){
  const t=(time*.45+s.userData.phase)%1
  // Steam starts well above the rim and fades in, so it never hides the cocoa inside.
  s.position.set(Math.sin(t*7+s.userData.phase*9)*.03,.3+t*.3,Math.cos(t*5)*.02)
  s.scale.setScalar(.6+t*1.4)
  ;(s.material as T.MeshBasicMaterial).opacity=.26*Math.sin(t*Math.PI)*Math.min(1,t*3)*(1-drinking)
  s.visible=left>.03
 }
}

// 크레이지 베이's food court: a hamburger or a fried chicken drumstick, held in both hands like
// the mug (its bottom at y=0, about as big). Each bite makes what is left smaller.
const bun=new T.MeshStandardMaterial({color:0xd9963f,roughness:.6})
const seed=new T.MeshStandardMaterial({color:0xfff1c9,roughness:.8})
const patty=new T.MeshStandardMaterial({color:0x5b3421,roughness:.7})
const lettuce=new T.MeshStandardMaterial({color:0x6cc24a,roughness:.7})
const cheese=new T.MeshStandardMaterial({color:0xffc93c,roughness:.5})
const crust=new T.MeshStandardMaterial({color:0xc9782d,roughness:.85})
const bone=new T.MeshStandardMaterial({color:0xfaf3e4,roughness:.5})
const sugar=new T.MeshStandardMaterial({color:0xd99a52,roughness:.9})
const wrap=new T.MeshStandardMaterial({color:0xf6efe0,roughness:.8})
export function buildFood(kind:'burger'|'chicken'|'churros'){
 const group=new T.Group()
 const add=(geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=true;group.add(m);return m}
 if(kind==='burger'){
  add(new T.CylinderGeometry(.1,.095,.045,18),bun,0,.023,0)
  add(new T.CylinderGeometry(.108,.108,.012,18),lettuce,0,.051,0)
  add(new T.CylinderGeometry(.102,.102,.032,18),patty,0,.072,0)
  add(new T.BoxGeometry(.17,.008,.17),cheese,0,.091,0).rotation.y=.4
  add(new T.SphereGeometry(.1,18,10,0,Math.PI*2,0,Math.PI/2).scale(1,.62,1),bun,0,.095,0)
  for(let i=0;i<7;i++){const a=i*2.4,r=.03+(i%3)*.018;add(new T.SphereGeometry(.007,5,4).scale(1.6,1,1),seed,Math.cos(a)*r,.095+Math.sqrt(Math.max(0,.0100-r*r))*.62,Math.sin(a)*r)}
 }else if(kind==='churros'){
  // A long ridged churro standing up in a paper sleeve, dusted with cinnamon sugar.
  add(new T.CylinderGeometry(.045,.04,.12,10),wrap,0,.06,0)
  const stick=add(new T.CylinderGeometry(.032,.032,.4,8),sugar,0,.22,0)
  stick.rotation.z=.08
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;add(new T.CylinderGeometry(.01,.01,.38,4),crust,Math.cos(a)*.03,.22,Math.sin(a)*.03)}
 }else{
  // A drumstick standing up: the crusty meat at the bottom, the bone sticking up out of it.
  add(new T.SphereGeometry(.075,14,10).scale(1,1.35,1),crust,0,.1,0)
  for(let i=0;i<6;i++){const a=i*1.1;add(new T.SphereGeometry(.028,6,5),crust,Math.cos(a)*.062,.06+i*.022,Math.sin(a)*.062)}
  add(new T.CylinderGeometry(.016,.016,.11,8),bone,0,.24,0)
  for(const x of [-.018,.018])add(new T.SphereGeometry(.024,8,6),bone,x,.3,0)
 }
 group.visible=false
 return group
}
