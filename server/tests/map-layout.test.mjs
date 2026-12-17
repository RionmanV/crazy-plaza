import test from 'node:test'
import assert from 'node:assert/strict'
import {applyVehicles,applyShops,asphaltWidthForLanes,fixedNpcAt,insideMap,objectRemoved,readLayout,roadPath,roadKey,applyVillas,maxVillas,mapHalfSize,landmarkAt} from '../shared/map-layout.mjs'
import {editableRoads,editRoadSpec,layPlazaRoads,plazaRoadsFor,nearestOnLines,defaultPlazaRing,riverHandles,watersFor} from '../shared/terrain.mjs'
import {placedJungleFor} from '../shared/jungle.mjs'

const empty={version:1,houses:{},vehicles:{},additions:[],shops:{},roads:[]}

test('정글은 새 동물의 출현 지점을 저장하고 이전 흔적 배치를 제거한다',()=>{
 const jungle={'animal-1':{x:-688,z:154,kind:'leopard'},'clue-1':{x:-697,z:153},trader:{x:-500,z:141}}
 const additions=[{id:'new-tiger',kind:'tiger',x:-713,z:72,yaw:0},{id:'new-leopard',kind:'leopard',x:-638,z:80,yaw:0}]
 const layout=readLayout({...empty,jungle,additions,removed:['jungle:animal-2','jungle:clue-2']},mapHalfSize)
 const placed=placedJungleFor(layout)
 assert.deepEqual(layout.jungle['animal-1'],{x:-688,z:154})
 assert.equal(placed.jungleAnimals.find(a=>a.id==='animal-1').kind,'tiger')
 assert.equal(placed.jungleAnimals.find(a=>a.id==='animal-1').x,-688)
 assert.equal(placed.jungleAnimals.some(a=>a.id==='animal-2'),false)
 assert.equal(layout.jungle['clue-1'],undefined)
 assert.deepEqual(layout.removed,['jungle:animal-2'])
 assert.deepEqual(placed.jungleAnimals.slice(-2),additions)
 assert.equal(placed.hideTrader.x,-500)
 assert.throws(()=>readLayout({...empty,jungle:{unknown:{x:0,z:0}}},mapHalfSize))
})

test('맵 배치: 기존 및 추가 아스팔트의 방향별 차선 수와 폭을 저장한다',()=>{
 const road={id:'plaza-east',kind:'asphalt',width:asphaltWidthForLanes(3),lanes:3,points:[[105,0],[230,0]]}
 const layout=readLayout({...empty,roads:[road],baseRoads:{'city-ring':{lanes:2,width:14.4}}},mapHalfSize)
 assert.deepEqual(layout.roads,[road])
 const base=plazaRoadsFor(layout).find(r=>r.key==='city-ring')
 const [ribbon]=layPlazaRoads([editRoadSpec(base,layout.baseRoads['city-ring'])],layout)
 assert.equal(ribbon.lanes,2)
 assert.equal(ribbon.width,asphaltWidthForLanes(2))
 assert.throws(()=>readLayout({...empty,roads:[{...road,lanes:5}]},mapHalfSize))
 assert.throws(()=>readLayout({...empty,roads:[{...road,kind:'paved',width:5}]},mapHalfSize))
})

test('원형 확장 구역에 덤불을 놓고 기본 바위의 삭제를 저장한다',()=>{
 const bush={kind:'bush',id:'north-bush',x:0,z:-1050,yaw:0}
 const removed=['scenery:boulder:23,-83','scenery:bush:20.128,-10.937']
 const layout=readLayout({...empty,additions:[bush],removed},mapHalfSize)
 assert.ok(objectRemoved(readLayout(layout,mapHalfSize),'scenery','boulder:23,-83'))
 assert.deepEqual(layout.additions,[bush])
 assert.ok(!insideMap(1000,1000))
 assert.throws(()=>readLayout({...empty,additions:[{...bush,x:1000,z:1000}]},mapHalfSize))
})

test('기본 차량은 삭제되고 집의 판매처와 부동산 간판 이름은 배치 파일에 유지된다',()=>{
 const baseCar={kind:'car',x:10,z:20,yaw:0}
 const layout=readLayout({...empty,removed:['vehicles:car:10,20'],additions:[{id:'north',kind:'realty',x:35,z:42,yaw:0}],
  realtyNames:{north:'북쪽 부동산'},homeInfo:{village1:{name:'북쪽 1번지',realty:'north'}}},mapHalfSize)
 assert.deepEqual(applyVehicles([baseCar],layout),[])
 assert.deepEqual(readLayout(layout,mapHalfSize).homeInfo.village1,{name:'북쪽 1번지',realty:'north'})
 assert.equal(applyShops([{kind:'realty',label:'부동산',x:2,z:2,yaw:0}],layout,true)[1].label,'북쪽 부동산')
})

