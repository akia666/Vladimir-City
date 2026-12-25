import * as T from 'three'
import {water} from './batch'

export class RiverReflection {
 private mirror=new T.PerspectiveCamera()
 private buffer=new T.WebGLRenderTarget(768,432)
 private viewport=new T.Vector2()

 update(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,dt:number){
  water.elapsed.value+=dt
  water.reflection.value=null
  water.strength.value=0
  const p=camera.position
  const distance=Math.hypot(p.x-692,p.z-780)
  if(distance>500||p.y<95.6)return
  renderer.getDrawingBufferSize(this.viewport)
  water.viewport.value.copy(this.viewport)
  const mirror=this.mirror
  mirror.copy(camera,false)
  mirror.position.y=2*95.65-p.y
  mirror.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ')
  // Render the visible structures and trees without the terrain or river surface.
  mirror.layers.set(1)
  const shadow=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(this.buffer)
  renderer.render(scene,mirror)
  renderer.setRenderTarget(null)
  renderer.shadowMap.autoUpdate=shadow
  water.reflection.value=this.buffer.texture
  water.strength.value=1-T.MathUtils.smoothstep(distance,340,500)
 }
}
