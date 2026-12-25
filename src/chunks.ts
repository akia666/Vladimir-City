import {addSigns} from './signs'
import type {Scene,Group,Vector3} from 'three'
import {unpack} from './transfer'
import {disposeChunk} from './geometry'
import type {Chunk} from './types'
type Cell={key:string,i:number,j:number,d:number,near:boolean,data?:Chunk,group?:Group,detail?:boolean}
export class ChunkManager{
 private worker=new Worker(new URL('./loader.worker.ts',import.meta.url),{type:'module'})
 private known:Set<string>
 private pending=new Set<string>()
 private cells:Cell[]=[]
 private dirty=false
 private last=''
 private scene:Scene
 radius=540
 local:Chunk[]=[]
 visible:Chunk[]=[]
 ready=false
 errors=new Set<string>()
 get count(){return this.visible.length}
 get total(){return this.cells.length}
 constructor(scene:Scene,keys:string[]){
  this.scene=scene
  this.known=new Set(keys)
  this.worker.onmessage=({data:{key,data,error,parts,near}})=>{
   this.pending.delete(key)
   const cell=this.cells.find(c=>c.key===key)
   if(error)this.errors.add(key)
   if(!cell)return
   if(cell.group){this.scene.remove(cell.group);disposeChunk(cell.group)}
   cell.group=unpack(parts);cell.detail=near;cell.data=data
   if(near)addSigns(cell.group,data)
   this.scene.add(cell.group)
   this.dirty=true
  }
 }
 update({x,z}:Vector3){
  const k=[Math.floor(x/32),Math.floor(z/32),this.radius].join()
  let changed=this.dirty;this.dirty=false
  if(k!==this.last){
   this.last=k
   const old=new Map(this.cells.map(c=>[c.key,c]))
   this.cells=[]
   const r=this.radius+62
   for(let i=Math.floor((x-r)/256);i<=Math.floor((x+r)/256);i++)
    for(let j=Math.floor((z-r)/256);j<=Math.floor((z+r)/256);j++){
     const d=Math.hypot(Math.max(0,Math.abs(i*256+128-x)-128),Math.max(0,Math.abs(j*256+128-z)-128))
     if(d>r)continue
     const key=i+'_'+j,near=d<205
     const c:Cell=old.get(key)??{key,i,j,d,near}
     old.delete(key)
     c.d=d;c.near=near
     this.cells.push(c)
    }
   for(const c of old.values())if(c.group){this.scene.remove(c.group);disposeChunk(c.group)}
   this.cells.sort((a,b)=>a.d-b.d)
   changed=true
  }
  for(const c of this.cells){
   if(this.pending.size>=8)break
   if(c.detail!==c.near&&!this.pending.has(c.key)){
    this.pending.add(c.key)
    this.worker.postMessage({key:c.key,i:c.i,j:c.j,near:c.near,known:this.known.has(c.key)})
   }
  }
  if(changed){
   this.visible=this.cells.filter(c=>c.group).map(c=>c.data!)
   this.local=this.cells.filter(c=>c.group&&c.near).map(c=>c.data!)
   this.ready=this.cells.every(c=>c.d>110||!!c.group)
  }
  return changed
 }
}
