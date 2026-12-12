// A cabin holds at the landing while the doorway is occupied and serves calls in order.
// With a floor waiting it does not hold for ever: after blockWait it moves whoever stands in the
// doorway out of it (clearDoorway) and closes, so one duck idling at the door cannot stop the lift.
export function createElevator({levels,initialFloor,travelTime,doorwayOccupied,hasPassengers,setDoor,clearDoorway=()=>{}}){
 const cabin={floor:initialFloor,target:null,phase:'idle',until:0,queue:[]}
 const doorTime=650,holdTime=3800,blockWait=4000
 let duration=0,blockedSince=null
 function open(time){cabin.phase='opening';cabin.until=time+doorTime}
 function height(time){
  const start=levels[cabin.floor]
  if(cabin.phase!=='moving')return start
  const t=Math.max(0,Math.min(1,1-(cabin.until-time)/duration))
  return start+(levels[cabin.target]-start)*t*t*(3-2*t)
 }
 return {
  cabin,height,
  request(floor,time,inside=false){
   if(!Number.isInteger(floor)||levels[floor]===undefined)return
   if(floor===cabin.floor&&cabin.phase!=='moving'){
    if(cabin.phase==='idle')open(time)
    else if(cabin.phase==='closing'){
     const elapsed=Math.max(0,doorTime-(cabin.until-time))
     cabin.phase='opening';cabin.until=time+elapsed
    }else if(cabin.phase==='open')cabin.until=time+holdTime
    return
   }
   if(cabin.target!==floor&&!cabin.queue.includes(floor))cabin.queue.push(floor)
   if(inside&&cabin.phase==='open')cabin.until=Math.min(cabin.until,time+500)
  },
  step(time){
   if(time<cabin.until)return
   switch(cabin.phase){
    case 'open':
     if(doorwayOccupied(cabin.floor)){
      blockedSince??=time
      if(!cabin.queue.length||time-blockedSince<blockWait){cabin.until=time+400;return}
      clearDoorway(cabin.floor)
     }
     blockedSince=null
     if(!cabin.queue.length&&hasPassengers())return
     setDoor(cabin.floor,false);cabin.phase='closing';cabin.until=time+doorTime;return
    case 'closing': cabin.phase='idle';break
    case 'moving': cabin.floor=cabin.target;cabin.target=null;open(time);return
    case 'opening': setDoor(cabin.floor,true);cabin.phase='open';cabin.until=time+holdTime;return
   }
   if(!cabin.queue.length)return
   cabin.target=cabin.queue.shift();duration=travelTime(cabin.floor,cabin.target)
   cabin.phase='moving';cabin.until=time+duration
  },
  view(time){
   const left=Math.max(0,cabin.until-time),phase=cabin.phase
   const opening=phase==='open'?1:phase==='opening'?1-left/doorTime:phase==='closing'?left/doorTime:0
   return {floor:cabin.floor,target:cabin.target,phase,y:height(time),opening:Math.max(0,Math.min(1,opening)),queue:[...cabin.queue]}
  },
 }
}
