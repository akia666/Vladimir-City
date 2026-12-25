import type {Building,Point} from './types'
import {Batch,at,triangulate,dist,mix} from './batch'

const ivory=0xf5f2e9, slate=0x516166, gold=0xfbc44d, glass=0x536170
function windowArch(m:Batch,a:Point,b:Point,y:number,top:number){
  const r=dist(a,b)/2,base=top-r
  const pt=(t:number)=>mix(a,b,(1+t)*.5)
  m.wall(a,b,y,base,glass)
  for(const s of [-1,1])m.wall(pt(s),pt(s*1.35),y,base,0xd7d3c7)
  const arc=(i:number,k:number)=>at(pt(k*Math.cos(i*Math.PI/8)),base+r*k*Math.sin(i*Math.PI/8))
  for(let i=0;i<8;i++){
    m.tri(at(pt(0),base),arc(i,1),arc(i+1,1),glass)
    m.quad(arc(i,1),arc(i+1,1),arc(i+1,1.35),arc(i,1.35),0xd7d3c7)
  }
}
// Ring profiles are pairs of (radius, elevation). Heights relative to DEM.
// OSM part heights and positions, simplified profiles, fenestration and trims.
function lathe(m:Batch,p:Point,y:number,profile:Point[],col:number,n=24){
  const v=(i:number,j:number):Point=>[p[0]+profile[j][0]*Math.cos(i*Math.PI*2/n),p[1]+profile[j][0]*Math.sin(i*Math.PI*2/n)]
  for(let i=0;i<n;i++)for(let j=1;j<profile.length;j++){
    const a=profile[j-1][1]+y,b=profile[j][1]+y
    m.quad(at(v(i,j-1),a),at(v(i+1,j-1),a),at(v(i+1,j),b),at(v(i,j),b),col)
  }
}
function dome(m:Batch,p:Point,y:number,base:number,top:number,r:number,cross=1.6){
  const neck=top-r*2
  lathe(m,p,y,[[r*.83,base],[r*.83,neck-.35],[r*.94,neck-.27],[r*.94,neck],[0,neck]],ivory)
  for(let i=0;i<12;i++){
    const pt=(j:number):Point=>[p[0]+r*.845*Math.cos(j*Math.PI/6),p[1]+r*.845*Math.sin(j*Math.PI/6)]
    windowArch(m,pt(i-.14),pt(i+.14),y+base+.42,y+neck-.55)
  }
  lathe(m,p,y,[[r*.78,neck],[r*.96,neck+r*.33],[r,neck+r*.68],[r*.88,neck+r],[r*.4,neck+r*1.48],[r*.09,top-.12],[0,top]],gold)
  lathe(m,p,y,[[.085,top-.15],[.085,top+cross],[0,top+cross]],gold,8)
  for(const s of [-1,1])m.wall([p[0]-.18*cross,p[1]-s*.2*cross],[p[0]+.18*cross,p[1]+s*.2*cross],y+top+.58*cross,y+top+.58*cross+.16,gold)
}

