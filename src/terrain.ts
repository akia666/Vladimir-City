import {X,Z} from './projection'
let samples:Int16Array
export async function initTerrain(){
 const response=await fetch((import.meta.env?.BASE_URL??'/')+'dem.bin')
 samples=new Int16Array(await response.arrayBuffer())
 if(samples.length!==2048**2)throw Error('Повреждены данные высот')
}
const clamp=(x:number)=>Math.max(0,Math.min(2046.99999,x))
const rows=new Map<number,number>()
function sample(x:number,z:number){
 let v=rows.get(z)
 if(v===undefined){
  v=clamp((1-Math.asinh(Math.tan((56.13-z/Z)*Math.PI/180))/Math.PI)*524288-1269*256-.5)
  rows.set(z,v)
 }
 const u=clamp((40.398+x/X+180)/360*1048576-2504*256-.5)
 const i=Math.floor(v)*2048+Math.floor(u),a=u%1,b=v%1
 const elevation=((samples[i]*(1-a)+samples[i+1]*a)*(1-b)+(samples[i+2048]*(1-a)+samples[i+2049]*a)*b)/10
 // DEM pixels cover both the overpass and the road in the ravine.
 // Restore the lower grade along the two mapped carriageways.
 if(Math.abs(x+352)<110&&Math.abs(z+263)<60){
  const along=Math.abs((x+352)*.982-(z+263)*.189)
  const across=Math.abs((x+352)*.189+(z+263)*.982)
  const ramp=(t:number)=>Math.max(0,Math.min(1,t))
  return elevation-6.65*ramp((95-along)/63)*ramp((22-across)/10)
 }
 return elevation
}
export function height(x:number,z:number){
 const i=Math.floor(x/8)*8,j=Math.floor(z/8)*8,a=(x-i)/8,b=(z-j)/8
 return sample(i,j)*(1-Math.max(a,b))+sample(i+8,j+8)*Math.min(a,b)+(a>b?sample(i+8,j)*(a-b):sample(i,j+8)*(b-a))
}

