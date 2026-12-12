import test from 'node:test';
import assert from 'node:assert/strict';
import {example,readProject,defaultBoundary} from '../Simulation/Feldlabor/project.js';
import {solve,probe,compareMeshes} from '../Simulation/Feldlabor/solver.js';
import {onSegment} from '../Simulation/Feldlabor/geometry.js';
import {render,svgDocument} from '../Simulation/Feldlabor/render.js';
import {resultCSV,vectorReport} from '../Simulation/Feldlabor/results.js';
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} ± ${tol}`);
test('uniaxial stress patch: strain, stress, displacement and force balance match the analytical solution',()=>{
  const p=example('tension'),r=solve(p),at=probe(r,[.075,.045]),E=p.regions[0].young,nu=p.regions[0].poisson;
  near(at.field.stress[0],1e6,.001);near(at.field.stress[1],0,.001);near(at.field.stress[2],0,.001);near(at.field.stress[3],0);near(at.field.strain[0],1e6/E,1e-12);near(at.field.strain[1],-nu*1e6/E,1e-12);
  near(at.field.vector[0],1e6/E*.075*1000,1e-10);near(at.field.vector[1],-nu*1e6/E*.045*1000,1e-10);near(r.reaction[0],-600,1e-6);assert.ok(r.balanceRelative<1e-8);assert.ok(Math.abs(r.momentBalance)<1e-7);
});
test('plane strain includes out-of-plane stress in the three-dimensional von Mises invariant',()=>{
  const p=example('tension');p.mechanics.assumption='plane-strain';const r=solve(p),f=probe(r,[.05,.03]).field;
  near(f.stress[3],.3e6,.001);near(f.indicator,Math.sqrt(1-.3+.3**2),1e-8);near(f.strain[0],(1-.3**2)*1e6/70e9,1e-12);
});
test('pure shear patch exercises both displacement components and cross stiffness',()=>{
  const p=example('tension'),bc=p.regions[0].boundaries.mechanics;bc[0]={type:'fixed',x:0,y:0,value:0};bc[1]={type:'traction',x:0,y:1e6,value:0};bc[2]={type:'traction',x:1e6,y:0,value:0};bc[3]={type:'traction',x:0,y:-1e6,value:0};
  const r=solve(p),f=probe(r,[.05,.03]).field;near(f.stress[0],0,.002);near(f.stress[1],0,.002);near(f.stress[2],1e6,.002);near(f.indicator,Math.sqrt(3),1e-8);assert.ok(r.balanceRelative<1e-8);
});
test('distributed body forces and load moments balance the support reactions',()=>{
  const p=example('tension'),outer=p.regions[0];outer.boundaries.mechanics=outer.points.map(()=>defaultBoundary('mechanics'));outer.boundaries.mechanics[3]={type:'fixed',x:0,y:0,value:0};outer.bodyY=-1000;const r=solve(p);near(r.applied[1],-.006*p.depth*1000,1e-12);near(r.reaction[1],-r.applied[1],1e-8);assert.ok(r.balanceRelative<1e-7);assert.ok(Math.abs(r.momentBalance)<1e-8);
});
test('mechanics rejects missing constraints, a free rigid-body translation and near-incompressibility',()=>{
  let p=example('tension');p.regions[0].boundaries.mechanics=p.regions[0].points.map(()=>defaultBoundary('mechanics'));assert.throws(()=>solve(p),/Starrkörper/);
  p=example('tension');p.regions[0].boundaries.mechanics[0]=defaultBoundary('mechanics');assert.throws(()=>solve(p),/Starrkörper/);
  p=example('tension');p.regions[0].poisson=.499;assert.throws(()=>solve(p),/inkompressible/);
});
test('Poiseuille channel: quadratic velocity and linear pressure reproduce the exact steady Navier-Stokes solution',()=>{
  const p=example('channel'),r=solve(p),H=.02,L=.1,U=.002,mu=p.flow.viscosity;
  for(const [x,y] of [[.025,.005],[.05,.01],[.075,.015]]){const at=probe(r,[x,y]);near(at.field.vector[0],4*U*y*(H-y)/H**2,1e-10);near(at.field.vector[1],0,1e-10);near(at.value,8*mu*U/H**2*(L-x),1e-10);}
  near(r.inflow,2/3*U*H*p.depth,1e-15);near(r.outflow,r.inflow,1e-15);assert.ok(r.balanceRelative<1e-8);assert.ok(r.relativeResidual<1e-7);assert.ok(r.divergenceRMS<1e-7);
});
test('a pressure reference offset does not change velocities or pressure differences',()=>{
  const p=example('channel');p.regions[0].boundaries.flow[1].value=1000;const r=solve(p);near(probe(r,[.05,.01]).field.vector[0],.002,1e-10);near(probe(r,[.05,.01]).value,1000+.000036,1e-9);
});
test('Stokes limit matches the slow analytical channel solution',()=>{
  const p=example('channel');p.flow.model='stokes';p.regions[0].boundaries.flow[3].x=.00005;const r=solve(p);near(probe(r,[.05,.01]).field.vector[0],.00005,1e-11);assert.ok(r.reynolds<=1);assert.equal(r.nonlinearIterations,1);
});
test('stationary quiescent closed fluid has zero velocity and a pressure gauge',()=>{
  const p=example('channel');p.regions[0].boundaries.flow=p.regions[0].points.map(()=>defaultBoundary('flow'));const r=solve(p);near(r.speedMax,0);near(r.min,0);near(r.max,0);near(r.balance,0);
});
test('flow rejects unbalanced closed inflow, unsupported Reynolds numbers and ambiguous interior materials',()=>{
  let p=example('channel');p.regions[0].boundaries.flow[1]=defaultBoundary('flow');assert.throws(()=>solve(p),/massenausgeglichen/);
  p=example('channel');p.flow.model='stokes';p.regions[0].boundaries.flow[3].x=1;assert.throws(()=>solve(p),/Reynolds/);
  p=example('channel');p.flow.model='stokes';assert.throws(()=>solve(p),/Reynolds/);
  p=example('inclusion');p.mode='flow';assert.throws(()=>solve(p),/Innenmaterialien/);
});
test('flow around an obstacle keeps the quadratic wall velocities zero and closes the mass balance',()=>{
  const p=example('obstacle'),r=solve(p),hole=p.regions[1];assert.equal(probe(r,[.04,.01]),null);assert.ok(r.nonlinearIterations>2);assert.ok(r.speedMax>.002);assert.ok(r.relativeResidual<2e-6);assert.ok(r.balanceRelative<1e-6);
  for(let n=0;n<r.velocityPoints.length;n++)if(hole.points.some((a,i)=>onSegment(r.velocityPoints[n],a,hole.points[(i+1)%hole.points.length])))near(Math.hypot(...r.velocity[n]),0,1e-12);
});
test('project version 1 migrates without mixing module settings; version 3 preserves vector boundary data',()=>{
  const p=example();p.version=1;delete p.mechanics;delete p.flow;for(const r of p.regions){delete r.boundaries.mechanics;delete r.boundaries.flow;delete r.young;delete r.poisson;delete r.bodyX;delete r.bodyY;}const migrated=readProject(JSON.stringify(p));assert.equal(migrated.version,4);near(solve(migrated).max,100);
  const loaded=readProject(JSON.stringify(example('channel')));assert.equal(loaded.regions[0].boundaries.flow[3].profile,'parabolic');near(probe(solve(loaded),[.05,.01]).field.vector[0],.002,1e-10);
});
test('mechanical mesh comparison checks signed vectors as well as displacement magnitudes',()=>{
  const p=example('tension'),a=solve(p);p.refinement++;const b=solve(p),delta=compareMeshes(a,b);assert.ok(delta.vectorMaxDifference<1e-9);assert.equal(delta.vectorUnit,'mm');
});
test('vector exports carry correct quantities, units, method and deformation factor',()=>{
  for(const kind of ['tension','channel']){const p=example(kind),r=solve(p),csv=resultCSV(p,r),svg=svgDocument(render(p,{result:r,display:'gradient',deformation:1000}));assert.doesNotMatch(svg,/<image|NaN|Infinity/);assert.doesNotMatch(csv,/NaN|Infinity/);assert.match(svg,/<polygon/);assert.ok(vectorReport(p,r).length>100);if(kind==='tension'){assert.match(csv,/Von_Mises_MPa/);assert.ok(svg.includes('σᵥ (MPa)'));assert.ok(svg.includes('Verformte Kontur × 1.000'));const colors=[...svg.matchAll(/<polygon[^>]*fill="(rgb\([^"]+\))"/g)].map(m=>m[1]);assert.equal(new Set(colors).size,1,'roundoff must not create spurious stress colors');}else{assert.match(csv,/P2-Geschwindigkeitsknoten/);assert.match(csv,/Druck_Pa/);assert.match(svg,/CFD/);assert.match(svg,/\|v\| \(mm\/s\)/);}}
});
