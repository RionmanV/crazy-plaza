// 광장 WebSocket (server/game/socket.mjs): 입장 토큰으로 붙기, 입력 → 프레임, 재접속, 나가기.
import {memoryStoreForTests} from '../db/postgres.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {createAuthServer} from '../index.mjs'
import {createMirror,applyFrame} from '../shared/netsync.mjs'

const origin='http://localhost:5173'
async function start(){
 const server=createAuthServer({PUBLIC_ORIGIN:origin,CRAZY_PLAZA_BUILD:'test-build'},fetch,memoryStoreForTests())
 await new Promise(done=>server.listen(0,'127.0.0.1',done))
 const base=`127.0.0.1:${server.address().port}`
 const join=async()=>{
  const res=await fetch(`http://${base}/api/plaza/join`,{method:'POST',headers:{Origin:origin}})
  assert.equal(res.status,201)
  return await res.json()
 }
 // A socket that collects what comes in; next(t) waits for the next message of that kind.
 const open=(from=origin)=>new Promise((resolve,reject)=>{
  const ws=new WebSocket(`ws://${base}/api/plaza/ws`,{headers:{Origin:from}})
  const inbox=[],waiting=[]
  ws.on('message',data=>{
   const message=JSON.parse(data.toString())
   const i=waiting.findIndex(w=>w.t===message.t)
   if(i>=0)waiting.splice(i,1)[0].done(message);else inbox.push(message)
  })
  const next=t=>{const i=inbox.findIndex(m=>m.t===t);if(i>=0)return Promise.resolve(inbox.splice(i,1)[0]);return new Promise(done=>waiting.push({t,done}))}
  const closed=new Promise(done=>ws.on('close',(code)=>done(code)))
  ws.on('open',()=>resolve({ws,next,closed,send:m=>ws.send(JSON.stringify(m))}))
  ws.on('error',reject)
 })
 return {server,join,open,stop:()=>{server.closeAllConnections?.();server.close();server.emit('close')}}
}
const command=(sequence,more={})=>({t:'i',x:0,z:1,yaw:0,run:false,dodge:false,attack:false,weapon:'fist',sequence,...more})

test('a page joins over HTTP, then plays over the socket and gets frames back',async()=>{
 const {join,open,stop}=await start()
 try{
  const entry=await join()
  assert.equal(entry.build,'test-build')
  const s=await open()
  assert.deepEqual(await s.next('hello'),{t:'hello',build:'test-build'})
  s.send({t:'auth',token:entry.token})
  const mirror=createMirror()
  const first=await s.next('f')
  assert.equal(first.full,1)
  assert.equal(applyFrame(mirror,first),true)
  assert.ok(mirror.players.has(entry.id))
  const z=mirror.players.get(entry.id).z
  s.send(command(0))
  assert.equal(applyFrame(mirror,await s.next('f')),true)
  await new Promise(done=>setTimeout(done,250))
  s.send(command(1))
  assert.equal(applyFrame(mirror,await s.next('f')),true)
  const me=mirror.players.get(entry.id)
  assert.equal(me.ack,1)
  assert.ok(me.z>z,'walked forward')
  // Inputs sent too close together wait their turn instead of being dropped.
  s.send(command(2));s.send(command(3))
  assert.equal(applyFrame(mirror,await s.next('f')),true);const later=await s.next('f')
  assert.equal(applyFrame(mirror,later),true)
  assert.equal(mirror.players.get(entry.id).ack,3)
  // The connection drops (a phone switching apps) and comes back with the same token: still there.
  s.ws.terminate();await s.closed
  const again=await open()
  again.send({t:'auth',token:entry.token})
  const back=await again.next('f')
  assert.equal(back.full,1)
  assert.ok(back.players.u.some(p=>p.id===entry.id&&p.ack===3))
  // 나가기: gone at once.
  again.send({t:'leave'})
  await again.closed
  const after=await open()
  after.send({t:'auth',token:entry.token})
  assert.deepEqual(await after.next('expired'),{t:'expired'})
 }finally{stop()}
})

test('the socket refuses other sites and unknown tokens',async()=>{
 const {open,stop}=await start()
 try{
  await assert.rejects(open('https://evil.example'))
  const s=await open()
  s.send({t:'auth',token:'x'.repeat(32)})
  assert.deepEqual(await s.next('expired'),{t:'expired'})
  assert.equal(await s.closed,4002)
 }finally{stop()}
})
