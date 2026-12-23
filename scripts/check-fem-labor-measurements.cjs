/* Local browser regression: persistent profiles/probes, vector/raster exports,
 * physical coordinates and units, project round-trip, small viewport. */
const {chromium}=require(process.env.WERKZEUGDECK_PLAYWRIGHT||'playwright');
const {createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
(async()=>{
  if(/msedge|microsoft[\\/]edge/i.test(process.env.EIS_BROWSER||''))throw Error('Use standalone Chromium, not Edge.');
  const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1'),relative=decodeURIComponent(u.pathname).replace(/^\//,'')+(u.pathname.endsWith('/')?'index.html':''),file=path.resolve(dist,relative);assert.ok(file.startsWith(dist+path.sep));res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.writeHead(404);res.end();}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.EIS_BROWSER?{executablePath:process.env.EIS_BROWSER}:{})});const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/feldlabor/`);
    const $=s=>page.locator(s),m=name=>$(`[data-measure-${name}]`),scene=$('#scene');
    const solve=async()=>{await $('#run').click();await page.waitForFunction(()=>document.body.dataset.workStage==='results'&&!document.querySelector('#run').disabled&&document.querySelector('#results').textContent.trim().length>0,null,{timeout:60000});await m('apply').waitFor({state:'visible'});};
    const change=async(name,value)=>{await m(name).fill(String(value));};
    const download=async(button)=>{const wait=page.waitForEvent('download');await button.click();const d=await wait;return {name:d.suggestedFilename(),buffer:await fs.readFile(await d.path())};};
    await $('#example').selectOption('plate');await $('#load-example').click();await solve();
    await m('kind').selectOption('line');await change('name','Schnitt Mitte');await change('ax',10);await change('ay',30);await change('bx',90);await change('by',30);await change('samples',9);await m('apply').click();
    await m('chart').locator('svg').waitFor({state:'visible'});assert.match(await m('chart').textContent(),/Schnitt Mitte/);assert.match(await m('chart').textContent(),/Potential \(V\)/);assert.equal(await scene.locator('.measurement-overlay [data-measurement-id]').count(),1);
    const csv=await download(m('csv'));assert.match(csv.name,/\.csv$/);const csvText=csv.buffer.toString('utf8');assert.match(csvText,/Abstand_m/);assert.match(csvText,/Potential \[V\]/);assert.ok(csvText.split('\n').slice(5).some(l=>Math.abs(Number(l.split(';')[4])-50)<1e-6));
    // Test the shared export menu using the actual registered profile item.
    const object=$('[data-export-object]'),profile=await object.locator('option').evaluateAll(options=>options.find(o=>/schnitt|profil/i.test(o.textContent))?.value);assert.ok(profile,'missing profile export item');
    await object.selectOption(profile);await $('[data-export-format]').selectOption('svg');const svg=await download($('[data-export-save]'));const svgText=svg.buffer.toString('utf8');assert.match(svg.name,/\.svg$/);assert.match(svgText,/data-profile-line/);assert.match(svgText,/Schnitt Mitte/);assert.doesNotMatch(svgText,/<image\b|NaN/);
    await $('[data-export-format]').selectOption('png');const png=await download($('[data-export-save]'));assert.match(png.name,/\.png$/);assert.equal(png.buffer.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(png.buffer.length>1000);
    const units=$('.project-units');if(await units.getAttribute('open')===null)await units.locator(':scope > summary').click();await $('#unit-length').selectOption('cm');await $('#unit-potential').selectOption('kV');
    assert.ok(Math.abs(Number(await m('ax').inputValue())-1)<1e-10);assert.ok(Math.abs(Number(await m('bx').inputValue())-9)<1e-10);assert.match(await m('chart').textContent(),/Potential \(kV\)/);assert.match(await m('chart').textContent(),/Abstand A → B \(cm\)/);
    // Capture a new point at the previous line endpoint without changing the model.
    await m('new').click();await m('kind').selectOption('point');await change('name','Probe A');await m('capture="a"').click();
    await scene.scrollIntoViewIfNeeded();const coords=await scene.locator('.measurement-overlay circle').first().evaluate(circle=>{const p=new DOMPoint(circle.cx.baseVal.value,circle.cy.baseVal.value).matrixTransform(circle.getScreenCTM());return {x:p.x,y:p.y};});await page.mouse.click(coords.x,coords.y);
    assert.ok(Math.abs(Number(await m('ax').inputValue())-1)<.05);assert.ok(Math.abs(Number(await m('ay').inputValue())-3)<.05);await m('apply').click();assert.equal(await scene.locator('.measurement-overlay [data-measurement-id]').count(),2);assert.match(await m('table').textContent(),/Probe A/);assert.equal(await m('chart').locator('svg').count(),0);assert.equal(await $('[data-export-save]').isDisabled(),true);
    const saved=await download($('#save-project'));const model=JSON.parse(saved.buffer.toString('utf8'));assert.equal(model.measurements.length,2);const cut=model.measurements.find(r=>r.kind==='line');assert.deepEqual(cut.a,[.01,.03]);assert.deepEqual(cut.b,[.09,.03]);
    await $('#open-project').setInputFiles({name:'measurement-project.json',mimeType:'application/json',buffer:saved.buffer});await page.waitForFunction(()=>document.body.dataset.workStage==='geometry');await solve();await m('select').selectOption(cut.id);assert.match(await m('chart').textContent(),/Schnitt Mitte/);assert.equal(await scene.locator('.measurement-overlay [data-measurement-id]').count(),2);
    await page.setViewportSize({width:390,height:844});await m('chart').scrollIntoViewIfNeeded();const dimensions=await page.evaluate(()=>({body:document.documentElement.scrollWidth,viewport:innerWidth,chart:document.querySelector('[data-measure-chart] svg').getBoundingClientRect().width,container:document.querySelector('[data-measure-chart]').clientWidth}));assert.ok(dimensions.body<=dimensions.viewport+2,JSON.stringify(dimensions));assert.ok(dimensions.chart<=dimensions.container+2&&dimensions.chart>200,JSON.stringify(dimensions));
    assert.deepEqual(errors,[]);console.log('PASS: point capture, section values, SI round trip, SVG/PNG/CSV downloads, measurement overlay, responsive profile chart, no JS errors.');
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
