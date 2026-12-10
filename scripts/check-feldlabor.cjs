/* Local Chromium regression check: models, imports, exports and responsive UI. */
const {chromium}=require(process.env.WERKZEUGDECK_PLAYWRIGHT||'playwright');
const {spawn}=require('node:child_process'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'Archiv/Feldlabor-Pruefung'),port=8899;
(async()=>{
  if(/msedge|microsoft[\\/]edge/i.test(process.env.EIS_BROWSER||''))throw new Error('Microsoft Edge ist in diesem Projekt ausgeschlossen. Eigenständiges Chromium verwenden.');
  await fs.mkdir(out,{recursive:true});
  let serverError='';const server=spawn(process.execPath,['scripts/serve-feldlabor.cjs'],{cwd:root,env:{...process.env,FELDLABOR_PORT:String(port)},windowsHide:true,stdio:['ignore','ignore','pipe']});server.stderr.on('data',data=>{serverError+=data;});server.on('error',error=>{serverError+=error.message;});let browser;
  try{
    let ready=false,lastError='';for(let i=0;i<40;i++){try{const r=await fetch(`http://127.0.0.1:${port}/tools/feldlabor/`);if(r.ok){ready=true;break;}}catch(error){lastError=String(error.cause||error);if(error.cause?.code==='EACCES')break;}await new Promise(r=>setTimeout(r,100));}assert.ok(ready,'Local server cannot be reached: '+(serverError||lastError));
    browser=await chromium.launch({headless:true,...(process.env.EIS_BROWSER?{executablePath:process.env.EIS_BROWSER}:{})});
    const page=await browser.newPage({viewport:{width:1500,height:1100},acceptDownloads:true}),errors=[],external=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(`http://127.0.0.1:${port}`)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url());});
    await page.goto(`http://127.0.0.1:${port}/tools/feldlabor/`);await page.locator('#region-list button').first().waitFor();
    const solve=async()=>{await page.locator('#run').click();await page.getByText('Berechnung abgeschlossen.',{exact:true}).waitFor();};
    const download=async(button,file)=>{const waiting=page.waitForEvent('download');await page.locator(button).click();const d=await waiting;await d.saveAs(path.join(out,file));return fs.readFile(path.join(out,file));};
    await solve();assert.match(await page.locator('#results').innerText(),/0 … 100 V/);
    await page.locator('#compare').click();await page.locator('#comparison').filter({hasText:'Netzvergleich:'}).waitFor();assert.equal(await page.locator('#refinement').inputValue(),'4');
    const projectBuffer=await download('#save-project','roundtrip.json'),saved=JSON.parse(projectBuffer);assert.equal(saved.mode,'electrostatic');
    await page.locator('#coefficient').fill('4');assert.equal(await page.locator('#results').innerText(),'');await page.locator('#apply-material').click();await solve();
    await page.locator('#mode').selectOption('heat');await solve();assert.match(await page.locator('#results').innerText(),/20 … 100 °C/);
    await page.locator('#example').selectOption('convection');await page.locator('#load-example').click();await solve();assert.match(await page.locator('#results').innerText(),/55,556 … 100 °C/);
    await page.locator('#add-shape').click();assert.equal(await page.locator('#region-list button').count(),2);await page.locator('#undo').click();assert.equal(await page.locator('#region-list button').count(),1);await page.locator('#redo').click();assert.equal(await page.locator('#region-list button').count(),2);await page.locator('#undo').click();
    await page.getByText('SVG / DXF übernehmen',{exact:true}).click();
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><g transform="translate(10 20)"><rect width="100" height="60"/><path d="M35 15 L65 15 Q70 30 65 45 L35 45 Z"/></g></svg>';
    await page.locator('#import-file').setInputFiles({name:'kontur.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});await page.locator('#import-preview:not([hidden])').waitFor();assert.match(await page.locator('#import-info').innerText(),/100 × 60 mm/);await page.locator('#accept-import').click();assert.equal(await page.locator('#region-list button').count(),2);
    await page.locator('#run').click();await page.locator('#status.error').filter({hasText:'keinen festen Randwert'}).waitFor();
    await page.locator('#mode').selectOption('electrostatic');
    for(const [edge,value] of [['1','0'],['3','100']]){await page.locator('#edge').selectOption(edge);await page.locator('#bc-type').selectOption('value');await page.locator('#bc-value').fill(value);await page.locator('#apply-bc').click();}await solve();
    await page.locator('#import-file').setInputFiles({name:'unsafe.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>window.__unsafe=1</script><rect width="100" height="60"/></svg>')});await page.locator('#status.error').filter({hasText:'script'}).waitFor();assert.equal(await page.evaluate(()=>window.__unsafe),undefined);assert.ok(await page.locator('#import-preview').isHidden());
    await page.locator('#open-project').setInputFiles({name:'roundtrip.json',mimeType:'application/json',buffer:projectBuffer});await solve();assert.equal(await page.locator('#mode').inputValue(),'electrostatic');
    await page.locator('#show-mesh').check();await page.locator('#show-vectors').uncheck();
    await page.locator('[data-export-format]').selectOption('svg');const exported=String(await download('[data-export-save]','feldlabor.svg'));assert.match(exported,/<polygon/);assert.match(exported,/φ \(V\)/);assert.doesNotMatch(exported,/<image|NaN|Infinity/);assert.equal(await page.evaluate(s=>new DOMParser().parseFromString(s,'image/svg+xml').querySelectorAll('parsererror').length,exported),0);
    await page.locator('[data-export-format]').selectOption('png');const png=await download('[data-export-save]','feldlabor.png');assert.equal(png.readUInt32BE(0),0x89504e47);assert.equal(png.readUInt32BE(16),1440);assert.equal(png.readUInt32BE(20),900);
    const csv=String(await download('#export-csv','feldlabor.csv'));assert.match(csv,/Potential_V/);assert.match(csv,/E_x_V_m/);assert.doesNotMatch(csv,/NaN|Infinity/);
    for(const width of [1500,390]){await page.setViewportSize({width,height:1000});await page.locator('#scene').scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflows horizontally');await page.screenshot({path:path.join(out,`feldlabor-${width}.png`)});const b=await page.locator('#scene').boundingBox();await page.locator('#scene').click({position:{x:b.width*.5,y:b.height*.5}});assert.match(await page.locator('#probe').innerText(),/φ \(V\) = 50/);}
    await page.setViewportSize({width:1500,height:1100});
    await page.locator('#example').selectOption('tension');await page.locator('#load-example').click();await solve();assert.match(await page.locator('#results').innerText(),/1 MPa/);assert.equal(await page.locator('#coefficient').inputValue(),'70');assert.ok(await page.locator('#deformation-options').isVisible());
    await page.locator('#assumption').selectOption('plane-strain');await solve();assert.match(await page.locator('#results').innerText(),/Ebener Dehnungszustand/);
    await page.locator('[data-export-format]').selectOption('svg');const mechanical=String(await download('[data-export-save]','mechanik.svg'));assert.match(mechanical,/σᵥ \(MPa\)/);assert.match(mechanical,/Verformte Kontur/);
    await page.locator('#example').selectOption('channel');await page.locator('#load-example').click();await solve();assert.match(await page.locator('#results').innerText(),/Navier–Stokes/);assert.ok(await page.locator('#density-label').isVisible());assert.ok(await page.locator('#deformation-options').isHidden());
    const flowCSV=String(await download('#export-csv','stroemung.csv'));assert.match(flowCSV,/P2-Geschwindigkeitsknoten/);assert.match(flowCSV,/Druck_Pa/);
    for(const width of [1500,390]){await page.setViewportSize({width,height:1000});await page.locator('#scene').scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:path.join(out,`stroemung-${width}.png`)});}
    await page.setViewportSize({width:1500,height:1100});
    await page.locator('#example').selectOption('hole');await page.locator('#load-example').click();await page.locator('#refinement').selectOption('4');await page.evaluate(()=>{document.getElementById('run').click();document.getElementById('cancel').click();});await page.getByText('Berechnung abgebrochen.',{exact:true}).waitFor();assert.equal(await page.locator('#run').isEnabled(),true);
    // Rejected geometry edits retain the last valid model and remain recoverable.
    await page.locator('#region-list button').first().click();await page.getByText('Konturpunkte bearbeiten',{exact:true}).click();await page.locator('#vertices').fill('0;0\n100;60\n0;60\n100;0');await page.locator('#apply-vertices').click();assert.ok(await page.locator('#status').evaluate(e=>e.classList.contains('error')));await page.locator('#region-list button').first().click();await page.locator('#mesh').click();await page.locator('#status').filter({hasText:'Netz geprüft:'}).waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('Feldlabor: analytical examples, module isolation, geometry history, SVG import, unsafe SVG rejection, singular input, project round trip, mesh comparison, PNG/SVG/CSV downloads, desktop/mobile probes, cancellation and recovery passed.');
  }finally{await browser?.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
