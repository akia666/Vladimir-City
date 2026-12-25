import * as T from 'three'
import {water} from './batch'
import {seasonTint} from './foliage'
import {officePass} from './addresses'

export class Weather {
 declination=0
 rain=0
 cloud=0
 mist=0
 snow=0
 private time=0
 private choice=document.querySelector<HTMLSelectElement>('#weather')!
 private season=document.querySelector<HTMLSelectElement>('#season')!
 private drops=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({transparent:true,opacity:.27,depthWrite:false,color:0xbacee1}))
 private flakes=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({transparent:true,size:.048,opacity:.88,depthWrite:false}))
 constructor(scene:T.Scene){
  for(const [name,input] of [['weather',this.choice],['season',this.season]] as const){
   const selected=new URLSearchParams(location.search).get(name)??localStorage.getItem(name)
   if(selected&&[...input.options].some(o=>o.value===selected))input.value=selected
   input.onchange=()=>localStorage.setItem(name,input.value)
  }
  for(const obj of [this.drops,this.flakes]){
   obj.frustumCulled=false
   obj.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(2400*6),3).setUsage(T.DynamicDrawUsage))
   scene.add(obj)
  }
 }
 update(dt:number,p:T.Vector3){
  const key=this.choice.value,season=this.season.value
  this.time+=dt
  this.declination=T.MathUtils.damp(this.declination,season==='winter'?-.35:season==='spring'?.14:season==='autumn'?-.105:0,.74,dt)
  const approach=(v:number,target:number,speed=1.5)=>T.MathUtils.damp(v,target,speed,dt)
  this.rain=approach(this.rain,key==='storm'?1:key==='rain'?.45:0)
  this.cloud=approach(this.cloud,key==='clear'?0:key==='clouds'?.45:.94)
  this.mist=approach(this.mist,key==='fog'?1:key==='storm'?.56:this.cloud*.24)
  this.snow=approach(this.snow,key==='snow'?1:0)
  water.wet.value=approach(water.wet.value,Math.min(1,this.rain*1.6),.54)
  water.ice.value=approach(water.ice.value,season==='winter'?1:this.snow*.85,.51)
  const tint=season==='winter'?0xb8c3c4:season==='autumn'?0xff8e32:season==='spring'?0xd5ff92:0xffffff
  seasonTint.value.lerp(new T.Color(tint),1-Math.exp(-dt))
  this.drops.visible=this.rain>.01
  this.flakes.visible=this.snow>.01
  if(officePass(p.x,p.z)!==undefined&&p.y<167){
   this.drops.visible=this.flakes.visible=false
  }
  for(const obj of [this.drops,this.flakes]){
   if(!obj.visible)continue
   const snow=obj===this.flakes,t=this.time
   const count=Math.floor(2400*(snow?this.snow:this.rain))
   const pos=obj.geometry.attributes.position
   for(let i=0;i<count;i++){
    const dx=snow?.41*t+.45*Math.sin(i+t):2*t
    const wrap=(v:number)=>v-38*Math.floor(v/38)-19
    const x=p.x+wrap(i*19.7913+dx-p.x)
    const z=p.z+wrap(i*i*.73187-p.z)
    const h=i*8.3517-t*(snow?1.13:14)-p.y
    const y=p.y+h-14*Math.floor(h/14)-2.4
    if(snow)pos.setXYZ(i,x,y,z)
    else {pos.setXYZ(i*2,x,y,z);pos.setXYZ(i*2+1,x-.044,y+.31,z)}
   }
   obj.geometry.setDrawRange(0,count*(snow?1:2))
   pos.needsUpdate=true
  }
 }
}
