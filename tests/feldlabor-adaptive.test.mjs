import test from 'node:test';
import assert from 'node:assert/strict';
import {example,region,readProject,defaultAdaptiveSettings,roundedRectangle} from '../Simulation/Feldlabor/project.js';
import {solve,probe,EPS0,validatePhysics} from '../Simulation/Feldlabor/solver.js';
import {signedArea,onSegment,meshProject} from '../Simulation/Feldlabor/geometry.js';
import {estimateError,runStudy} from '../Simulation/Feldlabor/adaptive-study.js';
import {runFieldJob} from '../Simulation/Feldlabor/worker.js';

const near=(actual,expected,tol,label='')=>assert.ok(Math.abs(actual-expected)<=tol,`${label}: ${actual} != ${expected} (+/- ${tol})`);
const relativeNear=(actual,expected,tol,label)=>near(actual,expected,Math.abs(expected)*tol,label);
const options=(method='adaptive',overrides={})=>({method,minSize:.00025,tolerance:.03,maxPasses:4,maxElements:12000,...overrides});
const last=s=>s.steps.at(-1);
function assertMesh(p,r){
  const {mesh}=r, {triangles,points,boundaries}=mesh;
  const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
  const exterior=new Set(boundaries.filter(b=>p.regions.find(q=>q.id===b.region)?.role!=='material').map(b=>key(...b.nodes)));
  const edgeCounts=new Map();let area=0;
  for(const t of triangles){
    const coords=t.nodes.map(n=>points[n]);const ta=signedArea(coords);assert.ok(ta>0,'nonpositive triangle area');area+=ta;
    for(let i=0;i<3;i++){const k=key(t.nodes[i],t.nodes[(i+1)%3]);edgeCounts.set(k,(edgeCounts.get(k)||0)+1);}
  }
  for(const [k,count] of edgeCounts) assert.ok(count===2||(count===1&&exterior.has(k)),`nonconforming edge ${k} with incidence ${count}`);
  for(const b of boundaries){const rr=p.regions.find(q=>q.id===b.region),a=rr.points[b.edge],z=rr.points[(b.edge+1)%rr.points.length];for(const n of b.nodes)assert.ok(onSegment(points[n],a,z,mesh.scale*1e-8),`boundary segment displaced: ${b.region}/${b.edge}`);}
  const expected=Math.abs(signedArea(p.regions.find(x=>x.role==='domain').points))-p.regions.filter(x=>x.role==='void').reduce((s,q)=>s+Math.abs(signedArea(q.points)),0);
  relativeNear(area,expected,1e-8,'mesh area');
  relativeNear(mesh.area,expected,1e-8,'reported mesh area');
  assert.ok(mesh.minAngle>=8-1e-7,`minimum angle: ${mesh.minAngle}`);
  assert.ok(r.relativeResidual<1e-8,`linear solver residual: ${r.relativeResidual}`);
  // Absolute fallback for physically unexcited cases with cancellation near zero C.
  assert.ok(r.balanceRelative<1e-6||Math.abs(r.balance)<1e-22,`charge balance: ${r.balanceRelative}`);
}
function assertStudy(p,s,maxElements){
  assert.ok(s.steps.length>=1);assert.equal(typeof s.status,'string');assert.equal(typeof s.reason,'string');
  for(const {result,summary,indicator} of s.steps){
    assert.equal(summary.triangles,result.mesh.triangles.length);assert.equal(summary.nodes,result.mesh.points.length);assert.ok(summary.triangles<=maxElements);
    assert.equal(indicator.length,summary.triangles);assert.ok(Array.from(indicator).every(v=>Number.isFinite(v)&&v>=0));
    assert.ok(Number.isFinite(summary.estimatedRelative)&&summary.estimatedRelative>=0);
    assertMesh(p,result);
  }
}

