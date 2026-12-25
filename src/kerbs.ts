import {Batch,at,dist,mix} from './batch'
import type {Chunk,Point} from './types'
import {height} from './terrain'

type Walk={p:Point[],holes?:Point[][]}
type Bounds={x0:number,x1:number,z0:number,z1:number}
const bounds=new WeakMap<Walk,Bounds>()
function inside(p:Point[],x:number,z:number){
 let hit=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j]
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
 }
 return hit
}
export function slabOffset(c:Chunk,x:number,z:number){
 let d=10
 for(const [u,v] of c.ramps??[])d=Math.min(d,(u-x)**2+(v-z)**2)
 const t=Math.max(0,Math.min(1,(Math.sqrt(d)-1.48)/1.44))
 return .105+.116*t*t*(3-2*t)
}
export function pavementAt(c:Chunk,x:number,z:number){
 for(const walk of c.walks??[]){
  let b=bounds.get(walk)
  if(!b){
   b={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity}
   for(const [u,v] of walk.p){
    b.x0=Math.min(u,b.x0);b.x1=Math.max(u,b.x1);b.z0=Math.min(v,b.z0);b.z1=Math.max(v,b.z1)
   }
   bounds.set(walk,b)
  }
  if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue
  if(inside(walk.p,x,z)&&!walk.holes?.some(r=>inside(r,x,z)))return slabOffset(c,x,z)
 }
 return 0
}

// Shared mitres on bends, with a limited extension at sharp corners.
function offset(path:Point[],i:number):Point{
 const closed=dist(path[0],path[path.length-1])<.001
 const a=path[i-1]??(closed?path[path.length-2]:path[0])
 const b=path[i],c=path[i+1]??(closed?path[1]:b)
 const l=dist(a,b)||1,r=dist(b,c)||1
 const x=(b[1]-a[1])/l+(c[1]-b[1])/r,z=(a[0]-b[0])/l+(b[0]-c[0])/r
 const k=a===b||b===c?1:2/Math.max(1.7,x*x+z*z)
 return [x*k,z*k]
}
const shades=[0xc0bbb0,0xbdb9ae,0xcac6ba,0xb4b3ad,0xc1beb8,0xb8b3ab]
export function kerbStones(m:Batch,c:Chunk){
 for(const p of c.kerbs??[]){
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],l=dist(a,b)
   if(l<.005)continue
   const u=offset(p,i-1),v=offset(p,i)
   const n=Math.max(1,Math.round(l/1.01))
   function section(t:number){
    const q=mix(a,b,t),normal=mix(u,v,t)
    const top=slabOffset(c,...q)+.012
    const point=(w:number,y:number)=>{
     const x=q[0]+normal[0]*w,z=q[1]+normal[1]*w
     return at([x,z],height(x,z)+y)
    }
    return [
     point(-.175,.088),point(-.035,.089),point(-.005,.09),
     point(0,top-.026),point(.023,top),point(.173,top),
     point(.187,top-.006),point(.187,top-.034),point(.187,top-.013),
     point(.211,top-.009),point(.39,top-.009),point(.405,top-.013)]
   }
   for(let j=0;j<n;j++){
    const start=j/n,end=(j+1)/n,gap=Math.min(.0045/l,.08/n)
    const h=section(start+gap),k=section(end-gap)
    const seed=Math.abs(Math.floor((a[0]+j)*71.2+a[1]*113.7))
    // Sample within one concrete panel, keeping its mould joints off the stone.
    const row=[.14,.18,.19,.233,.245,.296,.302,.29,.15,.16,.22,.23]
    const face=(s:number,col:number)=>m.stoneFace(h[s],k[s],k[s+1],h[s+1],col,.26+(seed%13)*.005,row[s],row[s+1])
    m.surface=7
    face(0,0x64615a);face(1,0x393834)
    m.surface=6
    face(2,shades[seed%6]);face(3,0xd3cfc6);face(4,shades[(seed+2)%6])
    face(5,0xa39e94);face(6,0x746e63)
    face(8,0x696257);face(9,0x999082);face(10,0x7d766c)
    // Dark recessed mortar between adjacent concrete units.
    if(j){
     const prev=section(start-gap)
     for(const s of [2,3,4,5,9])m.quad(prev[s],h[s],h[s+1],prev[s+1],0x57534c)
    }
    if(!j||j===n-1){
     for(const f of [!j?h:null,j===n-1?k:null])if(f){
      m.quad(f[2],f[3],f[4],f[5],0x89857e)
      m.quad(f[2],f[5],f[6],f[7],0x89857e)
     }
    }
   }
  }
 }
 m.surface=0
}
