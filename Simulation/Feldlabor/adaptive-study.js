import {solve,EPS0} from './solver.js';
import {physicalProject} from './bodies.js';
import {bounds} from './geometry.js';

const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const finite=(x)=>Number.isFinite(x);
const centroid=(vs)=>[0,1].map(d=>vs.reduce((s,v)=>s+v[d]/3,0));
const size=vs=>Math.max(...vs.map((v,i)=>dist(v,vs[(i+1)%3])));

// Recognize the exact constant-potential solution, including nonzero gauge
// offsets. This is a physical special case, not a threshold on field strength.
function constantPotential(p){
  const anchors=[];
  for(const r of p.regions){
    if(r.role!=='void'&&r.source.electrostatic!==0)return null;
    if(r.conductor){
      if(r.conductor.kind==='floating'){if(r.conductor.charge!==0)return null;}
      else anchors.push(r.conductor.kind==='ground'?0:r.conductor.potential);
      continue;
    }
    if(r.role==='material')continue;
    if(r.role==='domain'&&p.electrostatic?.outer==='ground'){anchors.push(0);continue;}
    if(r.role==='domain'&&p.electrostatic?.outer==='far'){anchors.push(p.electrostatic.ambient||0);continue;}
    for(const bc of r.boundaries.electrostatic){if(bc.type==='value')anchors.push(bc.value);else if(bc.type==='flux'&&bc.value!==0)return null;}
  }
  return anchors.length&&anchors.every(v=>v===anchors[0])?anchors[0]:null;
}
function solveWithConstantGauge(p,progress){
  const c=constantPotential(p);
  if(c===null||c===0)return solve(p,progress);
  const shifted=structuredClone(p);
  for(const r of shifted.regions){
    if(r.conductor&&r.conductor.kind!=='floating')r.conductor.potential-=c;
    for(const bc of r.boundaries.electrostatic)if(bc.type==='value')bc.value-=c;
  }
  if(shifted.electrostatic?.outer==='far')shifted.electrostatic.ambient=0;
  const out=solve(shifted,progress);
  out.values=out.values.map(v=>v+c);out.min+=c;out.max+=c;out.mean+=c;
  out.fields.forEach(f=>f.mean+=c);out.conductorResults.forEach(r=>r.potential+=c);
  return out;
}

// Residual indicator for the scalar P1 problem with piecewise constant epsilon.
// Work in epsilon0-scaled units to avoid extremely small squared numbers.
// It estimates where energy-error contributions arise, not a certified bound.
export function estimateError(project,result){
  const p=physicalProject(project),m=result.mesh,regions=new Map(p.regions.map(r=>[r.id,r]));
  const squared=new Float64Array(m.triangles.length),edges=new Map(),normalFlux=[];
  let norm2=0;
  for(let i=0;i<m.triangles.length;i++){
    const t=m.triangles[i],r=regions.get(t.region),f=result.fields[i],vs=t.nodes.map(n=>m.points[n]),eps=r.epsilonR,g=f.gradient;
    const rho=r.source.electrostatic/EPS0;
    squared[i]=size(vs)**2*f.area*rho**2/eps;
    norm2+=eps*f.area*(g[0]**2+g[1]**2);
    normalFlux[i]=g.map(v=>eps*v);
    for(let j=0;j<3;j++){
      const a=t.nodes[j],b=t.nodes[(j+1)%3],k=key(a,b),len=dist(m.points[a],m.points[b]);
      const nx=(m.points[b][1]-m.points[a][1])/len,ny=-(m.points[b][0]-m.points[a][0])/len;
      if(!edges.has(k))edges.set(k,[]);
      edges.get(k).push({i,a,b,len,n:[nx,ny],eps});
    }
  }
  const boundaries=new Map(m.boundaries.map(b=>[key(...b.nodes),b]));
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  for(const [k,list] of edges){
    const a=list[0],qa=dot(normalFlux[a.i],a.n);
    if(list.length===2){
      const b=list[1],qb=dot(normalFlux[b.i],b.n),jump=qa+qb;
      const eta2=a.len**2*jump**2/Math.max(a.eps,b.eps);
      squared[a.i]+=eta2/2;squared[b.i]+=eta2/2;
      continue;
    }
    if(list.length!==1)throw new Error('Nichtkonforme Netzstruktur im Fehlerindikator.');
    const ref=boundaries.get(k),r=regions.get(ref?.region);
    if(!r)throw new Error('Fehlende Randinformation im Fehlerindikator.');
    if(r.conductor)continue; // equipotential boundary; floating total charge checked by solver
    const bc=r.boundaries.electrostatic[ref.edge];
    if(r.role==='domain'&&p.electrostatic?.outer==='ground')continue;
    let mismatch=qa;
    if(r.role==='domain'&&p.electrostatic?.outer==='far'){
      const mid=m.points[a.a].map((v,d)=>(v+m.points[a.b][d])/2),b=bounds(r.points);
      const R=p.electrostatic.farLength||dist(mid,[(b.xmin+b.xmax)/2,(b.ymin+b.ymax)/2]);
      const q=p.electrostatic.ambient||0;
      const va=qa+a.eps/R*(result.values[a.a]-q),vb=qa+a.eps/R*(result.values[a.b]-q);
      squared[a.i]+=a.len**2*(va*va+va*vb+vb*vb)/(3*a.eps);
      continue;
    }
    if(bc.type==='value')continue;
    if(bc.type==='flux')mismatch-=bc.value/EPS0;
    squared[a.i]+=a.len**2*mismatch**2/a.eps;
  }
  const total=squared.reduce((a,b)=>a+b,0);
  const constant=constantPotential(p);
  if(constant!==null&&result.values.every(v=>Math.abs(v-constant)<=Math.max(1,Math.abs(constant))*1e-8))return {squared:Array(m.triangles.length).fill(0),relative:0,indicator:Array(m.triangles.length).fill(0)};
  // For a constant potential and no excitation the estimator is exactly zero.
  const denom=norm2>0?norm2:1;
  const relative=Math.sqrt(total/denom),indicator=Array.from(squared,x=>Math.sqrt(x/denom));
  if(!finite(relative)||indicator.some(x=>!finite(x)))throw new Error('Nichtendlicher Fehlerindikator.');
  return {squared:Array.from(squared),relative,indicator};
}

