import {Batch,at,dist,mix} from './batch'
import type {Building,Point} from './types'
import {height} from './terrain'

// Simplified samples of the mapped Dvoryanskaya, Bolshaya Moskovskaya and
// Georgievskaya centerlines. Used only to select a street-facing OSM edge.
const streets:Point[][]=[
  [[-536,469],[-275,404],[-113,367],[-23,341],[245,240],[517,135],[566,114],[617,74],[769,-55],[933,-193],[1044,-253]],
  [[245,240],[269,301],[265,307],[279,345],[255,374],[209,396],[144,434],[113,444]]
]
type ShopSign={x:number,y:number,z:number,yaw:number,width:number,height:number}
type Panel=ShopSign&{start:number,end:number,sill:number,lintel:number,seed:number,cafe:boolean}
type Facade={index:number,pt:(s:number,d:number)=>Point,panels:Panel[],length:number,base:number}
const cache=new WeakMap<Building,Facade|null>()
export function frontage(b:Building):Facade|null{
  if(cache.has(b))return cache.get(b)!
  const result=choose(b)
  cache.set(b,result)
  return result
}
export function shopSigns(b:Building):ShopSign[]{
  return frontage(b)?.panels??[]
}
function choose(b:Building):Facade|null{
  const p=b.p
  if(!p.length||b.h<3.2||(!b.shops?.length&&Math.hypot(...p[0])>1700))return null
  const shops=b.shops
  const commerce=Boolean(shops?.length)||/^(commercial|retail|supermarket|shop|kiosk|hotel)$/.test(b.type??'')
  if(!commerce&&!(b.type==='yes'&&b.h<16))return null
  const sign=Math.sign(p.reduce((v,[x,z],i)=>v+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0))
  let score=-Infinity,index=-1
  for(let i=0;i<p.length;i++){
    const a=p[i],c=p[(i+1)%p.length],length=dist(a,c)
    if(length<5)continue
    const nx=sign*(c[1]-a[1])/length,nz=sign*(a[0]-c[0])/length
    const [x,z]=mix(a,c,.5)
    if(shops?.length){
      for(const [sx,sz] of shops){
        const cost=Math.hypot(sx-x,sz-z)
        const value=-65-cost+Math.min(length,22)*.35
        if(value>score){index=i;score=value}
      }
    }
    for(const route of streets)for(let k=1;k<route.length;k++){
      const u=route[k-1],v=route[k],dx=v[0]-u[0],dz=v[1]-u[1]
      const t=Math.max(0,Math.min(1,((x-u[0])*dx+(z-u[1])*dz)/(dx*dx+dz*dz)))
      const ex=u[0]+t*dx-x,ez=u[1]+t*dz-z,d=Math.hypot(ex,ez)
      const facing=(nx*ex+nz*ez)/(d||1)
      if(facing<.64||d>(commerce?65:23))continue
      const value=facing*20-d+Math.min(length,25)*.35
      if(value>score){index=i;score=value}
    }
  }
  if(index<0)return null
  const a=p[index],c=p[(index+1)%p.length],length=dist(a,c)
  const dx=(c[0]-a[0])/length,dz=(c[1]-a[1])/length
  const pt=(s:number,d:number):Point=>[a[0]+dx*s+sign*d*dz,a[1]+dz*s-sign*d*dx]
  const yaw=Math.atan2(sign*dz,-sign*dx)
  const base=Math.max(...p.map(v=>height(...v)))
  const count=Math.max(1,Math.min(5,Math.floor(length/5.5),Math.max(Math.round(length/12),shops?.length??0)))
  const step=length/count,panels:Panel[]=[]
  const seed=Math.abs(Math.round(a[0]*73+a[1]*31))
  for(let i=0;i<count;i++){
    const start=i*step+.23,end=(i+1)*step-.23,s=(start+end)/2
    const [x,z]=pt(s,.288)
    const sill=height(...pt(s,0))+.16
    const lintel=Math.min(base+b.h-.75,Math.max(sill+2.32,Math.min(sill+2.91,base+b.h/(b.levels||Math.max(1,Math.round(b.h/3.3)))-.85)))
    const category=shops?.length?shops.reduce((v,w)=>Math.hypot(v[0]-x,v[1]-z)<Math.hypot(w[0]-x,w[1]-z)?v:w)[2]:''
    const cafe=/КАФЕ|КОФЕ|ЗАКУСОЧНАЯ|БАР|РЕСТОРАН|ПАБ|МОРОЖЕНОЕ/.test(category)
    panels.push({x,y:lintel+.342,z,yaw,width:Math.min(step-.84,7.8),height:.51,start,end,sill,lintel,seed:seed+i,cafe})
  }
  return {index,pt,panels,length,base}
}

