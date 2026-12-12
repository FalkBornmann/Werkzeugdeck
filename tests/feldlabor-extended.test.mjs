import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {example,region,readProject} from '../Simulation/Feldlabor/project.js';
import {solve,probe} from '../Simulation/Feldlabor/solver.js';
import {meshProject} from '../Simulation/Feldlabor/geometry.js';
import {flowReference} from '../Simulation/Feldlabor/flow-reference.js';
import {applyBody} from '../Simulation/Feldlabor/bodies.js';
import {fromSI,toSI,unitFactor} from '../Simulation/Feldlabor/units.js';
import {resultCSV} from '../Simulation/Feldlabor/results.js';
import {render,svgDocument} from '../Simulation/Feldlabor/render.js';
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,a+' versus '+b);
test('SI conversion round trips and switching displayed units leaves the physical model unchanged',()=>{
  const p=example('channel');assert.equal(fromSI(p,'velocity',.002),2);assert.equal(toSI(p,'velocity',2),.002);near(fromSI(p,'viscosity',1.8e-5),18,1e-10);
  const a=solve(p);p.units={...p.units,length:'m',velocity:'m/s',pressure:'kPa',viscosity:'mPa·s',time:'ms'};const b=solve(p);near(probe(a,[.05,.01]).field.vector[0],probe(b,[.05,.01]).field.vector[0],1e-13);near(fromSI(p,'time',.1),100,1e-10);assert.equal(unitFactor(p,'length'),1);assert.deepEqual(readProject(JSON.stringify(p)).units,p.units);
  const svg=svgDocument(render(p,{result:b,display:'gradient'}));assert.ok(svg.includes('|v| (m/s)'));assert.ok(svg.includes('x (m)'));assert.doesNotMatch(svg,/NaN|Infinity|<image/);
});
test('Reynolds reference uses mean inlet speed and object/channel length without changing the solved field',()=>{
  const p=example('obstacle'),ref=flowReference(p);near(ref.length,.006,1e-12);near(ref.speed,.002*2/3,1e-12);near(ref.reynolds,.5333333333333,1e-10);
  p.flow.referenceKind='custom';p.flow.referenceLength=.1;near(flowReference(p).reynolds,8.8888888888889,1e-10);const q=example('channel');near(flowReference(q).length,.02,1e-12);
});
test('Navier–Stokes supports a fully developed channel at Re 1000 and retains the exact Poiseuille profile',()=>{
  const p=example('channel');p.regions[0].boundaries.flow[3].x=1.125;const r=solve(p);near(r.reynolds,1000,1e-8);near(probe(r,[.05,.01]).field.vector[0],1.125,1e-8);near(probe(r,[.05,.005]).field.vector[0],1.125*.75,1e-8);near(r.max,8*p.flow.viscosity*1.125/.02**2*.1,1e-8);assert.ok(r.balanceRelative<1e-8);
});
test('quality repair removes sub-eight-degree triangles from the obstacle across coarse and fine meshes',()=>{
  for(const refinement of [0,1,3]){const p=example('obstacle');p.refinement=refinement;const m=meshProject(p);assert.ok(m.minAngle>=19.9,refinement+': '+m.minAngle);assert.ok(m.qualityInserted>0);near(m.area,.002-Math.abs(p.regions[1].points.reduce((s,a,i)=>{const b=p.regions[1].points[(i+1)%16];return s+a[0]*b[1]-a[1]*b[0];},0)/2),1e-12);}
});
test('separate electrodes and a neutral floating conductor have equipotential surfaces and balanced charge',()=>{
  let p=example('electrodes');const r=region('float','Potentialfreier Leiter','void',[[.055,.035],[.065,.035],[.065,.045],[.055,.045]]);p.regions.push(r);p=applyBody(p,'float','floating',0,0);const result=solve(p),floating=result.conductorResults.find(c=>c.region==='float');assert.ok(floating.potential>490&&floating.potential<510);assert.ok(Math.abs(floating.charge)<1e-18);assert.ok(result.balanceRelative<1e-8);assert.equal(probe(result,[.06,.04]),null);
  const csv=resultCSV(p,result);assert.match(csv,/Koerper;Potential_V;Ladung_C/);assert.match(csv,/float;/);const restored=readProject(JSON.stringify(p));assert.equal(restored.version,4);assert.deepEqual(restored.regions[2].conductor,p.regions[2].conductor);
});
test('a prescribed floating charge is enforced and ground/far outer boundaries remain distinct models',()=>{
  let p=example('electrodes');p=applyBody(p,'electrode','floating',0,1e-11);const a=solve(p);near(a.conductorResults.find(c=>c.region==='electrode').charge,1e-11,1e-18);assert.ok(a.balanceRelative<1e-7);
  p=example('electrodes');p.electrostatic.outer='ground';const ground=solve(p);near(probe(ground,[.06,0]).value,0,1e-12);p.electrostatic.outer='far';const far=solve(p);assert.ok(far.outerOut>0);assert.ok(far.balanceRelative<1e-7);assert.ok(Math.abs(ground.conductorResults[0].charge-far.conductorResults[0].charge)>1e-11);
});
test('implicit transient flow stores actual times and closes mass balance while the inlet ramps up',()=>{
  const p=example('channel');p.refinement=1;Object.assign(p.flow,{analysis:'transient',duration:.08,timeStep:.02,ramp:.04});const r=solve(p);assert.equal(r.analysis,'transient');assert.ok(r.frames.length>=3);near(r.frames[0].time,0,1e-12);near(r.frames.at(-1).time,.08,1e-12);for(let i=1;i<r.frames.length;i++){assert.ok(r.frames[i].time>r.frames[i-1].time);assert.ok(r.frames[i].balanceRelative<1e-6);}assert.ok(r.frames[0].speedMax<r.frames.at(-1).speedMax);assert.match(resultCSV(p,r),/Simulationszeit_s=0.08/);
});
test('a developed exact channel remains stationary under BE/BDF2 time integration',()=>{
  const p=example('channel');p.refinement=1;Object.assign(p.flow,{analysis:'transient',duration:.06,timeStep:.02,ramp:0,initial:'developed',adaptive:false});const r=solve(p);for(const frame of r.frames){const at=probe({...r,...frame},[.05,.01]);near(at.field.vector[0],.002,1e-10);near(at.field.vector[1],0,1e-10);}assert.equal(r.steps,3);assert.equal(r.rejectedSteps,0);
});

test('the exact 2D channel remains available at Re 2300',()=>{
 const p=example('channel');p.regions[0].boundaries.flow[3].x=2.5875;const r=solve(p);near(r.reynolds,2300,1e-8);near(probe(r,[.05,.01]).field.vector[0],2.5875,1e-8);near(r.max,8*p.flow.viscosity*2.5875/.02**2*.1,1e-8);assert.ok(r.balanceRelative<1e-8);
});
test('all Feldlabor controls have unique HTML IDs',()=>{
 const html=readFileSync(new URL('../Simulation/Feldlabor/index.html',import.meta.url),'utf8'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
});
