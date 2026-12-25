import fs from 'node:fs'
import {PNG} from 'pngjs'
import {execFileSync} from 'node:child_process'
fs.mkdirSync('cache/dem',{recursive:true})
const out=Buffer.alloc(2048*2048*2)
for(let j=0;j<8;j++)for(let i=0;i<8;i++){
 const tile='12/'+(2504+i)+'/'+(1269+j)+'.png'
 const file='cache/dem/'+tile.replaceAll('/','-')
 if(!fs.existsSync(file))execFileSync('curl',['--retry','3','-fsSL','https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+tile,'-o',file])
 const {data,width,height}=PNG.sync.read(fs.readFileSync(file))
 if(width!==256||height!==256)throw Error(tile)
 for(let k=0;k<65536;k++){
  const h=data[k*4]*256+data[k*4+1]+data[k*4+2]/256-32768
  if(h<0||h>500)throw Error(tile+' invalid elevation '+h)
  out.writeInt16LE(Math.round(h*10),2*((j*256+(k>>8))*2048+i*256+k%256))
 }
 console.log(tile)
}
fs.writeFileSync('public/dem.bin',out)
