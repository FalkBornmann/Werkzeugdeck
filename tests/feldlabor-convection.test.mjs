import test from 'node:test';
import assert from 'node:assert/strict';
import {airAtFilmTemperature,verticalPlateConvection,planarWallReference,inspectConvectionEdges} from '../Simulation/Feldlabor/convection.js';
import {example,region,readProject} from '../Simulation/Feldlabor/project.js';
import {solve,probe} from '../Simulation/Feldlabor/solver.js';
import {validateGeometry} from '../Simulation/Feldlabor/geometry.js';

const near=(actual,expected,tol)=>assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tol,`${actual} != ${expected} (±${tol})`);
const sample={height:.5,surfaceTemperature:60,ambientTemperature:20};

test('vertical free convection: independent arithmetic with rounded film properties',()=>{
  const c=verticalPlateConvection(sample);
  // Independent hand check: at 313.15 K, rho=1.1272 kg/m³,
  // mu=19.086 µPa s, k=.027264 W/(m K), cp=1007 J/(kg K).
  // nu≈1.6932e-5 m²/s; alpha≈2.402e-5 m²/s. From Gr and Pr,
  // Ra≈3.8515e8, Churchill–Chu Nu≈91.61 and h≈4.995 W/(m² K).
  // Tolerances allow the rounded independent property and dimensionless values,
  // rather than claiming the empirical correlation has this physical accuracy.
  near(c.filmTemperature,313.15,1e-10);near(c.rho,1.1272,3e-5);near(c.mu,19.086e-6,1e-10);near(c.k,.027264,1e-6);near(c.cp,1007,0);
  near(c.nu,1.6932e-5,1e-9);near(c.alpha,2.402e-5,2e-9);near(c.Pr,.705,1e-4);near(c.Gr,5.4635e8,1e5);near(c.Ra,3.8515e8,1e5);near(c.Nu,91.61,.01);near(c.h,4.995,.002);near(c.qOut,199.8,.08);
  assert.equal(c.pressure,101325);assert.equal(c.warnings.length,1);
});

test('zero buoyancy, nonphysical data and the conservative correlation limits are explicit',()=>{
  const hot=verticalPlateConvection(sample),cold=verticalPlateConvection({...sample,surfaceTemperature:20,ambientTemperature:60});
  near(hot.h,cold.h,1e-12);near(hot.Ra,cold.Ra,1e-5);near(hot.qOut,-cold.qOut,1e-10);
  assert.equal(verticalPlateConvection({height:.1,surfaceTemperature:25,ambientTemperature:20}).warnings.length,0);
  assert.throws(()=>verticalPlateConvection({...sample,surfaceTemperature:20}),/keinen thermischen Auftrieb/);
  for(const height of [-1,0,NaN,Infinity])assert.throws(()=>verticalPlateConvection({...sample,height}),/Höhe/);
  for(const height of [1e-6,1e4])assert.throws(()=>verticalPlateConvection({...sample,height}),/Rayleigh-Zahl/);
  for(const surfaceTemperature of [-300,Infinity,NaN])assert.throws(()=>verticalPlateConvection({...sample,surfaceTemperature}),/Temperatur|Oberfläche/);
  assert.throws(()=>verticalPlateConvection({...sample,surfaceTemperature:400}),/Filmtemperatur/);
  assert.doesNotThrow(()=>airAtFilmTemperature(250));assert.doesNotThrow(()=>airAtFilmTemperature(400));
  assert.throws(()=>airAtFilmTemperature(249.999),/Filmtemperatur/);assert.throws(()=>airAtFilmTemperature(400.001),/Filmtemperatur/);
  // Correlation accepts height in metres, not millimetres. This factor of 10³
  // would multiply Ra by 10⁹ and is deliberately rejected by the limit.
  assert.throws(()=>verticalPlateConvection({...sample,height:500}),/Rayleigh-Zahl/);
});

test('convection edge inspection rejects invalid and material selections; no automatic physical-height inference',()=>{
  const p=example('convection');
  assert.deepEqual(inspectConvectionEdges(p,new Set(['domain:1'])),{eligible:true,refs:[{region:'domain',edge:1}],suggestedHeight:.06});
  assert.equal(inspectConvectionEdges(p,[{region:'domain',edge:0}]).suggestedHeight,null);
  assert.equal(inspectConvectionEdges(p,new Set(['domain:0','domain:1'])).suggestedHeight,null);
  for(const selection of [new Set(),new Set(['domain:-1']),new Set(['domain:4']),new Set(['missing:0']),new Set(['domain:1','missing:0']),[{region:'domain',edge:1.5}],null])assert.equal(inspectConvectionEdges(p,selection).eligible,false);
  p.regions.push(region('layer','Einlage','material',[[.02,.02],[.04,.02],[.04,.04],[.02,.04]]));
  assert.equal(inspectConvectionEdges(p,new Set(['layer:1'])).eligible,false);
  const mm=inspectConvectionEdges(p,new Set(['domain:1'])).suggestedHeight;p.units.length='m';near(inspectConvectionEdges(p,new Set(['domain:1'])).suggestedHeight,mm,0);
  p.mode='electrostatic';assert.equal(inspectConvectionEdges(p,new Set(['domain:1'])).eligible,false);
});

