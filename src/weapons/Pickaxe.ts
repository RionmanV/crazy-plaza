import * as T from 'three'

const steel=new T.MeshStandardMaterial({color:0x8999ad,metalness:.28,roughness:.56,flatShading:true})
const brass=new T.MeshStandardMaterial({color:0xffbb4c})
const handle=new T.MeshStandardMaterial({color:0xb8743e})
const grip=new T.MeshStandardMaterial({color:0x533629})
const shaft=new T.CylinderGeometry(.053,.065,1.25,10)
const band=new T.CylinderGeometry(.071,.071,.058,10)
const socket=new T.BoxGeometry(.22,.22,.25)
const edge=new T.ConeGeometry(.13,.57,6)
export function pickaxeModel(){
 const group=new T.Group()
 const stick=new T.Mesh(shaft,handle);stick.position.y=.41;group.add(stick)
 for(const y of [-.17,-.09,.01,.11,.78,1.01]){
  const m=new T.Mesh(band,y>.7||y<-.1?brass:grip);m.position.y=y;group.add(m)
 }
 const eye=new T.Mesh(socket,steel);eye.position.y=.9;group.add(eye)
 for(const s of [-1,1]){
  const blade=new T.Mesh(edge,steel);blade.position.set(0,.82,s*.36);blade.rotation.x=s*1.89;group.add(blade)
 }
 return group
}
