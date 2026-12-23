import {clone,meshingStrategy} from './project.js';
import {meshProject,validateGeometry} from './geometry.js';
import {targetSize} from './quality-mesh.js';
import {meshDiagnostics} from './mesh-analysis.js';
import {physicalProject} from './bodies.js';
import {solve,compareMeshes,validatePhysics} from './solver.js';

const column=(key,label,unit,note='')=>({key,label,unit,note});
const columns={
  electrostatic:[column('energy','Elektrische Feldenergie','J'),column('capacitance','Kapazität','F','Nur bei zwei festen Potentialniveaus, ohne Quellen oder Ladungsvorgaben und mit isoliertem übrigen Rand.'),column('charge','Leiterladung (max. Betrag)','C','Nur für explizite Leiterkörper.'),column('peak','Max. Feldstärke','V/m','Bei scharfen Ecken kann das Maximum mit Verfeinerung weiter steigen.')],
  heat:[column('mean','Mittlere Temperatur','°C'),column('max','Maximale Temperatur','°C'),column('input','Wärmeeintrag (feste Temperaturkanten)','W','Summe der positiven Reaktionen dieser Kanten.'),column('convection','Wärmeübergang nach außen (netto)','W')],
  mechanics:[column('displacement','Max. Verschiebung','m'),column('stress','Max. Von-Mises-Spannung','Pa','Abgetasteter Wert, an Ecken oder Lagerungen ggf. singulär.'),column('reaction','Resultierende Lagerreaktion (Betrag)','N'),column('energy','Elastische Energie','J')],
  flow:[column('pressureRange','Druckspanne (max. – min.)','Pa','Nicht generell mit einem Druckverlust zwischen Ein- und Auslass gleichzusetzen.'),column('speed','Max. Geschwindigkeit (abgetastet)','m/s'),column('outflow','Abstrom gesamt','m³/s','Summe positiver Randflüsse, nicht generell Nettofluss am Druckauslass.'),column('divergence','Divergenz (RMS)','1/s')]
};

// For a linear, source-free, two-potential model, 2 W_el/Delta phi² = C.
// Do not apply this identity to arbitrary voltage/charge/Robin combinations.
function capacitance(project,result){
  const p=physicalProject(project),potentials=[];
  if(p.electrostatic?.outer&&p.electrostatic.outer!=='insulated')return null;
  for(const r of p.regions){
    if(r.source?.electrostatic!==0||r.conductor?.kind==='floating')return null;
    if(r.role==='material')continue;
    for(const bc of r.boundaries.electrostatic){
      if(bc.type==='value')potentials.push(bc.value);
      else if(bc.type!=='insulated'&&!(bc.type==='flux'&&bc.value===0))return null;
    }
  }
  const distinct=[...new Set(potentials)];
  return distinct.length===2?2*result.energy/(distinct[1]-distinct[0])**2:null;
}
function metrics(p,r){
  if(p.mode==='electrostatic')return {energy:r.energy,capacitance:capacitance(p,r),charge:r.conductorResults.length?Math.max(...r.conductorResults.map(c=>Math.abs(c.charge))):null,peak:Math.max(...r.fields.map(f=>Math.hypot(...f.vector)))};
  if(p.mode==='heat')return {mean:r.mean,max:r.max,input:r.boundaryResults.filter(b=>b.type==='value').reduce((sum,b)=>sum+Math.max(0,b.reaction),0),convection:r.convectionOut};
  if(p.mode==='mechanics')return {displacement:r.max/1000,stress:r.maxStress,reaction:Math.hypot(...r.reaction),energy:r.energy};
  return {pressureRange:r.max-r.min,speed:r.speedMax,outflow:r.outflow,divergence:r.divergenceRMS};
}

function relative(a,b){
  if(a===null||b===null||!Number.isFinite(a)||!Number.isFinite(b))return null;
  return a===b?0:Math.abs(a-b)/Math.max(Math.abs(a),Math.abs(b));
}

