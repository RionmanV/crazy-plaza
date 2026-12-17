import {vehicleName,ownedCars,type OwnedCarId} from '../../server/shared/cars.mjs'
import {mansionBays} from '../../server/shared/mansion.mjs'
import {observatoryFloorNames} from '../../server/shared/observatory.mjs'
import {floorNamesFor,apartmentSpots,apartmentOfSite} from '../../server/shared/apartments.mjs'
import type {LiftSite,MansionAction,MansionState} from '../net/Network'

const siteFloors=(site:LiftSite)=>site.startsWith('mansion')?['지하 주차장','1층','2층']:site==='observatory'?observatoryFloorNames:floorNamesFor(apartmentSpots[apartmentOfSite(site)])

export class MansionControls{
 private readonly garage=document.createElement('section')
 private readonly lift=document.createElement('section')
 private readonly picker=document.createElement('select')
 private readonly bays:HTMLButtonElement[]
 private floorButtons:HTMLButtonElement[]
 private readonly status=document.createElement('p')
 private readonly panel=document.createElement('div')
 private currentCars=''
 private liftSite:LiftSite='mansion'

 constructor(private readonly cars:()=>OwnedCarId[],private readonly send:(action:MansionAction)=>void){
  this.garage.className='mansion-garage-ui'
  this.garage.hidden=true
  this.garage.setAttribute('aria-label','지하 주차장')
  const title=document.createElement('h2');title.textContent='지하 주차장'
  const close=document.createElement('button');close.type='button';close.textContent='닫기';close.onclick=()=>this.closeGarage()
  const header=document.createElement('header');header.append(title,close)
  this.picker.setAttribute('aria-label','불러올 차')
  const grid=document.createElement('div');grid.className='mansion-controls-grid'
  this.bays=mansionBays.map((_,bay)=>{
   const button=document.createElement('button');button.type='button'
   button.onclick=()=>{if(this.picker.value)this.send({car:this.picker.value,bay})}
   grid.append(button);return button
  })
  this.garage.append(header,this.picker,grid)

  this.lift.className='mansion-lift-ui';this.lift.hidden=true
  this.lift.setAttribute('aria-label','엘리베이터')
  this.status.className='mansion-lift-status';this.status.setAttribute('role','status')
  const rows=this.panel;rows.className='mansion-controls-grid'
  this.floorButtons=this.floorButtonsFor('mansion')
  const hint=document.createElement('p');hint.className='mansion-lift-hint mouse-only';hint.textContent='P 마우스 조작 · 숫자 키로 층 선택'
  // A way out without a key (phones): 닫기.
  const shut=document.createElement('button');shut.type='button';shut.className='mansion-lift-close';shut.textContent='닫기';shut.onclick=()=>this.closePanel()
  this.lift.append(this.status,rows,hint,shut)
  document.body.append(this.garage,this.lift)
 }
 // One button a floor (the block of flats has more floors than the 대저택).
 private floorButtonsFor(site:LiftSite){
  const buttons=siteFloors(site).map((name,floor)=>{
   const button=document.createElement('button');button.type='button';button.textContent=name
   button.onclick=()=>this.selectFloor(floor);return button
  })
  this.panel.replaceChildren(...buttons)
  return buttons
 }
 get garageOpen(){return !this.garage.hidden}
 get panelOpen(){return !this.lift.hidden}
 togglePanel(){this.lift.hidden=!this.lift.hidden}
 closePanel(){this.lift.hidden=true}
 selectFloor(floor:number){
  const button=this.floorButtons[floor]
  if(!this.panelOpen||!button||button.disabled)return
  this.send({floor});this.closePanel()
 }
 showGarage(sector?:number){
  this.garage.querySelector('h2')!.textContent=sector?sector+'동 B1 · 입주자 주차장':'지하 주차장'
  this.garage.hidden=false;this.refreshCars();this.picker.focus()}
 closeGarage(){this.garage.hidden=true}
 private refreshCars(){
  const cars=this.cars(),key=cars.join(',')
  if(key===this.currentCars&&this.picker.options.length)return
  const selected=this.picker.value;this.currentCars=key
  this.picker.replaceChildren(...(cars.length?cars.map(id=>new Option(vehicleName(ownedCars[id]),id)):[new Option('보유 차량 없음','')]))
  if(cars.some(id=>id===selected))this.picker.value=selected
 }
 update(state:MansionState,nearDesk:boolean,nearPanel:boolean){
  if(this.garageOpen){
   if(!nearDesk)this.closeGarage()
   else{
    this.refreshCars()
    this.bays.forEach((button,i)=>{
     const busy=state.bays[i]!==false,label=`${i+1}번 · ${busy?'사용 중':'빈칸'}`
     if(button.textContent!==label)button.textContent=label
     button.disabled=busy||!this.picker.value
    })
   }
  }
  const lift=state.lift
  if(!lift||!nearPanel){this.closePanel();return}
  if(!this.panelOpen)return
  const site=state.liftSite??'mansion',floorNames=siteFloors(site)
  if(site!==this.liftSite){
   this.liftSite=site
   this.floorButtons=this.floorButtonsFor(site)
  }
  const label=lift.phase==='moving'?`${floorNames[lift.target!]} 이동 중`:`${floorNames[lift.floor]} · ${{idle:'대기 중',opening:'문 열리는 중',open:'문 열림',closing:'문 닫히는 중'}[lift.phase]}`
  if(this.status.textContent!==label)this.status.textContent=label
  this.floorButtons.forEach((button,i)=>{
   button.disabled=lift.queue.includes(i)||lift.target===i||(lift.phase==='open'&&i===lift.floor)
   button.setAttribute('aria-pressed',String(i===lift.floor))
  })
 }
}
