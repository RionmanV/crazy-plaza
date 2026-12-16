type Entry={id:string|number;[key:string]:unknown}
export type FrameChange={u?:Entry[];r?:(string|number)[]}
// [id, x, z, npc ? 1 : 0]: someone out of sight, for the map.
export type FarMark=[string,number,number,number]
export type Frame={t:'f';s:number;full?:1;players?:FrameChange;cars?:FrameChange;far?:{u?:FarMark[];r?:string[]};n?:[number,number];$d?:string[];[key:string]:unknown}
export type Mirror={seq:number;players:Map<string,Entry>;cars:Map<number,Entry>;top:Record<string,unknown>;far:Map<string,FarMark>}
export declare const sightRadius:{enter:number;exit:number}
export declare const scopeRadius:{enter:number;exit:number}
export declare const slowKeys:Set<string>
export declare const selfOnly:string[]
export declare function slimEntry<T extends object>(entry:T,self?:boolean):T
export declare function createMirror():Mirror
export declare function applyFrame(mirror:Mirror,frame:Frame):boolean
export declare function diffEntry(last:object,next:object):Record<string,unknown>|null
export declare function patchEntry<T extends object>(old:T|undefined,change:object):T
