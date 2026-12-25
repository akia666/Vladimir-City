import {nightFactor} from './batch'
import * as T from 'three'
export class Sky{
 private sun=new T.DirectionalLight(0xffefd4,2)
 private ambient=new T.HemisphereLight(0xf1f6ff,0xced3d7,1.55)
 private fog=new T.Fog(0xdce9ed)
 private dome=new T.Mesh(new T.SphereGeometry(1600,32,16),new T.ShaderMaterial({
  uniforms:{horizon:{value:this.fog.color},top:{value:new T.Color()}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v;uniform vec3 horizon,top;void main(){
   float y=clamp(normalize(v).y*1.6,0.,1.);
   gl_FragColor=vec4(mix(horizon,top,pow(y,.7)),1.);
   #include <colorspace_fragment>
  }`,side:T.BackSide,depthWrite:false}))
 hour=15.75
 cycle=false
 night=false
 constructor(scene:T.Scene){
  scene.fog=this.fog;this.dome.renderOrder=-10
  scene.add(this.dome,this.sun,this.sun.target,this.ambient)
  this.sun.castShadow=true
  const s=this.sun.shadow
  s.mapSize.set(2048,2048)
  Object.assign(s.camera,{left:-90,right:90,bottom:-90,top:90,near:.5,far:470})
  s.camera.updateProjectionMatrix();s.normalBias=.09;s.bias=-.0002;s.radius=2
 }
 update(dt:number,p:T.Vector3,r:number){
  if(this.cycle)this.hour=(this.hour+dt/30)%24
  const angle=(this.hour-6)*Math.PI/12
  const day=T.MathUtils.smoothstep(Math.sin(angle),-.16,.25)
  nightFactor.value=1-day
  this.night=day<.55
  this.sun.intensity=day*2.38
  this.ambient.intensity=.46+day*.95
  this.sun.color.set(0xffd0a0).lerp(new T.Color(0xfff1de),Math.max(0,Math.sin(angle)))
  this.ambient.color.set(0x779ada).lerp(new T.Color(0xf1f6ff),day)
  this.fog.color.set(0x172b45).lerp(new T.Color(0xe5eff3),day)
  this.dome.material.uniforms.top.value.set(0x060d24).lerp(new T.Color(0x74abdb),day)
  this.dome.position.copy(p)
  this.fog.near=r*.19;this.fog.far=r
  this.sun.target.position.copy(p)
  this.sun.position.set(p.x+145*Math.cos(angle),p.y+40+135*Math.max(0,Math.sin(angle)),p.z+94)
 }
}