test('analytic planar wall: series resistances and interface temperatures, with and without fluid films',()=>{
  const layers=[{d:.01,k:.5},{d:.04,k:.1}],reference={layers,leftTemperature:80,rightTemperature:20,hLeft:10,hRight:5};
  // 0.1+0.02+0.4+0.2=.72 m²K/W; q=60/.72=83.333 W/m².
  const r=planarWallReference(reference);near(r.R,.72,1e-12);near(r.U,1/.72,1e-12);near(r.q,83.3333333333,1e-8);near(r.surfaceLeft,71.6666666667,1e-8);near(r.interfaces[0],70,1e-12);near(r.surfaceRight,36.6666666667,1e-8);
  const prescribed=planarWallReference({...reference,hLeft:null,hRight:null});near(prescribed.q,60/.42,1e-10);near(prescribed.surfaceLeft,80,1e-12);near(prescribed.surfaceRight,20,1e-12);
  const swapped=planarWallReference({...reference,leftTemperature:20,rightTemperature:80});near(swapped.q,-r.q,1e-12);near(planarWallReference({...reference,rightTemperature:80}).q,0,0);
  assert.throws(()=>planarWallReference({...reference,hRight:0}),/h rechts/);assert.throws(()=>planarWallReference({...reference,layers:[{d:0,k:.5}]}),/Dicke/);assert.throws(()=>planarWallReference({...reference,layers:[{d:.01,k:-1}]}),/Wärmeleitfähigkeit/);
});

test('calculated h in the real FEM Robin boundary agrees with the independent 1D slab solution',()=>{
  const p=example('convection'),d=.1,k=2,Tleft=100,ambient=20,height=.06;
  const estimate=verticalPlateConvection({height,surfaceTemperature:80,ambientTemperature:ambient});
  p.regions[0].k=k;p.regions[0].boundaries.heat[1]={type:'convection',value:estimate.h,ambient};
  p.refinement=2;
  const r=solve(p),q=(Tleft-ambient)/(d/k+1/estimate.h),Tsurface=ambient+q/estimate.h,A=height*p.depth;
  near(r.min,Tsurface,1e-6);near(probe(r,[.05,.03]).value,(Tleft+Tsurface)/2,1e-6);near(r.convectionOut,q*A,1e-7);near(r.reactions,q*A,1e-7);assert.ok(r.balanceRelative<1e-8);
  const restored=readProject(JSON.stringify(p));near(restored.regions[0].boundaries.heat[1].value,estimate.h,0);assert.equal(restored.regions[0].boundaries.heat[1].ambient,ambient);
});

test('nested radial material interface: two thermal layers agree with logarithmic analytic solution',()=>{
  // Non-touching, nested polygon contours ARE supported by the FEM. This is
  // not a claim that arbitrary touching planar layers can already be imported.
  const p=example(),a=.01,b=.02,c=.04,k1=.5,k2=2,hot=100,cold=20,N=32;
  const circle=r=>Array.from({length:N},(_,i)=>[r*Math.cos(2*Math.PI*i/N),r*Math.sin(2*Math.PI*i/N)]);
  p.mode='heat';p.regions=[region('outer','Außen','domain',circle(c)),region('layer','Innere Schicht','material',circle(b)),region('hole','Innen','void',circle(a))];
  p.regions[0].k=k2;p.regions[1].k=k1;for(const reg of [p.regions[0],p.regions[2]])reg.boundaries.heat=reg.points.map(()=>({type:'value',value:reg.id==='hole'?hot:cold}));
  const scaled=(hot-cold)/(Math.log(b/a)/k1+Math.log(c/b)/k2),referenceQ=2*Math.PI*p.depth*scaled,expectedT=r=>r<=b?hot-scaled*Math.log(r/a)/k1:cold+scaled*Math.log(c/r)/k2;
  p.refinement=2;const coarse=solve(p);p.refinement=3;const fine=solve(p);
  const heat=r=>r.boundaryResults.filter(e=>e.region==='hole').reduce((s,e)=>s+e.reaction,0);
  assert.ok(Math.abs(heat(fine)-referenceQ)<Math.abs(heat(coarse)-referenceQ));near(heat(fine)/referenceQ,1,.012);assert.ok(fine.balanceRelative<1e-8);
  // Polygon approximation + P1 field: target below 0.75 K error at all probes.
  for(const x of [.015,b,.03])near(probe(fine,[x,0]).value,expectedT(x),.75);
});

test('touching planar layers remain an explicit geometry limitation',()=>{
  const p=example('convection');p.regions.push(region('layer','Zweite Schicht','material',[[.05,0],[.09,0],[.09,.06],[.05,.06]]));
  assert.throws(()=>validateGeometry(p),/berühren/);
});
