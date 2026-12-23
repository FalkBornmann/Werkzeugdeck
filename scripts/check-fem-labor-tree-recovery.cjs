/* Local Chromium regression: model tree, persistent measurements and explicit recovery. */
const {chromium}=require(process.env.WERKZEUGDECK_PLAYWRIGHT||'playwright');
const {createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../dist'),key='werkzeugdeck/fem-labor-2d/recovery-v1';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
(async()=>{
  if(/msedge|microsoft[\\/]edge/i.test(process.env.EIS_BROWSER||''))throw Error('Use standalone Chromium; Edge is excluded.');
  const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1'),relative=decodeURIComponent(u.pathname).replace(/^\//,'')+(u.pathname.endsWith('/')?'index.html':'');const file=path.resolve(dist,relative);assert.ok(file.startsWith(dist+path.sep));res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));}catch{res.writeHead(404);res.end();}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await chromium.launch({headless:true,...(process.env.EIS_BROWSER?{executablePath:process.env.EIS_BROWSER}:{})});
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/feldlabor/`);
    const $=s=>page.locator(s),tree=k=>$(`#model-tree [data-tree-key="${k}"]`),stage=()=>page.locator('body').getAttribute('data-work-stage'),chooseStage=async name=>{await $(`[data-stage="${name}"]`).click();assert.equal(await stage(),name);},
      open=async selector=>{const d=$(selector);if(await d.getAttribute('open')===null)await d.locator(':scope > summary').click();},
      branch=name=>open(`#model-tree [data-tree-branch="${name}"]`),snapshot=()=>page.evaluate(k=>localStorage.getItem(k),key),selected=async id=>assert.equal(await $(`#region-list [data-id="${id}"]`).getAttribute('aria-pressed'),'true');
    assert.equal(await snapshot(),null);await $('#example').selectOption('parallel-plates');await $('#load-example').click();assert.equal(await stage(),'geometry');assert.equal(await $('#region-list button').count(),3);
    await tree('region-electrode').click();await selected('electrode');assert.equal(Number(await $('#body-potential').inputValue()),100);
    await chooseStage('boundary');await branch('materials');await tree('material-domain').click();assert.equal(await stage(),'geometry');await selected('domain');
    await branch('boundary');await tree('whole-electrode').click();assert.equal(await stage(),'boundary');await selected('electrode');assert.match(await $('#selection-count').innerText(),/Gesamter Leiter/);assert.equal(await $('#apply-bc').isDisabled(),true);
    await tree('boundary-domain-0').click();await selected('domain');assert.match(await $('#selection-count').innerText(),/4 Kanten/);assert.equal(await stage(),'boundary');await open('details:has(#group-name)');await $('#group-name').fill('Außenrand');await $('#save-group').click();
    await $('#clear-selection').click();await branch('boundary');const group=$('#model-tree [data-tree-key^="group-"]').filter({hasText:'Außenrand'});await group.click();assert.match(await $('#selection-count').innerText(),/4 Kanten/);assert.ok(await $('#group-select').inputValue());
    console.log('Tree selects geometry, material, whole conductor and named ordinary boundary group.');
    const title='Lokaler Wiederherstellungstest';await $('#project-title').fill(title);await $('#project-title').press('Tab');assert.equal(JSON.parse(await snapshot()).project.title,title);
    await $('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled,null,{timeout:180000});assert.equal(await stage(),'results');assert.ok((await $('#results').innerText()).length>25);
    await $('[data-measure-new]').click();await $('[data-measure-name]').fill('Spaltmitte');await $('[data-measure-ax]').fill('50');await $('[data-measure-ay]').fill('40');await $('[data-measure-apply]').click();
    const raw=await snapshot(),stored=JSON.parse(raw);assert.equal(stored.project.measurements.length,1);assert.equal(stored.project.measurements[0].name,'Spaltmitte');assert.equal('result' in stored.project,false);
    await page.reload();await $('#project-recovery button').first().waitFor({state:'visible'});assert.notEqual(await $('#project-title').inputValue(),title);assert.match(await $('#project-recovery').innerText(),/Wiederherstellungstest/);assert.equal(await snapshot(),raw);assert.equal(await $('#results').innerText(),'');
    // Starting a contour must prevent restore until the user explicitly cancels it.
    await chooseStage('geometry');await $('[data-tool="polygon"]').click();await $('#scene').scrollIntoViewIfNeeded();
    for(const [x,y] of [[340,260],[440,275],[410,335]]){const pos=await $('#scene').evaluate((svg,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y};},[x,y]);await page.mouse.click(pos.x,pos.y);}
    assert.equal(await $('#finish-polygon').isDisabled(),false);await $('#project-recovery button').first().click();assert.match(await $('#status').innerText(),/Kontur.*(?:schlie|verwerfen|Escape)/i);assert.equal(await $('#finish-polygon').isDisabled(),false);assert.equal(await snapshot(),raw);
    await $('#scene').press('Escape');await $('#project-recovery button').first().click();assert.equal(await $('#project-title').inputValue(),title);assert.equal(await $('#region-list button').count(),3);assert.equal(await stage(),'geometry');assert.equal(await $('#results').innerText(),'');assert.match(await $('#project-recovery').innerText(),/lokal gesichert/);
    await chooseStage('results');assert.match(await $('[data-measure-select]').innerText(),/Spaltmitte/);assert.match(await $('[data-measure-result-status]').innerText(),/Modell berechnen|Messpunkt oder Schnittlinie/);
    await chooseStage('boundary');await branch('boundary');assert.ok(await $('#model-tree [data-tree-key^="group-"]').filter({hasText:'Außenrand'}).isVisible());
    console.log('Reload leaves active model untouched; draft blocks restore; explicit restore recovers title, geometry, group and measurement without old result fields.');
    await page.setViewportSize({width:390,height:844});for(const name of ['geometry','boundary','mesh','results']){await chooseStage(name);await $('#scene').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`Mobile overflow in ${name}`);}
    await $('#project-recovery').getByRole('button',{name:'Lokale Sicherung löschen'}).click();assert.equal(await snapshot(),null);await page.reload();assert.equal(await $('#project-recovery button').first().isVisible(),false);assert.equal(await snapshot(),null);
    assert.deepEqual(errors,[]);console.log('PASS: tree, recovery and measurement model metadata, discard, 390 px overflow.');
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
