import * as T from 'three'
import {gadgets} from '../../server/shared/equipment.mjs'
import type {RewindTarget} from '../net/Network'

type Part={geometry:T.BufferGeometry;matrix:T.Matrix4}
type Pose={at:number;parts:Part[]}

export class RewindSilhouette{
 private readonly root=new T.Group()
 private readonly poses:Pose[]=[]
 private readonly origin=new T.Vector3()
 private readonly pixels=new T.Vector2()
 private readonly depth=new T.MeshBasicMaterial({colorWrite:false,transparent:true})
 private readonly outline=new T.ShaderMaterial({
  side:T.BackSide,transparent:true,depthWrite:false,toneMapped:false,
  uniforms:{pixels:{value:this.pixels},tint:{value:new T.Color('#8edcff')}},
  vertexShader:`
   uniform vec2 pixels;
   void main(){
    vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    vec3 facing=normalize(normalMatrix*normal);
    clip.xy+=facing.xy*clip.w*pixels;
    gl_Position=clip;
   }`,
  fragmentShader:`
   uniform vec3 tint;
   void main(){
    gl_FragColor=vec4(tint,0.35);
    #include <colorspace_fragment>
   }`,
 })
 private readonly parts:{depth:T.Mesh;outline:T.Mesh}[]=[]
 private displayed?:Pose

 constructor(scene:T.Scene){
  this.root.visible=false
  this.root.renderOrder=1600
  scene.add(this.root)
 }

 update(now:number,avatar:T.Group,track:boolean,target:RewindTarget|undefined,snapshotAt:number,renderer:T.WebGLRenderer){
  if(!track){
   this.poses.length=0
   this.displayed=undefined
   this.root.visible=false
   return
  }
  if(now-(this.poses.at(-1)?.at??-Infinity)>=gadgets.rewind.every){
   avatar.updateWorldMatrix(true,true)
   this.origin.setFromMatrixPosition(avatar.matrixWorld)
   const parts:Part[]=[]
   for(const child of avatar.children)child.traverseVisible(object=>{
    if(!(object instanceof T.Mesh)||object instanceof T.InstancedMesh||Array.isArray(object.material)||object.material.transparent||!object.geometry.attributes.normal)return
    const matrix=object.matrixWorld.clone()
    matrix.elements[12]-=this.origin.x
    matrix.elements[13]-=this.origin.y
    matrix.elements[14]-=this.origin.z
    parts.push({geometry:object.geometry,matrix})
   })
   if(parts.length)this.poses.push({at:now,parts})
  }
  while(this.poses.length&&now-this.poses[0].at>gadgets.rewind.keep)this.poses.shift()
  if(!target){this.root.visible=false;return}
  const at=snapshotAt-target.age
  const pose=this.poses.find(p=>p.at>=at)??this.poses.at(-1)
  this.root.visible=!!pose
  if(!pose)return
  this.root.position.set(target.x,target.y,target.z)
  renderer.getDrawingBufferSize(this.pixels)
  this.pixels.set(4*renderer.getPixelRatio()/this.pixels.x,4*renderer.getPixelRatio()/this.pixels.y)
  if(this.displayed===pose)return
  this.displayed=pose
  // The character-shaped depth mask keeps the hollow rim empty and respects scene occlusion.
  pose.parts.forEach(({geometry,matrix},index)=>{
   let pair=this.parts[index]
   if(!pair){
    const depth=new T.Mesh(geometry,this.depth),outline=new T.Mesh(geometry,this.outline)
    depth.matrixAutoUpdate=outline.matrixAutoUpdate=false
    outline.renderOrder=1
    this.root.add(depth,outline)
    pair={depth,outline}
    this.parts.push(pair)
   }
   for(const mesh of [pair.depth,pair.outline]){
    mesh.geometry=geometry
    mesh.matrix.copy(matrix)
    mesh.matrixWorldNeedsUpdate=true
    mesh.visible=true
   }
  })
  for(const pair of this.parts.slice(pose.parts.length))pair.depth.visible=pair.outline.visible=false
 }
}