test('실외 고정 NPC만 이동 가능하고 구세군은 따로 배치하기 전까지 자선냄비를 따라간다',()=>{
 const at=npcs=>readLayout({...empty,landmarks:{charity:{x:15,z:20}},npcs},mapHalfSize)
 assert.deepEqual(fixedNpcAt('bell',at()),{x:13.55,z:19.8})
 assert.deepEqual(fixedNpcAt('bell',at({bell:{x:51,z:30}})),{x:51,z:30})
 assert.throws(()=>at({citizen:{x:0,z:0}}))
 assert.throws(()=>at({grandma:{x:mapHalfSize,z:3}}))
})

test('맵 배치: 호수를 따로 움직여도 물길이 두 호수에 닿는다',()=>{
 const original=watersFor(readLayout(empty,mapHalfSize))
 const layout=readLayout({...empty,landmarks:{starlightLake:{x:260,z:280},reedsLake:{x:-160,z:340}}},mapHalfSize)
 const {lakes,river}=watersFor(layout)
 assert.deepEqual(lakes.map(({x,z})=>[x,z]),[[260,280],[-160,340]])
 assert.notDeepEqual(river.points,original.river.points)
 const mouths=[river.points[0],river.points.at(-1)]
 for(const [i,[x,z]] of mouths.entries())assert.ok(Math.hypot(x-lakes[i].x,z-lakes[i].z)<lakes[i].r)
 assert.ok(river.points.every(point=>point.every(Number.isFinite)))
})

test('맵 배치: 물길의 점과 폭을 저장하고 다리와 호수 입구를 경로에 맞춘다',()=>{
 const change={width:12,points:[[90,170],[66,120],[0,65],[-60,132]]}
 const layout=readLayout({...empty,river:change,landmarks:{starlightLake:{x:120,z:222}}},mapHalfSize)
 assert.deepEqual(layout.river,change)
 assert.deepEqual(riverHandles(layout),[[112,200],...change.points,[-91,197]])
 const {river,bridges}=watersFor(layout)
 assert.equal(river.width,12)
 for(const point of change.points)assert.ok(river.points.some(([x,z])=>x===point[0]&&z===point[1]))
 for(const bridge of bridges){
  assert.ok(river.points.some(([x,z])=>x===bridge.x&&z===bridge.z))
  assert.ok(bridge.length>=river.width+river.bank*2)
 }
 assert.throws(()=>readLayout({...empty,river:{width:50}},mapHalfSize))
 assert.throws(()=>readLayout({...empty,river:{points:[[10,10],[10,10]]}},mapHalfSize))
})

test('맵 배치: 예전 형식 파일도 읽고, 새 항목은 빈 값으로 채운다',()=>{
 const layout=readLayout(empty,mapHalfSize)
 assert.deepEqual(layout.homes,{})
 assert.deepEqual(layout.baseRoads,{})
 assert.deepEqual(readLayout({...empty,landmarks:{skatePark:{x:1,z:2}}},mapHalfSize).landmarks,{})
})

test('맵 배치: 곡선 도로는 점을 지나는 부드러운 길이 된다',()=>{
 const points=[[0,0],[20,0],[20,20]]
 const straight=roadPath(points,false),curve=roadPath(points,true)
 assert.deepEqual(straight[0],[0,0]);assert.deepEqual(straight.at(-1),[20,20])
 assert.deepEqual(curve.at(-1),[20,20])
 // The curve passes the corner point itself but rounds the path on either side of it.
 assert.ok(curve.some(([x,z])=>x===20&&z===0))
 assert.ok(curve.some(([x,z])=>x>20.2||z<-.2))
 const layout=readLayout({...empty,roads:[{id:'r1',kind:'asphalt',width:8,curve:true,points}]},mapHalfSize)
 assert.equal(layout.roads[0].curve,true)
 assert.throws(()=>readLayout({...empty,roads:[{id:'r1',kind:'asphalt',width:8,curve:'yes',points}]},mapHalfSize))
})

