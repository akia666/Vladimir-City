import {pavementAt} from './kerbs'
import {Spray} from './spray'
import {water} from './batch'
import {Citizens} from './citizens'
import {plateAtlas} from './plates'
import {busModel,animateBus} from './transit'
import * as THREE from 'three'
import {height} from './terrain'
import {surfaceHeight} from './structures'
import type {Chunk,Point} from './types'
import {nearby,separate} from './player'

type Lane={artery:boolean,width:number,a:Point,b:Point,key:string,end:string,dx:number,dz:number,length:number,offset:number,speed:number,walk:boolean,raised:boolean,limit:number}
type Agent={bus?:boolean,waiting?:number,served?:Point,open?:number,next?:Lane,blink?:number,braking?:boolean,lane:Lane,d:number,x:number,y:number,z:number,speed:number,yaw:number,age:number,blocked:number,color:number,bias:number,pace:number}
type Lamp={x:number,z:number,dx:number,dz:number,signal:boolean}
const carTypes=/^(trunk|primary|secondary|tertiary|residential|unclassified|living_street|motorway)(_link)?$/
const walkTypes=/^(footway|pedestrian|path|sidewalk|steps)$/
const coats=[0x9a6f53,0x646e6a,0x424957,0xab9d80,0x6a5654,0x46534c,0x867b6c]
const paint=[0xf1ede4,0x333e47,0x758594,0xc0c1ba,0x8c4d42,0x9b9587,0x444543]
const key=(a:Point,walk:boolean)=>(walk?'p':'v')+Math.round(a[0]*10)+','+Math.round(a[1]*10)
const apart=(a:{x:number,z:number},b:{x:number,z:number})=>Math.hypot(a.x-b.x,a.z-b.z)
const white=new THREE.Color()
const temp=new THREE.Object3D()
const hair=[0x4f3828,0x292522,0xb28c60,0x756558,0x392c2b,0x948b82]
const jeans=[0x344351,0x3e3a37,0x514f48,0x303437]

// Chamfered belt lines, each given as height, half width, rear and nose.
// The roof narrows towards the centre and the windscreen slopes more than the back.
function coachwork(rings:number[][]){
  const pos:number[]=[]
  const loops=rings.map(([y,w,r,f,c])=>[
    [-w+c,y,r],[w-c,y,r],[w,y,r+c],[w,y,f-c],
    [w-c,y,f],[-w+c,y,f],[-w,y,f-c],[-w,y,r+c]
  ])
  for(let j=1;j<loops.length;j++){
    const lo=loops[j-1],hi=loops[j]
    for(let i=0;i<8;i++){
      const n=(i+1)%8
      pos.push(...lo[i],...hi[i],...hi[n],...lo[i],...hi[n],...lo[n])
    }
  }
  const top=loops[loops.length-1],base=loops[0]
  for(let i=1;i<7;i++)pos.push(...top[0],...top[i+1],...top[i],...base[0],...base[i],...base[i+1])
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.computeVertexNormals()
  return g
}

// One draw per geometry/material pair. The moving batches stay near the camera.
class Batch {
  mesh:THREE.InstancedMesh
  constructor(scene:THREE.Scene,geometry:THREE.BufferGeometry,max:number,glow=false){
    const material=glow?new THREE.MeshBasicMaterial():new THREE.MeshLambertMaterial()
    this.mesh=new THREE.InstancedMesh(geometry,material,max)
    this.mesh.count=0
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.castShadow=!glow
    this.mesh.receiveShadow=!glow
    this.mesh.frustumCulled=false
    scene.add(this.mesh)
  }
  add(x:number,y:number,z:number,w:number,h:number,l:number,angle:number,color:number,tilt=0,roll=0){
    const m=this.mesh
    if(m.count>=m.instanceMatrix.count)return
    temp.position.set(x,y,z)
    temp.scale.set(w,h,l)
    temp.rotation.set(tilt,angle,roll,'YXZ')
    temp.updateMatrix()
    m.setMatrixAt(m.count,temp.matrix)
    m.setColorAt(m.count++,white.setHex(color))
  }
  commit(){
    this.mesh.instanceMatrix.needsUpdate=true
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true
  }
}

