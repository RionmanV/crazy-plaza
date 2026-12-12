import * as T from 'three'

export type BladeImpact={id:number;x:number;y:number;z:number;yaw:number;stab:boolean;color:number;left:number}
const life=270
const fleck=new T.OctahedronGeometry(1)
const flash=new T.MeshBasicMaterial({color:0xfff4d0})
type ActiveImpact={group:T.Group;streak:T.Mesh;particles:T.Mesh[];at:number;stab:boolean}

export class BladeImpactFx {
 private readonly colors=new Map<number,T.MeshBasicMaterial>()
 private readonly active=new Map<number,ActiveImpact>()
 private version=-1
 private received=0
 constructor(private readonly scene:T.Scene){}
 update(hits:readonly BladeImpact[],now:number,version:number,play:(hit:BladeImpact)=>void){
  if(this.version!==version){this.version=version;this.received=now}
  for(const hit of hits){
   const left=hit.left-(now-this.received)
   if(left<=0||this.active.has(hit.id))continue
   const group=new T.Group()
   group.position.set(hit.x,hit.y,hit.z);group.rotation.y=hit.yaw
   let material=this.colors.get(hit.color)
   if(!material){material=new T.MeshBasicMaterial({color:hit.color});this.colors.set(hit.color,material)}
   const particles=[0,1,2].map(()=>new T.Mesh(fleck,material))
   const streak=new T.Mesh(fleck,flash)
   group.add(streak,...particles);this.scene.add(group)
   this.active.set(hit.id,{group,streak,particles,at:now+left-life,stab:hit.stab})
   if(left>=life-170)play(hit)
  }
  for(const [id,{group,streak,particles,at,stab}] of this.active){
   const age=now-at
   if(age>=life){this.scene.remove(group);this.active.delete(id);continue}
   const t=age/life,pulse=Math.max(0,1-age/90)
   streak.visible=pulse>0
   streak.position.set(0,0,.14+t*.20)
   streak.scale.set((stab?.032:.114)*pulse,.022*pulse,(stab?.27:.14)*pulse)
   particles.forEach((part,i)=>{
    const side=i===0?-1:i===1?.46:1
    part.position.set(side*t*(stab?.26:.39),(.21+i*.085)*t-.28*t*t,.15+t*(.28+i*.09))
    part.rotation.set(t*5,i*1.4,t*6)
    part.scale.setScalar((.045-i*.006)*Math.sqrt(1-t))
   })
  }
 }
}
