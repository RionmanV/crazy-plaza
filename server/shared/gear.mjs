import {apparel} from './apparel.mjs'
import {fashion} from './fashion.mjs'
import {tools} from './equipment.mjs'
import {ownedCars,vehicleName} from './cars.mjs'
export const gearNames={
 ...Object.fromEntries(Object.entries(fashion).map(([id,item])=>[id,[item.name,item.name.replace(/\s/g,''),id.toLowerCase()]])),
 umbrella:['우산','umbrella'],
 bell:['오리 소환벨','오리소환벨','소환벨','bell'],
 uziTool:[tools.uziTool.name,'uzitool','보조우지'],
 glockTool:[tools.glockTool.name,'glocktool','보조glock'],
 hook:[tools.hook.name,'hook'],
 bamboo:[tools.bamboo.name,'bamboo','대나무헬기'],
 arrow:[tools.arrow.name,'arrow','욘두','욘두화살','화살'],
 rewind:[tools.rewind.name,'rewind','되감기','되감기시계','시계'],
 decoy:[tools.decoy.name,'decoy','분신','분신인형','인형'],
 magnet:[tools.magnet.name,'magnet','자석','자석장갑'],
 banana:[tools.banana.name,'banana','바나나','바나나껍질'],
 portal:[tools.portal.name,'portal','portalgun','포탈','포털','포털건'],
 straw:[apparel.straw.name,'straw'],
 leather:[apparel.leather.name,'leather'],
 ironHelmet:[apparel.ironHelmet.name,'ironhelmet'],
 ironSuit:[apparel.ironSuit.name,'ironsuit'],
 jetHelmet:[apparel.jetHelmet.name,'제트러너헬멧','jethelmet'],
 jetSuit:[apparel.jetSuit.name,'제트러너슈트','jetsuit'],
 padding:[apparel.padding.name,'padding','패딩점퍼'],
 santaHat:[apparel.santaHat.name,'santahat','산타모자'],
 santaSuit:[apparel.santaSuit.name,'santasuit','산타복장','산타옷','산타복'],
 sunglasses:[apparel.sunglasses.name,'sunglasses','썬글라스'],
 roundGlasses:[apparel.roundGlasses.name,'roundglasses','안경','통안경','동그란안경'],
 aiGlasses:[apparel.aiGlasses.name,'aiglasses','ai안경','에이아이안경'],
 scarf:[apparel.scarf.name,'scarf'],
 furCoat:[apparel.furCoat.name,'furcoat','모피코트','모피'],
 headset:[apparel.headset.name,'headset','헤드폰'],
 // 내 차 (cars.mjs ownedCars): '내 사이버트럭' and so on.
 ...Object.fromEntries(Object.entries(ownedCars).map(([id,kind])=>[id,['내 '+vehicleName(kind),id.toLowerCase(),vehicleName(kind),'내'+vehicleName(kind)]])),
}
