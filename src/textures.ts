import {leaves,blades} from './foliage'
import {trunk} from './geometry'
import * as T from 'three'
import {facades,paving} from './batch'

export function loadTextures(){
 const loader=new T.TextureLoader()
 function texture(id:string){
  const map=loader.load(import.meta.env.BASE_URL+'textures/'+id+'.jpg')
  map.wrapS=map.wrapT=T.RepeatWrapping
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
 const walls=facades.onBeforeCompile
 facades.onBeforeCompile=(shader,renderer)=>{
  walls.call(facades,shader,renderer)
  Object.assign(shader.uniforms,{brick,plaster,concrete})
  shader.fragmentShader='uniform sampler2D brick,plaster,concrete;\n'+shader.fragmentShader.replace('if (bay.x >= 0.0) {',`
    vec2 coords=abs(faceN.y)>.65?wp.xz:wallUV;
    vec3 surface=texture2D(plaster,coords/2.6).rgb;
    if(abs(finishID-2.)<.1)surface=texture2D(brick,coords/2.).rgb;
    if(abs(finishID-3.)<.1||kind>47.5)surface=texture2D(concrete,coords/3.).rgb;
    if(dot(surface,surface)>.001){
      float grainStrength=finishID==2.?1.45:.95;
      diffuseColor.rgb*=clamp(1.+grainStrength*(surface-dot(surface,vec3(.333))*.65-.18),.48,1.48);
      diffuseColor.rgb*=clamp(1.+(surface.g-.53)*.78,.65,1.4);
    }
    if (bay.x >= 0.0) {`)
 }
 const land=paving.onBeforeCompile
 paving.onBeforeCompile=(shader,renderer)=>{
  land.call(paving,shader,renderer)
  Object.assign(shader.uniforms,{grass,asphalt,tile})
  shader.fragmentShader='uniform sampler2D grass,asphalt,tile;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 texel=vec3(.5);
   if(surfaceKind>3.5)texel=texture2D(grass,worldXZ/5.).rgb;
   else if(surfaceKind>1.5&&surfaceKind<2.5)texel=texture2D(tile,worldXZ/3.).rgb;
   else if(surfaceKind>.5&&surfaceKind<1.5)texel=texture2D(asphalt,worldXZ/3.5).rgb;
   if(dot(texel,texel)>.001)diffuseColor.rgb*=clamp(1.+(texel-.5)*1.6,.38,1.6);
  `)
 }
}
