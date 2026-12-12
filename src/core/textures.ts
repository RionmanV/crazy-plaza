import * as T from 'three'
import {random} from '../../server/shared/random.mjs'

// Surface textures painted on canvases at start-up (no image files): paving, asphalt, dirt,
// stone and building facades. Each one tiles; `size` is how many world units one tile covers,
// and the geometry's uv is set in world units divided by that size (see shapes.textured).
export type Surface='asphalt'|'sidewalk'|'pavers'|'brick'|'dirt'|'stone'|'concrete'|'lawn'|'wood'|'tile'|
 'glass'|'office'|'brickFacade'|'whiteFins'|'tealGlass'|'sandstone'|'shopfront'|'towerGlass'|
 // Plain wall finishes (no windows painted on: city buildings get real window frames, see Buildings.ts).
 'stucco'|'panel'|'curtain'|'ashlar'|'facadeBrick'
export const tileSize:Record<Surface,[number,number]>={
 asphalt:[8,8],sidewalk:[3,3],pavers:[2.4,2.4],brick:[2,2],dirt:[6,6],stone:[3,3],concrete:[4,4],lawn:[6,6],wood:[2,2],tile:[2.4,2.4],
 // Facades: two bays by two storeys.
 glass:[6,7.2],office:[6,7.2],brickFacade:[6,7.2],whiteFins:[6,7.2],tealGlass:[6,7.2],sandstone:[6,7.2],
 shopfront:[6,4],towerGlass:[5.4,3.6],
 stucco:[3,3],panel:[3.6,3.6],curtain:[3,3.6],ashlar:[2.4,1.8],facadeBrick:[1.6,1.6]
}
const cache=new Map<Surface,T.CanvasTexture>()
type Paint=(g:CanvasRenderingContext2D,s:number,r:()=>number)=>void
const hex=(n:number)=>'#'+n.toString(16).padStart(6,'0')
// Speckle a canvas with light and dark dots: grit for asphalt, concrete, dirt.
function grit(g:CanvasRenderingContext2D,s:number,r:()=>number,count:number,colors:string[],size=1.6){
 for(let i=0;i<count;i++){g.fillStyle=colors[i%colors.length];g.globalAlpha=.25+r()*.5;g.fillRect(r()*s,r()*s,size*(.5+r()),size*(.5+r()))}
 g.globalAlpha=1
}
function windows(g:CanvasRenderingContext2D,s:number,r:()=>number,wall:string,frame:string,glass:string[],lit:string,
 cols:number,rows:number,w:number,h:number){
 g.fillStyle=wall;g.fillRect(0,0,s,s)
 const cw=s/cols,rh=s/rows
 for(let c=0;c<cols;c++)for(let k=0;k<rows;k++){
  const x=c*cw+(cw-cw*w)/2,y=k*rh+(rh-rh*h)/2+rh*.08
  g.fillStyle=frame;g.fillRect(x-2,y-2,cw*w+4,rh*h+4)
  g.fillStyle=r()<.16?lit:glass[Math.floor(r()*glass.length)];g.fillRect(x,y,cw*w,rh*h)
  // A soft reflection across the upper corner of each pane.
  g.fillStyle='rgba(255,255,255,.16)';g.beginPath();g.moveTo(x,y);g.lineTo(x+cw*w*.55,y);g.lineTo(x,y+rh*h*.5);g.fill()
 }
}
const painters:Record<Surface,Paint>={
 // Smooth render: a pale even colour with a faint trowelled mottle (tinted per building).
 stucco:(g,s,r)=>{g.fillStyle='#f3efe7';g.fillRect(0,0,s,s)
  for(let i=0;i<70;i++){g.fillStyle=r()<.5?'rgba(255,255,255,.18)':'rgba(170,160,140,.08)';g.beginPath();g.ellipse(r()*s,r()*s,10+r()*30,6+r()*16,r()*3,0,7);g.fill()}
  grit(g,s,r,500,['#e2ddd2','#fbf9f4'],1.2)},
 // Large precast panels with dark joints.
 panel:(g,s,r)=>{g.fillStyle='#d4d2cc';g.fillRect(0,0,s,s);grit(g,s,r,700,['#c9c6bf','#dedcd6'],1.3)
  g.fillStyle='rgba(70,72,76,.55)';g.fillRect(0,0,s,3);g.fillRect(0,0,3,s);g.fillRect(0,s/2-1,s,2)
  g.fillStyle='rgba(255,255,255,.25)';g.fillRect(0,3,s,2);g.fillRect(3,0,2,s)},
 // Glass curtain wall: sky reflections streaking down the panes (the mullions are real geometry).
 curtain:(g,s,r)=>{const grad=g.createLinearGradient(0,0,s*.3,s);grad.addColorStop(0,'#a9cbdb');grad.addColorStop(.55,'#7fa6bb');grad.addColorStop(1,'#5f8396')
  g.fillStyle=grad;g.fillRect(0,0,s,s)
  for(let i=0;i<5;i++){g.fillStyle=`rgba(255,255,255,${.05+r()*.12})`;const x=r()*s;g.beginPath();g.moveTo(x,0);g.lineTo(x+20+r()*40,0);g.lineTo(x-30+r()*20,s);g.lineTo(x-50,s);g.fill()}},
 // Cut stone in courses.
 ashlar:(g,s,r)=>{g.fillStyle='#bfb29a';g.fillRect(0,0,s,s);const rows=4,h=s/rows
  for(let k=0;k<rows;k++)for(let c=-1;c<3;c++){const w=s/2,x=c*w+(k%2?w/2:0)
   g.fillStyle=['#e7dcc6','#e0d3bb','#ece2cf','#dccfb6'][Math.floor(r()*4)];g.fillRect(x+2,k*h+2,w-4,h-4)}
  grit(g,s,r,600,['#d2c6ae','#f3ead9'],1.2)},
 // Facing brick (small, even bricks with pale mortar).
 facadeBrick:(g,s,r)=>{g.fillStyle='#d9cbb8';g.fillRect(0,0,s,s);const rows=8,bw=s/3,bh=s/rows
  for(let k=0;k<rows;k++)for(let c=-1;c<4;c++){const x=c*bw+(k%2?bw/2:0);g.fillStyle=['#b4614a','#a95a44','#bd6a51','#9e543f','#b86a4f'][Math.floor(r()*5)];g.fillRect(x+2,k*bh+2,bw-4,bh-4)}},
 asphalt:(g,s,r)=>{g.fillStyle='#5d6266';g.fillRect(0,0,s,s);grit(g,s,r,2600,['#6c7176','#50555a','#73787c','#474b4f'],1.4)
  g.strokeStyle='rgba(40,42,45,.35)';g.lineWidth=1.2;for(let i=0;i<3;i++){g.beginPath();let x=r()*s,y=r()*s;g.moveTo(x,y);for(let k=0;k<6;k++){x+=(r()-.5)*40;y+=(r()-.5)*40;g.lineTo(x,y)}g.stroke()}},
 sidewalk:(g,s,r)=>{g.fillStyle='#c9c5bb';g.fillRect(0,0,s,s);grit(g,s,r,900,['#d6d2c9','#b9b5ab'],1.2)
  g.strokeStyle='#a9a59c';g.lineWidth=3;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*s/4,0);g.lineTo(i*s/4,s);g.stroke();g.beginPath();g.moveTo(0,i*s/4);g.lineTo(s,i*s/4);g.stroke()}},
 pavers:(g,s,r)=>{g.fillStyle='#b59b78';g.fillRect(0,0,s,s)
  // Running-bond bricks in warm sand colours, with mortar lines.
  const rows=8,bw=s/4,bh=s/rows
  for(let k=0;k<rows;k++)for(let c=-1;c<5;c++){const x=c*bw+(k%2?bw/2:0),y=k*bh
   g.fillStyle=['#e3cfa8','#dcc49b','#e8d6b3','#d6bd94','#e0c9a0'][Math.floor(r()*5)];g.fillRect(x+1.5,y+1.5,bw-3,bh-3)}
  grit(g,s,r,500,['#c8b089','#f0dfbe'],1.2)},
 brick:(g,s,r)=>{g.fillStyle='#8f5a45';g.fillRect(0,0,s,s);const rows=10,bw=s/5,bh=s/rows
  for(let k=0;k<rows;k++)for(let c=-1;c<6;c++){const x=c*bw+(k%2?bw/2:0);g.fillStyle=['#b8694f','#a95f48','#c27458','#9f5642'][Math.floor(r()*4)];g.fillRect(x+1.5,k*bh+1.5,bw-3,bh-3)}},
 dirt:(g,s,r)=>{g.fillStyle='#a3845a';g.fillRect(0,0,s,s);grit(g,s,r,3000,['#8d6f4a','#b8986b','#7d6243','#c2a578'],2.2)
  for(let i=0;i<40;i++){g.fillStyle=['#c9bca5','#9b9487','#d8cdb6'][i%3];g.beginPath();g.ellipse(r()*s,r()*s,1.5+r()*3,1+r()*2,r()*3,0,7);g.fill()}},
 stone:(g,s,r)=>{g.fillStyle='#8d8b7d';g.fillRect(0,0,s,s);const n=4,c=s/n
  for(let i=0;i<n;i++)for(let k=0;k<n;k++){g.fillStyle=['#b4ae98','#a8a28b','#bdb8a3','#9f9a85'][Math.floor(r()*4)];g.fillRect(i*c+2,k*c+2,c-4,c-4)
   if(r()<.35){g.fillStyle='rgba(98,128,72,.45)';g.beginPath();g.ellipse(i*c+r()*c,k*c+r()*c,6+r()*10,4+r()*6,r()*3,0,7);g.fill()}}
  grit(g,s,r,800,['#7e7a6b','#c8c3ae'],1.5)},
 concrete:(g,s,r)=>{g.fillStyle='#b8b4ab';g.fillRect(0,0,s,s);grit(g,s,r,1400,['#c4c0b7','#a8a49b','#bdb9b0'],1.4)
  g.strokeStyle='rgba(120,116,108,.6)';g.lineWidth=2;g.strokeRect(1,1,s-2,s-2)},
 lawn:(g,s,r)=>{g.fillStyle='#86ad5e';g.fillRect(0,0,s,s);for(let i=0;i<2200;i++){g.fillStyle=['#7aa254','#93b968','#6f9a4c','#9cc070'][i%4];g.fillRect(r()*s,r()*s,1.2,3+r()*3)}},
 wood:(g,s,r)=>{g.fillStyle='#a8774f';g.fillRect(0,0,s,s);const n=6,h=s/n
  for(let k=0;k<n;k++){g.fillStyle=['#b98658','#a87550','#c08f60','#9e6c47'][k%4];g.fillRect(0,k*h+1,s,h-2);g.strokeStyle='rgba(80,50,30,.3)';g.beginPath();g.moveTo(0,k*h+h*r());g.lineTo(s,k*h+h*r());g.stroke()}},
 tile:(g,s,r)=>{g.fillStyle='#bdb6a8';g.fillRect(0,0,s,s);const n=4,c=s/n
  for(let i=0;i<n;i++)for(let k=0;k<n;k++){g.fillStyle=(i+k)%2?'#e6e0d3':'#d9d1c1';g.fillRect(i*c+1.5,k*c+1.5,c-3,c-3)}},
 glass:(g,s,r)=>windows(g,s,r,'#7f95a3','#5d6f7a',['#9cc3d6','#86b2c9','#a9cddd','#7aa6bf'],'#ffe2a0',4,4,.86,.78),
 office:(g,s,r)=>windows(g,s,r,'#d7cbb4','#9c917e',['#7f9fb0','#8aa9b8','#6f8fa1'],'#ffe2a0',4,4,.62,.55),
 brickFacade:(g,s,r)=>{painters.brick(g,s,r);const cw=s/4,rh=s/4
  for(let c=0;c<4;c++)for(let k=0;k<4;k++){const x=c*cw+cw*.24,y=k*rh+rh*.2
   g.fillStyle='#e9dfcf';g.fillRect(x-4,y-4,cw*.52+8,rh*.58+8);g.fillStyle=r()<.18?'#ffdf9c':'#6f8896';g.fillRect(x,y,cw*.52,rh*.58)
   g.fillStyle='#e9dfcf';g.fillRect(x+cw*.26-1.5,y,3,rh*.58)}},
 whiteFins:(g,s,r)=>{windows(g,s,r,'#eceae4','#cfcbc2',['#90b4c6','#a2c3d2','#83a9bd'],'#ffe5a8',4,4,.8,.7)
  g.fillStyle='#f6f5f1';for(let c=0;c<=8;c++)g.fillRect(c*s/8-3,0,6,s)},
 tealGlass:(g,s,r)=>{windows(g,s,r,'#3f6f73','#2f5558',['#5fa3a3','#6fb5b1','#4e9393','#7cc2bc'],'#ffe9b0',3,4,.92,.82)},
 sandstone:(g,s,r)=>{windows(g,s,r,'#e2c497','#b69567',['#6d8a96','#7b98a2'],'#ffd994',3,4,.5,.6)
  g.fillStyle='rgba(150,110,70,.35)';for(let k=1;k<4;k++)g.fillRect(0,k*s/4-2,s,4)},
 shopfront:(g,s,r)=>{g.fillStyle='#3e4448';g.fillRect(0,0,s,s);const n=3,c=s/n
  for(let i=0;i<n;i++){g.fillStyle='#bfd9e2';g.fillRect(i*c+6,s*.18,c-12,s*.74);g.fillStyle='rgba(255,236,190,.55)';g.fillRect(i*c+6,s*.6,c-12,s*.32)
   g.fillStyle='#2f3437';g.fillRect(i*c+c/2-2,s*.18,4,s*.74)}
  g.fillStyle='#262a2d';g.fillRect(0,0,s,s*.14)},
 towerGlass:(g,s,r)=>{g.fillStyle='#8ea9b5';g.fillRect(0,0,s,s);const n=3,c=s/n
  for(let i=0;i<n;i++){g.fillStyle=r()<.2?'#ffe6ad':['#a8cfe0','#98c2d6','#b3d6e4'][i%3];g.fillRect(i*c+3,s*.12,c-6,s*.7)
   g.fillStyle='rgba(255,255,255,.18)';g.beginPath();g.moveTo(i*c+3,s*.12);g.lineTo(i*c+c*.6,s*.12);g.lineTo(i*c+3,s*.5);g.fill()}
  g.fillStyle='#e8e6df';g.fillRect(0,s*.86,s,s*.14);g.fillStyle='#d2cfc6';g.fillRect(0,0,s,s*.06)}
}
export function texture(kind:Surface){
 let tex=cache.get(kind)
 if(!tex){
  const canvas=document.createElement('canvas'),s=256;canvas.width=canvas.height=s
  painters[kind](canvas.getContext('2d')!,s,random(kind.length*977+kind.charCodeAt(0)))
  tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  cache.set(kind,tex)
 }
 return tex
}
// A sign: text on a coloured board (one texture per sign).
export function sign(text:string,background='#2f4a57',color='#fff6dc',width=512,height=128){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
 const g=canvas.getContext('2d')!
 g.fillStyle=background;g.fillRect(0,0,width,height)
 g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=6;g.strokeRect(8,8,width-16,height-16)
 g.fillStyle=color;g.textAlign='center';g.textBaseline='middle'
 g.font=`bold ${Math.round(height*.52)}px "Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif`
 g.fillText(text,width/2,height/2+2,width-40)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return new T.MeshStandardMaterial({map:tex,roughness:.7})
}
export {hex}
