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
 await page.addInitScript(()=>localStorage.setItem('quality','2'))
 await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place=stop&hour=15')
 await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
 await page.keyboard.press('h')
 const shot=async name=>{
  const m=await page.evaluate(()=>window.metrics())
  console.log(name,m.traffic,m.fps,m.calls,m.errors,errors)
  await page.screenshot({path:'validation/'+name+'.jpg',quality:94})
  assert.equal(m.errors,0)
  return m.traffic.bus
 }
 await page.waitForTimeout(1000)
 const a=await shot('stop')
 assert.ok(a?.open>.92&&a.speed===0)
 await page.waitForFunction(()=>window.metrics().traffic.bus?.speed>1,null,{timeout:13000})
 const b=await shot('departure')
 assert.ok(b.open<.02)
 await page.waitForTimeout(1550)
 const c=await shot('passing')
 assert.ok(Math.hypot(a.x-c.x,a.z-c.z)>1)
 await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place=stop&hour=21&weather=rain')
 await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
 await page.keyboard.press('h')
 await page.waitForTimeout(2800)
 const night=await shot('nightBus')
 assert.ok(night?.open>.92)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
