export type GachaSide='left'|'right'
export type GachaPrize={kind:'weapon'|'gear'|'skill'|'gold';id:string;amount:number;weight:number;name:string}
export type GachaMachine={machine:GachaSide;price:number;revision:number;prizes:GachaPrize[]}
export const machines:readonly GachaSide[]
export const machineNames:Record<GachaSide,string>
