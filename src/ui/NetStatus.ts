import type {PlazaNetwork} from '../net/Network'

// 서버 업데이트 중 · 새 버전으로 새로고침 같은 안내 (화면 위 가운데).
export function connectNetNotice(network:PlazaNetwork){
 const box=document.createElement('div')
 box.className='net-notice'
 box.hidden=true
 Object.assign(box.style,{position:'fixed',top:'14px',left:'50%',transform:'translateX(-50%)',zIndex:'60',padding:'8px 16px',borderRadius:'10px',
  background:'rgba(32,28,22,.88)',color:'#fff4d6',font:'600 14px/1.4 system-ui,sans-serif',pointerEvents:'none',boxShadow:'0 4px 14px rgba(0,0,0,.3)',whiteSpace:'nowrap'})
 document.body.append(box)
 network.onNotice=text=>{box.hidden=!text;box.textContent=text??''}
}

// 디버그 화면: 주소 끝에 ?net 을 붙이면 왼쪽 아래에 통신 상태가 나옵니다.
// 통신 방식, 초당 받은 프레임·데이터, 보낸 입력, 주변에서 받은 사람·차 수, 그리고 "전체 다시 받기".
// 콘솔에서는 plazaNet 으로 전체 상태를 볼 수 있습니다.
export function connectNetDebug(network:PlazaNetwork){
 if(!new URLSearchParams(location.search).has('net'))return
 const box=document.createElement('div')
 Object.assign(box.style,{position:'fixed',left:'10px',bottom:'10px',zIndex:'70',padding:'8px 10px',borderRadius:'8px',background:'rgba(10,14,20,.82)',
  color:'#d8f3ff',font:'12px/1.45 ui-monospace,Consolas,monospace'})
 const text=document.createElement('pre')
 text.style.margin='0 0 6px'
 const button=document.createElement('button')
 button.type='button'
 button.textContent='전체 다시 받기'
 button.addEventListener('click',()=>network.resync())
 box.append(text,button)
 document.body.append(box)
 ;(window as unknown as {plazaNet:PlazaNetwork}).plazaNet=network
 let last={...network.stats,at:performance.now()}
 setInterval(()=>{
  const now=performance.now(),s=network.stats,seconds=Math.max(.001,(now-last.at)/1000)
  text.textContent=[
   `통신: ${network.transport==='socket'?'WebSocket':'HTTP 폴링'} · ${network.state}`,
   `받음: ${((s.frames-last.frames)/seconds).toFixed(1)}회/초 · ${((s.bytes-last.bytes)/1024/seconds).toFixed(1)} KB/초 (압축 전)`,
   `보냄: ${((s.sent-last.sent)/seconds).toFixed(1)}회/초 · 전체 프레임 ${s.full}번`,
   `주변: 사람 ${network.players.length} · 차 ${network.cars.length} · 지도에만 ${network.far.length}`,
  ].join('\n')
  last={...s,at:now}
 },1000)
}
