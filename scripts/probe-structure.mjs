// Deep-probe the top regions (strip + star button + price + arrows + up/down)
// to learn their real backgrounds, boxes, and icon structure.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import puppeteer from 'puppeteer-core';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url=process.argv[2]||'https://vibe-ui-v2.vercel.app/vibecaps/154';
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'ps-')),args:['--no-sandbox','--window-size=2048,1073']});
const p=await b.newPage(); await p.setViewport({width:2048,height:1073,deviceScaleFactor:1});
await p.goto(url,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
await new Promise(r=>setTimeout(r,4000));
const out = await p.evaluate(()=>{
  const bg = (el) => { let e=el,chain=[]; for(let i=0;i<5&&e;i++){const c=getComputedStyle(e);chain.push(c.backgroundColor);e=e.parentElement;} return chain; };
  const rect = (el)=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};
  const res = {};

  // 1. Token strip: find the marquee track + the strip container + first button (star)
  let track=null;
  for(const el of document.querySelectorAll('div,ul,section')){const r=el.getBoundingClientRect();if(r.top<58||r.top>110)continue;if(el.scrollWidth>el.clientWidth+50){if(!track||el.scrollWidth>track.scrollWidth)track=el;}}
  if(track){ res.track={rect:rect(track),bgChain:bg(track), parentRect: rect(track.parentElement)}; }
  // star/sparkle button: the element left of the strip (x<140, y60-110)
  res.stripLeft=[];
  for(const el of document.querySelectorAll('button,div,svg')){const r=el.getBoundingClientRect();if(r.top>58&&r.bottom<112&&r.left<150&&r.width>20&&r.width<80){res.stripLeft.push({tag:el.tagName,rect:rect(el),bg:getComputedStyle(el).backgroundColor,cls:(el.className||'').toString().slice(0,40)});}}

  // 2. Price element + arrows/caret
  let priceEl=null;
  for(const el of document.querySelectorAll('span,div,p')){const t=(el.textContent||'').trim();if(/^\$?0[.,]19\d/.test(t)&&el.children.length===0){const r=el.getBoundingClientRect();if(r.top<200&&r.left<700){priceEl=el;break;}}}
  if(priceEl){
    res.price={rect:rect(priceEl),color:getComputedStyle(priceEl).color,bgChain:bg(priceEl),text:priceEl.textContent.trim()};
    // siblings of the price's parent (look for caret/arrow svg/icon)
    const par=priceEl.parentElement;
    res.priceSiblings=[...par.children].map(c=>({tag:c.tagName,text:(c.textContent||'').trim().slice(0,12),rect:rect(c),html:c.outerHTML.slice(0,120)}));
  }

  // 3. Up / Down buttons (icons)
  res.upDown=[];
  for(const el of document.querySelectorAll('button')){const t=(el.textContent||'').trim();if(/^(Up|Down)$/i.test(t)){res.upDown.push({text:t,rect:rect(el),bg:getComputedStyle(el).backgroundColor,html:el.innerHTML.slice(0,200)});}}
  return res;
});
console.log(JSON.stringify(out,null,2).slice(0,4000));
await b.close();
