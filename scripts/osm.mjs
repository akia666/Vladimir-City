import {spawnSync} from "node:child_process"
import {mkdirSync,existsSync,renameSync} from "node:fs"
function run(cmd,...args){
  const child=spawnSync(cmd,args,{stdio:"inherit"})
  if(child.error)throw child.error
  if(child.status!==0)process.exit(child.status||1)
}
mkdirSync(".osm",{recursive:true})
const file=".osm/vladimir.osm.pbf"
if(!existsSync(file)){
  run("curl","-fLSs","--retry","2","https://download.openstreetmap.fr/extracts/russia/central_federal_district/vladimir_oblast-latest.osm.pbf","-o",file+".part")
  renameSync(file+".part",file)
}
run("uv","run","--no-project","--python","3.12","--with","osmium==4.4.0","--with","shapely==2.2.0","python","-X","utf8","scripts/osm.py",file,...process.argv.slice(2))
