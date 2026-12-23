import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../Simulation/Feldlabor/project.js';
import {meshProject} from '../Simulation/Feldlabor/geometry.js';
import {FLOW_DOF_LIMIT,FLOW_DOF_NOTICE} from '../Simulation/Feldlabor/flow.js';
import {inspectProject} from '../Simulation/Feldlabor/model-check.js';
import {solve,probe} from '../Simulation/Feldlabor/solver.js';

const coupledDofs=mesh=>{
  const edges=new Set(mesh.triangles.flatMap(t=>t.nodes.map((a,i)=>[a,t.nodes[(i+1)%3]].sort((a,b)=>a-b).join(':'))));
  return 3*mesh.points.length+2*edges.size;
};
const near=(actual,expected,tol,label)=>assert.ok(Math.abs(actual-expected)<=tol,`${label}: ${actual} != ${expected} (+/- ${tol})`);

test('extended CFD resource limit: analytical stationary channel close to the new cap',()=>{
  const p=example('channel-re100');
  // Keep the new reference geometry but choose a physical Stokes inlet (Re_mean=0.5).
  // The accurately representable parabolic velocity profile and linear pressure give
  // reference values independent of the fine mesh; this is a capacity/convergence test,
  // not a claim that arbitrary 18,000-unknown nonlinear models will converge.
  p.flow.model='stokes';
  const H=.02,L=.1,U=.0005625,mu=p.flow.viscosity;
  p.regions[0].boundaries.flow[3].x=U;
  p.meshing.size=.0065;
  const mesh=meshProject(p),dofs=coupledDofs(mesh),issues=inspectProject(p,mesh);
  assert.equal(FLOW_DOF_LIMIT,18000);
  assert.ok(dofs>9000&&dofs>FLOW_DOF_LIMIT*.9&&dofs<=FLOW_DOF_LIMIT,`unexpected fine-channel size ${dofs}`);
  assert.ok(issues.some(i=>i.code==='large-flow-model'&&i.severity==='warning'));
  assert.ok(!issues.some(i=>i.severity==='error'));
  const start=performance.now(),progress=[],r=solve(p,s=>progress.push(s));
  assert.equal(2*r.velocityPoints.length+r.mesh.points.length,dofs);
  assert.ok(progress.some(s=>s.includes('Großes Strömungsmodell')));
  assert.ok(r.relativeResidual<2e-6&&r.balanceRelative<1e-6);
  assert.ok(r.mesh.minAngle>=8);
  near(r.reynolds,.5,1e-10,'mean Reynolds number');
  let maxVelocityError=0,maxPressureError=0;
  for(const x of [.025,.05,.075])for(const y of [.004,.01,.016]){
    const at=probe(r,[x,y]),u=4*U*y*(H-y)/H**2,pressure=8*mu*U*(L-x)/H**2;
    maxVelocityError=Math.max(maxVelocityError,Math.abs(at.field.vector[0]-u),Math.abs(at.field.vector[1]));
    maxPressureError=Math.max(maxPressureError,Math.abs(at.value-pressure));
    near(at.field.vector[0],u,1e-8,'velocity x');near(at.field.vector[1],0,1e-8,'velocity y');near(at.value,pressure,1e-8,'pressure');
  }
  near(r.inflow,2/3*U*H*p.depth,1e-12,'inflow');near(r.outflow,r.inflow,1e-12,'outflow');
  console.log(`Fine channel: ${dofs} DOF, ${r.mesh.triangles.length} triangles, ${(performance.now()-start).toFixed(0)} ms, max velocity error ${maxVelocityError}, max pressure error ${maxPressureError}, mass imbalance ${r.balanceRelative}, residual ${r.relativeResidual}.`);
});

test('above the new CFD cap, model check and solver agree on rejection; coarse mesh has no large-model warning',()=>{
  const p=example('channel-re100');
  let mesh=meshProject(p);
  assert.ok(coupledDofs(mesh)<=FLOW_DOF_NOTICE);
  assert.ok(!inspectProject(p,mesh).some(i=>i.code==='large-flow-model'||i.code==='mesh-limit'));
  p.refinement=5;
  mesh=meshProject(p);
  assert.ok(coupledDofs(mesh)>FLOW_DOF_LIMIT);
  const issues=inspectProject(p,mesh);
  assert.ok(issues.some(i=>i.code==='mesh-limit'&&i.severity==='error'&&i.message.includes('18.000')));
  assert.ok(!issues.some(i=>i.code==='large-flow-model'));
  assert.throws(()=>solve(p),/überschreitet die Grenze von 18\.000/);
});
