type Point={x:number;z:number}
export const cabinPanel:Point
export function nearCabinPanel(position:Point,cabin:Point):boolean
export function atCabinDoor(position:Point&{y:number},cabin:Point&{cabinEntry?:number},level:number):boolean
export function moveInCabin(position:Point,cabin:Point,dx:number,dz:number,open:boolean):boolean
