import * as T from 'three'
import type {WinterWeather} from '../../server/shared/winter.mjs'
import {random} from '../../server/shared/random.mjs'
import {storey,storeyAt} from '../../server/shared/buildings.mjs'
import {roofCovers,snowRoofAt,snowShelterAt,snowShelterUniforms} from './SnowShelter'

const cover={value:0}
// Draw something with the ground cover held at a set amount (the map keeps a bare and a snowy picture).
export function withCover<R>(amount:number,draw:()=>R):R{
 const old=cover.value;cover.value=amount
 try{return draw()}finally{cover.value=old}
}
const coated=new WeakSet<T.Material>()
export function snowCoat(root:T.Object3D){
 root.traverse(object=>{
  if(!(object instanceof T.Mesh))return
  for(const material of Array.isArray(object.material)?object.material:[object.material]){
   if(!(material instanceof T.MeshStandardMaterial)||material.transparent||material.userData.noSnow||coated.has(material))continue
   coated.add(material)
   const compile=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey()
   material.customProgramCacheKey=()=>key+'|winter'
   material.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer)
    shader.uniforms.winterCover=cover
    Object.assign(shader.uniforms,snowShelterUniforms)
    shader.vertexShader='varying vec3 vWinterAt; varying float vWinterSlope;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec4 winterAt=vec4(transformed,1.);
     vec3 winterNormal=objectNormal;
     #ifdef USE_INSTANCING
      winterAt=instanceMatrix*winterAt;
      winterNormal=mat3(instanceMatrix)*winterNormal;
     #endif
     vWinterAt=(modelMatrix*winterAt).xyz;
     vWinterSlope=normalize(mat3(modelMatrix)*winterNormal).y;
    `)
    shader.fragmentShader=`uniform float winterCover; varying vec3 vWinterAt; varying float vWinterSlope;
     uniform sampler2D snowRoofs;
     uniform vec4 snowRoofRect;
     uniform float snowRoofRange;
     float winterExposure(vec3 at){
      vec2 roof=texture2D(snowRoofs,(at.xz-snowRoofRect.xy)*snowRoofRect.zw).rg;
      return roof.r>0.&&at.y<roof.r*snowRoofRange?1.-roof.g:1.;
     }
     float winterHash(vec2 p){return fract(sin(dot(p,vec2(137.2,259.3)))*43758.54);}
     float winterNoise(vec2 p){
      vec2 a=floor(p),uv=fract(p);uv=uv*uv*(3.-2.*uv);
      return mix(mix(winterHash(a),winterHash(a+vec2(1.,0.)),uv.x),
       mix(winterHash(a+vec2(0.,1.)),winterHash(a+1.),uv.x),uv.y);
     }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float exposure=winterCover>.001&&vWinterSlope>.18?winterExposure(vWinterAt):0.;
     if(exposure>.001){
      float grain=winterNoise(vWinterAt.xz*.52)*.74+winterNoise(vWinterAt.xz*2.72)*.26;
      float low=1.-step(.20,vWinterAt.y);
      float blueWater=step(diffuseColor.r*1.45,diffuseColor.b)*step(diffuseColor.g*.72,diffuseColor.b)*low;
      float dust=exposure*smoothstep(.19,.83,vWinterSlope)*smoothstep(grain*.52,grain*.52+.27,winterCover)*(1.-blueWater);
      float hardscape=low*smoothstep(1.06,1.23,diffuseColor.r/max(.001,diffuseColor.g));
      vec3 winterWhite=mix(vec3(.76,.83,.91),vec3(.92,.96,.99),grain);
      diffuseColor.rgb=mix(diffuseColor.rgb,winterWhite,dust*mix(.92,.72,hardscape));
     }
    `)
   }
   material.needsUpdate=true
  }
 })
}
// Three marks side by side: a duck's footprint, a tyre's tread, and the smooth streak a floating
// robot (시민봇 and the other 봇) drags through the snow.
function footprintTexture(){
 const canvas=document.createElement('canvas');canvas.width=192;canvas.height=64
 const paint=canvas.getContext('2d')!
 paint.fillStyle='#527188';paint.beginPath();paint.ellipse(32,37,13,18,0,0,Math.PI*2);paint.fill()
 for(const [x,y] of [[19,19],[32,16],[45,19]]){paint.beginPath();paint.ellipse(x,y,5.2,8.3,0,0,Math.PI*2);paint.fill()}
 paint.globalAlpha=.4;paint.fillRect(78,0,36,64)
 paint.globalAlpha=.85
 for(let y=-8;y<64;y+=16){
  for(const [x,side] of [[94,-1],[98,1]]){
   paint.beginPath();paint.moveTo(x,y+9);paint.lineTo(x+side*14,y+1)
   paint.lineTo(x+side*14,y+7);paint.lineTo(x,y+15);paint.fill()
  }
 }
 const streak=paint.createLinearGradient(140,0,180,0)
 streak.addColorStop(0,'rgba(82,113,136,0)');streak.addColorStop(.25,'rgba(82,113,136,.55)');streak.addColorStop(.5,'rgba(82,113,136,.38)');streak.addColorStop(.75,'rgba(82,113,136,.55)');streak.addColorStop(1,'rgba(82,113,136,0)')
 paint.globalAlpha=1;paint.fillStyle=streak;paint.fillRect(140,0,40,64)
 return new T.CanvasTexture(canvas)
}
function flakeTexture(){
 const size=24,data=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,d=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1)
  data[i]=data[i+1]=data[i+2]=255;data[i+3]=255*Math.max(0,1-d)**.58
 }
 const texture=new T.DataTexture(data,size,size);texture.magFilter=T.LinearFilter;texture.needsUpdate=true
 return texture
}
type Print={x:number;y:number;z:number;yaw:number;laid:number;width:number;length:number;tread:0|1|2}
type Track={x:number;z:number;last:number;side:number;ground:boolean}
const range=28,spanY=24,count=1050,printCount=600
export class WinterScene{
 private readonly flakes:Float32Array
 private readonly flakeMask=new Uint8Array(count).fill(1)
 private readonly cameraDirection=new T.Vector3()
 private readonly layer:T.Points<T.BufferGeometry,T.PointsMaterial>
 private readonly prints:T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>
 private readonly alphas=new Float32Array(printCount)
 private readonly tread=new Float32Array(printCount)
 private readonly marks:Print[]=[]
 private readonly tracks=new Map<string,Track>()
 private readonly point=new T.Object3D()
 private readonly rand=random(2026)
 private time=0
 private snowfall=0
 private cover=0
 constructor(scene:T.Scene){
  const geometry=new T.BufferGeometry()
  this.flakes=new Float32Array(count*3)
  for(let i=0;i<this.flakes.length;i+=3){
   this.flakes[i]=(this.rand()-.5)*range*2;this.flakes[i+1]=this.rand()*spanY;this.flakes[i+2]=(this.rand()-.5)*range*2
  }
  geometry.setAttribute('position',new T.BufferAttribute(this.flakes,3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('snowVisible',new T.BufferAttribute(this.flakeMask,1).setUsage(T.DynamicDrawUsage))
  this.layer=new T.Points(geometry,new T.PointsMaterial({color:0xf0faff,size:2.35,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,map:flakeTexture()}))
  this.layer.material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float snowVisible; varying float vSnowVisible;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSnowVisible=snowVisible;')
   shader.fragmentShader='varying float vSnowVisible;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vSnowVisible<.5)discard;')
  }
  this.layer.frustumCulled=false;this.layer.visible=false;this.layer.renderOrder=5;scene.add(this.layer)
  this.layer.userData.skipMap=true
  const plane=new T.PlaneGeometry(1,1)
  plane.rotateX(-Math.PI/2)
  plane.setAttribute('footAlpha',new T.InstancedBufferAttribute(this.alphas,1).setUsage(T.DynamicDrawUsage))
  plane.setAttribute('tread',new T.InstancedBufferAttribute(this.tread,1).setUsage(T.DynamicDrawUsage))
  const material=new T.MeshBasicMaterial({map:footprintTexture(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float footAlpha; attribute float tread; varying float vFootAlpha; varying float vTread;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFootAlpha=footAlpha; vTread=tread;')
   shader.fragmentShader='varying float vFootAlpha; varying float vTread;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 trackUv=vec2(vMapUv.x*.3229167+.0052083+vTread*.3333333,vMapUv.y);
    diffuseColor*=texture2D(map,trackUv);
    diffuseColor.a*=vFootAlpha;
   `)
  }
  this.prints=new T.InstancedMesh(plane,material,printCount);this.prints.count=0;this.prints.frustumCulled=false;this.prints.renderOrder=3;scene.add(this.prints)
  this.prints.userData.skipMap=true
 }
 // glide: a robot with no feet leaves one smooth line instead of left-right footprints.
 track(id:string,x:number,y:number,z:number,walking:boolean,glide=false){
  let last=this.tracks.get(id)
  if(!last){last={x,z,last:this.time,side:1,ground:false};this.tracks.set(id,last)}
  last.last=this.time
  const dx=x-last.x,dz=z-last.z,distance=Math.hypot(dx,dz)
  if(!walking||this.cover<.98||distance>3||y<snowRoofAt(x,z)){last.x=x;last.z=z;return}
  if(glide){
   if(distance<.5)return
   this.mark({x:x-dx*.5,y:Math.max(.106,y+.038),z:z-dz*.5,yaw:Math.atan2(dx,dz),laid:this.time,width:.34,length:distance+.03,tread:2})
   last.x=x;last.z=z;return
  }
  // The toes at the top of the texture point along local -Z on the ground plane.
  if(distance<.46)return
  this.mark({x:x+dz/distance*.13*last.side,y:Math.max(.106,y+.038),z:z-dx/distance*.13*last.side,yaw:Math.atan2(-dx,-dz),laid:this.time,width:.31,length:.45,tread:0})
  last.x=x;last.z=z;last.side*=-1
 }
 wheel(id:string,x:number,z:number,ground:number|null,width:number){
  if(ground!==null&&ground<snowRoofAt(x,z))ground=null
  let last=this.tracks.get(id)
  if(!last){this.tracks.set(id,{x,z,last:this.time,side:0,ground:ground!==null});return}
  last.last=this.time
  const dx=x-last.x,dz=z-last.z,distance=Math.hypot(dx,dz)
  if(ground===null||!last.ground||this.cover<.98||distance>2.6){
   Object.assign(last,{x,z,ground:ground!==null});return
  }
  if(distance<.62)return
  this.mark({x:x-dx*.5,y:Math.max(.106,ground+.038),z:z-dz*.5,yaw:Math.atan2(dx,dz),laid:this.time,width,length:distance+.025,tread:1})
  Object.assign(last,{x,z})
 }
 private mark(print:Print){
  if(print.y<snowRoofAt(print.x,print.z))return
  if(this.marks.length===printCount)this.marks.shift()
  this.marks.push(print)
 }
 update(dt:number,weather:WinterWeather,view:T.Vector3,camera:T.Camera){
  this.time+=dt
  this.cover=weather.cover;cover.value=weather.cover
  this.snowfall=T.MathUtils.damp(this.snowfall,weather.falling?1:0,2,dt)
  this.layer.visible=this.snowfall>.01
  this.layer.material.opacity=this.snowfall*.86
  if(this.layer.visible){
   const y=Math.max(-2,view.y-3)
   const shelter=snowShelterAt(view.x,view.z),indoors=shelter&&view.y<shelter.top-.05
   const roomFloor=storeyAt(view.y)*storey
   const perspective=camera instanceof T.PerspectiveCamera
   const direction=indoors?camera.getWorldDirection(this.cameraDirection):this.cameraDirection
   for(let i=0;i<this.flakes.length;i+=3){
    let x=this.flakes[i]+dt*(.65+.36*Math.sin(this.time+i*.27))
    let z=this.flakes[i+2]+dt*(.16+.32*Math.cos(this.time*.74+i))
    if(x<view.x-range)x+=2*range*(1+Math.floor((view.x-range-x)/(2*range)))
    if(x>view.x+range)x-=2*range*(1+Math.floor((x-view.x-range)/(2*range)))
    if(z<view.z-range)z+=2*range*(1+Math.floor((view.z-range-z)/(2*range)))
    if(z>view.z+range)z-=2*range*(1+Math.floor((z-view.z-range)/(2*range)))
    const floor=Math.max(y,snowRoofAt(x,z)),ceiling=Math.max(y+spanY,floor+spanY*.45)
    let height=this.flakes[i+1]-dt*(2.1+(i%11)*.16)
    if(height<floor||height>ceiling)height=ceiling-this.rand()*.6
    this.flakes[i]=x;this.flakes[i+1]=height;this.flakes[i+2]=z
    let visible=true
    if(indoors){
     // Particles in front of a cut-away roof can otherwise appear to fall onto the room below.
     const dx=perspective?x-camera.position.x:direction.x
     const dy=perspective?height-camera.position.y:direction.y
     const dz=perspective?z-camera.position.z:direction.z
     const ahead=dy<-.01?(roomFloor-height)/dy:-1
     visible=!roofCovers(shelter,x,z)&&!(ahead>=0&&roofCovers(shelter,x+dx*ahead,z+dz*ahead))
    }
    this.flakeMask[i/3]=Number(visible)
   }
   this.layer.geometry.attributes.position.needsUpdate=true
   this.layer.geometry.attributes.snowVisible.needsUpdate=true
  }
  while(this.marks.length&&this.time-this.marks[0].laid>48)this.marks.shift()
  for(const [id,last] of this.tracks)if(this.time-last.last>5)this.tracks.delete(id)
  for(const [i,mark] of this.marks.entries()){
   this.point.position.set(mark.x,mark.y,mark.z);this.point.rotation.y=mark.yaw
   this.point.scale.set(mark.width,1,mark.length)
   this.point.updateMatrix();this.prints.setMatrixAt(i,this.point.matrix)
   this.alphas[i]=this.cover*.64*(1-T.MathUtils.smoothstep(this.time-mark.laid,21,48))
   this.tread[i]=mark.tread
  }
  this.prints.count=this.marks.length
  this.prints.instanceMatrix.needsUpdate=true;this.prints.geometry.attributes.footAlpha.needsUpdate=true
  this.prints.geometry.attributes.tread.needsUpdate=true
 }
}
