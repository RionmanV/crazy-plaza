// 광장 북서쪽 돌빛 광산. Coordinates are shared by collisions, interaction and scenery.
import {landmarkPosition} from './map-layout.mjs'
export const mine={...landmarkPosition('mine'),r:4.2}
export const smith={x:mine.x-11,z:mine.z+2}
export const nearSmith=p=>Math.abs(p.y??0)<.8&&Math.hypot(p.x-smith.x,p.z-smith.z)<3.9
export const digTime=stars=>miningMs-200*Math.max(0,Math.min(3,stars|0))
export const dealer={x:mine.x+11,z:mine.z+2}
export const miningMs=3000
export const ores={
 coal:{name:'석탄',weight:600,price:1,color:0x384150},
 copper:{name:'구리',weight:250,price:3,color:0xef884e},
 silver:{name:'은',weight:100,price:5,color:0xd0dcf4},
 gold:{name:'금',weight:40,price:12,color:0xffc639},
 ruby:{name:'루비',weight:9,price:40,color:0xfb4161},
 diamond:{name:'다이아몬드',weight:1,price:170,color:0x57eeff}
}
export const oreIds=Object.keys(ores)
export function rollOre(random){
 let n=random*1000
 for(const id of oreIds)if((n-=ores[id].weight)<0)return id
 return 'coal'
}
export const oreValue=bag=>oreIds.reduce((sum,id)=>sum+(bag?.[id]??0)*ores[id].price,0)
export const veins=[mine,...[-1,1].map(side=>({x:mine.x+9*side,z:mine.z-6,r:2.65}))]
export const veinCapacity=30,veinRest=180000,mineLimit=2000
export const mineDay=ms=>new Date(ms+32400000).toISOString().slice(0,10)
export const dailyDigs=(state,ms)=>state?.day===mineDay(ms)?state.used:0
export const atRock=(p,rock=mine)=>Math.abs(p.y??0)<.75&&Math.hypot(p.x-rock.x,p.z-rock.z)<=rock.r+2.25
export const titles={'새내기':0,'산책러':0,'수다쟁이':0,'광부':30,'숙련 광부':300,'광산의 전설':2000}
export const canWear=(title,total)=>title===''||typeof title==='string'&&Object.hasOwn(titles,title)&&titles[title]<=(total??0)
export const ridge=Array.from({length:15},(_,i)=>{
 const angle=2.45+i*.258,r=3.7+1.2*Math.sin(i*2.1)
 return {x:mine.x+1+Math.cos(angle)*21,z:mine.z+3+Math.sin(angle)*19,r,top:r*(1.3+.5*Math.sin(i*3.55))}
})
