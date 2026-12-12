import * as T from 'three'

export class StealthFx {
 private readonly size=new T.Vector2()
 private frame?:T.FramebufferTexture
 private copied=false
 private readonly material=new T.ShaderMaterial({
  transparent:true,
  blending:T.NoBlending,
  toneMapped:false,
  uniforms:{background:{value:null},size:{value:this.size},time:{value:0},pixelRatio:{value:1}},
  vertexShader:`
   varying vec3 viewNormal;
   varying vec3 viewPosition;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.0);
    viewNormal=normalize(normalMatrix*normal);
    viewPosition=view.xyz;
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   uniform sampler2D background;
   uniform vec2 size;
   uniform float time;
   uniform float pixelRatio;
   varying vec3 viewNormal;
   varying vec3 viewPosition;
   void main(){
    vec3 n=normalize(viewNormal);
    vec3 eye=isOrthographic?vec3(0.0,0.0,1.0):normalize(-viewPosition);
    float rim=pow(1.0-abs(dot(n,eye)),3.0);
    vec2 pixel=gl_FragCoord.xy;
    float ripple=sin(viewPosition.y*15.0+time*5.0)*0.8;
    vec2 offset=(n.xy*(0.6+rim*1.5)+vec2(ripple,0.0))*pixelRatio;
    vec3 color=texture2D(background,(pixel+offset)/size).rgb;
    gl_FragColor=vec4(mix(color,vec3(0.74,0.90,0.93),rim*0.11),1.0);
   }`,
 })

 private readonly capture=(renderer:T.WebGLRenderer)=>{
  if(this.copied)return
  renderer.getDrawingBufferSize(this.size)
  if(!this.frame||this.frame.image.width!==this.size.x||this.frame.image.height!==this.size.y){
   this.frame?.dispose()
   this.frame=new T.FramebufferTexture(this.size.x,this.size.y)
   this.frame.minFilter=this.frame.magFilter=T.LinearFilter
   this.material.uniforms.background.value=this.frame
  }
  renderer.copyFramebufferToTexture(this.frame)
  this.copied=true
 }

 render(renderer:T.WebGLRenderer,roots:readonly T.Object3D[],now:number,draw:()=>void){
  if(!roots.length){draw();return}
  this.copied=false
  this.material.uniforms.time.value=(now%100000)/1000
  this.material.uniforms.pixelRatio.value=renderer.getPixelRatio()
  const restore:(()=>void)[]=[]
  // Sample the already drawn scene once, after opaque objects, with the depth buffer still intact.
  try{
   for(const root of roots)root.traverseVisible(object=>{
    if(!(object instanceof T.Mesh))return
    const {material,renderOrder,castShadow,onBeforeRender,visible}=object
    restore.push(()=>Object.assign(object,{material,renderOrder,castShadow,onBeforeRender,visible}))
    // Discard fading particles and glows so they don't look like solid patches on the silhouette.
    if(Array.isArray(material)||material.transparent){object.visible=false;return}
    object.material=this.material
    object.renderOrder=1500
    object.castShadow=false
    object.onBeforeRender=this.capture
   })
   draw()
  }finally{for(const reset of restore)reset()}
 }
}
