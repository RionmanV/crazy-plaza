// 광장 WebSocket (/api/plaza/ws). HTTP로 입장(join)해 받은 토큰으로 붙고, 입력을 보내면
// 그 입력을 처리한 뒤의 프레임(shared/netsync.mjs: 주변만, 바뀐 칸만)을 돌려받습니다.
//
// 메시지 (JSON 글자):
//  서버 → 페이지: {t:'hello',build} 접속 직후 · {t:'f',...} 프레임 · {t:'expired'} 자리가 없어짐(다시 입장)
//   · {t:'replaced'} 다른 곳에서 로그인 · {t:'bye',reason} 서버가 내려감(업데이트)
//  페이지 → 서버: {t:'auth',token} 처음 한 번 · {t:'i',...입력} · {t:'resync'} 전체 다시 · {t:'leave'} 나가기
//
// 연결이 끊겨도 캐릭터는 room의 linger(45초) 동안 그대로 남고, 같은 토큰으로 다시 붙으면 이어집니다.
// {t:'leave'}(창 닫기, 나가기 버튼)만 바로 나갑니다.
import {WebSocketServer} from 'ws'

const tokenPattern=/^[A-Za-z0-9_-]{32}$/
const queueLimit=12
// 보내는 줄이 이만큼 밀리면(느린 회선) 이번 프레임은 건너뜁니다. 다음 프레임이 그만큼을 함께 보냅니다.
const backlog=256*1024

export function attachPlazaSocket(server,{plaza,allowed,build=null,path='/api/plaza/ws'}){
 const wss=new WebSocketServer({noServer:true,maxPayload:16*1024,clientTracking:true,
  // 큰 프레임(처음 접속 등)만 압축: 작은 변경분은 압축해도 거의 안 줄고 CPU만 씁니다.
  perMessageDeflate:{zlibDeflateOptions:{level:1,memLevel:7},serverMaxWindowBits:10,clientMaxWindowBits:10,threshold:1024,concurrencyLimit:4}})
 const byToken=new Map(),conns=new Map()
 const send=(ws,message)=>{if(ws.readyState===1)ws.send(JSON.stringify(message))}
 server.on('upgrade',(req,socket,head)=>{
  let pathname=''
  try{pathname=new URL(req.url,'http://localhost').pathname}catch{}
  if(pathname!==path){socket.destroy();return}
  if(!allowed(req)){socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return}
  wss.handleUpgrade(req,socket,head,ws=>connected(ws))
 })
 function end(conn,message,code,reason){
  send(conn.ws,message);conn.closed=true;conn.queue=[]
  try{conn.ws.close(code,reason)}catch{}
 }
 function frame(conn,options){
  const f=plaza.frame(conn.token,options)
  if(!f)return end(conn,{t:'expired'},4002,'expired')
  if(f.replaced)return end(conn,{t:'replaced'},4003,'replaced')
  send(conn.ws,f)
 }
 // Inputs in order, no closer than the room allows (it answers limited); one frame after them.
 function pump(conn){
  conn.timer=null
  let processed=false
  while(conn.queue.length&&!conn.closed){
   const result=plaza.input(conn.token,conn.queue[0],true)
   if(result?.limited){conn.timer=setTimeout(()=>pump(conn),12);break}
   conn.queue.shift()
   if(!result)return end(conn,{t:'expired'},4002,'expired')
   if(result.replaced)return end(conn,{t:'replaced'},4003,'replaced')
   if(!result.invalid)processed=true
  }
  if(processed&&!conn.closed&&conn.ws.bufferedAmount<backlog)frame(conn)
 }
 function connected(ws){
  const conn={ws,token:'',queue:[],timer:null,alive:true,closed:false}
  conns.set(ws,conn)
  ws.on('pong',()=>{conn.alive=true})
  ws.on('error',()=>{})
  send(ws,{t:'hello',build})
  const auth=setTimeout(()=>{if(!conn.token)end(conn,{t:'expired'},4001,'auth')},5000)
  ws.on('message',(data,binary)=>{
   if(binary||conn.closed)return
   const text=data.toString()
   let message
   try{message=JSON.parse(text)}catch{return end(conn,{t:'bad'},1007,'json')}
   if(!message||typeof message!=='object')return
   if(!conn.token){
    if(message.t!=='auth'||typeof message.token!=='string'||!tokenPattern.test(message.token))return end(conn,{t:'expired'},4001,'auth')
    clearTimeout(auth)
    conn.token=message.token
    // The same page reconnecting: the old connection goes.
    const old=byToken.get(conn.token)
    if(old&&old!==conn){old.closed=true;clearTimeout(old.timer);try{old.ws.close(4004,'moved')}catch{}}
    byToken.set(conn.token,conn)
    return frame(conn,{full:true})
   }
   if(message.t==='i'){
    // Same size rule as HTTP: 1 KB, except the phone's 차 좌석 settings.
    if(text.length>1024&&message.phone?.do!=='carSeats')return
    if(conn.queue.length>=queueLimit)conn.queue.shift()
    conn.queue.push(message)
    if(!conn.timer)pump(conn)
    return
   }
   if(message.t==='resync')return frame(conn,{full:true})
   if(message.t==='leave'){plaza.leave(conn.token);return end(conn,{t:'bye',reason:'leave'},1000,'leave')}
  })
  ws.on('close',()=>{
   conn.closed=true;clearTimeout(auth);clearTimeout(conn.timer);conns.delete(ws)
   if(byToken.get(conn.token)===conn)byToken.delete(conn.token)
  })
 }
 // 끊긴 줄 정리: 20초마다 확인해 응답이 없던 연결은 닫습니다 (캐릭터는 linger 동안 남음).
 const heartbeat=setInterval(()=>{
  for(const ws of wss.clients){
   const conn=conns.get(ws)
   if(!conn||!conn.alive){ws.terminate();continue}
   conn.alive=false
   try{ws.ping()}catch{}
  }
 },20000)
 heartbeat.unref?.()
 return {
  get size(){return wss.clients.size},
  // 서버가 내려갈 때: 모두에게 알리고 닫습니다 (페이지는 다시 붙고, 새 버전이면 새로고침).
  close(reason='restart'){
   clearInterval(heartbeat)
   for(const ws of wss.clients){send(ws,{t:'bye',reason});try{ws.close(1012,reason)}catch{}}
   setTimeout(()=>{for(const ws of wss.clients)ws.terminate()},500).unref?.()
   wss.close()
  },
 }
}
