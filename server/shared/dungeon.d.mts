import type {Building} from './buildings.mjs'
export type MonsterKind='slime'|'golem'
export type MonsterSpec={name:string;hp:number;damage:number;sight:number;wander:number;pace:number;respawn:number;gold:number;weapon:string;reach:number;windup:number;every:number}
export const dungeon:Building
export const dungeonYard:{x:number;z:number;r:number}
export const dungeonBraziers:{x:number;z:number;r:number;top:number}[]
export const dungeonRocks:{x:number;z:number;r:number;top:number;rock:boolean;turn:number}[]
export const dungeonPillars:{x:number;z:number;r:number}[]
export const keeperDesk:{x:number;z:number;w:number;d:number;top:number}
export const keeper:{x:number;z:number;y:number;yaw:number;name:string;look:string;lines:string[]}
export const dungeonLobby:{x:number;z:number;y:number}
export const monsterKinds:Record<MonsterKind,MonsterSpec>
export const dungeonMonsters:{kind:MonsterKind;floor:number;x:number;z:number;y:number;yaw:number}[]
export function dungeonLocal(x:number,z:number):[number,number]
export function inDungeon(x:number,z:number):boolean
export function inMonsterRoom(x:number,z:number):boolean
export const hunts:{monster:MonsterKind;count:number;reward:number;title:string}[]
