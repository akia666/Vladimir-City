import {sites} from './addresses'
import type {City,Place,Chunk,Point} from './types'
export const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const gate={x:-98,z:350,name:'Золотые ворота'}
export const bridgeView={name:'Клязьма · вид на арки моста',x:782,z:719}
export const whiteView={name:'Белый дом · Стрелецкий мост',x:-297,z:-269}
export const centre={name:'Большая Московская · витрины',x:95,z:306}
export const stop={name:'Большая Московская · остановка',x:84,z:312.4}
export const sights=[gate,centre,stop,bridgeView,whiteView,...sites,{name:'Стрелецкий мост · тротуар',x:-365,z:-256},{name:'Мост у улицы Мира',x:-1182.38,z:-839.42},{name:'Мост через Клязьму',x:727.65,z:823.88},{name:'Лестница у Георгиевской',x:281.36,z:378.77},{name:'Соборная площадь',x:588,z:126},{name:'Успенский собор',x:628,z:244},{name:'Дмитриевский собор',x:761,z:107}]
const compass=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ']
function surface(id:string){
 const canvas=el<HTMLCanvasElement>(id)
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(canvas.width!==w*2||canvas.height!==h*2){canvas.width=w*2;canvas.height=h*2}
 const ctx=canvas.getContext('2d')!
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h)
 return {ctx,w,h}
}
export function bearing(yaw:number,dark:boolean){
 const {ctx:c,w}=surface('compass')
 const deg=(-yaw*180/Math.PI%360+360)%360
 c.fillStyle=dark?'white':'#152b40';c.font='bold 11px Segoe UI';c.textAlign='center'
 for(let i=Math.floor(deg/5)-14;i<=Math.floor(deg/5)+14;i++){
  const x=w/2+(i*5-deg)*1.95
  c.globalAlpha=Math.min(1,Math.max(0,1.5-Math.abs(x-w/2)/85))
  if(i%9===0)c.fillText(compass[(i/9+8)%8],x,12)
  c.fillRect(x,17,1,i%3===0?8:4)
 }
 c.globalAlpha=1;c.fillStyle=dark?'white':'#245edf';c.fill(new Path2D('M124 32L128 24L132 32Z'))
 el('heading').textContent=Math.round(deg)%360+'°'
}
export function mini(chunks:Chunk[],x:number,z:number,yaw:number){
 const {ctx:c,w,h}=surface('map')
 c.fillStyle='#e7e9e6';c.fillRect(0,0,w,h)
 c.save();c.translate(w/2,h/2);c.scale(.54,.54);c.translate(-x,-z)
 function line(p:Point[]){
  c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i])
 }
 let nearest=Infinity,name='Владимир'
 for(const k of chunks)for(const a of k.areas){
  c.beginPath();line(a.p);a.holes?.forEach(line)
  c.fillStyle=a.type==='water'?'#9ccde2':a.type==='parking'?'#d9dad9':'#bfd8b7';c.fill('evenodd')
 }
 c.beginPath()
 for(const k of chunks)for(const b of k.buildings)line(b.p)
 c.fillStyle='#c1c6c6';c.fill()
 c.lineCap=c.lineJoin='round'
 for(const k of chunks)for(const r of k.roads){
  c.beginPath();line(r.p);c.lineWidth=Math.max(2,r.w);c.strokeStyle=r.type==='rail'?'#8f999f':'white';c.stroke()
  if(!r.name)continue
  for(let i=1;i<r.p.length;i++){
   const [u,v]=r.p[i-1],dx=r.p[i][0]-u,dz=r.p[i][1]-v
   const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
   const d=(x-u-t*dx)**2+(z-v-t*dz)**2
   if(d<nearest){nearest=d;name=r.name}
  }
 }
 c.restore();el('street').textContent=name
 arrow(c,w/2,h/2,yaw)
}
function arrow(c:CanvasRenderingContext2D,x:number,z:number,yaw:number){
 c.save();c.translate(x,z);c.rotate(-yaw)
 c.beginPath();c.arc(0,0,22,0,7);c.fillStyle='#2462eb25';c.fill()
 const p=new Path2D('M0 -14L10 10L0 6L-10 10Z')
 c.strokeStyle='white';c.lineJoin='round';c.lineWidth=4;c.stroke(p);c.fillStyle='#2462eb';c.fill(p);c.restore()
}
export class Atlas{
 dialog=el<HTMLDialogElement>('atlas')
 draw=()=>{}
 constructor(city:City,go:(p:Place)=>void){
  const search=el<HTMLInputElement>('search'),canvas=el<HTMLCanvasElement>('large')
  let x=0,z=0,scale=.05,px=0,pz=0,yaw=0
  const select=(p:Place)=>{this.dialog.close();go(p)}
  const important=/^(Большая Московская улица|проспект Ленина|улица Горького|Георгиевская улица|Суздальский проспект|улица Мира|улица Добросельская|Московское шоссе)$/
  const list=[...sights,...city.streets.sort((a,b)=>Number(important.test(b.name))-Number(important.test(a.name)))]
  const normalize=(s:string)=>s.toLowerCase().replaceAll('ё','е')
  search.oninput=()=>{
   const q=normalize(search.value.trim()).split(/\s+/)
   const results=list.filter(p=>q.every(s=>normalize(p.name).includes(s))).slice(0,80)
   el('results').replaceChildren(...results.map(p=>{
    const b=document.createElement('button')
    b.textContent=p.name;b.onclick=()=>select(p);return b
   }))
   if(!results.length)el('results').textContent='Ничего не найдено'
  }
  search.onkeydown=e=>{if(e.key==='Enter')el('results').querySelector('button')?.click()}
  this.draw=()=>{
   const {w,h,ctx:c}=surface('large')
   c.fillStyle='#e6ece9';c.fillRect(0,0,w,h)
   c.save();c.translate(w/2,h/2);c.scale(scale,scale);c.translate(-x,-z)
   c.beginPath()
   for(const a of city.boundary){
    c.moveTo(...a.p[0]);for(const p of a.p)c.lineTo(...p);c.closePath()
   }
   c.fillStyle='#d5dfd4';c.fill();c.strokeStyle='#92aa96';c.lineWidth=1/scale;c.stroke()
   c.beginPath()
   for(const l of city.lines){
    c.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)c.lineTo(l[i],l[i+1])
   }
   c.strokeStyle='#fff';c.lineWidth=Math.max(1.6/scale,7);c.stroke();c.restore()
   const occupied:number[][]=[]
   c.font='600 12px Segoe UI'
   for(const p of list){
    const u=w/2+(p.x-x)*scale,v=h/2+(p.z-z)*scale
    if(u<0||u>w||v<14||v>h-15||occupied.some(([a,b])=>Math.abs(a-u)<165&&Math.abs(b-v)<36))continue
    occupied.push([u,v]);c.fillStyle='#233846';c.strokeStyle='#ffffffdf';c.lineWidth=3
    c.strokeText(p.name,u,v);c.fillText(p.name,u,v)
   }
   arrow(c,w/2+(px-x)*scale,h/2+(pz-z)*scale,yaw)
  }
  this.open=(a,b,t)=>{
   this.dialog.showModal();px=x=a;pz=z=b;yaw=t
   scale=canvas.clientWidth/12500;this.draw();search.value='';search.dispatchEvent(new Event('input'));search.focus()
  }
  canvas.onwheel=e=>{
   e.preventDefault()
   const next=Math.max(.015,Math.min(.9,scale*Math.exp(-e.deltaY*.0015)))
   x+=(e.offsetX-canvas.clientWidth/2)*(1/scale-1/next)
   z+=(e.offsetY-canvas.clientHeight/2)*(1/scale-1/next)
   scale=next;this.draw()
  }
  let drag=0
  canvas.onpointerdown=e=>{drag=0;canvas.setPointerCapture(e.pointerId)}
  canvas.onpointermove=e=>{if(e.buttons===1){drag+=Math.hypot(e.movementX,e.movementY);x-=e.movementX/scale;z-=e.movementY/scale;this.draw()}}
  canvas.onclick=e=>{
   if(drag>4)return
   const a=x+(e.offsetX-canvas.clientWidth/2)/scale,b=z+(e.offsetY-canvas.clientHeight/2)/scale
   if(city.boundary.some(({p})=>{
    let inside=false
    for(let i=0,j=p.length-1;i<p.length;j=i++){
     const [u,v]=p[i],[s,t]=p[j]
     if((v>b)!==(t>b)&&a<u+(b-v)*(s-u)/(t-v))inside=!inside
    }return inside
   }))select({name:'Владимир',x:a,z:b})
  }
 }
 open:(x:number,z:number,yaw:number)=>void
}


