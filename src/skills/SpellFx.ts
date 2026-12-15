import * as T from 'three'
import {skills} from '../../server/shared/skills.mjs'

// 아이스 에이지 and 점멸 visuals, plus the ice block round anyone frozen.
// Ice Age: a frost wave races out over the ground, a ring of ice spikes bursts up and shatters,
// and cold mist rolls away. Blink uses soft golden flashes and a short trail of embers.
const ice=skills.iceAge
const spikeGeometry=new T.ConeGeometry(.22,1,5).translate(0,.5,0)
const shardGeometry=new T.OctahedronGeometry(.09)
const ringGeometry=new T.RingGeometry(.86,1,64).rotateX(-Math.PI/2)
const discGeometry=new T.CircleGeometry(1,48).rotateX(-Math.PI/2)
const trailGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
const glowBlend={transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}

function glowTexture(size:number,opacity:(x:number,y:number)=>number){
 const pixels=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const at=(y*size+x)*4
  pixels[at]=pixels[at+1]=pixels[at+2]=255
  pixels[at+3]=Math.round(255*T.MathUtils.clamp(opacity((x+.5)*2/size-1,(y+.5)*2/size-1),0,1))
 }
 const texture=new T.DataTexture(pixels,size,size)
 texture.minFilter=texture.magFilter=T.LinearFilter
 texture.needsUpdate=true
 return texture
}
const burstTexture=glowTexture(96,(x,y)=>{
 const distance=Math.hypot(x,y),angle=Math.atan2(y,x)
 const edge=distance*(1+.1*Math.sin(angle*7+.8)+.09*Math.cos(angle*13))*1.04
 const grain=.81+.09*Math.sin(x*28+y*19)+.1*Math.cos(x*17-y*41)
 return Math.max(0,1-edge)**1.8*grain
})
const sparkTexture=glowTexture(24,(x,y)=>{
 const dot=Math.max(0,1-Math.hypot(x,y)*2.2)**1.6
 const cross=Math.max(0,1-Math.max(Math.abs(x),Math.abs(y)))*Math.exp(-16*Math.min(Math.abs(x),Math.abs(y)))
 return dot+.57*cross
})
const blockGeometry=new T.BoxGeometry(1.15,1.75,1.15).translate(0,.84,0)
const blockEdges=new T.EdgesGeometry(blockGeometry)
const matrix=new T.Matrix4(),quaternion=new T.Quaternion(),scale=new T.Vector3(),place=new T.Vector3(),euler=new T.Euler()
const viewport=new T.Vector4()

interface Spike{x:number;z:number;lean:T.Quaternion;height:number;at:number}
interface Shard{x:number;y:number;z:number;vx:number;vy:number;vz:number;spin:number}
interface Frost{age:number;group:T.Group;ring:T.Mesh;disc:T.Mesh;spikes:T.InstancedMesh;shards:T.InstancedMesh;spikeState:Spike[];shardState:Shard[];mats:T.Material[]}
interface Ember{x:number;y:number;z:number;vx:number;vy:number;vz:number;life:number;phase:number}
interface Flash{age:number;group:T.Group;core:T.Sprite;halo:T.Sprite;sparks:T.Points<T.BufferGeometry,T.PointsMaterial>;embers:Ember[]}
interface Streak{age:number;mesh:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>}

const frostMaterials=()=>[
 new T.MeshBasicMaterial({color:0xd8f4ff,transparent:true,opacity:.9,depthWrite:false,toneMapped:false}),
 new T.MeshBasicMaterial({color:0xaee6ff,transparent:true,opacity:.45,depthWrite:false}),
 new T.MeshStandardMaterial({color:0xbfeeff,emissive:0x2a6f9c,emissiveIntensity:.35,roughness:.18,transparent:true,opacity:.88,flatShading:true,depthWrite:false}),
 new T.MeshBasicMaterial({color:0xeefaff,transparent:true,opacity:1}),
] as const
const iceBlockMaterial=()=>new T.MeshBasicMaterial({color:0xcff2ff,transparent:true,opacity:.55,depthWrite:false,toneMapped:false})
const iceEdgeMaterial=()=>new T.LineBasicMaterial({color:0xf2fcff,transparent:true,opacity:.9})

