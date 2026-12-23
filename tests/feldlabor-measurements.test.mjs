import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../Simulation/Feldlabor/project.js';
import {solve} from '../Simulation/Feldlabor/solver.js';
import {validateMeasurements,measurementQuantities,sampleMeasurement,measurementOverlay,measurementChart,measurementCSV,profileParameters} from '../Simulation/Feldlabor/measurements.js';

const line=(a,b,samples=11)=>({id:'cut',name:'A–B',kind:'line',a,b,samples});
const point=a=>({id:'pt',name:'Punkt 1',kind:'point',a});
const near=(actual,expected,tol=1e-8)=>assert.ok(Math.abs(actual-expected)<=tol,`${actual} != ${expected}`);

test('measurement metadata is bounded, whitelisted, unique and immutable in SI',()=>{
  const raw={...line([0,0],[.1,0]),name:'  <b>Schnitt</b>  ',unexpected:{code:'x'}};
  const [clean]=validateMeasurements([raw]);assert.deepEqual(clean,{...line([0,0],[.1,0]),name:'<b>Schnitt</b>'});assert.notEqual(clean.a,raw.a);assert.throws(()=>validateMeasurements([raw,raw]),/doppelte/);
  for(const record of [{...raw,samples:402},{...raw,a:[Infinity,0]},{...raw,b:[0,0]},{...raw,id:'<evil>'}])assert.throws(()=>validateMeasurements([record]));
  assert.throws(()=>validateMeasurements(Array.from({length:41},(_,i)=>({...raw,id:'a'+i}))),/Höchstens/);
  assert.deepEqual(validateMeasurements(),[]);
});

test('potential and heat line profiles reproduce analytic fields; displayed units are separate from SI',()=>{
  const p=example('plate');p.refinement=2;p.units.potential='kV';p.units.length='cm';const cut=line([.01,.03],[.09,.03],9),r=solve(p),sampled=sampleMeasurement(p,r,cut);
  assert.equal(sampled.rows.length,9);near(sampled.length,.08);
  for(const row of sampled.rows){near(row.values.potential,100-1000*row.at[0]);near(row.values.electric,1000,1e-6);}
  const q=measurementQuantities(p).find(q=>q.id==='potential');assert.equal(q.unit,'kV');near(q.display(sampled.rows[4].values.potential),.05);
  const csv=measurementCSV(p,r,sampled);assert.match(csv,/Potential \[V\]/);assert.ok(csv.includes('Abstand_m'));
  const chart=measurementChart(p,r,sampled,'potential');assert.match(chart,/Potential \(kV\)/);assert.match(chart,/Abstand A → B \(cm\)/);assert.doesNotMatch(chart,/NaN|Infinity|<image\b/);
  const heat=example('heat-plate'),hr=solve(heat),hs=sampleMeasurement(heat,hr,cut);for(const row of hs.rows){near(row.values.temperature,100-800*row.at[0]);near(row.values.heatflux,1600,1e-6);}
});

test('crossing contour intersections prevent sparse profiles from connecting across holes and outside',()=>{
  const p=example('hole');p.refinement=1;const r=solve(p),cut=line([-.01,.03],[.11,.03],2),sampled=sampleMeasurement(p,r,cut),ts=profileParameters(p,cut);
  assert.equal(ts[0],0);assert.equal(ts.at(-1),1);assert.ok(ts.length>2);
  assert.equal(sampled.rows[0].triangle,null);assert.equal(sampled.rows.at(-1).triangle,null);
  assert.ok(sampled.rows.some(row=>row.at[0]>.039&&row.at[0]<.061&&row.triangle===null));
  assert.ok(sampled.rows.some(row=>row.at[0]>.001&&row.at[0]<.038&&row.triangle!==null));
  assert.ok(sampled.rows.some(row=>row.at[0]>.062&&row.at[0]<.099&&row.triangle!==null));
  const holeRows=sampled.rows.filter(row=>row.triangle===null);for(const row of holeRows)assert.ok(Object.values(row.values).every(v=>v===null));
  const chart=measurementChart(p,r,sampled,'potential');const path=chart.match(/data-profile-line="true" d="([^"]+)"/)[1];assert.ok((path.match(/M/g)||[]).length>=2,'SVG plot must restart after a gap');
  const csv=measurementCSV(p,r,sampled);assert.ok(csv.split('\n').at(-1).endsWith(';;;;;;;;'));
  assert.equal(sampleMeasurement(p,r,point([.05,.03])).rows[0].triangle,null);
});

test('mechanics and flow probes expose component quantities and converted display units correctly',()=>{
  const p=example('tension');p.refinement=2;p.units.length='cm';const r=solve(p),sample=sampleMeasurement(p,r,point([.075,.03])).rows[0];near(sample.values['displacement-x'],1e6*.075/70e9,1e-10);near(sample.values['stress-x'],1e6,1e-3);near(sample.values['von-mises'],1e6,1e-3);assert.equal(measurementQuantities(p).find(q=>q.id==='stress-x').display(sample.values['stress-x']).toFixed(6),'1.000000');
  const flow=example('channel-re100');flow.units.velocity='mm/s';const f=solve(flow),s=sampleMeasurement(flow,f,line([.05,0],[.05,.02],5));near(s.rows[2].values.velocity,.1125,1e-8);const velocity=measurementQuantities(flow).find(q=>q.id==='velocity');near(velocity.display(s.rows[2].values.velocity),112.5,1e-5);near(s.rows[0].values.velocity,0,1e-8);near(s.rows.at(-1).values.velocity,0,1e-8);assert.ok(s.rows.every(row=>Number.isFinite(row.values.vorticity)));
});

test('SVG overlays and profile exports escape names; invalid result has no rows',()=>{
  const p=example('plate'),r=solve(p),record={...line([0,.03],[.1,.03]),name:'=<script>alert(1)</script>'},sampled=sampleMeasurement(p,r,record);
  const overlay=measurementOverlay([record],pt=>pt.map(v=>v*1000),record.id);assert.match(overlay,/&lt;script&gt;/);assert.doesNotMatch(overlay,/<script\b/);assert.match(overlay,/data-measurement-id="cut"/);
  const chart=measurementChart({...p,title:'<> &'},r,sampled,'electric');assert.match(chart,/&lt;script&gt;/);assert.doesNotMatch(chart,/<script\b|<image\b|NaN/);
  assert.match(measurementCSV(p,r,sampled),/# Name;"'=/);
  assert.equal(sampleMeasurement(p,null,record).rows.length,0);
});
