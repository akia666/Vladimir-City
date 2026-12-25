import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import os from 'node:os'
fs.mkdirSync('validation',{recursive:true})
const report={cpu:os.cpus()[0].model,ramGiB:os.totalmem()/2**30,tests:{}}
const cmd=(exe,...args)=>execFileSync(exe,args,{encoding:'utf8',windowsHide:true}).trim()
function vram(){
 try{return Number(cmd('nvidia-smi','--query-gpu=memory.used','--format=csv,noheader,nounits'))}catch{return null}
}
report.systemVRAMbeforeMiB=vram()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-webgl','--disable-background-timer-throttling']})
try{
const page=await browser.newPage({viewport:{width:1920,height:1080}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log(String(e))})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,600))}})
await page.goto(process.env.APP_URL||'http://127.0.0.1:5173/')
await page.waitForFunction(()=>window.metrics?.().ready,null,{timeout:60000})
report.chrome=browser.version()
report.gpu=await page.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
const session=await browser.newBrowserCDPSession()
const metrics=()=>page.evaluate(()=>window.metrics())
async function memory(){
 const ids=(await session.send('SystemInfo.getProcessInfo')).processInfo.map(p=>p.id)
 const systemVRAMMiB=vram()
 let windows={}
 if(process.platform==='win32'){
 const ps='$ids=@('+ids.join(',')+');$ws=(Get-Process -Id $ids -ErrorAction SilentlyContinue|Measure-Object WorkingSet64 -Sum).Sum;$gpu=Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory -ErrorAction SilentlyContinue|Where-Object {($_.Name -match "^pid_(\\d+)_") -and ($ids -contains [int]$Matches[1])};@{workingSetMiB=$ws/1MB;dedicatedMiB=if($gpu){($gpu|Measure-Object DedicatedUsage -Sum).Sum/1MB}else{$null}}|ConvertTo-Json'
 try{windows=JSON.parse(cmd('powershell.exe','-NoProfile','-Command',ps))}catch{}
 }
 return {systemVRAMMiB,...windows}
}
async function bench(name,duration){
 const stats=await page.evaluate(duration=>new Promise(resolve=>{
  let start,last,values=[]
  function tick(t){
   start??=t
   if(last)values.push(t-last)
   last=t
   if(t-start<duration)return requestAnimationFrame(tick)
   values.sort((a,b)=>a-b)
   resolve({elapsed:t-start,frames:values.length,meanFPS:values.length*1000/(t-start),p99ms:values[Math.floor(values.length*.99)],maxms:values.at(-1),over16:values.filter(t=>t>1000/60).length})
  }
  requestAnimationFrame(tick)
 }),duration)
 report.tests[name]={...stats,...await metrics(),...await memory()}
 console.log(name,JSON.stringify(report.tests[name]))
}
async function shot(name){
 await page.waitForFunction(()=>window.metrics().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
 await page.waitForTimeout(1000)
 await page.screenshot({path:'validation/'+name+'.jpg',quality:92,timeout:60000})
 assert.equal((await metrics()).errors,0)
}
const press=k=>page.keyboard.press(k)
async function place(s){
 await press('KeyM');await page.fill('#search',s);await press('Enter')
}
await shot('gate')
if(process.argv.includes('structures')){
 await place('Мост через Клязьму');await shot('bridge')
 await press('KeyF');await place('Мост через Клязьму');await shot('aerial')
 await press('KeyF');await place('Лестница у Георгиевской');await shot('stairs')
 await place('Суздальский проспект');await shot('residential')
 assert.deepEqual(errors,[])
}else if(!process.argv.includes('quick')){
 await bench('gate',5000)
 await press('KeyM');await page.waitForTimeout(300);await page.screenshot({path:'validation/map.jpg'})
 await page.fill('#search','Суздальский проспект');await page.locator('#results button').first().click();await shot('district')
 await bench('district',5000)
 await press('KeyB');assert.equal((await metrics()).mode,'bike');await shot('bike')
 await press('KeyB')
 await place('Успенский собор');await shot('dormition')
 await place('Дмитриевский собор');await shot('demetrius')
 await press('KeyF');await place('Соборная площадь');await shot('flight')
 await page.keyboard.down('Shift');await page.keyboard.down('d')
 await bench('stream',9000)
 await page.keyboard.up('d');await page.keyboard.up('Shift');await shot('moving')
 assert.ok(Math.abs((await metrics()).x-588)>256)
 await press('KeyF');await place('Большая Московская улица')
 await press('Escape');await page.locator('#clock').fill('23');await page.click('.closeMenu');await shot('night')
 await press('Escape');await page.locator('#clock').fill('12');await page.locator('#range').fill('900');await page.click('.closeMenu')
 await press('KeyF');await place('Соборная площадь');await shot('far');await bench('far',4000)
 assert.deepEqual(errors,[])
 fs.writeFileSync('validation/metrics.json',JSON.stringify(report,null,2))
}
}finally{await browser.close()}