function capacitance(p,r){
  const conductors=p.regions.filter(r=>r.conductor);
  if(conductors.length!==2||conductors.some(r=>r.conductor.kind==='floating')||p.electrostatic?.outer!=='insulated'||p.regions.some(r=>r.source.electrostatic!==0||r.role!=='material'&&!r.conductor&&r.boundaries.electrostatic.some(b=>b.type!=='insulated')))return null;
  const [a,b]=r.conductorResults,delta=a.potential-b.potential;
  return delta?Math.abs(a.charge/delta):null;
}
function nearFar(p,m){
  const inner=p.regions.filter(r=>r.role!=='domain').flatMap(r=>r.points);
  if(!inner.length)return {nearSize:null,farSize:null};
  const b=bounds(p.regions.find(r=>r.role==='domain').points),scale=m.scale,near=[],far=[];
  for(const t of m.triangles){
    const vs=t.nodes.map(i=>m.points[i]),c=centroid(vs),d=Math.min(...inner.map(v=>dist(v,c))),h=size(vs);
    if(d<scale*.025)near.push(h);
    if(d>scale*.125&&Math.min(c[0]-b.xmin,b.xmax-c[0],c[1]-b.ymin,b.ymax-c[1])>scale*.067)far.push(h);
  }
  const mean=v=>v.length?v.reduce((s,a)=>s+a,0)/v.length:null;
  return {nearSize:mean(near),farSize:mean(far)};
}

function makeStep(p,result,method,pass,previous){
  const e=estimateError(p,result);
  const summary={pass,triangles:result.mesh.triangles.length,nodes:result.mesh.points.length,minAngle:result.mesh.minAngle,estimatedRelative:e.relative,energy:result.energy,capacitance:capacitance(p,result),peakE:Math.max(...result.fields.map(f=>Math.hypot(...f.vector))),...nearFar(p,result.mesh),deltaEnergy:previous?Math.abs(result.energy-previous.energy)/Math.max(Math.abs(result.energy),Math.abs(previous.energy),1e-300):null};
  result.method=method==='legacy'?'P1 · bisheriges Netz':method==='uniform'?'P1 · gleichmäßiges Netz':method==='geometry'?'P1 · Geometrienetz':`P1 · adaptiv, Schritt ${pass}`;
  return {step:{result,summary,indicator:e.indicator},e};
}
// Direct legacy solve keeps the previous resource limits; the error indicator
// is supplemental, not a requirement for using the original solver.
export function singleMeshStudy(p,result,method='legacy'){
  const {step}=makeStep(p,result,method,1,null);
  const reason=method==='uniform'?'Gleichmäßige Viererteilung; keine automatische Verfeinerung.':'Bisherige freie Vernetzung; keine automatische Verfeinerung.';
  return {steps:[step],status:'legacy',reason};
}

