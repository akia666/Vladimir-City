import * as T from 'three'
import { Batch, at, triangulate, dist, mix } from './batch'
import type { Chunk, Building, Point } from './types'
import {height} from './terrain'
import {land, roads} from './surfaces'
import {landmark} from './landmarks'

const plaster=[0xebdec8,0xd3c8b7,0xf0efdc,0xdfc79e,0xb5c7bf,0xe5bd9e,0xe1dccd]
const slate=[0x677777,0x79918d,0x91786e,0x82594d,0x566879]
type Metadata=Building&{material?:string,colour?:string,roofColour?:string,year?:string,levels?:number}
function pigment(text:string|undefined,fallback:number){
  if(!text)return fallback
  const key=text.trim().toLowerCase().replace(/[_ -]/g,'')
  if(/^#([a-f0-9]{3}|[a-f0-9]{6})$/.test(key))return new T.Color(key).getHex()
  const value=T.Color.NAMES[key as keyof typeof T.Color.NAMES]
  return typeof value==='number'?new T.Color(value).lerp(new T.Color(fallback),.33).getHex():fallback
}
function details(m:Batch,a:Point,b:Point,bays:number,floors:number,base:number,top:number,apartments:boolean,sign:number,entry:boolean){
  const len=dist(a,b),w=len/bays,h=(top-base)/floors
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
  const pt=(s:number,t:number):Point=>[a[0]+s*dx+sign*t*dz,a[1]+s*dz-sign*t*dx]
  const slab=(s:number,r:number,d:number,y:number)=>{
    const l=pt(s-r,0),u=pt(s+r,0),v=pt(s+r,d),k=pt(s-r,d)
    m.quad(at(l,y),at(u,y),at(v,y),at(k,y),0xc7c0b4)
    m.wall(k,v,y-.14,y,0xb9b4a8)
    m.wall(k,l,y-.14,y,0xc0bcb2)
    m.wall(v,u,y-.14,y,0xc0bcb2)
    return [l,k,v,u]
  }
  if(entry&&h>2.65){
    const s=(Math.floor(bays*.5)+.5)*w
    const bottom=height(...pt(s,0))
    m.wall(pt(s-1.11,.04),pt(s+1.11,.04),bottom-.25,base+h*.875,0xcec4af)
    m.wall(pt(s-.85,.08),pt(s+.85,.08),bottom,base+2.35,0x474846)
    for(const k of [-.39,.39])m.wall(pt(s+k-.31,.11),pt(s+k+.31,.11),bottom+.35,base+2.2,0x617786)
    slab(s,1.22,.96,base+2.58)
  }
  if(!apartments||len<14||h<2.1)return
  for(let i=1;i<bays-1;i+=4)for(let f=1;f<Math.min(32,floors);f++){
    const s=(i+.5)*w,y=base+f*h+.19
    const rail=slab(s,w*.42,1.01,y)
    const tint=(i+f)%4===0?0xb7b8ab:0xd9d8d1
    for(let k=0;k<3;k++){
      m.wall(rail[k],rail[k+1],y,y+.89,tint)
      m.wall(rail[k],rail[k+1],y+.89,y+.96,0x515e61)
    }
    m.wall(rail[1],rail[2],y+.96,y+1.06,0x7d8786)
  }
}
function structure(m:Batch,b:Metadata,near:boolean){
  const {p,holes}=b
  if(p.length<3)return
  let base=-Infinity,low=Infinity
  for(const a of p){const y=height(...a);base=Math.max(y,base);low=Math.min(low,y)}
  if(landmark(m,b,base,low))return
  const hash=Math.abs(Math.floor(p[0][0]*31+p[0][1]*13))
  const top=base+b.h
  const sparse=/^(garage|garages|shed|hut|warehouse|industrial|barn|hangar|service)$/.test(b.type??'')
  const floors=Math.max(1,Math.round(b.levels??(b.h-.55)/3.2))
  const built=parseInt(b.year??'',10)
  const apartment=/^(apartments|residential|dormitory)$/.test(b.type??'')||(!sparse&&b.type==='yes'&&floors>=5)
  const house=/^(house|detached|semidetached_house|cabin)$/.test(b.type??'')
  const historic=built?built<1945:!house&&!sparse&&floors<4&&Math.hypot(...p[0])<1550
  const office=/^(office|retail|commercial|supermarket)$/.test(b.type??'')
  const style=historic?1:office?2:house?3:0
  const material=b.material?.toLowerCase()??(house&&hash%3===0?'wood':apartment&&!historic&&hash%3!==0?'concrete':hash%4===0?'brick':'plaster')
  const finish=/brick|masonry/.test(material)?2:/concrete|panel/.test(material)?3:/wood|timber|log/.test(material)?4:1
  const colour=finish===2?[0xb27659,0xcdab83,0xcebba8,0xa46149][hash%4]:finish===3?[0xb8b7ad,0xd3cfc1,0xc5c3b9][hash%3]:finish===4?[0x967965,0xa79c75,0x71928c][hash%3]:sparse?0xb4b3ad:plaster[hash%plaster.length]
  const col=pigment(b.colour,colour)
  const pitch=b.roof??(house?'gabled':historic?'hipped':'flat')
  const hip=/^(hipped|pyramidal|gabled|half-hipped|tent)$/.test(pitch)&&p.length===4&&!holes?.length
  const ridge=hip?Math.min(b.h*.25,Math.min(dist(p[0],p[1]),dist(p[0],p[3]))*.28,4):0
  const wallTop=top-ridge
  const roof=pigment(b.roofColour,hip?slate[hash%slate.length]:[0x858985,0x969484,0x93938f][hash%3])
  let longest=0
  for(let i=0;i<p.length;i++)if(dist(p[i],p[(i+1)%p.length])>dist(p[longest],p[(longest+1)%p.length]))longest=i
  for(const ring of [p,...holes??[]]){
    const sign=Math.sign(ring.reduce((sum,[x,z],i)=>sum+x*ring[(i+1)%ring.length][1]-z*ring[(i+1)%ring.length][0],0))*(ring===p?1:-1)
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length],len=dist(a,c)
      const bays=!sparse&&len>2.65&&b.h>2.7?Math.max(1,Math.round(len/(historic?2.9:house?3:3.35))):0
      m.surface=near?style*8+finish:0
      m.wall(a,c,low-.8,wallTop,col,bays,floors,base)
      m.surface=0
      if(near&&bays>1&&ring===p)details(m,a,c,bays,floors,base,wallTop,apartment&&!historic,sign,i===longest)
      if(near&&len>1.5){
        const dx=(c[1]-a[1])*.11/len,dz=(a[0]-c[0])*.11/len
        const l:Point=[a[0]+dx,a[1]+dz],r:Point=[c[0]+dx,c[1]+dz]
        const u:Point=[a[0]-dx,a[1]-dz],v:Point=[c[0]-dx,c[1]-dz]
        m.wall(l,r,wallTop-.2,wallTop+.028,0xd3cfc6)
        m.wall(u,v,wallTop-.2,wallTop+.028,0xd3cfc6)
        m.quad(at(l,wallTop+.028),at(r,wallTop+.028),at(v,wallTop+.028),at(u,wallTop+.028),0xaba9a4)
        if(historic){
          const out=sign>0?[l,r]:[u,v]
          for(let f=1;f<floors;f++){
            const y=base+(wallTop-base)*f/floors
            m.wall(out[0],out[1],y-.105,y+.095,0xf5ebd7)
            m.quad(at(out[0],y+.095),at(out[1],y+.095),at(c,y+.095),at(a,y+.095),0xc3bbaa)
          }
        }
      }
    }
  }
  m.surface=near?48:0
  if(hip){
    const shift=dist(p[0],p[1])>dist(p[1],p[2])?1:0
    const [a,c,d,e]=[0,1,2,3].map(i=>p[(shift+i)%4])
    const r=mix(a,c,.5),s=mix(d,e,.5)
    const inset=pitch==='pyramidal'?.5:pitch==='gabled'?0:.22
    const x=at(mix(r,s,inset),top),z=at(mix(s,r,inset),top)
    m.tri(at(a,wallTop),at(c,wallTop),x,inset?roof:col)
    m.tri(at(d,wallTop),at(e,wallTop),z,inset?roof:col)
    m.quad(at(c,wallTop),at(d,wallTop),z,x,roof)
    m.quad(at(e,wallTop),at(a,wallTop),x,z,roof)
  }else triangulate(p,holes,(a,c,d)=>m.tri(at(a,top),at(c,top),at(d,top),roof))
  m.surface=0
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
