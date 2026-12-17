export type FashionHatId='frogHood'|'jellyHat'|'dandelionHat'|'berryBeret'|'mushroomHat'|'moonPin'|'cloudCrown'|'tangerineBeanie'|'starWitchHat'|'aviatorHat'|'catToastHat'|'fireflyBand'|'diveHelmet'|'pinwheelCap'|'wizardHat'|'mongkhon'
export type FashionTopId='starCape'|'sailorKnit'|'trailVest'|'berryCardigan'|'stadiumJacket'|'fireflyPoncho'|'yellowRaincoat'|'galaxyPuffer'|'cloudVest'|'pilotJacket'|'greenhouseApron'|'auroraHanbok'|'pearlWetsuit'|'sunsetWindbreaker'|'wizardCloak'|'dobok'
export type FashionId=FashionHatId|FashionTopId
type FashionItem<Slot extends 'hat'|'top'>={slot:Slot;name:string;icon:string;detail:string;stats:{defense:number;health:number}}
export const fashion:Record<FashionHatId,FashionItem<'hat'>>&Record<FashionTopId,FashionItem<'top'>>
