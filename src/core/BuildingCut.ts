import * as T from 'three'

export const sillHeight=.7,suiteSill=1.15
export const cutKey='cut4'
export const cut={
 a:{value:0},progress:{value:0},floorA:{value:0},ceiling:{value:0},
 player:{value:new T.Vector3()},dir:{value:new T.Vector2(0,1)},
 // Merged city geometry has its building id on each vertex.
 outside:{value:Array.from({length:8},()=>new T.Vector2())}
}
export type Section={
 // floor, ceiling, exterior cut amount, interior cut amount
 sill:{value:number}
 levels:{value:T.Vector4}
 bounds:{value:T.Vector4}
 rotation:{value:T.Vector2}
}

// Both batched buildings and animated scene graphs use the same section test.
// A floor, a stair tread or a furnishing is never a camera-facing wall.
export function sectionShader(m:T.Material,section?:Section,wall=false){
 const before=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey()
 // The largest exterior wall is .32 × 1.5 m thick. Clip past its inside face.
 // Preserve deliberate double-sided planes. Only opaque shells need an
 // artificial inside face where a cut removes the top of a solid.
 const shell=m.side===T.FrontSide&&!m.transparent
 if(shell){m.side=T.DoubleSide;m.shadowSide=T.BackSide}
 m.customProgramCacheKey=()=>section?key+'|section'+Number(wall)+Number(shell):cutKey
 m.onBeforeCompile=(shader,renderer)=>{
  before(shader,renderer)
  Object.assign(shader.uniforms,{cutPlayer:cut.player,cutDir:cut.dir})
  if(section)Object.assign(shader.uniforms,{sectionSill:section.sill,sectionLevels:section.levels,sectionBounds:section.bounds,sectionRotation:section.rotation})
  else Object.assign(shader.uniforms,{cutA:cut.a,cutProgress:cut.progress,cutFloor:cut.floorA,cutCeiling:cut.ceiling,cutOutside:cut.outside})
  shader.vertexShader=`varying vec3 sectionAt;
   ${section?'':'attribute vec2 cutInfo; varying vec3 vCut; uniform float cutA; uniform vec2 cutOutside[8];'}
   `+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vec4 localPoint=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    localPoint=instanceMatrix*localPoint;
   #endif
   sectionAt=(modelMatrix*localPoint).xyz;
   // In the orthographic view, recess the back of a sliced box slightly
   // behind the adjoining front face. Do not move its clipping boundary.
   ${shell?'if(isOrthographic && (normalMatrix*normal).z<0.)gl_Position.z+=.000012*gl_Position.w;':''}
   ${section?'':`
    vCut=vec3(0.,cutInfo.y,0.);
    if(cutInfo.x>.5){
     if(abs(cutInfo.x-cutA)<.5)vCut.x=1.;
     else for(int i=0;i<8;i++){
      if(abs(cutInfo.x-cutOutside[i].x)<.5){vCut.z=cutOutside[i].y;break;}
     }
    }`}`)
  shader.fragmentShader=`varying vec3 sectionAt;
   uniform vec3 cutPlayer;
   uniform vec2 cutDir;
   ${section?'uniform float sectionSill; uniform vec4 sectionLevels,sectionBounds; uniform vec2 sectionRotation;':
    'varying vec3 vCut; uniform float cutProgress,cutFloor,cutCeiling;'}
   `+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    ${section?`
     vec4 levels=sectionLevels;
     vec2 rel=sectionAt.xz-sectionBounds.xy;
     vec2 p=vec2(dot(rel,vec2(sectionRotation.x,-sectionRotation.y)),dot(rel,sectionRotation.yx));
     vec2 edge=sectionBounds.zw-abs(p);
     bool isWall=${wall?'true':'min(edge.x,edge.y)<.52'};`:`
     vec4 levels=vec4(cutFloor,cutCeiling,vCut.z,vCut.x*cutProgress);
     bool isWall=vCut.y<.5;`}
    // Perspective views always render intact buildings, including mirrors.
    if(!isOrthographic)levels=vec4(0.);
    ${shell?'if(!gl_FrontFacing&&(!isWall||max(levels.z,levels.w)<=0.||sectionAt.y<=levels.x+.04))discard;':''}
    float sill=${section?'sectionSill':sillHeight};
    if(levels.z>0.){
     if(sectionAt.y>mix(3.8,sill,levels.z))discard;
    }else if(levels.w>0.){
     if(sectionAt.y>levels.y)discard;
     float sideDistance=dot(sectionAt.xz-cutPlayer.xz,cutDir);
     if(isWall&&sideDistance>.06&&sectionAt.y>mix(levels.y,levels.x+sill,levels.w))discard;
    }`)
   .replace('#include <dithering_fragment>',`#include <dithering_fragment>
    if(levels.z>0.)gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.29,.30,.295),.8*levels.z);
    else if(levels.w>0.&&!gl_FrontFacing)gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.28,.235,.19),.78);`)
 }
}
export function cutaway<M extends T.Material>(m:M):M{
 sectionShader(m)
 return m
}
