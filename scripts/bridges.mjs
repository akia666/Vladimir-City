import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 page.on('pageerror',console.error)
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))})
 for(const name of ['klyazma','white','deck']){
  await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place='+name)
  await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:25000})
  await page.waitForTimeout(1200)
  const metrics=await page.evaluate(()=>window.metrics())
  console.log(name,metrics.x,metrics.y,metrics.z,metrics.fps,metrics.errors)
  assert.equal(metrics.errors,0)
  assert.ok(Math.abs(metrics.x-({klyazma:782,white:-297,deck:727.65})[name])<1)
  await page.screenshot({path:'validation/'+name+'.jpg',quality:92})
 }
}finally{await browser.close()}

