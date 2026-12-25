import {pavementAt} from './kerbs'
import {special,bridgeLevel,crossings} from './crossings'
import type {Road,Chunk,Point} from './types'
import {Batch,dist} from './batch'
import type {Vec} from './batch'
import {height} from './terrain'

type Span={a:Point,dx:number,dz:number,length:number,start:number,count:number,y:(d:number)=>number}
const cache=new WeakMap<Road,Span[]>()
const nearby=new WeakMap<Chunk,Road[]>()
function spans(r:Road){
 const saved=cache.get(r)
 if(saved)return saved
 const p=r.profile?.p??r.p
 const total=r.profile?.s.at(-1)??dist(p[0],p.at(-1)!)
 const first=height(...p[0]),last=height(...p.at(-1)!)
 const step=r.type==='steps'
 const section=total
 const result:Span[]=[]
 let start=r.offset??0
 for(let i=1;i<r.p.length;i++){
  const a=r.p[i-1],b=r.p[i],length=dist(a,b)
  if(length<.001)continue
  const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
  const origin=start
  const count=step?Math.max(1,Math.round((start+length)*(r.steps??section/.34)/section)-Math.round(start*(r.steps??section/.34)/section)):Math.ceil(length/4)
  function y(d:number){
   const t=Math.max(0,Math.min(1,(origin+d)/total))
   const ground=height(a[0]+dx*d,a[1]+dz*d)
   if(step)return ground+.14
   // Approximate approach grade from abutments, with up to 6 m clearance.
   const rise=Math.min(6,total*.045)*Math.sin(Math.PI*t)
   return Math.max(ground,first+(last-first)*t+rise)+.1
  }
  result.push({a,dx,dz,length,start,count,y})
  start+=length
 }
 cache.set(r,result)
 return result
}
function tread(s:Span,i:number){
 const a=s.y(s.length*i/s.count),b=s.y(s.length*(i+1)/s.count)
 return Math.max(a,b)+.025
}
export function surfaceHeight(chunks:Chunk[],x:number,z:number,feet=Infinity){
 let top=height(x,z)+.1
 for(const b of crossings){
  const d=b.along(x,z)
  if(d<0||d>b.length||Math.abs(b.across(x,z))>b.edge)continue
  const y=bridgeLevel(b,x,z)
  if(y<=feet+.65)top=Math.max(top,y)
 }
 for(const c of chunks){
  if(c.walks)top=Math.max(top,height(x,z)+pavementAt(c,x,z))
  let list=nearby.get(c)
  if(!list){list=c.roads.filter(r=>(r.bridge&&!special(r))||r.type==='steps');nearby.set(c,list)}
  for(const r of list)for(const s of spans(r)){
   const u=x-s.a[0],v=z-s.a[1],d=u*s.dx+v*s.dz
   if(d<-.08||d>s.length+.08||Math.abs(u*s.dz-v*s.dx)>r.w/2+.08)continue
   const i=Math.max(0,Math.min(s.count-1,Math.floor(d*s.count/s.length)))
   const y=r.type==='steps'?tread(s,i):s.y(d)
   if(y<=feet+.65)top=Math.max(top,y)
  }
 }
 return top
}