const finishes=[0x374b44,0x353942,0x673932,0x364b5a,0x5e493a,0x33403b]
export function addShops(m:Batch,f:Facade,wallTop:number){
  const {pt,panels,length}=f
  const strip=(a:number,b:number,d:number,y:number,h:number,c:number)=>m.wall(pt(a,d),pt(b,d),y,h,c)
  const box=(a:number,b:number,d:number,e:number,y:number,h:number,c:number)=>{
    const l=pt(a,d),r=pt(b,d),u=pt(a,e),v=pt(b,e)
    m.wall(u,v,y,h,c);m.wall(l,u,y,h,c);m.wall(r,v,y,h,c)
    m.quad(at(l,h),at(r,h),at(v,h),at(u,h),c)
    m.quad(at(l,y),at(r,y),at(v,y),at(u,y),c)
  }
  for(const {start:a,end:b,sill:y,lintel:h,seed,cafe} of panels){
    const metal=finishes[seed%finishes.length],gold=0xc6ac70
    const stone=seed%2?0xc2b7a5:0xb8b1a3
    const door=(a+b)*.5+(seed%3-1)*(b-a)*.16
    const open=cafe||seed%3===0
    box(a,b,.01,.17,y-.65,y+.32,stone)
    box(a,b,.01,.26,h,h+.67,metal)
    box(a-.03,b+.03,.01,.315,h+.646,h+.72,0xaca394)
    strip(a,b,.266,h+.056,h+.09,gold)
    for(const s of [a,b])box(s-.158,s+.158,0,.235,y-.7,h+.67,stone)
    for(const [l,r] of [[a+.15,door-.846],[door+.846,b-.15]]){
      if(r-l<.24)continue
      const panes=Math.max(1,Math.round((r-l)/1.62))
      m.surface=cafe?43:41
      m.wall(pt(l,.072),pt(r,.072),y+.32,h,0x717e7e,1,1)
      m.surface=0
      for(let j=0;j<=panes;j++){
        const s=l+(r-l)*j/panes
        box(s-.034,s+.034,.065,.185,y+.32,h,metal)
      }
      strip(l,r,.189,h-.386,h-.324,metal)
      box(l,r,.08,.23,y+.29,y+.396,metal)
      if(open){
        const red=seed%2?0x8c4334:0x345547
        const n=Math.max(3,Math.floor((r-l)/.34))
        for(let k=0;k<n;k++){
          const x=l+k*(r-l)/n,z=x+(r-l)/n
          const cloth=seed%4===0&&k%2?0xe2d6c1:red
          m.quad(at(pt(x,.18),h),at(pt(z,.18),h),at(pt(z,.89),h-.29),at(pt(x,.89),h-.29),cloth)
          strip(x,z,.89,h-.43,h-.29,cloth)
        }
      }
    }
    box(door-.846,door+.846,0,.09,y-.25,h,metal)
    for(const k of [-1,1]){
      const center=door+k*.387
      m.surface=cafe?43:41
      m.wall(pt(center-.331,.099),pt(center+.331,.099),y+.174,h-.105,0x515e66,1,1)
      m.surface=0
      box(center-.385,center+.385,.099,.151,y+.68,y+.746,metal)
      const handle=door+k*.121
      box(handle-.021,handle+.021,.135,.207,y+.726,y+1.36,gold)
      const pillar=door+k*.817
      box(pillar-.055,pillar+.055,.02,.204,y-.35,h,metal)
    }
    box(door-.91,door+.91,.14,.53,y-.23,y+.025,0xa9a59d)
    box(door-.95,door+.95,.53,.78,y-.31,y-.08,0x898986)
    if(seed%2&&wallTop>h+3.1){
      const l=b-1.22
      box(l,b-.31,.01,.405,h+.92,h+1.48,0xbfbeb6)
      m.surface=42
      m.wall(pt(l,.41),pt(b-.31,.41),h+.92,h+1.48,0xcacac5,1,1)
      m.surface=0
    }
  }
  for(const s of [.082,length-.082]){
    const y=height(...pt(s,0))+.27
    for(let i=0;i<7;i++){
      const p=(j:number)=>pt(s+.069*Math.sin(j*Math.PI*2/7),.33+.069*Math.cos(j*Math.PI*2/7))
      m.wall(p(i),p(i+1),y,wallTop,0x797773)
    }
    for(let h=y+.55;h<wallTop;h+=3.2)box(s-.078,s+.078,0,.413,h,h+.052,0x504b48)
  }
}
