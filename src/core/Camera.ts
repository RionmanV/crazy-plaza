import * as T from 'three'
import {xray} from './shapes'
export class Camera {
 readonly view=new T.OrthographicCamera(-1,1,1,-1,1,300)
 private zoom=1
 private flightZoom=1
 private applyZoom(){this.view.zoom=this.zoom*this.flightZoom;this.view.updateProjectionMatrix()}
 zoomBy(delta:number){this.zoom=T.MathUtils.clamp(this.zoom*Math.exp(-delta*.001),.5,1);this.applyZoom()}
 private target=new T.Vector3()
 private offset=new T.Vector3(10,16,14)
 resize(w:number,h:number){const half=Math.max(7,8*h/w);this.view.left=-half*w/h;this.view.right=-this.view.left;this.view.top=half;this.view.bottom=-half;this.view.updateProjectionMatrix()}
 // The point the camera looks at, and how far from it the screen's corners reach on the ground
 // (the view is tilted, so the screen's height covers more ground than its width).
 get focus(){return this.target}
 groundReach(){
  const tilt=this.offset.y/this.offset.length()
  return Math.hypot(this.view.right/this.view.zoom,this.view.top/this.view.zoom/tilt)
 }
 update(position:T.Vector3,dt:number,airborne=false){
  const targetZoom=airborne?1/(1+Math.max(0,position.y-6)*.036):1
  if(Math.abs(this.flightZoom-targetZoom)>.002){this.flightZoom=T.MathUtils.damp(this.flightZoom,targetZoom,4,dt);this.applyZoom()}
  this.offset.y=T.MathUtils.damp(this.offset.y,16+(airborne?Math.max(0,position.y-6)*.28:0),4,dt)
  this.target.lerp(position,1-Math.exp(-7*dt));// Four times further back along the same line (the view is orthographic, so nothing changes
  // on screen) so the tops of tall buildings are not cut off by the near plane.
  this.view.position.copy(this.target).addScaledVector(this.offset,4);xray.toCamera.value.copy(this.offset).normalize();this.view.lookAt(this.target);this.view.updateMatrixWorld()}
}
