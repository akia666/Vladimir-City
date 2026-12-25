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
 for(const [name,x,z] of [['kontinent',-431,-1369],['magnit',1679,-2153],['pyaterochka',-2668,-975],['dubrova',-3672,2794]]){
  await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place='+name)
  await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
  await page.waitForTimeout(650)
  const m=await page.evaluate(()=>window.metrics())
  console.log(name,m.x,m.z,m.errors)
  await page.screenshot({path:'validation/'+name+'.jpg',quality:94})
  assert.ok(Math.hypot(m.x-x,m.z-z)<2)
  assert.equal(m.errors,0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
