/* Local browser regression for the adaptive mesh and the thermal Robin helper. */
const {chromium}=require(process.env.WERKZEUGDECK_PLAYWRIGHT||'playwright');
const {createServer}=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist'),out=path.join(root,'Archiv/FEM-Labor-Adaptiv');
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
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/tools/feldlabor/`);
    assert.match(await page.locator('h1').innerText(),/FEM-Labor 2D/);
    const stage=async id=>{await page.locator(`[data-stage="${id}"]`).click();assert.equal(await page.locator(`[data-stage="${id}"]`).getAttribute('aria-pressed'),'true');};
    const load=async id=>{await page.locator('#example').selectOption(id);await page.locator('#load-example').click();assert.equal(await page.locator('[data-stage="geometry"]').getAttribute('aria-pressed'),'true');};
    const solve=async()=>{await stage('mesh');await page.locator('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled,null,{timeout:180000});assert.equal(await page.locator('[data-stage="results"]').getAttribute('aria-pressed'),'true');};
    const download=async(selector,name)=>{const wait=page.waitForEvent('download');await page.locator(selector).click();const d=await wait;await d.saveAs(path.join(out,name));return fs.readFile(path.join(out,name));};
    await load('rounded-electrodes');await solve();
    assert.equal(await page.locator('#study-panel').isVisible(),true);assert.ok(await page.locator('#study-step option').count()>=2);
    const before=await page.locator('#study-step').inputValue();assert.notEqual(before,'0');
    await page.locator('#study-step').selectOption('0');await page.locator('#display').selectOption('indicator');
    const svg=String(await (async()=>{await page.locator('[data-export-format]').selectOption('svg');return download('[data-export-save]','adaptive.svg');})());
    assert.doesNotMatch(svg,/<image|NaN|Infinity/);assert.match(svg,/[Ii]ndikator/);
    await page.locator('[data-export-format]').selectOption('png');const png=await download('[data-export-save]','adaptive.png');assert.equal(png.readUInt32BE(0),0x89504e47);
    const csv=String(await download('#export-study','adaptive.csv'));assert.ok(csv.split(/\r?\n/).length>=4);assert.doesNotMatch(csv,/NaN|Infinity/);
    await page.locator('#study-step').selectOption(before);
    for(const width of [1440,390]){await page.setViewportSize({width,height:844});await page.locator('#scene').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await page.screenshot({path:path.join(out,'adaptive-'+width+'.png')});}
    await page.setViewportSize({width:1440,height:1000});await load('convection');await stage('boundary');await page.locator('#edge').selectOption('1');await page.locator('#bc-type').selectOption('convection');
    await page.locator('#convection-estimator > summary').click();await page.locator('#convection-height').fill('0.5');await page.locator('#convection-surface').fill('60');await page.locator('#convection-ambient').fill('20');await page.locator('#convection-confirm').check();await page.locator('#convection-calculate').click();assert.match(await page.locator('#convection-h').innerText(),/4,99/);
    await page.locator('#convection-apply').click();const h=Number(await page.locator('#bc-value').inputValue());assert.ok(Math.abs(h-4.995)<.01);assert.equal(await page.locator('#bc-ambient').inputValue(),'20');await page.locator('#apply-bc').click();await solve();assert.match(await page.locator('#status').innerText(),/Berechnung abgeschlossen/);assert.ok((await page.locator('#results').innerText()).length>40);
    for(const width of [1440,390]){await page.setViewportSize({width,height:844});await stage('boundary');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await page.screenshot({path:path.join(out,'heat-'+width+'.png')});}
    assert.deepEqual(errors,[]);console.log('PASS: rounded electrode preset, adaptive history, indicator, PNG/SVG/CSV, convection helper, solver transfer, and desktop/mobile overflow.');
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
