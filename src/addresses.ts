import type {Point} from './types'
import {height} from './terrain'
import {at,type Batch} from './batch'

// Frontage anchors and unit tangents from the OSM rings. Tangent points right
// when looking at the shop from the pavement, outward normal is (-dz,dx).
function site(id:string,name:string,brand:string,x:number,z:number,dx:number,dz:number,width:number,colour:number,distance:number){
 const pt=(s:number,d:number):Point=>[x+s*dx-d*dz,z+s*dz+d*dx]
 const [u,v]=pt(0,distance)
 return {id,name,brand,x:u,z:v,pt,width,colour,yaw:Math.atan2(-dz,dx),ground:()=>height(x,z)}
}
export const addresses={
 kontinent:site('w157874831','ГК Континент · Горького, 50','office',-423.1,-1381.08,.83,.558,13.8,0xe3e0d9,14),
 magnit:site('w107694586','Магнит · Северная, 12','magnit',1676.7,-2166.9,.986,-.167,16,0xb7d2df,14),
 pyaterochka:site('r6545504','Пятёрочка · Лакина, 139Д','five',-2680.48,-980.72,.411,-.912,15.6,0xcac9be,14),
 dubrova:site('r9386255','Пятёрочка · Нижняя Дуброва, 48','red',-3688.28,2794,.023,-.9997,19,0xe7be96,16)
}
export type Site=typeof addresses.magnit
export const sites=Object.values(addresses)
export const byId=new Map(sites.map(s=>[s.id,s]))
export function finish(s:Site){
 const office=s.brand==='office',magnit=s.brand==='magnit',red=s.brand==='red'
 const rise=office?.45:magnit?.6:.45
 const y=s.ground()+rise
 const h=y+(office?2.54:magnit?2.32:2.43)
 const cap=office?1.32:red?1.04:.75
 const ink=office?0x449739:magnit||red?0xc61124:0x128442
 return {office,magnit,red,rise,y,h,cap,ink}
}
export function storefront(m:Batch,s:Site){
 const {pt,width}=s,w=width/2
 const {office,magnit,red,rise,y,h,cap,ink}=finish(s)
 const silver=0x9ca5a6,white=0xf2f1e9,dark=0x39454b
 function box(a:number,b:number,d:number,e:number,l:number,t:number,c:number){
  const A=pt(a,d),B=pt(b,d),C=pt(b,e),D=pt(a,e)
  m.wall(D,C,l,t,c);m.wall(A,D,l,t,c);m.wall(C,B,l,t,c)
  m.quad(at(A,t),at(B,t),at(C,t),at(D,t),c)
  m.quad(at(A,l),at(B,l),at(C,l),at(D,l),c)
 }
 const frame=office?dark:white
 box(-w,w,0,.2,y-rise-1,y+.08,0x78797a)
 box(-w,w,0,.32,h,h+.84,magnit?white:ink)
 box(-w,w,.31,.39,h+.8,h+.87,silver)
 const span=office?4.8:4
 box(-span,span,.32,cap,h,h+.86,ink)
 box(-span,span,.32,cap+.04,h-.055,h,white)
 for(const dir of [-1,1]){
  const n=Math.ceil((w-1.23)/1.62)
  const pane=(w-1.23)/n
  for(let j=0;j<n;j++){
   const x=dir*(1.15+(j+.5)*pane)
   const a=x-pane/2,b=x+pane/2
   m.surface=office?44:41
   m.wall(pt(a,.135),pt(b,.135),y+.08,h,0x707e87,1,1)
   m.surface=0
   box(a,b,.14,.212,h-.48,h-.42,frame)
   box(a,b,.14,.22,y+.07,y+.15,frame)
   box(a-.045,a+.045,.10,.215,y,h,frame)
   box(b-.045,b+.045,.10,.215,y,h,frame)
   if(!office)box(a,b,.14,.185,y+.72,y+.83,red?0x278143:ink)
   if(red&&j>=n-2)box(a,b-.012,.15,.23,y,h,0x16833a)
  }
  const u=dir*1.14
  box(u-.135,u+.135,.02,.4,y,h,office?ink:frame)
  const edge=dir*(w-.08)
  box(edge-.1,edge+.1,.02,.28,y,h,frame)
  const x=dir*.5
  m.surface=45
  m.wall(pt(x-.48,.26),pt(x+.48,.26),y,h,0x4c6069,1,1)
  m.surface=0
  box(x-.5,x+.5,.26,.33,y+.87,y+.96,ink)
  box(x-.5,x+.5,.26,.33,h-.39,h-.31,frame)
  box(x-.5,x+.5,.26,.35,y,y+.12,frame)
  box(dir*.14-.018,dir*.14+.018,.33,.41,y+.73,y+1.41,silver)
  const rx=dir*2.08
  for(const d of [.65,1.42,2.13])box(rx-.03,rx+.03,d,d+.055,y-rise-.2,y+.91-(d>2?.24:0),silver)
  for(const l of [.47,.91]){
   box(rx-.032,rx+.032,.61,1.46,y+l-.044,y+l,silver)
   for(let j=0;j<14;j++){
    const t=y+l-j*.24/14
    box(rx-.032,rx+.032,1.46+j*.05,1.52+j*.05,t-.05,t,silver)
   }
  }
 }
 box(-.035,.035,.25,.339,y,h,frame)
 if(!office&&!red&&!magnit){
  for(const x of [-4.7,-3.3,3.3,4.7]){
   box(x-.065,x+.065,2.95,3.08,y-rise-.4,y+.34,0xf2bc24)
   box(x-.068,x+.068,2.946,3.084,y+.1,y+.21,dark)
  }
 }
 if(office){
  for(const x of [-4.62,4.62])box(x-.1,x+.1,.32,cap,y-rise-.28,h,white)
  for(const dir of [-1,1])for(let i=0;i<8;i++){
   const x=dir*(2.5+i*.23)
   box(x-.043,x+.043,.23,.29,y+.12,h,dark)
  }
 }
 const steps=Math.round(rise/.15)
 for(let j=0;j<steps;j++){
  const d=j===0?.04:1.32+(j-1)*.33
  box(-2.24,2.24,d,1.32+j*.33,y-rise-.32,y-j*.15,0xbdb9b2)
  box(-2.24,2.24,1.31+j*.33,1.34+j*.33,y-j*.15-.047,y-j*.15,0x777878)
 }
}

export function porchHeight(x:number,z:number){
 for(const site of sites){
  if(Math.abs(x-site.x)>22||Math.abs(z-site.z)>22)continue
  const [u,v]=site.pt(0,0),c=Math.cos(site.yaw),s=Math.sin(site.yaw)
  const d=(x-u)*s+(z-v)*c
  if(d<0||d>2.4||Math.abs((x-u)*c-(z-v)*s)>2.24)continue
  const {y,rise}=finish(site)
  const step=Math.max(0,Math.ceil((d-1.32)/.33))
  if(step<Math.round(rise/.15))return y-.15*step
 }
 return -Infinity
}
