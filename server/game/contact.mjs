import {onLadder} from '../shared/waterpark.mjs'

// Use the actual gap at impact, including jumps and flight. Riders stacked
// on the same ladder cannot swing through each other along its axis.
export function canReach(a,b){
 if(Math.abs(a.y-b.y)>2)return false
 if(a.flying||b.flying)return true
 if(a.climb&&b.climb&&a.climb.house===b.climb.house)return false
 const ladder=onLadder(a)
 return !ladder||ladder!==onLadder(b)
}