export class SpellFx{
 private readonly frosts:Frost[]=[]
 private readonly flashes:Flash[]=[]
 private readonly streaks:Streak[]=[]
 private readonly coldLight=new T.PointLight(0x9fdcff,0,16,1.5)
 private readonly goldLight=new T.PointLight(0xffe7a0,0,10,1.6)
 private coldLeft=0
 private goldLeft=0
 private readonly warmFrost=new T.Group()
 constructor(private readonly scene:T.Scene){scene.add(this.coldLight,this.goldLight)}
 async warmIce(renderer:T.WebGLRenderer,camera:T.Camera){
  const [ring,disc,spikes,shards]=frostMaterials()
  this.warmFrost.add(new T.Mesh(ringGeometry,ring),new T.Mesh(discGeometry,disc),
   new T.InstancedMesh(spikeGeometry,spikes,1),new T.InstancedMesh(shardGeometry,shards,1),
   new T.Mesh(blockGeometry,iceBlockMaterial()),new T.LineSegments(blockEdges,iceEdgeMaterial()))
  await renderer.compileAsync(this.warmFrost,camera,this.scene)
 }
 iceAge(x:number,y:number,z:number){
  const group=new T.Group();group.position.set(x,y,z);this.scene.add(group)
  const [ringMat,discMat,spikeMat,shardMat]=frostMaterials()
  const ring=new T.Mesh(ringGeometry,ringMat);ring.position.y=.07
  const disc=new T.Mesh(discGeometry,discMat);disc.position.y=.05
  const spikeState:Spike[]=[]
  // Two jagged rings of spikes, leaning outward, plus a few scattered inside.
  for(let i=0;i<34;i++){
   const outer=i<22,a=(outer?i/22:Math.random())*Math.PI*2+(Math.random()-.5)*.2
   const d=outer?ice.radius*(.72+Math.random()*.25):ice.radius*(.25+Math.random()*.45)
   const tilt=.25+Math.random()*.4,lean=new T.Quaternion().setFromAxisAngle(new T.Vector3(-Math.sin(a),0,Math.cos(a)),-tilt)
   spikeState.push({x:Math.cos(a)*d,z:Math.sin(a)*d,lean,height:outer?.9+Math.random()*1.1:.5+Math.random()*.7,at:d/ice.radius*.22})
  }
  const spikes=new T.InstancedMesh(spikeGeometry,spikeMat,spikeState.length);spikes.frustumCulled=false
  const shards=new T.InstancedMesh(shardGeometry,shardMat,70);shards.frustumCulled=false;shards.visible=false
  group.add(disc,ring,spikes,shards)
  this.frosts.push({age:0,group,ring,disc,spikes,shards,spikeState,shardState:[],mats:[ringMat,discMat,spikeMat,shardMat]})
  this.coldLight.position.set(x,y+1.5,z);this.coldLeft=.6
 }
 // A blink from (fx,fz) to (tx,tz) at height y.
 blink(fx:number,fz:number,tx:number,tz:number,y:number){
  const dx=tx-fx,dz=tz-fz,length=Math.hypot(dx,dz)
  this.flash(fx,y,fz,1)
  if(length>.3){
   this.flash(tx,y,tz,.77)
   const mat=new T.ShaderMaterial({...glowBlend,uniforms:{strength:{value:.26}},
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float strength;varying vec2 p;
     void main(){
      float width=pow(max(0.,1.-abs(p.x-.5)*2.),3.);
      float tips=smoothstep(0.,.18,p.y)*smoothstep(0.,.28,1.-p.y);
      gl_FragColor=vec4(.97,.92,.73,width*tips*strength);
     }`})
   const mesh=new T.Mesh(trailGeometry,mat)
   mesh.position.set((fx+tx)/2,y+.58,(fz+tz)/2);mesh.rotation.y=Math.atan2(dx,dz)
   mesh.scale.set(.52,1,length)
   this.scene.add(mesh);this.streaks.push({age:0,mesh})
  }
  this.goldLight.position.set(fx,y+.9,fz);this.goldLeft=.28
 }
 private flash(x:number,y:number,z:number,size:number){
  const group=new T.Group();group.position.set(x,y+.68,z);group.scale.setScalar(size);this.scene.add(group)
  const halo=new T.Sprite(new T.SpriteMaterial({...glowBlend,map:burstTexture,color:0xffa715,opacity:.87}))
  const core=new T.Sprite(new T.SpriteMaterial({...glowBlend,map:burstTexture,color:0xffed76,opacity:1}))
  core.scale.setScalar(1.18);halo.scale.setScalar(2.5)
  const count=34,geometry=new T.BufferGeometry()
  const positions=new T.Float32BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.Float32BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  const sparkMat=new T.PointsMaterial({...glowBlend,map:sparkTexture,vertexColors:true,size:.145,sizeAttenuation:false})
  const pixelScale={value:1}
  sparkMat.onBeforeCompile=shader=>{
   shader.uniforms.emberViewport=pixelScale
   shader.vertexShader='uniform float emberViewport;\n'+shader.vertexShader.replace('gl_PointSize = size;',`
    float depth = isPerspectiveMatrix(projectionMatrix) ? max(1., -mvPosition.z) : 1.;
    gl_PointSize = clamp(size * emberViewport * projectionMatrix[1][1] * .5 / depth, 2., 20.);
   `)
  }
  const sparks=new T.Points(geometry,sparkMat)
  sparks.onBeforeRender=renderer=>{pixelScale.value=renderer.getCurrentViewport(viewport).w/renderer.getPixelRatio()}
  geometry.setAttribute('position',positions);geometry.setAttribute('color',colors)
  sparks.frustumCulled=false
  const embs=Array.from({length:count},(_,i)=>{
   const angle=Math.random()*Math.PI*2,speed=.7+Math.random()*2.5
   const x=Math.cos(angle)*Math.random()*.36,z=Math.sin(angle)*Math.random()*.36,y=(Math.random()-.5)*.59
   positions.setXYZ(i,x,y,z)
   colors.setXYZW(i,1,.62+Math.random()*.36,.12+Math.random()*.59,.79)
   return {x,y,z,vx:Math.cos(angle)*speed,vy:(Math.random()-.31)*2.15,vz:Math.sin(angle)*speed,life:.23+Math.random()*.43,phase:Math.random()*6}
  })
  group.add(halo,core,sparks)
  this.flashes.push({age:0,group,core,halo,sparks,embers:embs})
 }
 update(dt:number){
  this.coldLeft=Math.max(0,this.coldLeft-dt);this.coldLight.intensity=this.coldLeft>0?70*this.coldLeft:0
  this.goldLeft=Math.max(0,this.goldLeft-dt);this.goldLight.intensity=this.goldLeft>0?90*this.goldLeft:0
  for(let i=this.frosts.length-1;i>=0;i--){
   const f=this.frosts[i];f.age+=dt
   const t=f.age,[ringMat,discMat,spikeMat,shardMat]=f.mats as [T.MeshBasicMaterial,T.MeshBasicMaterial,T.MeshPhysicalMaterial,T.MeshBasicMaterial]
   // The frost wave: races out in a quarter second, then the frozen ground fades.
   const wave=Math.min(1,t/.24)
   f.ring.scale.setScalar(Math.max(.01,ice.radius*(1-(1-wave)**3)));ringMat.opacity=Math.max(0,.95*(1-t/.6))
   f.disc.scale.setScalar(Math.max(.01,ice.radius*wave));discMat.opacity=Math.max(0,.42*Math.min(1,(1.7-t)/.6))
   // Spikes shoot up as the wave passes them, hold while everyone is frozen, then shatter.
   const shatter=1.45
   f.spikes.visible=t<shatter
   if(t<shatter){
    f.spikeState.forEach((s,n)=>{
     const grow=Math.min(1,Math.max(0,(t-s.at)/.1)),h=s.height*(grow<1?grow*(1.15-.15*grow):1)
     matrix.compose(place.set(s.x,0,s.z),s.lean,scale.set(1,Math.max(.001,h),1));f.spikes.setMatrixAt(n,matrix)
    })
    f.spikes.instanceMatrix.needsUpdate=true
    spikeMat.opacity=.88
   }else if(!f.shards.visible){
    // Shatter into glittering shards that fly out and drop.
    f.shards.visible=true
    for(let n=0;n<70;n++){
     const s=f.spikeState[n%f.spikeState.length],a=Math.random()*Math.PI*2
     f.shardState.push({x:s.x,y:Math.random()*s.height,z:s.z,vx:Math.cos(a)*(1+Math.random()*2.5)+s.x*.3,vy:2+Math.random()*3,vz:Math.sin(a)*(1+Math.random()*2.5)+s.z*.3,spin:Math.random()*8})
    }
   }
   if(f.shards.visible){
    const life=t-shatter
    f.shardState.forEach((s,n)=>{
     s.vy-=14*dt;s.x+=s.vx*dt;s.y=Math.max(.05,s.y+s.vy*dt);s.z+=s.vz*dt
     euler.set(s.spin*life,s.spin*life*.7,0);quaternion.setFromEuler(euler)
     matrix.compose(place.set(s.x,s.y,s.z),quaternion,scale.setScalar(Math.max(.001,1-life/.8)));f.shards.setMatrixAt(n,matrix)
    })
    f.shards.instanceMatrix.needsUpdate=true;shardMat.opacity=Math.max(0,1-life/.8)
   }
   if(t>2.4){this.scene.remove(f.group);f.mats.forEach(m=>m.dispose());f.spikes.dispose();f.shards.dispose();this.frosts.splice(i,1)}
  }
  for(let i=this.flashes.length-1;i>=0;i--){
   const f=this.flashes[i];f.age+=dt
   const t=f.age
   f.core.scale.setScalar(1.18+.54*T.MathUtils.smoothstep(t,0,.14))
   f.core.material.opacity=Math.max(0,1-t/.26)**1.45
   f.halo.scale.setScalar(2.5+1.39*T.MathUtils.smoothstep(t,0,.29))
   f.halo.material.opacity=.84*Math.max(0,1-t/.42)**1.75
   const {position,color}=f.sparks.geometry.attributes,travel=(1-Math.exp(-3.8*t))/3.8
   f.embers.forEach((ember,n)=>{
    position.setXYZ(n,ember.x+ember.vx*travel,Math.max(-.59,ember.y+ember.vy*t-.92*t*t),ember.z+ember.vz*travel)
    const twinkle=.7+.3*Math.sin(t*32+ember.phase)
    color.setW(n,Math.max(0,1-t/ember.life)**.68*twinkle)
   })
   position.needsUpdate=color.needsUpdate=true
   if(t>.68){
    this.scene.remove(f.group)
    f.core.material.dispose();f.halo.material.dispose();f.sparks.material.dispose();f.sparks.geometry.dispose()
    this.flashes.splice(i,1)
   }
  }
  for(let i=this.streaks.length-1;i>=0;i--){
   const s=this.streaks[i];s.age+=dt
   s.mesh.material.uniforms.strength.value=.26*Math.max(0,1-s.age/.23)**1.6
   if(s.age>.23){this.scene.remove(s.mesh);s.mesh.material.dispose();this.streaks.splice(i,1)}
  }
 }
}

// Ice blocks round frozen ducks: frost-clear blue with bright edges, cracking away at the end.
type Block={group:T.Group;mat:T.MeshBasicMaterial;edges:T.LineBasicMaterial;seen:boolean}
export class IceBlocks{
 private readonly blocks=new Map<string,Block>()
 constructor(private readonly scene:T.Scene){}
 // left: seconds of freeze left (0: thawed).
 show(id:string,at:T.Vector3,left:number){
  let block=this.blocks.get(id)
  if(left<=0){if(block){block.seen=false};return}
  if(!block){
   const group=new T.Group()
   const mat=iceBlockMaterial(),edges=iceEdgeMaterial()
   group.add(new T.Mesh(blockGeometry,mat),new T.LineSegments(blockEdges,edges))
   this.scene.add(group);block={group,mat,edges,seen:true};this.blocks.set(id,block)
  }
  block.seen=true
  block.group.position.copy(at)
  const thaw=Math.min(1,left/.25)
  block.group.scale.set(1,.3+.7*Math.min(1,thaw*1.5),1)
  block.mat.opacity=.55*thaw;block.edges.opacity=.9*thaw
 }
 // Call once a frame after every show(): blocks nobody showed this frame melt away.
 sweep(){
  for(const [id,block] of this.blocks){
   if(block.seen){block.seen=false;continue}
   this.scene.remove(block.group);block.mat.dispose();block.edges.dispose();this.blocks.delete(id)
  }
 }
}
