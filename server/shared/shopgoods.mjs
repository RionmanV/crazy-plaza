import {clothingPrices,dojoPrices} from './clothingBalance.mjs'
// What the 오리 상점 (mart), 옷가게 (apparel) and 스킬 가게 (skills) sell: set in the admin program
// (DB 048 plaza.shop_goods), each entry {shop, kind, item, price}. A purchase is sent as
// 'shop:<shop>:<kind>:<item>'; a home at the 부동산 as 'home:<id>'.
import {prizeName,gachaCatalog} from './gacha.mjs'
import {apparel} from './apparel.mjs'
import {ownedCars} from './cars.mjs'

export const shopIds = ['smith', 'mart', 'apparel', 'skills', 'dojo']
export const shopTitles = {smith:'곡괭이 상점', dojo:'무술도장', mart: '오리 상점', apparel: '옷가게', skills: '스킬 가게'}
export const shopKeepers = {smith:'곡괭이 상인', dojo:'곰 사범', mart: '상인 오리', apparel: '옷가게 오리', skills: '마법사 오리'}
export function sellable(shop, kind, id) {
 if (kind === 'gold' || typeof id !== 'string' || !prizeName(kind, id)) return false
 if(kind==='gear'&&(id==='santaHat'||id==='santaSuit'))return false
 if(shop==='smith'||id==='pickaxe')return shop==='smith'&&kind==='weapon'&&id==='pickaxe'
 if(shop==='dojo')return dojoGoods.some(g=>g.kind===kind&&g.item===id)
 if(dojoGoods.some(g=>g.item===id&&g.item!=='fist'))return false
 if (shop === 'mart') return kind === 'weapon' || kind === 'gear' && !apparel[id] && !Object.hasOwn(ownedCars, id)
 if (shop === 'apparel') return kind === 'gear' && !!apparel[id]
 if (shop === 'skills') return kind === 'skill'
 return false
}
export const shopCatalog = shop => gachaCatalog().filter(c => sellable(shop, c.kind, c.id))
const dojoGoods=[['weapon','fist'],['skill','carry'],['skill','toss'],['skill','kick'],['gear','dobok'],['gear','mongkhon']]
 .map(([kind,item])=>({shop:'dojo',kind,item,price:kind==='gear'?dojoPrices[item]:500}))
const clothingGoods=Object.entries(clothingPrices).map(([item,price])=>({shop:'apparel',kind:'gear',item,price}))
export const defaultShopGoods = [{shop:'smith',kind:'weapon',item:'pickaxe',price:500},...dojoGoods,...clothingGoods,{shop: 'mart', kind: 'weapon', item: 'hammer', price: 500}]
// An admin edit of one shop's list, or null if anything in it is wrong.
export function normalizeShopGoods(shop, list) {
 if (!shopIds.includes(shop) || !Array.isArray(list) || list.length > 64) return null
 const out = [], seen = new Set()
 for (const row of list) {
  const {kind, item, price} = row ?? {}
  if(shop==='smith'&&price!==500)return null
  if (!sellable(shop, kind, item) || !Number.isSafeInteger(price) || price < 0 || price > 1e9) return null
  const key = kind + ':' + item
  if (seen.has(key)) return null
  seen.add(key); out.push({kind, item, price})
 }
 return out
}
export const goodName = (kind, item) => prizeName(kind, item) ?? item
export const shopPurchase = /^shop:(smith|mart|apparel|skills|dojo):(weapon|gear|skill):([A-Za-z0-9_]{1,40})$/
export const homePurchase = /^home:(village(?:[1-9]\d?|10\d|110)|villa[1-9]|mansion[2-4]?)$/