export class Life {
  private parts:Batch
  private globes:Batch
  private wheels:Batch
  private lights:Batch
  private pools:Batch
  private umbrellas:Batch
  private rain=0
  audible(p:THREE.Vector3){
    return this.agents.filter(a=>!a.lane.walk&&apart(a,p)<55).map(a=>({x:a.x,z:a.z,distance:Math.hypot(p.y-a.y,p.x-a.x,p.z-a.z),speed:a.speed})).sort((a,b)=>a.distance-b.distance).slice(0,4)
  }
  private bodies:Batch
  private glass:Batch
  private batches:Batch[]
  private lanes:Lane[]=[]
  private graph=new Map<string,Lane[]>()
  private agents:Agent[]=[]
  private poles:Lamp[]=[]
  private signals:Point[]=[]
  private origin={x:Infinity,z:Infinity}
  private time=0
  private checked=-1
  private seen:Chunk[]=[]
  private citizens=new Citizens()
  private occlusion:Batch
  private plates:Batch
  private spray:Spray
  private seed=43
  private stops:Point[]=[]
  private coach=busModel()
  private city:THREE.Scene
  private buses:THREE.Group[]=[]
  private shown=0
  private lastBus=-20
  stats(){
   const bus=this.agents.find(a=>a.bus)
   return {rigs:this.citizens.count,buses:this.shown,people:this.agents.filter(a=>a.lane.walk).length,vehicles:this.agents.filter(a=>!a.lane.walk).length,bus:bus&&{x:bus.x,z:bus.z,speed:bus.speed,open:bus.open}}
  }

