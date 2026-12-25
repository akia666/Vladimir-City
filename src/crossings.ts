import type {Road} from './types'
import {Batch,type Vec} from './batch'
import {height} from './terrain'

// Local stationing follows the mapped centreline from the first abutment.
function crossing(x:number,z:number,endX:number,endZ:number,road:number,edge:number,cell:string){
 const length=Math.hypot(endX-x,endZ-z)
 const dx=(endX-x)/length,dz=(endZ-z)/length
 const along=(u:number,v:number)=>(u-x)*dx+(v-z)*dz
 const across=(u:number,v:number)=>(v-z)*dx-(u-x)*dz
 function level(d:number){
  const t=Math.max(0,Math.min(1,d/length))
  const curve=length>300?6:length>70?2.3:.55
  return height(x,z)*(1-t)+height(endX,endZ)*t+curve*Math.sin(Math.PI*t)+.1
 }
 return {x,z,dx,dz,road,edge,cell,length,along,across,level}
}
export const river=crossing(866.33,1048.56,584.14,614.27,4.875,7.45,'2_3')
export const whiteHouse=crossing(-356.42,-285.38,-346.39,-232.66,9.75,14.65,'-2_-2')
export const mira=crossing(-1165.36,-873.23,-1207.61,-811.58,4.875,6.6,'-5_-4')
export const crossings=[river,whiteHouse,mira]
export function special(r:Road){
 if(!r.bridge||!r.profile)return
 const p=r.profile.p
 return crossings.find(b=>Math.abs(r.profile!.s.at(-1)!-b.length)<8&&
  Math.abs(b.across(...p[0]))<b.edge+1&&Math.min(Math.abs(b.along(...p[0])),Math.abs(b.along(...p.at(-1)!)))<6)
}
export function bridgeLevel(b:typeof river,x:number,z:number){
 return b.level(b.along(x,z))+(Math.abs(b.across(x,z))>b.road?.16:0)
}

export function buildCrossing(m:Batch,b:typeof river,near:boolean){
 const {x,z,dx,dz,length,road,edge,level}=b
 const stone=0xbcb8af,iron=0x51616a
 function point(d:number,l:number,h:number):Vec{
  return [x+dx*d-dz*l,level(d)+h,z+dz*d+dx*l]
 }
 function beam(a:number,c:number,l:number,r:number,h:number,k:number,depth:number,color:number,finish=0){
  const A=point(a,l,h),B=point(a,r,h),C=point(c,r,k),D=point(c,l,k)
  const E=point(a,l,h-depth),F=point(a,r,h-depth),G=point(c,r,k-depth),H=point(c,l,k-depth)
  m.surface=finish
  m.quad(A,B,C,D,color)
  m.surface=0
  m.quad(E,H,G,F,color)
  m.quad(A,D,H,E,color);m.quad(B,F,G,C,color)
  m.quad(A,E,F,B,color);m.quad(D,C,G,H,color)
 }
 const lanes=b===whiteHouse?6:b===river?3:2
 for(let a=0;a<length;a+=5){
  const c=Math.min(a+5,length)
  beam(a,c,-edge,edge,-.12,-.12,.87,stone)
  beam(a,c,-road,road,0,0,.13,0x55585a,1)
  for(let i=1;i<lanes;i++){
   const off=road*(2*i/lanes-1)
   beam(a,Math.min(a+2.6,c),off-.065,off+.065,.014,.014,.012,0xf6f5eb)
  }
  for(const sign of [-1,1]){
   const outer=sign*edge
   beam(a,c,Math.min(sign*road,outer),Math.max(sign*road,outer),.16,.16,.3,0xb8b5a9,2)
   const line=sign*(road-.24)
   beam(a,c,line-.07,line+.07,.014,.014,.01,0xeeeeea)
   for(const h of [.12,-.64])beam(a,c,outer-.09,outer+.09,h,h,.14,0xe5dfcf)
   for(const offset of [sign*(edge-.17),sign*(road+.13)]){
    const outside=Math.abs(offset)>road+.3
    const high=outside?1.32:.91
    const col=outside?0x305b65:0x879399
    beam(a,c,offset-.05,offset+.05,high,high,outside?.082:.25,col)
    beam(a,c,offset-.04,offset+.04,.44,.44,.078,col)
    for(let d=a;d<c;d+=near&&outside?.25:1.25){
     const width=Math.abs((d-a)%1.25)<.01?.055:.016
     beam(d,d+width*2,offset-width,offset+width,high,high,high-.15,col)
    }
   }
   if(a%35===15){
    const pole=sign*(road+.43)
    beam(a,a+.26,pole-.13,pole+.13,.98,.98,.86,iron)
    beam(a+.05,a+.21,pole-.08,pole+.08,8.2,8.2,7.4,iron)
    beam(a+.07,a+.19,Math.min(pole,pole-sign*2.35),Math.max(pole,pole-sign*2.35),8.2,8.2,.12,iron)
    beam(a-.09,a+.35,pole-sign*2.35-.45,pole-sign*2.35+.45,8.23,8.23,.19,0xc0c8cc)
   }
  }
 }
 function pier(d:number){
  const [u,y,v]=point(d,0,0)
  const drop=y-height(u,v)+2
  beam(d-1.6,d+1.6,-edge+.35,edge-.35,-.92,-.92,1.05,0xa9a59c)
  for(const l of [-road*.8,road*.8]){
   beam(d-1.22,d+1.22,l-1.12,l+1.12,-1.85,-1.85,drop,stone)
   beam(d-1.72,d+1.72,l-1.5,l+1.5,-drop+3,-drop+3,4,0x838581)
  }
 }
 if(b===river){
  // The mapped approach includes the rail overpass. Arches span the river only.
  for(const d of [38,76,114,152,190,224,288,352,416,476])pier(d)
  for(const start of [224,288,352]){
   const arch=(t:number)=>-1.03-9.3*(2*t-1)**2
   for(const l of [-5.55,-1.9,1.9,5.55]){
    for(let i=0;i<32;i++){
     const a=start+2*i,h=arch(i/32)
     beam(a,a+2,l-.62,l+.62,h,arch((i+1)/32),1.25,0xd4cfc3)
     if(i%2===0&&h<-1.2)beam(a-.28,a+.28,l-.5,l+.5,-.96,-.96,-h-.77,stone)
    }
   }
  }
 }else{
  const stations=b===whiteHouse?[9,43]:[10,length-10]
  if(b===whiteHouse){
   // A narrow median pier leaves both roadways below unobstructed.
   const d=22.3
   beam(d-.72,d+.72,-edge+.42,edge-.42,-.92,-.92,.93,stone)
   for(let l=-12;l<=12;l+=6){
    beam(d-.46,d+.46,l-.72,l+.72,-1.7,-1.7,7,0xb3ada1)
    beam(d-.62,d+.62,l-1,l+1,-1.7,-1.7,.84,0x93908b)
   }
  }
  stations.forEach(pier)
 }
 for(let l=-road;l<=road;l+=2.4){
  for(let a=0;a<length;a+=10){
   beam(a,Math.min(length,a+10),l-.22,l+.22,-.94,-.94,.6,0x797b7c)
  }
 }
}
