import {nightFactor} from './batch'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Original short city bus. Positive Z is forward and negative X faces the curb.
type Part=T.BufferGeometry
function block(list:Part[],x:number,y:number,z:number,w:number,h:number,l:number,hex:number,r=0){
 const g=r?new RoundedBoxGeometry(w,h,l,2,r):new T.BoxGeometry(w,h,l).toNonIndexed()
 g.translate(x,y,z)
 const tint=new T.Color(hex),rgb=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
 g.setAttribute('color',new T.BufferAttribute(rgb,3))
 list.push(g)
}
function combine(list:Part[],material:T.Material){
 const mesh=new T.Mesh(mergeGeometries(list),material)
 mesh.castShadow=mesh.receiveShadow=true
 for(const g of list)g.dispose()
 return mesh
}
function panel(text:string){
 const c=document.createElement('canvas');c.width=512;c.height=80
 const ctx=c.getContext('2d')!
 ctx.fillStyle='#151a1b';ctx.fillRect(0,0,512,80)
 ctx.font='bold 64px Arial';ctx.textAlign='center';ctx.fillStyle='#ffb840'
 ctx.fillText(text,256,64,480)
 ctx.fillStyle='#16171b80'
 for(let i=0;i<80;i+=4)ctx.fillRect(0,i,512,1)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.Mesh(new T.PlaneGeometry(1.67,.262),new T.MeshBasicMaterial({map}))
}
export function busModel(){
 const body=new T.Group(),shell:Part[]=[],glass:Part[]=[],leaf:Part[]=[],hub:Part[]=[]
 const red=0xb92926,black=0x202428,chrome=0xabb3b1,window=0x708798
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.27})
 const pane=new T.MeshStandardMaterial({vertexColors:true,roughness:.15,metalness:.28,transparent:true,opacity:.52,side:T.DoubleSide})
 // Interior lighting follows the vehicle without a scene-wide point light per seat.
 for(const mat of [metal,pane]){
  mat.onBeforeCompile=shader=>{
   shader.uniforms.cabinNight=nightFactor
   shader.vertexShader='varying vec3 busLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n busLocal=position;')
   shader.fragmentShader='varying vec3 busLocal; uniform float cabinNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float ceilingStrip=step(2.48,busLocal.y)*step(busLocal.y,2.50)*step(abs(busLocal.x),.08);
    float cabin=step(abs(busLocal.x),1.105)*step(abs(busLocal.z),4.43)*step(.45,busLocal.y)*step(busLocal.y,2.54);
    vec3 glow=diffuseColor.rgb*(.15+cabin*.67)+vec3(.034,.031,.023)*cabin;
    totalEmissiveRadiance+=cabinNight*(glow+vec3(1.,.92,.74)*ceilingStrip);
   `)
  }
 }
 pane.emissive.setHex(0x211e19)
 block(shell,0,.4,0,2.38,.26,9.12,black,.09)
 block(shell,0,2.82,0,2.45,.32,9.16,red,.14)
 block(shell,0,3.045,-.8,1.77,.2,3.12,0xd4d8d6,.075)
 block(shell,0,.53,0,2.42,.09,9,0x635d53)
 block(shell,0,2.6,0,2.43,.2,9.11,black)
 for(const end of [-1,1]){
  block(shell,0,.744,end*4.49,2.44,.78,.22,red,.085)
  block(shell,0,.385,end*4.58,2.38,.16,.13,black,.043)
  block(glass,0,1.835,end*4.528,2.3,1.44,.042,window)
  for(const s of [-1,1]){
   block(shell,1.126*s,1.84,end*4.476,.16,1.55,.17,black,.045)
   block(shell,.893*s,.707,end*4.594,.43,.21,.044,black)
   block(shell,.885*s,.716,end*4.622,.348,.12,.021,end>0?0xf9eed2:0xb81913)
  }
 }
 for(const s of [-1,1]){
  for(let i=0;i<9;i++){
   const z=i-4
   if(s===-1&&(i===1||i===4||i===8))continue
   block(shell,s*1.17,.837,z,.096,.61,1.002,red)
   block(shell,s*1.22,1.125,z,.041,.09,1,black)
   block(glass,s*1.189,1.818,z,.03,1.32,.972,window)
   block(shell,s*1.2,1.81,z-.49,.07,1.44,.065,black)
   block(shell,s*1.208,2.21,z,.05,.034,1,black)
   block(shell,s*1.22,.93,z,.024,.044,1,0xeee7d4)
   if(i%2===0)block(shell,s*1.225,.643,z,.037,.054,.142,0xff9a27)
  }
  for(const z of [-2.32,2.4]){
   block(shell,s*1.004,.47,z,.23,.63,1.14,black,.11)
  }
  for(const z of [-3.75,-1.69,-.85,.88,1.73,2.72]){
   block(shell,s*.786,.936,z,.63,.123,.57,0x354352,.04)
   block(shell,s*.786,1.218,z-.257,.63,.645,.13,0x435665,.055)
   block(shell,s*.48,1.563,z-.27,.032,2.05,.032,0xf5ae39)
  }
  block(shell,s*1.306,2.55,4.32,.4,.042,.054,black)
  block(shell,s*1.469,2.298,4.348,.107,.476,.159,black,.047)
 }
 for(const z of [-3,0,4]){
  for(const side of [-1,1])block(shell,-1.19,1.54,z+side*.51,.085,2.16,.045,black)
  block(shell,-1.17,.472,z,.28,.105,1,0xecc74a)
  block(shell,-1.05,.344,z,.43,.152,1,black)
 }
 for(const y of [.64,2.419])block(leaf,0,y,0,.082,.214,.5,black)
 for(const z of [-.224,.224])block(leaf,0,1.53,z,.08,1.89,.048,black)
 block(leaf,0,1.527,0,.049,1.56,.41,0x394851)
 block(leaf,0,1.227,0,.089,.073,.5,0xecc74a)
 for(let i=0;i<6;i++)block(hub,0,Math.sin(i*Math.PI/3)*.153,Math.cos(i*Math.PI/3)*.153,.036,.054,.054,black)
 // Windscreen seals, dashboard and passenger compartment.
 block(shell,0,1.139,4.562,2.25,.076,.064,black)
 block(shell,0,1.81,4.567,.043,1.39,.047,black)
 block(shell,.609,1.203,4.226,1.06,.243,.42,black,.046)
 block(shell,.74,.936,3.83,.64,.104,.52,0x304355)
 block(shell,.74,1.245,3.59,.62,.642,.135,0x304355,.059)
 block(shell,0,2.514,-.16,.104,.058,8.2,0xffffe0)
 for(const x of [-.744,.744]){
  block(shell,x,.794,4.609,.513,.046,.066,chrome)
  block(shell,x,1.239,4.588,.62,.024,.024,black)
 }
 for(let i=0;i<5;i++)block(shell,0,.864+i*.041,4.612,.746,.018,.02,black)
 block(shell,0,1.017,4.638,.14,.118,.023,chrome,.01)
 for(const s of [-1,1]){
  block(shell,s*1.178,.691,4.525,.066,.135,.078,0xe89c36)
  block(shell,s*.961,.992,-4.607,.394,.033,.023,chrome)
  for(const z of [-3.88,1.27,3.27])block(shell,s*1.224,.636,z,.032,.066,.128,0xfcb94c)
 }
 body.add(combine(shell,metal),combine(glass,pane))
 const passengers:Part[]=[]
 function person(x:number,z:number,shirt:number){
  function sphere(y:number,w:number,h:number,l:number,hex:number){
   const g=new T.SphereGeometry(.5,12,8).toNonIndexed().scale(w,h,l).translate(x,y,z)
   const colors=new Float32Array(g.attributes.position.count*3)
   const color=new T.Color(hex)
   for(let i=0;i<colors.length;i+=3)color.toArray(colors,i)
   g.setAttribute('color',new T.BufferAttribute(colors,3));passengers.push(g)
  }
  sphere(1.335,.47,.746,.327,shirt)
  sphere(1.791,.219,.292,.235,0xd3a27c)
  sphere(1.882,.239,.147,.259,0x44332e)
 }
 person(.74,3.83,0x3c5175)
 person(-.786,-1.69,0xaf8055)
 person(.786,.88,0x997256)
 person(-.786,2.72,0x663042)
 body.add(combine(passengers,metal))
 const door=combine(leaf,metal)
 for(const z of [-3,0,4])for(const side of [-1,1]){
  const mesh=door.clone()
  mesh.name='door';mesh.userData={side,z};mesh.position.set(-1.234,0,z+side*.25)
  body.add(mesh)
 }
 const bolts=combine(hub,metal)
 const tire=new T.Mesh(new T.CylinderGeometry(.456,.456,.291,26).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:0x202327}))
 const rim=new T.Mesh(new T.CylinderGeometry(.266,.266,.033,24).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:chrome,metalness:.57,roughness:.33}))
 for(const z of [-2.32,2.4])for(const side of [-1,1]){
  const wheel=new T.Group()
  wheel.position.set(side*1.102,.455,z)
  wheel.name='wheel'
  const center=rim.clone(),detail=bolts.clone()
  center.position.x=side*.15;detail.position.x=side*.169
  wheel.add(tire.clone(),center,detail);body.add(wheel)
 }
 const destination=panel('ВЛАДИМИР')
 destination.position.set(.03,2.59,4.592);body.add(destination)
 return body
}

export function animateBus(model:T.Group,travel:number,open:number,steer:number){
 for(const child of model.children){
  if(child.name==='door'){
   child.position.x=-1.234-.077*Math.min(1,open*5)
   child.position.z=child.userData.z+child.userData.side*(.25+.49*open)
  }
  if(child.name==='wheel')child.rotation.set(travel/.456,child.position.z>0?steer:0,0,'YXZ')
 }
}