// Independent, systematic stationary h-refinement on exactly the same geometry
// and physical conditions, unlike the residual-adaptive solve. A finer mesh is
// rebuilt for each point; incremental differences are not guaranteed errors.
// Keep only the previous field and the currently computed field for comparison.
export function runConvergenceStudy(project,settings={},progress=()=>{}){
  if(project.mode==='flow'&&project.flow?.analysis==='transient')throw new Error('Diese Netzkonvergenzstudie prüft stationäre Modelle. Für zeitabhängige Strömung zusätzlich die Zeitschrittweite bei identischen Zeitpunkten separat untersuchen. Modell nicht automatisch umstellen.');
  if(!columns[project.mode])throw new Error('Unbekanntes Physikmodul für die Netzstudie.');
  const steps=settings.steps??3,requestedRatio=settings.ratio??.7;
  if(!Number.isInteger(steps)||steps<2||steps>3||!Number.isFinite(requestedRatio)||requestedRatio<.5||requestedRatio>.85)throw new Error('Netzstudie: 2 oder 3 Schritte und Größenverhältnis 0,5 bis 0,85 wählen.');
  validatePhysics(project);
  const p0=clone(project),{scale}=validateGeometry(p0),{strategy:requestedStrategy,adaptive}=meshingStrategy(p0.meshing,p0.mode),uniform=p0.meshing?.mode!=='quality';
  const strategy=requestedStrategy==='adaptive'?'geometry':requestedStrategy,ratio=uniform ? .5 : requestedRatio;
  const first=targetSize(p0,scale),baseRefinement=p0.refinement,rows=[],mode=p0.mode;
  const finish=(status,reason)=>({mode,strategy,requestedStrategy,ratio,requestedSteps:steps,columns:columns[mode],rows,status,reason});
  let prior=null;
  for(let i=0;i<steps;i++){
    const p=clone(p0),step=i+1,factor=ratio**i;
    if(uniform&&baseRefinement+i>5)return finish('limit','Maximale Stufe der gleichmäßigen Netzteilung erreicht. Vorhandene Stufen bleiben auswertbar.');
    // Both global and manual local targets scale equally. Automatic geometric
    // refinement remains on; scale its smallest allowed target too. Preserve
    // the local transition distances, physical properties, and boundary values.
    p.meshing={...p.meshing,strategy,adaptive:{...adaptive}};delete p.meshing.prototype;
    if(uniform)p.refinement=baseRefinement+i;
    else {
      p.meshing.size=(p0.meshing?.size||scale*.45)*factor;
      p.meshing.local=(p0.meshing?.local||[]).map(r=>({...r,size:r.size*factor}));
      p.meshing.adaptive.minSize*=factor;
    }
    const start=performance.now();
    try{
      progress(`Netzstudie ${step}/${steps}: Netz erzeugen und Ressourcen prüfen`);
      const pre=meshDiagnostics(p,meshProject(p));
      if(pre.overLimit)return finish('limit',`Stufe ${step}: ${pre.dofs.toLocaleString('de-DE')} Freiheitsgrade überschreiten die Grenze ${pre.limit.toLocaleString('de-DE')}. Gröberes Ausgangsnetz oder weniger Stufen wählen.`);
      if(pre.large)progress(`Netzstudie ${step}/${steps}: großes CFD-Modell mit ${pre.dofs.toLocaleString('de-DE')} Freiheitsgraden. Längere Rechenzeit und höherer Speicherbedarf möglich.`);
      const last=rows.at(-1);
      // On a fixed-area domain sqrt(A/N) measures mean area resolution. The
      // arithmetic mean of longest edges can increase when the mesh uses a
      // different proportion of tiny corner cells; that alone is not a stall.
      if(last&&(pre.elements<=last.elements||!(pre.effectiveSize<last.effectiveSize)))return finish('stalled',`Stufe ${step} erzeugt trotz kleinerer Zielgröße kein feiner aufgelöstes Netz mit mehr Elementen. Netzparameter und lokale Verfeinerung prüfen.`);
      const r=solve(p,msg=>progress(`Netzstudie ${step}/${steps}: ${msg}`));
      const actual=meshDiagnostics(p,r.mesh);
      if(actual.dofs!==pre.dofs||actual.elements!==pre.elements)throw new Error('Netz der Berechnung stimmt nicht mit der Ressourcenprüfung überein.');
      const values=metrics(p,r);
      if(Object.values(values).some(v=>v!==null&&!Number.isFinite(v)))throw new Error('Nichtendliche physikalische Vergleichsgröße.');
      const changes={},absoluteChanges={};
      for(const {key,unit} of columns[mode]){
        const now=values[key],before=last?.metrics[key];
        absoluteChanges[key]=last&&now!==null&&before!==null?Math.abs(now-before):null;
        changes[key]=last&&unit!=='°C'?relative(now,before):null;
      }
      // On the same geometric domain every coarse node should be covered by
      // the fine mesh. In case of numerical lookup problems, retain valid
      // integral metrics and explicitly mark the field comparison unavailable.
      let comparison=null,comparisonReason='';
      if(prior)try{comparison=compareMeshes(prior,r);}catch(e){comparisonReason=e.message;}
      const meshNote=last&&(actual.meanSize>=last.meanSize||actual.maxSize>=last.maxSize)?'Trotz kleinerer mittlerer Elementfläche wird die Verteilung längster Kanten neu gewichtet; mittlere bzw. maximale Kantenlängen nicht durchweg gesunken. Lokale Netzqualität prüfen.':'';
      rows.push({step,elements:actual.elements,nodes:actual.nodes,dofs:actual.dofs,refinement:p.refinement,targetSize:uniform?null:first*factor,minAngle:actual.minAngle,meanSize:actual.meanSize,maxSize:actual.maxSize,effectiveSize:actual.effectiveSize,meshNote,seconds:(performance.now()-start)/1000,metrics:values,changes,absoluteChanges,comparison,comparisonReason,relativeResidual:r.relativeResidual,balanceRelative:r.balanceRelative});
      prior=r;
    }catch(error){
      const resource=/Netzbudget|32[. ]000 Dreiecke|15[. ]000 Knoten|Freiheitsgrade.*Grenze|Grenze.*Freiheitsgrade|Netzbudget|Elementbudget/i.test(error.message);
      return finish(resource?'limit':'failed',`Stufe ${step} nicht abgeschlossen: ${error.message}`);
    }
  }
  return finish('complete','Angeforderte Netzstufen abgeschlossen. Änderungen der Vergleichsgrößen und Feldabweichungen beurteilen; keine garantierte Fehlergrenze oder Konvergenzzusage.');
}
