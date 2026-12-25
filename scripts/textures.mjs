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
