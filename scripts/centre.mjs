import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('validation',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const shot=async name=>{
  await page.waitForTimeout(1200)
  const m=await page.evaluate(()=>window.metrics())
  console.log(name,m.x,m.z,m.fps,m.calls,m.triangles,m.errors)
  assert.equal(m.errors,0)
  await page.screenshot({path:'validation/'+name+'.jpg',quality:94})
  return m
 }
 for(const name of ['evening','centre']){
  await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place='+name)
  await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:35000})
  const m=await shot(name)
  assert.ok(m.x>50&&m.x<200)
 }
 await page.keyboard.press('KeyB')
 await page.keyboard.down('w')
 const a=await shot('cycling')
 assert.equal(a.mode,'bike')
 await page.keyboard.down('r')
 const b=await shot('wheelie')
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