test('맵 배치: 중형주택은 모두 9채까지, 대저택은 옮기기만 된다',()=>{
 const villa=i=>({id:'v'+i,kind:'villa',x:100+i*30,z:200})
 const six=readLayout({...empty,additions:[0,1,2,3,4,5].map(villa)},mapHalfSize)
 assert.equal(applyVillas([{x:0,z:0},{x:1,z:0},{x:2,z:0}],six).length,maxVillas)
 assert.throws(()=>readLayout({...empty,additions:[0,1,2,3,4,5,6].map(villa)},mapHalfSize))
 assert.deepEqual(readLayout({...empty,homes:{mansion:{x:10,z:20},villa2:{x:5,z:6}}},mapHalfSize).homes,{mansion:{x:10,z:20},villa2:{x:5,z:6}})
 assert.throws(()=>readLayout({...empty,homes:{villa4:{x:1,z:1}}},mapHalfSize))
})

test('맵 배치: 기존 도로는 이름으로 고치거나 지우고, 바깥 부분은 아스팔트가 된다',()=>{
 const keys=new Set(editableRoads.map(road=>road.key))
 assert.equal(keys.size,editableRoads.length)
 const road=editableRoads.find(entry=>entry.key===roadKey(entry.points)&&entry.kind==='paved')
 assert.ok(road)
 const layout=readLayout({...empty,baseRoads:{[road.key]:{kind:'asphalt',width:6},[editableRoads[1].key]:{removed:true}}},mapHalfSize)
 const spec=editRoadSpec({...road,asphalt:false},layout.baseRoads[road.key])
 assert.equal(spec.asphalt,true);assert.equal(spec.width,6)
 assert.ok(layPlazaRoads([spec]).every(ribbon=>ribbon.kind==='asphalt'))
 assert.equal(editRoadSpec({...editableRoads[1]},layout.baseRoads[editableRoads[1].key]),null)
 assert.throws(()=>readLayout({...empty,baseRoads:{'nope':{removed:true}}},mapHalfSize))
 assert.throws(()=>readLayout({...empty,baseRoads:{[road.key]:{width:40}}},mapHalfSize))
})

test('맵 배치: 전망대 길은 전망대를 따라가고 기존 도로처럼 삭제할 수 있다',()=>{
 const key='observatory-approach'
 const layout=readLayout({...empty,landmarks:{observatory:{x:40,z:-120}},baseRoads:{[key]:{removed:true}}},mapHalfSize)
 const original=editableRoads.find(road=>road.key===key)
 const moved=plazaRoadsFor(layout).find(road=>road.key===key)
 assert.equal(original.name,'전망대 길')
 assert.deepEqual(moved.points[0],[18.5,-119.5])
 assert.equal(editRoadSpec(moved,layout.baseRoads[key]),null)
})

test('맵 배치: 도시 도로와 도시 순환도로가 일반 도로의 수정·삭제를 따른다',()=>{
 const layout=readLayout({...empty,baseRoads:{'city-street-1':{removed:true},'city-ring':{width:6,kind:'paved',layer:2}}},mapHalfSize)
 const roads=plazaRoadsFor(layout)
 assert.equal(roads.filter(road=>road.key.startsWith('city-street-')).length,12)
 assert.equal(editRoadSpec(roads.find(road=>road.key==='city-street-1'),layout.baseRoads['city-street-1']),null)
 const ring=editRoadSpec(roads.find(road=>road.key==='city-ring'),layout.baseRoads['city-ring'])
 const [ribbon]=layPlazaRoads([ring],layout)
 assert.equal(ribbon.width,6)
 assert.equal(ribbon.layer,2)
 assert.equal(ribbon.kind,'paved')
 assert.deepEqual(ribbon.points[0],ribbon.points.at(-1))
})

test('맵 배치: 이전 아파트와 타운하우스 배치를 읽을 때 나머지 물체는 유지한다',()=>{
 const additions=[
  {id:'old-a',kind:'apartment',x:530,z:100,yaw:0},
  {id:'old-t',kind:'townhouse',x:50,z:50,yaw:0},
  {id:'house',kind:'house',x:70,z:80,style:2},
 ]
 assert.deepEqual(readLayout({...empty,additions},mapHalfSize).additions,[additions[2]])
})

test('맵 배치: 한 바퀴 도는 길은 처음 점으로 돌아온다',()=>{
 const loop=roadPath([[0,0],[20,0],[20,20],[0,20]],true,2,true)
 assert.deepEqual(loop[0],loop.at(-1))
 const road={id:'a',kind:'paved',width:3,curve:true,closed:true,points:[[0,0],[20,0],[20,20]]}
 assert.equal(readLayout({...empty,roads:[road]},mapHalfSize).roads[0].closed,true)
 assert.throws(()=>readLayout({...empty,roads:[{...road,points:[[0,0],[20,0]]}]},mapHalfSize))
})

