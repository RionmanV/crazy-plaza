import * as T from 'three'
export class Camera {
 readonly view=new T.OrthographicCamera(-1,1,1,-1,.1,120)
 private zoom=1
 zoomBy(delta:number){this.zoom=T.MathUtils.clamp(this.zoom*Math.exp(-delta*.001),.5,1);this.view.zoom=this.zoom;this.view.updateProjectionMatrix()}
 private target=new T.Vector3()
 private offset=new T.Vector3(10,16,14)
 resize(w:number,h:number){const half=Math.max(7,8*h/w);this.view.left=-half*w/h;this.view.right=-this.view.left;this.view.top=half;this.view.bottom=-half;this.view.updateProjectionMatrix()}
 // The point the camera looks at, and how far from it the screen's corners reach on the ground
 // (the view is tilted, so the screen's height covers more ground than its width).
 get focus(){return this.target}
 groundReach(){
  const tilt=this.offset.y/this.offset.length()
  return Math.hypot(this.view.right/this.zoom,this.view.top/this.zoom/tilt)
 }
 update(position:T.Vector3,dt:number){this.target.lerp(position,1-Math.exp(-7*dt));this.view.position.copy(this.target).add(this.offset);this.view.lookAt(this.target);this.view.updateMatrixWorld()}
}
