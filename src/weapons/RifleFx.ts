import * as T from 'three'

export type RifleShot={id:number;by:string;secondary?:boolean;x:number;y:number;z:number;tx:number;ty?:number;tz:number;left:number;impact:boolean}
const tracer=new T.BoxGeometry(.038,.038,1)
const flash=new T.OctahedronGeometry(1)

export class RifleFx{
 private readonly active=new Map<number,{group:T.Group;material:T.MeshBasicMaterial;until:number}>()
 private readonly seen=new Set<number>()
 constructor(private readonly scene:T.Scene){}
 update(shots:readonly RifleShot[],now:number,onShot:(shot:RifleShot)=>void){
  const current=new Set(shots.map(shot=>shot.id))
  for(const id of this.seen)if(!current.has(id))this.seen.delete(id)
  for(const shot of shots){
   if(this.seen.has(shot.id)||shot.left<=0)continue
   this.seen.add(shot.id)
   onShot(shot)
   const group=new T.Group()
   const material=new T.MeshBasicMaterial({color:0xffcf77,transparent:true,depthWrite:false})
   const ty=shot.ty??shot.y,dx=shot.tx-shot.x,dy=ty-shot.y,dz=shot.tz-shot.z
   const streak=new T.Mesh(tracer,material)
   streak.position.set(shot.x+dx*.5,shot.y+dy*.5,shot.z+dz*.5)
   streak.lookAt(shot.tx,ty,shot.tz)
   streak.scale.z=Math.hypot(dx,dy,dz)
   group.add(streak)
   if(shot.impact){
    const spark=new T.Mesh(flash,material)
    spark.position.set(shot.tx,ty,shot.tz)
    spark.scale.set(.13,.23,.13)
    group.add(spark)
   }
   this.scene.add(group)
   this.active.set(shot.id,{group,material,until:now+Math.min(105,shot.left)})
  }
  for(const [id,{group,material,until}] of this.active){
   material.opacity=Math.max(0,(until-now)/105)
   if(now<until)continue
   this.scene.remove(group);material.dispose();this.active.delete(id)
  }
 }
}
