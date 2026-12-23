/* Browser regression for the geometry → boundary → mesh → results workflow. */
const {chromium}=require(process.env.WERKZEUGDECK_PLAYWRIGHT||'playwright');
const {createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist'),out=path.join(root,'Archiv/FEM-Labor-Workflow');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
(async()=>{
  if(/msedge|microsoft[\\/]edge/i.test(process.env.EIS_BROWSER||''))throw Error('Use standalone Chromium; Edge is excluded.');
  await fs.mkdir(out,{recursive:true});
  const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1'),relative=decodeURIComponent(u.pathname).replace(/^\//,'')+(u.pathname.endsWith('/')?'index.html':'');const file=path.resolve(dist,relative);assert.ok(file.startsWith(dist+path.sep));res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.writeHead(404);res.end();}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.EIS_BROWSER?{executablePath:process.env.EIS_BROWSER}:{})});
    const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true}),errors=[];
    page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/feldlabor/`);
    const $=s=>page.locator(s),stage=()=>page.locator('body').getAttribute('data-work-stage'),chooseStage=async name=>{await $(`[data-stage="${name}"]`).click();assert.equal(await stage(),name);assert.equal(await $(`[data-stage="${name}"]`).getAttribute('aria-pressed'),'true');await $('#scene').waitFor({state:'visible'});},load=async id=>{await $('#example').selectOption(id);await $('#load-example').click();assert.equal(await stage(),'geometry');},assertNumber=async(id,value)=>assert.ok(Math.abs(Number(await $(id).inputValue())-value)<1e-7,`${id} should be ${value}`),showDetails=async selector=>{const d=$(selector);if(await d.getAttribute('open')===null)await d.locator(':scope > summary').click();},selectRegion=async id=>{await $(`#region-list [data-id="${id}"]`).click();assert.equal(await $(`#region-list [data-id="${id}"]`).getAttribute('aria-pressed'),'true');};
    const clickLongestEdge=async id=>{
      await $('#scene').scrollIntoViewIfNeeded();
      const pos=await $(`#scene .edge-hit[data-region="${id}"]`).evaluateAll(lines=>{
        const length=l=>Math.hypot(l.x2.baseVal.value-l.x1.baseVal.value,l.y2.baseVal.value-l.y1.baseVal.value);
        const line=lines.sort((a,b)=>length(b)-length(a))[0],p=new DOMPoint((line.x1.baseVal.value+line.x2.baseVal.value)/2,(line.y1.baseVal.value+line.y2.baseVal.value)/2).matrixTransform(line.getScreenCTM());return {x:p.x,y:p.y};
      });
      await page.mouse.click(pos.x,pos.y);
    };
    const assertVisibility=async name=>{
      assert.equal(await $('#scene').isVisible(),true);assert.equal(await $('#run').isVisible(),true);assert.equal(await $('#mesh').isVisible(),true);assert.equal(await $('#check-model').isVisible(),true);assert.equal(await $('#status').isVisible(),true);
      assert.equal(await $('#geometry-properties').isVisible(),name==='geometry');assert.equal(await $('#shape-role').isVisible(),name==='geometry');assert.equal(await $('#boundary-controls').isVisible(),name==='boundary');assert.equal(await $('#mesh-controls').isVisible(),name==='mesh');assert.equal(await $('#show-mesh').isVisible(),['mesh','results'].includes(name));assert.equal(await $('#display').isVisible(),name==='results');assert.equal(await $('#export-anchor').isVisible(),['mesh','results'].includes(name));assert.equal(await $('.results-panel').isVisible(),name==='results');
    };
    await load('parallel-plates');assert.match(await $('#example-context').innerText(),/8 mm|12,5 kV\/m/);assert.equal(await $('[data-stage]').count(),4);await assertVisibility('geometry');
    await $('#shape-kind').selectOption('circle');assert.equal(await $('#shape-height-label').isVisible(),false);assert.equal(await $('#shape-radius-label').isVisible(),false);await $('#shape-kind').selectOption('rounded');assert.equal(await $('#shape-height-label').isVisible(),true);assert.equal(await $('#shape-radius-label').isVisible(),true);await $('#shape-kind').selectOption('rectangle');
    await selectRegion('electrode');await showDetails('.geometry-transform');await assertNumber('#transform-x',43);await assertNumber('#transform-width',3);await assertNumber('#body-potential',100);
    await $('#transform-x').fill('42');assert.match(await $('#draft-status').innerText(),/Nicht übernommen/);assert.equal(await $('#draft-discard').isVisible(),true);assert.equal(await $('#run').isDisabled(),true);
    await $('[data-stage="boundary"]').click();assert.equal(await stage(),'geometry');assert.match(await $('#status').innerText(),/übernehmen|verwerfen/i);
    await $('#region-list [data-id="ground"]').click();assert.equal(await $('#region-list [data-id="electrode"]').getAttribute('aria-pressed'),'true');await assertNumber('#transform-x',42);
    await $('#draft-discard').click();assert.equal(await $('#draft-discard').isVisible(),false);await assertNumber('#transform-x',43);assert.equal(await $('#run').isDisabled(),false);
    await $('#transform-x').fill('42');await $('#transform-width').fill('3.5');await $('#apply-transform').click();assert.match(await $('#status').innerText(),/Position und Maße übernommen/);await assertNumber('#transform-x',42);await assertNumber('#transform-width',3.5);await assertNumber('#transform-height',30);await assertNumber('#body-potential',100);assert.equal(await $('#region-list [data-id="electrode"]').getAttribute('aria-pressed'),'true');
    console.log('Geometry: draft locks, explicit discard, applied affine transformation and unchanged potential passed.');
    await chooseStage('boundary');await assertVisibility('boundary');await selectRegion('domain');await clickLongestEdge('electrode');assert.match(await $('#selection-count').innerText(),/Gesamter Leiter/);assert.equal(await $('#body-editor').isVisible(),true);assert.equal(await $('#apply-bc').isDisabled(),true);await assertNumber('#body-potential',100);
    await selectRegion('domain');await showDetails('details:has(#edge-list)');const edge0=$('#edge-list [data-ref="domain:0"]'),edge1=$('#edge-list [data-ref="domain:1"]');await edge0.click();assert.equal(await edge0.isChecked(),true);await $('#bc-type').selectOption('value');await $('#bc-value').fill('33');assert.match(await $('#draft-status').innerText(),/Nicht übernommen/);await edge1.click();assert.equal(await edge0.isChecked(),true);assert.equal(await edge1.isChecked(),false);await assertNumber('#bc-value',33);await $('[data-stage="mesh"]').click();assert.equal(await stage(),'boundary');assert.equal(await $('#run').isDisabled(),true);await $('#draft-discard').click();assert.equal(await $('#bc-type').inputValue(),'insulated');assert.equal(await edge0.isChecked(),true);await $('#clear-selection').click();
    console.log('Boundary: whole-body conductor editing, selected-edge draft lock and restored boundary passed.');
    await $('#mesh').click();await page.waitForFunction(()=>!document.querySelector('#mesh').disabled,null,{timeout:180000});assert.match(await $('#status').innerText(),/Netz geprüft/);assert.equal(await stage(),'mesh');await assertVisibility('mesh');assert.equal(await $('#show-mesh').isChecked(),true);
    await $('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled,null,{timeout:180000});assert.match(await $('#status').innerText(),/Berechnung abgeschlossen|Verfeinerung beendet/);assert.equal(await stage(),'results');await assertVisibility('results');assert.ok((await $('#results').innerText()).length>25);assert.equal(await $('#study-panel').isVisible(),true);
    console.log('Mesh/results: automatic stage transition, scoped visibility, adaptive results passed.');
    await page.setViewportSize({width:390,height:844});for(const name of ['geometry','boundary','mesh','results']){await chooseStage(name);await assertVisibility(name);await $('#scene').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`Mobile overflow in ${name}`);await page.screenshot({path:path.join(out,'workflow-'+name+'-390.png')});}
    await page.setViewportSize({width:1440,height:1000});await chooseStage('geometry');await $('#mode').selectOption('flow');assert.equal(await $('#shape-role option[value="electrode"]').evaluate(o=>o.disabled&&o.hidden),true);assert.equal(await $('#shape-role option[value="ground"]').evaluate(o=>o.disabled&&o.hidden),true);assert.equal(await $('#shape-role option[value="material"]').evaluate(o=>o.disabled&&o.hidden),true);await $('#mode').selectOption('heat');assert.equal(await $('#shape-role option[value="material"]').evaluate(o=>o.disabled&&o.hidden),false);assert.equal(await $('#shape-role option[value="electrode"]').evaluate(o=>o.disabled&&o.hidden),true);await $('#new-project').click();assert.equal(await $('#region-list button').count(),1);assert.equal(await stage(),'geometry');await assertVisibility('geometry');
    // Keep an unfinished drawing intact until the user explicitly discards it.
    const draftPoints=$('#scene circle[r="4"][fill="#c54f1d"]');
    const beginPolygon=async()=>{
      await chooseStage('geometry');await $('[data-tool="polygon"]').click();
      await $('#scene').scrollIntoViewIfNeeded();
      for(const [x,y] of [[340,260],[440,275],[410,335]]){
        const pos=await $('#scene').evaluate((svg,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);
        await page.mouse.click(pos.x,pos.y);
      }
      assert.equal(await draftPoints.count(),3);assert.equal(await $('#finish-polygon').isDisabled(),false);
    };
    const assertPolygonBlocked=async(title,count,mode)=>{
      assert.match(await $('#status').innerText(),/Kontur.*(?:schlie|verwerfen|Escape)/i);
      assert.equal(await $('#project-title').inputValue(),title);assert.equal(await $('#region-list button').count(),count);assert.equal(await $('#mode').inputValue(),mode);
      assert.equal(await draftPoints.count(),3);assert.equal(await $('[data-tool="polygon"]').getAttribute('aria-pressed'),'true');
    };
    const assertDrawingReset=async()=>{
      assert.equal(await draftPoints.count(),0);assert.equal(await $('#finish-polygon').isDisabled(),true);assert.equal(await $('[data-tool="select"]').getAttribute('aria-pressed'),'true');assert.equal(await $('#run').isDisabled(),false);
    };
    await load('parallel-plates');const originalTitle=await $('#project-title').inputValue(),originalCount=await $('#region-list button').count();
    await beginPolygon();
    await $('[data-stage="boundary"]').click();assert.equal(await stage(),'geometry');await assertPolygonBlocked(originalTitle,originalCount,'electrostatic');
    await $('#mode').selectOption('heat');await assertPolygonBlocked(originalTitle,originalCount,'electrostatic');
    await $('#undo').click();await assertPolygonBlocked(originalTitle,originalCount,'electrostatic');
    await $('#example').selectOption('channel-re100');await $('#load-example').click();await assertPolygonBlocked(originalTitle,originalCount,'electrostatic');
    await $('#new-project').click();await assertPolygonBlocked(originalTitle,originalCount,'electrostatic');
    await $('#scene').press('Escape');assert.equal(await draftPoints.count(),0);await load('channel-re100');assert.equal(await $('#mode').inputValue(),'flow');assert.match(await $('#project-title').inputValue(),/Re\s*=\s*100/);assert.match(await $('#example-context').innerText(),/Re\s*=\s*100/);await assertDrawingReset();
    await $('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled,null,{timeout:180000});assert.match(await $('#status').innerText(),/Berechnung abgeschlossen|Verfeinerung beendet/);assert.equal(await stage(),'results');
    await load('heat-plate');assert.equal(await $('#mode').inputValue(),'heat');await load('obstacle-re20');assert.equal(await $('#mode').inputValue(),'flow');assert.match(await $('#project-title').inputValue(),/Re\s*=\s*20/);assert.match(await $('#example-context').innerText(),/Re\s*=\s*20/);assert.equal(await $('#region-list button').count(),2);
    const flowTitle=await $('#project-title').inputValue();await beginPolygon();await $('#new-project').click();await assertPolygonBlocked(flowTitle,2,'flow');await $('#scene').press('Escape');await $('#new-project').click();assert.notEqual(await $('#project-title').inputValue(),flowTitle);assert.equal(await $('#mode').inputValue(),'flow');assert.equal(await $('#region-list button').count(),1);assert.equal(await stage(),'geometry');await assertDrawingReset();
    assert.deepEqual(errors,[]);console.log('PASS: workflow stages, draft locks and discard, contour transform, conductor assignment, form filtering, mesh and solution, export visibility, 390px mobile layout, unfinished polygons and CFD presets.');
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
