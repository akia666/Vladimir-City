import path from 'node:path'
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
fs.mkdirSync('validation',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const prefix=process.env.CAPTURE_PREFIX||''
 await page.addInitScript(()=>localStorage.setItem('quality','2'))
 const url=process.env.APP_URL||'http://127.0.0.1:5198/'

 if(!process.env.APP_URL){
  const root=path.resolve('dist')
  await page.context().route('**/*',route=>{
   const url=new URL(route.request().url())
   const file=path.resolve(root,url.pathname==='/'?'index.html':url.pathname.slice(1))
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort()
   return route.fulfill({path:file})
  })
 }
 async function load(query){
  await page.goto(url+'?'+query)
  await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:55000})
  await page.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('_diff_4k.jpg')).length>=2,null,{timeout:50000})
  await page.keyboard.press('h')
  await page.waitForTimeout(1400)
 }
 async function shot(name){
  const m=await page.evaluate(()=>window.metrics())
  console.log(name,m.fps,m.x,m.y,m.z,m.triangles,m.errors,errors.slice(0,1))
  assert.equal(m.errors,0)
  await page.screenshot({path:'validation/'+prefix+name+'.jpg',quality:94})
 }
 async function turn(dx,dy){
  await page.mouse.move(600,180);await page.mouse.down()
  await page.mouse.move(600+dx,180+dy,{steps:10})
  await page.mouse.up();await page.waitForTimeout(550)
 }
 await load('place=centre&hour=14')
 await turn(0,225)
 await shot('paving')
 await page.keyboard.down('a')
 await page.waitForFunction(()=>window.metrics().z<302.7,null,{timeout:7000})
 await page.keyboard.up('a')
 await turn(218,65)
 await shot('curb')
 await load('place=stop&hour=16')
 await turn(0,166)
 await shot('stopPaving')
 await load('hour=12')
 await turn(45,180)
 await shot('gatePaving')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