export function drawStructure(m:Batch,r:Road,near:boolean){
 if(special(r))return
 const stair=r.type==='steps',rail=r.type==='rail',half=r.w/2
 const walk=stair||['footway','path','pedestrian','cycleway'].includes(r.type)
 const depth=stair?.24:walk?.38:1.05
 for(const s of spans(r)){
  const point=(d:number,l:number,y:number):Vec=>[s.a[0]+s.dx*d-s.dz*l,y,s.a[1]+s.dz*d+s.dx*l]
  function box(a:number,b:number,l:number,h:number,y:number,end:number,thick:number,col:number,finish=0){
   const A=point(a,l,y),B=point(a,h,y),C=point(b,h,end),D=point(b,l,end)
   const bottom=([x,v,z]:Vec):Vec=>[x,v-thick,z]
   const E=bottom(A),F=bottom(B),G=bottom(C),H=bottom(D)
   m.surface=finish
   m.quad(A,B,C,D,col)
   m.surface=0
   m.quad(E,H,G,F,col)
   m.quad(A,D,H,E,col);m.quad(B,F,G,C,col)
   m.quad(A,E,F,B,col);m.quad(D,C,G,H,col)
  }
  for(let i=0;i<s.count;i++){
   const a=s.length*i/s.count,b=s.length*(i+1)/s.count
   const y=stair?tread(s,i):s.y(a),end=stair?y:s.y(b)
   box(a,b,-half,half,y,end,depth,walk?0xb7b5af:rail?0x888078:0x56595d,walk?2:1)
   if(stair){
    box(a,a+Math.min(.045,b-a),-half,half,y+.009,y+.009,.05,0xd3cfc5)
    continue
   }
   for(const side of [-1,1]){
    const edge=side*(half-.13)
    box(a,b,edge-.12,edge+.12,y+.14,end+.14,.37,0xb7b9b9)
    if(!walk){
     const track=side*(rail?.76:half-.55)
     box(a,b,track-.07,track+.07,y+.018,end+.018,rail?.12:.025,rail?0x555759:0xe9e5d6)
     box(a,b,edge-.18,edge+.18,y-.6,end-.6,.85,0x646e79)
    }
   }
   if(!walk&&!rail&&r.w>5&&i%2===0)box(a,b,-.07,.07,y+.02,end+.02,.02,0xf6f0dc)
  }
  for(const side of [-1,1]){
   const edge=side*(half-.1)
   const posts=Math.ceil(s.length/(near?1.7:4))
   for(let i=0;i<posts;i++){
    const a=i*s.length/posts,b=(i+1)*s.length/posts
    const y=s.y(a),end=s.y(b)
    box(a,a+.075,edge-.05,edge+.05,y+1.07,y+1.07,1.15,0x394d58)
    for(const level of near?[.46,.75,1.1]:[1.1])
     box(a,b,edge-.04,edge+.04,y+level,end+level,.072,0x526774)
   }
  }
  if(stair)continue
  const length=r.profile?.s.at(-1)??s.length
  const interval=length/Math.ceil(length/(walk&&length<300?16:36))
  for(let d=Math.max(1,Math.ceil(s.start/interval))*interval-s.start;d<s.length-.001&&d+s.start<length-.01;d+=interval){
   const y=s.y(d)-depth
   const [x,,z]=point(d,0,y)
   const drop=y-height(x,z)+1.4
   if(drop<.45)continue
   box(d-1.05,d+1.05,-half,half,y,y,.72,0x9b9a91)
   for(const offset of half>3?[-half*.58,half*.58]:[0])
    box(d-.77,d+.77,offset-.66,offset+.66,y-.6,y-.6,drop,0xa9a69d)
  }
 }
}

export function resolveRailings(chunks:Chunk[],p:{x:number,z:number},feet:number){
 for(const b of crossings){
  const d=b.along(p.x,p.z)
  if(d<0||d>b.length)continue
  const l=b.across(p.x,p.z)
  if(Math.abs(l)>b.edge+.4)continue
  const h=feet-b.level(d)
  if(h<-.6||h>1.3)continue
  for(const offset of [b.edge-.17,b.road+.13]){
   const gap=Math.abs(l)-offset
   if(Math.abs(gap)>.28||offset<b.road+.3&&h>1)continue
   const shift=((gap>0?.28:-.28)-gap)*Math.sign(l)
   p.x-=shift*b.dz
   p.z+=shift*b.dx
  }
 }
 for(const chunk of chunks){
  const roads=nearby.get(chunk)
  if(!roads)continue
  for(const road of roads)for(const s of spans(road)){
   const x=p.x-s.a[0],z=p.z-s.a[1]
   const d=x*s.dx+z*s.dz
   if(d<0||d>s.length)continue
   const lateral=z*s.dx-x*s.dz
   const edge=Math.max(.32,road.w/2-.1)
   const gap=Math.abs(lateral)-edge
   if(Math.abs(gap)>=.28)continue
   const y=s.y(d)
   if(feet<y-.6||feet>y+1.1)continue
   const shift=((gap>0?.28:-.28)-gap)*Math.sign(lateral)
   p.x-=shift*s.dz
   p.z+=shift*s.dx
  }
 }
}

