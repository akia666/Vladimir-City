import * as T from 'three'
import type {Point} from './types'

export type Vec = [number,number,number]
export const at = (p:Point,y:number):Vec=>[p[0],y,p[1]]
export const mix = (a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
export const dist = (a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function triangulate(p:Point[], holes:Point[][]=[], emit:(a:Point,b:Point,c:Point)=>void){
  const ring=(r:Point[])=>r.map(([x,z])=>new T.Vector2(x,z))
  const outer=ring(p),inner=holes.map(ring)
  const indices=T.ShapeUtils.triangulateShape(outer,inner)
  // ShapeUtils strips repeated closing points.
  const all=[outer,...inner].flat().map(v=>[v.x,v.y] as Point)
  for(const [a,b,c] of indices) emit(all[a],all[b],all[c])
}

const palette=new Map<number,T.Color>()
export const stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export const facades=stone.clone()
export const paving=stone.clone()
export const nightFactor={value:0}
paving.onBeforeCompile=shader=>{
  const vars='varying vec2 worldXZ; varying float surfaceKind;\n'
  shader.vertexShader=vars+'attribute float finish;\n'+shader.vertexShader.replace('#include <uv_vertex>','worldXZ=position.xz;surfaceKind=finish;')
  shader.fragmentShader=vars+`
    float grain(vec2 cell){
      vec3 p=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise2d(vec2 pos){
      vec2 a=floor(pos),s=smoothstep(vec2(0.),vec2(1.),fract(pos));
      return mix(mix(grain(a),grain(a+vec2(1.,0.)),s.x),mix(grain(a+vec2(0.,1.)),grain(a+vec2(1.)),s.x),s.y);
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 sampleWidth=fwidth(worldXZ);
    float footprint=max(sampleWidth.x,sampleWidth.y);
    if(surfaceKind>.5 && footprint<.3){
      float coarse=noise2d(worldXZ*1.65)-.5;
      float fine=(grain(floor(worldXZ*90.))-.5)*(1.-smoothstep(.012,.065,footprint));
      float graininess=surfaceKind<1.5?.24:.09;
      float tone=1.+coarse*graininess*.45+fine*graininess;
      if(surfaceKind>1.5){
        vec2 uv=worldXZ/vec2(.65,.46);
        uv.x+=.5*mod(floor(uv.y),2.);
        vec2 aa=sampleWidth/vec2(.65,.46);
        vec2 lines=smoothstep(vec2(.49)-aa*.5,vec2(.5)+aa*.5,abs(fract(uv)-.5));
        tone+=(grain(floor(uv))-.5)*.064-.21*max(lines.x,lines.y);
      }
      diffuseColor.rgb*=mix(tone,1.,smoothstep(.07,.3,footprint));
    }
  `)
}
// A metric grid per wall keeps the windows stable across arbitrary footprint
// orientations. Avoid thousands of individual window meshes or decal z-fighting.
facades.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 bay;\n'+shader.vertexShader.replace('#include <uv_vertex>','bay = uv;')
  shader.uniforms.nightFactor=nightFactor
  shader.fragmentShader='varying vec2 bay; uniform float nightFactor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  if (bay.x >= 0.0) {
    vec2 pos = fract(bay);
    vec2 d = abs(pos-vec2(0.5,0.54));
    vec2 aa = clamp(fwidth(bay)*0.6,vec2(0.001),vec2(0.22));
    float tint=fract(52.982 * fract(dot(floor(bay), vec2(0.06711,0.00583))));
    vec3 glass=mix(vec3(0.12,0.16,0.19),vec3(0.34,0.395,0.43),tint*0.52+pos.y*0.48);
    vec2 frame=1.-smoothstep(vec2(0.247,0.278)-aa,vec2(0.247,0.278)+aa,d);
    vec2 pane=1.-smoothstep(vec2(0.22,0.251)-aa,vec2(0.22,0.251)+aa,d);
    float bars=smoothstep(0.009-aa.x,0.009+aa.x,d.x)*smoothstep(0.009-aa.y,0.009+aa.y,abs(pos.y-0.65));
    float reveal=smoothstep(0.71-aa.y,0.76+aa.y,pos.y);
    vec3 trim=diffuseColor.rgb*(0.78+0.35*step(pos.y,0.30));
    vec3 interior=mix(trim,glass*(1.-0.38*reveal),bars);
    float lit=step(.73,tint)*pane.x*pane.y*bars*nightFactor;
    totalEmissiveRadiance+=lit*vec3(1.,.64,.26)*(.46+.52*fract(tint*41.7));
    diffuseColor.rgb=mix(diffuseColor.rgb,trim,frame.x*frame.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,interior,pane.x*pane.y);
    if(bay.y<0.18) diffuseColor.rgb*=0.68;
    if(bay.y<0.) diffuseColor.rgb*=0.84;
  }
  `)
}
export class Batch {
  private count=0
  private pos=new Float32Array(9*4096)
  private normals=new Int8Array(this.pos.length)
  private colors=new Uint8Array(this.pos.length)
  private finish?:Uint8Array
  surface=0
  private uv:Float32Array|undefined
  private detailed:boolean
  constructor(detailed=false){
    this.detailed=detailed
    if(detailed)this.uv=new Float32Array(6*4096).fill(-1)
  }
  private grow(){
    const n=this.pos.length*2
    const pos=new Float32Array(n), normals=new Int8Array(n), colors=new Uint8Array(n)
    pos.set(this.pos); normals.set(this.normals); colors.set(this.colors)
    this.pos=pos;this.normals=normals;this.colors=colors
    if(this.finish){
      const finish=new Uint8Array(n/3)
      finish.set(this.finish);this.finish=finish
    }
    if(this.uv){
      const uv=new Float32Array(this.uv.length*2).fill(-1)
      uv.set(this.uv); this.uv=uv
    }
  }
  tri(a:Vec,b:Vec,c:Vec,col:number){
    const i=this.count
    if(i===this.pos.length)this.grow()
    const {pos,normals,colors}=this
    if(this.surface){
      this.finish??=new Uint8Array(this.pos.length/3)
      this.finish[i/3]=this.finish[i/3+1]=this.finish[i/3+2]=this.surface
    }
    pos[i]=a[0];pos[i+1]=a[1];pos[i+2]=a[2]
    pos[i+3]=b[0];pos[i+4]=b[1];pos[i+5]=b[2]
    pos[i+6]=c[0];pos[i+7]=c[1];pos[i+8]=c[2]
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
    const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x
    const scale=127/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
    let color=palette.get(col)
    if(!color){ color=new T.Color(col);palette.set(col,color) }
    for(let k=i;k<i+9;k+=3){
      normals[k]=Math.round(nx*scale);normals[k+1]=Math.round(ny*scale);normals[k+2]=Math.round(nz*scale)
      colors[k]=Math.round(color.r*255);colors[k+1]=Math.round(color.g*255);colors[k+2]=Math.round(color.b*255)
    }
    this.count+=9
  }
  quad(a:Vec,b:Vec,c:Vec,d:Vec,col:number){
    this.tri(a,b,c,col);this.tri(a,c,d,col)
  }
  wall(a:Point,b:Point,low:number,high:number,col:number,bays=0,floors=0,base=low){
    this.quad(at(a,low),at(b,low),at(b,high),at(a,high),col)
    if(this.uv && bays>0){
      const offset=(low-base)/(high-base)*floors
      this.uv.set([0,offset,bays,offset,bays,floors,0,offset,bays,floors,0,floors],this.count*2/3-12)
    }
  }
  attach(group:T.Group,cast:boolean){
    if(!this.count)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(this.pos.slice(0,this.count),3))
    geo.setAttribute('color',new T.BufferAttribute(this.colors.slice(0,this.count),3,true))
    geo.setAttribute('normal',new T.BufferAttribute(this.normals.slice(0,this.count),3,true))
    if(this.uv)geo.setAttribute('uv',new T.BufferAttribute(this.uv.slice(0,this.count*2/3),2))
    if(!cast)geo.setAttribute('finish',new T.BufferAttribute(this.finish?.slice(0,this.count/3)??new Uint8Array(this.count/3),1))
    const mesh=new T.Mesh(geo,this.detailed?facades:geo.hasAttribute('finish')?paving:stone)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    group.add(mesh)
  }
}
