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
export const facades=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
export const paving=facades.clone()
export const nightFactor={value:0}
export const water={
 wet:{value:0},ice:{value:0},
 reflection:{value:null as T.Texture|null},elapsed:{value:0},
 viewport:{value:new T.Vector2(1,1)},strength:{value:0}
}
paving.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,water)
  const vars='varying vec2 worldXZ; varying vec2 blockUV; varying float surfaceKind;\n'
  shader.vertexShader=vars+'attribute float finish;\n'+shader.vertexShader.replace('#include <uv_vertex>','worldXZ=position.xz;blockUV=uv;surfaceKind=finish;')
  shader.fragmentShader=vars+`
    uniform sampler2D reflection;
    uniform vec2 viewport;
    uniform float elapsed,strength,wet,ice;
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
    float puddle=wet*smoothstep(.35,.76,noise2d(worldXZ*.64)+.11*noise2d(worldXZ*5.));
    float footprint=max(sampleWidth.x,sampleWidth.y);
    if(surfaceKind>5.5){
      diffuseColor.rgb*=.965+.07*noise2d(worldXZ*5.);
    }else if(surfaceKind>4.5){
      diffuseColor.rgb*=.61+.39*smoothstep(.27,.59,noise2d(worldXZ*15.));
    }else if(surfaceKind>3.5){
      float patchiness=noise2d(worldXZ*.18)*.48+noise2d(worldXZ*.9)*.35+noise2d(worldXZ*3.2)*.17;
      float blades=(grain(floor(worldXZ*vec2(48.,26.)))-.5)*(1.-smoothstep(.025,.12,footprint));
      diffuseColor.rgb*=mix(vec3(.39,.55,.39),vec3(1.,1.02,.86),patchiness)+blades*.31;
    }else if(surfaceKind>2.5){
      vec2 uv=vec2(dot(worldXZ,vec2(.82,-.57)),dot(worldXZ,vec2(.57,.82)));
      float wave=noise2d(uv*vec2(.58,2.1)+elapsed*vec2(.17,.48))-.5;
      float ripple=noise2d(uv*vec2(2.6,8.4)-elapsed*vec2(.43,1.15)+wave)-.5;
      float fine=noise2d(worldXZ*vec2(13.,7.)+elapsed*.88)-.5;
      vec2 rainCell=fract(uv*2.)-.5;
      float ring=fract(elapsed*1.35+grain(floor(uv*2.)));
      float splash=wet*(1.-ring)*(1.-smoothstep(.0,.04,abs(length(rainCell)-ring*.48)));
      float crest=splash*.33+wave*.42+ripple*.5+fine*.21;
      vec2 sampleUV=gl_FragCoord.xy/viewport;
      sampleUV.y=1.-sampleUV.y;
      sampleUV+=vec2(ripple*.005+fine*.002,crest*.024);
      vec4 reflected=texture2D(reflection,sampleUV);
      float fresnel=pow(1.-clamp(abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),3.);
      vec3 lake=mix(vec3(.026,.105,.115),vec3(.32,.54,.67),fresnel*.87+crest*.21);
      float influence=strength*reflected.a*(.46+.47*fresnel);
      diffuseColor.rgb=mix(lake,reflected.rgb*vec3(.58,.7,.76),influence)+crest*.052;
      diffuseColor.rgb+=smoothstep(.31,.47,crest)*.28;
    }else if(surfaceKind>.5 && footprint<.3){
      float coarse=noise2d(worldXZ*1.65)-.5;
      float fine=(grain(floor(worldXZ*90.))-.5)*(1.-smoothstep(.012,.065,footprint));
      float graininess=surfaceKind<1.5?.24:.09;
      float tone=1.+coarse*graininess*.45+fine*graininess;
      if(surfaceKind<1.5){
        float repairs=noise2d(worldXZ*.31)+.17*noise2d(worldXZ*2.7)+.035*fine;
        tone*=1.-.19*smoothstep(.815,.831,repairs);
        tone+=.055*(noise2d(worldXZ*.08)-.45);

      }

      diffuseColor.rgb*=mix(tone,1.,smoothstep(.07,.3,footprint));
    }
    if(surfaceKind>.5&&surfaceKind<2.5)diffuseColor.rgb*=1.-wet*.23-puddle*.33;
    if(ice>.001&&(surfaceKind<2.5||surfaceKind>3.5)){
     float layer=surfaceKind>4.5?.14:surfaceKind>3.5?.96:surfaceKind<.5?.9:surfaceKind>1.5?.68:.17;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.83,.88),ice*clamp(layer+.5*(noise2d(worldXZ*.67)-.5),0.,1.));
    }
  `)
}
// A metric grid per wall keeps the windows stable across arbitrary footprint
// orientations. Avoid thousands of individual window meshes or decal z-fighting.
facades.onBeforeCompile=shader=>{
  const vars='varying vec2 bay; varying vec3 wp; varying float kind; varying vec3 faceN;\n'
  shader.vertexShader=vars+'attribute float finish;\n'+shader.vertexShader.replace('#include <uv_vertex>','bay = uv; wp=position; kind=finish; faceN=normal;')
  shader.uniforms.nightFactor=nightFactor
  shader.fragmentShader=vars+`uniform float nightFactor;
    float grain(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float seam(float f,float width,float aa){
      return (1.-smoothstep(width-aa,width+aa,abs(fract(f+.5)-.5)))*(1.-smoothstep(.18,.6,aa));
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  float finishID=mod(floor(kind+.5),8.);
  float style=floor((kind+.5)/8.);
  vec2 wallUV=vec2(dot(wp.xz,vec2(faceN.z,-faceN.x)),wp.y);
  vec2 pixel=max(fwidth(wallUV),vec2(.0001));
  float detail=1.-smoothstep(.025,.23,max(pixel.x,pixel.y));
  if(kind>55.5){
    float stoneJoint=seam(wallUV.y*2.35,.012,pixel.y*2.35);
    float block=seam(wallUV.x*1.12+.5*mod(floor(wallUV.y*2.35),2.),.008,pixel.x);
    diffuseColor.rgb*=1.-.095*detail*max(stoneJoint,block);
    float beam=pow(.5+.5*cos(wallUV.x*1.02),2.);
    totalEmissiveRadiance+=nightFactor*diffuseColor.rgb*vec3(1.,.61,.26)*(.22+.39*beam);
  }else if(kind>47.5){
    vec2 coord=wp.xz*1.52;
    vec2 aa=fwidth(coord);
    float strips=seam(coord.x,.017,aa.x);
    float patina=grain(floor(coord*vec2(1.,.12)))-.5;
    diffuseColor.rgb*=1.-strips*.32+patina*.094;
  }else if(detail>.001){
    float rough=(grain(floor(wallUV*62.))-.5)*.064;
    if(abs(finishID-2.)<.1){
      rough*=.45;
    }else if(abs(finishID-3.)<.1){
      rough-=.39*max(seam(bay.x,.006,fwidth(bay.x)),seam(bay.y,.009,fwidth(bay.y)));
      rough+=(grain(floor(bay))-.5)*.078;
    }else if(abs(finishID-4.)<.1){
      rough-=.45*seam(wallUV.y*5.8,.047,pixel.y*5.8);
      rough+=(grain(floor(wallUV*vec2(.18,5.8)))-.5)*.19;
    }else if(abs(style-1.)<.1&&bay.y<1.){
      rough-=.23*seam(wallUV.y*2.35,.025,pixel.y*2.35);
    }
    diffuseColor.rgb*=1.+rough*detail;
  }
  if (bay.x >= 0.0) {
    if(abs(kind-41.)<.1||abs(kind-43.)<.1||abs(kind-44.)<.1||abs(kind-45.)<.1){
      // Interior mapping. The observer ray meets merchandise and shelves
      // on two recessed planes. Street reflections brighten at glancing angles.
      vec3 ray=normalize(wp-cameraPosition);
      float incidence=abs(dot(faceN,ray));
      vec2 view=vec2(dot(ray.xz,vec2(faceN.z,-faceN.x)),ray.y)/max(incidence,.32);
      vec2 back=vec2(wallUV.x,bay.y*2.3)+view*1.35;
      vec2 rack=vec2(wallUV.x,bay.y*2.3)+view*.62;
      vec2 shelf=vec2(back.x*4.9,back.y*2.38);
      vec2 local=fract(shelf);
      float rand=grain(floor(shelf));
      float goods=step(.16,local.x)*step(local.y,.3+.55*rand)*step(.04,local.y);
      vec3 tint=mix(vec3(.30,.14,.05),vec3(.8,.65,.41),rand);
      if(rand<.2)tint=vec3(.14,.28,.29);
      if(rand>.75)tint=vec3(.47,.135,.087);
      vec3 room=mix(vec3(.12,.073,.043),tint,goods*.8);
      room*=1.-.7*step(.91,local.y);
      room*=.6+.4*smoothstep(-.2,.36,rack.y);
      if(back.y>1.82)room=vec3(.47,.37,.26);
      float bulb=1.-smoothstep(.024,.135,length(vec2(fract(back.x*.57)-.5,(back.y-2.03)*2.)));
      if(kind>43.5){
        float panel=fract(back.x*.47);
        room=mix(vec3(.13,.21,.23),vec3(.39,.49,.5),smoothstep(.0,2.4,back.y));
        if(panel<.033||back.y>2.18)room*=.17;
        if(back.y>.91&&back.y<1.26)room=mix(room,vec3(.68,.76,.76),.6);
        if(back.y>1.3&&back.y<1.36)room=vec3(.13,.45,.06);
        float desk=abs(fract(rack.x*.53)-.5);
        if(rack.y<.74&&desk<.39)room=vec3(.29,.2,.11);
        if(rack.y<.77&&rack.y>.7)room=vec3(.75,.74,.66);
        if(desk<.12&&rack.y>.81&&rack.y<1.12)room=vec3(.03);
        if(kind>44.5)room*=.34;
        bulb=step(.16,panel)*step(panel,.84)*step(2.04,back.y)*step(back.y,2.09);
      }else if(kind>42.5){
        float slat=fract(back.x*4.);
        room=mix(vec3(.19,.084,.037),vec3(.52,.295,.13),smoothstep(.08,.38,slat));
        room*=.65+.35*smoothstep(0.,2.,back.y);
        float pendant=abs(fract(back.x*.58)-.5);
        if(back.y>1.61&&pendant<.009)room*=.12;
        if(back.y>1.5&&back.y<1.72&&pendant<.14-(back.y-1.5)*.49)room=vec3(.055,.032,.014);
        bulb=1.-smoothstep(.04,.152,length(vec2(pendant,(back.y-1.48)*1.6)));
        float table=abs(fract(rack.x*.58)-.5);
        if((rack.y<.56&&rack.y>.497&&table<.31)||(rack.y<.5&&table<.035))room*=.14;
        if(abs(table-.34)<.046&&rack.y<.74)room*=.23;
      }
      if(rack.y<.34+.16*grain(floor(rack*vec2(4.,0.))))room*=.35;
      float glare=(kind>43.5?.48:.12)+.76*pow(1.-incidence,2.);
      float cloud=.37+.5*smoothstep(-.14,.29,ray.y)+.08*sin(wallUV.x*2.2);
      vec3 reflection=vec3(.26,.41,.53)*cloud;
      diffuseColor.rgb=mix(room*.53,reflection,glare);
      totalEmissiveRadiance+=(room*vec3(1.,.75,.48)*(.27+nightFactor*1.48)+bulb*vec3(1.,.74,.44))*(1.-glare);
    }else if(abs(kind-42.)<.1){
      vec2 p=(bay-vec2(.34,.5))*vec2(1.63,1.);
      float grille=smoothstep(.04,.1,abs(sin(length(p)*143.)));
      diffuseColor.rgb*=length(p)<.393?.18+.28*grille:(bay.x>.73&&bay.x<.94&&bay.y>.22&&bay.y<.85?.77+.23*sin(bay.y*114.):1.);
    }else if(style<3.5||bay.y>=1.){
    vec2 pos = fract(bay);
    bool historic=abs(style-1.)<.1||abs(style-4.)<.1;
    bool office=abs(style-2.)<.1;
    bool house=abs(style-3.)<.1;
    vec2 size=historic?vec2(.196,.28):office?vec2(.394,.32):house?vec2(.215,.225):vec2(.26,.235);
    vec2 d = abs(pos-vec2(0.5,0.535));
    vec2 aa = clamp(fwidth(bay)*0.6,vec2(0.001),vec2(0.22));
    float tint=grain(floor(bay)+floor(faceN.xz*11.));
    float sky=clamp(normalize(wp-cameraPosition).y*1.2+.48,0.,1.);
    vec3 glass=mix(vec3(.038,.055,.067),vec3(.34,.485,.59),tint*.34+sky*.46+pos.y*.2);
    vec3 eyeRay=normalize(wp-cameraPosition);
    float ndv=abs(dot(eyeRay,faceN));
    vec2 shift=vec2(dot(eyeRay.xz,vec2(faceN.z,-faceN.x)),eyeRay.y)/max(ndv,.38);
    vec2 roomUV=(pos-vec2(.5,.535))/size*.5+.5+shift*.23;
    float roomLight=smoothstep(tint*.7,tint*.7+.27,nightFactor)*step(.32,tint);
    vec3 warmth=mix(vec3(1.,.51,.19),vec3(.72,.86,1.),smoothstep(.72,.89,tint));
    vec3 rear=mix(vec3(.09,.081,.064),vec3(.32,.29,.26),tint);
    if(roomUV.y>.86)rear*=1.6;
    if(roomUV.y<.24)rear*=.39;
    if(abs(roomUV.x-.47)<.235&&abs(roomUV.y-.47)<.153&&tint>.57)rear=vec3(.028,.046,.069);
    if(abs(roomUV.x-.39)<.315&&abs(roomUV.y-.255)<.025)rear*=.19;
    float drape=step(min(roomUV.x,1.-roomUV.x),.06+.21*fract(tint*17.));
    float blinds=step(.51+tint,roomUV.y)*step(tint,.34);
    rear=mix(rear,vec3(.52,.46,.36)*(.77+.21*cos(roomUV.x*79.)),drape);
    rear=mix(rear,vec3(.38+.09*cos(roomUV.y*94.)),blinds);
    float fres=.25+.69*pow(1.-ndv,3.);
    glass=mix(rear,glass,fres);
    glass*=.89+.11*smoothstep(.02,.18,abs(roomUV.x));
    vec2 frame=1.-smoothstep(size+.035-aa,size+.035+aa,d);
    vec2 pane=1.-smoothstep(size-aa,size+aa,d);
    glassMask=pane.x*pane.y;
    float mullion=office?abs(d.x-.128):d.x;
    float bars=smoothstep(.009-aa.x,.009+aa.x,mullion);
    if(!office)bars*=smoothstep(.009-aa.y,.009+aa.y,abs(pos.y-(historic?.648:.685)));
    float reveal=smoothstep(size.y-.065-aa.y,size.y-.01+aa.y,pos.y-.535);
    vec3 trim=office?vec3(.115,.13,.14):vec3(.78,.765,.69);
    vec3 interior=mix(trim,glass*(1.-0.45*reveal),bars);
    if(pos.y<.535-size.y-.032&&pos.y>.535-size.y-.09&&d.x<size.x+.046) diffuseColor.rgb*=.72;
    if(historic && abs(pos.y-.96)<.021)diffuseColor.rgb=mix(diffuseColor.rgb,trim,.72);
    float lit=roomLight*pane.x*pane.y*bars*(1.-fres);
    totalEmissiveRadiance+=lit*warmth*(rear*2.15+.09);
    diffuseColor.rgb=mix(diffuseColor.rgb,trim,frame.x*frame.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,interior,pane.x*pane.y);
    if(bay.y<0.18) diffuseColor.rgb*=.42+.26*smoothstep(-.04,.18,bay.y);
    }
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
  stoneFace(a:Vec,b:Vec,c:Vec,d:Vec,col:number,u:number,v:number,t:number){
    this.quad(a,b,c,d,col)
    this.uv??=new Float32Array(this.pos.length*2/3)
    const w=u+Math.min(.41,Math.hypot(a[0]-b[0],a[2]-b[2])*.34)
    this.uv.set([u,v,w,v,w,t,u,v,w,t,u,t],this.count*2/3-12)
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
    if(!cast||this.detailed)geo.setAttribute('finish',new T.BufferAttribute(this.finish?.slice(0,this.count/3)??new Uint8Array(this.count/3),1))
    const mesh=new T.Mesh(geo,this.detailed?facades:geo.hasAttribute('finish')?paving:stone)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    group.add(mesh)
  }
}
