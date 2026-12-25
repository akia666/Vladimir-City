import {slabOffset} from './kerbs'
import {drawStructure} from './structures'
import type { Chunk, Point } from './types'
import { Batch, at, dist, mix, triangulate } from './batch'
import { height } from './terrain'

const GRID=8
const shades:Record<string,number>={water:0x84a8b4,park:0xb6c59b,grass:0xbdc9a7,forest:0xa5b58c,parking:0xa2a39f}
const axis=(p:Point,i:number)=>i===2?p[0]-p[1]:p[i]

// Partition a convex polygon by exactly the same planes as the terrain mesh.
// The resulting fan triangles cannot cut through a crest or bridge a valley.
function drape(batch:Batch,p:Point[],offset:number|Chunk,col:number,i=0,grid=GRID):void{
  if (p.length<3)return
  if(i===3){
    if(typeof offset!=='number'&&grid===GRID&&offset.ramps?.length){
      const x=Math.floor(p.reduce((a,b)=>a+b[0],0)/p.length/GRID)*GRID,z=Math.floor(p.reduce((a,b)=>a+b[1],0)/p.length/GRID)*GRID
      if(offset.ramps.some(([u,v])=>u>=x-3&&u<=x+11&&v>=z-3&&v<=z+11)){
        drape(batch,p,offset,col,0,.5)
        return
      }
    }
    const verts=p.map(q=>at(q,height(...q)+(typeof offset==='number'?offset:slabOffset(offset,...q))))
    for(let k=2;k<verts.length;k++)batch.tri(verts[0],verts[k-1],verts[k],col)
    return
  }
  let min=Infinity,max=-Infinity
  for(const a of p){const v=axis(a,i);min=Math.min(min,v);max=Math.max(max,v)}
  for(let cut=(Math.floor(min/grid)+1)*grid;cut<max-1e-6;cut+=grid){
    const low:Point[]=[],high:Point[]=[]
    let a=p[p.length-1],u=axis(a,i)-cut
    for(const b of p){
      const v=axis(b,i)-cut
      if(u*v<0){
        const q=mix(a,b,u/(u-v))
        low.push(q);high.push(q)
      }
      if(v<=0)low.push(b)
      if(v>=0)high.push(b)
      a=b;u=v
    }
    drape(batch,low,offset,col,i+1,grid)
    p=high
  }
  drape(batch,p,offset,col,i+1,grid)
}

export function land(batch:Batch,ix:number,iz:number,data:Chunk){
  batch.surface=1
  for(let x=ix*256;x<(ix+1)*256;x+=GRID){
    for(let z=iz*256;z<(iz+1)*256;z+=GRID){
      const v=(u:number,w:number):[number,number,number]=>[u,height(u,w),w]
      batch.quad(v(x,z),v(x,z+GRID),v(x+GRID,z+GRID),v(x+GRID,z),0xd2cfc0)
    }
  }
  for(const area of data.areas){
    batch.surface=area.type==='parking'?1:area.type==='water'?3:4
    const offset=area.type==='parking'?.045:area.type==='water'?.035:.021
    triangulate(area.p,area.holes,(a,b,c)=>drape(batch,[a,b,c],offset,shades[area.type]??0xc2c5ad))
  }
}

