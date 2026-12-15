// 광장 부하 시험: 로그인 없는 손님 봇 N명이 실제 게임처럼 입력을 보내고 상태를 받습니다.
// 사용: node tools/loadtest.mjs <주소> <봇 수> <초> [방식] [시작 간격 ms]
//  방식: ws (WebSocket, 지금 게임) · poll (HTTP 폴링, 새 프레임 형식) · legacy (네트워크 개편 전: 매번 전체)
//  예: node tools/loadtest.mjs http://127.0.0.1:18181 50 20 ws
// 봇은 계정이 없어서 DB에 아무것도 남기지 않고, 끝나면 나갑니다.
// 지연: 입력을 보내고 그 입력이 반영된 상태(ack)를 받기까지 걸린 시간.
import WebSocket from 'ws'
import {createMirror,applyFrame} from '../server/shared/netsync.mjs'

const [base='http://127.0.0.1:8080',botsArg='4',secondsArg='20',mode='ws',staggerArg='60']=process.argv.slice(2)
if(!['ws','poll','legacy'].includes(mode))throw new Error('방식은 ws, poll, legacy 중 하나')
const origin=new URL(base).origin,bots=Number(botsArg),seconds=Number(secondsArg),stagger=Number(staggerArg)
const headers={Origin:origin,'Content-Type':'application/json'}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const lat=[],statuses={},count=key=>{statuses[key]=(statuses[key]||0)+1}
let bytes=0,frames=0,fulls=0,playerCount=0,stop=false,measuring=false
const seen={players:0,cars:0}

// 봇의 손: 2초쯤마다 방향을 바꾸며 걷거나 뛰고, 가끔 주먹질.
function hands(){
 let x=0,z=1,yaw=Math.random()*6.28,run=false,sequence=0
 return ()=>{
  if(Math.random()<.05){x=Math.round(Math.random()*2-1);z=Math.round(Math.random()*2-1);run=Math.random()<.4}
  yaw+=(Math.random()-.5)*.3
  return {x,z,yaw:+yaw.toFixed(3),run,dodge:false,attack:Math.random()<.03,weapon:'fist',sequence:sequence++}
 }
}
function note(text,ms,first){
 if(!measuring)return
 frames++;bytes+=text.length
 if(ms!==undefined)lat.push(ms)
 if(first)try{playerCount=JSON.parse(text).playerCount??playerCount}catch{}
}

async function join(){
 let r
 try{r=await fetch(base+'/api/plaza/join',{method:'POST',headers,body:'{}'})}catch{count('join_error');return null}
 if(r.status!==201){count('join_'+r.status);await r.text();return null}
 return await r.json()
}

async function pollBot(i,entry){
 const auth={...headers,Authorization:'Bearer '+entry.token},next=hands(),mirror=createMirror()
 while(!stop){
  const command=next()
  if(mode==='poll')command.got=mirror.seq
  const t0=performance.now()
  try{
   const res=await fetch(base+'/api/plaza/input',{method:'POST',headers:auth,body:JSON.stringify(command),signal:AbortSignal.timeout(2500)})
   const text=await res.text(),ms=performance.now()-t0
   if(measuring)count(res.status)
   if(res.status===200){
    note(text,ms,i===0)
    if(mode==='poll'){
     const frame=JSON.parse(text)
     if(frame.full&&measuring)fulls++
     applyFrame(mirror,frame)
     if(i===0){seen.players=mirror.players.size;seen.cars=mirror.cars.size;playerCount=mirror.top.playerCount??playerCount}
    }
   }else if(res.status===401)break
   await sleep(Math.max(0,50-ms))
  }catch{count('timeout')}
 }
 await fetch(base+'/api/plaza/leave',{method:'POST',headers:auth}).catch(()=>{})
}

function socketBot(i,entry){
 return new Promise(done=>{
  const ws=new WebSocket(base.replace(/^http/,'ws')+'/api/plaza/ws',{headers:{Origin:origin},perMessageDeflate:true})
  const next=hands(),mirror=createMirror(),sentAt=new Map()
  let timer=null
  const finish=()=>{clearInterval(timer);done()}
  ws.on('open',()=>ws.send(JSON.stringify({t:'auth',token:entry.token})))
  ws.on('message',data=>{
   const text=data.toString(),message=JSON.parse(text)
   if(message.t!=='f'){if(message.t!=='hello'&&measuring)count('ws_'+message.t);return}
   if(message.full&&measuring)fulls++
   if(!applyFrame(mirror,message)&&measuring)count('어긋남')
   const ack=mirror.players.get(entry.id)?.ack,at=sentAt.get(ack)
   if(at!==undefined){sentAt.delete(ack);note(text,performance.now()-at,false)}else note(text,undefined,false)
   if(i===0){seen.players=mirror.players.size;seen.cars=mirror.cars.size;playerCount=mirror.top.playerCount??playerCount}
   if(!timer)timer=setInterval(()=>{
    if(stop){ws.send('{"t":"leave"}');ws.close();return}
    if(ws.bufferedAmount>4096)return
    const command=next()
    sentAt.set(command.sequence,performance.now())
    if(sentAt.size>40)sentAt.delete(sentAt.keys().next().value)
    ws.send(JSON.stringify({t:'i',...command}))
   },50)
  })
  ws.on('close',finish)
  ws.on('error',()=>{count('ws_error');finish()})
 })
}

async function bot(i){
 await sleep(i*stagger)
 const entry=await join()
 if(!entry)return
 if(mode==='ws')await socketBot(i,entry);else await pollBot(i,entry)
}

const runs=Array.from({length:bots},(_,i)=>bot(i))
await sleep(bots*stagger+3000)
measuring=true
const measureStart=Date.now()
await sleep(seconds*1000)
const measured=(Date.now()-measureStart)/1000
measuring=false;stop=true
await Promise.all(runs)
lat.sort((a,b)=>a-b)
const q=p=>lat.length?+lat[Math.min(lat.length-1,Math.floor(lat.length*p))].toFixed(0):null
console.log(JSON.stringify({
 방식:mode,봇:bots,광장인원:playerCount,측정초:+measured.toFixed(1),
 초당프레임:+(frames/measured).toFixed(1),봇당초당:+(frames/measured/bots).toFixed(1),
 지연ms:{p50:q(.5),p95:q(.95),p99:q(.99),최대:q(1)},
 평균프레임KB:frames?+(bytes/frames/1024).toFixed(2):0,봇당초당KB:+(bytes/measured/bots/1024).toFixed(1),
 전체프레임:fulls,첫봇이받는수:mode==='legacy'?null:seen,상태:statuses,
}))
