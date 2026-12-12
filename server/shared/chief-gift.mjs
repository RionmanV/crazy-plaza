import {gearNames} from './gear.mjs'

export const chiefGreeting='어서 와! 크레이지 플라자에 온 걸 환영해. 천천히 둘러보고, 궁금한 건 옆의 꿀팁봇에게 물어봐.'
export const defaultChiefGift={enabled:true,revision:0,campaign:1,line:'메리 크리스마스! 따뜻한 겨울을 보내라고 선물을 준비했어.',item:'santaHat'}

export function normalizeChiefGift(body){
 if(typeof body?.enabled!=='boolean'||!Number.isInteger(body.revision)||body.revision<0||body.revision>2147483647||
  typeof body.line!=='string'||typeof body.item!=='string'||!Object.hasOwn(gearNames,body.item)||typeof body.newCampaign!=='boolean')return null
 const line=body.line.trim()
 if(!line||line.length>200||line.includes('\0'))return null
 return {enabled:body.enabled,revision:body.revision,line,item:body.item,newCampaign:body.newCampaign}
}
