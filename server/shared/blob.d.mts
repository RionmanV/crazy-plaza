export type Blob={x:number;z:number;r:number;waves:number[][]}
export function blobRadius(b:Blob,a:number):number
export function blobDepth(b:Blob,x:number,z:number):number
export function inBlob(b:Blob,x:number,z:number,margin?:number):boolean
export function blobOutline(b:Blob,n?:number,grow?:number):number[][]
