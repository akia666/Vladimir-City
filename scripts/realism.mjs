import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
fs.mkdirSync('validation',{recursive:true})
const app=process.env.APP_URL||'http://127.0.0.1:5198/'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.addInitScript(()=>localStorage.setItem('quality','2'))
 if(!process.env.APP_URL){
  const root=path.resolve('dist')
  await page.context().route('**/*',route=>{
   const url=new URL(route.request().url())
   const file=path.resolve(root,url.pathname==='/'?'index.html':url.pathname.slice(1))
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort()
   return route.fulfill({path:file})
  })
 }
 await page.goto(app+'?place=centre')
 await page.waitForFunction(()=>window.metrics?.().ready&&window.metrics().loaded===window.metrics().total,null,{timeout:45000})
 await page.waitForTimeout(1700)
 await page.keyboard.press('h')
 for(const [name,time] of [['noon',13],['dusk',18.35],['midnight',23]]){
  await page.evaluate(time=>{
   const clock=document.querySelector('#clock')
   clock.value=time;clock.dispatchEvent(new Event('input'))
  },time)
  const data=await page.evaluate(()=>new Promise(resolve=>{
   const frames=[]
   let start=0,prev=0
   function frame(t){
    if(!start)start=t
    else frames.push(t-prev)
    prev=t
    if(t-start<3000)return requestAnimationFrame(frame)
    frames.sort((a,b)=>a-b)
    const {textures,geometries,errors}=window.metrics()
    resolve({fps:Math.round(frames.length*1000/(t-start)),p99:frames[Math.floor(frames.length*.99)],textures,geometries,errors})
   }
   requestAnimationFrame(frame)
  }))
  console.log(name,data)
  assert.equal(data.errors,0)
  await page.screenshot({path:'validation/'+name+'.jpg',quality:94})
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
