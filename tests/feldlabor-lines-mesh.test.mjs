import test from 'node:test';
import assert from 'node:assert/strict';
import {example,readProject} from '../Simulation/Feldlabor/project.js';
import {meshProject,onSegment,inside} from '../Simulation/Feldlabor/geometry.js';
import {solve,probe} from '../Simulation/Feldlabor/solver.js';
import {potentialLevels,equipotentials,fieldLines,electroLines} from '../Simulation/Feldlabor/electro-lines.js';
import {render,svgDocument} from '../Simulation/Feldlabor/render.js';
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} versus ${b}`);
test('free mesh has off-grid interior vertices and preserves all rotated contour constraints',()=>{
  for(const theta of [0,.37,1.14]){const p=example('inclusion'),c=Math.cos(theta),s=Math.sin(theta);p.refinement=0;p.meshing.size=.008;
    for(const r of p.regions)r.points=r.points.map(([x,y])=>[c*x-s*y+.23,s*x+c*y-.12]);const m=meshProject(p);near(m.area,.006,1e-12);assert.ok(m.minAngle>=19.9);assert.ok(m.maxEdge<.011);
    for(const b of m.boundaries){const r=p.regions.find(r=>r.id===b.region);for(const n of b.nodes)assert.ok(onSegment(m.points[n],r.points[b.edge],r.points[(b.edge+1)%r.points.length],1e-9));}
    const fixed=new Set(m.boundaries.flatMap(e=>e.nodes)),interior=m.points.filter((_,i)=>!fixed.has(i));assert.ok(interior.length>15);assert.ok(interior.some(([x,y])=>{x-=.23;y+=.12;const u=(c*x+s*y)/.1*64,v=(-s*x+c*y)/.06*64;return Math.abs(u-Math.round(u))>.05&&Math.abs(v-Math.round(v))>.05;}));
  }
});
test('parallel plate contours have exact equal potential steps and field lines are perpendicular and go downhill',()=>{
  const p=example(),r=solve(p),contours=equipotentials(r,20,5);assert.deepEqual(contours.contours.map(c=>c.level),[5,25,45,65,85]);
  for(const c of contours.contours)for(const path of c.paths)for(const pt of path){near(pt[0],.1*(1-c.level/100),1e-9);near(probe(r,pt).value,c.level,1e-6);}
  const lines=fieldLines(r,.01).paths;assert.ok(lines.length>=5&&lines.length<=7,lines.length);for(const path of lines){assert.ok(path.length>2);near(path[0][0],0,1e-9);near(path.at(-1)[0],.1,1e-9);for(let i=1;i<path.length;i++){near(path[i][1],path[0][1],1e-8);assert.ok(path[i][0]>=path[i-1][0]-1e-12);}}
});
test('line tracing terminates on electrodes and never traverses an unmeshed conductor',()=>{
  const p=example('electrodes'),r=solve(p),lines=fieldLines(r,.004).paths;assert.ok(lines.length>5);for(const path of lines){for(let i=1;i<path.length;i++){const mid=path[i].map((x,d)=>(x+path[i-1][d])/2);assert.ok(probe(r,mid));for(const body of p.regions.filter(r=>r.role==='void'))assert.equal(inside(mid,body.points),false);const a=probe(r,path[i-1]),b=probe(r,path[i]);if(a&&b)assert.ok(b.value<=a.value+1e-4);}}
});
test('potential spacing handles shifts, constant fields and bounded work without silent resampling',()=>{
  assert.deepEqual(potentialLevels(-12,12,5,1).levels,[-9,-4,1,6,11]);assert.deepEqual(potentialLevels(42,42,1).levels,[]);for(const delta of [-1,NaN,Infinity])assert.throws(()=>potentialLevels(0,100,delta));assert.throws(()=>potentialLevels(0,100,.001),/120/);
  const p=example(),r=solve(p),out=electroLines(r,{contours:true,contourSpacing:.001,lines:true,lineSpacing:1e-7});assert.equal(out.contours.length,0);assert.equal(out.paths.length,0);assert.equal(out.warnings.length,2);
});
test('project round trip and SVG preserve line settings, voltage units, toggles and true vectors',()=>{
  const p=example();p.units.potential='kV';p.visualization={contours:true,lines:true,contourSpacing:20,contourOffset:5,lineSpacing:.01};const restored=readProject(JSON.stringify(p));assert.deepEqual(restored.visualization,p.visualization);const r=solve(restored),svg=svgDocument(render(restored,{result:r}));assert.match(svg,/class="electric-field-line"/);assert.match(svg,/class="equipotential"/);assert.match(svg,/0,02 kV/);assert.doesNotMatch(svg,/<image|NaN|Infinity|undefined/);
  const off=render(p,{result:r,electro:{contours:false,lines:false}});assert.doesNotMatch(off,/class="electric-field-line"|class="equipotential"/);p.visualization.lineSpacing=-1;assert.throws(()=>readProject(JSON.stringify(p)),/Linienabstand/);
});
