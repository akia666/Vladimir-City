import type {PerspectiveCamera} from 'three'
import type {Life} from './life'
import {officePass} from './addresses'

// Continuous sources are synthesised at runtime. No audio files or music.
export class Acoustics{
 private context?:AudioContext
 private master?:GainNode
 private ambient:GainNode[]=[]
 private engines:{pan:StereoPannerNode,volume:GainNode,motor:OscillatorNode}[]=[]
 private noise?:AudioBuffer
 private last?:[number,number]
 private distance=0
 private volume=document.querySelector<HTMLInputElement>('#volume')!
 constructor(){
  this.volume.value=localStorage.getItem('audioLevel')??'0'
  const unlock=()=>{
   if(!+this.volume.value&&!this.context)return
   if(!this.context)this.start()
   this.context?.resume()
   this.master?.gain.setTargetAtTime(+this.volume.value/100,this.context!.currentTime,.035)
  }
  window.addEventListener('pointerdown',unlock)
  window.addEventListener('keydown',unlock)
  this.volume.oninput=()=>{localStorage.setItem('audioLevel',this.volume.value);unlock()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.context?.suspend();else unlock()})
 }
 private start(){
  const c=this.context=new AudioContext()
  const master=this.master=c.createGain()
  master.gain.value=0;master.connect(c.destination)
  const buffer=this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
  const samples=buffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  for(const frequency of [340,4100,930]){
   const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
   src.buffer=buffer;src.loop=true
   filter.type='lowpass';filter.frequency.value=frequency;gain.gain.value=0
   src.connect(filter).connect(gain).connect(master);src.start(0,Math.random()*2)
   this.ambient.push(gain)
  }
  for(let i=0;i<4;i++){
   const motor=c.createOscillator(),pan=c.createStereoPanner(),volume=c.createGain()
   motor.type='triangle';volume.gain.value=0
   motor.connect(volume).connect(pan).connect(master);motor.start()
   this.engines.push({pan,motor,volume})
  }
 }
 update(cam:PerspectiveCamera,life:Life,rain:number,mode:string,active:boolean){
  const c=this.context
  if(!c||!this.master||!this.noise||!+this.volume.value)return
  const p=cam.position,t=c.currentTime,yaw=cam.rotation.y
  const indoor=officePass(p.x,p.z)!==undefined?.17:1
  const river=Math.max(0,1-Math.hypot(p.x-710,p.z-770)/180)
  const levels=[.115,rain*.19,river*.12]
  this.ambient.forEach((g,i)=>g.gain.setTargetAtTime(levels[i]*indoor,t,.18))
  const nearby=life.audible(p)
  this.engines.forEach(({pan,motor,volume},i)=>{
   const car=nearby[i]
   volume.gain.setTargetAtTime(car?indoor*.076/(1+car.distance*.23):0,t,.09)
   if(!car)return
   const lateral=(car.x-p.x)*Math.cos(yaw)-(car.z-p.z)*Math.sin(yaw)
   pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,lateral/(car.distance+.1))),t,.07)
   motor.frequency.setTargetAtTime(47+car.speed*4+i*3,t,.08)
  })
  const delta=this.last?Math.hypot(p.x-this.last[0],p.z-this.last[1]):0
  this.last=[p.x,p.z]
  if(!active||mode==='fly'||delta>1)return
  this.distance+=delta
  const bike=mode==='bike'
  if(this.distance<(bike?.33:.79))return
  this.distance=0
  const src=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
  src.buffer=this.noise
  filter.type='lowpass';filter.frequency.value=bike?3800:620+Math.random()*220
  gain.gain.value=bike?.034:.31
  gain.gain.exponentialRampToValueAtTime(.0001,t+(bike?.042:.21))
  src.connect(filter).connect(gain).connect(this.master)
  src.start(t,Math.random()*2);src.stop(t+.24)
 }
}
