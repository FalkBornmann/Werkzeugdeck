import {verticalPlateConvection,inspectConvectionEdges,convectionSources} from './convection.js';

const fmt=v=>Math.abs(v)>0&&(Math.abs(v)<.001||Math.abs(v)>=1e5)?v.toExponential(3).replace('.',','):v.toLocaleString('de-DE',{maximumSignificantDigits:5});

export function mountConvectionHelp({getProject,getSelection,onApply,isBusy=()=>false}){
  const host=document.getElementById('convection-help');
  if(!host)throw new Error('Berechnungshilfe für Wärmeübergang: Einbauplatz fehlt.');
  host.innerHTML=`<details id="convection-estimator"><summary>h berechnen – freie Konvektion</summary>
    <p>Mittlerer Wärmeübergangskoeffizient einer senkrechten, isothermen Platte in ruhender, trockener Luft bei 101&nbsp;325 Pa (Churchill–Chu).</p>
    <label>Physikalische Plattenhöhe L (m)<input id="convection-height" type="number" step="any" min="0" placeholder="z. B. 0,5" required></label>
    <p class="hint">L ist die gesamte vertikale Höhe entlang der Auftriebsströmung – nicht automatisch die gezeichnete Kantenlänge, Materialdicke oder 2D-Modelltiefe.</p>
    <button id="convection-use-edge" type="button" hidden></button>
    <label>Geschätzte Oberflächentemperatur Ts (°C)<input id="convection-surface" type="number" step="any" placeholder="z. B. 60" required></label>
    <label>Ungestörte Raumluft T∞ (°C)<input id="convection-ambient" type="number" step="any" value="20" required></label>
    <label class="check"><input id="convection-confirm" type="checkbox"><span>Alle ausgewählten Flächen entsprechen einer frei exponierten vertikalen Platte mit dieser Höhe und näherungsweise einheitlichen Temperaturen.</span></label>
    <p class="hint">Unterstützt: Filmtemperatur 250–400 K; 0,1 ≤ Ra ≤ 10¹². Nicht für erzwungene Strömung, horizontale Flächen, enge Spalte, geschlossene Hohlräume oder Wärmestrahlung.</p>
    <button id="convection-calculate" type="button">h abschätzen</button>
    <p id="convection-message" role="status" aria-live="polite"></p>
    <div id="convection-output" hidden><p><strong id="convection-h"></strong></p><div class="table-scroll"><table aria-label="Kennzahlen und Luftstoffwerte"><tbody id="convection-values"></tbody></table></div><p id="convection-warnings" class="warning"></p></div>
    <button id="convection-apply" type="button" disabled>h und T∞ in Randwertfelder übernehmen</button>
    <p class="hint">Danach die Randbedingung wie gewohnt übernehmen. h bleibt bei der FEM-Berechnung konstant; Ts gegebenenfalls aus dem FEM-Ergebnis erneut abschätzen und h aktualisieren. Keine gekoppelte Strömungsrechnung.</p>
    <details><summary>Rechenverfahren und Grenzen</summary>
      <p>Tf = (Ts + T∞)/2, absolute Temperaturen in K. Mit Luftwerten bei Tf: β = 1/Tf; ν = μ/ρ; α = k/(ρ cp); Gr = g β |Ts − T∞| L³/ν²; Pr = ν/α; Ra = Gr Pr.</p>
      <p>Nu = [0,825 + 0,387 Ra<sup>1/6</sup>/(1 + (0,492/Pr)<sup>9/16</sup>)<sup>8/27</sup>]<sup>2</sup>; h = Nu k/L.</p>
      <p>Hier unterstützter Bereich: Tf 250–400 K, 0,1 ≤ Ra ≤ 10¹². Dieser Bereich ist eine konservative Begrenzung der Berechnungshilfe. Die Luftdichte folgt dem idealen Gasgesetz; cp = 1007 J/(kg K), μ und k nach Sutherland. Die Konvektion wird bei großen relativen Temperaturdifferenzen nur näherungsweise erfasst.</p>
      <ul><li><a href="${convectionSources.churchillChu}" target="_blank" rel="noopener noreferrer">Churchill &amp; Chu (1975)</a> – Originalkorrelation, Gleichung (9).</li><li><a href="${convectionSources.textbook}" target="_blank" rel="noopener noreferrer">Lienhard &amp; Lienhard, A Heat Transfer Textbook, 6. Aufl.</a> – Kap. 8.3, Grundlagen der freien Konvektion.</li><li><a href="${convectionSources.properties}" target="_blank" rel="noopener noreferrer">COMSOL: Sutherland's Law</a> – Parameter der Luftstoffwerte.</li></ul>
    </details></details>`;
  const $=id=>host.querySelector('#convection-'+id);
  const height=$('height'),surface=$('surface'),ambient=$('ambient'),confirm=$('confirm'),calculate=$('calculate'),apply=$('apply'),useEdge=$('use-edge'),output=$('output'),message=$('message');
  let stateKey=null,result=null,suggestedHeight=null;

  function invalidate(text=''){
    result=null;output.hidden=true;message.className='hint';message.textContent=text;apply.disabled=true;
  }
  function refresh(){
    const p=getProject(),info=inspectConvectionEdges(p,getSelection()),visible=info.eligible&&document.getElementById('bc-type')?.value==='convection';
    host.hidden=!visible;
    if(!visible){if(stateKey!==null){stateKey=null;confirm.checked=false;invalidate();}return;}
    const key=JSON.stringify(info.refs.map(ref=>{const r=p.regions.find(r=>r.id===ref.region);return [r.id,ref.edge,r.points[ref.edge],r.points[(ref.edge+1)%r.points.length]];}).sort((a,b)=>a[0].localeCompare(b[0])||a[1]-b[1]));
    if(key!==stateKey){
      stateKey=key;confirm.checked=false;height.value='';
      const current=document.getElementById('bc-ambient')?.value;
      if(current?.trim()&&Number.isFinite(Number(current)))ambient.value=current;
      invalidate('Bitte die physikalische Höhe und Anwendbarkeit für diese Auswahl prüfen.');
    }
    suggestedHeight=info.suggestedHeight;
    useEdge.hidden=suggestedHeight===null;
    if(suggestedHeight!==null)useEdge.textContent=`Vertikale Kantenhöhe ${fmt(suggestedHeight)} m als L verwenden`;
    const busy=isBusy();for(const control of [height,surface,ambient,confirm,useEdge])control.disabled=busy;
    calculate.disabled=busy||!confirm.checked;apply.disabled=busy||!confirm.checked||!result;
  }
  function read(input,label){if(!input.value.trim()||!Number.isFinite(input.valueAsNumber))throw new Error(`${label}: gültige Zahl eingeben.`);return input.valueAsNumber;}
  function compute(){
    refresh();if(host.hidden||isBusy())return;
    if(!confirm.checked){invalidate('Zuerst die Anwendbarkeit bestätigen.');return;}
    try{
      result=verticalPlateConvection({height:read(height,'Plattenhöhe L'),surfaceTemperature:read(surface,'Oberflächentemperatur Ts'),ambientTemperature:read(ambient,'Umgebungstemperatur T∞')});
      $('h').textContent=`h = ${fmt(result.h)} W/(m² K)`;
      const rows=[['Vertikale Höhe L (m)',result.height],['Filmtemperatur Tf (K)',result.filmTemperature],['Dichte ρ (kg/m³)',result.rho],['Dyn. Viskosität μ (Pa s)',result.mu],['Kin. Viskosität ν (m²/s)',result.nu],['Leitfähigkeit k (W/(m K))',result.k],['cp (J/(kg K))',result.cp],['Ausdehnung β (1/K)',result.beta],['Temperaturleitfähigkeit α (m²/s)',result.alpha],['Grashof-Zahl Gr',result.Gr],['Prandtl-Zahl Pr',result.Pr],['Rayleigh-Zahl Ra',result.Ra],['Nusselt-Zahl Nu',result.Nu],['Geschätztes q nach außen (W/m²)',result.qOut]];
      $('values').replaceChildren(...rows.map(([label,value])=>{const row=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.scope='row';th.textContent=label;td.textContent=fmt(value);row.append(th,td);return row;}));
      $('warnings').textContent=result.warnings.join(' ');output.hidden=false;message.className='good';message.textContent='Konvektionskoeffizient für diese Annahmen berechnet.';apply.disabled=false;
    }catch(error){invalidate(error.message);message.className='warning';}
  }
  for(const input of [height,surface,ambient,confirm])input.addEventListener('input',()=>{invalidate('Eingaben geändert – h neu abschätzen.');refresh();});
  useEdge.addEventListener('click',()=>{refresh();if(!host.hidden&&!isBusy()&&suggestedHeight!==null){height.value=Number(suggestedHeight.toPrecision(12));invalidate('Kantenhöhe übernommen. Bitte prüfen, ob sie der physikalischen Plattenhöhe entspricht.');refresh();}});
  calculate.addEventListener('click',compute);
  apply.addEventListener('click',()=>{refresh();if(host.hidden||isBusy()||!confirm.checked||!result)return;onApply({h:result.h,ambient:result.ambientTemperature});message.textContent='h und T∞ stehen in den Randwertfeldern. Jetzt die Randbedingung übernehmen.';});
  return refresh;
}