test('exact uniform field: solve and adaptive indicator meet independent analytical reference',()=>{
  const p=example();p.refinement=2;
  const s=runStudy(p,options());assertStudy(p,s,12000);
  const {result:r,summary}=last(s),at=probe(r,[.025,.03]);
  near(at.value,75,1e-6,'phi');near(at.field.vector[0],1000,1e-4,'Ex');near(at.field.vector[1],0,1e-4,'Ey');
  const expectedEnergy=.5*EPS0*1000**2*.1*.06*.01;
  relativeNear(r.energy,expectedEnergy,1e-7,'energy');assert.ok(summary.estimatedRelative<1e-6,`nonzero error indicator on linear solution: ${summary.estimatedRelative}`);
  assert.equal(s.status,'target');assert.equal(s.steps.length,1);
});

test('two-material manufactured interface: continuous normal D is not a refinement defect',()=>{
  // Synthetic exactly conforming interface patch (no geometry generation needed).
  const p=example(),left=region('left','Left','domain',[[0,0],[.05,0],[.05,.06],[0,.06]]),right=region('right','Right','material',[[.05,0],[.1,0],[.1,.06],[.05,.06]]);p.regions=[left,right];right.epsilonR=2;
  left.boundaries.electrostatic[3]={type:'value',value:150};right.boundaries.electrostatic[1]={type:'value',value:0};
  const points=[[0,0],[.05,0],[.1,0],[0,.06],[.05,.06],[.1,.06]];
  const triangles=[{nodes:[0,1,4],region:'left'},{nodes:[0,4,3],region:'left'},{nodes:[1,2,5],region:'right'},{nodes:[1,5,4],region:'right'}];
  const boundaries=[{nodes:[0,1],region:'left',edge:0},{nodes:[1,4],region:'left',edge:1},{nodes:[4,3],region:'left',edge:2},{nodes:[3,0],region:'left',edge:3},{nodes:[1,2],region:'right',edge:0},{nodes:[2,5],region:'right',edge:1},{nodes:[5,4],region:'right',edge:2},{nodes:[4,1],region:'right',edge:3}];
  function patch(rightSlope){
    const values=[150,50,50-rightSlope*.05,150,50,50-rightSlope*.05],area=.0015,fields=triangles.map(t=>{const left=t.region==='left',E=left?2000:rightSlope,epsR=left?1:2;return {area,gradient:[-E,0],vector:[E,0],flux:[EPS0*epsR*E,0],mean:t.nodes.reduce((sum,n)=>sum+values[n]/3,0)};});
    const energy=fields.reduce((sum,f,i)=>sum+.5*EPS0*(i<2?1:2)*f.vector[0]**2*f.area*p.depth,0);
    return {mesh:{points,triangles,boundaries,scale:.1,area:.006,minAngle:39.8},fields,values,energy,mode:'electrostatic',min:Math.min(...values),max:Math.max(...values)};
  }
  const smoothD=estimateError(p,patch(1000));assert.ok(smoothD.relative<1e-12,`jump in E mistaken for a defect: ${smoothD.relative}`);
  right.boundaries.electrostatic[1].value=-50;
  const brokenD=estimateError(p,patch(2000));assert.ok(brokenD.relative>.05,`normal D jump not detected: ${brokenD.relative}`);
  assert.ok(brokenD.squared.some(v=>v>0));
});

test('uniform space charge: estimator detects volume residual and center potential converges',()=>{
  const p=example();p.regions=[region('square','Square','domain',[[0,0],[1,0],[1,1],[0,1]])];p.regions[0].source.electrostatic=EPS0;p.regions[0].boundaries.electrostatic=p.regions[0].points.map(()=>({type:'value',value:0}));p.refinement=2;
  // Solution -Delta(phi)=1 in a unit square, phi=0 on the boundary. Center reference via Fourier series.
  let reference=0;for(let m=1;m<=201;m+=2)for(let n=1;n<=201;n+=2)reference+=16*Math.sin(m*Math.PI/2)*Math.sin(n*Math.PI/2)/(Math.PI**4*m*n*(m*m+n*n));
  const s=runStudy(p,options('adaptive',{minSize:.005,tolerance:.04,maxPasses:5}));assertStudy(p,s,12000);assert.ok(s.steps.length>1);const a=s.steps[0],b=last(s);
  assert.ok(a.summary.estimatedRelative>0);assert.ok(b.summary.estimatedRelative<a.summary.estimatedRelative,`${a.summary.estimatedRelative} -> ${b.summary.estimatedRelative}`);
  assert.ok(Math.abs(probe(b.result,[.5,.5]).value-reference)<Math.abs(probe(a.result,[.5,.5]).value-reference));near(probe(b.result,[.5,.5]).value,reference,.003,'Poisson center');
  relativeNear(b.result.reactions,-EPS0*p.depth,1e-6,'charge reaction');
});