export function roads(batch:Batch,data:Chunk,near:boolean){
  batch.surface=2
  for(const slab of data.walks??[]){
    triangulate(slab.p,slab.holes,(a,b,c)=>drape(batch,[a,b,c],data,0xb7b1a6))
    if(near)for(const ring of [slab.p,...slab.holes??[]]){
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length],n=Math.ceil(dist(a,b)/1.5)
        if((a[0]===b[0]&&a[0]%256===0)||(a[1]===b[1]&&a[1]%256===0))continue
        const base=(p:Point)=>at(p,height(...p)+.025)
        const top=(p:Point)=>at(p,height(...p)+slabOffset(data,...p)-.004)
        batch.surface=6
        for(let k=0;k<n;k++){
          const l=mix(a,b,k/n),r=mix(a,b,(k+1)/n)
          batch.quad(base(l),base(r),top(r),top(l),0x837e76)
        }
        batch.surface=2
      }
    }
  }
  for(const road of data.roads){
    if(road.bridge||road.type==='steps'){drawStructure(batch,road,near);continue}
    const {p,w,type,oneway}=road
    const walk=/^(path|footway|pedestrian|steps|cycleway|bridleway|track)$/.test(type)
    const rail=type==='rail'
    batch.surface=walk?2:1
    const main=/^(primary|secondary|trunk|tertiary|motorway)(_link)?$/.test(type)
    const col=rail?0x8c877f:walk?0xb7b1a6:main?0x62676c:type==='service'?0x898c8b:0x74797c
    const level=rail?.15:walk?.13:main?.083:.065
    const r=Math.max(.35,w/2)
    for(let j=1;j<p.length;j++){
      const a=p[j-1],b=p[j],len=dist(a,b)
      if(len<.01)continue
      const nx=(a[1]-b[1])/len,nz=(b[0]-a[0])/len
      const pt=(s:number,t:number):Point=>[a[0]+s*nz+t*nx,a[1]-s*nx+t*nz]
      function strip(l:number,h:number,y:number,color:number,start=0,end=len){
        drape(batch,[pt(start,l),pt(start,h),pt(end,h),pt(end,l)],y,color)
      }
      // Only mapped trolley corridors. Pole spacing and suspension height are estimated.
      if(near&&road.wire&&len>1){
        batch.surface=0
        const colour=0x323838
        const contact=(s:number,t:number,sag=0)=>{
          const p=pt(s,t)
          return at(p,height(...pt(s,0))+5.84-sag)
        }
        const spans=Math.ceil(len/36)
        for(let i=0;i<spans;i++){
          const start=i*len/spans,l=len/spans
          for(const lane of road.wire==='both'?[-r*.49,r*.49]:[0]){
            for(const wire of [lane-.29,lane+.29]){
              const v=(j:number,t:number)=>contact(start+l*j/4,wire+t,Math.sin(j*Math.PI/4)*.073)
              for(let j=0;j<4;j++){
                batch.quad(v(j,-.014),v(j,.014),v(j+1,.014),v(j+1,-.014),colour)
                const u=v(j,0),b=v(j+1,0)
                batch.quad(u,b,[b[0],b[1]+.026,b[2]],[u[0],u[1]+.026,u[2]],colour)
              }
            }
          }
          if(l<10)continue
          const t=r+.63
          batch.quad(contact(start,-t),contact(start,t),contact(start+.024,t),contact(start+.024,-t),colour)
          for(const side of [-1,1]){
            const a=pt(start,t*side),base=height(...a),top=contact(start,0)[1]+.26
            const v=(k:number)=>pt(start+.077*Math.cos(k*Math.PI/3),t*side+.077*Math.sin(k*Math.PI/3))
            for(let k=0;k<6;k++)batch.wall(v(k),v(k+1),base,top,0x646a69)
          }
        }
        batch.surface=1
      }
      strip(-r,r,level,col)
      if(near){
        if(rail){
          for(const d of [-.76,.76])strip(d-.065,d+.065,.178,0x555453)
        }else if(main){
          if(len>12&&w>5){
            const seed=Math.abs(Math.floor(a[0]*2.7+a[1]*.6))
            for(const side of [-1,1]){
             for(const wheel of [-.74,.74]){
              const center=side*r*.5+wheel
              strip(center-.115,center+.115,level+.003,0x5d6166,1,len-1)
             }
             for(let s=5+seed%9;s<len-2;s+=24){
              const d=side*(r-.52)
              strip(d-.17,d+.17,level+.009,0x494945,s,s+.57)
              for(let j=0;j<7;j++)strip(d-.14,d+.14,level+.012,0x232527,s+.04+j*.075,s+.079+j*.075)
             }
            }
            if(seed%3===0){
             const cover=pt(len*.47,.55)
             for(let i=0;i<20;i++){
              const arc=(j:number,t:number):Point=>[cover[0]+t*Math.cos(j*Math.PI/10),cover[1]+t*Math.sin(j*Math.PI/10)]
              const atRoad=(p:Point)=>at(p,height(...p)+level+.012)
              batch.tri(atRoad(cover),atRoad(arc(i,.29)),atRoad(arc(i+1,.29)),0x4c4945)
              batch.quad(atRoad(arc(i,.29)),atRoad(arc(i+1,.29)),atRoad(arc(i+1,.34)),atRoad(arc(i,.34)),0x303131)
             }
            }
          }
          batch.surface=5
          for(const d of [-r+.3,r-.3])strip(d-.062,d+.062,level+.012,0xcdcbc2)
          if(w>=5.6 || (oneway && w>=5.2))
            for(let s=.8;s<len-1;s+=7)strip(-.075,.075,level+.012,0xe3e0cc,s,Math.min(s+3.1,len-.3))
          batch.surface=1
        }
      }
      // Fill the outside wedge of each bend, without widening the inner curve.
      if(j<p.length-1){
        const c=p[j+1],ln=dist(b,c)
        if(ln<.01)continue
        const n2x=(b[1]-c[1])/ln,n2z=(c[0]-b[0])/ln
        const side=Math.sign(nz*n2x-nx*n2z)*r
        if(side)drape(batch,[b,pt(len,side),[b[0]+n2x*side,b[1]+n2z*side]],level,col)
      }else if(!walk){
        for(const s of [-1,1])drape(batch,[b,pt(len,s*r),pt(len+r*.7,s*r*.7),pt(len+r,0)],level,col)
      }
    }
  }
}

