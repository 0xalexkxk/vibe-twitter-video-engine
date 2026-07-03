import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import puppeteer from 'puppeteer-core';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url=process.argv[2]||'https://vibe-ui-v2.vercel.app/vibecaps/17';
const b=await puppeteer.launch({executablePath:CHROME,headless:'new',userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'cb-')),args:['--no-sandbox','--window-size=2048,1073']});
const p=await b.newPage(); await p.setViewport({width:2048,height:1073,deviceScaleFactor:1});
await p.goto(url,{waitUntil:'networkidle2',timeout:60000}).catch(()=>{});
await p.evaluate(async()=>{const s=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<40;i++){if([...document.querySelectorAll('canvas')].some(c=>c.width>300))break;await s(500);}await s(2500);});
const shot = await p.screenshot({clip:{x:0,y:0,width:2048,height:1073}});
fs.writeFileSync('/Users/alex/Desktop/kek/v17.png', shot);
// sample the chart container bg via computed style + a few canvas pixels through a 2d readback is not possible on lib canvas;
// instead report the chart container computed background.
const info = await p.evaluate(()=>{
  const canv=[...document.querySelectorAll('canvas')].filter(c=>c.getBoundingClientRect().width>300).sort((a,b)=>b.getBoundingClientRect().width-a.getBoundingClientRect().width)[0];
  if(!canv) return {err:'no canvas'};
  let el=canv, bgs=[];
  for(let i=0;i<6 && el;i++){ const cs=getComputedStyle(el); bgs.push(cs.backgroundColor); el=el.parentElement; }
  const r=canv.getBoundingClientRect();
  return {box:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}, bgs};
});
console.log(JSON.stringify(info,null,2));
await b.close();
