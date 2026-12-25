// Node 24+ can run our TS modules directly. Match Vite's extension resolution.
import fs from 'node:fs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import * as T from 'three'
registerHooks({resolve(spec,context,next){
 if(spec.startsWith('./')&&context.parentURL?.endsWith('.ts')&&!spec.includes('.ts'))spec+='.ts'
 return next(spec,context)
}})
const read=name=>JSON.parse(fs.readFileSync('public/'+name+'.json','utf8'))
const {height,initTerrain}=await import('../src/terrain.ts')
globalThis.fetch=async()=>new Response(fs.readFileSync('public/dem.bin'))
await initTerrain()
const {Player}=await import('../src/player.ts')
const {buildChunk,disposeChunk}=await import('../src/geometry.ts')
const city=read('index')
let buildings=0,estimates=0,roads=0
for(const key of city.chunks){
 const c=read('c/'+key)
 for(const b of c.buildings){
  assert.ok(b.h>0&&b.p.length>=3&&typeof b.estimated==='boolean')
  buildings++;if(b.estimated)estimates++
 }
 for(const r of c.roads){assert.ok(r.w>0&&r.p.length>1);roads++}
}
console.log({tiles:city.chunks.length,buildings,estimates,roads})
assert.ok(buildings>20000&&roads>40000)
const c=read('c/-1_1')
const gate=c.buildings.find(b=>b.id==='r5612148')
function centroid({p}){
 let x=0,z=0,A=0
 for(let i=0;i<p.length;i++){
  const [a,b]=p[i],[d,e]=p[(i+1)%p.length],q=a*e-b*d
  x+=(a+d)*q;z+=(b+e)*q;A+=q
 }
 return new T.Vector2(x/(3*A),z/(3*A))
}
const distance=centroid(gate).distanceTo(centroid(read('c/3_0').buildings.find(b=>b.id==='w129295802')))
assert.ok(Math.abs(distance-897.56)<.3)
console.log('Gate to St Demetrius (m)',distance)
const edge=[]
for(const i of [-1,0]){
 const group=buildChunk(read('c/'+i+'_1'),i,1,i===-1)
 const a=group.children[0].geometry.attributes.position
 const side=new Map()
 for(let n=0;n<32*32*6;n++){
  const x=a.getX(n),z=a.getZ(n)
  assert.ok(Math.abs(height(x,z)-a.getY(n))<.00002)
  if(x===0)side.set(z,a.getY(n))
 }
 edge.push(side)
 disposeChunk(group)
}
assert.equal(edge[0].size,33);assert.deepEqual(...edge)
globalThis.window=new EventTarget()
globalThis.document=new EventTarget()
globalThis.HTMLInputElement=class {}
globalThis.HTMLTextAreaElement=class {}
const camera=new T.PerspectiveCamera(),player=new Player(camera,{})
const key=(code,held=true)=>window.dispatchEvent(Object.assign(new Event(held?'keydown':'keyup'),{code}))
const tick=(frames=1)=>{for(let i=0;i<frames;i++)player.update(1/120,[c],true)}
const start=()=>{player.teleport(-54.3,348.6,-Math.atan2(.968,.25),0,0);tick()}
start();key('KeyD');tick(360)
const offset=Math.hypot(camera.position.x+54.3,camera.position.z-348.6)
assert.ok(Math.abs(offset-2.54)<.02)
key('KeyD',false);start()
const y=camera.position.y;key('Space');tick(57);const jump=camera.position.y-y
assert.ok(jump>1&&jump<1.2);tick(100);assert.ok(Math.abs(camera.position.y-y)<.01)
key('KeyW');tick(120)
for(const [run,speed] of [[false,1.5],[true,4.5]]){
 key('ShiftLeft',run);tick(60);const p=camera.position.clone();tick(120)
 assert.ok(Math.abs(Math.hypot(p.x-camera.position.x,p.z-camera.position.z)-speed)<.002)
}
tick(180);assert.ok(camera.position.x>-40)
console.log('Seam, DEM, walk, sprint, arch, pier and jump passed',{offset,jump})
