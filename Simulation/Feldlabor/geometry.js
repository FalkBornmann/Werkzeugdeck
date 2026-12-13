import earcut from './earcut.js';
import {qualityRefine} from './quality-mesh.js';
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
export const signedArea=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0)/2;
export function bounds(points) {return {xmin:Math.min(...points.map(p=>p[0])),xmax:Math.max(...points.map(p=>p[0])),ymin:Math.min(...points.map(p=>p[1])),ymax:Math.max(...points.map(p=>p[1]))};}
export function onSegment(p,a,b,tol=1e-10) {
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  return length>0&&Math.abs(cross(a,b,p))<=tol*length&&p[0]>=Math.min(a[0],b[0])-tol&&p[0]<=Math.max(a[0],b[0])+tol&&p[1]>=Math.min(a[1],b[1])-tol&&p[1]<=Math.max(a[1],b[1])+tol;
}
export function inside(p,poly) {
  let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
    const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;
}
function intersects(a,b,c,d,tol) {
  if(onSegment(a,c,d,tol)||onSegment(b,c,d,tol)||onSegment(c,a,b,tol)||onSegment(d,a,b,tol))return true;
  return Math.sign(cross(a,b,c))!==Math.sign(cross(a,b,d))&&Math.sign(cross(c,d,a))!==Math.sign(cross(c,d,b));
}
function improveAngles(triangles,points) {
  // Local diagonal flips improve the triangulator's initial mesh while keeping
  // every material interface and exterior contour fixed. This is not a full
  // quality mesher: the input angles can still force thin elements.
  const orient=ns=>cross(...ns.map(n=>points[n]))>0?ns:[ns[0],ns[2],ns[1]];
  const quality=ns=>{let min=Infinity;for(let i=0;i<3;i++){const a=points[ns[i]],b=points[ns[(i+1)%3]],c=points[ns[(i+2)%3]],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-a[0],c[1]-a[1]];min=Math.min(min,Math.atan2(Math.abs(u[0]*v[1]-u[1]*v[0]),u[0]*v[0]+u[1]*v[1]));}return min;};
  for(const t of triangles)t.nodes=orient(t.nodes);
  for(let pass=0;pass<8;pass++) {
    const edges=new Map();let changed=0;
    for(let i=0;i<triangles.length;i++){const t=triangles[i];for(let j=0;j<3;j++){const a=t.nodes[j],b=t.nodes[(j+1)%3],key=a<b?`${a}:${b}`:`${b}:${a}`;if(!edges.has(key))edges.set(key,[]);edges.get(key).push(i);}}
    for(const [key,ts] of edges) {
      if(ts.length!==2)continue;const t=triangles[ts[0]],u=triangles[ts[1]];if(t.region!==u.region)continue;
      const [a,b]=key.split(':').map(Number);if(!t.nodes.includes(a)||!t.nodes.includes(b)||!u.nodes.includes(a)||!u.nodes.includes(b))continue;
      const c=t.nodes.find(n=>n!==a&&n!==b),d=u.nodes.find(n=>n!==a&&n!==b);if(c===d)continue;
      if(cross(points[c],points[d],points[a])*cross(points[c],points[d],points[b])>=0)continue;
      const first=orient([c,d,a]),second=orient([d,c,b]);
      if(Math.min(quality(first),quality(second))>Math.min(quality(t.nodes),quality(u.nodes))+1e-9){t.nodes=first;u.nodes=second;changed++;}
    }
    if(!changed)break;
  }
}
export function validateGeometry(p) {
  if(!Array.isArray(p.regions)||!p.regions.length||p.regions.length>20)throw new Error('1 bis 20 Bereiche erforderlich.');
  const ids=new Set();let vertices=0;
  for(const r of p.regions) {
    if(typeof r.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(r.id))throw new Error('Ungültige Bereichskennung.');
    if(ids.has(r.id))throw new Error('Bereichskennungen sind nicht eindeutig.');ids.add(r.id);
    if(!['domain','material','void'].includes(r.role))throw new Error('Unbekannte Bereichsart.');
    if(!Array.isArray(r.points)||r.points.length<3||r.points.length>400)throw new Error(`${r.name}: 3 bis 400 Konturpunkte erforderlich.`);
    vertices+=r.points.length;
    if(r.points.some(a=>a.length!==2||a.some(v=>!Number.isFinite(v)||Math.abs(v)>1e4)))throw new Error('Koordinaten müssen endlich sein und innerhalb ±10 km liegen.');
  }
  if(vertices>800)throw new Error('Höchstens 800 Konturpunkte insgesamt.');
  const box=bounds(p.regions.flatMap(r=>r.points)),scale=Math.max(box.xmax-box.xmin,box.ymax-box.ymin),tol=scale*1e-9;
  if(scale<1e-7||scale>1e4)throw new Error('Modellabmessung muss zwischen 0,1 µm und 10 km liegen.');
  for(const r of p.regions) {
    const ps=r.points;
    if(Math.abs(signedArea(ps))<scale*scale*1e-12)throw new Error(`${r.name}: Kontur hat keine ausreichende Fläche.`);
    for(let i=0;i<ps.length;i++) {
      const a=ps[i],b=ps[(i+1)%ps.length];
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<tol)throw new Error(`${r.name}: Doppelte Punkte oder sehr kurze Kante ${i+1}.`);
      for(let j=i+1;j<ps.length;j++) {
        if(j===i+1||(i===0&&j===ps.length-1))continue;
        if(intersects(a,b,ps[j],ps[(j+1)%ps.length],tol))throw new Error(`${r.name}: Kontur kreuzt oder berührt sich selbst.`);
      }
      // Reversing along an adjacent collinear edge is also a self overlap.
      const c=ps[(i+2)%ps.length];if(onSegment(c,a,b,tol)||onSegment(a,b,c,tol))throw new Error(`${r.name}: Zurücklaufende Kanten.`);
    }
  }
  if(p.regions.filter(r=>r.role==='domain').length!==1)throw new Error('Genau ein äußeres Rechengebiet erforderlich.');
  const root=p.regions.find(r=>r.role==='domain');
  for(let i=0;i<p.regions.length;i++)for(let j=i+1;j<p.regions.length;j++) {
    const a=p.regions[i],b=p.regions[j];
    for(let ai=0;ai<a.points.length;ai++)for(let bi=0;bi<b.points.length;bi++)if(intersects(a.points[ai],a.points[(ai+1)%a.points.length],b.points[bi],b.points[(bi+1)%b.points.length],tol))throw new Error(`${a.name} / ${b.name}: Konturen dürfen sich in dieser Version weder schneiden noch berühren.`);
  }
  const parent=new Map();
  for(const r of p.regions)if(r!==root) {
    if(!r.points.every(pt=>inside(pt,root.points)))throw new Error(`${r.name}: Innenbereich liegt außerhalb des Rechengebiets.`);
    const containers=p.regions.filter(s=>s!==r&&inside(r.points[0],s.points));
    containers.sort((a,b)=>Math.abs(signedArea(a.points))-Math.abs(signedArea(b.points)));
    if(!containers.length||containers[0].role==='void')throw new Error(`${r.name}: Bereiche innerhalb eines Ausschnitts werden nicht unterstützt.`);
    parent.set(r.id,containers[0].id);
  }
  return {root,parent,scale,tol};
}
export function meshProject(p) {
  const {root,parent,scale}=validateGeometry(p);
  if(!Number.isInteger(p.refinement)||p.refinement<0||p.refinement>5)throw new Error('Netzstufe muss ganzzahlig zwischen 0 und 5 liegen.');
  const points=[],lookup=new Map(),triangles=[],boundaries=[];
  const key=pt=>pt.map(v=>Math.round(v/scale*1e12)).join(':');
  function add(pt){const k=key(pt);if(lookup.has(k))return lookup.get(k);const i=points.length;lookup.set(k,i);points.push(pt);return i;}
  for(const r of p.regions)for(const pt of r.points)add(pt);
  for(const r of p.regions.filter(r=>r.role!=='void')) {
    const holes=p.regions.filter(s=>parent.get(s.id)===r.id),rings=[r,...holes],flat=[],holeIndices=[],local=[];
    for(let ri=0;ri<rings.length;ri++) {if(ri)holeIndices.push(local.length);for(const pt of rings[ri].points){flat.push(...pt);local.push(add(pt));}}
    const cells=earcut(flat,holeIndices);
    for(let i=0;i<cells.length;i+=3)triangles.push({nodes:cells.slice(i,i+3).map(n=>local[n]),region:r.id});
  }
  // Earcut is a contour triangulator, not a conforming FEM mesher. Repair
  // every collinear T-junction before refinement, including material interfaces.
  const originalCount=points.length,conforming=[];
  function edgeNodes(a,b) {
    const pa=points[a],pb=points[b],len2=(pb[0]-pa[0])**2+(pb[1]-pa[1])**2;
    return Array.from({length:originalCount},(_,i)=>i).filter(i=>onSegment(points[i],pa,pb,scale*1e-10)).sort((i,j)=>((points[i][0]-points[j][0])*(pb[0]-pa[0])+(points[i][1]-points[j][1])*(pb[1]-pa[1]))/len2);
  }
  for(const t of triangles) {
    const perimeter=[];for(let i=0;i<3;i++)perimeter.push(...edgeNodes(t.nodes[i],t.nodes[(i+1)%3]).slice(0,-1));
    if(perimeter.length===3)conforming.push(t);
    else {const center=add([0,1].map(d=>t.nodes.reduce((s,n)=>s+points[n][d]/3,0)));for(let i=0;i<perimeter.length;i++)conforming.push({nodes:[center,perimeter[i],perimeter[(i+1)%perimeter.length]],region:t.region});}
  }
  for(const r of p.regions)for(let i=0;i<r.points.length;i++) {
    const ns=edgeNodes(add(r.points[i]),add(r.points[(i+1)%r.points.length]));
    for(let j=0;j<ns.length-1;j++)boundaries.push({nodes:[ns[j],ns[j+1]],region:r.id,edge:i});
  }
  let ts=conforming,bs=boundaries;
  improveAngles(ts,points);
  let qualityInfo={};
  if(p.meshing?.mode==='quality'){const refined=qualityRefine(p,points,ts,bs,scale,add,improveAngles);ts=refined.triangles;bs=refined.boundaries;qualityInfo={requestedSize:refined.requestedSize,qualityPasses:refined.qualityPasses,smoothedNodes:refined.smoothedNodes,qualityInserted:refined.qualityInserted,meshMethod:refined.meshMethod,delaunayFlips:refined.delaunayFlips};}
  for(let level=0;level<(p.meshing?.mode==='quality'?0:p.refinement);level++) {
    if(ts.length*4>32000)throw new Error('Diese Netzstufe überschreitet 32.000 Dreiecke. Weniger Konturpunkte oder eine kleinere Netzstufe wählen.');
    const mids=new Map();
    const mid=(a,b)=>{const k=a<b?`${a}:${b}`:`${b}:${a}`;if(!mids.has(k))mids.set(k,add([(points[a][0]+points[b][0])/2,(points[a][1]+points[b][1])/2]));return mids.get(k);};
    const next=[];for(const t of ts){const [a,b,c]=t.nodes,ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);for(const ns of [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]])next.push({nodes:ns,region:t.region});}
    bs=bs.flatMap(b=>{const [a,c]=b.nodes,m=mid(a,c);return [{...b,nodes:[a,m]},{...b,nodes:[m,c]}];});ts=next;improveAngles(ts,points);
  }
  // Compact unused contour vertices and require nondegenerate, oriented cells.
  const used=new Set(ts.flatMap(t=>t.nodes)),map=new Map(),compact=[];
  for(const i of used){map.set(i,compact.length);compact.push(points[i]);}
  let totalArea=0,minAngle=180;const edgeUse=new Map();
  for(const t of ts) {
    t.nodes=t.nodes.map(n=>map.get(n));const vs=t.nodes.map(n=>compact[n]);let a=cross(...vs)/2;
    if(Math.abs(a)<scale*scale*1e-17)throw new Error('Entartetes Netzelement. Kontur vereinfachen.');
    if(a<0){[t.nodes[1],t.nodes[2]]=[t.nodes[2],t.nodes[1]];a=-a;}totalArea+=a;
    for(let i=0;i<3;i++){const x=compact[t.nodes[i]],y=compact[t.nodes[(i+1)%3]],z=compact[t.nodes[(i+2)%3]];const u=[y[0]-x[0],y[1]-x[1]],v=[z[0]-x[0],z[1]-x[1]];minAngle=Math.min(minAngle,Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)))))*180/Math.PI);const n=t.nodes[i],m=t.nodes[(i+1)%3],k=n<m?`${n}:${m}`:`${m}:${n}`;edgeUse.set(k,(edgeUse.get(k)||0)+1);}
  }
  bs=bs.map(b=>({...b,nodes:b.nodes.map(n=>map.get(n))}));
  if(bs.some(b=>b.nodes.some(n=>n===undefined)))throw new Error('Randknoten fehlt im Netz.');
  const expected=Math.abs(signedArea(root.points))-p.regions.filter(r=>r.role==='void').reduce((s,r)=>s+Math.abs(signedArea(r.points)),0);
  if(Math.abs(totalArea-expected)>expected*1e-8)throw new Error('Vernetzung besteht die Flächenprüfung nicht.');
  const exterior=new Set(bs.filter(b=>p.regions.find(r=>r.id===b.region).role!=='material').map(b=>b.nodes.slice().sort((a,b)=>a-b).join(':')));
  for(const [k,count] of edgeUse)if(count>2||(count===1&&!exterior.has(k)))throw new Error('Nichtkonformes Netz: offene Innenkante. Kontur vereinfachen.');
  return {points:compact,triangles:ts,boundaries:bs,area:totalArea,minAngle,scale,...qualityInfo,maxEdge:ts.reduce((max,t)=>Math.max(max,...t.nodes.map((n,i)=>Math.hypot(compact[n][0]-compact[t.nodes[(i+1)%3]][0],compact[n][1]-compact[t.nodes[(i+1)%3]][1]))),0)};
}
