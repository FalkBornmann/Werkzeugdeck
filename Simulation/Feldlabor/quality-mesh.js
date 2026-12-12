import {freeRefine} from './free-mesh.js';
function distance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function contains(pt,ps){let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
export function targetSize(p,scale){const size=p.meshing?.size||scale*.45;return size/2**p.refinement;}
export function qualityRefine(p,points,triangles,boundaries,scale,add,flip){
  for(const rule of p.meshing?.local||[])if(rule.region?!p.regions.some(r=>r.id===rule.region):(rule.edges||[]).some(e=>{const r=p.regions.find(r=>r.id===e.region),a=r?.points[e.edge],b=r?.points[(e.edge+1)%r.points.length];return !a||!b||(e.from&&(!a.every((v,i)=>v===e.from[i])||!b.every((v,i)=>v===e.to[i])));}))throw new Error('Lokale Netzregel verweist auf eine geänderte Kontur. Regel entfernen und neu zuweisen.');
  const global=targetSize(p,scale),minAngle=p.meshing?.minAngle??20,regions=new Map(p.regions.map(r=>[r.id,r])),rules=p.meshing?.local||[];
  const sizing=pt=>{let h=global;for(const rule of rules){let d=Infinity;if(rule.region){const r=regions.get(rule.region);if(!r)continue;if(contains(pt,r.points))d=0;else for(let i=0;i<r.points.length;i++)d=Math.min(d,distance(pt,r.points[i],r.points[(i+1)%r.points.length]));}else for(const ref of rule.edges||[]){const r=regions.get(ref.region);if(r&&r.points[ref.edge])d=Math.min(d,distance(pt,r.points[ref.edge],r.points[(ref.edge+1)%r.points.length]));}const transition=rule.distance||global,blend=Math.min(1,d/transition),local=rule.size/2**p.refinement;h=Math.min(h,local+(global-local)*blend);}return Math.max(h,scale*1e-7);};
  return {...freeRefine(points,triangles,boundaries,scale,add,sizing,minAngle),requestedSize:global};
}
