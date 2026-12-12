import {createReadStream} from 'node:fs'
import {mkdir,readFile,rename,stat,unlink,writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'

import {mp3Seconds} from './mp3length.mjs'

const winterPlaylistVersion=2
const extraCarols=[
 ['angels-we-have-heard','Angels We Have Heard on High',145.51],
 ['midnight-clear','It Came Upon a Midnight Clear',265.59],
 ['oh-holy-night','Oh Holy Night',242.16],
 ['bethlehem','Oh, Little Town of Bethlehem',106.53],
 ['what-child-is-this','What Child Is This',139.86],
]
// seconds: each bundled file's length (measured with mp3Seconds), so the server can keep one
// shared clock for the whole plaza without reading the web folder.
const carols=[
 ['jingle-bells','Jingle Bells (Calm)',142.05],
 ['deck-the-halls','Deck the Halls A',247.51],
 ['silent-night','Silent Night',131.21],
 ['o-christmas-tree','Oh, Christmas Tree',49.15],
 ['we-wish-you','We Wish You a Merry Christmas',138.03],
 ...extraCarols,
].map(([id,title,seconds])=>({id,title,seconds,url:`/music/${id}.mp3`,artist:'Kevin MacLeod'}))
const fail=(status,message)=>Object.assign(new Error(message),{status})
const maxUpload=16*1024*1024
const mp3=bytes=>bytes.length>1024&&(bytes.subarray(0,3).toString()==='ID3'||bytes[0]===255&&(bytes[1]&0xe6)===0xe2)

export function createMusic(directory){
 const manifest=join(directory,'music.json')
 let state={uploads:[],playlist:carols.map(track=>track.id),winterPlaylistVersion}
 let pending
 const load=()=>pending??=readFile(manifest,'utf8').catch(error=>{
  if(error.code==='ENOENT')return null
  throw error
 }).then(async data=>{
  if(data===null)return
  const saved=JSON.parse(data)
  if(saved.winterPlaylistVersion===winterPlaylistVersion)state=saved
  else await commit({...saved,winterPlaylistVersion,playlist:[...new Set([...saved.playlist,...extraCarols.map(([id])=>id)])]})
 }).catch(error=>{pending=undefined;throw error})
 // Older uploads were saved without a length: measure them once from the stored file.
 let measured
 const measure=()=>measured??=Promise.all(state.uploads.filter(track=>!track.seconds).map(async track=>{
  try{track.seconds=mp3Seconds(await readFile(join(directory,track.id+'.mp3')))}catch{track.seconds=0}
 })).finally(()=>{measured=undefined})
 const snapshot=async(time=Date.now())=>{
  await load();await measure()
  const library=[...carols,...state.uploads]
  const playlist=state.playlist.map(id=>library.find(track=>track.id===id)).filter(Boolean)
  return {library,playlist,now:nowPlaying(playlist,time)}
 }
 let queue=Promise.resolve()
 const change=work=>{
  const next=queue.then(async()=>{await load();await work();return snapshot()})
  queue=next.catch(()=>{})
  return next
 }
 async function commit(next){
  await mkdir(directory,{recursive:true})
  const temp=manifest+'.next'
  await writeFile(temp,JSON.stringify(next))
  await rename(temp,manifest)
  state=next
 }
 async function upload(request,title){
  title=title?.trim()
  if(!title||title.length>100)throw fail(400,'곡 제목을 1~100자로 입력해 주세요.')
  if(request.headers['content-type']!=='audio/mpeg')throw fail(415,'MP3 파일을 골라 주세요.')
  const size=Number(request.headers['content-length'])
  if(!Number.isSafeInteger(size)||size<=1024||size>maxUpload)throw fail(413,'MP3 파일은 16MB까지 올릴 수 있어요.')
  const parts=[]
  for await(const part of request)parts.push(part)
  const bytes=Buffer.concat(parts)
  if(!mp3(bytes))throw fail(400,'읽을 수 있는 MP3 파일을 골라 주세요.')
  return change(async()=>{
   if(state.uploads.length>=100)throw fail(409,'노래 모음에는 업로드한 곡을 100개까지 보관할 수 있어요.')
   const id=randomUUID(),url=`/api/music/audio/${id}.mp3`,file=join(directory,id+'.mp3')
   await mkdir(directory,{recursive:true})
   await writeFile(file,bytes,{flag:'wx'})
   try{await commit({...state,uploads:[...state.uploads,{id,title,url,seconds:mp3Seconds(bytes)}],playlist:[...state.playlist,id]})}
   catch(error){await unlink(file).catch(()=>{});throw error}
  })
 }
 function edit(action,id,direction){
  return change(async()=>{
   if(![...carols,...state.uploads].some(track=>track.id===id))throw fail(404,'노래 모음에 없는 곡이에요.')
   const playlist=[...state.playlist],index=playlist.indexOf(id)
   if(action==='add'){if(index<0)playlist.push(id)}
   else if(action==='remove'){if(index>=0)playlist.splice(index,1)}
   else if(action==='move'&&(direction===1||direction===-1)){
    const next=index+direction
    if(index>=0&&next>=0&&next<playlist.length){playlist.splice(index,1);playlist.splice(next,0,id)}
   }else throw fail(400,'재생목록에 적용할 작업이 올바르지 않아요.')
   await commit({...state,playlist})
  })
 }
 async function audio(id,request,response){
  await load()
  if(!state.uploads.some(track=>track.id===id))return false
  const file=join(directory,id+'.mp3'),{size}=await stat(file)
  const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers.range??'')
  const start=range?Number(range[1]):0,end=range?.[2]?Math.min(size-1,Number(range[2])):size-1
  if(start>end){response.writeHead(416,{'Content-Range':`bytes */${size}`}).end();return true}
  const headers={'Content-Type':'audio/mpeg','Content-Length':end-start+1,'Accept-Ranges':'bytes','Cache-Control':'public, max-age=86400'}
  if(range)headers['Content-Range']=`bytes ${start}-${end}/${size}`
  response.writeHead(range?206:200,headers)
  if(request.method==='HEAD')response.end()
  else await pipeline(createReadStream(file,{start,end}),response).catch(error=>{if(!response.destroyed)throw error})
  return true
 }
 return {snapshot,upload,edit,audio}
}
// The plaza radio: everyone hears the same song at the same spot. The playlist loops on a clock
// that counts from 1970, so any server (or a restart) agrees on what is playing right now.
export function nowPlaying(playlist,time=Date.now()){
 const tracks=playlist.filter(track=>track.seconds>1)
 const total=tracks.reduce((sum,track)=>sum+track.seconds,0)
 if(!total)return null
 let left=(time/1000)%total
 for(const track of tracks){
  if(left<track.seconds)return {id:track.id,title:track.title,offset:left,seconds:track.seconds,at:time}
  left-=track.seconds
 }
 return null
}
