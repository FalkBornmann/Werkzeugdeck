import test from 'node:test';
import assert from 'node:assert/strict';
import {example,readProject} from '../Simulation/Feldlabor/project.js';
import {solve,probe} from '../Simulation/Feldlabor/solver.js';
import {runFieldJob} from '../Simulation/Feldlabor/worker.js';

const near=(actual,expected,tol,label='')=>assert.ok(Math.abs(actual-expected)<=tol,`${label}: ${actual} != ${expected} (+/- ${tol})`);

const flowQuality=r=>{
  assert.ok(r.mesh.minAngle>=8);
  // The default teaching examples should remain quick to run; this is not
  // the CFD solver's hard resource limit.
  assert.ok(2*r.velocityPoints.length+r.mesh.points.length<=3000);
  assert.ok(r.relativeResidual<2e-6);assert.ok(r.balanceRelative<1e-6);
};

test('channel-re100: fully developed 2D Poiseuille flow, analytical velocity and pressure',()=>{
  const p=readProject(JSON.stringify(example('channel-re100'))),r=solve(p);
  assert.equal(p.mode,'flow');assert.equal(p.units.velocity,'m/s');assert.equal(p.flow.analysis,'stationary');assert.equal(p.flow.model,'navier-stokes');
  assert.equal(p.flow.referenceKind,'channel');assert.equal(p.flow.referenceSpeed,'mean');
  const H=.02,L=.1,U=.1125,mu=p.flow.viscosity;
  assert.equal(p.regions[0].boundaries.flow[3].profile,'parabolic');near(p.regions[0].boundaries.flow[3].x,U,1e-12);
  near(r.reynolds,100,1e-9);near(r.reference.length,H,1e-12);near(r.reference.speed,.075,1e-12);
  for(const x of [.025,.05,.075])for(const y of [.004,.01,.016]){
    const at=probe(r,[x,y]);
    near(at.field.vector[0],4*U*y*(H-y)/H**2,1e-7,'velocity x');near(at.field.vector[1],0,1e-7,'velocity y');
    near(at.value,8*mu*U*(L-x)/H**2,1e-8,'pressure');
  }
  near(r.inflow,2/3*U*H*p.depth,1e-10,'volume inflow');near(r.outflow,r.inflow,1e-10,'volume outflow');
  flowQuality(r);
});

test('obstacle-re20: confined 2D cylinder with no slip, flow balance and local acceleration',()=>{
  const p=readProject(JSON.stringify(example('obstacle-re20'))),r=solve(p),body=p.regions[1];
  assert.equal(p.mode,'flow');assert.equal(p.units.velocity,'m/s');assert.equal(p.flow.analysis,'stationary');assert.equal(p.flow.model,'navier-stokes');
  assert.equal(p.flow.referenceKind,'obstacle');assert.equal(p.flow.referenceBody,'obstacle');assert.equal(p.flow.referenceSpeed,'mean');
  assert.equal(body.role,'void');assert.ok(body.points.every(([x,y])=>Math.abs(Math.hypot(x-.04,y-.01)-.003)<1e-12));
  assert.ok(body.boundaries.flow.every(b=>b.type==='wall'));
  assert.equal(p.regions[0].boundaries.flow[3].profile,'parabolic');near(p.regions[0].boundaries.flow[3].x,.075,1e-12);
  near(r.reynolds,20,1e-9);near(r.reference.length,.006,1e-12);near(r.reference.speed,.05,1e-12);
  near(r.inflow,1e-5,1e-10);near(r.outflow,r.inflow,1e-10);
  assert.equal(probe(r,[.04,.01]),null);assert.ok(r.speedMax>.075,'local acceleration around the cylinder');
  for(const point of body.points){const at=probe(r,point);assert.ok(at);near(at.field.indicator,0,1e-8,'no slip');}
  // The domain is finite, with 30% blockage. These are engineering sanity
  // bounds, not experimental or analytical reference values for drag/pressure.
  const drop=probe(r,[.025,.01]).value-probe(r,[.075,.01]).value;
  assert.ok(drop>.004&&drop<.007,'plausible pressure loss');flowQuality(r);
});

test('heat-plate: one-dimensional wall has known midpoint and heat flux',()=>{
  const p=readProject(JSON.stringify(example('heat-plate'))),r=solve(p),at=probe(r,[.05,.03]);
  assert.equal(p.mode,'heat');assert.equal(p.regions[0].k,2);near(at.value,60,1e-6,'midpoint');near(at.field.vector[0],1600,1e-4,'heat flux x');near(at.field.vector[1],0,1e-4,'heat flux y');assert.ok(r.balanceRelative<1e-8);
});

