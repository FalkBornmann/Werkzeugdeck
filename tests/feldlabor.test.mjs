import test from 'node:test';
import assert from 'node:assert/strict';
import {example,region,readProject} from '../Simulation/Feldlabor/project.js';
import {meshProject,validateGeometry} from '../Simulation/Feldlabor/geometry.js';
import {solve,probe,compareMeshes,EPS0} from '../Simulation/Feldlabor/solver.js';
import {readDXF,importProject} from '../Simulation/Feldlabor/imports.js';
import {render,svgDocument} from '../Simulation/Feldlabor/render.js';
const near=(actual,expected,tol=1e-7)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} != ${expected} (±${tol})`);
test('parallel plate: potential, field, charge and energy match the analytical solution',()=>{
  const p=example(),r=solve(p);near(probe(r,[.025,.03]).value,75);near(probe(r,[.025,.03]).field.vector[0],1000,1e-5);
  near(r.boundaryResults.find(b=>b.edge===3).reaction,EPS0*1000*.06*.01,1e-20);
  near(r.energy,.5*EPS0*1000**2*.1*.06*.01,1e-19);assert.ok(r.balanceRelative<1e-8);
});
test('heat conduction and convection match the independent resistance solution',()=>{
  const p=example('convection'),r=solve(p),q=(100-20)/(.1/2+1/25),expectedRight=20+q/25;
  near(r.min,expectedRight);near(r.convectionOut,q*.06*.01);near(r.reactions,r.convectionOut);assert.ok(r.balanceRelative<1e-8);
});
test('positive inward flux heats the left boundary and balances extraction at the right',()=>{
  const p=example();p.mode='heat';p.regions[0].boundaries.heat[3]={type:'flux',value:100};
  const r=solve(p);near(r.max,30);near(r.fluxInput,.06);near(r.reactions,-.06);assert.ok(r.balanceRelative<1e-8);
});
test('positive electrical boundary charge has the documented sign',()=>{
  const p=example();p.regions[0].boundaries.electrostatic[3]={type:'flux',value:EPS0*1000};const r=solve(p);near(r.max,100);near(r.fluxInput,EPS0*1000*.06*.01,1e-20);near(r.reactions,-r.fluxInput,1e-20);
});
test('Robin-only reference gives a uniform ambient temperature',()=>{
  const p=example();p.mode='heat';p.regions[0].boundaries.heat=p.regions[0].points.map(()=>({type:'convection',value:20,ambient:37}));const r=solve(p);near(r.min,37);near(r.max,37);
});
test('uniform source in a square converges to the known Poisson center value and closes its balance',()=>{
  const p=example();p.mode='heat';p.regions=[region('square','Quadrat','domain',[[0,0],[1,0],[1,1],[0,1]])];p.regions[0].source.heat=1;p.regions[0].boundaries.heat=p.regions[0].points.map(()=>({type:'value',value:0}));p.refinement=3;
  const coarse=solve(p);p.refinement=4;const fine=solve(p);const reference=.07367135;
  assert.ok(Math.abs(probe(fine,[.5,.5]).value-reference)<Math.abs(probe(coarse,[.5,.5]).value-reference));near(probe(fine,[.5,.5]).value,reference,.0004);near(fine.reactions,-p.depth,1e-9);assert.ok(fine.balanceRelative<1e-8);assert.ok(compareMeshes(coarse,fine).maxDifference>0);
});
test('uniform subdivision preserves a linear solution at common nodes',()=>{const p=example(),a=solve(p);p.refinement++;const b=solve(p);assert.ok(compareMeshes(a,b).relative<1e-8);});
test('annular capacitor converges to the logarithmic radial reference',()=>{
  const p=example(),a=.01,b=.03;p.regions=[region('outer','Außen','domain',Array.from({length:24},(_,i)=>[b*Math.cos(i*Math.PI/12),b*Math.sin(i*Math.PI/12)])),region('inner','Innen','void',Array.from({length:24},(_,i)=>[a*Math.cos(i*Math.PI/12),a*Math.sin(i*Math.PI/12)]))];
  for(const r of p.regions)r.boundaries.electrostatic=r.points.map(()=>({type:'value',value:r.id==='inner'?100:0}));
  const capacitance=r=>r.boundaryResults.filter(e=>e.region==='inner').reduce((s,e)=>s+e.reaction,0)/100,reference=2*Math.PI*EPS0*p.depth/Math.log(b/a);
  p.refinement=2;const coarse=solve(p);p.refinement=3;const fine=solve(p);
  assert.ok(Math.abs(capacitance(fine)/reference-1)<.005);assert.ok(Math.abs(capacitance(fine)/reference-1)<Math.abs(capacitance(coarse)/reference-1));assert.ok(fine.balanceRelative<1e-8);
});
test('material interface is conforming and changes the field without changing the domain area',()=>{
  const p=example('inclusion'),r=solve(p);near(r.mesh.area,.006,1e-12);assert.ok(r.mesh.triangles.some(t=>t.region==='insert'));assert.ok(Math.abs(probe(r,[.025,.03]).value-75)>1);assert.ok(r.balanceRelative<1e-8);
});
test('a collinear boundary point is restored as a conforming FEM node',()=>{
  const p=example();p.regions=[region('outer','Gebiet','domain',[[0,0],[.05,0],[.1,0],[.1,.06],[0,.06]])];p.regions[0].boundaries.electrostatic[3]={type:'value',value:0};p.regions[0].boundaries.electrostatic[4]={type:'value',value:100};assert.doesNotThrow(()=>meshProject(p));
});
test('holes remove cells, leave no probe value and maintain a closed boundary mesh',()=>{
  const p=example('hole'),r=solve(p);assert.equal(probe(r,[.05,.03]),null);assert.ok(r.mesh.area<.006);assert.ok(r.balanceRelative<1e-8);
});
test('singular, conflicting, nonfinite and unphysical models are rejected',()=>{
  let p=example();p.regions[0].boundaries.electrostatic=p.regions[0].points.map(()=>({type:'insulated',value:0}));assert.throws(()=>solve(p),/keinen festen Randwert/);
  p=example();p.regions[0].boundaries.electrostatic[0]={type:'value',value:20};assert.throws(()=>solve(p),/Eckpunkt/);
  p=example();p.regions[0].epsilonR=NaN;assert.throws(()=>solve(p),/endlicher/);
  p=example();p.depth=0;assert.throws(()=>solve(p),/Modelltiefe/);
  p=example();p.regions[0].source.heat=Infinity;assert.throws(()=>solve(p),/Quelle/);
});
test('geometry rejects crossing, touching, external and overlapping contours',()=>{
  let p=example();p.regions[0].points=[[0,0],[.1,.06],[0,.06],[.1,0]];assert.throws(()=>validateGeometry(p));
  p=example('inclusion');p.regions[1].points[0]=[0,0];assert.throws(()=>validateGeometry(p),/berühren/);
  p=example('inclusion');p.regions[1].points=p.regions[1].points.map(([x,y])=>[x+1,y]);assert.throws(()=>validateGeometry(p),/außerhalb/);
});
test('modules keep independent boundaries through project round trip',()=>{
  const p=example('convection');p.regions[0].boundaries.electrostatic[3].value=777;const q=readProject(JSON.stringify(p));near(solve(q).min,55.5555555555556);q.mode='electrostatic';near(solve(q).max,777);assert.throws(()=>readProject('{"format":"other"}'),/Projektformat/);
});
test('ASCII DXF imports closed polylines, uses explicit units and rejects bulges/open chains',()=>{
  const dxf=['0','SECTION','2','ENTITIES','0','LWPOLYLINE','70','1','10','0','20','0','10','100','20','0','10','100','20','60','10','0','20','60','0','ENDSEC','0','EOF'].join('\n');
  const p=importProject(readDXF(dxf),1);near(meshProject(p).area,.006,1e-12);
  assert.throws(()=>readDXF(dxf.replace('70\n1','70\n0')),/offenen/);assert.throws(()=>readDXF(dxf.replace('70\n1','70\n1\n42\n1')),/Bulge/);
});
test('SVG export contains vector fields, units and escaped labels without raster data',()=>{
  const p=example();p.title='<script>not executable</script>';const svg=svgDocument(render(p,{result:solve(p)}));assert.match(svg,/<polygon/);assert.match(svg,/φ \(V\)/);assert.match(svg,/&lt;script&gt;/);assert.doesNotMatch(svg,/<image|<script>|NaN|Infinity/);
});
