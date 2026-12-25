import {initTerrain} from './terrain'
import {buildChunk} from './geometry'
import {pack} from './transfer'
import type {Chunk} from './types'
const cache=new Map<string,Chunk>()
const terrain=initTerrain()
self.onmessage=async({data:{key,i,j,near,known}})=>{
 let data=cache.get(key),error=false
 await terrain
 if(!data&&known){
  try{
   const r=await fetch(import.meta.env.BASE_URL+'c/'+key+'.json?v='+import.meta.env.VITE_CITY_VERSION)
   if(!r.ok)throw Error(r.statusText)
   data=await r.json() as Chunk
   cache.set(key,data)
   if(cache.size>240)cache.delete(cache.keys().next().value!)
  }catch{error=true}
 }
 data??={buildings:[],areas:[],roads:[],trees:[]}
 const buffers:ArrayBuffer[]=[]
 const parts=pack(buildChunk(data,i,j,near),buffers)
 self.postMessage({key,data,error,parts,near},{transfer:buffers})
}
