import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type XYZ=[number,number,number]
const damp=T.MathUtils.damp

// One screen and texture per bicycle, retained when the player dismounts.
function display(){
  const canvas=document.createElement('canvas')
  canvas.width=384;canvas.height=256
  const ctx=canvas.getContext('2d')!
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.minFilter=T.LinearFilter
  texture.generateMipmaps=false
  const face=new T.Mesh(new T.PlaneGeometry(.111,.074),new T.MeshBasicMaterial({map:texture,toneMapped:false}))
  face.position.z=.013
  let last=-1
  const update=(speed:number)=>{
    const kmh=Math.round(3.6*speed)
    if(last===kmh)return
    last=kmh
    ctx.fillStyle='#0c161b';ctx.fillRect(0,0,384,256)
    ctx.textAlign='center'
    ctx.font='bold 174px Arial'
    ctx.fillStyle='#f6faf8';ctx.fillText(String(kmh),131,179)
    ctx.font='bold 47px Arial';ctx.fillStyle='#b9cacb';ctx.fillText('км/ч',300,174)
    for(let i=0;i<20;i++){
      ctx.fillStyle=i<kmh/2?'#ffb537':'#33444d'
      ctx.fillRect(23+i*17,210,13,22)
    }
    texture.needsUpdate=true
  }
  update(0)
  return {face,update}
}

export class Bicycle extends T.Group{
  private axle=new T.Group()
  private bars=new T.Group()
  private wheel=new T.Group()
  private meter?:ReturnType<typeof display>
  private steer=0
  private lift=0
  private phase=0
  private grade=0
  private cadence=0
  constructor(){
    super()
    this.add(this.axle)
    // Pivot in the rear hub. All frame components are in metre units.
    const frame=new T.Group()
    frame.position.set(0,-.35,-.43)
    this.axle.add(frame)
    frame.add(this.bars)
    this.bars.position.set(0,1.17,-.65)
    const graphite=0x293137,black=0x15191c,metal=0xa9b3b7,amber=0xeb9223
    const unit=new T.CylinderGeometry(1,1,1,14)
    const up=new T.Vector3(0,1,0)
    const pieces:T.BufferGeometry[]=[]
    function add(mesh:T.BufferGeometry,color:number){
      const tint=new T.Color(color)
      const n=mesh.attributes.position.count
      const rgb=new T.BufferAttribute(new Float32Array(n*3),3)
      for(let i=0;i<n;i++)rgb.setXYZ(i,tint.r,tint.g,tint.b)
      mesh.setAttribute('color',rgb)
      pieces.push(mesh)
    }
    function bar(a:XYZ,b:XYZ,r:number,color=graphite){
      const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
      const q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize())
      const center=new T.Vector3(...a).addScaledVector(dir,.5)
      add(unit.clone().scale(r,dir.length(),r).applyQuaternion(q).translate(center.x,center.y,center.z),color)
    }
    const finish=(group:T.Group)=>{
      const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.65}))
      group.add(mesh)
      pieces.length=0
    }
    bar([0,.33,0],[0,.91,-.56],.03,amber)
    bar([0,.77,.1],[0,.91,-.56],.023,amber)
    bar([0,.82,-.58],[0,1.13,-.54],.024)
    bar([0,1.13,-.54],[0,1.17,-.65],.022)
    finish(frame)
    this.bars.add(this.wheel)
    this.wheel.position.y=-.82
    add(new T.TorusGeometry(.317,.033,10,64).rotateY(Math.PI/2),black)
    add(new T.TorusGeometry(.29,.012,8,64).rotateY(Math.PI/2),metal)
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      bar([0,0,0],[0,.29*Math.sin(a),.29*Math.cos(a)],.0015,graphite)
    }
    finish(this.wheel)
    for(const s of [-1,1]){
      bar([.051*s,-.82,0],[.051*s,-.27,.079],.019)
      bar([.051*s,-.47,.05],[.051*s,-.31,.073],.02,metal)
      bar([0,-.27,.079],[.051*s,-.27,.079],.023)
      bar([0,0,0],[.16*s,.026,.016],.018)
      bar([.15*s,.025,.015],[.39*s,.043,.045],.014)
      bar([.234*s,.031,.026],[.386*s,.043,.045],.022,black)
      for(let j=0;j<20;j++){
        const d=.24+j*.0074
        bar([d*s,.031+(d-.234)*.079,.026+(d-.234)*.125],[(d+.002)*s,.031+(d-.232)*.079,.026+(d-.232)*.125],.0226,graphite)
      }
      for(const d of [.23,.39]){
        const v=(d-.234)
        bar([d*s,.031+v*.079,.026+v*.125],[(d+.009)*s,.032+v*.079,.027+v*.125],.023,amber)
      }
      bar([.194*s,.029,.021],[.231*s,.029,-.043],.015)
      bar([.227*s,.029,-.043],[.344*s,.024,-.023],.007,metal)
      bar([.34*s,.024,-.023],[.351*s,.024,-.028],.008,metal)
      const cable=new T.CatmullRomCurve3([
        new T.Vector3(.213*s,.024,-.038),new T.Vector3(.115*s,.008,-.099),
        new T.Vector3(-.052*s,-.11,-.115),new T.Vector3(-.045*s,-.34,.056)
      ])
      add(new T.TubeGeometry(cable,24,.003,6,false),black)
    }
    finish(this.bars)
    const computer=new T.Group()
    this.bars.add(computer)
    computer.position.set(0,.034,.016)
    computer.rotation.x=-.5
    add(new T.BoxGeometry(.128,.092,.024),black)
    add(new T.BoxGeometry(.121,.086,.022).translate(0,0,.0015),graphite)
    finish(computer)
    if(typeof document.createElement==='function'){
      this.meter=display()
      computer.add(this.meter.face)
    }
  }
  reset(){
    this.steer=this.lift=this.cadence=this.grade=0
    this.meter?.update(0)
  }
  ride(dt:number,pitch:number,eye:number,speed:number,steer:number,grade:number,wheelie:boolean){
    this.steer=damp(this.steer,steer,8,dt)
    this.grade=damp(this.grade,grade,10,dt)
    this.lift=damp(this.lift,wheelie?Math.min(1,speed/2.5):0,wheelie?4:6,dt)
    this.cadence=damp(this.cadence,Math.min(1,speed/3),8,dt)
    this.phase+=dt*speed
    this.rotation.x=-pitch
    const sway=.011*this.cadence*Math.sin(this.phase*1.53)
    const bounce=.004*this.cadence*Math.sin(this.phase*3.06)+.0015*this.cadence*Math.sin(this.phase*14)
    this.axle.position.set(sway,.35-eye+bounce-this.lift*.2,.43-this.lift*.47)
    this.axle.rotation.set(this.grade+this.lift*.45,0,-.115*this.steer*this.cadence+sway,'ZXY')
    this.bars.rotation.y=-this.steer*(.26-.09*this.cadence)
    this.wheel.rotation.x=-this.phase/.35
    this.meter?.update(speed)
    return this.lift*.17-bounce
  }
}


