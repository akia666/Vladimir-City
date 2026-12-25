import * as T from 'three'

// Each vehicle gets an atlas row. Labels are fictional and independent of real traffic.
export function plateAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=2048
 const c=canvas.getContext('2d')!
 const letters='АВЕКМНОРСТУХ'
 for(let i=0;i<64;i++){
  c.save();c.translate(i%2*512,Math.floor(i/2)*64)
  c.fillStyle='#151b1f';c.fillRect(0,0,512,64)
  c.fillStyle='#ecece9';c.fillRect(80,2,352,60)
  c.fillStyle='#1a2024';c.font='bold 54px Arial'
  c.fillText(letters[i%12]+' '+(101+i*157%898)+' '+letters[(i+7)%12]+letters[(i*5)%12],88,51,252)
  c.fillRect(346,2,3,60);c.font='bold 39px Arial';c.fillText('33',367,38)
  c.font='bold 13px Arial';c.fillText('RUS',357,55)
  c.fillStyle='#2553a6';c.fillRect(391,48,29,4)
  c.fillStyle='#c83030';c.fillRect(391,52,29,4)
  c.restore()
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshBasicMaterial({map})
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   float row=min(63.,floor(instanceColor.r*64.));
   vMapUv=vec2((mod(row,2.)+.15+.7*uv.x)*.5,1.-(floor(row*.5)+.976-.952*uv.y)/32.);
  `).replace('#include <color_vertex>','#include <color_vertex>\n vColor.rgb=vec3(1.);')
 }
 return mat
}
