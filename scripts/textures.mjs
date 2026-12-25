import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
fs.mkdirSync('public/textures',{recursive:true})
for(const id of ['asphalt_02','brick_wall_02','concrete_wall_004','grass_path_3','grey_plaster']){
 const file='public/textures/'+id+'.jpg'
 if(fs.existsSync(file))continue
 const url='https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'+id+'/'+id+'_diff_1k.jpg'
 execFileSync('curl',['--retry','3','-fsSL',url,'-o',file+'.part'])
 fs.renameSync(file+'.part',file)
}