test('concentric capacitor: energy and capacitance agree with radial analytical reference',()=>{
  const p=example(),a=.01,b=.03,N=32;const ring=(r)=>Array.from({length:N},(_,i)=>[r*Math.cos(2*Math.PI*i/N),r*Math.sin(2*Math.PI*i/N)]);
  p.regions=[region('outer','Outer','domain',ring(b)),region('inner','Inner','void',ring(a))];
  p.regions[1].conductor={kind:'voltage',potential:100,charge:0};
  for(const z of p.regions)z.boundaries.electrostatic=z.points.map(()=>({type:'value',value:z.id==='inner'?100:0}));p.refinement=3;
  const s=runStudy(p,options('geometry',{minSize:.0003}));assertStudy(p,s,12000);const r=last(s).result,expectedC=2*Math.PI*EPS0*p.depth/Math.log(b/a);
  // Geometry itself uses polygonal approximation, therefore no exact agreement with a circle is expected.
  relativeNear(r.conductorResults.find(c=>c.region==='inner').charge/100,expectedC,.012,'capacitance');relativeNear(2*r.energy/100**2,expectedC,.012,'energy equivalent capacitance');
  near(probe(r,[.02,0]).value,100*Math.log(b/.02)/Math.log(b/a),1,'annular center potential');
});

test('finite plates: geometric sizing resolves corners; adaptive study lowers estimator without claiming peak convergence',()=>{
  const p=example('electrodes');p.refinement=2;
  const initial=runStudy(p,options('legacy')),geometry=runStudy(p,options('geometry')),adaptive=runStudy(p,options('adaptive',{maxPasses:5}));
  for(const s of [initial,geometry,adaptive])assertStudy(p,s,12000);
  const g=last(geometry).summary,b=last(adaptive).summary,a=adaptive.steps[0].summary;
  assert.ok(g.nearSize<g.farSize*.65,`geometric mesh near/far ratio: ${g.nearSize/g.farSize}`);
  assert.ok(adaptive.steps.length>1);assert.ok(b.estimatedRelative<a.estimatedRelative*.9,`${a.estimatedRelative} -> ${b.estimatedRelative}`);
  assert.ok(b.nearSize<b.farSize*.65);assert.ok(Number.isFinite(b.peakE)&&b.peakE>0);
  assert.ok(b.capacitance>0);relativeNear(b.capacitance,a.capacitance,.1,'capacitance stability');
  const fine=last(adaptive).result;assert.equal(probe(fine,[.035,.04]),null);assert.equal(probe(fine,[.085,.04]),null);
  near(fine.conductorResults[0].potential,1000,1e-8);near(fine.conductorResults[1].potential,0,1e-8);
});

test('zero excitation gives a finite zero indicator, no artificial refinement, zero energy',()=>{
  const p=example();p.regions[0].boundaries.electrostatic[3].value=0;p.refinement=2;
  const s=runStudy(p,options());assertStudy(p,s,12000);assert.equal(s.status,'target');assert.equal(s.steps.length,1);near(last(s).summary.estimatedRelative,0,1e-12);near(last(s).summary.energy,0,1e-30);
});

test('refinement pass and element budgets cannot masquerade as an achieved target',()=>{
  const p=example('electrodes');p.refinement=2;
  const s=runStudy(p,options('adaptive',{tolerance:.00001,maxPasses:1}));assertStudy(p,s,12000);assert.notEqual(s.status,'target');assert.equal(s.steps.length,1);
  const limit=Math.ceil(last(s).summary.triangles*1.15);
  const bounded=runStudy(p,options('adaptive',{tolerance:.00001,maxPasses:6,maxElements:limit}));assertStudy(p,bounded,limit);assert.equal(bounded.status,'budget');
  assert.throws(()=>runStudy(p,options('adaptive',{maxElements:100})),/Elementbudget/);
});

