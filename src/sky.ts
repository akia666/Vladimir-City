import {nightFactor} from './batch'
import * as T from 'three'
export class Sky{
 private sun=new T.DirectionalLight(0xffefd4,2)
 private ambient=new T.HemisphereLight(0xf1f6ff,0xced3d7,1.55)
 private fog=new T.Fog(0xdce9ed)
 private dome=new T.Mesh(new T.SphereGeometry(1600,32,16),new T.ShaderMaterial({
  uniforms:{solar:{value:new T.Vector3()},time:{value:0},horizon:{value:this.fog.color},top:{value:new T.Color()}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v;uniform vec3 horizon,top,solar;uniform float time;
  float hashSky(vec2 p){return fract(sin(dot(mod(p,300.),vec2(13.45,72.91)))*347.53);}
  float cloudNoise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hashSky(i),hashSky(i+vec2(1.,0.)),f.x),
              mix(hashSky(i+vec2(0.,1.)),hashSky(i+1.),f.x),f.y);
  }
  void main(){
   float y=clamp(normalize(v).y*1.6,0.,1.);
   gl_FragColor=vec4(mix(horizon,top,pow(y,.7)),1.);
   vec3 dir=normalize(v);
   dir.y=abs(dir.y);
   vec2 uv=dir.xz/max(.045,dir.y)*vec2(1.7,2.8);
   uv+=time*vec2(.004,.002);
   float n=cloudNoise(uv)*.51+cloudNoise(uv*2.13)*.26+cloudNoise(uv*4.3)*.14+cloudNoise(uv*9.)*.09;
   float clouds=smoothstep(.49,.74,n)*smoothstep(.015,.18,dir.y);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,horizon*(.88+.23*n),clouds*.82);
   float disk=max(0.,dot(normalize(v),solar));
   gl_FragColor.rgb+=vec3(1.,.79,.49)*(pow(disk,64.)*.32+pow(disk,900.)*.65+smoothstep(.99993,.99999,disk)*5.)*(1.-clouds*.82)*smoothstep(-.07,.04,solar.y);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,side:T.BackSide,depthWrite:false}))
 hour=15.75
 cycle=false
 night=false
 exposure=1
 quality(q:number){
  const s=this.sun.shadow,size=[1024,2048,3072,4096][q]
  if(size!==s.mapSize.x){s.mapSize.set(size,size);s.map?.dispose();s.map=null}
  s.normalBias=q>=2?.038:.065
 }
 constructor(private scene:T.Scene){
  this.dome.layers.enable(1);this.sun.layers.enable(1);this.ambient.layers.enable(1)
  scene.fog=this.fog;this.dome.renderOrder=-10
  scene.add(this.dome,this.sun,this.sun.target,this.ambient)
  this.sun.castShadow=true
  const s=this.sun.shadow
  s.mapSize.set(2048,2048)
  Object.assign(s.camera,{left:-90,right:90,bottom:-90,top:90,near:.5,far:470})
  s.camera.updateProjectionMatrix();s.normalBias=.09;s.bias=-.0002;s.radius=2
 }
 update(dt:number,p:T.Vector3,r:number,weather:{cloud:number,mist:number,declination:number}){
  if(this.cycle)this.hour=(this.hour+dt/30)%24
  // Equinox at 56.13° N, 40.398° E, UTC+3. Scene Z points south.
  const latitude=56.13*Math.PI/180
  const hourAngle=(this.hour-12-(45-40.398)/15)*Math.PI/12
  const delta=weather.declination,meridian=Math.cos(delta)*Math.cos(hourAngle)
  const altitude=Math.cos(latitude)*meridian+Math.sin(latitude)*Math.sin(delta)
  const solar=this.dome.material.uniforms.solar.value
  solar.set(-Math.cos(delta)*Math.sin(hourAngle),altitude,Math.sin(latitude)*meridian-Math.cos(latitude)*Math.sin(delta))
  this.dome.material.uniforms.time.value+=dt
  const day=T.MathUtils.smoothstep(altitude,-.115,.135)
  this.exposure=1.08-.27*day
  this.scene.environmentIntensity=.018+.24*day
  nightFactor.value=1-day
  this.night=day<.55
  this.sun.intensity=day*3.1*T.MathUtils.smoothstep(altitude,-.04,.23)
  this.ambient.intensity=.21+day*.99
  this.sun.color.set(0xffd0a0).lerp(new T.Color(0xfff1de),Math.max(0,altitude*1.8))
  this.ambient.color.set(0x779ada).lerp(new T.Color(0xf1f6ff),day)
  this.fog.color.set(0x172b45).lerp(new T.Color(0xe5eff3),day)
  this.dome.material.uniforms.top.value.set(0x060d24).lerp(new T.Color(0x74abdb),day)
  const sunset=Math.exp(-Math.pow(altitude/.098,2))
  this.fog.color.lerp(new T.Color(0xf6aa82),sunset*.66)
  this.dome.material.uniforms.top.value.lerp(new T.Color(0x536d9e),sunset*.8)
  this.dome.position.copy(p)
  this.fog.near=r*.19;this.fog.far=r
  this.sun.intensity*=1-weather.cloud*.96
  this.ambient.intensity*=1+weather.cloud*.23
  this.fog.color.lerp(new T.Color(this.night?0x344256:0xb8c3ce),weather.cloud)
  this.dome.material.uniforms.top.value.lerp(this.fog.color,weather.cloud)
  this.dome.material.uniforms.solar.value.multiplyScalar(1-.08*weather.cloud)
  this.fog.near*=1-weather.mist
  this.fog.far*=1-weather.mist*.88
  this.sun.target.position.copy(p)
  this.sun.position.copy(p).addScaledVector(solar,200/(1-.08*weather.cloud))
 }
}

