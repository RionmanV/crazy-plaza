// 로컬 실행용 서버 (로컬실행.cmd가 띄웁니다): PostgreSQL 없이 메모리 저장소로 돌고,
// 끄면 계정·골드는 사라집니다. 이 PC에서 들어온 사람은 모두 관리자라 /goto x z 같은
// 명령어로 바로 둘러볼 수 있습니다. 운영 서버(server/index.mjs)와는 관계없습니다.
import {createAuthServer} from './index.mjs'
import {memoryStoreForTests} from './db/postgres.mjs'
import {createAdminServer} from './admin.mjs'

const base=memoryStoreForTests()
const admin=value=>{if(value&&typeof value==='object'&&'id' in value&&'guest' in value)value.role='SUPER_ADMIN';return value}
const store=new Proxy(base,{get(target,key){
 const f=target[key]
 if(typeof f!=='function')return f
 return (...args)=>{const result=f.apply(target,args);return result&&typeof result.then==='function'?result.then(admin):admin(result)}
}})
const port=18080
const server=createAuthServer({...process.env,NODE_ENV:'development',PUBLIC_ORIGIN:'http://127.0.0.1:5181'},fetch,store,{localAliases:true})
server.listen(port,'127.0.0.1',()=>console.log(`로컬 API 서버 실행 중 (127.0.0.1:${port}, 메모리 저장소, 모두 관리자)`))
const adminPort=8090
const localAdmin=createAdminServer({store,plaza:server.plaza,music:server.music,port:adminPort})
localAdmin.listen(adminPort,'127.0.0.1',()=>console.log(`로컬 관리자 API 실행 중 (127.0.0.1:${adminPort})`))
