export type EmoteId='wave'|'clap'|'sorry'|'heart'|'angry'|'laugh'|'cry'|'bow'|'moonwalk'|'gangnam'|'loveOptions'
export type Emote={id:EmoteId;name:string;pop:string;seconds:number}
export const emotes:readonly Emote[]
export const dances:readonly Emote[]
export const clapBeats:readonly number[]
export const emoteIds:ReadonlySet<string>
export const danceIds:ReadonlySet<string>
export function emoteOf(id:string|undefined):Emote|undefined
