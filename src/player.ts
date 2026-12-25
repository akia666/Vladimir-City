import * as THREE from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {height} from './terrain'
import {surfaceHeight,resolveRailings} from './structures'
import type {Chunk} from './types'

type Building=Chunk['buildings'][number]
type Mode='walk'|'fly'|'bike'
type Body={x:number,z:number}
type Footprint={minX:number,maxX:number,minZ:number,maxZ:number,rings:Building['p'][],building:Building,top?:number,arch?:boolean}
const boxes=new WeakMap<Chunk,Footprint[]>()

// Clip the two piers at the arch reveal so the actual gate can be traversed.
function pier(points:Building['p'],sign:number){
  const out:Building['p']=[]
  const distance=([x,z]:Building['p'][number])=>sign*(.25*(x+54.3)+.968*(z-348.6))-2.85
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[j],b=points[i],u=distance(a),v=distance(b)
    if((u>=0)!==(v>=0)){
      const t=u/(u-v)
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
    if(v>=0)out.push(b)
  }
  return out
}

export function nearby(chunks:Chunk[],x:number,z:number,d:number){
  const found:Footprint[]=[]
  for(const chunk of chunks){
    let list=boxes.get(chunk)
    if(!list){
      list=[]
      for(const b of chunk.buildings){
        let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
        for(const [u,v] of b.p){
          minX=Math.min(minX,u);minZ=Math.min(minZ,v)
          maxX=Math.max(maxX,u);maxZ=Math.max(maxZ,v)
        }
        const gate=b.name==='Золотые ворота'&&minX<-54.3&&maxX>-54.3&&minZ<348.6&&maxZ>348.6
        const rings=gate?[pier(b.p,-1),pier(b.p,1)]:[b.p,...(b.holes??[])]
        list.push({minX,minZ,maxX,maxZ,building:b,rings,arch:gate})
        // Conservative drum and spire hulls above the cathedral footprints.
        if(b.id==='r5606302'||b.id==='w129295802'){
          const base=Math.max(...b.p.map(([x,z])=>height(x,z)))
          const towers=b.id==='w129295802'?[[803.2,88.1,3.55,34.1]]:
            [[685.6,255.5,6.4,55],[707.3,300.7,4.8,37],[708,287,2.7,30],[703,317,2.7,30],[719,310,2.7,30],[692,294,2.7,30]]
          for(const [x,z,r,h] of towers){
            const rim:Building['p']=Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),z+r*Math.sin(i*Math.PI/8)])
            list.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,building:b,rings:[rim],top:base+h})
          }
        }
      }
      boxes.set(chunk,list)
    }
    for(const box of list){
      if(x+d>=box.minX && x-d<=box.maxX && z+d>=box.minZ && z-d<=box.maxZ) found.push(box)
    }
  }
  return found
}

// Project the body's horizontal disc onto free space. Parity handles courtyards.
// A point inside a streamed-in building is moved to the closest exterior edge.
export function separate(body:Body,r:number,box:Footprint){
  const {x,z}=body
  if(x+r<box.minX||x-r>box.maxX||z+r<box.minZ||z-r>box.maxZ)return false
  let inside=false,best=Infinity,px=0,pz=0,nx=0,nz=0
  for(const ring of box.rings){
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [a,b]=ring[j], [u,v]=ring[i], dx=u-a, dz=v-b
      if((b>z)!==(v>z) && x<a+(z-b)*dx/dz) inside=!inside
      const len=dx*dx+dz*dz
      if(len<1e-10)continue
      const t=THREE.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/len,0,1)
      const qx=a+t*dx,qz=b+t*dz,ds=(x-qx)**2+(z-qz)**2
      if(ds<best){
        best=ds;px=qx;pz=qz
        const l=Math.sqrt(len)
        nx=-dz/l;nz=dx/l
      }
    }
  }
  if(!Number.isFinite(best)||(!inside && best>=r*r))return false
  if(best>1e-12){
    const s=(inside?-1:1)/Math.sqrt(best)
    nx=(x-px)*s;nz=(z-pz)*s
  }
  body.x=px+nx*(r+.0001);body.z=pz+nz*(r+.0001)
  return true
}

function roof(box:Footprint){
  if(box.top===undefined){
    let y=-Infinity
    for(const [x,z] of box.building.p)y=Math.max(y,height(x,z))
    box.top=y+box.building.h
  }
  return box.top
}