test('parallel-plates: finite air domain, physical dimensions and saved adaptive defaults',()=>{
  const p=readProject(JSON.stringify(example('parallel-plates')));
  assert.equal(p.mode,'electrostatic');assert.equal(p.meshing.strategy,'adaptive');assert.equal(p.refinement,2);
  assert.equal(p.depth,.01);assert.equal(p.regions.length,3);assert.equal(p.electrostatic.outer,'insulated');
  const [air,left,right]=p.regions;
  assert.equal(air.epsilonR,1);assert.ok(air.boundaries.electrostatic.every(b=>b.type==='insulated'));
  assert.equal(left.conductor.kind,'voltage');assert.equal(left.conductor.potential,100);assert.equal(right.conductor.kind,'ground');
  assert.ok([left,right].every(r=>r.role==='void'&&r.boundaries.electrostatic.every(b=>b.type==='value'&&b.value===r.conductor.potential)));
  const rightEdge=Math.max(...left.points.map(v=>v[0])),leftEdge=Math.min(...right.points.map(v=>v[0]));
  near(leftEdge-rightEdge,.008,1e-12,'plate gap');
});

test('parallel-plates: adaptive field resolves the near-uniform centre and finite plate fringing',()=>{
  const p=example('parallel-plates'),{study,result:r}=runFieldJob({action:'solve',project:p});
  assert.equal(study.status,'target');assert.ok(study.steps.length>=2);
  const first=study.steps[0].summary,last=study.steps.at(-1).summary;
  for(const s of study.steps){assert.ok(s.summary.minAngle>=8);assert.ok(s.summary.triangles<=p.meshing.adaptive.maxElements);assert.ok(s.result.relativeResidual<1e-8);assert.ok(s.result.balanceRelative<1e-6);}
  assert.ok(last.estimatedRelative<=p.meshing.adaptive.tolerance);assert.ok(last.estimatedRelative<first.estimatedRelative);
  assert.ok(last.nearSize<last.farSize);assert.ok(last.capacitance>0);assert.ok(Math.abs(last.capacitance/first.capacitance-1)<.02);
  const at=probe(r,[.05,.04]);
  near(at.value,50,.5,'centre potential');near(at.field.vector[0],100/.008,250,'centre field');near(at.field.vector[1],0,250,'transverse centre field');
  // Finite rounded conductors and a finite insulated outer boundary: do not
  // compare integrated capacitance to the infinite parallel-plate formula.
  assert.equal(probe(r,[.0445,.04]),null);assert.equal(probe(r,[.0555,.04]),null);
});

test('tension-hole: physically distinct clamp, traction, free bore; force and stress quality checks',()=>{
  const p=readProject(JSON.stringify(example('tension-hole'))),[plate,bore]=p.regions;
  assert.equal(p.mode,'mechanics');assert.equal(p.meshing.strategy,'geometry');assert.equal(p.mechanics.assumption,'plane-stress');
  assert.equal(plate.young,70e9);assert.equal(plate.poisson,.3);assert.equal(plate.boundaries.mechanics[3].type,'fixed');assert.equal(plate.boundaries.mechanics[1].type,'traction');assert.equal(plate.boundaries.mechanics[1].x,1e6);
  assert.ok([0,2].every(i=>plate.boundaries.mechanics[i].type==='free'));assert.ok(bore.boundaries.mechanics.every(b=>b.type==='free'));
  assert.ok(bore.points.every(([x,y])=>Math.abs(Math.hypot(x-.05,y-.03)-.005)<1e-12));
  const r=solve(p),hole=probe(r,[.05,.036]),far=probe(r,[.08,.03]);
  assert.equal(probe(r,[.05,.03]),null);assert.ok(r.mesh.minAngle>=8);assert.ok(r.relativeResidual<1e-8);assert.ok(r.balanceRelative<1e-6);
  near(r.applied[0],1e6*.06*.01,1e-5,'nominal force');near(r.reaction[0],-600,.001,'reaction');near(r.reaction[1],0,.001,'transverse reaction');
  near(far.field.stress[0],1e6,1e5,'far-field nominal stress');assert.ok(hole.field.vonMises>1.5*far.field.vonMises,'stress concentration next to the bore');
  // Stress is probed 1 mm outside the theoretical radius; a finite plate with
  // a clamped end is not the infinite-plate Kirsch solution, and a smoothed
  // maximum is not an independent reference. Check local mesh sensitivity.
  p.refinement++;const fine=solve(p),fineHole=probe(fine,[.05,.036]);
  assert.ok(fine.mesh.triangles.length>r.mesh.triangles.length);assert.ok(fine.balanceRelative<1e-6);
  assert.ok(Math.abs(fineHole.field.vonMises/hole.field.vonMises-1)<.08,'probe too mesh-sensitive');
});