test('prescribed normal charge/flux: sign and exact residual are consistent',()=>{
  const p=example();p.refinement=2;p.regions[0].boundaries.electrostatic[3]={type:'flux',value:EPS0*1000};
  const s=runStudy(p,options());assertStudy(p,s,12000);assert.equal(s.status,'target');assert.equal(s.steps.length,1);
  const {result:r,summary}=last(s);near(probe(r,[.025,.03]).value,75,1e-6,'flux-driven potential');near(probe(r,[.025,.03]).field.vector[0],1000,1e-4,'flux-driven Ex');assert.ok(summary.estimatedRelative<1e-6);relativeNear(r.fluxInput,EPS0*1000*.06*.01,1e-7,'prescribed flux');
});

test('constant nonzero potential is physically unexcited, including Robin ambient boundaries',()=>{
  for(const kind of ['fixed','far']){
    const p=example();p.refinement=2;
    if(kind==='fixed')p.regions[0].boundaries.electrostatic[3].value=p.regions[0].boundaries.electrostatic[1].value=100;
    else{p.electrostatic={outer:'far',ambient:100,farLength:.1};p.regions[0].boundaries.electrostatic=p.regions[0].points.map(()=>({type:'insulated',value:0}));}
    const s=runStudy(p,options());assertStudy(p,s,12000);const {result:r,summary}=last(s);
    near(probe(r,[.025,.03]).value,100,1e-6,kind);assert.ok(summary.peakE<1e-5,`spurious field: ${summary.peakE}`);assert.ok(summary.energy<1e-23);assert.ok(summary.estimatedRelative<1e-6,`${kind}: spurious relative estimator ${summary.estimatedRelative}`);assert.equal(s.status,'target');assert.equal(s.steps.length,1);
  }
});

test('layered dielectric concentric capacitor: weighted interface physics and analytic capacitance',()=>{
  const p=example(),a=.01,c=.02,b=.03,N=32,ring=(r)=>Array.from({length:N},(_,i)=>[r*Math.cos(2*Math.PI*i/N),r*Math.sin(2*Math.PI*i/N)]);
  p.regions=[region('outer','Outer','domain',ring(b)),region('layer','Layer','material',ring(c)),region('inner','Inner','void',ring(a))];
  p.regions[1].epsilonR=4;p.regions[2].conductor={kind:'voltage',potential:100,charge:0};
  for(const z of p.regions.filter(r=>r.role!=='material'))z.boundaries.electrostatic=z.points.map(()=>({type:'value',value:z.id==='inner'?100:0}));p.refinement=2;
  const s=runStudy(p,options('adaptive',{minSize:.0003,maxPasses:4}));assertStudy(p,s,12000);
  const denom=Math.log(c/a)/4+Math.log(b/c),expected=2*Math.PI*EPS0*p.depth/denom;
  const {result:r}=last(s);relativeNear(r.conductorResults[0].charge/100,expected,.015,'layered capacitance');relativeNear(2*r.energy/100**2,expected,.015,'layered energy');
  near(probe(r,[.015,0]).value,100*(Math.log(c/.015)/4+Math.log(b/c))/denom,1,'inner potential');near(probe(r,[.025,0]).value,100*Math.log(b/.025)/denom,1,'outer potential');
});



