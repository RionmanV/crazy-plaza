import * as T from 'three'
import {cylinder,mesh} from '../core/shapes'

const wood=new T.MeshStandardMaterial({color:0x9b5c33,roughness:.79})
const endGrain=new T.MeshStandardMaterial({color:0xd79b5d,roughness:.74})
const grain=new T.MeshStandardMaterial({color:0x86502c,roughness:.83})
const band=new T.MeshStandardMaterial({color:0x4d3b32,roughness:.55,metalness:.18})
const plastic=new T.MeshStandardMaterial({color:0xeb3038,roughness:.32})
const grooves=new T.MeshStandardMaterial({color:0xa71b29,roughness:.43})
const yellow=new T.MeshStandardMaterial({color:0xffd153,roughness:.40})

const turned=(points:[number,number][])=>new T.LatheGeometry(points.map(([length,radius])=>new T.Vector2(radius,length)),28)
const woodHead=turned([[-.57,0],[-.57,.33],[-.52,.4],[-.41,.425],[.41,.425],[.52,.4],[.57,.33],[.57,0]]).rotateZ(-Math.PI/2)
const growthRings=[.09,.17,.25,.31].map(r=>new T.TorusGeometry(r,.009,5,28).rotateY(Math.PI/2))
const toyHead=turned([
 [-.76,0],[-.76,.40],[-.73,.48],[-.66,.50],[-.55,.48],[-.53,.442],[-.50,.472],[-.40,.455],[-.38,.418],[-.35,.447],
 [-.25,.405],[-.22,.36],[.22,.36],[.25,.405],[.35,.447],[.38,.418],[.40,.455],[.50,.472],[.53,.442],
 [.55,.48],[.66,.50],[.73,.48],[.76,.40],[.76,0]
]).rotateZ(-Math.PI/2)
const toyRim=new T.TorusGeometry(.417,.028,7,32).rotateY(Math.PI/2)

export function woodHammerModel(){
 const model=new T.Group(),head=new T.Group()
 head.position.y=-1.92;model.add(head)
 const shaft=cylinder(model,0xb77b48,0,-.81,0,.092,.104,2.20,12)
 shaft.scale.z=.88
 cylinder(model,0x73472f,0,.025,0,.108,.11,.46,12)
 for(const y of [-.16,-.06,.04,.14,.24])cylinder(model,0xa36a43,0,y,0,.115,.115,.022,12)
 mesh(head,woodHead,wood,0,0,0)
 for(const side of [-1,1]){
  cylinder(head,endGrain,side*.571,0,0,.332,.332,.011,28).rotation.z=Math.PI/2
  growthRings.forEach((ring,i)=>mesh(head,ring,grain,side*.578,i%2?.012:0,-.017))
  cylinder(head,band,side*.435,0,0,.428,.428,.054,28).rotation.z=Math.PI/2
 }
 for(const [y,z] of [[.20,.366],[.08,.417],[-.17,.389],[-.30,.299]]){
  const line=cylinder(head,0xb87744,0,y,z,.01,.011,.66,6)
  line.rotation.z=Math.PI/2
 }
 return model
}

export function toyHammerModel(head:T.Group){
 const model=new T.Group()
 cylinder(model,yellow,0,-.82,0,.073,.092,2.24,14)
 cylinder(model,yellow,0,.055,0,.111,.105,.51,14)
 for(const y of [.16,.22])cylinder(model,0xe09838,0,y,0,.115,.115,.022,14)
 head.position.y=-1.88;model.add(head)
 mesh(head,toyHead,plastic,0,0,0)
 for(const side of [-1,1])mesh(head,toyRim,grooves,side*.733,0,0)
 cylinder(head,0xc82830,0,0,0,.378,.378,.41,28).rotation.z=Math.PI/2
 cylinder(model,yellow,0,-2.25,0,.12,.12,.17,12)
 return model
}
