import {pavementAt} from './kerbs'
import type {Chunk,Point} from './types'
import {Batch,at} from './batch'
import {height} from './terrain'

function direction(data:Chunk,x:number,z:number,foot:boolean){
 let distance=Infinity,dx=1,dz=0,width=0
 for(const road of data.roads){
  if(road.bridge||!(foot?/^(footway|path|pedestrian)$/:/^(primary|secondary|tertiary|residential|unclassified|living_street)/).test(road.type))continue
  for(let i=1;i<road.p.length;i++){
   const [u,v]=road.p[i-1],a=road.p[i][0]-u,b=road.p[i][1]-v
   const len=Math.hypot(a,b)
   if(!len)continue
   const t=Math.max(0,Math.min(1,((x-u)*a+(z-v)*b)/(len*len)))
   const d=Math.hypot(x-u-t*a,z-v-t*b)
   if(d>=distance)continue
   distance=d
   const side=(a*(v-z)-b*(u-x))>0?1:-1
   dx=side*a/len;dz=side*b/len;width=road.w
  }
 }
 return {distance,dx,dz,width}
}

export function streetFurniture(m:Batch,data:Chunk){
 const metal=0x303d42,wood=0x965837
 for(const [kind,x,z] of data.fixtures??[]){
  const {distance,dx,dz,width}=direction(data,x,z,kind==='bench'||kind==='waste_basket')
  const h=height(x,z)+Math.max(.1,pavementAt(data,x,z))
  const pt=(s:number,t:number):Point=>[x+s*dx-t*dz,z+s*dz+t*dx]
  function box(s:number,t:number,w:number,d:number,lo:number,hi:number,color:number){
   const a=pt(s-w/2,t-d/2),b=pt(s-w/2,t+d/2),c=pt(s+w/2,t+d/2),e=pt(s+w/2,t-d/2)
   m.quad(at(a,h+hi),at(b,h+hi),at(c,h+hi),at(e,h+hi),color)
   m.quad(at(e,h+lo),at(c,h+lo),at(b,h+lo),at(a,h+lo),color)
   m.wall(a,b,h+lo,h+hi,color);m.wall(b,c,h+lo,h+hi,color)
   m.wall(c,e,h+lo,h+hi,color);m.wall(e,a,h+lo,h+hi,color)
  }
  function bench(t:number){
   for(const side of [-.69,.69]){
    box(side,t,.075,.39,-.18,.43,metal)
    box(side,t-.22,.059,.068,.36,.91,metal)
   }
   for(let i=0;i<4;i++)box(0,t-.18+i*.12,1.81,.105,.411,.46,wood)
   for(let i=0;i<3;i++)box(0,t-.17,1.81,.056,.55+i*.13,.66+i*.13,wood)
  }
  if(kind==='bench')bench(0)
  if(kind==='waste_basket'){
   box(0,0,.39,.39,-.12,.66,metal)
   box(0,0,.44,.44,.66,.72,0x646960)
   box(0,0,.34,.34,.72,.731,0x191c1e)
   for(let i=-2;i<=2;i++)for(const side of [-.2,.2])box(i*.076,side,.058,.02,.1,.61,wood)
  }
  if(kind==='bus_stop'&&distance>width/2+.5){
   for(const s of [-1.94,0,1.94])box(s,-.56,.075,.09,-.24,2.52,metal)
   for(const s of [-.96,.96]){
    box(s,-.56,1.83,.04,.32,2.28,0x718889)
    for(const y of [.45,1.45,2.2])box(s,-.52,1.94,.04,y,y+.036,0xe7dcb9)
   }
   box(0,0,4.27,1.75,2.36,2.53,metal)
   box(0,.88,4.27,.048,2.27,2.49,0x2466a9)
   bench(-.22)
   box(1.47,-.5,.57,.07,.87,1.8,0xe9e9de)
   for(let i=0;i<9;i++)box(1.47,-.45,.46,.012,1.66-i*.08,1.68-i*.08,0x47535f)
  }
  if(kind==='crossing'&&distance<.28&&width>3){
   for(let t=-width/2+.38;t<width/2-.31;t+=.94){
    const corners=[pt(-1.65,t),pt(1.65,t),pt(1.65,t+.46),pt(-1.65,t+.46)]
    const v=corners.map(p=>at(p,height(...p)+.154))
    m.quad(v[0],v[1],v[2],v[3],0xf1eddd)
   }
   for(const side of [-1,1]){
    const t=side*(width/2+.62)
    box(1.95*side,t,.058,.058,-.35,2.88,0x666d6e)
    box(1.95*side,t,.065,.63,2.34,2.98,0xe4dd43)
    box(1.95*side,t,.08,.54,2.39,2.93,0x145cad)
    const p=(u:number,y:number)=>at(pt(1.95*side+u,t),h+y)
    for(const offset of [-.042,.042]){
     const a=pt(1.95*side+offset,t-.22),b=pt(1.95*side+offset,t+.22)
     m.tri(at(a,h+2.45),at(b,h+2.45),p(offset,2.87),0xf7f7ed)
    }
   }
  }
 }
}
