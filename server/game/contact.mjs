import {onLadder} from '../shared/waterpark.mjs'

// Planar attacks need vertical contact too. Projectiles have their own 3D traces.
export function canReach(a,b){
 return !a.flying&&!b.flying&&!a.climb&&!b.climb&&Math.abs(a.y-b.y)<1&&
  !onLadder(a)&&!onLadder(b)
}
