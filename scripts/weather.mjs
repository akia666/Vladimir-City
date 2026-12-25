import path from 'node:path'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('validation',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})

 if(!process.env.APP_URL){
  const root=path.resolve('dist')
  await page.context().route('**/*',route=>{
   const url=new URL(route.request().url())
   const file=path.resolve(root,url.pathname==='/'?'index.html':url.pathname.slice(1))
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort()
   return route.fulfill({path:file})
  })
 }
 await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place=centre')
 await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
 for(const [weather,season,quality] of [['storm','autumn',2],['snow','winter',3],['fog','spring',0],['clear','summer',1]]){
  await page.keyboard.press('Escape')
  await page.selectOption('#quality',{index:quality})
  await page.selectOption('#weather',weather)
  await page.selectOption('#season',season)
  await page.locator('#volume').fill(quality?'25':'0')
  await page.click('.closeMenu')
  await page.waitForTimeout(3600)
  const m=await page.evaluate(()=>window.metrics())
  console.log(weather,m.fps,m.errors,m.geometries,m.textures)
  assert.equal(m.errors,0)
  await page.screenshot({path:'validation/'+weather+'.jpg',quality:94})
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
