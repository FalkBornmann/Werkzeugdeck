import assert from 'node:assert/strict';
import test from 'node:test';
import {meshDiagnostics} from '../Simulation/Feldlabor/mesh-analysis.js';
import {runConvergenceStudy} from '../Simulation/Feldlabor/convergence-study.js';
import {runFieldJob} from '../Simulation/Feldlabor/worker.js';
import {example} from '../Simulation/Feldlabor/project.js';
import {EPS0} from '../Simulation/Feldlabor/solver.js';
import {meshProject} from '../Simulation/Feldlabor/geometry.js';

const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<=tol,`${x} != ${y} (+/- ${tol})`);

test('mesh diagnostics report geometrical quality, size and module-specific DOF counts in mesh order',()=>{
  const mesh={points:[[0,0],[1,0],[.5,Math.sqrt(3)/2],[1,.01]],triangles:[{nodes:[0,1,2],region:'air'},{nodes:[0,1,3],region:'solid'}]};
  const q=meshDiagnostics({mode:'flow',meshing:{minAngle:20}},mesh);
  assert.equal(q.nodes,4);assert.equal(q.edges,5);assert.equal(q.elements,2);assert.equal(q.dofs,22);assert.equal(q.limit,18000);assert.equal(q.noticeLimit,9000);
  near(q.angle[0],60);near(q.angle[1],Math.atan2(.01,1)*180/Math.PI);near(q.size[0],1);near(q.size[1],Math.hypot(1,.01));
  near(q.minAngle,q.angle[1]);near(q.maxAngle,q.angle[0]);assert.equal(q.below8,1);assert.equal(q.belowTarget,1);assert.equal(q.regions[1].id,'solid');
  assert.equal(meshDiagnostics({mode:'mechanics',mechanics:{order:2}},mesh).dofs,18);
  assert.equal(meshDiagnostics({mode:'mechanics',mechanics:{order:1}},mesh).dofs,8);
  assert.equal(meshDiagnostics({mode:'heat'},mesh).dofs,4);
});

test('electrostatic stationary study uses a geometric sequence instead of adaptivity, preserves project and recovers exact capacitance',()=>{
  const p=example('plate');p.refinement=1;p.meshing.strategy='adaptive';const snapshot=JSON.stringify(p);
  const messages=[];const s=runConvergenceStudy(p,{steps:3},m=>messages.push(m));
  assert.equal(JSON.stringify(p),snapshot);assert.equal(s.status,'complete');assert.equal(s.strategy,'geometry');assert.equal(s.requestedStrategy,'adaptive');assert.equal(s.rows.length,3);
  assert.ok(messages.some(m=>m.includes('3/3')));
  const C=EPS0*.06*.01/.1;
  for(const [i,row] of s.rows.entries()){
    near(row.metrics.capacitance,C,1e-23);near(row.metrics.energy,.5*C*100**2,1e-20);near(row.metrics.peak,1000,1e-3);
    if(i){const prev=s.rows[i-1];assert.ok(row.elements>prev.elements);assert.ok(row.meanSize<prev.meanSize);near(row.targetSize/prev.targetSize,.7);assert.ok(row.changes.capacitance<1e-7);assert.ok(row.comparison.relative<1e-7);}
  }
});

test('heat, mechanics and flow studies recover analytical quantities without interpreting all peaks as error estimates',()=>{
  const h=example('heat-plate');h.refinement=1;
  const m=example('tension');m.refinement=1;
  const f=example('channel-re100');f.refinement=1;
  const [sh,sm,sf]=[h,m,f].map(p=>runConvergenceStudy(p,{steps:2}));
  for(const s of [sh,sm,sf]){assert.equal(s.status,'complete',s.reason);assert.equal(s.rows.length,2);assert.ok(s.rows[1].dofs>s.rows[0].dofs);assert.ok(s.reason.includes('keine garantierte Fehlergrenze'));}
  for(const r of sh.rows){near(r.metrics.mean,60,1e-5);near(r.metrics.input,.96,1e-6);near(r.metrics.max,100);}
  assert.equal(sh.rows[1].changes.mean,null);assert.ok(sh.rows[1].absoluteChanges.mean<1e-6);
  for(const r of sm.rows){near(r.metrics.stress,1e6,.01);near(r.metrics.reaction,600,1e-5);near(r.metrics.energy,600**2*.1/(2*70e9*.06*.01),1e-12);}
  for(const r of sf.rows){near(r.metrics.pressureRange,.00405,1e-9);near(r.metrics.speed,.1125,1e-8);near(r.metrics.outflow,15e-6,1e-10);}
});

test('default Re100 channel refines through three useful stages of smaller target size',()=>{
  const p=example('channel-re100'),s=runConvergenceStudy(p,{steps:3,ratio:.65});
  assert.equal(s.status,'complete',s.reason);assert.equal(s.rows.length,3);
  for(let i=1;i<3;i++){
    const row=s.rows[i],previous=s.rows[i-1];near(row.targetSize/previous.targetSize,.65);assert.ok(row.elements>previous.elements);assert.ok(row.effectiveSize<previous.effectiveSize);
    near(row.metrics.pressureRange,.00405,1e-8);near(row.metrics.outflow,15e-6,1e-10);
  }
  assert.ok(s.rows[2].elements>=2*s.rows[0].elements,'refinement must substantially increase actual element count');
});

test('finite plates: first mesh equals actual geometric starting mesh, and redistributed corner cells do not falsely stall study',()=>{
  const p=example('parallel-plates'),geometry=structuredClone(p);geometry.meshing.strategy='geometry';
  const base=meshDiagnostics(geometry,meshProject(geometry));
  const s=runConvergenceStudy(p,{steps:2,ratio:.7});assert.equal(s.status,'complete',s.reason);assert.equal(s.requestedStrategy,'adaptive');assert.equal(s.strategy,'geometry');
  const [a,b]=s.rows;assert.equal(a.elements,base.elements);assert.equal(a.dofs,base.dofs);near(a.minAngle,base.minAngle);near(a.meanSize,base.meanSize,1e-12);near(a.maxSize,base.maxSize,1e-12);
  assert.ok(b.elements>a.elements&&b.effectiveSize<a.effectiveSize&&b.maxSize<a.maxSize);assert.ok(a.metrics.capacitance>0&&b.metrics.capacitance>0);
  if(b.meanSize>=a.meanSize)assert.ok(b.meshNote.includes('Kantenlängen'));
});

test('first-stage resource guard, prior rows at uniform refinement limit, invalid settings and transient refusal',()=>{
  const p=example('channel-re100');p.refinement=5;
  const s=runConvergenceStudy(p,{steps:2});assert.equal(s.status,'limit');assert.equal(s.rows.length,0);assert.match(s.reason,/18\.000/);
  const u=example('plate');u.meshing.mode='uniform';u.refinement=5;
  const output=runFieldJob({action:'convergence',project:u,settings:{steps:2}});assert.equal(output.result,undefined);
  assert.equal(output.convergence.status,'limit');assert.equal(output.convergence.rows.length,1);assert.equal(output.convergence.ratio,.5);
  assert.throws(()=>runConvergenceStudy(example('vortex')),/zeitabhängig/);
  assert.throws(()=>runConvergenceStudy(example('plate'),{steps:4}),/2 oder 3/);
});
