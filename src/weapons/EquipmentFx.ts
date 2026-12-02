import * as T from 'three'
import {paintLife,paintLimit,paintRadius,type Paint,type Hook} from '../../server/shared/equipment.mjs'

export class EquipmentFx {
 private readonly paint:T.InstancedMesh
 private readonly stamp=new T.Object3D()
 private readonly tint=new T.Color()
 private readonly hooks=new Map<number,{rig:T.Group;line:T.Mesh;fist:T.Group}>()
 private readonly cable=new T.CylinderGeometry(.045,.045,1,8)
 private readonly glove=new T.BoxGeometry(.44,.39,.45)
 private readonly finger=new T.BoxGeometry(.13,.22,.22)
 private readonly metal=new T.MeshStandardMaterial({color:0xc29952,metalness:.55,roughness:.38})
 private readonly dark=new T.MeshStandardMaterial({color:0x47372b})
 private readonly up=new T.Vector3(0,1,0)
 private readonly direction=new T.Vector3()
 private version=-1
 private received=0
 constructor(private readonly scene:T.Scene){
  const shape=new T.CircleGeometry(1,20)
  shape.rotateX(-Math.PI/2)
  this.paint=new T.InstancedMesh(shape,new T.MeshBasicMaterial({polygonOffset:true,polygonOffsetFactor:-1}),paintLimit)
  this.paint.count=0;this.paint.frustumCulled=false
  scene.add(this.paint)
 }
 update(paint:readonly Paint[],hooks:readonly Hook[],now:number,version:number){
  if(this.version!==version){this.version=version;this.received=now}
  const elapsed=now-this.received
  let count=0
  for(const p of paint){
   const left=p.left-elapsed
   if(left<=0||count>=paintLimit)continue
   this.stamp.position.set(p.x,.043+(p.id%31)*.00015,p.z)
   this.stamp.scale.setScalar(paintRadius*Math.min(1,left/450))
   this.stamp.updateMatrix()
   this.paint.setMatrixAt(count,this.stamp.matrix)
   this.paint.setColorAt(count++,this.tint.setHSL(p.hue/360,.66,.48+.08*(1-left/paintLife)))
  }
  this.paint.count=count;this.paint.instanceMatrix.needsUpdate=true
  if(this.paint.instanceColor)this.paint.instanceColor.needsUpdate=true
  const active=new Set<number>()
  for(const h of hooks){
   const left=h.left-elapsed
   if(left<=0)continue
   active.add(h.id)
   let fx=this.hooks.get(h.id)
   if(!fx){
    const rig=new T.Group(),line=new T.Mesh(this.cable,this.dark),fist=new T.Group()
    fist.add(new T.Mesh(this.glove,this.metal))
    for(const x of [-.15,0,.15]){const tip=new T.Mesh(this.finger,this.metal);tip.position.set(x,.04,.25);fist.add(tip)}
    rig.add(line,fist);this.scene.add(rig)
    this.hooks.set(h.id,fx={rig,line,fist})
   }
   const age=380-left,k=Math.min(1,age/135,left/150)
   const dx=(h.tx-h.x)*k,dz=(h.tz-h.z)*k
   fx.fist.position.set(h.x+dx,.94,h.z+dz)
   fx.fist.rotation.y=Math.atan2(dx,dz)
   fx.line.position.set(h.x+dx/2,.94,h.z+dz/2)
   this.direction.set(dx,0,dz)
   fx.line.scale.y=this.direction.length()
   if(fx.line.scale.y>.001)fx.line.quaternion.setFromUnitVectors(this.up,this.direction.normalize())
  }
  for(const [id,fx] of this.hooks)if(!active.has(id)){this.scene.remove(fx.rig);this.hooks.delete(id)}
 }
}
