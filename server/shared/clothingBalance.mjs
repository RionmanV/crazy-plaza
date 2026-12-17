// 의상 가격은 외형과 연출을 기준으로 정한다. AI 안경에는 정보 표시 기능이 포함된다.
export const clothingPrices={
 straw:500, roundGlasses:500, moonPin:500, greenhouseApron:500, sunglasses:600,
 scarf:600, berryBeret:600, berryCardigan:600, tangerineBeanie:700, catToastHat:700,
 sailorKnit:700, headset:800, fireflyBand:800, yellowRaincoat:800, cloudVest:800,
 leather:900, frogHood:900, mushroomHat:900, pinwheelCap:900, trailVest:900,
 stadiumJacket:900, sunsetWindbreaker:900, padding:1000, dandelionHat:1000, aviatorHat:1000,
 jellyHat:1100, starWitchHat:1100, starCape:1100, pilotJacket:1100, furCoat:1200,
 fireflyPoncho:1200, pearlWetsuit:1200, diveHelmet:1300, wizardHat:1300, auroraHanbok:1300,
 cloudCrown:1400, galaxyPuffer:1400, wizardCloak:1400, aiGlasses:5000,
}
export const dojoPrices={dobok:1500,mongkhon:1500}

// 상점 할인과 관리자 가격 변경은 이미 착용한 의상의 능력치에 영향을 주지 않는다.
// AI 안경은 정보 표시 기능을 제외한 1,000G급, 산타 선물은 1,300~1,400G급으로 계산한다.
const baseValues={...clothingPrices,...dojoPrices,aiGlasses:1000,santaHat:1300,santaSuit:1400}
export function cosmeticStats(id){
 const value=baseValues[id]
 if(!Number.isFinite(value))throw new Error('의상 기준가 누락 '+id)
 return {defense:Math.floor(value/300),health:value/50}
}