export function runStudy(project,options={},progress=()=>{},onStep=()=>{}){
  const {method='adaptive',minSize=.00025,tolerance=.12,maxPasses=5,maxElements=16000}=options;
  if(project.mode!=='electrostatic')throw new Error('Fehlerindikator und adaptive Netzstudie sind nur für Elektrostatik verfügbar.');
  if(!['legacy','geometry','adaptive'].includes(method)||!(minSize>0&&finite(minSize))||!(tolerance>0&&tolerance<=1)||!Number.isInteger(maxPasses)||maxPasses<1||maxPasses>8||!Number.isInteger(maxElements)||maxElements<100||maxElements>28000)throw new Error('Netzparameter prüfen: 1–8 Schritte, 100–28.000 Dreiecke, positiver Größenwert und Fehlerrichtwert.');
  const p=physicalProject(project),steps=[],spots=[],prototype={geometry:method!=='legacy',minSize,spots,maxTriangles:maxElements};
  p.meshing={...p.meshing,mode:'quality',strategy:method,prototype};
  const finish=(status,reason)=>({steps,status,reason});
  for(let pass=1;pass<=maxPasses;pass++){
    progress(`Schritt ${pass}: ${pass===1?'Ausgangsnetz':'Netz lokal anpassen'}`);
    let result;
    try {result=solveWithConstantGauge(p,msg=>progress(`Schritt ${pass}: ${msg}`));}
    catch(e){
      if(/Netzbudget|15\.000 Knoten/.test(e.message)){
        if(steps.length)return finish('budget','Elementbudget beim nächsten Netz erreicht. Letztes vollständiges Ergebnis wird angezeigt.');
        throw new Error('Bereits das Ausgangsnetz überschreitet das Elementbudget. Ausgangsnetz gröber wählen oder Budget erhöhen.');
      }
      if(steps.length)return finish('stalled',`Weitere Netzverfeinerung nicht abgeschlossen: ${e.message}`);
      throw e;
    }
    if(result.mesh.triangles.length>maxElements){
      if(steps.length)return finish('budget','Elementbudget vor der nächsten gültigen Lösung erreicht.');
      throw new Error('Das Ausgangsnetz überschreitet das Elementbudget.');
    }
    const previous=steps.at(-1)?.summary,{step,e}=makeStep(p,result,method,pass,previous),summary=step.summary;
    steps.push(step);onStep(summary);
    if(method==='legacy')return finish('legacy','Bisherige freie Vernetzung ohne zusätzliche automatische Geometrie- oder Fehlerverfeinerung.');
    if(method==='geometry')return finish('geometry','Geometrieabhängiges Ausgangsnetz berechnet; keine adaptive Wiederholung.');
    if(e.relative<=tolerance)return finish('target','Fehlerindikator unterschreitet den gewählten Richtwert. Dies ist keine garantierte Fehlergrenze für einzelne Feldwerte.');
    if(pass===maxPasses)return finish('maxPasses','Maximale Schrittzahl erreicht; Fehlerrichtwert noch nicht erreicht.');
    if(previous&&summary.triangles===previous.triangles&&Math.abs(summary.estimatedRelative-previous.estimatedRelative)<1e-8*Math.max(1,summary.estimatedRelative))return finish('stalled','Netz und Indikator ändern sich nicht mehr; Fehlerrichtwert noch nicht erreicht.');
    if(summary.triangles>=maxElements*.9)return finish('budget','Elementbudget nahezu ausgeschöpft. Fehlerrichtwert noch nicht erreicht.');
    // Dörfler-style bulk marking: at least 55% of squared contributions,
    // unless the lower target-size limit prevents additional refinement.
    const m=result.mesh,ordered=e.squared.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v),target=.55*e.squared.reduce((s,v)=>s+v,0);
    let marked=0,added=0;
    for(const {v,i} of ordered){
      if(v<=0||marked>=target)break;
      const vs=m.triangles[i].nodes.map(n=>m.points[n]),h=size(vs),c=centroid(vs);
      if(h<=minSize*1.08)continue;
      const wanted=Math.max(minSize,h*.55);
      spots.push({x:c[0],y:c[1],h:wanted,radius:h*.55});marked+=v;added++;
    }
    if(!added)return finish('minSize','Fehlerdominante Zellen können mit der vorgegebenen kleinsten Zielgröße nicht weiter verfeinert werden.');
  }
  return finish('maxPasses','Schrittgrenze erreicht.');
}
