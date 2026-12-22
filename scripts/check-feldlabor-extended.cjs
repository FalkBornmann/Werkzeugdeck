/* Offline Chromium checks: serve the checked dist through request interception, without network access. */
const {chromium}=require(process.env.WERKZEUGDECK_PLAYWRIGHT||'playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='https://werkzeugdeck.test',out=path.join(root,'Archiv/Feldlabor-Erweiterung');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.png':'image/png','.webm':'video/webm'};
(async()=>{
 if(/msedge|microsoft[\\/]edge/i.test(process.env.EIS_BROWSER||''))throw Error('Use standalone Chromium; Edge is excluded.');
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({headless:true,...(process.env.EIS_BROWSER?{executablePath:process.env.EIS_BROWSER}:{})});
 try{
 const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}}),external=[],errors=[];
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin){external.push(u.href);return route.abort();}
  const relative=decodeURIComponent(u.pathname).replace(/^\//,'')+(u.pathname.endsWith('/')?'index.html':'');
  const file=path.resolve(root,'dist',relative);assert.ok(file.startsWith(path.resolve(root,'dist')+path.sep));
  try{await route.fulfill({status:200,contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch(e){if(e.code!=='ENOENT')throw e;await route.fulfill({status:404,body:'Not found'});}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const catalog=JSON.parse(await fs.readFile(path.join(root,'tools.json'),'utf8')),{themes}=await import(require('node:url').pathToFileURL(path.join(root,'scripts/design.mjs')).href);
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:1000});
  for(const tool of catalog.tools.filter(t=>t.status==='available')){
   await page.goto(origin+'/tools/'+tool.id+'/');await page.locator('.tool-context .wd-icon').waitFor();
   const actual=await page.evaluate(()=>{const e=document.querySelector('.tool-context .wd-icon'),r=e.getBoundingClientRect();return {loaded:Array.from(document.styleSheets).some(s=>s.href?.endsWith('/tool-theme.css')&&s.cssRules.length>0),color:getComputedStyle(document.querySelector('header')).backgroundColor,w:r.width,h:r.height,fill:getComputedStyle(e).fill,overflow:document.documentElement.scrollWidth>innerWidth+1};});
   const dark=themes[tool.domains[0]].dark,expected='rgb('+[1,3,5].map(i=>parseInt(dark.slice(i,i+2),16)).join(', ')+')';
   assert.equal(actual.loaded,true,tool.id);assert.equal(actual.color,expected,tool.id);assert.equal(actual.fill,'none');assert.ok(actual.w>=20&&actual.w<=24&&actual.h>=20&&actual.h<=24,tool.id);assert.equal(actual.overflow,false,tool.id);
   console.log(tool.id+' '+width+': loaded style, color, icon and width passed');
  }
 }
 await page.setViewportSize({width:1440,height:1000});await page.goto(origin+'/tools/feldlabor/');
 const stage=async id=>{await page.locator(`[data-stage="${id}"]`).click();assert.equal(await page.locator(`[data-stage="${id}"]`).getAttribute('aria-pressed'),'true');};
 const example=async id=>{await page.locator('#example').selectOption(id);await page.locator('#load-example').click();assert.equal(await page.locator('[data-stage="geometry"]').getAttribute('aria-pressed'),'true');};
 const solve=async()=>{await stage('mesh');await page.locator('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled,null,{timeout:180000});assert.match(await page.locator('#status').innerText(),/Berechnung abgeschlossen|Verfeinerung beendet/);assert.equal(await page.locator('[data-stage="results"]').getAttribute('aria-pressed'),'true');};
 const download=async(selector,name)=>{const wait=page.waitForEvent('download');await page.locator(selector).click();const d=await wait;await d.saveAs(path.join(out,name));return fs.readFile(path.join(out,name));};
 await example('channel');await solve();assert.match(await page.locator('#results').innerText(),/2 mm\/s/);
 await page.getByText('Einheiten der Eingabe und Darstellung',{exact:true}).click();await page.locator('#unit-velocity').selectOption('m/s');await page.locator('#unit-length').selectOption('m');
 assert.match(await page.locator('#results').innerText(),/0,002 m\/s/);await stage('boundary');await page.locator('#edge').selectOption('3');assert.equal(await page.locator('#bc-x').inputValue(),'0.002');assert.match(await page.locator('#edge-info').innerText(),/0,02.* m/);
 await page.locator('#bc-x').fill('2.5875');await page.locator('#apply-bc').click();await solve();assert.match(await page.locator('#results').innerText(),/2\.300/);assert.match(await page.locator('#display option:checked').innerText(),/m\/s/);
 await example('electrodes');await stage('geometry');await page.locator('#region-list button').filter({hasText:'Elektrode'}).click();await stage('boundary');assert.equal(await page.locator('#body-editor').isVisible(),true);await page.locator('#body-potential').fill('1200');await page.locator('#apply-body').click();await solve();assert.match(await page.locator('#results').innerText(),/1\.200/);
 await example('obstacle');await stage('mesh');await page.locator('#mesh').click();await page.locator('#status').filter({hasText:'Netz geprüft:'}).waitFor();const minAngle=(await page.locator('#status').innerText()).match(/kleinster Winkel ([\d,.]+)°/);assert.ok(minAngle&&Number(minAngle[1].replace(',','.'))>=8,'mesh angle below acceptance threshold');
 await example('channel');await stage('mesh');await page.locator('#flow-analysis').selectOption('transient');await page.locator('#flow-duration').fill('0.08');await page.locator('#flow-ramp').fill('0.04');await page.locator('#apply-flow').click();await solve();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:844});await page.locator('#scene').scrollIntoViewIfNeeded();await page.locator('#time-first').click();await page.locator('#time-position').press('ArrowRight');assert.equal(await page.locator('#time-position').getAttribute('aria-valuetext'),'t = 0,01 s');assert.match(await page.locator('#scene').textContent(),/t = 0,01 s/);
  const dock=await page.locator('.timeline-dock').boundingBox();assert.ok(dock.y>=0&&dock.y+dock.height<=845);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.locator('#time-last').click();await page.screenshot({path:path.join(out,'timeline-'+width+'.png')});
 }
 await page.setViewportSize({width:1440,height:1000});await page.locator('#time-first').click();await page.locator('#time-play').click();await page.waitForFunction(()=>document.querySelector('#time-position').value==='8');
 await page.locator('[data-export-format]').selectOption('svg');const svg=String(await download('[data-export-save]','feldlabor.svg'));assert.match(svg,/t = 0,08 s/);assert.match(svg,/\|v\| \(mm\/s\)/);assert.doesNotMatch(svg,/<image|NaN|Infinity/);assert.equal(await page.evaluate(s=>new DOMParser().parseFromString(s,'image/svg+xml').querySelectorAll('parsererror').length,svg),0);
 await page.locator('[data-export-format]').selectOption('png');const png=await download('[data-export-save]','feldlabor.png');assert.equal(png.readUInt32BE(0),0x89504e47);assert.equal(png.readUInt32BE(16),1440);assert.equal(png.readUInt32BE(20),900);
 const csv=String(await download('#export-series','zeitreihe.csv'));assert.match(csv,/0.08/);assert.doesNotMatch(csv,/NaN|Infinity/);
 await page.locator('[data-export-format]').selectOption('video');await page.locator('[data-video-duration] select').selectOption('5');
 const video=await download('[data-export-save]','feldlabor.webm');assert.equal(video.readUInt32BE(0),0x1a45dfa3);assert.equal(await page.locator('#time-position').inputValue(),'8');assert.equal(await page.locator('#run').isEnabled(),true);
 // Independently decode and play the downloaded file in an HTML media element.
 await page.route(origin+'/verified-video.webm',r=>r.fulfill({status:200,contentType:'video/webm',body:video}));
 const media=await context.newPage();await media.route(origin+'/video-check',r=>r.fulfill({contentType:'text/html',body:'<video controls autoplay muted src="/verified-video.webm"></video>'}));await media.route(origin+'/verified-video.webm',r=>r.fulfill({status:200,contentType:'video/webm',body:video}));await media.goto(origin+'/video-check');await media.waitForFunction(()=>{const v=document.querySelector('video');return v.readyState>=2&&v.currentTime>0.1;});await media.waitForFunction(()=>document.querySelector('video').ended,{timeout:12000});const info=await media.locator('video').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,error:v.error?.message,time:v.currentTime,duration:v.duration}));assert.equal(info.width,1280);assert.equal(info.height,720);assert.equal(info.error,undefined);console.log("Video playback:",JSON.stringify(info));assert.ok(info.time>4&&info.time<7);assert.ok(info.duration===Infinity||(info.duration>4&&info.duration<7));await media.close();
 await page.locator('#time-first').click();await page.locator('[data-export-save]').click();await page.locator('[data-export-cancel]').click();await page.locator('[data-export-message]').filter({hasText:'abgebrochen'}).waitFor();assert.equal(await page.locator('#time-position').inputValue(),'0');assert.equal(await page.locator('#run').isEnabled(),true);
 await page.evaluate(()=>{window.originalCapture=HTMLCanvasElement.prototype.captureStream;HTMLCanvasElement.prototype.captureStream=()=>{throw Error('Test: Aufnahme nicht verfügbar');};});await page.locator('[data-export-save]').click();await page.locator('[data-export-message]').filter({hasText:'Test: Aufnahme nicht verfügbar'}).waitFor();assert.equal(await page.locator('#run').isEnabled(),true);assert.equal(await page.locator('#time-position').inputValue(),'0');await page.evaluate(()=>{HTMLCanvasElement.prototype.captureStream=window.originalCapture;});
 await stage('mesh');await page.locator('#flow-duration').fill('0.1');assert.equal(await page.locator('.timeline-dock').isVisible(),false);assert.equal(await page.locator('#export-series').isEnabled(),false);
 const fallback=await context.newPage();await fallback.addInitScript(()=>{Object.defineProperty(globalThis,'MediaRecorder',{value:undefined});});await fallback.goto(origin+'/tools/feldlabor/');await fallback.locator('[data-stage="results"]').click();assert.match(await fallback.locator('[data-export-format]').innerText(),/Browser nicht unterstützt/);console.log("Fallback:",await fallback.locator('[data-export-format] option[value="video"]').evaluate(e=>e.outerHTML));assert.equal(await fallback.locator('[data-export-format] option[value="video"]').evaluate(e=>e.disabled),true);await fallback.close();assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS: Re 2300, SI display changes, electrode editor, quality mesh, responsive timeline, PNG/SVG/CSV, video decode/playback, cancellation and invalidation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
