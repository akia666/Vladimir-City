import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
fs.mkdirSync('public/textures',{recursive:true})
for(const id of ['asphalt_02','brick_wall_02','concrete_wall_004','grass_path_3','grey_plaster','bark_brown_01','brick_pavement_03']){
 const file='public/textures/'+id+'.jpg'
 if(fs.existsSync(file))continue
 const url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'+id+'/'+id+'_diff_1k.jpg'
 execFileSync('curl',['--retry','3','-fsSL',url,'-o',file+'.part'])
 fs.renameSync(file+'.part',file)
}

for(const id of ['grass_medium_01','jacaranda_tree']){
 for(const channel of ['diff','alpha']){
  const name=id+(id==='jacaranda_tree'?'_leaves':'')+'_'+channel
  const file='public/textures/'+name+'.jpg'
  if(fs.existsSync(file))continue
  const url='https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/'+id+'/'+name+'_1k.jpg'
  execFileSync('curl',['--retry','3','-fsSL',url,'-o',file+'.part'])
  fs.renameSync(file+'.part',file)
 }
}

function download(name,url){
 const file='public/textures/'+name
 if(fs.existsSync(file))return
 execFileSync('curl',['--retry','3','-fsSL','https://dl.polyhaven.org/file/ph-assets/'+url,'-o',file+'.part'])
 fs.renameSync(file+'.part',file)
}
for(const id of ['asphalt_02','brick_pavement_03','brick_wall_02','concrete_wall_004']){
 for(const map of ['arm','nor_gl']){
  const name=id+'_'+map
  download(name+'.jpg','Textures/jpg/1k/'+id+'/'+name+'_1k.jpg')
 }
}
download('sky.hdr','HDRIs/hdr/1k/overcast_soil_puresky_1k.hdr')

async function material(id,kind,size){
 const name=id+'_'+kind+'_'+size+'.jpg'
 const file='public/textures/'+name
 if(fs.existsSync(file))return
 const url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/'+size+'/'+id+'/'+name
 for(let attempt=0;;attempt++){
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(60000)})
   if(!response.ok)throw Error(name+' '+response.status)
   const image=Buffer.from(await response.arrayBuffer())
   if(image.readUInt16BE()!==0xffd8||image.readUInt16BE(image.length-2)!==0xffd9)throw Error('Invalid JPEG '+name)
   fs.writeFileSync(file+'.part',image)
   fs.renameSync(file+'.part',file)
   console.log(name,image.length)
   return
  }catch(error){
   if(attempt===3)throw error
   await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)))
  }
 }
}
for(const id of ['asphalt_02','concrete_pavement_02','concrete_wall_004','brick_wall_02','grey_plaster']){
 const sizes=['2k']
 if(id==='concrete_pavement_02')sizes.push('1k')
 for(const size of sizes)await Promise.all((id==='grey_plaster'?['diff']:['diff','nor_gl','arm']).map(channel=>material(id,channel,size)))
 if(id==='asphalt_02'||id==='concrete_pavement_02')await material(id,'diff','4k')
}
