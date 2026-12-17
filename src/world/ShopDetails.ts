import * as T from 'three'
import {box,cylinder,oval,material,type See} from '../core/shapes'
import {hallCounter,hallWall,type Hall} from '../../server/shared/realty.mjs'
import type {Shop} from '../../server/shared/shops.mjs'

const ivory=0xfff2d9,gold=0xe8b960,ink=0x293643,oak=0xa66e49
const candy=[0xe25d80,0x47b0bf,0xf2b643,0x7f75c8,0x8aac67]
const cut=(color:number)=>material(color,'cut')

// Floor markings stay flat and share the room's cutaway and static mesh batches.
function disc(g:T.Group,x:number,y:number,z:number,r:number,color:number,see:See=false,n=48){
 const m=cylinder(g,material(color,see),x,y,z,r,r,.009,n)
 m.castShadow=false;m.userData.floor=true
 return m
}
function star(g:T.Group,x:number,y:number,z:number,r:number,color:number,see:See=false){
 const path=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,d=i%2?r*.45:r
  if(i)path.lineTo(d*Math.sin(a),d*Math.cos(a));else path.moveTo(0,r)
 }
 path.closePath()
 const m=new T.Mesh(new T.ShapeGeometry(path),material(color,see))
 m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.userData.floor=true;g.add(m)
}
function register(g:T.Group,x:number,y:number,z:number,see:See=false){
 const p=(c:number)=>material(c,see)
 box(g,p(ink),x,y+.047,z,.54,.094,.37)
 box(g,p(ink),x,y+.19,z-.055,.42,.27,.072).rotation.x=-.21
 box(g,p(0x94ded2),x,y+.19,z-.012,.36,.2,.014).rotation.x=-.21
 for(let i=0;i<4;i++)box(g,p(i===3?gold:ivory),x-.135+.09*i,y+.1,z+.12,.063,.019,.047)
}
function modelHome(g:T.Group,x:number,y:number,z:number,roof:number){
 box(g,0x9ebc78,x,y+.018,z,.79,.036,.55)
 box(g,ivory,x,y+.16,z,.52,.28,.36)
 for(const s of [-1,1]){
  box(g,roof,x+s*.15,y+.38,z,.38,.05,.47).rotation.z=-s*.52
  box(g,0x6a9fb1,x+s*.16,y+.185,z+.185,.092,.1,.014)
 }
 box(g,oak,x,y+.12,z+.19,.11,.18,.02)
}

export function shopFinish(g:T.Group,shop:Shop){
 const {counter:c}=shop,mart=shop.kind==='mart',accent=mart?0x177c75:0xc94978
 const till=new T.Group();till.position.set(-c.w+.41,.9,c.z);till.rotation.y=Math.PI;g.add(till)
 register(till,0,0,0,'cut')
 box(g,cut(accent),0,.42,c.z-c.d-.018,c.w*2-.16,.64,.04)
 for(let i=-6;i<=6;i++)box(g,cut(mart?0x389789:0xeb7899),i*(c.w-.22)/6,.42,c.z-c.d-.05,.06,.59,.024)
 box(g,cut(gold),0,.782,c.z-c.d-.048,c.w*2,.035,.045)
 const z=mart?-.85:-.72
 disc(g,0,.071,z,1.45,accent,'cut')
 disc(g,0,.081,z,1.36,ivory,'cut')
 disc(g,0,.091,z,1.31,mart?0x41aa9d:0xeb83a6,'cut')
 for(let i=0;i<18;i++)disc(g,Math.sin(i*Math.PI/9)*1.15,.1,z+Math.cos(i*Math.PI/9)*1.15,.033,ivory,'cut',8)
 if(mart){
  // Duck inlay and orange bill.
  disc(g,0,.105,z+.08,.69,ivory,'cut')
  for(const s of [-1,1])disc(g,s*.27,.114,z+.16,.072,ink,'cut',16)
  disc(g,0,.12,z-.15,.35,0xef9638,'cut').scale.z=.44
  return
 }
 star(g,0,.105,z,.94,ivory,'cut')
 star(g,0,.107,z,.7,gold,'cut')
 for(const [i,[x,v]] of (shop.machines??[]).entries()){
  const color=i?0x6554b7:0xcc4269
  disc(g,x,.074,v,.88,color,'cut');disc(g,x,.086,v,.75,ivory,'cut')
  box(g,cut(ink),x,.265,v-.547,.44,.24,.046)
  box(g,cut(0xffcf62),x,.14,v-.58,.52,.055,.16)
  const dial=cylinder(g,cut(gold),x,.7,v-.594,.135,.135,.08,20);dial.rotation.x=Math.PI/2
  box(g,cut(ivory),x,.7,v-.65,.21,.054,.045).rotation.z=.58
  cylinder(g,cut(color),x,1.052,v,.5,.54,.08,24)
  for(let j=0;j<5;j++)disc(g,x*(.52+.095*j),.075,-1.95+j*.31,.087,candy[(i+j)%5],'cut',10)
 }
}

