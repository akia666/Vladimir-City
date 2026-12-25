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
 await page.goto((process.env.APP_URL||'http://127.0.0.1:5198/')+'?place=kontinent')
 await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
 await page.keyboard.press('h')
 await page.keyboard.down('Shift')
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.metrics().x> -421.8,null,{timeout:8500}).catch(()=>{})
 await page.keyboard.up('w')
 await page.waitForTimeout(300)
 const m=await page.evaluate(()=>window.metrics())
 console.log('office',m.x,m.z,m.y,m.errors,errors)
 await page.screenshot({path:'validation/office.jpg',quality:94})
 assert.ok(m.x> -422&&m.x< -420)
 await page.keyboard.down('s')
 await page.waitForFunction(()=>window.metrics().x< -425,null,{timeout:6000})
 await page.keyboard.up('s')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
