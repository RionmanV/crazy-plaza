import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,createHash} from 'node:crypto'
import {createPostgresStore} from '../db/postgres.mjs'

test('PostgreSQL: atomic first reward, persistent sessions and app permissions',
 {skip:!process.env.TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.TEST_DATABASE_URL)
 assert.match(url.pathname,/_test$/,'Use an isolated database whose name ends with _test')
 const store=await createPostgresStore(url.href)
 const subject='test-'+randomBytes(20).toString('hex')
 const profile={sub:subject,email:subject+'@example.test',name:'테스트'}
 const hashes=[1,2].map(()=>createHash('sha256').update(randomBytes(32)).digest('hex'))
 try {
  await Promise.all(hashes.map(hash=>store.createSession(hash,profile)))
  const a=await store.session(hashes[0]),b=await store.session(hashes[1])
  assert.equal(a.id,b.id);assert.equal(a.gold,'1000');assert.equal(b.role,'USER')
  const items=await store.inventory(a.id)
  assert.equal(items.characters.length,1);assert.equal(items.weapons.length,1)
  const second=await createPostgresStore(url.href)
  try{assert.equal((await second.session(hashes[0])).id,a.id)}finally{await second.close()}
  await store.nickname(a.id,'T'+randomBytes(4).toString('hex'))
  await assert.rejects(()=>store.nickname(a.id,'second'),{code:'22023'})
  const {Pool}=await import('pg');const pool=new Pool({connectionString:url.href})
  try{
   await assert.rejects(()=>pool.query('UPDATE plaza.profiles SET gold=999999 WHERE user_id=$1',[a.id]),{code:'42501'})
   await assert.rejects(()=>pool.query("UPDATE plaza.user_roles SET role='SUPER_ADMIN' WHERE user_id=$1",[a.id]),{code:'42501'})
  }finally{await pool.end()}
  await store.revoke(hashes[0]);assert.equal(await store.session(hashes[0]),null)
 }finally{await store.close()}
})

