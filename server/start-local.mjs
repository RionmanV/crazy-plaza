import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

const base='http://127.0.0.1:5181'
const health='http://127.0.0.1:18080/api/health'
const page=process.argv.includes('editor')?'/map-editor.html':'/'
const open=!process.argv.includes('--no-open')
const children=[]

async function responds(url,check){
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(1100)})
  return response.ok&&await check(response)
 }catch{return false}
}
const healthy=response=>response.json().then(result=>result.ok===true&&result.local===true)
const apiReady=()=>responds(health,healthy)
const frontReady=()=>responds(base+'/map-editor.html',async response=>(await response.text()).includes('id="palette"'))

function start(args,env=process.env){
 const child=spawn(process.execPath,args,{stdio:'inherit',env,windowsHide:true})
 children.push(child)
 child.on('error',error=>console.error(error.message))
 return child
}
async function ready(check,child,message){
 for(let attempt=0;attempt<75;attempt++){
  if(await check())return
  if(child.exitCode!==null)break
  await delay(160)
 }
 throw new Error(message)
}
function close(){for(const child of children)if(child.exitCode===null)child.kill()}
process.once('SIGINT',()=>{close();process.exitCode=0})
process.once('SIGTERM',()=>close())

function launch(exe,args){
 return new Promise(resolve=>{
  const browser=spawn(exe,args,{stdio:'ignore',detached:true})
  browser.once('error',()=>resolve(false))
  browser.once('spawn',()=>{
   // Browsers with an existing window hand off the URL and exit. A new browser stays open.
   const timer=setTimeout(()=>{browser.unref();resolve(true)},1200)
   browser.once('exit',code=>{clearTimeout(timer);resolve(code===0)})
  })
 })
}

async function openBrowser(url){
 const folders=[process.env.PROGRAMFILES,process.env['PROGRAMFILES(X86)'],process.env.LOCALAPPDATA].filter(Boolean)
 const candidates=['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']
  .flatMap(name=>folders.map(folder=>join(folder,name)))
 for(const candidate of candidates){
  if(existsSync(candidate)&&await launch(candidate,[url]))return
 }
 const shell=process.env.ComSpec||'cmd.exe'
 if(!await launch(shell,['/d','/c','start','',url]))console.log(`브라우저에서 ${url}를 열어 주세요.`)
}

try{
 if(!await apiReady()){
  const watch=process.platform==='win32'||process.platform==='darwin'?['--watch-path=server/shared/map-layout.json','--watch-preserve-output']:['--watch']
  const api=start([...watch,'--env-file-if-exists=.env','server/dev-local.mjs'])
  await ready(apiReady,api,'로컬 API를 시작하지 못했어요. 위 오류를 확인해 주세요.')
 }
 if(!await frontReady()){
  const vite=start(['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5181','--strictPort'],{...process.env,CRAZY_PLAZA_LOCAL:'1'})
  await ready(frontReady,vite,'맵 편집기 화면을 시작하지 못했어요. 위 오류를 확인해 주세요.')
 }
 await ready(async()=>await apiReady()&&await responds(base+'/api/health',healthy),children.at(-1)??{exitCode:null},
  '5181에서 실행 중인 화면 서버가 로컬 API에 연결되지 않아요. 해당 서버를 종료한 뒤 다시 실행해 주세요.')
 console.log(`Crazy Plaza: ${base+page}`)
 if(open)await openBrowser(base+page)
}catch(error){
 close()
 console.error(error.message)
 process.exitCode=1
}
