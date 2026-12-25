import * as THREE from 'three'
import {height} from './terrain'
import {surfaceHeight} from './structures'
import type {Chunk,Point} from './types'
import {nearby,separate} from './player'

type Lane={a:Point,b:Point,key:string,end:string,dx:number,dz:number,length:number,offset:number,speed:number,walk:boolean,raised:boolean,limit:number}
type Agent={lane:Lane,d:number,x:number,y:number,z:number,speed:number,yaw:number,age:number,blocked:number,color:number,bias:number,pace:number}
type Lamp={x:number,z:number,dx:number,dz:number,signal:boolean}
const carTypes=/^(trunk|primary|secondary|tertiary|residential|unclassified|living_street|motorway)(_link)?$/
const walkTypes=/^(footway|pedestrian|path|sidewalk|steps)$/
const coats=[0x9a6f53,0x646e6a,0x424957,0xab9d80,0x6a5654,0x46534c,0x867b6c]
const paint=[0xf1ede4,0x333e47,0x758594,0xc0c1ba,0x8c4d42,0x9b9587,0x444543]
const key=(a:Point,walk:boolean)=>(walk?'p':'v')+Math.round(a[0]*10)+','+Math.round(a[1]*10)
const apart=(a:{x:number,z:number},b:{x:number,z:number})=>Math.hypot(a.x-b.x,a.z-b.z)
const white=new THREE.Color()
const temp=new THREE.Object3D()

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
  private seed=43

  constructor(scene:THREE.Scene){
    this.parts=new Batch(scene,new THREE.BoxGeometry(),1800)
    this.globes=new Batch(scene,new THREE.SphereGeometry(.5,8,6),180)
    this.wheels=new Batch(scene,new THREE.CylinderGeometry(.5,.5,1,10).rotateZ(Math.PI/2),260)
    this.lights=new Batch(scene,new THREE.BoxGeometry(),500,true)
    const geom=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)
    this.pools=new Batch(scene,geom,120,true)
    const mat=this.pools.mesh.material as THREE.MeshBasicMaterial
    const px=new Uint8Array(64*64*4)
    for(let i=0;i<4096;i++){
      const a=Math.max(0,1-Math.hypot(i%64-31.5,(i>>6)-31.5)/32)
      px.set([255,226,161,Math.round(a*a*120)],i*4)
    }
    mat.map=new THREE.DataTexture(px,64,64)
    mat.map.needsUpdate=true
    mat.transparent=true;mat.depthWrite=false;mat.blending=THREE.AdditiveBlending
    this.batches=[this.parts,this.globes,this.wheels,this.lights,this.pools]
  }
  private random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  private rebuild(chunks:Chunk[],p:THREE.Vector3){
    this.origin={x:p.x,z:p.z}
    this.seen=chunks.slice()
    this.graph.clear()
    this.lanes=[];this.poles=[];this.signals=[]
    const ids=new Set<string>()
    const add=(a:Point,b:Point,walk:boolean,offset:number,speed:number,raised:boolean,limit:number)=>{
      const start=key(a,walk),end=key(b,walk),id=start+'>'+end
      const length=Math.hypot(b[0]-a[0],b[1]-a[1])
      if(length<.1||ids.has(id))return
      ids.add(id)
      const lane={a,b,key:start,end,dx:(b[0]-a[0])/length,dz:(b[1]-a[1])/length,length,offset,speed,walk,raised,limit}
      this.lanes.push(lane)
      if(!this.graph.has(start))this.graph.set(start,[])
      this.graph.get(start)!.push(lane)
      return lane
    }
    for(const chunk of chunks){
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
          const lane=add(a,b,walk,offset,speed,raised,limit)
          if(walk||!road.oneway)add(b,a,walk,offset,speed,raised,limit)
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
    for(let i=0;i<50&&(cars<35||people<65);i++){
      const lane=this.lanes[Math.floor(this.random()*this.lanes.length)]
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
  private green(dx:number,dz:number){
    return (Math.abs(dx)>Math.abs(dz))===(this.time%26<13)
  }
  private elevation(l:Lane,x:number,z:number){
    // Sample only the current route. Traffic on the lower road should never
    // follow a bridge with an unrelated XY crossing.
    if(!l.raised)return height(x,z)+(l.walk?0.13:.07)
    const d=THREE.MathUtils.clamp((x-l.a[0])*l.dx+(z-l.a[1])*l.dz,0,l.length)
    return surfaceHeight(this.seen,l.a[0]+l.dx*d,l.a[1]+l.dz*d)
  }
  private step(a:Agent,dt:number,p:THREE.Vector3){
    const {walk,dx,dz,speed}=a.lane
    if(apart(a,p)>(walk?155:212))return false
    const max=speed*a.pace
    let target=max,swerve=0,light=false
    const avoid=(b:{x:number,z:number},radius:number,gap:number)=>{
      const x=b.x-a.x,z=b.z-a.z
      const f=x*dx+z*dz,r=z*dx-x*dz
      if(f<=0||f>gap+max*1.6||Math.abs(r)>radius)return
      if(walk)swerve=r>0?-.63:.63
      target=Math.min(target,Math.max(0,(f-gap)*1.25))
    }
    if(Math.abs(p.y-1.6-a.y)<2.6)avoid(p,walk?0.7:1.55,walk?0.85:3.4)
    for(const b of this.agents){
      if(a===b||Math.abs(a.x-b.x)>24||Math.abs(a.z-b.z)>24||Math.abs(a.y-b.y)>2.6)continue
      avoid(b,walk?0.52:1.55,walk?0.76:b.lane.walk?3.5:5.3)
    }
    if(!walk&&!this.green(dx,dz)){
      for(const [x,z] of this.signals){
        const f=(x-a.x)*dx+(z-a.z)*dz
        if(f>1.5&&f<20&&Math.abs((z-a.z)*dx-(x-a.x)*dz)<4.5){
          target=Math.min(target,Math.max(0,(f-4.1)*1.2));light=true
        }
      }
    }
    a.speed=Math.min(a.speed+dt*(walk?2:3),Math.max(target,a.speed-dt*(walk?5:9)))
    a.age+=a.speed*dt;a.d+=a.speed*dt
    a.blocked=a.speed<.05&&!light?a.blocked+dt:0
    if(a.blocked>8&&apart(a,p)>20)return false
    while(a.d>a.lane.length){
      a.d-=a.lane.length
      const options=this.graph.get(a.lane.end)??[]
      let next:Lane|undefined,best=-Infinity
      for(const opt of options){
        const score=opt.end===a.lane.key?-5:a.lane.dx*opt.dx+a.lane.dz*opt.dz+this.random()*1.35
        if(score>best){best=score;next=opt}
      }
      if(!next)return false
      a.lane=next
    }
    const l=a.lane,side=THREE.MathUtils.clamp(l.offset+a.bias+swerve,-l.limit,l.limit)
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
  private draw(a:Agent,night:boolean){
    const {x,y,z,yaw,color}=a
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    if(a.lane.walk){
      const swing=.45*Math.sin(a.age*4.6)*Math.min(1,a.speed)
      this.globes.add(x,y+1.59,z,.235,.29,.235,yaw,0xccab8f)
      this.globes.add(x,y+1.665,z,.247,.17,.247,yaw,0x473b30)
      this.parts.add(x,y+1.13,z,.391,.665,.265,yaw,color)
      for(const s of [-1,1]){
        const u=.104*s,v=-.18*s*swing
        this.parts.add(x+dz*u+dx*v,y+.431,z-dx*u+dz*v,.153,.848,.173,yaw,0x393e42,s*swing)
        this.parts.add(x+dz*.237*s-dx*v,y+1.134,z-dx*.237*s-dz*v,.114,.59,.152,yaw,color,-s*swing)
      }
    }else{
      const grade=THREE.MathUtils.clamp((this.elevation(a.lane,x+dx*1.31,z+dz*1.31)-this.elevation(a.lane,x-dx*1.31,z-dz*1.31))/2.62,-.3,.3)
      const tilt=-Math.atan(grade)
      this.parts.add(x,y+.617,z,1.79,.673,4.14,yaw,color,tilt)
      this.parts.add(x-dx*.19,y+1.168-grade*.19,z-dz*.19,1.56,.487,2.38,yaw,0x47535a,tilt)
      this.parts.add(x-dx*.19,y+1.423-grade*.19,z-dz*.19,1.58,.087,2.395,yaw,color,tilt)
      this.parts.add(x-dx*.19,y+1.17-grade*.19,z-dz*.19,1.59,.48,.116,yaw,color,tilt)
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          this.wheels.add(x+s*dz*.846+t*dx*1.31,y+.316+t*grade*1.31,z-s*dx*.846+t*dz*1.31,.181,.613,.613,yaw,0x292c2d)
        }
        this.lights.add(x+s*dz*.632+dx*2.075,y+.715+grade*2.075,z-s*dx*.632+dz*2.075,.382,.161,.071,yaw,night?0xfffcd3:0xe6e1d7,tilt)
        this.lights.add(x+s*dz*.644-dx*2.075,y+.708-grade*2.075,z-s*dx*.644-dz*2.075,.333,.158,.071,yaw,a.speed<1?0xff3f29:0x9a2c20,tilt)
      }
    }
  }
  update(dt:number,chunks:Chunk[],position:THREE.Vector3,night:boolean){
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
    for(const a of this.agents)this.draw(a,night)
    for(const {x,z,dx,dz,signal} of this.poles){
      const y=height(x,z),yaw=Math.atan2(dx,dz),h=signal?3.1:6.6
      this.parts.add(x,y+h/2,z,.113,h,.113,yaw,0x505656)
      if(signal){
        this.parts.add(x,y+h,z,.392,1.08,.305,yaw,0x35393b)
        const green=this.green(dx,dz)
        this.lights.add(x,y+h+(green?-.32:.32),z,.238,.238,.326,yaw,green?0x49f68a:0xff4326)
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

