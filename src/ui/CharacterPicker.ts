import type {Apparel} from '../../server/shared/apparel.mjs'
import {createWearMounts,setWearMeshes} from '../character/ApparelModel'
import * as T from 'three'
import { buildAvatar } from '../character/AvatarModel'
import { characters, normalizeAppearance, type Animal, type Appearance } from '../../server/shared/characters.mjs'

const storageKey='crazy-plaza-appearance'
export function savedAppearance():Appearance{
 try{return normalizeAppearance(JSON.parse(localStorage.getItem(storageKey) ?? 'null'))}
 catch{return normalizeAppearance(null)}
}
export function saveAppearance(appearance:Appearance){
 try{localStorage.setItem(storageKey,JSON.stringify(appearance))}catch{}
}

export function mountCharacterPicker(
 panel:HTMLElement,
 initial:Appearance,
 onConfirm:(appearance:Appearance)=>void,
 onBack:()=>void,
 clothing?:Apparel,
){
 let choice={...initial}
 const picker=document.createElement('div')
 picker.className='character-picker'
 const stage=document.createElement('div')
 stage.className='character-stage'
 const canvas=document.createElement('canvas')
 canvas.width=540;canvas.height=300;canvas.setAttribute('aria-hidden','true')
 const fallback=document.createElement('span')
 fallback.className='character-fallback';fallback.setAttribute('aria-hidden','true')
 const title=document.createElement('h2')
 const animals=document.createElement('div')
 animals.className='animal-options'
 animals.setAttribute('role','group');animals.setAttribute('aria-label','동물 선택')
 const colors=document.createElement('div')
 colors.className='color-options'
 colors.setAttribute('role','group');colors.setAttribute('aria-label','색상 선택')
 const actions=document.createElement('div')
 actions.className='character-actions'
 const back=document.createElement('button');back.textContent='돌아가기';back.onclick=onBack
 const confirm=document.createElement('button');confirm.className='primary';confirm.textContent='캐릭터 선택'
 confirm.onclick=()=>onConfirm(choice)
 stage.append(canvas,fallback,title,colors);actions.append(back,confirm)
 picker.append(stage,animals,actions);panel.append(picker)

 const preview=createPreview(canvas,clothing)
 fallback.hidden=!!preview
 const animalButtons=new Map<Animal,HTMLButtonElement>()
 for(const key of Object.keys(characters) as Animal[]){
  const animal=characters[key]
  const button=document.createElement('button')
  button.type='button';button.textContent=animal.icon+' '+animal.name
  button.onclick=()=>{if(choice.animal!==key){choice={animal:key,color:0};renderColors();update()}}
  animalButtons.set(key,button);animals.append(button)
 }
 function renderColors(){
  colors.replaceChildren()
  const palette=characters[choice.animal].colors
  colors.hidden=palette.length<=1
  if(colors.hidden)return
  palette.forEach((color,index)=>{
   const button=document.createElement('button')
   button.type='button'
   button.setAttribute('aria-label',`색상 ${index+1}`)
   button.style.setProperty('--swatch','#'+color.fur.toString(16).padStart(6,'0'))
   button.onclick=()=>{choice={...choice,color:index};update()}
   colors.append(button)
  })
 }
 function update(){
  const animal=characters[choice.animal]
  fallback.textContent=animal.icon
  title.textContent=animal.name
  for(const [key,button] of animalButtons)button.setAttribute('aria-pressed',String(key===choice.animal))
  Array.from(colors.children).forEach((button,index)=>button.setAttribute('aria-pressed',String(choice.color===index)))
  preview?.show(choice)
 }
 renderColors();update()
 return ()=>preview?.dispose()
}

export function createPreview(canvas:HTMLCanvasElement,clothing?:Apparel,fitting=false){
 let renderer:T.WebGLRenderer
 try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})}
 catch{return undefined}
 renderer.setSize(fitting?480:540,fitting?600:300,false)
 const scene=new T.Scene()
 scene.add(new T.HemisphereLight(0xfff2df,0xcec1b5,2.3))
 const key=new T.DirectionalLight(0xffe5cb,2.1)
 key.position.set(-3,6,5);scene.add(key)
 const fill=new T.DirectionalLight(0xd6f2ff,1.25)
 fill.position.set(4,3,-4);scene.add(fill)
 const footlight=new T.Mesh(new T.CircleGeometry(.74,48),new T.MeshBasicMaterial({color:0x9a8066,transparent:true,opacity:.21,depthWrite:false}))
 footlight.rotation.x=-Math.PI/2;footlight.scale.set(1,.72,1);scene.add(footlight)
 const camera=fitting?new T.OrthographicCamera(-1.18,1.18,1.475,-1.475,.1,30):new T.OrthographicCamera(-2.15,2.15,1.195,-1.195,.1,30)
 camera.position.set(fitting?0:2.65,2.08,6);camera.lookAt(0,fitting?1.23:1.04,0)
 const body=new T.Group();scene.add(body)
 const wear=createWearMounts()
 return {
  rotate(angle:number){body.rotation.y=angle;renderer.render(scene,camera)},
  show(appearance:Appearance,outfit=clothing){
   body.clear()
   buildAvatar(body,new T.Group(),[new T.Group(),new T.Group()],appearance,wear)
   setWearMeshes(wear,outfit)
   renderer.render(scene,camera)
  },
  dispose(){footlight.geometry.dispose();footlight.material.dispose();renderer.dispose();renderer.forceContextLoss()},
 }
}
