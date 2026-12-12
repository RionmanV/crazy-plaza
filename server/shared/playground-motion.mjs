const tau=Math.PI*2
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
const approach=(value,target,step)=>value+clamp(target-value,-step,step)
const tiltLimit=.32
const swingMaxRate=5.8
export const swingAirDrag=1
export const wrapSwing=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))

export const createPlayground=()=>({swings:[0,0],swingRates:[0,0],pushReady:[0,0],tilt:0,tiltRate:0,turn:0,spinRate:0,kick:0,kickLeft:0})

export function pushSwing(state,index,time){
 if(time<state.pushReady[index])return false
 state.pushReady[index]=time+650
 state.swingRates[index]=Math.min(swingMaxRate,state.swingRates[index]+1.05)
 return true
}

export function swingLaunch(state,index,rope){
 const angle=state.swings[index],speed=state.swingRates[index]*rope
 return {vy:clamp(4.2+Math.sin(angle)*speed,2.5,11),swingCarry:Math.cos(angle)*speed,swingCarryX:0}
}

// 뺑뺑이: letting go flings the rider off along the edge of the deck (the tangent where the seat is),
// as fast as the edge was going (at most spinFlingMax m/s), with a little hop. Below spinFlingFrom
// (rad/s) E just gets off beside it.
const spinFlingMax=16
export const spinFlingFrom=1.5
export function spinnerLaunch(state,seat,centre){
 const dx=seat.x-centre.x,dz=seat.z-centre.z,phi=Math.atan2(dz,dx)
 const speed=clamp(state.spinRate*Math.hypot(dx,dz),-spinFlingMax,spinFlingMax)
 return {vy:clamp(3+Math.abs(speed)*.15,3,5.5),swingCarryX:-Math.sin(phi)*speed,swingCarry:Math.cos(phi)*speed}
}

export function pushSeesaw(state,end){
 const height=state.tilt*end,speed=state.tiltRate*end
 if(height>.042||speed>.21||state.kickLeft>.58)return false
 state.kick=end;state.kickLeft=.82
 state.tiltRate=clamp(state.tiltRate+end*1.52,-1.82,1.82)
 return true
}

export function stepPlayground(state,dt,controls){
 const swings=[0,0],ends=[],spinners=[]
 for(const {seat,gas,steer} of controls){
  if(seat.kind==='swing')swings[seat.ride]=gas
  else if(seat.kind==='seesaw')ends.push(seat.end)
  else if(seat.kind==='spinner')spinners.push(Math.sign(steer))
 }
 for(let i=0;i<2;i++){
  const angle=state.swings[i],rate=state.swingRates[i]
  // A push in the direction of travel adds energy; the opposite push acts as a brake.
  const nextRate=clamp(rate+(swings[i]*2.5-Math.sin(angle)*5.4-rate*.22)*dt,-swingMaxRate,swingMaxRate)
  state.swings[i]=wrapSwing(angle+nextRate*dt)
  state.swingRates[i]=nextRate
 }
 state.kickLeft=Math.max(0,state.kickLeft-dt)
 if(!ends.includes(state.kick))state.kickLeft=0
 const balance=ends.length===1?-ends[0]*tiltLimit:0
 const target=state.kickLeft>0?state.kick*tiltLimit:balance
 state.tiltRate+=(16*(target-state.tilt)-5.8*state.tiltRate)*dt
 const tilt=state.tilt+state.tiltRate*dt
 state.tilt=clamp(tilt,-tiltLimit,tiltLimit)
 if(tilt!==state.tilt)state.tiltRate=0
 const net=spinners.reduce((sum,one)=>sum+one,0),riders=spinners.length
 if(net){
  const drivers=Math.abs(net),resistance=50*(1+riders)
  const acceleration=150*drivers/resistance*.72
  const maxTurns=(2+drivers)*(1+drivers)/(1+riders)
  state.spinRate=approach(state.spinRate,Math.sign(net)*maxTurns*tau,acceleration*tau*dt)
 }else state.spinRate=approach(state.spinRate,0,(.72+.08*riders)*tau*dt)
 state.turn=(state.turn+state.spinRate*dt)%tau
}
