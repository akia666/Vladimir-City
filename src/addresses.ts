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
   if(!office)m.wall(pt(a,.135),pt(b,.135),y+.08,h,0x707e87,1,1)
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
  if(!office){
  const x=dir*.5
  m.surface=45
  m.wall(pt(x-.48,.26),pt(x+.48,.26),y,h,0x4c6069,1,1)
  m.surface=0
  box(x-.5,x+.5,.26,.33,y+.87,y+.96,ink)
  box(x-.5,x+.5,.26,.33,h-.39,h-.31,frame)
  box(x-.5,x+.5,.26,.35,y,y+.12,frame)
  box(dir*.14-.018,dir*.14+.018,.33,.41,y+.73,y+1.41,silver)
  }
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
 if(!office)box(-.035,.035,.25,.339,y,h,frame)
 if(!office&&!red&&!magnit){
  for(const x of [-4.7,-3.3,3.3,4.7]){
   box(x-.065,x+.065,2.95,3.08,y-rise-.4,y+.34,0xf2bc24)
   box(x-.068,x+.068,2.946,3.084,y+.1,y+.21,dark)
  }
 }
 if(office){
  // Reception room behind the real frontage. Coordinates in metres.
  box(-7,7,-7,.16,y-.24,y,0xcac8c0)
  for(let j=-6;j<=6;j++){
   box(j-.009,j+.009,-7,0,y,y+.003,0x928e84)
   if(j<0)box(-7,7,j-.008,j+.008,y,y+.003,0x928e84)
  }
  box(-7,7,-7,-6.84,y,h+.12,white)
  box(-7,7,-7,.01,h,h+.15,white)
  box(-2.51,2.51,-6.84,-6.73,y,h,ink)
  box(-1.85,1.85,-5.7,-5.03,y,y+1.02,white)
  box(-1.89,1.89,-5.73,-5,y+1.02,y+1.11,0xab8063)
  box(-1.85,1.85,-5.03,-5.01,y+.18,y+.31,ink)
  for(const d of [-1,1]){
   const x=d*6.82
   box(x-.08,x+.08,-7,.03,y,h,white)
   for(let j=0;j<13;j++){
    const u=d*(2.59+j*.16)
    box(u-.036,u+.036,-6.84,-6.67,y,h,0xb18a63)
   }
   for(const z of [-2,-4.85]){
    const u=d*4.38
    box(u-1.42,u+1.42,z-.39,z+.39,y+.71,y+.78,0xc59d79)
    for(const dir of [-1,1]){
     const v=u+dir*1.21
     box(v-.055,v+.055,z-.33,z+.33,y,y+.71,dark)
    }
    box(u-.32,u+.32,z-.04,z+.04,y+.89,y+1.28,dark)
    box(u-.043,u+.043,z-.04,z+.04,y+.78,y+.89,dark)
    box(u-.28,u+.28,z-.94,z-.46,y+.39,y+.48,ink)
    box(u-.28,u+.28,z-.94,z-.84,y+.4,y+.99,ink)
    box(u-.04,u+.04,z-.74,z-.66,y,y+.39,dark)
    box(u-.26,u+.26,z-.9,z-.48,y,y+.05,dark)
   }
  }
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

// A continuous collision corridor through the open central doors.
export function officePass(x:number,z:number){
 const site=addresses.kontinent
 const [u,v]=site.pt(0,0),c=Math.cos(site.yaw),s=Math.sin(site.yaw)
 const d=(x-u)*s+(z-v)*c,l=Math.abs((x-u)*c-(z-v)*s)
 return d<.72&&d> -4.64&&l<(d>-.48?.72:2.55)?site.ground()+.45:undefined
}
