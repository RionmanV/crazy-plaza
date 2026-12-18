import * as T from 'three'

export function robotDuckKit(body:T.Group,face:T.Group){
 const shell=new T.MeshStandardMaterial({color:0xf8fafc,roughness:.22,metalness:.12})
 const blue=new T.MeshStandardMaterial({color:0x8fd0ff,roughness:.3,metalness:.25})
 const glow=(color:number)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.9,roughness:.4})
 const add=(parent:T.Object3D,geometry:T.BufferGeometry,paint:T.Material,x:number,y:number,z:number)=>{const m=new T.Mesh(geometry,paint);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
 // Head shell: the top half of a slightly bigger head, with a blue seam round its edge.
 add(face,new T.SphereGeometry(1,28,14,0,Math.PI*2,0,1.15),shell,0,.16,-.02).scale.set(.49,.42,.42)
 {const seam=add(face,new T.TorusGeometry(1,.028,8,40),blue,0,.33,-.02);seam.rotation.x=Math.PI/2;seam.scale.set(.445,.39,1)}
 // Floppy robot-puppy ears: rounded white panels with a blue lining, hanging at the sides.
 for(const side of [-1,1]){
  const ear=new T.Group();ear.position.set(side*.4,.36,-.04);ear.rotation.z=side*.55;face.add(ear)
  add(ear,new T.CapsuleGeometry(.085,.17,6,14),shell,side*.04,-.12,0).scale.set(1,1,.45)
  add(ear,new T.CapsuleGeometry(.055,.12,6,12),blue,side*.045,-.13,.03).scale.set(1,1,.3)
  add(ear,new T.SphereGeometry(.045,12,10),blue,0,.02,0)
  // Pink glowing cheeks.
  add(face,new T.CircleGeometry(.05,18),glow(0xff8fb1),side*.27,.03,.322).rotation.y=side*.62
 }
 // A short antenna with a soft blue light.
 add(face,new T.CylinderGeometry(.012,.012,.14,6),blue,0,.6,-.06)
 add(face,new T.SphereGeometry(.042,14,12),glow(0x7fe3ff),0,.69,-.06)
 // Chest: a little round white screen with a pink heart.
 add(body,new T.SphereGeometry(1,24,16),shell,0,.74,.36).scale.set(.17,.15,.06)
 const heart=new T.Shape()
 heart.moveTo(0,-.05);heart.bezierCurveTo(-.07,-.01,-.06,.05,-.025,.05);heart.bezierCurveTo(-.01,.05,0,.04,0,.03)
 heart.bezierCurveTo(0,.04,.01,.05,.025,.05);heart.bezierCurveTo(.06,.05,.07,-.01,0,-.05)
 add(body,new T.ShapeGeometry(heart),glow(0xff6f9a),0,.745,.418).scale.setScalar(1.15)
 // Battery pack on the back with a green light.
 add(body,new T.BoxGeometry(.3,.26,.12),shell,0,.78,-.5).rotation.x=.2
 add(body,new T.BoxGeometry(.22,.05,.02),blue,0,.83,-.566).rotation.x=.2
 add(body,new T.SphereGeometry(.025,10,8),glow(0x7dff9b),.08,.72,-.56)
}
