import {branch,leaves,tuft,blades} from './foliage'
import * as T from 'three'
import {farLeaf,farCanopy,leaf,bark,canopy,trunk} from './geometry'
import {stone,facades,paving} from './batch'

// Only transfer unique vertex data. Tree geometry and material programs stay shared.
const materials=[stone,facades,paving,canopy,trunk,leaves,blades,farCanopy]
export function pack(group:T.Group,buffers:ArrayBuffer[]){
 const attr=(a:T.BufferAttribute)=>{
  buffers.push(a.array.buffer as ArrayBuffer)
  return {array:a.array,size:a.itemSize,normalized:a.normalized}
 }
 return group.children.map(child=>{
  const m=child as T.Mesh
  const base={material:materials.indexOf(m.material as T.MeshLambertMaterial),cast:m.castShadow,receive:m.receiveShadow}
  if(m instanceof T.InstancedMesh)return {...base,instances:attr(m.instanceMatrix),color:m.instanceColor?attr(m.instanceColor):null}
  const attrs=Object.entries(m.geometry.attributes).map(([name,value])=>({name,...attr(value as T.BufferAttribute)}))
  m.geometry.computeBoundingSphere()
  return {...base,attrs,bounds:m.geometry.boundingSphere!}
 })
}
export function unpack(parts:ReturnType<typeof pack>){
 const group=new T.Group()
 for(const part of parts){
  const material=materials[part.material]
  let mesh:T.Mesh
  if('instances' in part){
   const instances=new T.InstancedMesh(material===farCanopy?farLeaf:material===leaves?branch:material===blades?tuft:material===canopy?leaf:bark,material,part.instances.array.length/16)
   instances.instanceMatrix=new T.InstancedBufferAttribute(part.instances.array,16)
   if(part.color)instances.instanceColor=new T.InstancedBufferAttribute(part.color.array,3)
   mesh=instances
  }else{
   const geometry=new T.BufferGeometry()
   for(const a of part.attrs)geometry.setAttribute(a.name,new T.BufferAttribute(a.array,a.size,a.normalized))
   geometry.boundingSphere=new T.Sphere().copy(part.bounds)
   mesh=new T.Mesh(geometry,material)
  }
  if(material!==paving||part.cast)mesh.layers.enable(1)
  mesh.castShadow=part.cast;mesh.receiveShadow=part.receive;group.add(mesh)
 }
 return group
}

