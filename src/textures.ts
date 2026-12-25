import {leaves,blades} from './foliage'
import {trunk} from './geometry'
import * as T from 'three'
import {facades,paving} from './batch'

let applyQuality:(quality:number)=>void=()=>{}
export function textureQuality(quality:number){applyQuality(quality)}
export function loadTextures(){
 const maps=new Map<string,T.Texture>()
 let quality=Number(localStorage.getItem('quality')??1)
 const loader=new T.ImageLoader()
 const active=new Map<string,string>()
 function refresh(id:string,map:T.Texture){
  const [,base,channel]=id.match(/^(.+?)_(arm|nor_gl)$/)??['',id,'diff']
  const ground=base==='asphalt_02'||base==='concrete_pavement_02'
  const physical=ground||['brick_wall_02','concrete_wall_004','grey_plaster'].includes(base)
  const size=quality===0?'1k':quality>=2&&ground&&channel==='diff'?'4k':'2k'
  const name=physical&&(size!=='1k'||base==='concrete_pavement_02')?base+'_'+channel+'_'+size:id
  if(active.get(id)===name)return
  active.set(id,name)
  const request=(attempt:number)=>loader.load(import.meta.env.BASE_URL+'textures/'+name+'.jpg',image=>{
   if(active.get(id)!==name)return
   if(map.image)map.dispose()
   map.image=image
   map.needsUpdate=true
  },undefined,()=>{
   if(attempt<2)setTimeout(()=>{if(active.get(id)===name)request(attempt+1)},800*(attempt+1))
   else if(active.get(id)===name)active.delete(id)
  })
  request(0)
 }
 applyQuality=q=>{
  if(quality===q)return
  quality=q
  for(const [id,map] of maps)refresh(id,map)
 }
 function texture(id:string){
  if(maps.has(id))return {value:maps.get(id)!}
  const map=new T.Texture()
  map.wrapS=map.wrapT=T.RepeatWrapping
  maps.set(id,map)
  map.anisotropy=8
  refresh(id,map)
  return {value:map}
 }
 trunk.map=texture('bark_brown_01').value
 trunk.map.repeat.y=3
 for(const [mat,id] of [[leaves,'jacaranda_tree_leaves'],[blades,'grass_medium_01']] as const){
  mat.map=texture(id+'_diff').value
  mat.map.colorSpace=T.SRGBColorSpace
  mat.alphaMap=texture(id+'_alpha').value
 }
 const tile=texture('concrete_pavement_02'),kerbNormal=texture('concrete_wall_004_nor_gl'),kerbArm=texture('concrete_wall_004_arm')
 const concrete=texture('concrete_wall_004')
 const brick=texture('brick_wall_02'), plaster=texture('grey_plaster')
 const grass=texture('grass_path_3'),asphalt=texture('asphalt_02')
 // Packed occlusion, perceptual roughness and metallic (linear RGB).
 function layers(shader:T.WebGLProgramParametersWithUniforms,a:string,b:string,uv:string,selector:string,mask:string,axes:string){
  const pair=(id:string)=>[texture(id+'_arm'),texture(id+'_nor_gl')]
  const [armA,norA]=pair(a),[armB,norB]=pair(b)
  Object.assign(shader.uniforms,{armA,armB,norA,norB})
  shader.fragmentShader='uniform sampler2D armA,armB,norA,norB;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float coverage=${mask};
   if(coverage>.001){
    bool second=${selector};
    vec2 sampleUV=${uv};
    vec3 arm=second?texture2D(armB,sampleUV).rgb:texture2D(armA,sampleUV).rgb;
    vec3 bump=(second?texture2D(norB,sampleUV).rgb:texture2D(norA,sampleUV).rgb)*2.-1.;
    if(dot(arm,arm)>.001 && bump.z>.05){
     diffuseColor.rgb*=mix(1.,.32+.68*arm.r,coverage);
     roughnessFactor=mix(roughnessFactor,clamp(arm.g,.28,1.),coverage);
     metalnessFactor=arm.b*coverage;
     vec3 tangentOffset=${axes};
     normal=normalize(normal+mat3(viewMatrix)*tangentOffset*.68*coverage);
    }
   }
  `)
 }
 const walls=facades.onBeforeCompile
 facades.onBeforeCompile=(shader,renderer)=>{
  layers(shader,'brick_wall_02','concrete_wall_004','wallUV/(second?3.:2.)','finishID>2.5','(kind<40.&&abs(faceN.y)<.2&&finishID>1.5&&finishID<3.5)?detail*(1.-glassMask):0.','vec3(faceN.z*bump.x,bump.y,-faceN.x*bump.x)')
  walls.call(facades,shader,renderer)
  Object.assign(shader.uniforms,{brick,plaster,concrete})
  shader.fragmentShader='uniform sampler2D brick,plaster,concrete;\n'+shader.fragmentShader.replace('if (bay.x >= 0.0) {',`
    float glassMask=0.;
    vec2 coords=abs(faceN.y)>.65?wp.xz:wallUV;
    vec3 surface=texture2D(plaster,coords/2.6).rgb;
    if(abs(finishID-2.)<.1)surface=texture2D(brick,coords/2.).rgb;
    if(abs(finishID-3.)<.1||(kind>47.5&&kind<55.))surface=texture2D(concrete,coords/3.).rgb;
    if(dot(surface,surface)>.001){
      float grainStrength=finishID==2.?1.45:.95;
      diffuseColor.rgb*=clamp(1.+grainStrength*(surface-dot(surface,vec3(.333))*.65-.18),.48,1.48);
      diffuseColor.rgb*=clamp(1.+(surface.g-.53)*.78,.65,1.4);
    }
    if (bay.x >= 0.0) {`)
 }
 const land=paving.onBeforeCompile
 paving.onBeforeCompile=(shader,renderer)=>{
  layers(shader,'asphalt_02','concrete_pavement_02','second?slabUV:streetUV','surfaceKind>1.5','(surfaceKind>.5&&surfaceKind<2.5)?1.-smoothstep(42.,130.,length(vViewPosition)):0.','second?vec3(.934*bump.x+.357*bump.y,0.,-.357*bump.x+.934*bump.y):vec3(bump.x,0.,bump.y)')
  land.call(paving,shader,renderer)
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
    if(surfaceKind>5.5){
      vec3 micro=texture2D(kerbNormal,stoneUV).xyz*2.-1.;
      vec3 packedStone=texture2D(kerbArm,stoneUV).rgb;
      if(packedStone.r>.01&&micro.z>.1){
        vec3 delta=stoneSide?vec3(-stoneN.z*micro.x,micro.y,stoneN.x*micro.x):vec3(micro.x,0.,micro.y);
        normal=normalize(normal+mat3(viewMatrix)*delta*.64);
        roughnessFactor=clamp(packedStone.g-wet*.21,.33,1.);
        diffuseColor.rgb*=.48+.52*packedStone.r;
      }
    }
    if(surfaceKind>.5&&surfaceKind<2.5)roughnessFactor=mix(roughnessFactor,.17,puddle*.84);
    if(surfaceKind>2.5&&surfaceKind<3.5)roughnessFactor=.18;
    #include <lights_physical_fragment>
  `)
  Object.assign(shader.uniforms,{grass,asphalt,tile,concrete,kerbNormal,kerbArm})
  shader.fragmentShader='uniform sampler2D grass,asphalt,tile,concrete,kerbNormal,kerbArm;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 streetUV=worldXZ/4.5;
   vec2 slabUV=vec2(dot(worldXZ,vec2(.934,-.357)),dot(worldXZ,vec2(.357,.934)))/3.2;
   vec3 stoneN=normalize(vNormal*mat3(viewMatrix));
   bool stoneSide=abs(stoneN.y)<.64;
   vec2 stoneUV=blockUV.x>.01?blockUV:vec2(.45,.22)+.065*sin(worldXZ*5.);
   vec3 texel=vec3(.5);
   if(surfaceKind>5.5){
     texel=texture2D(concrete,stoneUV).rgb;
     if(surfaceKind>6.5)texel=mix(texel,texture2D(asphalt,streetUV).rgb,.57);
     float dirt=noise2d(worldXZ*8.)*.23+noise2d(worldXZ*32.)*.19;
     float soiling=stoneSide&&blockUV.x>.01?1.-smoothstep(.187,.23,blockUV.y):.12;
     diffuseColor.rgb*=(1.-wet*.28)*(.99-dirt*.28-soiling*(.31+dirt));
   }
   if(surfaceKind>3.5&&surfaceKind<4.5)texel=texture2D(grass,worldXZ/5.).rgb;
   else if(surfaceKind>1.5&&surfaceKind<2.5)texel=texture2D(tile,slabUV).rgb;
   else if(surfaceKind>.5&&surfaceKind<1.5)texel=texture2D(asphalt,streetUV).rgb;
   if(dot(texel,texel)>.001){
     float contrast=surfaceKind>5.5?2.45:surfaceKind>.5&&surfaceKind<2.5?2.15:1.55;
     float avg=surfaceKind<1.5&&surfaceKind>.5?.34:surfaceKind>5.5?.52:.5;
     diffuseColor.rgb*=clamp(1.+(texel-avg)*contrast,.19,1.68);
     if(surfaceKind>1.5&&surfaceKind<2.5){
       float variation=noise2d(worldXZ*.25)+.38*noise2d(worldXZ*2.);
       diffuseColor.rgb*=.83+.21*variation;
     }
   }
  `)
 }
}
