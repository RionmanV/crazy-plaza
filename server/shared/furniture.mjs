// Seats on beds, sofas and chairs, shared by the 대저택, the 솔바람 저택s and 아파트A: each piece's
// seats side by side along it (a bed's two wider apart).
export const furnitureSeats=furniture=>furniture.flatMap(f=>Array.from({length:f.seats},(_,i)=>{
 const side=(i-(f.seats-1)/2)*(f.kind==='bed'?1.42:1.03)
 return {x:f.x+Math.cos(f.yaw)*side,z:f.z-Math.sin(f.yaw)*side,y:f.y+(f.kind==='bed'?.64:.61),yaw:f.yaw,
  reach:f.kind==='bed'?2.05:1.85,kind:f.kind==='bed'?'bed':'stool',...(f.kind==='sofa'?{sofa:true}:{}),minY:f.y-.12,level:f.y,exitSide:Math.sign(side)||1}
}))