export function hallFinish(g:T.Group,h:Hall){
 const {w,d,kind}=h,c=hallCounter(h),trim=new T.Color(h.trim).getHex()
 const magic=kind==='skills',fashion=kind==='apparel'
 const back=-d+hallWall
 if(magic){
  box(g,0x33295c,0,1.83,back+.024,w*2-.58,2.92,.046)
  for(let j=-5;j<=5;j++){
   const x=j*(w-.86)/5,length=.32+.24*((j+6)%3)
   box(g,gold,x,3.26-length/2,back+.06,.018,length,.024)
   box(g,j%2?gold:ivory,x,3.26-length,back+.07,.18,.18,.04).rotation.z=Math.PI/4
  }
 }else if(fashion){
  for(let i=0;i<5;i++){
   const x=w*.46+(i-2)*.46
   box(g,trim,x,2.42,back+.05,.42,1.06,.08)
   box(g,[0xefbc90,0xe5808f,0xa486b8,0x889ebb,0x7eb7ab][i],x,2.45,back+.1,.36,.88,.03)
   box(g,ivory,x,2.09,back+.12,.36,.14,.02)
  }
 }
 const front=c.z+c.d
 box(g,gold,0,.95,front+.011,c.w*2,.035,.025)
 box(g,ink,0,.09,front+.012,c.w*2-.08,.115,.027)
 for(const side of [-1,1]){
  for(let i=0;i<4;i++)box(g,magic?0x8b78ba:fashion?0xdb96a1:0xbb8e61,side*(.96+i*.19),.535,front+.018,.092,.68,.04)
  box(g,trim,side*(w-hallWall-.04),.19,0,.085,.26,2*d-.5)
  box(g,gold,side*(w-hallWall-.045),.334,0,.1,.029,2*d-.5)
  box(g,trim,side*(w/2+.65),.18,d-hallWall-.04,w-1.36,.23,.09)
  box(g,magic?0x9587bc:0xc4aa85,side*(w-1.32),.078,.06,.041,.012,2*d-1.5).castShadow=false
 }
 box(g,trim,0,.19,-d+hallWall+.035,2*w-.55,.26,.074)
 box(g,trim,0,.085,d-.75,2.48,.02,1.03).castShadow=false
 for(const s of [-1,1])box(g,gold,0,.101,d-.75+s*.38,2.24,.008,.03).castShadow=false
 if(!magic)register(g,1.15,c.top+.06,c.z)
 const z=.39
 if(magic){
  const base=0x30264f
  for(const [i,r] of [1.93,1.87,1.78,1.72,1.36,1.33].entries())disc(g,0,.08+i*.01,z,r,[base,gold,base,0x52417b,gold,base][i])
  for(let k=0;k<12;k++){
   const a=k*Math.PI/6
   star(g,Math.sin(a)*1.55,.14,z+Math.cos(a)*1.55,k%3?.115:.18,k%3?ivory:gold)
  }
  star(g,0,.143,z,1.24,gold);star(g,0,.146,z,.98,base);star(g,0,.15,z,.43,0xa2dbe1)
  for(let i=0;i<3;i++)box(g,[0x8f4051,0x428a89,0xb8703e][i],0,1.17+i*.109,c.z,.67,.106,.46).rotation.y=i*.16-.15
 }else if(fashion){
  for(const [i,r] of [1.82,1.74,1.66,1.62].entries())disc(g,0,.08+i*.01,z,r,[trim,ivory,trim,0xe8aab3][i])
  for(let k=0;k<28;k++){
   const a=k*Math.PI/14
   box(g,ivory,Math.sin(a)*1.48,.12,z+Math.cos(a)*1.48,.17,.01,.028).rotation.y=a
  }
  for(const s of [-1,1])oval(g,trim,s*.38,.128,z,.46,.018,.32).castShadow=false
  disc(g,0,.152,z,.22,ivory)
  for(let j=0;j<3;j++)box(g,[0xf4c56d,0x6995b4,0xffe0cd][j],-1,1.17+j*.11,c.z,.69,.108,.46)
 }else{
  modelHome(g,-1,1.11,c.z,0xbb5941)
  // A map table motif, with an avenue and a pair of planted courtyards.
  for(const [i,color] of [0x6d503b,0xe3c18a,0x6a9386].entries())box(g,color,0,.08+i*.01,z,4.1-i*.19,.009,3-i*.19).castShadow=false
  for(const s of [-1,1]){
   box(g,ivory,s*1.68,.11,z,.035,.01,2.185).castShadow=false
   box(g,ivory,0,.11,z+s*1.11,3.395,.01,.035).castShadow=false
   for(let i=0;i<3;i++)box(g,i===1?0xf6dba7:ivory,s*(.51+i*.38),.115,z,.27,.012,.5+i*.2).castShadow=false
  }
  for(let i=0;i<3;i++)box(g,i===2?ivory:0x495965,.03,1.124+i*.017,c.z,.54,.016,.41).rotation.y=.18*i
 }
}
