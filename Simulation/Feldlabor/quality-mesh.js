import {repairQuality} from './quality-repair.js';
const key=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function angle(nodes,points){let min=Math.PI;for(let i=0;i<3;i++){const a=points[nodes[i]],b=points[nodes[(i+1)%3]],c=points[nodes[(i+2)%3]],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-a[0],c[1]-a[1]];min=Math.min(min,Math.atan2(Math.abs(u[0]*v[1]-u[1]*v[0]),u[0]*v[0]+u[1]*v[1]));}return min*180/Math.PI;}
function distance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function contains(pt,ps){let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a=ps[i],b=ps[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
export function targetSize(p,scale){const size=p.meshing?.size||scale/2;return size/2**p.refinement;}
export function qualityRefine(p,points,triangles,boundaries,scale,add,flip){
  for(const rule of p.meshing?.local||[])if(rule.region?!p.regions.some(r=>r.id===rule.region):(rule.edges||[]).some(e=>{const r=p.regions.find(r=>r.id===e.region),a=r?.points[e.edge],b=r?.points[(e.edge+1)%r.points.length];return !a||!b||(e.from&&(!a.every((v,i)=>v===e.from[i])||!b.every((v,i)=>v===e.to[i])));}))throw new Error('Lokale Netzregel verweist auf eine geänderte Kontur. Regel entfernen und neu zuweisen.');
  const global=targetSize(p,scale),minAngle=p.meshing?.minAngle??20,regions=new Map(p.regions.map(r=>[r.id,r])),rules=p.meshing?.local||[];
  const sizing=pt=>{let h=global;for(const rule of rules){let d=Infinity;if(rule.region){const r=regions.get(rule.region);if(!r)continue;if(contains(pt,r.points))d=0;else for(let i=0;i<r.points.length;i++)d=Math.min(d,distance(pt,r.points[i],r.points[(i+1)%r.points.length]));}else for(const ref of rule.edges||[]){const r=regions.get(ref.region);if(r&&r.points[ref.edge])d=Math.min(d,distance(pt,r.points[ref.edge],r.points[(ref.edge+1)%r.points.length]));}const transition=rule.distance||global,blend=Math.min(1,d/transition),local=rule.size/2**p.refinement;h=Math.min(h,local+(global-local)*blend);}return Math.max(h,scale*1e-7);};
  let ts=triangles,bs=boundaries,passes=0;
  for(;passes<24;passes++){
    const marked=new Map();
    for(const t of ts){const lengths=t.nodes.map((a,i)=>{const b=t.nodes[(i+1)%3],mid=[(points[a][0]+points[b][0])/2,(points[a][1]+points[b][1])/2],len=Math.hypot(points[a][0]-points[b][0],points[a][1]-points[b][1]);if(len>1.3*sizing(mid))marked.set(key(a,b),[a,b]);return len;});
      const longest=lengths.indexOf(Math.max(...lengths)),a=t.nodes[longest],b=t.nodes[(longest+1)%3],center=[0,1].map(d=>t.nodes.reduce((s,n)=>s+points[n][d]/3,0));
      if(angle(t.nodes,points)<minAngle&&lengths[longest]>.55*sizing(center))marked.set(key(a,b),[a,b]);
    }
    if(!marked.size)break;
    if(ts.length+marked.size*2>32000)throw new Error('Zielgröße erzeugt mehr als 32.000 Dreiecke. Größere Elementgröße oder kleinere lokale Verfeinerung wählen.');
    const mids=new Map();for(const [k,[a,b]] of marked)mids.set(k,add([(points[a][0]+points[b][0])/2,(points[a][1]+points[b][1])/2]));
    const next=[];
    for(const t of ts){const ns=t.nodes,ms=ns.map((a,i)=>mids.get(key(a,ns[(i+1)%3]))),count=ms.filter(m=>m!==undefined).length;let cells;
      if(!count){next.push(t);continue;}
      if(count===3){const [a,b,c]=ns,[ab,bc,ca]=ms;cells=[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]];}
      else if(count===1){const i=ms.findIndex(m=>m!==undefined),a=ns[i],b=ns[(i+1)%3],c=ns[(i+2)%3],m=ms[i];cells=[[a,m,c],[m,b,c]];}
      else {const i=ms.findIndex((m,j)=>m!==undefined&&ms[(j+1)%3]!==undefined),a=ns[i],b=ns[(i+1)%3],c=ns[(i+2)%3],ab=ms[i],bc=ms[(i+1)%3],one=[[a,ab,bc],[a,bc,c]],two=[[a,ab,c],[ab,bc,c]],rest=Math.min(...one.map(n=>angle(n,points)))>=Math.min(...two.map(n=>angle(n,points)))?one:two;cells=[[b,bc,ab],...rest];}
      for(const nodes of cells)next.push({nodes,region:t.region});
    }
    bs=bs.flatMap(b=>{const m=mids.get(key(...b.nodes));return m===undefined?[b]:[{...b,nodes:[b.nodes[0],m]},{...b,nodes:[m,b.nodes[1]]}];});ts=next;flip(ts,points);
  }
  if(passes===24)throw new Error('Vernetzung erreicht die Zielgröße nicht innerhalb der Verfeinerungsgrenze. Kontur und Elementgröße prüfen.');
  // Move only interior nodes, and only if all neighbouring cells improve or retain
  // their minimum angle. Contours/material interfaces remain fixed and conforming.
  const fixed=new Set(bs.flatMap(b=>b.nodes)),incident=new Map(),neighbours=new Map();
  for(const t of ts)for(const n of t.nodes){if(!incident.has(n))incident.set(n,[]);incident.get(n).push(t);if(!neighbours.has(n))neighbours.set(n,new Set());for(const m of t.nodes)if(m!==n)neighbours.get(n).add(m);}
  let moved=0;for(let pass=0;pass<3;pass++)for(const [n,list] of incident){if(fixed.has(n))continue;const old=points[n],nb=[...neighbours.get(n)],candidate=[0,1].map(d=>.5*old[d]+.5*nb.reduce((s,m)=>s+points[m][d]/nb.length,0)),before=Math.min(...list.map(t=>angle(t.nodes,points)));points[n]=candidate;if(list.some(t=>cross(...t.nodes.map(i=>points[i]))<=scale*scale*1e-18)||Math.min(...list.map(t=>angle(t.nodes,points)))<before-1e-8)points[n]=old;else moved++;}
  flip(ts,points);const repaired=repairQuality(points,ts,bs,scale,add,flip,Math.max(8,minAngle));return {...repaired,requestedSize:global,qualityPasses:passes,smoothedNodes:moved};
}
