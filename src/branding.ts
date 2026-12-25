import * as T from 'three'
import {finish,type Site} from './addresses'

const windowPane=new T.MeshPhysicalMaterial({color:0xb1cfdd,transparent:true,opacity:.22,roughness:.13,depthWrite:false,side:T.DoubleSide})
const fixture=new T.MeshBasicMaterial({color:0xfffaeb})
const cache=new Map<string,T.MeshBasicMaterial>()
function print(s:Site,small:boolean){
 const key=s.brand+small
 if(cache.has(key))return cache.get(key)!
 const {magnit,office,red}=finish(s)
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=small?512:224
 const c=canvas.getContext('2d')!
 const green=office?'#429633':'#087b3b',scarlet='#d71928'
 const fill=office||(!magnit&&!red)?green:scarlet
 c.fillStyle=fill;c.fillRect(0,0,2048,canvas.height)
 function text(label:string,x:number,y:number,size:number,width:number,color='white',weight=700){
  c.fillStyle=color;c.font=weight+' '+size+'px Arial';c.textAlign='center';c.textBaseline='middle'
  c.fillText(label,x,y,width)
 }
 if(small){
  if(office){
   text('ОФИС ПРОДАЖ',1024,133,170,1820)
   text('КВАРТИРЫ   •   НОВОСТРОЙКИ',1024,359,110,1840)
  }else{
   text(magnit?'МАГНИТ':'Пятёрочка',1024,127,183,1870)
   text(magnit?'08:00 – 22:00':'ДОБРО ПОЖАЛОВАТЬ',1024,355,142,1810)
  }
 }else if(office){
  c.fillStyle='white'
  for(let i=0;i<4;i++)c.fillRect(104+i*43,133-i*31,31,54+i*31)
  text('КОНТИНЕНТ',1080,85,160,1480)
  text('СТРОИТЕЛЬНАЯ КОМПАНИЯ    •    АГЕНТСТВО НЕДВИЖИМОСТИ',1080,188,42,1610)
 }else if(magnit){
  c.strokeStyle='white';c.lineWidth=13
  c.beginPath();c.roundRect(120,29,181,164,42);c.stroke()
  text('М',210,120,143,153)
  text('М А Г Н И Т',950,118,184,1100)
  text('у дома',1750,136,104,385,'white',500)
 }else{
  c.fillStyle='white';c.beginPath();c.arc(310,117,99,0,Math.PI*2);c.fill()
  text('5',310,132,174,145,scarlet,900)
  c.fillStyle='#78bd31';c.beginPath();c.ellipse(369,35,51,19,-.4,0,Math.PI*2);c.fill()
  text('Пятёрочка',1120,111,200,1330)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const mat=new T.MeshBasicMaterial({map})
 cache.set(key,mat)
 return mat
}
export function branding(group:T.Group,s:Site){
 const {office,h,y,cap}=finish(s)
 function panel(u:number,d:number,v:number,w:number,l:number,small=false){
  const [x,z]=s.pt(u,d)
  const mesh=new T.Mesh(new T.PlaneGeometry(w,l),print(s,small))
  mesh.position.set(x,v,z);mesh.rotation.y=s.yaw
  group.add(mesh)
 }
 if(office){
  for(const side of [-1,1]){
   const [x,z]=s.pt(4*side,.135)
   const glass=new T.Mesh(new T.PlaneGeometry(5.64,h-y-.1),windowPane)
   glass.position.set(x,(h+y)/2,z);glass.rotation.y=s.yaw
   group.add(glass)
  }
  panel(0,-6.70,y+1.74,4.6,.59)
  for(const u of [-4,0,4])for(const d of [-1.4,-3.6,-5.9]){
   const [x,z]=s.pt(u,d)
   const light=new T.Mesh(new T.BoxGeometry(1.7,.04,.32),fixture)
   light.position.set(x,h-.04,z);light.rotation.y=s.yaw
   group.add(light)
  }
  const [x,z]=s.pt(0,-3.4)
  const lamp=new T.PointLight(0xffeed9,13,8,1.6)
  lamp.position.set(x,h-.2,z);group.add(lamp)
 }
 panel(0,cap+.018,h+.43,office?9.58:7.98,.85)
 panel(2,.243,y+1.43,1.27,.39,true)
}
