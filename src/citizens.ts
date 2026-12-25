import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Bind pose in metres, looking down +Z. One shared mesh per outfit.
type Joint=[number,number,number,number]
const joints:Joint[]=[[-1,0,.865,0],[0,0,1.04,0],[1,0,1.46,.025]]
for(const s of [-1,1]){
 const k=joints.length
 joints.push([0,s*.094,.865,0],[k,s*.094,.455,0],[k+1,s*.094,.073,0],
 [1,s*.211,1.365,0],[k+3,s*.228,1.061,0],[k+4,s*.229,.796,0])
}
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
const shapes=new Map<number,T.BufferGeometry>()
const colours=[0x9a6f53,0x646e6a,0x424957,0xab9d80,0x6a5654,0x46534c,0x867b6c]
function citizen(look:number){
 const ready=shapes.get(look)
 if(ready)return ready
 const pieces:T.BufferGeometry[]=[]
 const coat=colours[look],dark=0x23252a
 const pants=[0x293853,0x303235,0x3e4543,0x5b483e][look%4]
 const skin=[0xc78b68,0xe5b69a,0xd4a17e,0x97644c][look%4]
 const hair=[0x483327,0x2a211e,0x785539,0x61524c,0xbb935c,0x514132,0x36302a][look]
 function piece(g:T.BufferGeometry,bone:number,color:number){
  const n=g.attributes.position.count,indices=new Uint16Array(n*4),weights=new Float32Array(n*4),rgb=new Float32Array(n*3)
  const c=new T.Color(color)
  for(let i=0;i<n;i++){
   c.toArray(rgb,3*i);indices[4*i]=bone;weights[4*i]=1
   const y=g.attributes.position.getY(i)
   const parent=joints[bone][0]
   if(parent>=3&&bone!==5&&bone!==8&&bone!==11&&bone!==14){
    const t=T.MathUtils.clamp((y-joints[bone][2]+.057)/.114,0,1)
    indices[4*i+1]=parent;weights[4*i+1]=t;weights[4*i]=1-t
   }
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g)
 }
 function oval(b:number,x:number,y:number,z:number,w:number,h:number,l:number,c:number){
  piece(new T.SphereGeometry(.5,12,8).scale(w,h,l).translate(x,y,z),b,c)
 }
 function tube(b:number,x:number,y:number,z:number,r1:number,r2:number,h:number,depth:number,c:number){
  piece(new T.CylinderGeometry(r1,r2,h,14).scale(1,1,depth).translate(x,y,z),b,c)
 }
 const hem=look%3===0?.73:.87
 tube(1,0,(1.365+hem)*.5,0,.208,.186,1.365-hem,.676,coat)
 oval(1,0,1.345,0,.477,.19,.28,coat)
 tube(1,0,hem+.018,0,.19,.19,.04,.68,dark)
 tube(1,0,1.445,0,.063,.071,.138,1,skin)
 tube(1,0,1.416,0,.119,.149,.081,.92,look%2?dark:0x76504a)
 oval(1,0,1.139,.132,.012,.51,.013,0xb5b3ac)
 if(look%3===0){
  oval(1,0,1.159,-.158,.36,.46,.217,dark)
  for(const s of [-1,1])oval(1,s*.139,1.268,.091,.045,.346,.044,dark)
 }
 oval(2,0,1.588,.032,.197,.253,.211,skin)
 oval(2,0,1.546,.067,.16,.152,.147,skin)
 oval(2,0,1.666,.009,.212,.133,.244,hair)
 oval(2,0,1.605,-.042,.193,.196,.134,hair)
 if(look%3===1)oval(2,0,1.519,-.083,.185,.294,.13,hair)
 oval(2,0,1.578,.143,.031,.048,.029,skin)
 oval(2,0,1.54,.136,.047,.006,.009,0x9c5e51)
 for(const s of [-1,1]){
  oval(2,.094*s,1.579,.015,.028,.058,.037,skin)
  oval(2,s*.036,1.603,.131,.021,.009,.008,dark)
  oval(2,s*.036,1.619,.129,.036,.006,.011,hair)
  const k=s===-1?3:9,x=.094*s
  tube(k,x,.675,0,.097,.076,.462,1.09,pants)
  tube(k+1,x,.267,0,.077,.059,.43,1.09,pants)
  oval(k+2,x,.069,.046,.138,.12,.269,dark)
  oval(k+2,x,.028,.052,.143,.049,.272,0x858486)
  oval(k+3,.205*s,1.353,0,.147,.165,.173,coat)
  tube(k+3,.218*s,1.214,0,.073,.06,.346,1.09,coat)
  tube(k+4,.228*s,.944,0,.063,.049,.307,1.05,coat)
  tube(k+4,.228*s,.817,0,.052,.052,.045,1.05,dark)
  oval(k+5,.229*s,.756,0,.081,.147,.096,skin)
 }
 const result=mergeGeometries(pieces)
 for(const g of pieces)g.dispose()
 shapes.set(look,result)
 return result
}
function rig(){
 const bones:T.Bone[]=[]
 joints.forEach(([parent,x,y,z])=>{
  const bone=new T.Bone()
  bone.position.set(x,y,z)
  if(parent>=0){
   const [,u,v,w]=joints[parent]
   bone.position.sub(new T.Vector3(u,v,w))
   bones[parent].add(bone)
  }
  bones.push(bone)
 })
 const mesh=new T.SkinnedMesh(citizen(0),cloth)
 mesh.add(bones[0]);mesh.bind(new T.Skeleton(bones))
 mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
 return mesh
}
export class Citizens{
 private pool:T.SkinnedMesh[]=[]
 count=0
 reset(){
  for(const m of this.pool)m.visible=false
  this.count=0
 }
 draw(scene:T.Scene,x:number,y:number,z:number,yaw:number,scale:number,color:number,phase:number,speed:number,umbrella:boolean,clock:number){
  if(this.count>=18)return false
  if(this.pool.length===this.count){
   const mesh=rig();this.pool.push(mesh);scene.add(mesh)
  }
  const mesh=this.pool[this.count++],bones=mesh.skeleton.bones
  mesh.visible=true;mesh.geometry=citizen(Math.max(0,colours.indexOf(color)))
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.scale.setScalar(scale)
  bones[0].position.y=.865-.025*Math.cos(phase*2)*speed
  bones[1].rotation.y=.105*Math.sin(phase)*speed
  bones[2].rotation.y=.19*Math.sin(clock*.84+color)-bones[1].rotation.y*.65
  bones[2].rotation.x=.045*Math.cos(phase)+.025*Math.sin(clock)
  for(const s of [-1,1]){
   const k=s===-1?3:9,swing=s*Math.sin(phase)*speed
   const lift=Math.max(0,s*Math.cos(phase))*speed
   const reach=.305*swing,drop=.792-.025*Math.cos(phase*2)*speed-.098*lift
   const knee=Math.acos(T.MathUtils.clamp((reach*reach+drop*drop-.41**2-.382**2)/(2*.41*.382),-1,1))
   bones[k].rotation.x=-Math.atan2(reach,drop)-Math.atan2(.382*Math.sin(knee),.41+.382*Math.cos(knee))
   bones[k+1].rotation.x=knee
   bones[k+2].rotation.x=-bones[k].rotation.x-knee+.22*lift
   const holding=umbrella&&s===1
   bones[k+3].rotation.x=holding?-.49:.34*swing+.105
   bones[k+4].rotation.x=holding?-2.37:-.36
  }
  return true
 }
}
