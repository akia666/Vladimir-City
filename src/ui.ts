import {textureQuality} from './textures'
import {addresses,sites} from './addresses'
import type {WebGLRenderer,PerspectiveCamera} from 'three'
import {Vector3} from 'three'
import type {Player} from './player'
import type {Sky} from './sky'
import type {ChunkManager} from './chunks'
import {Atlas,gate,centre,stop,el,bridgeView,whiteView,sights} from './map'
import type {Place,City} from './types'
import {height} from './terrain'
const paths:Record<string,string>={
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 walk:'M15 4a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0M5 13l2-4 5-2 4 5h4M12 7l-2 7 5 3 1 5M10 14l-2 5-4 3',
 fly:'M3 11 21 3l-8 18-2-8Z M11 13 21 3',
 bike:'M9 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M23 16a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 16l5-8h6l-4 8H5m7 0L8 6H6m13 10L15 4h3',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0Z M12 6v4',
 pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 close:'M5 5l14 14M5 19 19 5'
}
const icon=(k:string)=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
export const clock=(h:number)=>new Date(h*3600000).toISOString().slice(11,16)
let timer=0
export function toast(s:string){
 const t=el('toast');t.textContent=s;t.style.opacity='1';clearTimeout(timer)
 timer=window.setTimeout(()=>t.style.opacity='0',2100)
}
export function controls(player:Player,renderer:WebGLRenderer,cam:PerspectiveCamera,city:City,chunks:ChunkManager,sky:Sky){
 const canvas=renderer.domElement,menu=el<HTMLDialogElement>('menu'),p=cam.position
 const jump=(place:Place)=>{
  let yaw=-1.42,pitch=.225
  if(place.name==='Мост через Клязьму'){yaw=.58;pitch=-.1}
  else if(place.name==='Лестница у Георгиевской'){yaw=.515;pitch=-.14}
  else if(place===stop){yaw=1.23;pitch=-.025}
  else if(place===centre){yaw=-1.209;pitch=.07}
  else if(place===gate)yaw=-1.54
  else if(place.name==='Успенский собор'){yaw=-2.104;pitch=.32}
  else if(place.name==='Дмитриевский собор'){yaw=-1.146;pitch=.23}
  else {yaw=place.name==='Соборная площадь'?-2.54:0;pitch=.03}
  const site=sites.find(s=>s.name===place.name)
  if(site){yaw=site.yaw;pitch=.06}
  if(player.mode==='fly')pitch=-.4
  if(player.mode==='bike')pitch=-.13
  let altitude=player.mode==='fly'?75:0
  if(place===bridgeView||place===whiteView){
   mode('fly')
   const river=place===bridgeView
   yaw=river?2.16:1.75
   pitch=river?.04:.018
   altitude=river?4:2.5
  }else if(place.name.startsWith('Стрелецкий'))yaw=.19
  else if(place.name.startsWith('Мост у'))yaw=-.6
  if(place===centre&&locationKey==='evening'){
   player.teleport(91,306,-1.53,.1,altitude)
   el('loading').hidden=false
   return
  }
  player.teleport(place.x,place.z,yaw,pitch,altitude)
  el('loading').hidden=false
 }

 const atlas=new Atlas(city,jump)
 const paused=()=>menu.open||atlas.dialog.open
 let inspect=false
 const showMap=()=>{atlas.open(p.x,p.z,cam.rotation.y);document.exitPointerLock()}
 const buttons=document.querySelectorAll<HTMLButtonElement>('[data-mode]')
 function mode(m:Player['mode']){
  if(m!=='walk')el('hint').hidden=true
  player.setMode(m)
  buttons.forEach(b=>{
   const active=b.dataset.mode===m
   b.classList.toggle('active',active)
   b.innerHTML=icon(b.dataset.icon!)+(active?b.title.split(' (')[0]:'')
  })
 }
 document.querySelectorAll<HTMLElement>('[data-icon]').forEach(b=>b.innerHTML=icon(b.dataset.icon!))
 buttons.forEach(b=>b.onclick=()=>mode(b.dataset.mode as Player['mode']))
 mode('walk')
 const locationKey=new URLSearchParams(location.search).get('place')
 if(locationKey==='evening')sky.hour=18.15
 const requestedHour=new URLSearchParams(location.search).get('hour')
 if(requestedHour&&+requestedHour>=0&&+requestedHour<24)sky.hour=+requestedHour
 const destinations:Record<string,Place>={...addresses,stop,centre,evening:centre,mira:sights.find(p=>p.name==='Мост у улицы Мира')!,klyazma:bridgeView,white:whiteView,deck:sights.find(p=>p.name==='Мост через Клязьму')!}
 jump(locationKey&&Object.hasOwn(destinations,locationKey)?destinations[locationKey]:gate)
 el('mini').onclick=el('openMap').onclick=showMap
 el('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
 el('settings').onclick=()=>menu.showModal()
 document.querySelectorAll<HTMLButtonElement>('.close,.closeMenu').forEach(b=>b.onclick=()=>b.closest('dialog')!.close())
 canvas.onclick=()=>{if(!paused()&&!document.pointerLockElement)canvas.requestPointerLock()?.catch(()=>toast('Удерживайте левую кнопку мыши для обзора'))}
 document.onpointerlockchange=()=>{
  if(document.pointerLockElement)el('hint').hidden=true
  else if(!paused())menu.showModal()
 }
 window.addEventListener('keydown',e=>{
  if(e.repeat)return
  if(paused()){
   if(e.code==='KeyM'&&atlas.dialog.open&&document.activeElement!==el('search'))atlas.dialog.close()
   return
  }
  if(e.code==='KeyH')document.body.classList.toggle('clean')
  if(e.code==='Escape'){e.preventDefault();menu.showModal();document.exitPointerLock()}
  if(e.code==='KeyM'){e.preventDefault();showMap()}
  if(e.code==='KeyB')mode(player.mode==='bike'?'walk':'bike')
  if(e.code==='KeyF')mode(player.mode==='fly'?'walk':'fly')
  if(e.code==='KeyI'){inspect=!inspect;if(!inspect)el('inspect').style.display='none'}
  if(e.code==='KeyW')el('hint').hidden=true
 })
 const quality=el<HTMLSelectElement>('quality')
 quality.selectedIndex=Number(localStorage.getItem('quality')??1)
 let scale=1,slow=0,fast=0
 function resize(){
  const q=quality.selectedIndex
  renderer.setPixelRatio(Math.min(devicePixelRatio,[.75,1,1.6,2][q])*scale)
  renderer.setSize(innerWidth,innerHeight,false)
  textureQuality(q)
  sky.quality(q)
  renderer.shadowMap.enabled=q>0
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  if(atlas.dialog.open)atlas.draw()
 }
 quality.onchange=()=>{scale=1;slow=fast=0;localStorage.setItem('quality',String(quality.selectedIndex));resize()}
 window.onresize=resize;resize()
 const range=el<HTMLInputElement>('range'),speed=el<HTMLInputElement>('speed'),hour=el<HTMLInputElement>('clock')
 range.value=localStorage.getItem('range')??'540';speed.value=localStorage.getItem('speed')??'1'
 hour.value=String(sky.hour)
 function settings(){
  sky.hour=+hour.value;player.sensitivity=+speed.value;chunks.radius=+range.value
  el('rangeVal').textContent=range.value+' м';el('speedVal').textContent=speed.value+'×';el('clockVal').textContent=clock(sky.hour)
  localStorage.setItem('range',range.value);localStorage.setItem('speed',speed.value)
 }
 range.oninput=speed.oninput=hour.oninput=settings;settings()
 el<HTMLInputElement>('cycle').onchange=()=>sky.cycle=el<HTMLInputElement>('cycle').checked
 return {paused,adapt(fps:number){
  if(paused()||document.hidden||!chunks.ready)return
  const target=quality.selectedIndex===0?30:60
  slow=fps<target*.8?slow+1:0
  fast=fps>=target*.96?fast+1:0
  const next=slow>=3?Math.max(.66,scale-.1):fast>=9?Math.min(1,scale+.05):scale
  if(next!==scale){scale=next;fast=slow=0;resize()}
 },update(){
  hour.value=String(sky.hour);el('clockVal').textContent=el('time').textContent=clock(sky.hour)
  if(!inspect)return
  const dir=cam.getWorldDirection(new Vector3())
  let best=250,text='Наведите на здание'
  for(const chunk of chunks.local)for(const b of chunk.buildings){
   for(let i=0;i<b.p.length;i++){
    const [x,z]=b.p[i],[a,d]=b.p[(i+1)%b.p.length],dx=a-x,dz=d-z
    const det=dir.x*dz-dir.z*dx
    if(Math.abs(det)<1e-8)continue
    const t=((x-p.x)*dz-(z-p.z)*dx)/det,u=((x-p.x)*dir.z-(z-p.z)*dir.x)/det
    if(t<0||t>=best||u<0||u>1)continue
    const y=p.y+t*dir.y-height(x,z)
    const h=({r5612148:31,r5606302:35.5,w129295802:29.65} as Record<string,number>)[b.id??'']??b.h
    if(y<0||y>h)continue
    best=t;text=(b.name??'Здание')+' · '+(b.estimated?'≈ ':'')+h+' м'
   }
  }
  el('inspect').textContent=text;el('inspect').style.display='block'
 }}
}


