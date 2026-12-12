// Shared interior footprint and controls for cabins facing +Z.
export const cabinPanel={x:1.02,z:-1.23}
export const nearCabinPanel=(position,cabin)=>Math.hypot(position.x-cabin.x-cabinPanel.x,position.z-cabin.z-cabinPanel.z)<1.42
export function atCabinDoor(position,cabin,level){
 return Math.abs(position.y-level)<.65&&Math.abs(position.x-cabin.x)<1.3&&position.z<cabin.z+(cabin.cabinEntry??.98)&&position.z>cabin.z-1.28
}
export function moveInCabin(position,cabin,dx,dz,open){
 const nextZ=position.z+dz
 // An open doorway guides someone walking along the cabin wall through the sill.
 const sideLimit=open&&dz>0&&nextZ>cabin.z+1.26?1.00:1.19
 const side=Math.max(-sideLimit,Math.min(sideLimit,position.x+dx-cabin.x))
 const out=nextZ>=cabin.z+1.88&&open&&Math.abs(side)<1.10
 position.x=cabin.x+side
 position.z=out?cabin.z+1.88:Math.max(cabin.z-1.03,Math.min(cabin.z+(open?1.87:1.01),nextZ))
 return out
}