test('맵 배치: 명소를 옮기면 이어진 길 끝이 따라가고, 순환도로도 고칠 수 있다',()=>{
 const layout=readLayout({...empty,landmarks:{observatory:{x:40,z:-120}}},mapHalfSize)
 assert.deepEqual(landmarkAt('observatory',layout),{x:40,z:-120,dx:29.5,dz:-14.5})
 assert.throws(()=>readLayout({...empty,landmarks:{nowhere:{x:0,z:0}}},mapHalfSize))
 const ring=defaultPlazaRing.map(([x,z])=>[x*1.1,z*1.1])
 assert.equal(readLayout({...empty,baseRoads:{'plaza-ring':{points:ring,width:16}}},mapHalfSize).baseRoads['plaza-ring'].width,16)
 assert.deepEqual(readLayout({...empty,baseRoads:{'plaza-ring':{removed:true},'jungle-trail-1':{removed:true}}},mapHalfSize).baseRoads,
  {'plaza-ring':{removed:true},'jungle-trail-1':{removed:true}})
 const moved=plazaRoadsFor(readLayout({...empty,landmarks:{stepPiano:{x:-10,z:213}}},mapHalfSize))
 const before=plazaRoadsFor(readLayout(empty,mapHalfSize))
 assert.notDeepEqual(moved.map(spec=>spec.points),before.map(spec=>spec.points))
 assert.deepEqual(moved.map(spec=>spec.key),before.map(spec=>spec.key))
})

test('맵 배치: 순환도로와 추가 도로의 겹침 순서를 저장한다',()=>{
 const road={id:'over',kind:'asphalt',width:6,layer:2,points:[[0,0],[0,10]]}
 const layout=readLayout({...empty,roads:[road],baseRoads:{'plaza-ring':{layer:-1}}},mapHalfSize)
 assert.equal(layout.roads[0].layer,2)
 assert.equal(layout.baseRoads['plaza-ring'].layer,-1)
 assert.throws(()=>readLayout({...empty,roads:[{...road,layer:3}]},mapHalfSize))
})

test('맵 배치: 옮긴 대저택의 진입로는 가장 가까운 길까지 이어지고, 지운 길에는 잇지 않는다',()=>{
 const roadsOf=layout=>plazaRoadsFor(readLayout(layout,mapHalfSize))
 const onRoad=(point,specs)=>specs.some(spec=>spec.key!=='mansion-approach'&&spec.key!=='mansion-drive'&&Math.hypot(...[0,1].map(i=>nearestOnLines(point[0],point[1],[spec.points])[i]-point[i]))<.5)
 const specs=roadsOf({...empty,homes:{mansion:{x:229,z:-119}}})
 const approach=specs.find(spec=>spec.key==='mansion-approach').points
 assert.ok(onRoad(approach[0],specs))
 const joined=specs.find(spec=>spec.key!=='mansion-approach'&&nearestOnLines(approach[0][0],approach[0][1],[spec.points])&&Math.hypot(...[0,1].map(i=>nearestOnLines(approach[0][0],approach[0][1],[spec.points])[i]-approach[0][i]))<.5)
 const gone=roadsOf({...empty,homes:{mansion:{x:229,z:-119}},baseRoads:{[joined.key]:{removed:true}}}).find(spec=>spec.key==='mansion-approach').points
 assert.notDeepEqual(gone[0],approach[0])
})

test('아파트A: 맵 편집기 배치는 4동까지, 방향 없이 저장된다',async()=>{
 const {maxApartments}=await import('../shared/map-layout.mjs')
 const apartment=i=>({id:'a'+i,kind:'apartmentA',x:300+i*50,z:100,yaw:2})
 const layout=readLayout({...empty,additions:[0,1].map(apartment)},mapHalfSize)
 assert.deepEqual(layout.additions[0],{id:'a0',kind:'apartmentA',x:300,z:100})
 assert.throws(()=>readLayout({...empty,additions:Array.from({length:maxApartments+1},(_,i)=>apartment(i))},mapHalfSize))
})

