import * as T from 'three'
import {nightFactor} from './batch'

function card(x:number,y:number,w:number,h:number){
 const plane=new T.PlaneGeometry()
 const uv=plane.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,x+w*uv.getX(i),y+h*uv.getY(i))
 return plane
}
export const branch=card(.25,.518,.745,.48),tuft=card(.15,.005,.38,.245)
const cutout={side:T.DoubleSide,alphaTest:.36}
export const leaves=new T.MeshLambertMaterial({...cutout,color:0xeafabe})
export const blades=new T.MeshLambertMaterial({...cutout,color:0xf0ffdc})

blades.onBeforeCompile=shader=>{
 shader.uniforms.dusk=nightFactor
 shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
  diffuseColor.a*=1.-smoothstep(12.,36.,length(vViewPosition));
  #include <alphatest_fragment>
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.34,.105),.45);
  totalEmissiveRadiance+=vec3(.057,.072,.022)*seasonTint*(1.-dusk);
 `)
}

export function meadow(group:T.Group,spots:number[][]){
 if(!spots.length)return
 const grass=new T.InstancedMesh(tuft,blades,spots.length*2),m=new T.Matrix4()
 spots.forEach(([x,y,z],i)=>{
  const angle=x*1.72+z*2.15,h=.34+.14*Math.sin(angle)
  for(let j=0;j<2;j++){
   m.makeRotationY(angle+j*Math.PI/2).scale(new T.Vector3(h*1.6,h,1))
   grass.setMatrixAt(i*2+j,m.setPosition(x,y+h*.5,z))
  }
 })
 grass.receiveShadow=true
 group.add(grass)
}

export const breeze={value:0}
export const seasonTint={value:new T.Color(0xffffff)}
export function animateGreenery(mat:T.MeshLambertMaterial){
 const original=mat.onBeforeCompile
 mat.onBeforeCompile=(shader,renderer)=>{
  original.call(mat,shader,renderer)
  Object.assign(shader.uniforms,{breeze,seasonTint})
  shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vec3 stemOrigin=instanceMatrix[3].xyz;
   float gust=sin(breeze*1.74+stemOrigin.x*.49+stemOrigin.z*.34)+.41*sin(breeze*4.2+stemOrigin.z);
   transformed.x+=gust*(position.y+.54)*.039;
   transformed.z+=gust*(position.y+.52)*.014;
   #include <project_vertex>
  `)
  shader.fragmentShader='uniform vec3 seasonTint;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=seasonTint;')
 }
}
animateGreenery(leaves)
animateGreenery(blades)
