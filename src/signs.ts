import {pavementAt} from './kerbs'
import {branding} from './branding'
import {byId} from './addresses'
import * as T from 'three'
import {shopSigns} from './storefronts'
import type {Chunk} from './types'
import {height as ground} from './terrain'
import {nightFactor} from './batch'

const brands:Record<string,string>={"Пятёрочка":"168445","Магнит":"d91a2d","Магнит Косметик":"c43072","Бристоль":"94212d","Красное & Белое":"c51024","Перекрёсток":"137e4d","Лента":"124592","ВкусВилл":"108145","Дикси":"eb6610","Fix Price":"1658ab","DNS":"ef700c","М.Видео":"c20d27","OZON":"1054ec","Wildberries":"961988","Яндекс Маркет":"433c2e","Сбербанк":"167546","ВТБ":"143e89"}
const styles=['#203d36','#6e2b23','#252e3d','#524532','#26312c','#283747']
const labels=['КАФЕ','ПЕКАРНЯ','РЕСТОРАН','КНИГИ','АПТЕКА','ЦВЕТЫ','ОДЕЖДА','ОБУВЬ','ПАРИКМАХЕРСКАЯ','ПРОДУКТЫ','ЗАКУСОЧНАЯ','ОПТИКА','БАР','БАНК','ЮВЕЛИРНЫЙ','КОФЕ','КОНДИТЕРСКАЯ','МОРОЖЕНОЕ','ПАБ','МУЗЕЙ',...Object.keys(brands)]
function createMaterial(){
 const canvas=document.createElement('canvas')
 canvas.width=2048
 canvas.height=2048
 const context=canvas.getContext('2d')!
 labels.forEach((text,i)=>{
  const x=i%4*512,y=Math.floor(i/4)*128
  context.fillStyle=brands[text]?'#'+brands[text]:styles[i%styles.length]
  context.fillRect(x,y,512,128)
  context.strokeStyle='#c8ac75'
  context.lineWidth=2
  if(!brands[text])context.strokeRect(x+10,y+9,492,110)
  context.font=brands[text]?'bold 76px Arial':i%2?'bold 61px Georgia':'600 59px Segoe UI'
  context.fillStyle='#ffedc7'
  context.textAlign='center'
  context.textBaseline='middle'
  context.letterSpacing='5px'
  context.fillText(text,x+256,y+64,458)
 })
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 const material=new T.MeshBasicMaterial({map})
 material.onBeforeCompile=shader=>{
  shader.uniforms.nightFactor=nightFactor
  shader.fragmentShader='uniform float nightFactor;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   diffuseColor.rgb*=mix(.78,1.35,nightFactor);
  `)
 }
 return material
}
const spill=new T.ShaderMaterial({
 uniforms:{nightFactor},
 transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 vertexShader:`varying vec2 v;void main(){
  v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`uniform float nightFactor;varying vec2 v;
 void main(){
  float along=1.-smoothstep(.0,1.,v.y);
  float mask=1.-smoothstep(.25,1.,abs(v.x));
  float bars=.68+.32*smoothstep(.04,.12+v.y*.3,abs(fract(v.x*3.)-.5));
  gl_FragColor=vec4(1.,.61,.26,.57*mask*along*bars*nightFactor);
 }`
})
let material:T.MeshBasicMaterial|undefined
export function addSigns(group:T.Group,chunk:Chunk){
 const light:number[]=[],lightUV:number[]=[]
 const positions:number[]=[],uv:number[]=[]
 for(const building of chunk.buildings){
  const site=byId.get(building.id??"")
  if(site){branding(group,site);continue}
  if(!building.shops?.length)continue
  const stores=building.shops
  const signs=shopSigns(building)
  for(const sign of signs){
   const {x,y,z,yaw,width,height}=sign
   const distance=([u,v]:[number,number,string])=>(x-u)**2+(z-v)**2
   const nearest=stores.reduce((a,b)=>distance(a)<distance(b)?a:b)
   const index=labels.indexOf(nearest[2])
   if(index<0)continue
   const dx=Math.cos(yaw),dz=-Math.sin(yaw)
   const quad=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]
   for(let i=0;i<6;i++)for(let j=0;j<4;j++)for(const [a,b] of quad){
    const u=(i+a)/3-1,v=(j+b)/4
    const t=u*(width/2+1.35+v)
    const px=x+dx*t-dz*4.8*v,pz=z+dz*t+dx*4.8*v
    light.push(px,ground(px,pz)+Math.max(.17,pavementAt(chunk,px,pz)+.016),pz)
    lightUV.push(u,v)
   }
   const dist=(panel:typeof sign)=>(panel.x-nearest[0])**2+(panel.z-nearest[1])**2
   if(signs.some(panel=>dist(panel)<dist(sign)))continue
   for(const [u,v] of quad){
    const t=(u-.5)*Math.min(width,height*6.8)
    positions.push(x+dx*t-dz*.025,y+(v-.5)*height,z+dz*t+dx*.025)
    uv.push((index%4+.006+u*.988)/4,1-(Math.floor(index/4)+.02+(1-v)*.96)/16)
   }
  }
 }
 if(!positions.length)return
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 material??=createMaterial()
 group.add(new T.Mesh(geometry,material))
 const pool=new T.BufferGeometry()
 pool.setAttribute('position',new T.Float32BufferAttribute(light,3))
 pool.setAttribute('uv',new T.Float32BufferAttribute(lightUV,2))
 group.add(new T.Mesh(pool,spill))
}
