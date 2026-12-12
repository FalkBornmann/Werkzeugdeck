import test from 'node:test';
import assert from 'node:assert/strict';
import {example,readProject,defaultBoundary} from '../Simulation/Feldlabor/project.js';
import {edgeKey,toggleEdge,selectionBoundary,applySelected,captureEdges,resolveEdges,smoothChain} from '../Simulation/Feldlabor/selection.js';
import {meshProject,onSegment} from '../Simulation/Feldlabor/geometry.js';
import {inspectProject} from '../Simulation/Feldlabor/model-check.js';
import {solve,probe,compareMeshes} from '../Simulation/Feldlabor/solver.js';
import {render,svgDocument} from '../Simulation/Feldlabor/render.js';
import {resultCSV} from '../Simulation/Feldlabor/results.js';
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,`${a} versus ${b}`);
test('plain edge clicks toggle a collection across outer and hole boundaries; applying is atomic',()=>{
  const p=example('hole');let selected=new Set();for(const ref of [{region:'domain',edge:0},{region:'cutout',edge:2},{region:'domain',edge:3}])selected=toggleEdge(selected,ref);
  assert.equal(selected.size,3);assert.equal(selectionBoundary(p,selected).mixed,true);
  const next=applySelected(p,selected,{type:'value',value:42});assert.equal(selectionBoundary(next,selected).mixed,false);assert.equal(p.regions[0].boundaries.electrostatic[0].type,'insulated');assert.equal(next.regions[1].boundaries.electrostatic[2].value,42);assert.equal(next.regions[0].boundaries.electrostatic[1].value,0);
  selected=toggleEdge(selected,{region:'domain',edge:3});assert.equal(selected.size,2);assert.throws(()=>applySelected(p,new Set(),{}),/auswählen/);
});
test('named groups persist and flag changed contour edges rather than silently rebinding',()=>{
  const p=example('hole'),selection=new Set(['domain:1','cutout:0']);p.edgeGroups=[{id:'support',name:'Lager & Ausschnitt',edges:captureEdges(p,selection)}];
  const r=readProject(JSON.stringify(p));assert.deepEqual(resolveEdges(r,r.edgeGroups[0].edges).selection,selection);r.regions[1].points.reverse();const resolved=resolveEdges(r,r.edgeGroups[0].edges);assert.equal(resolved.stale.length,1);assert.deepEqual([...resolved.selection],['domain:1']);assert.ok(inspectProject(r).some(v=>v.code==='stale-group'));
});
test('smooth contour selection collects a circular hole and stops at rectangular corners',()=>{
  const p=example('hole');assert.equal(smoothChain(p,{region:'cutout',edge:5}).length,24);assert.equal(smoothChain(p,{region:'domain',edge:0}).length,1);
});
test('quality sizing preserves conforming holes and materials, with explicit global target',()=>{
  for(const kind of ['plate','hole','inclusion']){const p=example(kind);p.refinement=0;p.meshing.size=.008;const m=meshProject(p),expected=kind==='hole'?.006-Math.abs(p.regions[1].points.reduce((s,a,i)=>{const b=p.regions[1].points[(i+1)%24];return s+a[0]*b[1]-a[1]*b[0];},0)/2):.006;near(m.area,expected,1e-12);assert.ok(m.maxEdge<.011);assert.ok(m.qualityPasses>0);if(kind==='inclusion')assert.ok(m.triangles.some(t=>t.region==='insert'));}
});
test('local edge and region sizing increase density at the assigned location while preserving area',()=>{
  const p=example('plate');p.refinement=0;p.meshing.size=.015;const coarse=meshProject(p);p.meshing.local=[{id:'local',size:.002,distance:.02,edges:captureEdges(p,new Set(['domain:3']))}];const local=meshProject(p);near(local.area,coarse.area,1e-12);const left=local.points.filter(pt=>pt[0]<.015).length,right=local.points.filter(pt=>pt[0]>.085).length;assert.ok(left>right*3,`${left} versus ${right}`);assert.ok(local.triangles.length>coarse.triangles.length);
  p.meshing.local=[{id:'area',size:.004,distance:.01,region:'domain'}];assert.ok(meshProject(p).triangles.length>local.triangles.length);
});
test('preflight locates conflicting corners, missing scalar reference and deficient mechanical supports',()=>{
  let p=example('plate');p.regions[0].boundaries.electrostatic[0]={type:'value',value:25};let issues=inspectProject(p);const conflict=issues.find(v=>v.code==='corner-conflict');assert.ok(conflict);assert.equal(conflict.targets.length,2);
  p=example('plate');p.regions[0].boundaries.electrostatic=p.regions[0].points.map(()=>defaultBoundary('electrostatic'));assert.ok(inspectProject(p).some(v=>v.code==='reference'));
  p=example('tension');p.regions[0].boundaries.mechanics[0]=defaultBoundary('mechanics');assert.ok(inspectProject(p).some(v=>v.code==='rigid-body'));
});
test('preflight highlights invalid geometry and blocks stale local mesh references',()=>{
  const p=example();p.regions[0].points=[[0,0],[.1,.06],[0,.06],[.1,0]];assert.ok(inspectProject(p).find(v=>v.code==='geometry').targets.length>=2);
  const q=example();q.meshing.local=[{id:'gone',size:.001,distance:.01,edges:captureEdges(q,new Set(['domain:0']))}];q.regions[0].points[0][0]=.001;assert.ok(inspectProject(q).some(v=>v.code==='stale-mesh'&&v.severity==='error'));
});
test('flow preflight reports missing outflow, unsupported Reynolds and ambiguous fluid interiors',()=>{
  let p=example('channel');p.regions[0].boundaries.flow[1]=defaultBoundary('flow');assert.ok(inspectProject(p).some(v=>v.code==='flow-outlet'));p=example('channel');p.flow.model='stokes';p.regions[0].boundaries.flow[3].x=1;assert.ok(inspectProject(p).some(v=>v.code==='reynolds'));p=example('inclusion');p.mode='flow';assert.ok(inspectProject(p).some(v=>v.code==='flow-material'));
});
test('P2 mechanics exactly reproduces a quadratic displacement with a constant volume force',()=>{
  const p=example('tension'),r=p.regions[0],A=.001,L=.1;p.refinement=0;p.meshing.size=1;p.mechanics.order=2;r.poisson=0;r.bodyX=2*r.young*A;r.boundaries.mechanics=r.points.map(()=>defaultBoundary('mechanics'));r.boundaries.mechanics[1]={type:'fixed',x:0,y:0,value:0};r.boundaries.mechanics[3]={type:'fixed',x:0,y:0,value:0};
  const out=solve(p);assert.equal(out.mesh.triangles.length,2);assert.equal(out.displacementCells[0].length,6);for(const [x,y] of [[.025,.012],[.05,.03],[.075,.05]]){const f=probe(out,[x,y]).field;near(f.vector[0],A*x*(L-x)*1000,1e-11);near(f.stress[0],r.young*A*(L-2*x),.001);}assert.ok(out.balanceRelative<1e-9);near(out.applied[0],r.bodyX*.006*p.depth,1e-8);
  const csv=resultCSV(p,out);assert.match(csv,/Knoten_6/);assert.match(csv,/Elementschwerpunkt/);assert.doesNotMatch(csv,/NaN|Infinity/);
});
test('quadratic mechanics resolves a slender cantilever bending case on the same coarse mesh',()=>{
  const results=[];for(const order of [1,2]){const p=example('tension'),r=p.regions[0];p.mechanics.order=order;p.meshing.mode='uniform';p.refinement=2;r.points=[[0,0],[.1,0],[.1,.01],[0,.01]];r.poisson=0;r.bodyY=-1000;r.boundaries.mechanics=r.points.map(()=>defaultBoundary('mechanics'));r.boundaries.mechanics[3]={type:'fixed',x:0,y:0,value:0};results.push(Math.abs(probe(solve(p),[.1,.005]).field.vector[1]));}
  const beam=1000*.01*.01*.1**4/(8*70e9*(.01*.01**3/12))*1000;assert.ok(Math.abs(results[1]/beam-1)<.02);assert.ok(Math.abs(results[0]/beam-1)>.5);
});
test('mesh comparison supports nonnested quality meshes without losing signed vectors',()=>{
  const p=example('tension');p.refinement=0;p.meshing.size=.016;const a=solve(p);p.meshing.size=.009;const b=solve(p),delta=compareMeshes(a,b);assert.ok(delta.maxDifference<1e-9);assert.ok(delta.vectorMaxDifference<1e-9);
});
test('block-preconditioned flow retains the reference solution and reduces obstacle solver iterations',()=>{
  const p=example('obstacle');p.meshing.mode='uniform';const r=solve(p);assert.ok(r.iterations<1500,`${r.iterations} iterations`);assert.ok(r.balanceRelative<1e-8);assert.ok(r.relativeResidual<2e-7);assert.equal(probe(r,[.04,.01]),null);for(let n=0;n<r.velocityPoints.length;n++)if(p.regions[1].points.some((a,i)=>onSegment(r.velocityPoints[n],a,p.regions[1].points[(i+1)%16])))near(Math.hypot(...r.velocity[n]),0,1e-12);
});
test('project migration retains the old uniform/P1 behavior, v3 retains quality settings and rejects malformed references',()=>{
  for(const version of [1,2]){const p=example('plate');p.version=version;const r=readProject(JSON.stringify(p));assert.equal(r.version,4);assert.equal(r.meshing.mode,'uniform');assert.equal(r.mechanics.order,1);}
  const p=example();p.meshing.local=[{id:'local',size:.001,distance:.02,edges:captureEdges(p,new Set(['domain:0']))}];const r=readProject(JSON.stringify(p));assert.deepEqual(r.meshing,p.meshing);p.meshing.local[0].edges[0].edge=-1;assert.throws(()=>readProject(JSON.stringify(p)),/Kantenreferenz/);
});
test('SVG shows multiple selected edges and true vector BC symbols in the exported state',()=>{
  const p=example('tension'),r=solve(p),svg=svgDocument(render(p,{result:r,selection:new Set(['domain:0','domain:3']),display:'gradient',deformation:1000,showMesh:true}));assert.ok((svg.match(/stroke="#d2551c"/g)||[]).length>=2);assert.match(svg,/data-bc-symbol="roller-x"/);assert.match(svg,/data-bc-symbol="traction"/);assert.doesNotMatch(svg,/<image|NaN|Infinity/);
});
