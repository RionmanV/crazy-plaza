import {MathUtils} from 'three'

// Positions are in the avatar's local space, facing +Z. The high hand opens
// toward the camera as the low hand returns across the chest.
export type ArmPose=readonly [elbowX:number,elbowY:number,elbowZ:number,handX:number,handY:number,handZ:number,wrist:number]
const chest:ArmPose=[.52,.72,.14,.27,.96,.48,.1]
const push:ArmPose=[.49,.79,.20,.33,1.19,.53,.38]
const cross:ArmPose=[.48,.68,.1,.10,.84,.43,-.76]
const flick:ArmPose=[.69,.79,.14,.60,1.04,.41,.77]
const lowSweep:ArmPose=[.69,.68,.05,.85,.59,.22,.28]
const raised:ArmPose=[.71,1.02,.10,.81,1.32,.14,.1]
const raisedOut:ArmPose=[.73,.91,.10,.88,1.16,.22,.4]

type Keyframe=readonly [time:number,screenLeft:ArmPose,screenRight:ArmPose,weightShift:number,kneeBend:number,heelLift:number]
// BESTieStory's full-body rehearsal, from the open stance at 1:21 through
// the single-leg lift and second elbows-up accent around 1:27.
const frames:readonly Keyframe[]=[
 [0,     chest,    chest,       0,    0,   0],
 [.24,   push,     cross,      -.94, .65,  0],
 [.49,   chest,    push,        .59, .37,  0],
 [.75,   push,     cross,      -.85, .55,  0],
 [1.00,  cross,    push,        .83, .46,  0],
 [1.26,  push,     cross,      -.82, .42,  0],
 [1.51,  cross,    push,        .93, .62,  0],
 [1.76,  push,     chest,      -.69, .29,  0],
 [2.01,  flick,    push,        .63, .48,  0],
 [2.28,  push,     flick,      -.79, .52,  0],
 [2.47,  lowSweep, lowSweep,    .01, .90,  0],
 [2.70,  raised,   raisedOut,   .83, .53,  0],
 [2.97,  raisedOut,raised,     -.81, .68,  0],
 [3.20,  raised,   raisedOut,   .88, .62,  0],
 [3.48,  push,     cross,      -.79, .35,  0],
 [3.73,  cross,    push,        .88, .54,  0],
 [3.99,  push,     cross,      -.78, .53,  0],
 [4.24,  cross,    push,        .81, .44,  0],
 [4.50,  push,     cross,      -.81, .57,  0],
 [4.75,  cross,    push,        .82, .50,  0],
 [5.02,  chest,    flick,      -.48, .69,  0],
 [5.28,  raised,   flick,      -.95, .09,  1],
 [5.53,  raisedOut,raised,      .21, .86, .25],
 [5.79,  raised,   raisedOut,   .86, .50,  0],
 [6.03,  raisedOut,raised,     -.86, .59,  0],
 [6.29,  chest,    flick,       .52, .49,  0],
 [6.55,  chest,    chest,         0, .10,  0],
]

const blendArm=(a:ArmPose,b:ArmPose,w:number):ArmPose=>[
 MathUtils.lerp(a[0],b[0],w),MathUtils.lerp(a[1],b[1],w),MathUtils.lerp(a[2],b[2],w),
 MathUtils.lerp(a[3],b[3],w),MathUtils.lerp(a[4],b[4],w),MathUtils.lerp(a[5],b[5],w),
 MathUtils.lerp(a[6],b[6],w),
]

export function loveOptionsPose(elapsed:number){
 const t=elapsed*.78
 const next=frames.findIndex(frame=>frame[0]>t)
 const b=frames[next<0?frames.length-1:next],a=frames[Math.max(0,(next<0?frames.length:next)-1)]
 const progress=a[0]===b[0]?0:MathUtils.clamp((t-a[0])/(b[0]-a[0]),0,1)
 const w=MathUtils.lerp(progress,progress*progress*(3-2*progress),.45)
 return {left:blendArm(a[1],b[1],w),right:blendArm(a[2],b[2],w),
  shift:MathUtils.lerp(a[3],b[3],w),dip:MathUtils.lerp(a[4],b[4],w),heel:MathUtils.lerp(a[5],b[5],w)}
}
