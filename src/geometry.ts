import {kerbStones,pavementAt} from './kerbs'
import {byId,storefront} from './addresses'
import {branch,leaves,meadow,animateGreenery} from './foliage'
import {streetFurniture} from './street'
import {crossings,buildCrossing} from './crossings'
import * as T from 'three'
import { Batch, at, triangulate, dist, mix } from './batch'
import type { Chunk, Building, Point } from './types'
import {height} from './terrain'
import {land, roads} from './surfaces'
import {landmark} from './landmarks'
import {frontage,addShops} from './storefronts'

const plaster=[0xebdec8,0xd3c8b7,0xf0efdc,0xdfc79e,0xb5c7bf,0xe5bd9e,0xe1dccd]
const slate=[0x677777,0x79918d,0x91786e,0x82594d,0x566879]
type Metadata=Building&{material?:string,colour?:string,roofColour?:string,year?:string,levels?:number}
function pigment(text:string|undefined,fallback:number){
  if(!text)return fallback
  const key=text.trim().toLowerCase().replace(/[_ -]/g,'')
  if(/^#([a-f0-9]{3}|[a-f0-9]{6})$/.test(key))return new T.Color(key).getHex()
  const value=T.Color.NAMES[key as keyof typeof T.Color.NAMES]
  return typeof value==='number'?new T.Color(value).lerp(new T.Color(fallback),.33).getHex():fallback
}
function details(m:Batch,a:Point,b:Point,bays:number,floors:number,base:number,top:number,apartments:boolean,sign:number,entry:boolean){
  const len=dist(a,b),w=len/bays,h=(top-base)/floors
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
  const pt=(s:number,t:number):Point=>[a[0]+s*dx+sign*t*dz,a[1]+s*dz-sign*t*dx]
  const slab=(s:number,r:number,d:number,y:number)=>{
    const l=pt(s-r,0),u=pt(s+r,0),v=pt(s+r,d),k=pt(s-r,d)
    m.quad(at(l,y),at(u,y),at(v,y),at(k,y),0xc7c0b4)
    m.wall(k,v,y-.14,y,0xb9b4a8)
    m.wall(k,l,y-.14,y,0xc0bcb2)
    m.wall(v,u,y-.14,y,0xc0bcb2)
    return [l,k,v,u]
  }
  if(entry&&h>2.65){
    const s=(Math.floor(bays*.5)+.5)*w
    const bottom=height(...pt(s,0))
    m.wall(pt(s-1.11,.04),pt(s+1.11,.04),bottom-.25,base+h*.875,0xcec4af)
    m.wall(pt(s-.85,.08),pt(s+.85,.08),bottom,base+2.35,0x474846)
    for(const k of [-.39,.39])m.wall(pt(s+k-.31,.11),pt(s+k+.31,.11),bottom+.35,base+2.2,0x617786)
    slab(s,1.22,.96,base+2.58)
    m.wall(pt(s+.91,.10),pt(s+1.05,.10),bottom+1.12,bottom+1.46,0x202426)
    m.wall(pt(s+.93,.11),pt(s+1.03,.11),bottom+1.34,bottom+1.42,0x76a294)
    for(const delta of [-.055,.055])m.wall(pt(s+delta-.017,.145),pt(s+delta+.017,.145),bottom+.89,bottom+1.25,0xc0ad8e)
  }
  if(!apartments||len<14||h<2.1)return
  for(let i=1;i<bays-1;i+=4)for(let f=1;f<Math.min(32,floors);f++){
    const s=(i+.5)*w,y=base+f*h+.19
    const rail=slab(s,w*.42,1.01,y)
    const tint=(i+f)%4===0?0xb7b8ab:0xd9d8d1
    for(let k=0;k<3;k++){
      m.wall(rail[k],rail[k+1],y,y+.89,tint)
      m.wall(rail[k],rail[k+1],y+.89,y+.96,0x515e61)
    }
    m.wall(rail[1],rail[2],y+.96,y+1.06,0x7d8786)
    if((i+f*7+Math.round(a[0]))%3!==0&&h>2.42){
      const high=y+h-.17
      for(let k=0;k<3;k++)m.wall(rail[k],rail[k+1],y+1.06,high,0x647985)
      for(let j=-2;j<=2;j++){
        const u=s+j*w*.207
        m.wall(pt(u-.023,1.022),pt(u+.023,1.022),y+1.06,high,0xe6e1d3)
      }
      m.wall(rail[1],rail[2],high,high+.075,0xd3cfc5)
    }
  }
}
function structure(m:Batch,b:Metadata,near:boolean){
  const {p,holes}=b
  if(p.length<3)return
  let base=-Infinity,low=Infinity
  for(const a of p){const y=height(...a);base=Math.max(y,base);low=Math.min(low,y)}
  m.surface=56
  const special=landmark(m,b,base,low)
  m.surface=0
  if(special)return
  const hash=Math.abs(Math.floor(p[0][0]*31+p[0][1]*13))
  const top=base+b.h
  const sparse=/^(garage|garages|shed|hut|warehouse|industrial|barn|hangar|service)$/.test(b.type??'')
  const floors=Math.max(1,Math.round(b.levels??(b.h-.55)/3.2))
  const built=parseInt(b.year??'',10)
  const apartment=/^(apartments|residential|dormitory)$/.test(b.type??'')||(!sparse&&b.type==='yes'&&floors>=5)
  const house=/^(house|detached|semidetached_house|cabin)$/.test(b.type??'')
  const historic=built?built<1945:!house&&!sparse&&floors<4&&Math.hypot(...p[0])<1550
  const office=/^(office|retail|commercial|supermarket)$/.test(b.type??'')
  const style=historic?1:office?2:house?3:0
  const material=b.material?.toLowerCase()??(house&&hash%3===0?'wood':apartment&&!historic&&hash%3!==0?'concrete':hash%4===0?'brick':'plaster')
  const finish=b.id==="w107694586"?1:/brick|masonry/.test(material)?2:/concrete|panel/.test(material)?3:/wood|timber|log/.test(material)?4:1
  const colour=finish===2?[0xb27659,0xcdab83,0xcebba8,0xa46149][hash%4]:finish===3?[0xb8b7ad,0xd3cfc1,0xc5c3b9][hash%3]:finish===4?[0x967965,0xa79c75,0x71928c][hash%3]:sparse?0xb4b3ad:plaster[hash%plaster.length]
  const site=byId.get(b.id??"")
  const col=site?.colour??pigment(b.colour,colour)
  const shop=site?null:frontage(b)
  if(site&&near)storefront(m,site)
  const pitch=b.roof??(house?'gabled':historic?'hipped':'flat')
  const hip=(!shop||b.h>5.6)&&/^(hipped|pyramidal|gabled|half-hipped|tent)$/.test(pitch)&&p.length===4&&!holes?.length
  const ridge=hip?Math.min(b.h*.25,Math.min(dist(p[0],p[1]),dist(p[0],p[3]))*.28,4):0
  const wallTop=top-ridge
  const roof=pigment(b.roofColour,hip?slate[hash%slate.length]:[0x858985,0x969484,0x93938f][hash%3])
  let longest=0
  for(let i=0;i<p.length;i++)if(dist(p[i],p[(i+1)%p.length])>dist(p[longest],p[(longest+1)%p.length]))longest=i
  for(const ring of [p,...holes??[]]){
    const sign=Math.sign(ring.reduce((sum,[x,z],i)=>sum+x*ring[(i+1)%ring.length][1]-z*ring[(i+1)%ring.length][0],0))*(ring===p?1:-1)
    for(let i=0;i<ring.length;i++){
      const a=ring[i],c=ring[(i+1)%ring.length],len=dist(a,c)
      const bays=!sparse&&len>2.65&&b.h>2.7?Math.max(1,Math.round(len/(historic?2.9:house?3:3.35))):0
      const front=shop&&shop.index===i&&ring===p
      m.surface=near?(front?32:style*8)+finish:0
      if(near&&site?.brand==='office'&&i<2){
        m.wall(a,c,site.ground()+3.01,wallTop,col)
      }else m.wall(a,c,low-.8,wallTop,col,bays,floors,base)
      m.surface=0
      if(near&&front)addShops(m,shop,wallTop)
      else if(near&&!site&&bays>1&&ring===p)details(m,a,c,bays,floors,base,wallTop,apartment&&!historic,sign,!shop&&i===longest)
      if(near&&len>1.5){
        const dx=(c[1]-a[1])*.11/len,dz=(a[0]-c[0])*.11/len
        const l:Point=[a[0]+dx,a[1]+dz],r:Point=[c[0]+dx,c[1]+dz]
        const u:Point=[a[0]-dx,a[1]-dz],v:Point=[c[0]-dx,c[1]-dz]
        m.wall(l,r,wallTop-.2,wallTop+.028,0xd3cfc6)
        m.wall(u,v,wallTop-.2,wallTop+.028,0xd3cfc6)
        m.quad(at(l,wallTop+.028),at(r,wallTop+.028),at(v,wallTop+.028),at(u,wallTop+.028),0xaba9a4)
        if(historic){
          const out=sign>0?[l,r]:[u,v]
          for(let f=front?2:1;f<floors;f++){
            const y=base+(wallTop-base)*f/floors
            m.wall(out[0],out[1],y-.105,y+.095,0xf5ebd7)
            m.quad(at(out[0],y+.095),at(out[1],y+.095),at(c,y+.095),at(a,y+.095),0xc3bbaa)
          }
        }
      }
    }
  }
  m.surface=near?48:0
  if(hip){
    const shift=dist(p[0],p[1])>dist(p[1],p[2])?1:0
    const [a,c,d,e]=[0,1,2,3].map(i=>p[(shift+i)%4])
    const r=mix(a,c,.5),s=mix(d,e,.5)
    const inset=pitch==='pyramidal'?.5:pitch==='gabled'?0:.22
    const x=at(mix(r,s,inset),top),z=at(mix(s,r,inset),top)
    m.tri(at(a,wallTop),at(c,wallTop),x,inset?roof:col)
    m.tri(at(d,wallTop),at(e,wallTop),z,inset?roof:col)
    m.quad(at(c,wallTop),at(d,wallTop),z,x,roof)
    m.quad(at(e,wallTop),at(a,wallTop),x,z,roof)
  }else triangulate(p,holes,(a,c,d)=>m.tri(at(a,top),at(c,top),at(d,top),roof))
  m.surface=0
}

export const bark=new T.CylinderGeometry(.48,1,1,9,1,true)
export const leaf=new T.IcosahedronGeometry(1,1)
export const farLeaf=new T.PlaneGeometry(2.26,2.24)
export const farCanopy=new T.MeshLambertMaterial({side:T.DoubleSide})
farCanopy.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 canopyUV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  canopyUV=position.xy;
  vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
  mvPosition.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
  gl_Position=projectionMatrix*mvPosition;
 `).replace('#include <normal_vertex>','#include <normal_vertex>\n vNormal=vec3(0.,.6,.8);')
 shader.fragmentShader='varying vec2 canopyUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  float edge=length(canopyUV);
  float breakup=sin(canopyUV.x*16.)*sin(canopyUV.y*12.)*.083+sin(canopyUV.x*31.+canopyUV.y*39.)*.042;
  if(edge>1.+breakup)discard;
  diffuseColor.rgb*=.91+.26*canopyUV.y-.24*edge+breakup;
 `)
}
animateGreenery(farCanopy)
export const canopy=new T.MeshLambertMaterial()
export const trunk=new T.MeshLambertMaterial({color:0xb7a692})
const green=[0x79954d,0x63814b,0x627d41,0x93a95a,0x638558,0x809953]
// Stable world-space leaf clusters soften the outlines without alpha sorting.
canopy.onBeforeCompile=shader=>{
  const vars='varying vec3 woodPosition; varying float crownHeight;\n'
  shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    woodPosition=(instanceMatrix*vec4(position,1.)).xyz;
    crownHeight=position.y;
  `)
  shader.fragmentShader=vars+`
    float fleck(vec2 cell){
      vec3 a=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float cluster(vec2 s){
      vec2 i=floor(s),f=smoothstep(vec2(0.),vec2(1.),fract(s));
      return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),f.x),mix(fleck(i+vec2(0.,1.)),fleck(i+1.),f.x),f.y);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uv=woodPosition.xy+woodPosition.z*vec2(.73,.38);
    float closeup=1.-smoothstep(38.,148.,length(vViewPosition));
    vec2 side=woodPosition.zy-woodPosition.x*vec2(.55,.29);
    float coarse=cluster(uv*3.6);
    float fine=cluster(side*12.8);
    float leaves=fleck(floor(uv*34.));
    float facing=max(0.,dot(vNormal,normalize(vViewPosition)));
    float foliage=coarse*.56+fine*.29+leaves*.15;
    if(facing+.96*foliage<.45+.40*closeup) discard;
    float shade=.86+.32*crownHeight+.68*(coarse-.5)+closeup*(.54*(fine-.5)+.46*(leaves-.5));
    diffuseColor.rgb*=max(.15,shade);
    diffuseColor.rgb+=vec3(.075,.067,.017)*smoothstep(.59,.87,foliage);
  `)
}
animateGreenery(canopy)
trunk.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 barkUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nbarkUV=uv;')
  shader.fragmentShader='varying vec2 barkUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float grain=sin(barkUV.x*100.+sin(barkUV.y*24.+barkUV.x*13.)*.9);
    diffuseColor.rgb*=.72+.28*barkUV.y+.16*grain;
  `)
}
function inside(p:Point[],x:number,z:number){
  let odd=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)odd=!odd
  }
  return odd
}
function vegetation(group:T.Group,data:Chunk,ix:number,iz:number,near:boolean){
  const points=data.trees.slice()
  let seed=((ix*137+iz)*39901)|0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296
  const clear=(x:number,z:number)=>!pavementAt(data,x,z)&&!data.buildings.some(b=>inside(b.p,x,z))&&!data.roads.some(r=>r.p.some(([u,v],k)=>{
        if(!k)return false
        const dx=r.p[k-1][0]-u,dz=r.p[k-1][1]-v
        const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
        return (u+dx*t-x)**2+(v+dz*t-z)**2<(r.w*.5+1.6)**2
      }))
  const areas=data.areas.filter(a=>a.type==='forest'||a.type==='park')
  for(const {p,holes,type} of areas){
    const step=type==='park'?14:8
    for(let i=0;i<256;i+=step)for(let j=0;j<256;j+=step){
      const x=ix*256+i+rand()*step,z=iz*256+j+rand()*step
      if(!inside(p,x,z)||holes?.some(r=>inside(r,x,z))||!clear(x,z))continue
      points.push([x,z])
    }
  }
  if(near){
    const greenSpace=data.areas.filter(a=>['grass','park','forest'].includes(a.type))
    const spots:number[][]=[]
    const saved=seed
    if(greenSpace.length)for(let i=0;i<256;i+=4)for(let j=0;j<256;j+=4){
      const x=ix*256+i+rand()*4,z=iz*256+j+rand()*4
      if(greenSpace.some(a=>inside(a.p,x,z)&&!a.holes?.some(r=>inside(r,x,z)))&&clear(x,z))
        spots.push([x,height(x,z)+.045,z])
    }
    meadow(group,spots)
    seed=saved
  }
  if(!points.length)return
  const foliage=near?new T.InstancedMesh(branch,leaves,points.length*18):null
  const tilt=new T.Euler()
  const lobes=near?5:1
  const crowns=new T.InstancedMesh(near?leaf:farLeaf,near?canopy:farCanopy,points.length*(lobes+1))
  const trunks=new T.InstancedMesh(bark,trunk,points.length*(near?6:1))
  const mat=new T.Matrix4(),color=new T.Color()
  const axis=new T.Vector3(0,1,0),dir=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3(),center=new T.Vector3()
  let stem=0,leafIndex=0
  function limb(x:number,y:number,z:number,dx:number,dy:number,dz:number,width:number){
    dir.set(dx,dy,dz)
    scale.set(width,dir.length(),width)
    rot.setFromUnitVectors(axis,dir.normalize())
    center.set(x+dx*.5,y+dy*.5,z+dz*.5)
    trunks.setMatrixAt(stem++,mat.compose(center,rot,scale))
  }
  function crown(x:number,y:number,z:number,r:number,h:number,angle:number,tint:number){
    rot.setFromAxisAngle(axis,angle)
    crowns.setMatrixAt(leafIndex,mat.compose(center.set(x,y,z),rot,scale.set(r,h,r*.91)))
    crowns.setColorAt(leafIndex++,color.multiplyScalar(tint))
    color.multiplyScalar(1/tint)
  }
  points.forEach(([x,z],i)=>{
    const form=Math.floor(Math.abs(Math.sin(x*11+z)*239))%5
    const y=height(x,z),h=(5.5+rand()*6)*[1.28,1,.91,1.05,.94][form]
    const r=h*(.238+rand()*.108)*[.56,1,1.21,.79,1.08][form]
    color.setHex(green[Math.floor(rand()*green.length)])
    const phase=x*3.13+z*2.7+i,leanX=.032*h*Math.cos(phase),leanZ=.032*h*Math.sin(phase)
    if(foliage)for(let j=0;j<18;j++){
      const a=phase+j*2.4,t=j/17,spread=r*(.96-.45*t*t)
      center.set(x+leanX+spread*Math.cos(a),y+h*(.48+.48*t),z+leanZ+spread*Math.sin(a))
      rot.setFromEuler(tilt.set(.42*Math.cos(a*3),Math.PI/2-a,.72*Math.sin(a),'YXZ'))
      foliage.setMatrixAt(i*18+j,mat.compose(center,rot,scale.set(r*1.48,r*.97,1)))
    }
    limb(x,y-.22,z,leanX,h*.72,leanZ,h*.027)
    crown(x+leanX,y+h*.75,z+leanZ,r*(near?.78:1),h*.319,phase,1.14)
    for(let j=0;j<lobes;j++){
      const angle=phase+j*2.4,variation=Math.sin(phase*1.94+j*4.86)
      const dx=Math.cos(angle)*r*.58,dz=Math.sin(angle)*r*.58
      const cy=h*(.59+.097*variation),fork=h*(.26+.034*j)
      if(near)limb(x+leanX*fork/(h*.72),y+fork,z+leanZ*fork/(h*.72),dx,cy-fork,dz,h*.014)
      crown(x+leanX+dx*(near?1:.26),y+cy,z+leanZ+dz*(near?1:.26),r*(near?.58+.105*variation:.93),h*(.21+.035*variation),angle,.87+.14*variation)
    }
  })
  crowns.castShadow=near;crowns.receiveShadow=true
  trunks.castShadow=near;trunks.receiveShadow=near
  if(foliage){foliage.receiveShadow=true;group.add(foliage)}
  group.add(crowns,trunks)
}

export function buildChunk(data:Chunk,ix:number,iz:number,near:boolean){
  const group=new T.Group()
  const ground=new Batch(),walls=new Batch(near)
  land(ground,ix,iz,data)
  roads(ground,data,near)
  ground.attach(group,false)
  if(near&&data.kerbs?.length){
    const kerb=new Batch()
    kerbStones(kerb,data)
    kerb.attach(group,false)
    group.children.at(-1)!.castShadow=true
  }
  for(const bridge of crossings){
    if(bridge.cell!==ix+'_'+iz)continue
    const deck=new Batch()
    buildCrossing(deck,bridge,near)
    deck.attach(group,false)
    group.children.at(-1)!.castShadow=true
  }
  for(const b of data.buildings)structure(walls,b,near)
  if(near)streetFurniture(walls,data)
  walls.attach(group,near)
  vegetation(group,data,ix,iz,near)
  return group
}
export function disposeChunk(group:T.Group){
  for(const child of group.children){
    if(child instanceof T.InstancedMesh)child.dispose()
    else if(child instanceof T.Mesh)child.geometry.dispose()
  }
  group.clear()
}