test('아파트A: 세대마다 창문 5개, 같은 벽에서 서로 1m 넘게 떨어진다',async()=>{
 const {flatWindows,apartmentRooms,apartmentWindows,apartmentPartsLocal,apartmentSize}=await import('../shared/apartments.mjs')
 assert.equal(flatWindows.length,5)
 for(const wall of ['front','side','back']){
  const row=flatWindows.filter(w=>w.wall===wall).sort((a,b)=>a.at-b.at)
  for(let i=1;i<row.length;i++)assert.ok(row[i].at-row[i].w/2-(row[i-1].at+row[i-1].w/2)>1,wall+' 창문 간격')
 }
 assert.deepEqual(Object.keys(apartmentRooms).sort(),['bath','bedNook','bedroom','foyer','kitchen','living'])
 const floor=1,height=apartmentSize.floor
 for(const window of apartmentWindows(floor)){
  const {x,y,z}=window,parts=apartmentPartsLocal.filter(p=>p.level===floor&&
   Math.abs(x-p.x)<p.w&&Math.abs(z-p.z)<p.d&&height+y>p.bottom&&height+y<p.top)
  assert.deepEqual(parts.map(p=>p.kind),['window'])
 }
})

test('아파트A: 현관은 정면 하나, 세대 문은 복도 벽에, 엘리베이터는 복도 끝',async()=>{
 const {apartmentPartsLocal,apartmentPlan,flatDoorsLocal}=await import('../shared/apartments.mjs')
 const P=apartmentPlan
 assert.equal(flatDoorsLocal.entry.u,0)
 // The building's outline is one rectangle: nothing solid sticks out but the canopy and its posts.
 for(const p of apartmentPartsLocal.filter(p=>!['canopy','post'].includes(p.kind))){
  assert.ok(p.x-p.w>=P.west-1e-9&&p.x+p.w<=P.east+1e-9&&p.z-p.d>=P.back-1e-9&&p.z+p.d<=P.front+1e-9,p.kind)
 }
 // The lift faces down the hall from its far end; the stairs sit beside it inside.
 assert.ok(P.liftZ+1.4===P.stairFront&&P.liftX>-P.hall&&P.liftX<0)
 assert.ok(apartmentPartsLocal.filter(p=>p.kind==='step').every(p=>p.x>0&&p.x<P.hall))
})

test('아파트A: 계단은 한 칸 .3m 이하로 옥상까지 오른다',async()=>{
 const {apartmentPartsLocal,apartmentRoof}=await import('../shared/apartments.mjs')
 const steps=apartmentPartsLocal.filter(p=>p.kind==='step'||p.kind==='landing').map(p=>p.top).sort((a,b)=>a-b)
 const heights=[0,...steps,apartmentRoof]
 for(let i=1;i<heights.length;i++)assert.ok(heights[i]-heights[i-1]<=.3+1e-9,`${heights[i-1]} → ${heights[i]}`)
})

test('단지 상점의 이동·이름·회전·삭제와 동별 판매 부동산이 편집기 저장 후에도 유지된다',async()=>{
 const {baseHalls,listingRealty}=await import('../shared/realty.mjs')
 const {baseShops}=await import('../shared/shops.mjs')
 const shop=(kind,x)=>({kind,id:'new-'+kind,x,z:390,yaw:0})
 const draft={...empty,additions:['mart','gacha','realty','apparel','skills','dojo'].map((kind,i)=>shop(kind,420+i*20)),
  realtyNames:{'new-realty':'공원 부동산'},homeInfo:{'park-201':{realty:'new-realty'}}}
 const save=()=>readLayout(JSON.parse(JSON.stringify(draft)),mapHalfSize)
 const layout=save()
 assert.equal(applyShops(baseShops,layout).length,baseShops.length+2)
 assert.equal(applyShops(baseHalls,layout,true).length,baseHalls.length+4)
 assert.equal(listingRealty('apt201-101',layout),'new-realty')
 assert.equal(listingRealty('apt201-802',layout),'new-realty')
 assert.equal(listingRealty('apt202-101',layout),'realty')
 Object.assign(draft.additions[2],{x:448,yaw:1.2})
 const moved=applyShops(baseHalls,save(),true).find(h=>h.id==='new-realty')
 assert.deepEqual([moved.label,moved.x,moved.yaw],['공원 부동산',448,1.2])
 draft.additions=[]
 assert.throws(save)
 draft.homeInfo={};draft.realtyNames={}
 assert.equal(listingRealty('apt201-802',save()),'realty')
 assert.equal(applyShops(baseHalls,save(),true).length,baseHalls.length)
})