  constructor(scene:THREE.Scene){
    this.city=scene
    this.spray=new Spray(scene)
    this.umbrellas=new Batch(scene,new THREE.SphereGeometry(.5,16,6,0,Math.PI*2,0,Math.PI/2),68)
    this.parts=new Batch(scene,new THREE.BoxGeometry(),3800)
    this.globes=new Batch(scene,new THREE.SphereGeometry(.5,12,8),1800)
    this.wheels=new Batch(scene,new THREE.CylinderGeometry(.5,.5,1,14).rotateZ(Math.PI/2),430)
    this.bodies=new Batch(scene,coachwork([
      [.23,.79,-2,2,.19],[.32,.89,-2.1,2.1,.15],[.66,.91,-2.12,2.1,.16],
      [.79,.89,-2.1,2.07,.17],[.91,.85,-1.97,1.26,.15],[.95,.84,-1.64,1.18,.13]
    ]),36)
    this.glass=new Batch(scene,coachwork([
      [0,.845,-1.65,1.22,.13],[.46,.717,-1.12,.51,.135],[.5,.69,-1.05,.46,.12]
    ]),36)
    this.bodies.mesh.material=new THREE.MeshStandardMaterial({roughness:.27,metalness:.43})
    this.glass.mesh.material=new THREE.MeshStandardMaterial({roughness:.11,metalness:.37,transparent:true,opacity:.73})
    this.lights=new Batch(scene,new THREE.BoxGeometry(),500,true)
    const geom=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)
    this.plates=new Batch(scene,new THREE.PlaneGeometry(1,1),78,true)
    this.plates.mesh.material=plateAtlas()
    this.plates.mesh.setColorAt(0,white.setRGB(1,1,1))
    this.occlusion=new Batch(scene,geom,128,true)
    this.pools=new Batch(scene,geom,264,true)
    const mat=this.pools.mesh.material as THREE.MeshBasicMaterial
    const px=new Uint8Array(64*64*4)
    for(let i=0;i<4096;i++){
      const a=Math.max(0,1-Math.hypot(i%64-31.5,(i>>6)-31.5)/32)
      px.set([255,226,161,Math.round(a*a*120)],i*4)
    }
    mat.map=new THREE.DataTexture(px,64,64)
    mat.map.needsUpdate=true
    mat.transparent=true;mat.depthWrite=false;mat.blending=THREE.AdditiveBlending
    const ao=this.occlusion.mesh.material as THREE.MeshBasicMaterial
    const contact=px.slice()
    for(let i=0;i<4096;i++){
      const d=Math.hypot((i%64-31.5)/32,((i>>6)-31.5)/32)
      contact.set([255,255,255,Math.round(164*(1-THREE.MathUtils.smoothstep(d,.24,1)))],i*4)
    }
    ao.map=new THREE.DataTexture(contact,64,64)
    ao.map.needsUpdate=true;ao.transparent=true;ao.depthWrite=false
    this.batches=[this.plates,this.occlusion,this.umbrellas,this.parts,this.globes,this.wheels,this.lights,this.pools,this.bodies,this.glass]
  }
  private random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  private rebuild(chunks:Chunk[],p:THREE.Vector3){
    this.origin={x:p.x,z:p.z}
    this.seen=chunks.slice()
    this.graph.clear()
    this.stops=[]
    this.lanes=[];this.poles=[];this.signals=[]
    const ids=new Set<string>()
    const add=(a:Point,b:Point,walk:boolean,offset:number,speed:number,raised:boolean,limit:number,width:number,artery:boolean)=>{
      const start=key(a,walk),end=key(b,walk),id=start+'>'+end
      const length=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(length<.1||ids.has(id))return
      ids.add(id)
      const lane={width,artery,a,b,key:start,end,dx:(b[0]-a[0])/length,dz:(b[1]-a[1])/length,length,offset,speed,walk,raised,limit}
      this.lanes.push(lane)
      if(!this.graph.has(start))this.graph.set(start,[])
      this.graph.get(start)!.push(lane)
      return lane
    }
    for(const chunk of chunks){
      for(const [kind,x,z] of chunk.fixtures??[])if(kind==='bus_stop')this.stops.push([x,z])
      for(const point of chunk.signals??[]){
        if(Math.hypot(point[0]-p.x,point[1]-p.z)<210)this.signals.push(point)
      }
      for(const road of chunk.roads){
        const walk=walkTypes.test(road.type)
        if(!walk&&!carTypes.test(road.type))continue
        const raised=!!road.bridge||road.type==='steps'
        const limit=raised?Math.max(0,road.w/2-(walk?0.34:1.04)):Infinity
        const speed=road.type==='steps'?0.85:walk?1.32:road.w>=7?10:6.5
        const offset=walk?0.31:road.oneway&&road.w<5.2?0:Math.min(2.2,road.w*.23)
        let next=15
        for(let i=1;i<road.p.length;i++){
          const a=road.p[i-1],b=road.p[i]
          if((Math.max(a[0],b[0])<p.x-260)||(Math.min(a[0],b[0])>p.x+260)||
             (Math.max(a[1],b[1])<p.z-260)||(Math.min(a[1],b[1])>p.z+260))continue
          const lane=add(a,b,walk,offset,speed,raised,limit,road.w,!!road.wire&&road.w>=6.3)
          if(walk||!road.oneway)add(b,a,walk,offset,speed,raised,limit,road.w,!!road.wire&&road.w>=6.3)
          if(!lane||walk||road.w<5||raised)continue
          const {dx,dz,length}=lane
          for(;next<length;next+=38){
            const x=a[0]+dx*next-dz*(road.w/2+.24),z=a[1]+dz*next+dx*(road.w/2+.24)
            if(Math.hypot(x-p.x,z-p.z)>200)continue
            if(!nearby(chunks,x,z,.15).some(box=>separate({x,z},.15,box)))this.poles.push({x,z,dx,dz,signal:false})
          }
          next-=length
        }
      }
    }
    for(const [x,z] of this.signals){
      let best=12,selected:Lane|undefined
      for(const lane of this.lanes){
        if(lane.walk)continue
        const d=Math.hypot(lane.b[0]-x,lane.b[1]-z)
        if(d<best){best=d;selected=lane}
      }
      if(!selected)continue
      const {dx,dz,offset}=selected,r=Math.max(3,offset*2.2)
      this.poles.push({x:x-dz*r,z:z+dx*r,dx,dz,signal:true})
    }
    // Omit estimated poles in junctions, where they would obstruct another lane.
    this.poles=this.poles.filter(pole=>pole.signal||!this.lanes.some(l=>{
      if(l.walk)return false
      const x=pole.x-l.a[0],z=pole.z-l.a[1],t=x*l.dx+z*l.dz
      return t>=0&&t<=l.length&&Math.abs(z*l.dx-x*l.dz-l.offset)<1.17
    }))
    this.poles.sort((a,b)=>Number(b.signal)-Number(a.signal)||apart(p,a)-apart(p,b))
    this.poles.length=Math.min(110,this.poles.length)
    this.agents=this.agents.filter(a=>ids.has(a.lane.key+'>'+a.lane.end))
  }
  private populate(p:THREE.Vector3,chunks:Chunk[]){
    if(!this.lanes.length)return
    let people=0
    for(const a of this.agents)if(a.lane.walk)people++
    let cars=this.agents.length-people
    // Populate from an actual stop and its closest right-hand carriageway.
    if(this.time-this.lastBus>11&&!this.agents.some(a=>a.bus)){
      const sorted=this.stops.slice().sort((a,b)=>Math.hypot(a[0]-p.x,a[1]-p.z)-Math.hypot(b[0]-p.x,b[1]-p.z))
      for(const stop of sorted){
        if(Math.hypot(stop[0]-p.x,stop[1]-p.z)>155)break
        let best=Infinity,chosen:Agent|undefined
        for(const lane of this.lanes){
          if(!lane.artery||lane.walk||lane.raised)continue
          const {dx,dz,width}=lane
          const u=stop[0]-lane.a[0],v=stop[1]-lane.a[1]
          const d=u*dx+v*dz,side=v*dx-u*dz
          if(d<0||d>lane.length||side<width*.34||side>width*.5+9)continue
          const offset=width*.5-1.52
          const x=lane.a[0]+dx*d-dz*offset,z=lane.a[1]+dz*d+dx*offset
          if(side>=best||apart(p,{x,z})<5.4||this.agents.some(a=>apart(a,{x,z})<7))continue
          best=side
          chosen={bus:true,waiting:6.5,open:1,served:stop,lane,d,x,z,y:this.elevation(lane,x,z),speed:0,yaw:Math.atan2(dx,dz),age:0,blocked:0,color:0xbb241f,bias:0,pace:.88}
        }
        if(chosen){this.agents.push(chosen);cars++;this.lastBus=this.time;break}
      }
    }
    const initial=this.time<2
    const candidates=initial?this.lanes.filter(l=>l.length>8&&Math.hypot(l.a[0]-p.x,l.a[1]-p.z)<85):[]
    for(let i=0;i<(initial?145:50)&&(cars<35||people<65);i++){
      const pool=i<64&&candidates.length?candidates:this.lanes
      const lane=pool[Math.floor(this.random()*pool.length)]
      const {walk,dx,dz,offset,length,a}=lane
      if(walk?people>=65||length<3:cars>=35||length<8)continue
      const d=length*this.random(),bias=walk?(this.random()-.5)*.49:0
      const side=THREE.MathUtils.clamp(offset+bias,-lane.limit,lane.limit)
      const x=a[0]+dx*d-dz*side,z=a[1]+dz*d+dx*side
      const dist=Math.hypot(p.x-x,p.z-z)
      if(dist>(walk?135:190)||dist<(this.time<2?6:38))continue
      if(this.agents.some(b=>Math.hypot(b.x-x,b.z-z)<(walk?2.5:9)))continue
      if(nearby(chunks,x,z,1).some(box=>separate({x,z},walk?0.24:1,box)))continue
      const colors=walk?coats:paint
      this.agents.push({lane,d,x,z,y:this.elevation(lane,x,z),speed:0,yaw:Math.atan2(dx,dz),age:0,blocked:0,
        color:colors[Math.floor(this.random()*colors.length)],bias,pace:.8+.28*this.random()})
      if(walk)people++
      else cars++
    }
  }
  private aspect(dx:number,dz:number){
    const t=(this.time+(Math.abs(dx)>Math.abs(dz)?0:16))%32
    return t<12?'green':t<15?'amber':t<30.7?'red':'prepare'
  }
  private elevation(l:Lane,x:number,z:number){
    // Sample only the current route. Traffic on the lower road should never
    // follow a bridge with an unrelated XY crossing.
    if(!l.raised){
      let h=l.walk?.13:.07
      if(l.walk)for(const chunk of this.seen)h=Math.max(h,pavementAt(chunk,x,z))
      return height(x,z)+h
    }
    const d=THREE.MathUtils.clamp((x-l.a[0])*l.dx+(z-l.a[1])*l.dz,0,l.length)
    return surfaceHeight(this.seen,l.a[0]+l.dx*d,l.a[1]+l.dz*d)
  }
  private step(a:Agent,dt:number,p:THREE.Vector3){
    const {walk,dx,dz,speed}=a.lane
    if(apart(a,p)>(walk?155:212))return false
    const max=speed*a.pace
    const left=a.lane.length-a.d
    if(!walk&&left<18&&!a.next){
      const options=this.graph.get(a.lane.end)??[]
      let best=-Infinity
      for(const opt of options){
        const alignment=dx*opt.dx+dz*opt.dz
        if(opt.end===a.lane.key||alignment<-.65||a.bus&&!opt.artery)continue
        const score=alignment+this.random()*(a.bus?.18:1.04)
        if(score>best){best=score;a.next=opt}
      }
    }
    if(a.next){
      const bend=dz*a.next.dx-dx*a.next.dz
      if(Math.abs(bend)>.38&&left<13)a.blink=Math.sign(bend)
    }
    let target=max,swerve=0,light=false
    if(a.blink)target=Math.min(target,3.8+left*.34)
    if(a.bus){
      for(const stop of this.stops){
        if(a.served&&stop[0]===a.served[0]&&stop[1]===a.served[1])continue
        const u=stop[0]-a.x,v=stop[1]-a.z,f=u*dx+v*dz,r=v*dx-u*dz
        if(f<-.35||f>21||r<1.3||r>9)continue
        target=Math.min(target,Math.max(0,f*1.1))
        if(f<.52&&a.speed<.75){a.served=stop;a.waiting=5.7}
      }
      a.waiting=Math.max(0,(a.waiting??0)-dt)
      if(a.waiting>0)target=0
      a.open=THREE.MathUtils.damp(a.open??0,a.waiting>.9?1:0,6.6,dt)
    }
    const avoid=(b:{x:number,z:number},radius:number,gap:number)=>{
      const x=b.x-a.x,z=b.z-a.z
      const f=x*dx+z*dz,r=z*dx-x*dz
      if(f<=0||f>gap+max*1.6||Math.abs(r)>radius)return
      if(walk)swerve=r>0?-.63:.63
      target=Math.min(target,Math.max(0,(f-gap)*1.25))
    }
    if(Math.abs(p.y-1.6-a.y)<2.6)avoid(p,walk?0.7:1.55,walk?0.85:a.bus?5.8:3.4)
    for(const b of this.agents){
      if(a===b||Math.abs(a.x-b.x)>24||Math.abs(a.z-b.z)>24||Math.abs(a.y-b.y)>2.6)continue
      // Predict conflicts along crossing paths, keeping separate bridge decks independent.
      if(!walk&&b.speed>.35){
        const {dx:bx,dz:bz}=b.lane,det=dx*bz-dz*bx
        if(Math.abs(det)>.45){
          const u=b.x-a.x,v=b.z-a.z
          const forward=(u*bz-v*bx)/det,crossing=(u*dz-v*dx)/det
          const arrival=forward/Math.max(2,a.speed),other=crossing/b.speed
          if(forward>0&&forward<20&&crossing>0&&other<2.8&&Math.abs(arrival-other)<1.55&&
            (b.lane.walk||other<arrival-.15||Math.abs(arrival-other)<=.15&&det<0)){
            target=Math.min(target,Math.max(0,forward-(a.bus?6.7:4.75)))
          }
        }
      }
      avoid(b,walk?(b.lane.walk?.52:1.37):a.bus||b.bus?1.95:1.55,
       walk?(b.lane.walk?.76:b.bus?5.1:2.8):(a.bus?4.65:2.24)+(b.lane.walk?1.1:b.bus?5.4:3.18))
    }
    const aspect=this.aspect(dx,dz)
    if(!walk&&aspect!=='green'){
      for(const [x,z] of this.signals){
        const f=(x-a.x)*dx+(z-a.z)*dz
        const lateral=(z-a.z)*dx-(x-a.x)*dz
        const safe=a.speed*a.speed/12+(a.bus?6.6:4.1)
        if(aspect==='amber'&&f<safe)continue
        if(f>1.5&&f<24&&Math.abs(lateral)<Math.max(4.5,a.lane.width*.5+.2)){
          target=Math.min(target,Math.max(0,(f-(a.bus?6.6:4.1))*1.2));light=true
        }
      }
    }
    a.braking=!walk&&(target<a.speed-.24||target<.5)
    a.speed=Math.min(a.speed+dt*(walk?2:3),Math.max(target,a.speed-dt*(walk?5:9)))
    a.age+=a.speed*dt;a.d+=a.speed*dt
    a.blocked=a.speed<.05&&!light&&!a.waiting?a.blocked+dt:0
    if(a.blocked>8&&apart(a,p)>20)return false
    while(a.d>a.lane.length){
      a.d-=a.lane.length
      if(a.next){
        a.lane=a.next;a.next=undefined;a.blink=0
        continue
      }
      if(a.bus)return false
      const options=this.graph.get(a.lane.end)??[]
      let next:Lane|undefined,best=-Infinity
      for(const opt of options){
        const score=opt.end===a.lane.key?-5:a.lane.dx*opt.dx+a.lane.dz*opt.dz+this.random()*1.35
        if(score>best){best=score;next=opt}
      }
      if(!next)return false
      a.lane=next
    }
    const l=a.lane,side=THREE.MathUtils.clamp(a.bus?l.width*.5-1.52:l.offset+a.bias+swerve,-l.limit,l.limit)
    const x=l.a[0]+l.dx*a.d-l.dz*side,z=l.a[1]+l.dz*a.d+l.dx*side
    const ease=Math.min(1,dt*(walk?5:9))
    const oldX=a.x,oldZ=a.z
    a.x+=(x-a.x)*ease;a.z+=(z-a.z)*ease
    const yaw=Math.atan2(l.dx,l.dz)-a.yaw
    a.yaw+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*ease
    for(const box of this.obstacles){
      if(separate(a,walk?0.24:.95,box)&&Math.hypot(a.x-x,a.z-z)>2.6){a.x=oldX;a.z=oldZ;return false}
    }
    a.y=this.elevation(l,a.x,a.z)
    return true
  }
  private obstacles:ReturnType<typeof nearby>=[]
  private draw(a:Agent,night:boolean,viewer:THREE.Vector3){
    const {x,y,z,yaw,color}=a
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    const close=(x-viewer.x)**2+(z-viewer.z)**2<55**2
    if(a.lane.walk){
      const size=.92+.13*((a.pace-.8)/.28)
      const phase=a.age*4.55/size, speed=Math.min(1,a.speed)
      const bob=.025*Math.cos(2*phase)*speed
      const skin=(color%3===0?0xc39473:0xd9b496)
      const pants=jeans[color%jeans.length]
      const part=(batch:Batch,u:number,h:number,v:number,w:number,b:number,l:number,c:number,pitch=0)=>
        batch.add(x+(dz*u+dx*v)*size,y+h*size,z+(-dx*u+dz*v)*size,w*size,b*size,l*size,yaw,c,pitch)
      const round=this.globes
      if(this.rain>.18&&a.pace>.84){
        part(this.umbrellas,.11,1.81+bob,.12,1.25,.54,1.25,[0x2a3848,0x74363e,0x48525c,0x948a6b][color%4])
        part(this.parts,.19,1.52+bob,.18,.018,.88,.018,0x414546)
      }
      this.occlusion.add(x,y+.045,z,.92,1,1.04,yaw,0x211c19)
      if(close&&a.pace<.88){
        part(this.parts,.31,.663+bob,.025,.17,.34,.29,0xb59572)
        for(const z of [-.055,.105])part(this.parts,.29,.88+bob,z,.016,.147,.019,0x493d34)
      }
      if((x-viewer.x)**2+(z-viewer.z)**2<18**2&&this.citizens.draw(this.city,x,y,z,yaw,size,color,phase,speed,this.rain>.18&&a.pace>.84,this.time))return
      part(round,0,1.595+bob,.035,.206,.268,.226,skin)
      part(round,0,1.666+bob,.008,.222,.17,.242,hair[color%hair.length],-.22)
      part(round,0,1.19+bob,.015,.427,.635,.289,color,.055)
      part(round,0,.952+bob,0,.397,.328,.271,color)
      if(close){
        part(round,0,1.343+bob,.017,.485,.268,.258,color)
        part(round,0,1.451+bob,.016,.15,.194,.15,skin)
        part(round,0,1.591+bob,.141,.04,.05,.046,skin)
        if(color%3===0)part(round,0,1.188+bob,-.14,.323,.431,.2,0x443f39,.06)
      }
      for(const side of [-1,1]){
        // Inverse kinematics keeps the planted shoe level and flexes the other knee.
        const swing=side*Math.sin(phase)*speed
        const rise=Math.max(0,side*Math.cos(phase))*speed
        const hip=.861+bob,ankle=.081+.112*rise,reach=.304*swing
        const drop=hip-ankle
        const knee=Math.sqrt(Math.max(0,.419**2-(drop*drop+reach*reach)/4))
        const dir=-Math.atan2(reach,drop),flex=Math.atan2(knee,Math.hypot(drop,reach)/2)
        const thigh=dir-flex,shin=dir+flex
        const kh=hip-.419*Math.cos(thigh),kv=-.419*Math.sin(thigh)
        const u=.099*side
        if(close){
          part(round,u,(hip+kh)/2,kv/2,.168,.553,.181,pants,thigh)
          part(round,u,(kh+ankle)/2,(kv+reach)/2,.136,.508,.144,pants,shin)
          part(round,u,ankle-.021,reach+.051,.143,.12,.279,0x292a29,rise*.23)
        }else part(this.parts,u,(hip+ankle)/2,reach/2,.141,.81,.157,pants,dir)
        const carrying=this.rain>.18&&a.pace>.84&&side===1
        const arm=carrying?-.49:.358*swing+.105,fore=carrying?-2.86:arm-.36
        const elbow=1.36+bob-.299*Math.cos(arm),v=-.299*Math.sin(arm)
        if(close){
          part(round,side*.226,(elbow+1.36+bob)/2,v/2,.137,.402,.145,color,arm)
          part(round,side*.239,elbow-.124*Math.cos(fore),v-.124*Math.sin(fore),.109,.337,.126,color,fore)
          part(round,side*.239,elbow-.294*Math.cos(fore),v-.294*Math.sin(fore),.085,.137,.099,skin,fore)
        }else part(round,side*.225,1.115+bob,v,.132,.608,.162,color,arm)
      }
    }else{
      const grade=THREE.MathUtils.clamp((this.elevation(a.lane,x+dx*1.31,z+dz*1.31)-this.elevation(a.lane,x-dx*1.31,z-dz*1.31))/2.62,-.3,.3)
      const tilt=-Math.atan(grade),sn=Math.sin(tilt),cs=Math.cos(tilt)
      const length=.943+.154*(a.pace-.8)/.28
      const cabin=color%3===0?1.26:color%3===1?1.06:.93
      const put=(batch:Batch,u:number,h:number,v:number,w:number,b:number,l:number,c:number,pitch=0,turn=0)=>{
        const f=v*cs+h*sn
        batch.add(x+dz*u+dx*f,y+h*cs-v*sn,z-dx*u+dz*f,w,b,l,yaw+turn,c,tilt+pitch)
      }
      this.occlusion.add(x,y+.065,z,a.bus?3.9:2.87,1,a.bus?13:6.16*length,yaw,0x111315,tilt)
      if(close){
       for(const end of [-1,1]){
        const v=end*(a.bus?4.637:((end<0&&a.pace>1.039)?2.19:2.153)*length)
        const h=a.bus?.682:end>0?.48:.555
        const f=v*cs+h*sn
        this.plates.add(x+dx*f,y+h*cs-v*sn,z+dz*f,.524,.116,1,yaw+(end<0?Math.PI:0),0xffffff,tilt*end)
        this.plates.mesh.setColorAt(this.plates.mesh.count-1,white.setRGB((Math.floor(a.pace*345)%64+.5)/64,1,1))
       }
      }
      const steer=THREE.MathUtils.clamp(Math.atan2(a.lane.dx*dz-a.lane.dz*dx,a.lane.dx*dx+a.lane.dz*dz),-.48,.48)
      const blinking=(side:number)=>side===a.blink&&this.time%.84<.4
      if(night&&close){
        const nose=a.bus?4.6:2.1*length
        for(const side of [-1,1]){
          put(this.pools,side*.89,.13,nose+3.46,4.2,1,8.85,0xf2eed9)
          if(this.rain>.06||a.braking)put(this.pools,side*.76,.106,-nose-.43,1.35,1,2.52,0xa31b0c)
        }
      }
      if(a.bus){
        if(this.shown===this.buses.length){
          const mesh=this.coach.clone();this.buses.push(mesh);this.city.add(mesh)
        }
        const model=this.buses[this.shown++]
        model.visible=true;model.position.set(x,y,z);model.rotation.set(tilt,yaw,0,'YXZ')
        animateBus(model,a.age,a.open??0,steer)
        if(night){
          for(const d of [-3,0,4]){
            put(this.lights,-1.136,2.45,d,.099,.04,.89,0xffedc4)
            if((a.open??0)>.12){
              put(this.pools,-1.67,.113,d,3.8,1,2.9,0xffe6af)
              put(this.lights,-1.175,.54,d,.114,.044,.98,0xffdd94)
            }
          }
        }
        for(const s of [-1,1]){
          put(this.lights,.885*s,.716,4.64,.28,.098,.021,night?0xfff3d9:0xe9e5d7)
          put(this.lights,.885*s,.716,-4.64,.28,.098,.021,a.braking?0xff3120:0x9d1c16)
          if(blinking(s))put(this.lights,1.076*s,.721,-4.64,.081,.099,.025,0xff9500)
        }
        return
      }
      const dark=0x262a2e
      if(a.pace>1.039){
        put(this.parts,0,1.61,-.87*length,1.74,1.42,2.52*length,color)
        put(this.parts,0,1.62,-2.14*length,1.61,1.24,.03,0x8e9296)
        for(const k of [-1,1])put(this.parts,k*.08,1.63,-2.17*length,.046,.33,.041,dark)
      }else if(a.pace<.85){
        put(this.parts,0,1.005+.49*cabin,-.28,.44,.155,.235,0xffb016)
        for(const k of [-1,1])put(this.parts,k*.914,.69,.08,.019,.19,1.53,0xe6a423)
      }
      put(this.bodies,0,0,0,1,1,length,color)
      put(this.glass,0,.922,0,1,cabin,length,0x384551)
      put(this.parts,0,.921+.49*cabin,-.292*length,1.376,.071,1.522*length,color)
      put(this.parts,0,.245,0,1.55,.14,3.83*length,dark)
      put(this.parts,0,.424,2.104*length,1.238,.174,.031,dark)
      put(this.parts,0,.559,-2.12*length,.486,.129,.034,0xe3ded3)
      if(close){
        for(const side of [-1,1]){
          put(this.parts,.39*side,1.025,-.4*length,.477,.393,.11,dark)
          put(this.globes,.39*side,1.214,-.4*length,.25,.19,.132,dark)
        }
        put(this.globes,.39,1.088,-.146,.369,.392,.264,0x455466)
        put(this.globes,.39,1.245,-.105,.18,.214,.195,0xcd9975)
        put(this.globes,.39,1.321,-.119,.192,.096,.214,0x473326)
        put(this.parts,0,.481,2.129*length,.477,.109,.032,0xeae6dc)
        put(this.parts,0,.718,2.095*length,.834,.11,.031,dark)
        put(this.parts,0,.689,-2.114*length,.489,.033,.031,0x807d79)
      }
      for(const side of [-1,1]){
        put(this.parts,side*.789,.931+.226*cabin,-.319*length,.092,.464*cabin,.099,dark)
        if(close){
          put(this.globes,side*.938,.976,.917*length,.224,.128,.187,color)
          for(const d of [-.897,.132])put(this.parts,side*.88,.794,d*length,.037,.039,.159,0x949390)
          put(this.parts,side*.9,.318,0,.034,.084,1.91*length,dark)
        }
        for(const t of [-1,1]){
          const axle=t*1.324*length
          const turn=t>0?steer:0
          put(this.wheels,side*.849,.317,axle,.2,.638,.638,0x1e2022,0,turn)
          put(this.wheels,side*.95,.317,axle,.011,.384,.384,0xa7a9a9,0,turn)
          if(close){
            for(let i=0;i<3;i++)put(this.parts,side*.965,.317,axle,.012,.34,.031,0x4c5356,a.age/.319+i*Math.PI/3,turn)
          }
          if(close)put(this.wheels,side*.96,.317,axle,.014,.154,.154,0x55595a,0,turn)
        }
        put(this.lights,side*.614,.713,2.081*length,.358,.128,.074,night?0xfffcd3:0xd1d9db)
        put(this.lights,side*.595,.704,-2.102*length,.357,.132,.064,a.braking?0xff3f29:0x9a2c20)
        if(close){
          put(this.lights,side*.784,.712,2.018*length,.087,.104,.123,blinking(side)?0xffb016:0x824517)
          put(this.lights,side*.781,.701,-2.047*length,.109,.124,.116,blinking(side)?0xffb016:0x952713)
        }
      }
    }
  }
  update(dt:number,chunks:Chunk[],position:THREE.Vector3,night:boolean,rain=0){
    this.rain=rain
    this.time+=dt
    if(this.time-this.checked>.45){
      this.checked=this.time
      if(apart(position,this.origin)>36||chunks.length!==this.seen.length||chunks.some(c=>!this.seen.includes(c))){
        this.rebuild(chunks,position)
        this.obstacles=nearby(chunks,position.x,position.z,255)
      }
      this.populate(position,chunks)
    }
    for(const b of this.batches)b.mesh.count=0
    this.agents=this.agents.filter(a=>this.step(a,Math.min(dt,.1),position))
    this.spray.update(dt,water.wet.value,position,this.agents)
    this.citizens.reset()
    this.shown=0
    for(const model of this.buses)model.visible=false
    for(const a of this.agents)this.draw(a,night,position)
    for(const {x,z,dx,dz,signal} of this.poles){
      const y=height(x,z),yaw=Math.atan2(dx,dz),h=signal?3.1:6.6
      this.parts.add(x,y+h/2,z,.113,h,.113,yaw,0x505656)
      if(signal){
        this.parts.add(x,y+h,z,.392,1.08,.305,yaw,0x35393b)
        const aspect=this.aspect(dx,dz)
        const lamps=[aspect==='red'||aspect==='prepare',aspect==='amber'||aspect==='prepare',aspect==='green']
        for(let i=0;i<3;i++){
          const level=y+h+.32-i*.32
          this.globes.add(x-dx*.153,level,z-dz*.153,.261,.261,.059,yaw,0x141b1c)
          if(lamps[i])this.lights.add(x-dx*.185,level,z-dz*.185,.205,.205,.02,yaw,[0xff3624,0xffb414,0x32f588][i])
          this.parts.add(x-dx*.224,level+.141,z-dz*.224,.298,.026,.188,yaw,0x202426,.12)
        }
      }else{
        this.parts.add(x+dz*.67,y+h,z-dx*.67,1.52,.112,.13,yaw,0x505656)
        this.lights.add(x+dz*1.29,y+h-.067,z-dx*1.29,.58,.104,.34,yaw,night?0xffefb5:0xb4b3ad)
        if(night){
          const u=x+dz*1.3,v=z-dx*1.3
          const pitch=Math.atan((height(u,v-3)-height(u,v+3))/6)
          const roll=Math.atan((height(u+3,v)-height(u-3,v))/6)
          this.pools.add(u,height(u,v)+.18,v,15,1,15,0,0xffe6b2,pitch,roll)
        }
      }
    }
    for(const b of this.batches)b.commit()
  }
}


