import test from 'node:test';
import assert from 'node:assert/strict';
import{friction,colebrook,transitionRange,calculate,solve,defaults,roughnessBand}from'../Simulation/Moody/model.js';
import{moody,parameter,profile}from'../Simulation/Moody/graphics.js';
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} versus ${b}`);
test('laminar pressure equals Hagen–Poiseuille independently of roughness',()=>{const p={...defaults,D:.01,L:2,Q:1e-7,e:.00001},r=calculate(p);near(r.pipe,128*p.mu*p.L*p.Q/(Math.PI*p.D**4));near(r.f,64/r.Re);near(calculate({...p,e:0}).pipe,r.pipe);});
test('Colebrook reference and residual for smooth and rough pipes',()=>{near(friction(1e5,.001),.022174535944515,1e-10);for(const Re of[4000,1e4,1e6,1e8])for(const rr of[0,1e-5,.001,.05]){const f=friction(Re,rr);near(1/Math.sqrt(f)+2*Math.log10(rr/3.7+2.51/(Re*Math.sqrt(f))),0,1e-10);}});
test('transition is continuous, positive and explicitly interpolated',()=>{for(const Re of[2300,4000])near(friction(Re-1e-5,.001),friction(Re+1e-5,.001),1e-7);for(let Re=2300;Re<=4000;Re+=10)assert.ok(friction(Re,0)>0);});
test('inverse flow, diameter and length recover independent forward reference',()=>{for(const Q of[1e-8,3e-5,.001]){const p={...defaults,Q,K:2.4,z:1.5},r=calculate(p);near(solve({...p,Q:Q*2},'flow',r.total).Q,Q,1e-12);near(solve({...p,D:.1},'diameter',r.total).D,p.D,1e-10);near(solve({...p,L:100},'length',r.total).L,p.L,1e-10);}});
test('zero flow and zero length do not produce stale or undefined results',()=>{const r=calculate({...defaults,Q:0,z:2,L:0});assert.equal(r.loss,0);assert.equal(r.f,0);assert.equal(r.regime,'Ruhe');near(r.total,defaults.rho*9.80665*2);assert.equal(solve(defaults,'flow',0).Q,0);});
test('invalid inputs and impossible pressure budgets are rejected',()=>{for(const key of['D','L','e','rho','mu','Q','K','z'])assert.throws(()=>calculate({...defaults,[key]:NaN}));assert.throws(()=>calculate({...defaults,D:-1}));assert.throws(()=>friction(1e5,.1));assert.throws(()=>solve({...defaults,z:10},'flow',1));assert.throws(()=>solve({...defaults,K:1e9},'length',1));assert.throws(()=>solve({...defaults,Q:0},'length',1000));assert.throws(()=>solve(defaults,'diameter',0));});
test('height, minor loss and hydraulic loss power remain separate',()=>{const p={...defaults,K:4,z:2},r=calculate(p);near(r.minor,4*p.rho*r.v**2/2);near(r.total,r.pipe+r.minor+p.rho*9.80665*2);near(r.power,(r.pipe+r.minor)*p.Q);const[a,b]=roughnessBand(r,30);assert.ok(a.loss<=r.loss&&b.loss>=r.loss);});
test('all graphics export finite vectors and text with hostile names escaped',()=>{const r=calculate(defaults),cases=[{name:'<script>alert(1)</script>',type:'pipe',r}];for(const svg of[moody(r,cases),moody({Re:3000,rr:0,f:friction(3000,0)},[],2),parameter(r,cases,'Q'),parameter(r,cases,'D'),profile(r)]){assert.match(svg,/<svg/);assert.match(svg,/<path/);assert.match(svg,/<text/);assert.doesNotMatch(svg,/<image|<script|NaN|Infinity/);}});
test('transition compares separate branch models and their pressure consequences at fixed flow',()=>{
  const Q=3000*defaults.mu*Math.PI*defaults.D/(4*defaults.rho),r=calculate({...defaults,Q,K:2});
  near(r.Re,3000);const t=r.transition;assert.ok(t.laminar<r.f&&r.f<t.turbulent);
  near(t.laminar,64/3000);near(1/Math.sqrt(t.turbulent)+2*Math.log10(r.rr/3.7+2.51/(3000*Math.sqrt(t.turbulent))),0,1e-10);
  near(t.laminarLoss,128*r.mu*r.L*r.Q/(Math.PI*r.D**4)+r.minor);
  near(t.turbulentLoss-t.laminarLoss,(t.turbulent-t.laminar)*r.L/r.D*r.rho*r.v**2/2);
  for(const Re of [2300,4000])assert.equal(transitionRange(Re,.001),null);
  assert.throws(()=>colebrook(NaN,.001));assert.throws(()=>transitionRange(3000,.06));
});
test('logarithmic axes use spaced power labels while transition branches remain explicit',()=>{
  for(const Re of [3000,1e8])for(const zoom of [0,1,2,3]){
    const svg=moody({Re,rr:.001,f:friction(Re,.001)},[],zoom);
    const ticks=[...svg.matchAll(/<text class="x-tick" x="([^"]+)"[^>]*>(.*?)<\/text>/g)];
    assert.ok(ticks.length>0);for(const t of ticks)assert.match(t[2],/baseline-shift="super"/);
    const x=ticks.map(t=>Number(t[1])).sort((a,b)=>a-b);for(let i=1;i<x.length;i++)assert.ok(x[i]-x[i-1]>=76-1e-8);
    assert.doesNotMatch(svg,/NaN|Infinity|<image/);
    const roughLabels=[...svg.matchAll(/class="roughness-label" x="[^"]+" y="([^"]+)"/g)].map(t=>Number(t[1]));
    for(let i=1;i<roughLabels.length;i++)assert.ok(roughLabels[i]-roughLabels[i-1]>=18-1e-8);
    if(Re===3000){assert.match(svg,/class="transition-envelope"/);assert.match(svg,/Laminar fortgesetzt/);assert.match(svg,/Colebrook extrapoliert/);assert.match(svg,/Rechenannahme im Übergang/);assert.match(svg,/stroke-dasharray="3 5"/);}
  }
});