function gate(m:Batch,p:Point[],y:number,low:number){
  const c:Point=[-54.3,348.6]
  const pt=(u:number,v:number):Point=>[c[0]+.968*u+.25*v,c[1]-.25*u+.968*v]
  const cross=([x,z]:Point)=>.25*(x-c[0])+.968*(z-c[1])
  // Keep the curved OSM buttress outlines, open both mapped portals.
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length]
    if(Math.abs(cross(a)+cross(b))<4.4)continue
    m.wall(a,b,y+.68,y+.88,0xe3ded3)
    m.wall(a,b,y+.88,y+9.84,ivory)
    m.wall(a,b,y+9.84,y+10.02,0xd3cdc0)
    m.wall(a,b,y+10.02,y+10.5,ivory)
    m.wall(a,b,low-1,y+.68,0xccc6b8)
    if(dist(a,b)>1 && Math.abs(a[0]-c[0])>7){
      const face=(t:number):Point=>{const [x,z]=mix(a,b,t);return [x+.004*(x-c[0]),z+.004*(z-c[1])]}
      windowArch(m,face(.34),face(.66),y+6.6,y+8.8)
    }
  }
  for(const s of [-1,1]){
    m.wall(pt(-9.1,s*2.85),pt(9.25,s*2.85),low-1,y+11.15,0xd8d4c8)
    m.wall(pt(-9.1,s*9),pt(9.25,s*9),y+10.3,y+15,ivory,6,1)
    for(const dir of [-1,1]){
      const center=pt(dir*8.46,s*6.94)
      lathe(m,center,y,[[4.18,10.48],[4.3,10.62],[.16,13.4],[0,13.42]],slate)
      lathe(m,center,y,[[4.17,10.12],[4.31,10.26],[4.31,10.56],[0,10.56]],ivory)
    }
  }
  triangulate(p,[],(a,b,d)=>{
    if([a,b,d].every(q=>Math.abs(cross(q))>2.36)&&Math.sign(cross(a))===Math.sign(cross(b))&&Math.sign(cross(b))===Math.sign(cross(d)))
      m.tri(at(a,y+10.5),at(b,y+10.5),at(d,y+10.5),slate)
  })
  for(let i=0;i<24;i++){
    const arc=(u:number,j:number,r:number)=>at(pt(u,r*Math.cos(j*Math.PI/24)),y+11.15+r*Math.sin(j*Math.PI/24))
    m.quad(arc(-9.1,i,2.85),arc(-9.1,i+1,2.85),arc(9.25,i+1,2.85),arc(9.25,i,2.85),0xd8d4c8)
    for(const u of [-9.1,9.25]){
      const a=arc(u,i,2.85),b=arc(u,i+1,2.85)
      m.quad(a,b,[b[0],y+15,b[2]],[a[0],y+15,a[2]],ivory)
      const f=u*1.008
      m.quad(arc(f,i,2.85),arc(f,i+1,2.85),arc(f,i+1,3.2),arc(f,i,3.2),0xddd5c5)
      m.quad(arc(f,i,3.2),arc(f,i+1,3.2),arc(f,i+1,3.46),arc(f,i,3.46),0xfffdf5)
    }
  }
  for(const u of [-9.1,9.25])for(const s of [-1,1]){
    m.wall(pt(u,s*2.85),pt(u,s*9),y+10.28,y+15,ivory)
    m.wall(pt(u*1.008,s*2.85),pt(u*1.008,s*3.2),low-.4,y+11.16,0xddd5c5)
    m.wall(pt(u*1.008,s*3.2),pt(u*1.008,s*3.46),low-.4,y+11.16,0xfffdf5)
  }
  const sq=(i:number,r:number)=>pt(i===0||i===3?-r:r,i<2?-r:r)
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    m.wall(sq(i,9.38),sq(j,9.38),y+14.69,y+14.92,0xdfdace)
    m.wall(sq(i,9.38),sq(j,9.38),y+14.92,y+15.2,ivory)
    m.quad(at(sq(i,9.55),y+15.2),at(sq(j,9.55),y+15.2),at(sq(j,4),y+18),at(sq(i,4),y+18),slate)
  }
  lathe(m,c,y,[[4.46,17.35],[4.46,21.5],[4.7,21.7],[4.7,21.9]],ivory)
  for(let j=0;j<12;j++){
    const face=(k:number)=>pt(4.52*Math.cos(k*Math.PI/6),4.52*Math.sin(k*Math.PI/6))
    windowArch(m,face(j-.2),face(j+.2),y+18.28,y+20.92)
  }
  lathe(m,c,y,[[4.78,21.9],[4.25,22.95],[3.32,23.78],[1.8,24.5],[0,24.5]],slate)
  dome(m,c,y,24.15,31,1.98)
}