function bicycle(){
  const group=new THREE.Group()
  const frame=new THREE.MeshStandardMaterial({color:0x54716d,metalness:.45})
  const rubber=new THREE.MeshStandardMaterial({color:0x2a2a2a})
  const chrome=new THREE.MeshStandardMaterial({color:0xc2c3bd,metalness:.58})
  const cylinder=new THREE.CylinderGeometry(1,1,1,12)
  const up=new THREE.Vector3(0,1,0)
  type XYZ=[number,number,number]
  function bar(a:XYZ,b:XYZ,r:number,mat=frame){
    const rod=new THREE.Mesh(cylinder,mat)
    const dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    rod.position.set(...a).addScaledVector(dir,.5)
    rod.scale.set(r,dir.length(),r)
    rod.quaternion.setFromUnitVectors(up,dir.normalize())
    group.add(rod)
  }
  const hub:XYZ=[0,.35,-.65]
  for(const z of [-.65,.43]){
    const tire=new THREE.Mesh(new THREE.TorusGeometry(.325,.025,10,42),rubber)
    tire.rotation.y=Math.PI/2
    tire.position.set(0,.35,z)
    group.add(tire)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      bar([0,.35,z],[0,.35+.32*Math.sin(a),z+.32*Math.cos(a)],.002,chrome)
    }
  }
  bar(hub,[0,1.08,-.49],.022)
  bar([0,.83,-.55],[0,.77,.1],.023)
  bar([0,.78,-.56],[0,.33,0],.024)
  bar([0,1.08,-.49],[0,1.12,-.62],.018,chrome)
  for(const s of [-1,1]){
    bar([0,1.12,-.62],[.205*s,1.14,-.59],.015,chrome)
    bar([.20*s,1.14,-.59],[.34*s,1.14,-.557],.022,rubber)
    bar([.2*s,1.14,-.59],[.30*s,1.115,-.64],.009,chrome)
  }
  const parts=group.children.slice() as THREE.Mesh[]
  group.clear()
  for(const material of [frame,rubber,chrome]){
    const pieces=parts.filter(p=>p.material===material).map(p=>{
      p.updateMatrix()
      return p.geometry.clone().applyMatrix4(p.matrix)
    })
    group.add(new THREE.Mesh(mergeGeometries(pieces),material))
  }
  return group
}

