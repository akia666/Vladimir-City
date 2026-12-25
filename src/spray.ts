import * as T from 'three'

// Bounded ballistic droplets. Emission increases with road wetness and wheel speed.
export class Spray{
 private static capacity=2400
 private head=0
 private pos=new Float32Array(Spray.capacity*3)
 private vel=new Float32Array(this.pos.length)
 private life=new Float32Array(Spray.capacity)
 private geom=new T.BufferGeometry()
 private points=new T.Points(this.geom,new T.PointsMaterial({color:0xc2d5dc,size:.039,transparent:true,opacity:.43,depthWrite:false}))
 constructor(scene:T.Scene){
  this.geom.setAttribute('position',new T.BufferAttribute(this.pos,3).setUsage(T.DynamicDrawUsage))
  this.points.frustumCulled=false;this.points.visible=false
  scene.add(this.points)
 }
 update(dt:number,wet:number,camera:T.Vector3,cars:{x:number,y:number,z:number,yaw:number,speed:number,bus?:boolean,lane:{walk:boolean}}[]){
  if(dt<=0)return
  if(wet>.12)for(const car of cars){
   if(car.lane.walk||car.speed<2||(car.x-camera.x)**2+(car.z-camera.z)**2>55**2)continue
   const x=Math.sin(car.yaw),z=Math.cos(car.yaw)
   const number=Math.floor(dt*car.speed*wet*18+Math.random())
   for(let j=0;j<number;j++){
    const index=this.head++%Spray.capacity,p=index*3
    const right=Math.random()<.5?1:-1
    const axle=car.bus?2.54:1.55,width=(car.bus?1.12:.87)*right
    this.pos[p]=car.x-x*axle+z*width
    this.pos[p+1]=car.y+.072
    this.pos[p+2]=car.z-z*axle-x*width
    const lateral=right*(.38+Math.random()*1.17),forward=car.speed*(.04+.22*Math.random())
    this.vel[p]=x*forward+z*lateral
    this.vel[p+1]=.38+Math.random()*Math.min(2.4,car.speed*.27)
    this.vel[p+2]=z*forward-x*lateral
    this.life[index]=this.vel[p+1]*.2
   }
  }
  let live=false
  for(let i=0;i<Math.min(this.head,Spray.capacity);i++){
   if(this.life[i]<=0)continue
   const k=i*3
   this.life[i]-=dt
   if(this.life[i]<=0){this.pos[k+1]=-1e5;continue}
   this.pos[k]+=this.vel[k]*dt
   this.pos[k+1]+=this.vel[k+1]*dt-4.905*dt*dt
   this.vel[k+1]-=9.81*dt
   this.pos[k+2]+=this.vel[k+2]*dt
   live=true
  }
  this.points.visible=live
  if(live){
   this.geom.setDrawRange(0,Math.min(this.head,Spray.capacity))
   this.geom.attributes.position.needsUpdate=true
  }
 }
}