// White stone arcades and semicircular roof bays on the mapped wall planes.
function arcade(m:Batch,a:Point,b:Point,y:number,top:number,count:number,entry:boolean){
  const len=dist(a,b),w=len/count
  const x=(a[1]-b[1])/len,z=(b[0]-a[0])/len
  const point=(t:number,d=.08):Point=>[a[0]+(b[0]-a[0])*t/count+x*d,a[1]+(b[1]-a[1])*t/count+z*d]
  m.wall(point(0),point(count),top-7.5,top-7.16,0xd1c6b0)
  m.wall(point(0),point(count),top-6.12,top-5.9,0xddd4c2)
  m.wall(point(0),point(count),y-1,y+.5,0xcac0ad)
  for(let i=0;i<count;i++){
    const r=Math.min(w*.5,2.66)
    const arc=(k:number,d:number,f=1)=>at(point(i+.5+.5*Math.cos(k*Math.PI/12)*f,d),top+r*f*Math.sin(k*Math.PI/12))
    for(let k=0;k<12;k++){
      m.tri(at(point(i+.5),top),arc(k,.08),arc(k+1,.08),ivory)
      m.quad(arc(k,.1),arc(k+1,.1),arc(k+1,.1,.87),arc(k,.1,.87),0xe2dccc)
      m.quad(arc(k,.15),arc(k+1,.15),arc(k+1,-2.5),arc(k,-2.5),slate)
      m.tri(at(point(i+.5,-2.5),top),arc(k,-2.5),arc(k+1,-2.5),slate)
    }
    windowArch(m,point(i+.43),point(i+.57),top-4.9,top-.94)
    for(let j=0;j<7;j++){
      const start=i+j/7
      m.wall(point(start,.115),point(start+.1,.115),top-7.12,top-6.26,0xded7c7)
    }
    m.wall(point(i-.036,.14),point(i+.036,.14),y,top,0xe2ded3)
    if(entry&&i===Math.floor(count/2))windowArch(m,point(i+.31,.16),point(i+.69,.16),y-1,top-9.4)
  }
}

export function landmark(m:Batch,b:Building,y:number,low:number){
  if(b.type==='gatehouse'&&b.name==='Золотые ворота'){gate(m,b.p,y,low);return true}
  const dormition=b.name==='Собор Успения Пресвятой Богородицы'&&dist(b.p[0],[700,288])<70
  if(!dormition && b.name!=='Дмитриевский собор')return false
  const p=b.p,top=y+(dormition?b.h:14.6)
  for(let i=0;i<p.length;i++){
    const a=p[i],c=p[(i+1)%p.length],length=dist(a,c)
    m.wall(a,c,low-.8,top,ivory)
    if(dormition&&length>2.5)arcade(m,a,c,y,top,Math.max(1,Math.round(length/5)),dist(a,[687,306])<1.6)
  }
  triangulate(p,b.holes,(a,c,d)=>m.tri(at(a,top),at(c,top),at(d,top),slate))
  if(dormition){
    dome(m,[707.3,300.7],y,b.h,35.5,4.7)
    for(const p of [[708,287],[703,317],[719,310],[692,294]] as Point[])dome(m,p,y,b.h,28.5,2.68)
    const tower:Point=[685.6,255.5]
    lathe(m,tower,y,[[6.2,b.h],[6.2,27],[6.5,27.2],[5,28],[5,37],[5.3,37.5],[4,38],[4,44],[0,44]],ivory,8)
    for(const [r,base,h] of [[6.2,b.h+.3,26.5],[5,28.5,36.4],[4,38.2,43.4]]){
      const pt=(i:number):Point=>[tower[0]+(r+.09)*Math.cos(i*Math.PI/4),tower[1]+(r+.09)*Math.sin(i*Math.PI/4)]
      for(let i=0;i<8;i++)windowArch(m,mix(pt(i),pt(i+1),.23),mix(pt(i),pt(i+1),.77),y+base,y+h)
    }
    lathe(m,tower,y,[[4.4,44],[2.5,47],[0,55]],gold,8)
  }else{
    const corners=([[793,84],[800,99],[815,91],[807,77]] as Point[]).map(q=>p.reduce((a,b)=>dist(a,q)<dist(b,q)?a:b))
    for(const i of [0,1,3])arcade(m,corners[i],corners[(i+1)%4],y,top,3,true)
    dome(m,[803.2,88.1],y,14.6,29.65,3.58,4.39)
  }
  return true
}
