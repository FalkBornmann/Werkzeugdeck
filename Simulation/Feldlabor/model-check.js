import {validateGeometry,bounds,signedArea,inside,onSegment} from './geometry.js';
import {validatePhysics} from './solver.js';
import {rank3} from './mechanics.js';
import {resolveEdges} from './selection.js';
import {flowReference} from './flow-reference.js';
import {FLOW_DOF_LIMIT,FLOW_DOF_NOTICE} from './flow.js';
import {physicalProject} from './bodies.js';
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function crossing(a,b,c,d){return onSegment(a,c,d)||onSegment(b,c,d)||onSegment(c,a,b)||onSegment(d,a,b)||(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0);}
const allEdges=r=>r.points.map((_,edge)=>({region:r.id,edge}));
export function inspectProject(p,mesh=null){
  p=physicalProject(p);
  const issues=[],add=(severity,code,message,targets=[],field=null)=>issues.push({severity,code,message,targets,field});
  try{validateGeometry(p);}catch(e){let targets=[];for(const r of p.regions){const n=r.points.length;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(j===i+1||(i===0&&j===n-1))continue;if(crossing(r.points[i],r.points[(i+1)%n],r.points[j],r.points[(j+1)%n]))targets.push({region:r.id,edge:i},{region:r.id,edge:j});}if(e.message.includes(r.name)&&!targets.length)targets.push(...allEdges(r));}add('error','geometry',e.message,targets.length?targets:p.regions.flatMap(allEdges),'vertices');return issues;}
  try{validatePhysics(p);}catch(e){const named=p.regions.filter(r=>e.message.includes(r.name));add('error','parameters',e.message,(named.length?named:p.regions.filter(r=>r.role!=='void')).flatMap(allEdges));}
  const root=p.regions.find(r=>r.role==='domain'),box=bounds(root.points),scale=Math.max(box.xmax-box.xmin,box.ymax-box.ymin),boundary=p.regions.filter(r=>r.role!=='material'),refs=boundary.flatMap(allEdges);
  if(p.mode==='mechanics'){
    const constraints=[];for(const r of boundary)for(let i=0;i<r.points.length;i++){const bc=r.boundaries.mechanics[i];for(const a of [r.points[i],r.points[(i+1)%r.points.length]]){if(['fixed','roller-x'].includes(bc.type))constraints.push([1,0,-(a[1]-box.ymin)/scale]);if(['fixed','roller-y'].includes(bc.type))constraints.push([0,1,(a[0]-box.xmin)/scale]);}}
    if(rank3(constraints)<3)add('error','rigid-body','Lagerung unvollständig: Verschiebungen und Drehung sind nicht vollständig bestimmt.',refs,'bc-type');
  }
  if(['heat','electrostatic'].includes(p.mode)&&!(p.mode==='electrostatic'&&p.electrostatic?.outer!=='insulated'&&p.electrostatic?.outer)&&!boundary.some(r=>r.boundaries[p.mode].some(b=>b.type==='value'||b.type==='convection')))add('error','reference','Eine Referenz fehlt: festen Randwert'+(p.mode==='heat'?' oder Wärmeübergang':'')+' zuweisen.',refs,'bc-type');
  for(const r of boundary)for(let i=0;i<r.points.length;i++){
    const prev=(i+r.points.length-1)%r.points.length,a=r.boundaries[p.mode][prev],b=r.boundaries[p.mode][i],targets=[{region:r.id,edge:prev},{region:r.id,edge:i}];let conflict=false;
    if(['heat','electrostatic'].includes(p.mode))conflict=a.type==='value'&&b.type==='value'&&Math.abs(a.value-b.value)>1e-10*Math.max(1,Math.abs(a.value),Math.abs(b.value));
    if(p.mode==='mechanics')for(const [d,types] of [['x',['fixed','roller-x']],['y',['fixed','roller-y']]])if(types.includes(a.type)&&types.includes(b.type)&&Math.abs(a[d]-b[d])>1e-12)conflict=true;
    if(p.mode==='flow'&&a.type==='inlet'&&b.type==='inlet'){const va=a.profile==='parabolic'?[0,0]:[a.x,a.y],vb=b.profile==='parabolic'?[0,0]:[b.x,b.y];conflict=Math.hypot(va[0]-vb[0],va[1]-vb[1])>1e-12;}
    if(conflict)add('error','corner-conflict',`${r.name}: widersprüchliche Vorgaben am Anfang von Kante ${i+1}.`,targets,'bc-type');
  }
  if(p.mode==='flow'){
    for(const r of p.regions.filter(r=>r.role==='material'))add('error','flow-material',`${r.name}: Innenmaterial in Ausschnitt umstellen, damit es als Hindernis wirkt.`,allEdges(r),'region-role');
    let net=0,absolute=0,speed=0,outlets=0;for(const r of boundary)for(let i=0;i<r.points.length;i++){const b=r.boundaries.flow[i];if(b.type==='outlet')outlets++;if(b.type!=='inlet')continue;speed=Math.max(speed,Math.hypot(b.x,b.y));const a=r.points[i],c=r.points[(i+1)%r.points.length],sign=Math.sign(signedArea(r.points))*(r.role==='void'?-1:1),q=sign*(b.x*(c[1]-a[1])-b.y*(c[0]-a[0]))*(b.profile==='parabolic'?2/3:1);net+=q;absolute+=Math.abs(q);}
    if(!outlets&&absolute>0&&Math.abs(net)>1e-9*absolute)add('error','flow-outlet','Ein- und Ausstrom sind ohne Druckauslass nicht ausgeglichen. Druckauslass zuweisen.',refs,'bc-type');
    if(!outlets&&speed===0)add('info','closed-fluid','Geschlossenes Fluid ohne Antrieb: erwartet wird die ruhende Lösung.',refs);
    const reference=flowReference(p),re=reference.reynolds,limit=1;if(p.flow.model==='stokes'&&re>limit)add('error','reynolds',`Einlass-Reynolds-Zahl ${re.toFixed(2)} überschreitet den Modellbereich ${limit}.`,refs.filter(e=>p.regions.find(r=>r.id===e.region).boundaries.flow[e.edge].type==='inlet'),'bc-x');
  }
  for(const group of p.edgeGroups||[]){const stale=resolveEdges(p,group.edges).stale;if(stale.length)add('warning','stale-group',`Gruppe „${group.name}“: ${stale.length} Kanten nach Konturänderung nicht mehr zugeordnet. Gruppe aktualisieren.`,stale);}
  for(const rule of p.meshing?.local||[]){const stale=rule.region?!p.regions.some(r=>r.id===rule.region):resolveEdges(p,rule.edges||[]).stale.length;if(stale)add('error','stale-mesh','Eine lokale Netzregel verweist auf eine geänderte oder entfernte Kontur. Regel entfernen und neu zuweisen.',rule.edges||[]);}
  if(mesh){if(mesh.minAngle<(p.meshing?.minAngle??20))add('warning','mesh-angle',`Kleinster Netzwinkel ${mesh.minAngle.toFixed(1)}° liegt unter dem Zielwinkel. Kontur oder lokale Netzgröße prüfen.`,[]);
    const edges=new Set(mesh.triangles.flatMap(t=>t.nodes.map((a,i)=>[a,t.nodes[(i+1)%3]].sort((a,b)=>a-b).join(':')))),nodes=mesh.points.length,dofs=p.mode==='flow'?3*nodes+2*edges.size:p.mode==='mechanics'?2*(nodes+((p.mechanics.order??1)===2?edges.size:0)):nodes,limit=p.mode==='flow'?FLOW_DOF_LIMIT:p.mode==='mechanics'?30000:15000;if(dofs>limit)add('error','mesh-limit',`Netz benötigt ${dofs} Freiheitsgrade; Grenze dieses Moduls: ${limit.toLocaleString('de-DE')}. Elementgröße erhöhen.`,[],'mesh-size');
    else if(p.mode==='flow'&&dofs>FLOW_DOF_NOTICE)add('warning','large-flow-model',`Großes Strömungsmodell mit ${dofs.toLocaleString('de-DE')} gekoppelten Freiheitsgraden. Längere Rechenzeiten und höherer Speicherbedarf sind möglich, insbesondere bei zeitabhängiger Berechnung. Die Netz- und Konvergenzprüfung bleibt erforderlich.`,[],'mesh-size');}
  return issues;
}
