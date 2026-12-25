import * as T from 'three'
import { Batch, at, triangulate, dist, mix } from './batch'
import type { Chunk, Building, Point } from './types'
import {height} from './terrain'
import {land, roads} from './surfaces'
import {landmark} from './landmarks'

const plaster=[0xefe9df,0xe7e2d9,0xf3f1e9,0xe4ddca,0xd4d3cb,0xe3d5bc,0xf4f3ec]
const slate=[0x868988,0x939898,0xa7a39c,0x8c8580]
function structure(m:Batch,b:Building,near:boolean){
  const {p,holes}=b
  if(p.length<3)return
  let base=-Infinity,low=Infinity
  for(const a of p){const y=height(...a);base=Math.max(y,base);low=Math.min(low,y)}
  if(landmark(m,b,base,low))return
  const hash=Math.abs(Math.floor(p[0][0]*31+p[0][1]*13))
  const top=base+b.h
  const sparse=/^(garage|garages|shed|hut|warehouse|industrial|barn|hangar|service)$/.test(b.type??'')
  const col=sparse?0xcccac4:plaster[hash%plaster.length]
  const floors=Math.max(1,Math.round((b as Building&{levels?:number}).levels??(b.h-.55)/3.2))
  const pitch=b.roof??(b.type==='house'||b.type==='detached'?'gabled':'flat')
  const hip=/^(hipped|pyramidal|gabled|half-hipped|tent)$/.test(pitch)&&p.length===4&&!holes?.length
  const ridge=hip?Math.min(b.h*.25,Math.min(dist(p[0],p[1]),dist(p[0],p[3]))*.28,4):0
  const wallTop=top-ridge
  for(const ring of [p,...holes??[]]){
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length],len=dist(a,c)
      const bays=!sparse&&len>2.65&&b.h>2.7?Math.max(1,Math.round(len/3.3)):0
      m.wall(a,c,low-.8,wallTop,col,bays,floors,base)
      if(near&&len>1.5){
        const dx=(c[1]-a[1])*.11/len,dz=(a[0]-c[0])*.11/len
        const l:Point=[a[0]+dx,a[1]+dz],r:Point=[c[0]+dx,c[1]+dz]
        const u:Point=[a[0]-dx,a[1]-dz],v:Point=[c[0]-dx,c[1]-dz]
        m.wall(l,r,wallTop-.2,wallTop+.028,0xd3cfc6)
        m.wall(u,v,wallTop-.2,wallTop+.028,0xd3cfc6)
        m.quad(at(l,wallTop+.028),at(r,wallTop+.028),at(v,wallTop+.028),at(u,wallTop+.028),0xaba9a4)
      }
    }
  }
  if(hip){
    const shift=dist(p[0],p[1])>dist(p[1],p[2])?1:0
    const [a,c,d,e]=[0,1,2,3].map(i=>p[(shift+i)%4])
    const r=mix(a,c,.5),s=mix(d,e,.5)
    const inset=pitch==='pyramidal'?.5:pitch==='gabled'?0:.22
    const x=at(mix(r,s,inset),top),z=at(mix(s,r,inset),top)
    const roof=slate[hash%slate.length]
    m.tri(at(a,wallTop),at(c,wallTop),x,inset?roof:col)
    m.tri(at(d,wallTop),at(e,wallTop),z,inset?roof:col)
    m.quad(at(c,wallTop),at(d,wallTop),z,x,roof)
    m.quad(at(e,wallTop),at(a,wallTop),x,z,roof)
  }else triangulate(p,holes,(a,c,d)=>m.tri(at(a,top),at(c,top),at(d,top),0xafaead))
}

export const bark=new T.CylinderGeometry(.13,.21,1,6)
export const leaf=new T.DodecahedronGeometry(1,0)
export const canopy=new T.MeshLambertMaterial({flatShading:true})
export const trunk=new T.MeshLambertMaterial({color:0x817462})
const green=[0x91a66d,0x889d72,0x788f65,0xa4ad7e,0x799273]
function inside(p:Point[],x:number,z:number){
  let odd=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)odd=!odd
  }
  return odd
}
function vegetation(group:T.Group,data:Chunk,ix:number,iz:number,near:boolean){
  const points=data.trees.slice()
  let seed=((ix*137+iz)*39901)|0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296
  const areas=data.areas.filter(a=>a.type==='forest'||a.type==='park')
  for(const {p,holes,type} of areas){
    const step=type==='park'?14:8
    for(let i=0;i<256;i+=step)for(let j=0;j<256;j+=step){
      const x=ix*256+i+rand()*step,z=iz*256+j+rand()*step
      if(!inside(p,x,z)||holes?.some(r=>inside(r,x,z))||data.buildings.some(b=>inside(b.p,x,z)))continue
      if(data.roads.some(r=>r.p.some(([u,v],k)=>{
        if(!k)return false
        const dx=r.p[k-1][0]-u,dz=r.p[k-1][1]-v
        const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
        return (u+dx*t-x)**2+(v+dz*t-z)**2<(r.w*.5+1.6)**2
      })))continue
      points.push([x,z])
    }
  }
  if(!points.length)return
  const crowns=new T.InstancedMesh(leaf,canopy,points.length)
  const trunks=near?new T.InstancedMesh(bark,trunk,points.length):null
  const mat=new T.Matrix4(),color=new T.Color()
  points.forEach(([x,z],i)=>{
    const y=height(x,z),h=5.5+rand()*6,r=h*(.22+rand()*.096)
    trunks?.setMatrixAt(i,mat.makeScale(1,h*.61,1).setPosition(x,y+h*.29,z))
    crowns.setMatrixAt(i,mat.makeScale(r,h*.39,r*.94).setPosition(x,y+h*.67,z))
    crowns.setColorAt(i,color.setHex(green[Math.floor(rand()*green.length)]))
  })
  crowns.castShadow=near;crowns.receiveShadow=true
  group.add(crowns)
  if(trunks)group.add(trunks)
}

export function buildChunk(data:Chunk,ix:number,iz:number,near:boolean){
  const group=new T.Group()
  const ground=new Batch(),walls=new Batch(near)
  land(ground,ix,iz,data)
  roads(ground,data,near)
  ground.attach(group,false)
  for(const b of data.buildings)structure(walls,b,near)
  walls.attach(group,near)
  vegetation(group,data,ix,iz,near)
  return group
}
export function disposeChunk(group:T.Group){
  for(const child of group.children){
    if(child instanceof T.InstancedMesh)child.dispose()
    else if(child instanceof T.Mesh)child.geometry.dispose()
  }
  group.clear()
}
