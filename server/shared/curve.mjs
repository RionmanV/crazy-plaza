// Smooth curves through hand-placed waypoints (Catmull-Rom), shared by roads, rivers and trails.
export function sampleCurve(points, step=.85) {
 const result=[]
 for(let i=0;i<points.length-1;i++){
  const a=points[Math.max(0,i-1)], b=points[i], c=points[i+1], d=points[Math.min(points.length-1,i+2)]
  const count=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step))
  for(let k=0;k<count;k++){
   const t=k/count, t2=t*t, t3=t2*t
   result.push(b.map((_,j)=>.5*(2*b[j]+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(-a[j]+3*b[j]-3*c[j]+d[j])*t3)))
  }
 }
 result.push(points.at(-1))
 return result
}
export function distanceToSegment(x,z,a,b){
 const vx=b[0]-a[0],vz=b[1]-a[1],square=vx*vx+vz*vz
 const t=square?Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/square)):0
 return Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t)
}
// Distance from (x,z) to a polyline of sampled points.
export function distanceToLine(x,z,points){
 let best=Infinity
 for(let i=1;i<points.length;i++){const d=distanceToSegment(x,z,points[i-1],points[i]);if(d<best)best=d}
 return best
}
