import * as T from 'three'
import {xray} from './shapes'
import {cameraClearAt,terrainFloor} from '../../server/shared/world.mjs'
import {observatory,type ObservatoryScope} from '../../server/shared/observatory.mjs'

const scopeYawLimit=T.MathUtils.degToRad(55)
const scopePitchMin=T.MathUtils.degToRad(-45),scopePitchMax=T.MathUtils.degToRad(20)
const scopeFov=22
export class Camera {
 readonly view=new T.OrthographicCamera(-1,1,1,-1,1,300)
 // U 3D 시점: a perspective camera straight behind the duck (the duck in the middle of the screen). The mouse (pointer-locked) turns it
 // round (yaw) and up/down (pitch); the duck faces where it looks and the crosshair is the
 // middle of the screen.
 readonly eye=new T.PerspectiveCamera(68,1,.1,260)
 readonly telescope=new T.PerspectiveCamera(scopeFov,1,.08,680)
 aiming=false
 // 셀카 in the 3D view: the eye is the duck's own phone held out in front of it, looking back at
 // its face (nothing of the one taking the picture in the way).
 selfie=false
 // The phone camera up in the 3D view: the picture is what the duck's phone sees, from just in
 // front of its face, looking where the duck looks (the duck itself is behind it).
 phoneView=false
 yaw=0
 pitch=-.12
 private scope:ObservatoryScope|undefined
 private scopeYaw=0
 private scopePitch=0
 get scoping(){return this.scope!==undefined}
 get looking(){return this.scoping||this.aiming}
 get active():T.Camera{return this.scoping?this.telescope:this.aiming?this.eye:this.view}
 lookThrough(scope:ObservatoryScope){
  this.scope=scope;this.scopeYaw=0;this.scopePitch=T.MathUtils.degToRad(-10)
  this.telescope.fov=scopeFov;this.updateScopeLens()
  // Place the optical view just past the window or railing, facing away from the tower.
  const radius=(scope.y===observatory.deck?observatory.gallery:observatory.terrace)+.38
  const scale=radius/Math.hypot(scope.x,scope.z)
  this.telescope.position.set(observatory.x+scope.x*scale,scope.y+1.42,observatory.z+scope.z*scale)
  this.updateTelescope(scope)
 }
 closeTelescope(){this.scope=undefined}
 private updateScopeLens(){
  const lens=this.telescope,halfWidth=lens.aspect*Math.tan(T.MathUtils.degToRad(lens.fov/2))
  lens.zoom=Math.max(1,halfWidth/Math.tan(T.MathUtils.degToRad(27)))
  lens.updateProjectionMatrix()
 }
 private updateTelescope(scope:ObservatoryScope){
  const yaw=scope.yaw+this.scopeYaw,pitch=this.scopePitch,at=this.telescope.position,horizontal=Math.cos(pitch)
  this.telescope.lookAt(at.x+Math.sin(yaw)*horizontal,at.y+Math.sin(pitch),at.z+Math.cos(yaw)*horizontal)
  this.telescope.updateMatrixWorld()
  xray.toCamera.value.set(-Math.sin(yaw)*horizontal,-Math.sin(pitch),-Math.cos(yaw)*horizontal)
 }
 turn(dx:number,dy:number){
  if(this.scope){
   const sensitivity=this.telescope.fov/55
   this.scopeYaw=T.MathUtils.clamp(this.scopeYaw-dx*.0032*sensitivity,-scopeYawLimit,scopeYawLimit)
   this.scopePitch=T.MathUtils.clamp(this.scopePitch-dy*.0028*sensitivity,scopePitchMin,scopePitchMax)
   this.updateTelescope(this.scope)
   return
  }
  this.yaw-=dx*.0032
  this.pitch=T.MathUtils.clamp(this.pitch-dy*.0028,-1.25,1.1)
 }
 // Where the crosshair points: along the view from the eye, to the ground (or a wall-less 60 m).
 private readonly ahead=new T.Vector3()
 aimTarget(out:T.Vector3,height?:number){
  this.ahead.set(0,0,-1).applyQuaternion(this.eye.quaternion)
  const from=this.eye.position
  let t=60
  if(height!==undefined&&Math.abs(this.ahead.y)>.02){const h=(height-from.y)/this.ahead.y;if(h>0)t=Math.min(t,h)}
  else if(this.ahead.y<-.02)t=Math.min(t,(0-from.y)/this.ahead.y)
  return out.copy(from).addScaledVector(this.ahead,t)
 }
 private zoom=1
 private flightZoom=1
 private applyZoom(){this.view.zoom=this.zoom*this.flightZoom;this.view.updateProjectionMatrix()}
 zoomBy(delta:number){
  if(this.scoping){
   this.telescope.fov=T.MathUtils.clamp(this.telescope.fov*Math.exp(delta*.001),10,28)
   this.updateScopeLens();return
  }
  // In the 3D view the wheel moves the eye closer to or further behind the shoulder instead.
  if(this.aiming){this.eyeDistance=T.MathUtils.clamp(this.eyeDistance*Math.exp(delta*.001),1.6,8);return}
  this.zoom=T.MathUtils.clamp(this.zoom*Math.exp(-delta*.001),.5,4.5);this.applyZoom()
 }
 private eyeDistance=3.4
 private target=new T.Vector3()
 private readonly aimRay=new T.Raycaster()
 private readonly aimPlane=new T.Plane(new T.Vector3(0,1,0))
 private readonly aimPoint=new T.Vector3()
 pointAtHeight(pointer:T.Vector2,height:number,out:T.Vector3){
  if(this.aiming)return this.aimTarget(out)
  this.aimPlane.constant=-height
  this.aimRay.setFromCamera(pointer,this.view)
  return this.aimRay.ray.intersectPlane(this.aimPlane,out)
 }
 repulsorTarget(pointer:T.Vector2,origin:T.Vector3,pitch:boolean,out:T.Vector3){
  if(this.aiming)return this.aimTarget(out)
  out.set(origin.x,origin.y+.82,origin.z)
  let height=out.y
  if(pitch){
   out.project(this.view)
   height=Math.max(.06,height+T.MathUtils.clamp((pointer.y-out.y)*14,-24,24))
  }
  return this.pointAtHeight(pointer,height,out)
 }
 aimYaw(pointer:T.Vector2,origin:T.Vector3){
  if(this.aiming)return this.yaw
  if(!this.pointAtHeight(pointer,origin.y,this.aimPoint))return undefined
  const dx=this.aimPoint.x-origin.x,dz=this.aimPoint.z-origin.z
  return Math.hypot(dx,dz)>.03?Math.atan2(dx,dz):undefined
 }
 private offset=new T.Vector3(10,16,14)
 // 휴대폰 카메라: where the camera looks, moved away from the duck (WASD, or a drag on a phone), at
 // most panReach metres. Zero outside the camera.
 private readonly pan=new T.Vector3()
 private readonly panReach=45
 private size={w:1,h:1}
 // Metres along the screen's right and up, as seen on the ground.
 panBy(right:number,up:number){
  const len=Math.hypot(this.offset.x,this.offset.z),fx=-this.offset.x/len,fz=-this.offset.z/len
  this.pan.x+=-fz*right+fx*up;this.pan.z+=fx*right+fz*up
  if(this.pan.length()>this.panReach)this.pan.setLength(this.panReach)
 }
 // A drag on the screen in pixels: the ground follows the finger.
 panScreen(dx:number,dy:number){
  const metres=(this.view.right-this.view.left)/this.view.zoom/this.size.w,tilt=this.offset.y/this.offset.length()
  this.panBy(-dx*metres,dy*metres/tilt)
 }
 clearPan(){this.pan.set(0,0,0)}
 resize(w:number,h:number){this.size={w,h};this.eye.aspect=this.telescope.aspect=w/h;this.eye.updateProjectionMatrix();this.updateScopeLens()
const half=Math.max(7,8*h/w);this.view.left=-half*w/h;this.view.right=-this.view.left;this.view.top=half;this.view.bottom=-half;this.view.updateProjectionMatrix()}
 // The point the camera looks at, and how far from it the screen's corners reach on the ground
 // (the view is tilted, so the screen's height covers more ground than its width).
 get focus(){return this.target}
 groundReach(){
  const tilt=this.offset.y/this.offset.length()
  return Math.hypot(this.view.right/this.view.zoom,this.view.top/this.view.zoom/tilt)
 }
 update(position:T.Vector3,dt:number,airborne=false,doors?:ArrayLike<unknown>){
  const height=airborne?Math.max(0,position.y-6):0
  const targetZoom=1-Math.min(.25,height*.006)
  if(Math.abs(this.flightZoom-targetZoom)>.002){this.flightZoom=T.MathUtils.damp(this.flightZoom,targetZoom,4,dt);this.applyZoom()}
  this.offset.y=T.MathUtils.damp(this.offset.y,16+Math.min(8,height*.18),4,dt)
  this.target.x=T.MathUtils.damp(this.target.x,position.x+this.pan.x,7,dt)
  this.target.y=T.MathUtils.damp(this.target.y,position.y,airborne?14:7,dt)
  this.target.z=T.MathUtils.damp(this.target.z,position.z+this.pan.z,7,dt)
  // Four times further back along the same line (the view is orthographic, so nothing changes
  // on screen) so the tops of tall buildings are not cut off by the near plane.
  this.view.position.copy(this.target).addScaledVector(this.offset,4);xray.toCamera.value.copy(this.offset).normalize();this.view.lookAt(this.target);this.view.updateMatrixWorld()
  if(this.scope){this.updateTelescope(this.scope);return}
  if(this.aiming){
   // Pivot at head height (no lag, so aiming feels direct), the eye 3.4 m back (wheel: 1.6–8), straight behind.
   const cp=Math.cos(this.pitch),fx=Math.sin(this.yaw)*cp,fy=Math.sin(this.pitch),fz=Math.cos(this.yaw)*cp
   // Follows closely but smoothly, so the server's small position corrections do not shake the view.
   const k=this.pivotReady&&this.pivot.distanceTo(this.goal.set(position.x,position.y+1.55,position.z))<4?1-Math.exp(-30*dt):1
   this.goal.set(position.x,position.y+1.55,position.z);this.pivot.lerp(this.goal,k);this.pivotReady=true
   if(this.phoneView&&!this.selfie){
    const out=.75,face=position.y+.95
    this.eye.position.set(position.x+fx*out,face+fy*out,position.z+fz*out)
    this.eye.lookAt(this.eye.position.x+fx*30,this.eye.position.y+fy*30,this.eye.position.z+fz*30);this.eye.updateMatrixWorld()
    xray.toCamera.value.set(-fx,-fy,-fz)
    return
   }
   if(this.selfie){
    // Arm's length in front of the face (the duck's face is about 0.9 m up), level with it.
    const out=1.75,face=position.y+.9
    this.eye.position.set(position.x+fx*out,face+.1+fy*out,position.z+fz*out)
    this.eye.position.y=Math.max(this.eye.position.y,terrainFloor(this.eye.position.x,this.eye.position.z)+.12)
    this.eye.lookAt(position.x,face+.12,position.z);this.eye.updateMatrixWorld()
    xray.toCamera.value.copy(this.eye.position).sub(this.pivot).normalize()
    return
   }
   const back=this.eyeDistance;this.eye.position.set(this.pivot.x-fx*back,this.pivot.y-fy*back+.25,this.pivot.z-fz*back)
   const terrain=terrainFloor(this.eye.position.x,this.eye.position.z)
   this.eye.position.y=Math.max(this.eye.position.y,this.pivot.y-1.25,terrain+.12)
   const step=this.eyeMove.copy(this.eye.position).sub(this.pivot),steps=Math.max(1,Math.ceil(step.length()/.15))
   let clear=1
   for(let i=1;i<=steps;i++){
    const t=i/steps
    if(cameraClearAt(this.pivot.x+step.x*t,this.pivot.y+step.y*t,this.pivot.z+step.z*t,doors))continue
    clear=(i-1)/steps;break
   }
   this.eyeReach=Math.min(clear,T.MathUtils.damp(this.eyeReach,clear,12,dt))
   this.eye.position.copy(this.pivot).addScaledVector(step,this.eyeReach)
   this.eye.lookAt(this.pivot.x+fx*30,this.pivot.y+fy*30+.25*this.eyeReach,this.pivot.z+fz*30)
   this.eye.updateMatrixWorld()
   xray.toCamera.value.copy(this.eye.position).sub(this.pivot).normalize()
  }
 }
 private readonly pivot=new T.Vector3()
 private readonly eyeMove=new T.Vector3()
 private eyeReach=1
 private readonly goal=new T.Vector3()
 private pivotReady=false
}
