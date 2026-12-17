import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const url=process.argv[2] ?? 'http://127.0.0.1:4173/';
await mkdir('glass-shots',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
let failed=false;
try{
 for(const [name,options] of [
   ['desktop',{viewport:{width:1440,height:900},deviceScaleFactor:1}],
   ['phone',{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}]
 ]){
  const context=await browser.newContext(options);
  const page=await context.newPage();
  page.on('console',m=>{if(m.text().includes('liquid-glass')||m.type()==='error')console.log(name,m.text().slice(0,1000))});
  page.on('pageerror',e=>console.log(name,'page error',e.message));
  try{
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const plate=page.locator('.forest-plate');
   await plate.waitFor();
   await plate.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>['webgl','canvas','frost'].includes(document.querySelector('.forest-plate')?.dataset.renderer),{},{timeout:25000});
   await page.waitForFunction(()=>document.querySelector('.forest-plate')?.dataset.renderer!=='canvas'||Number(document.querySelector('.forest-canvas-lens')?.dataset.x)>0);
   await page.waitForTimeout(500);
   const state=await page.evaluate(()=>{const g=window.LiquidGlass?.instances[0],c=document.querySelector('.forest-canvas-lens');return{renderer:document.querySelector('.forest-plate').dataset.renderer,look:g?.look??'crystal',fallback:g?.fallback??false,canvas:!!(g?.canvas||c),tile:g?.tile??{x:Number(c?.dataset.x),y:Number(c?.dataset.y)},reason:g?.audit({filter:false,fontVariantCaps:false})??'Canvas2D optical fallback'}});
   console.log(name,JSON.stringify(state));
   await plate.screenshot({path:'glass-shots/'+name+'-crystal.png'});
   assert.ok(['webgl','canvas'].includes(state.renderer),'Refraction unavailable: CSS frost only');
   assert.equal(state.fallback,false,'Optics unexpectedly fell back to CSS');
   assert.equal(state.canvas,true,'WebGL canvas missing');
   assert.equal(state.look,'crystal');
   const box=await plate.boundingBox();
   const [x,y]=[box.x+box.width*.75,box.y+box.height*.34];
   if(name==='desktop'){
    await page.mouse.move(x,y);
    await page.waitForTimeout(550);
    const tile=await page.evaluate(()=>window.LiquidGlass?.instances[0]?.tile??{x:Number(document.querySelector('.forest-canvas-lens')?.dataset.x),y:Number(document.querySelector('.forest-canvas-lens')?.dataset.y)});
    assert.ok(Math.abs(tile.x-state.tile.x)>10,'Lens did not follow pointer');
   } else {
    const session=await context.newCDPSession(page);
    const start={x:box.x+state.tile.x,y:box.y+state.tile.y};
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
    await page.waitForTimeout(100);
    for(let i=1;i<=8;i++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+(x-start.x)*i/8,y:start.y+(y-start.y)*i/8}]});await page.waitForTimeout(25);}
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(550);
    const tile=await page.evaluate(()=>window.LiquidGlass?.instances[0]?.tile??{x:Number(document.querySelector('.forest-canvas-lens')?.dataset.x),y:Number(document.querySelector('.forest-canvas-lens')?.dataset.y)});
    assert.ok(Math.abs(tile.x-state.tile.x)>10,'Lens did not follow touch drag');
   }
   await plate.screenshot({path:'glass-shots/'+name+'-moved.png'});
   await page.getByRole('button',{name:'Prism',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.forest-looks button:last-child')?.getAttribute('aria-pressed')==='true'&&['webgl','canvas'].includes(document.querySelector('.forest-plate')?.dataset.renderer));
   await page.waitForTimeout(350);
   await plate.screenshot({path:'glass-shots/'+name+'-prism.png'});
   console.log(name,'optical canvas, lens motion and prism switching passed');
  }catch(e){failed=true;console.error(name,e);await page.screenshot({path:'glass-shots/'+name+'-failure.png'}).catch(()=>{});}
  finally{await context.close();}
 }
}finally{await browser.close();}
if(failed)process.exitCode=1;
