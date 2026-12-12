export type Animal = 'duck'|'bear'|'wolf'|'rabbit'|'fox'|'cat'|'genrang'
export type Appearance = {animal:Animal;color:number}
export type AnimalColor = {name:string;fur:number;light:number;dark:number;scarf:number}
export const characters:Readonly<Record<Animal,{name:string;icon:string;colors:readonly AnimalColor[]}>>
export function normalizeAppearance(value:unknown):Appearance
