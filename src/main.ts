import {Acoustics} from './acoustics'
import {Weather} from './weather'
import {breeze} from './foliage'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {RiverReflection} from './reflections'
import {loadTextures} from './textures'
import * as T from 'three'
import {initTerrain} from './terrain'
import {ChunkManager} from './chunks'
import {Sky} from './sky'
import {Player} from './player'
import {Life} from './life'
import {controls,toast} from './ui'
import {gps} from './projection'
import {el,mini,bearing} from './map'
async function start(){
 const [city]=await Promise.all([fetch(import.meta.env.BASE_URL+'index.json?v='+import.meta.env.VITE_CITY_VERSION).then(r=>r.json()),initTerrain()])
 const renderer=new T.WebGLRenderer({canvas:el('world'),antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 loadTextures()
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.075,2000)
 new HDRLoader().load(import.meta.env.BASE_URL+'textures/sky.hdr',map=>{
  map.mapping=T.EquirectangularReflectionMapping
  scene.environment=map
 })
 scene.add(camera)
 const chunks=new ChunkManager(scene,city.chunks),sky=new Sky(scene),player=new Player(camera,renderer.domElement),life=new Life(scene)
 const sound=new Acoustics()
 const weather=new Weather(scene)
 const reflection=new RiverReflection()
 const ui=controls(player,renderer,camera,city,chunks,sky)
 let last=performance.now(),sample=last,hud=0,frames=0,fps=0,errors=0
 const p=camera.position
 function frame(now:number){
  const dt=Math.max(0,Math.min(.08,(now-last)/1000));last=now
  const changed=chunks.update(p)
  if(chunks.ready)el('loading').hidden=true
  if(chunks.errors.size>errors){toast('Ошибка загрузки участка карты');errors=chunks.errors.size}
  const active=chunks.ready&&!ui.paused()
  player.update(dt,chunks.local,active)
  if(active)breeze.value+=dt
  weather.update(dt,p)
  sky.update(active?dt:0,p,chunks.radius,weather)
  renderer.toneMappingExposure=sky.exposure
  if(active||changed)life.update(active?dt:0,chunks.local,p,sky.night,weather.rain)
  sound.update(camera,life,weather.rain,player.mode,active)
  reflection.update(renderer,scene,camera,active?dt:0)
  renderer.render(scene,camera)
  frames++
  if(now-sample>=1000){fps=Math.round(frames*1000/(now-sample));ui.adapt(fps);el('fps').textContent=String(fps);frames=0;sample=now}
  if(now-hud>125||changed){
   hud=now
   document.body.classList.toggle('dark',sky.night)
   mini(chunks.visible,p.x,p.z,camera.rotation.y)
   el('coords').textContent=gps(p.x,p.z).map(v=>v.toFixed(5)+'°').join('  ')
   ui.update()
  }
  bearing(camera.rotation.y,sky.night)
  requestAnimationFrame(frame)
 }
 Object.assign(window,{metrics:()=>({traffic:life.stats(),x:p.x,y:p.y,z:p.z,fps,ratio:renderer.getPixelRatio(),mode:player.mode,errors,ready:chunks.ready,loaded:chunks.count,total:chunks.total,...renderer.info.render,...renderer.info.memory})})
 requestAnimationFrame(frame)
}
start().catch(e=>{el('loading').textContent='Ошибка запуска · '+e.message;console.error(e)})
