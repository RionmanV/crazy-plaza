import * as T from 'three'
export class Camera {
 readonly view=new T.OrthographicCamera(-1,1,1,-1,.1,120)
 private target=new T.Vector3()
 private offset=new T.Vector3(10,16,14)
 resize(w:number,h:number){const half=Math.max(7,8*h/w);this.view.left=-half*w/h;this.view.right=-this.view.left;this.view.top=half;this.view.bottom=-half;this.view.updateProjectionMatrix()}
 update(position:T.Vector3,dt:number){this.target.lerp(position,1-Math.exp(-7*dt));this.view.position.copy(this.target).add(this.offset);this.view.lookAt(this.target);this.view.updateMatrixWorld()}
}
