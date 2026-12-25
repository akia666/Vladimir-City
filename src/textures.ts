import {leaves,blades} from './foliage'
import {trunk} from './geometry'
import * as T from 'three'
import {facades,paving} from './batch'

export function loadTextures(){
 const maps=new Map<string,T.Texture>()
 const loader=new T.TextureLoader()
 function texture(id:string){
  if(maps.has(id))return {value:maps.get(id)!}
  const map=loader.load(import.meta.env.BASE_URL+'textures/'+id+'.jpg')
  map.wrapS=map.wrapT=T.RepeatWrapping
  maps.set(id,map)
  map.anisotropy=4
  return {value:map}
 }
 trunk.map=texture('bark_brown_01').value
 trunk.map.repeat.y=3
 for(const [mat,id] of [[leaves,'jacaranda_tree_leaves'],[blades,'grass_medium_01']] as const){
  mat.map=texture(id+'_diff').value
  mat.map.colorSpace=T.SRGBColorSpace
  mat.alphaMap=texture(id+'_alpha').value
 }
 const tile=texture('brick_pavement_03')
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
  layers(shader,'asphalt_02','brick_pavement_03','worldXZ/(second?3.:3.5)','surfaceKind>1.5','(surfaceKind>.5&&surfaceKind<2.5)?1.-smoothstep(42.,130.,length(vViewPosition)):0.','vec3(bump.x,0.,bump.y)')
  land.call(paving,shader,renderer)
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
    if(surfaceKind>.5&&surfaceKind<2.5)roughnessFactor=mix(roughnessFactor,.17,puddle*.84);
    if(surfaceKind>2.5&&surfaceKind<3.5)roughnessFactor=.18;
    #include <lights_physical_fragment>
  `)
  Object.assign(shader.uniforms,{grass,asphalt,tile})
  shader.fragmentShader='uniform sampler2D grass,asphalt,tile;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 texel=vec3(.5);
   if(surfaceKind>3.5&&surfaceKind<4.5)texel=texture2D(grass,worldXZ/5.).rgb;
   else if(surfaceKind>1.5&&surfaceKind<2.5)texel=texture2D(tile,worldXZ/3.).rgb;
   else if(surfaceKind>.5&&surfaceKind<1.5)texel=texture2D(asphalt,worldXZ/3.5).rgb;
   if(dot(texel,texel)>.001)diffuseColor.rgb*=clamp(1.+(texel-.5)*1.6,.38,1.6);
  `)
 }
}