export class Player {
  sensitivity=1
  mode:Mode='walk'
  private keys=new Set<string>()
  private active=false
  private jump=false
  private velocity=new THREE.Vector3()
  private eye=1.7
  private foot=0
  private spawnAltitude?:number
  private stepCorrection=0
  private camera:THREE.PerspectiveCamera
  private cycle?:THREE.Group
  constructor(camera:THREE.PerspectiveCamera,canvas:HTMLCanvasElement){
    this.camera=camera
    camera.rotation.order='YXZ'
    window.addEventListener('keydown',e=>{
      if(!this.active||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return
      if(!['KeyW','KeyS','KeyA','KeyD','KeyC','ShiftLeft','ShiftRight','Space','ControlLeft','ControlRight'].includes(e.code))return
      e.preventDefault()
      if(e.code==='Space'&&!e.repeat)this.jump=true
      this.keys.add(e.code)
    })
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>this.stop())
    document.addEventListener('mousemove',e=>{
      if(!this.active || (document.pointerLockElement!==canvas && !(e.target===canvas && e.buttons===1)))return
      const k=.002*this.sensitivity
      camera.rotation.y-=e.movementX*k
      camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x-e.movementY*k,-1.55,1.55)
    })
  }
  private stop(){
    this.keys.clear();this.jump=false
    this.velocity.set(0,0,0)
  }
  setMode(mode:Mode){
    if(mode==='bike')this.camera.rotation.x=-.13
    this.mode=mode
    if(mode==='bike'&&!this.cycle){
      this.cycle=bicycle()
      this.camera.add(this.cycle)
    }
    if(this.cycle)this.cycle.visible=mode==='bike'
    this.velocity.set(0,0,0)
    this.jump=false
  }
  teleport(x:number,z:number,yaw:number,pitch:number,altitude:number){
    this.stop()
    this.eye=1.7
    this.spawnAltitude=Math.max(0,altitude)
    this.stepCorrection=0
    this.foot=height(x,z)+.1+this.spawnAltitude
    this.camera.position.set(x,this.foot+this.eye,z)
    this.camera.rotation.set(pitch,yaw,0,'YXZ')
  }
  update(dt:number,chunks:Chunk[],active:boolean){
    if(!active && this.active)this.stop()
    this.active=active
    if(!active || dt<=0)return
    dt=Math.min(.1,dt)
    const p=this.camera.position,v=this.velocity
    // At teleport, the destination's chunks may still be in transit. Resolve
    // against the upper deck once, then use the feet to select the right level.
    if(this.spawnAltitude!==undefined){
      this.foot=surfaceHeight(chunks,p.x,p.z)+this.spawnAltitude
      this.spawnAltitude=undefined
    }
    const down=(key:string)=>Number(this.keys.has(key))
    const fast=down('ShiftLeft')||down('ShiftRight'),ctrl=down('KeyC')||down('ControlLeft')||down('ControlRight')
    const fly=this.mode==='fly',bike=this.mode==='bike'
    const speed=fly?(fast?45:12):bike?(fast?9.5:5.5):ctrl?0.85:fast?4.5:1.5
    const steer=down('KeyD')-down('KeyA')
    if(bike)this.camera.rotation.y-=steer*1.72*dt
    const target=new THREE.Vector3(bike?0:steer,0,down('KeyS')*(bike?0.35:1)-down('KeyW'))
    if(fly){
      target.applyQuaternion(this.camera.quaternion)
      target.y+=down('Space')-ctrl
    }else target.applyAxisAngle(THREE.Object3D.DEFAULT_UP,this.camera.rotation.y)
    target.clampLength(0,1).multiplyScalar(speed)
    const ease=1-Math.exp(-dt*(bike?3.5:16))
    v.x+=(target.x-v.x)*ease;v.z+=(target.z-v.z)*ease
    if(fly)v.y+=(target.y-v.y)*ease
    const steps=Math.max(1,Math.ceil(dt*Math.max(90,Math.hypot(v.x,v.z)/.15)))
    const sub=dt/steps
    let cx=p.x,cz=p.z,close=nearby(chunks,cx,cz,7)
    for(let i=0;i<steps;i++){
      p.x+=v.x*sub;p.z+=v.z*sub
      resolveRailings(chunks,p,this.foot)
      let ground=height(p.x,p.z)+.1
      let ceiling=fly?ground+195:Infinity
      for(let pass=0;pass<4;pass++){
        let hit=false
        for(const b of close){
          if(b.arch){
            // Contact with the vaulted soffit while flying through the arch.
            const x=p.x+54.3,z=p.z-348.6
            const u=x*.968-z*.25,w=x*.25+z*.968
            const base=roof(b)-b.building.h
            if(Math.abs(u)<9.55&&Math.abs(w)<9.55){
              const radius=Math.min(2.85,Math.abs(w)+.31)
              const limit=base+11.15+Math.sqrt(2.85**2-radius**2)-this.eye-.15
              if(this.foot<=limit+.3&&Math.abs(w)<2.85)ceiling=limit
              else if(this.foot>=base+14.9){
                // Conservative tower hull to keep the camera out of the cupola.
                const r=Math.hypot(u,w)
                const top=base+(r<2.35?31:r<5.1?24.5:15.2+(9.55-Math.max(Math.abs(u),Math.abs(w)))*.5)
                if(top-this.foot>.5&&r<5.1){
                  const k=(r<2.35?2.36:5.11)/Math.max(r,.0001)
                  p.x=-54.3+(r?x*k:5.11);p.z=348.6+z*k
                  hit=true
                }else ground=Math.max(ground,top)
              }else if(Math.abs(w)<2.85){
                const delta=Math.sign(u||1)*9.56-u
                p.x+=delta*.968;p.z-=delta*.25
                hit=true
              }
            }
          }
          if(this.foot>=roof(b)-.02){
            const probe={x:p.x,z:p.z}
            if(separate(probe,.29,b))ground=Math.max(ground,roof(b))
          }else if(separate(p,.31,b)){
            if(Math.hypot(p.x-cx,p.z-cz)>5){cx=p.x;cz=p.z;close=nearby(chunks,cx,cz,7)}
            hit=true
          }
        }
        if(!hit)break
      }
      ground=Math.max(ground,surfaceHeight(chunks,p.x,p.z,this.foot))
      const above=surfaceHeight(chunks,p.x,p.z)
      if(above>ground+this.eye+.55)ceiling=Math.min(ceiling,above-this.eye-.55)
      if(!fly){
        if(this.jump && this.foot<=ground+.06 && !ctrl)v.y=bike?2:4.7
        v.y=Math.max(-48,v.y-9.81*sub)
      }
      this.jump=false
      this.foot+=v.y*sub
      if(this.foot>ceiling){this.foot=ceiling;v.y=Math.min(0,v.y)}
      if(this.foot<=ground || (!fly&&v.y<=0&&ground>=this.foot-.24&&v.y>-.6)){
        const step=ground-this.foot
        if(!fly&&Math.abs(step)>.035&&Math.abs(step)<.36){
          this.stepCorrection=THREE.MathUtils.clamp(this.stepCorrection-step,-.24,.24)
        }
        this.foot=ground;v.y=Math.max(0,v.y)
      }
    }
    this.eye=THREE.MathUtils.damp(this.eye,bike?1.55:ctrl&&!fly?1.09:1.7,14,dt)
    this.stepCorrection*=Math.exp(-dt*17)
    p.y=this.foot+this.eye+this.stepCorrection
    if(bike&&this.cycle){
      const dx=-Math.sin(this.camera.rotation.y),dz=-Math.cos(this.camera.rotation.y)
      const front=surfaceHeight(chunks,p.x+.65*dx,p.z+.65*dz,this.foot)
      const rear=surfaceHeight(chunks,p.x-.43*dx,p.z-.43*dz,this.foot)
      const tilt=Math.abs(front-rear)<.6?Math.atan2(front-rear,1.08):0
      this.cycle.rotation.x=-this.camera.rotation.x
      this.cycle.position.set(0,-this.eye-this.stepCorrection,0).applyQuaternion(this.cycle.quaternion)
      this.cycle.rotation.x+=tilt
    }
  }
}



