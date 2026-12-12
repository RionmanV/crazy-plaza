// Length of an MP3 in seconds, read from its bytes: skips an ID3v2 tag, reads the first MPEG frame
// header, and uses the Xing/Info or VBRI frame count when there is one (VBR), otherwise the bit
// rate (CBR). Returns 0 when it cannot tell.
const rates={
 1:{1:[0,32,64,96,128,160,192,224,256,288,320,352,384,416,448],2:[0,32,48,56,64,80,96,112,128,160,192,224,256,320,384],3:[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]},
 2:{1:[0,32,48,56,64,80,96,112,128,144,160,176,192,224,256],2:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160],3:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]},
}
const samplings={3:[44100,48000,32000],2:[22050,24000,16000],0:[11025,12000,8000]}
export function mp3Seconds(bytes){
 let at=0
 if(bytes.length>10&&bytes.toString('latin1',0,3)==='ID3')at=10+((bytes[6]&127)<<21|(bytes[7]&127)<<14|(bytes[8]&127)<<7|bytes[9]&127)
 for(const limit=Math.min(bytes.length-4,at+65536);at<limit;at++){
  if(bytes[at]!==255||(bytes[at+1]&0xe0)!==0xe0)continue
  const versionBits=bytes[at+1]>>3&3,layerBits=bytes[at+1]>>1&3
  const version=versionBits===3?1:2,layer=4-layerBits,rate=bytes[at+2]>>4,sampling=bytes[at+2]>>2&3
  if(versionBits===1||layerBits===0||rate===0||rate===15||sampling===3)continue
  const kbps=rates[version][layer][rate],hz=samplings[versionBits][sampling]
  const perFrame=layer===1?384:layer===3&&version===2?576:1152
  const mono=(bytes[at+3]>>6)===3
  const side=layer!==3?0:version===1?(mono?17:32):(mono?9:17)
  for(const tag of ['Xing','Info']){
   const spot=at+4+side
   if(bytes.toString('latin1',spot,spot+4)===tag&&bytes[spot+7]&1)return bytes.readUInt32BE(spot+8)*perFrame/hz
  }
  if(bytes.toString('latin1',at+36,at+40)==='VBRI')return bytes.readUInt32BE(at+36+14)*perFrame/hz
  return (bytes.length-at)*8/(kbps*1000)
 }
 return 0
}