test('rounded plates: 2 mm polygonal fillet is conforming and adaptivity resolves its finite field',()=>{
  const p=example('rounded-electrodes');p.refinement=2;
  for(const z of p.regions.filter(r=>r.conductor)){
    assert.equal(z.points.length,28);assert.equal(z.boundaries.electrostatic.length,28);
    assert.ok(z.boundaries.electrostatic.every(b=>b.value===z.conductor.potential));
  }
  const s=runStudy(p,options('adaptive'));assertStudy(p,s,12000);assert.ok(s.steps.length>=2);
  const a=s.steps[0].summary,b=last(s).summary;assert.ok(b.estimatedRelative<a.estimatedRelative*.9);assert.ok(b.nearSize<b.farSize*.65);relativeNear(b.capacitance,a.capacitance,.025,'rounded capacitance stability');
  // Polygon chords still create small angular kinks, so neither monotonicity nor exact pointwise peak convergence is assumed.
  assert.ok(b.peakE>0&&Number.isFinite(b.peakE));
});

test('rounded rectangle maintains dimensions and safely handles the limiting radius',()=>{
  assert.deepEqual(roundedRectangle(0,0,.01,.02,0),[[0,0],[.01,0],[.01,.02],[0,.02]]);
  assert.throws(()=>roundedRectangle(0,0,.01,.02,.006),/Eckenradius/);
  const pts=roundedRectangle(0,0,.01,.02,.005);
  assert.equal(pts.length,26);assert.ok(signedArea(pts)>0);
  relativeNear(Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0])),.01,1e-12);
  relativeNear(Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1])),.02,1e-12);
});


test('project round-trip preserves persistent adaptive settings and ignores temporary/internal size fields',()=>{
  const p=example('electrodes');p.meshing.strategy='adaptive';p.meshing.adaptive={minSize:.0004,tolerance:.21,maxPasses:3,maxElements:12000};p.meshing.prototype={spots:[{x:0,y:0,h:1e-10}],geometry:true};
  const clean=readProject(JSON.stringify(p));assert.equal(clean.meshing.strategy,'adaptive');assert.deepEqual(clean.meshing.adaptive,p.meshing.adaptive);assert.equal(clean.meshing.prototype,undefined);validatePhysics(clean);
  delete p.meshing.strategy;delete p.meshing.adaptive;const old=readProject(JSON.stringify(p));assert.equal(old.meshing.strategy,'legacy');assert.deepEqual(old.meshing.adaptive,defaultAdaptiveSettings());
  p.meshing.strategy='unknown';assert.throws(()=>readProject(JSON.stringify(p)),/Netzstrategie/);
  p.meshing.strategy='adaptive';p.meshing.adaptive={...defaultAdaptiveSettings(),maxPasses:0};assert.throws(()=>readProject(JSON.stringify(p)),/Netzparameter/);
});

test('worker dispatch returns legacy and adaptive results, geometry preview matches initial adaptive mesh, and no internal spots escape',()=>{
  const p=example('electrodes');p.refinement=2;const initial=runFieldJob({action:'mesh',project:p});const old=runFieldJob({action:'solve',project:p});assert.deepEqual(initial.result.points,old.result.mesh.points);assert.equal(old.study.steps.length,1);assert.equal(old.study.status,'legacy');
  p.meshing.strategy='adaptive';p.meshing.adaptive={...defaultAdaptiveSettings(),tolerance:.14,maxPasses:4,maxElements:16000};const preview=runFieldJob({action:'mesh',project:p});const messages=[];const adapted=runFieldJob({action:'solve',project:p},message=>messages.push(message));
  assert.ok(messages.some(m=>m.includes('Schritt 1')));assert.ok(adapted.study.steps.length>=2);assert.equal(adapted.result,adapted.study.steps.at(-1).result);assert.deepEqual(preview.result.points,adapted.study.steps[0].result.mesh.points);assert.deepEqual(preview.result.triangles,adapted.study.steps[0].result.mesh.triangles);assert.equal(p.meshing.prototype,undefined);
  const g=example('convection');g.refinement=1;g.meshing.strategy='geometry';assert.equal(runFieldJob({action:'solve',project:g}).study,undefined);g.meshing.strategy='adaptive';assert.throws(()=>runFieldJob({action:'solve',project:g}),/nur für Elektrostatik/);
  p.meshing.mode='uniform';p.meshing.strategy='legacy';const uniform=runFieldJob({action:'solve',project:p});assert.equal(uniform.study.steps.length,1);assert.equal(uniform.study.status,'legacy');
});
